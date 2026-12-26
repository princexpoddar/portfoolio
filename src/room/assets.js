import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

// Scanned models and textures from Poly Haven, and the cat from Vuena. All CC0; see public/room/CREDITS.md.
const MODELS = {
  lounge: "mid_century_lounge_chair",
  chair: "dining_chair_02",
  cabinet: "modern_wooden_cabinet",
  sideTable: "side_table_tall_01",
  coffeeTable: "modern_coffee_table_01",
  deskLamp: "desk_lamp_arm_01",
  pendant: "modern_ceiling_lamp_01",
  clock: "alarm_clock_01",
  plant: "potted_plant_02",
  succulent: "potted_plant_04",
  ukulele: "Ukulele_01",
  camera: "Camera_01",
  photo: "standing_picture_frame_02",
  frame: "hanging_picture_frame_02",
  vase: "ceramic_vase_01",
  jug: "ceramic_vase_04",
  brass: "brass_vase_02",
  basket: "wicker_basket_01",
  tea: "tea_set_01",
  cat: "cat",
};
const TEXTURES = ["floor-color", "floor-normal", "floor-arm", "walnut-color", "walnut-normal", "oak-color", "oak-normal", "plaster-color", "plaster-normal", "linen-color", "linen-normal", "wool-color", "wool-normal", "screen-day", "screen-night"];

// Vercel's downloads often froze halfway when tested from India, so the live site takes these files from
// jsDelivr's copy of this repo. Move the commit forward when files in public/room change.
const MIRROR = "https://cdn.jsdelivr.net/gh/princexpoddar/portfoolio@bbb796f9379b21f617d1f37ce3a998416b139577/public";
// A download that goes quiet for this long is started again from the other host.
const QUIET = 3000;
const TRIES = 5;
async function download(path) {
  for (let attempt = 1; ; attempt++) {
    const stop = new AbortController();
    let timer = setTimeout(() => stop.abort(), QUIET);
    try {
      const url = Boolean(attempt % 2) === import.meta.env.PROD ? MIRROR + path : path;
      const response = await fetch(url, { signal: stop.signal });
      if (!response.ok) throw new Error(`${url}: ${response.status}`);
      const parts = [];
      const reader = response.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        clearTimeout(timer);
        if (done) return new Blob(parts);
        parts.push(value);
        timer = setTimeout(() => stop.abort(), QUIET);
      }
    } catch (e) {
      clearTimeout(timer);
      if (attempt === TRIES) throw e;
    }
  }
}
async function loadTexture(name) {
  const at = URL.createObjectURL(await download(`/room/textures/${name}`));
  try {
    return await new THREE.TextureLoader().loadAsync(at);
  } finally {
    URL.revokeObjectURL(at);
  }
}

// What metal and glass reflect, made ahead of time by scripts/reflections.html.
async function loadReflections() {
  const { image } = await loadTexture("reflections.png");
  const { width, height } = image;
  const pen = new OffscreenCanvas(width, height).getContext("2d");
  pen.drawImage(image, 0, 0);
  const { data } = pen.getImageData(0, 0, width, height);
  const half = Uint16Array.from({ length: 256 }, (_, i) => THREE.DataUtils.toHalfFloat((i / 255) ** 2 * 4));
  const t = new THREE.DataTexture(Uint16Array.from(data, (v) => half[v]), width, height, THREE.RGBAFormat, THREE.HalfFloatType, THREE.CubeUVReflectionMapping);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export async function loadAssets(onProgress) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const total = Object.keys(MODELS).length + TEXTURES.length + 1;
  let done = 0;
  const count = (x) => {
    onProgress(++done / total);
    return x;
  };
  const models = {};
  const textures = {};
  let reflections;
  await Promise.all([
    loadReflections().then((t) => (reflections = count(t))),
    ...Object.entries(MODELS).map(async ([name, file]) => {
      const { scene, animations } = count(await loader.parseAsync(await (await download(`/room/models/${file}.glb`)).arrayBuffer(), ""));
      scene.traverse((o) => {
        if (!o.isMesh) return;
        if (o.material.isMeshPhysicalMaterial) {
          // Real refraction draws the whole room a second time, too much for one small lens.
          const { name: called, color, map, normalMap, roughness, roughnessMap, metalness, metalnessMap, side } = o.material;
          o.material = new THREE.MeshStandardMaterial({ name: called, color, map, normalMap, roughness, roughnessMap, metalness, metalnessMap, side });
        }
        if (o.material.transparent) o.material = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.05, depthWrite: false });
        if (o.material.name.endsWith("_leaves")) o.material.userData = { cutout: true, thin: [0.75, 1, 0.3, 0.7] };
        if (o.material.name === "potted_plant_04") o.material.userData = { leaf: 1, thin: [0.75, 1, 0.3, 0.6] };
        if (o.material.name === "tea_set_01") o.material.userData = { thin: [1, 0.85, 0.7, 0.3] };
        o.castShadow = !o.material.transparent;
        o.receiveShadow = true;
      });
      models[name] = { scene, animations };
    }),
    ...TEXTURES.map(async (name) => {
      const t = count(await loadTexture(`${name}.webp`));
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
      if (!name.includes("normal") && !name.includes("arm")) t.colorSpace = THREE.SRGBColorSpace;
      textures[name] = t;
    }),
  ]);
  const dispose = () => {
    reflections.dispose();
    Object.values(textures).forEach((t) => t.dispose());
    for (const { scene } of Object.values(models)) {
      scene.traverse((o) => {
        if (!o.isMesh) return;
        o.geometry.dispose();
        for (const v of Object.values(o.material)) if (v?.isTexture) v.dispose();
        o.material.dispose();
      });
    }
  };
  return { models, textures, reflections, dispose };
}
