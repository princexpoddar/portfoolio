import * as THREE from "three";
import { LightProbeGrid } from "three/examples/jsm/lighting/LightProbeGrid.js";
import { HX, HZ } from "./house";

// Light bouncing around the room, measured at a grid of points. To keep that quick it's worked out on
// one plain copy of the room, coloured by the average of each surface, and never on the room itself.

const swatch = document.createElement("canvas");
swatch.width = swatch.height = 4;
const pen = swatch.getContext("2d", { willReadFrequently: true });
const averages = new Map();
function averageColor(material) {
  if (averages.has(material)) return averages.get(material);
  const c = new THREE.Color(1, 1, 1);
  if (material.map && !material.map.isDataTexture) {
    pen.drawImage(material.map.image, 0, 0, 4, 4);
    const d = pen.getImageData(0, 0, 4, 4).data;
    const sum = [0, 0, 0];
    for (let i = 0; i < 64; i++) if (i % 4 < 3) sum[i % 4] += d[i] / 255 / 16;
    c.setRGB(...sum, THREE.SRGBColorSpace);
  }
  c.multiply(material.color).multiplyScalar(1 - material.metalness * 0.4);
  averages.set(material, c);
  return c;
}

function plainCopy(root, skip, leftOut) {
  const [position, normal, color, order] = [[], [], [], []];
  const v = new THREE.Vector3();
  const size = new THREE.Vector3();
  const box = new THREE.Box3();
  const turn = new THREE.Matrix3();
  const visit = (o) => {
    if (skip.has(o)) return;
    o.children.forEach(visit);
    if (!o.isMesh || !o.material.isMeshStandardMaterial || o.material.transparent) return;
    const across = Math.max(...box.setFromObject(o).getSize(size).toArray());
    if (o.isInstancedMesh || across < 0.18) {
      if (across > 0.06) leftOut(o);
      return;
    }
    const { attributes, index } = o.geometry;
    const c = averageColor(o.material);
    turn.getNormalMatrix(o.matrixWorld);
    const from = position.length / 3;
    for (let i = 0; i < attributes.position.count; i++) {
      v.fromBufferAttribute(attributes.position, i).applyMatrix4(o.matrixWorld);
      position.push(v.x, v.y, v.z);
      v.fromBufferAttribute(attributes.normal, i).applyMatrix3(turn).normalize();
      normal.push(v.x, v.y, v.z);
      color.push(c.r, c.g, c.b);
    }
    if (index) for (const i of index.array) order.push(from + i);
    else for (let i = from; i < position.length / 3; i++) order.push(i);
  };
  root.updateMatrixWorld(true);
  visit(root);
  averages.clear();
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(order);
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  return m;
}

export function createBounce(renderer, house, small, effects) {
  const gl = renderer.getContext();
  const measured = Boolean(gl.getExtension("EXT_color_buffer_float"));
  const daylight = new THREE.Color();
  if (!measured) {
    const fill = new THREE.HemisphereLight("#ffffff", "#b08a60", 0);
    return {
      light: fill,
      bake: (sky) => {
        const { night } = sky.light;
        fill.color.setRGB(...sky.colors.low.map((c) => c / 255), THREE.SRGBColorSpace).lerp(new THREE.Color("#ffd3a0"), 0.35 + night * 0.4);
        fill.intensity = 2.2 - night * 1.2;
      },
      dispose: () => {},
    };
  }

  const grid = small ? new LightProbeGrid(8.5, 2.5, 6.9, 5, 3, 4) : new LightProbeGrid(8.5, 2.5, 6.9, 7, 3, 6);
  grid.position.set(0, 1.5, 0);
  grid._ensureTextures();
  if (!gl.getExtension("OES_texture_float_linear")) grid.texture.type = THREE.HalfFloatType;
  const model = plainCopy(house.root, new Set(house.small), effects.quickOccluder);
  const stage = new THREE.Scene();
  // Ground around the house, or the floor would reflect sky where it meets the walls
  const ground = new THREE.RingGeometry(1, 6, 4, 1, Math.PI / 4).scale(HX * Math.SQRT2, HZ * Math.SQRT2, 1).rotateX(-Math.PI / 2);
  ground.setAttribute("color", new THREE.Float32BufferAttribute(new Array(ground.attributes.position.count * 3).fill(0.12), 3));
  const around = new THREE.Mesh(ground, model.material);
  around.position.y = 0.003;
  // Between bakes it stands in the room itself, seen only in the floor.
  for (const o of [grid, ...house.lights]) effects.lightsReflection(o);

  return {
    light: grid,
    bake: (sky) => {
      const { night } = sky.light;
      daylight.setRGB(...sky.colors.low.map((c, i) => (c * 0.6 + sky.colors.top[i] * 0.4) / 255), THREE.SRGBColorSpace);
      // A little warmth, as if from the ground outside
      daylight.r *= 1.1 - night * 0.1;
      daylight.b *= 0.9 + night * 0.1;
      effects.setSky(daylight, 1.1 - night * 0.7);
      stage.background = daylight.multiplyScalar(5.8 - night * 5.3);
      // The lights step over to the copy and back.
      const home = grid.parent;
      const letGo = house.settle();
      const homes = house.lights.map((l) => l.parent);
      model.layers.set(0);
      stage.add(model, grid, ...house.lights);
      house.shadows();
      grid.bake(renderer, stage, { cubemapSize: 8, near: 0.05, far: 40, bounces: small ? 1 : 2 });
      house.lights.forEach((l, i) => homes[i].add(l));
      home.add(grid, model, around);
      effects.reflected(model, around);
      effects.quickOccluder(model);
      letGo();
      house.shadows();
    },
    dispose: () => {
      grid.dispose?.();
      model.geometry.dispose();
      ground.dispose();
      model.material.dispose();
    },
  };
}
