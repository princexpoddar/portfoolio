import * as THREE from "three";
import { THROUGH, withThrough } from "./effects";

// The cat has its own day: it sleeps by the fire or in the sun, gets up, wanders, sits and looks at you.
const NAPS = [
  [0.55, 0.98, 0.75],
  [0.25, 2.55, Math.PI * 0.9],
  [1.55, -2.35, 0.4],
  [-0.75, 0.95, 0.9],
  [2.3, 0.7, -1.2],
];
const SIZE = 0.66;
const LAYERS = 14;
const FUR = 0.028; // before scaling
const turnTo = (a, b, k) => a + (((((b - a) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * k;

// Fur is the same shape drawn again a little further out each time, with more and more cut away between the hairs.
// The skin is layer zero of the same shader, which saves the visitor's browser from preparing two.
function growFur(body, layers) {
  const { map } = body.material;
  body.material.dispose();
  const coats = [];
  for (let i = 0; i <= layers; i++) {
    const h = i / layers;
    const m = new THREE.MeshLambertMaterial({ map });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uH = { value: h };
      shader.vertexShader = `uniform float uH;\n${shader.vertexShader}`.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        transformed += objectNormal * uH * ${FUR.toFixed(3)};
        transformed.y -= uH * uH * ${(FUR * 0.45).toFixed(4)};`
      );
      shader.fragmentShader = `uniform float uH;\nfloat hair(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n${shader.fragmentShader}`.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        if (uH > 0.0) {
        // Eyes and nose stay smooth
        if (diffuseColor.r < 0.42 || diffuseColor.g > diffuseColor.r * 1.02) discard;
        vec2 cell = mat2(0.8, 0.6, -0.6, 0.8) * vMapUv * 560.0;
        vec2 id = floor(cell);
        float grows = hair(id);
        vec2 root = vec2(hair(id + 3.1), hair(id + 7.7)) * 0.5 + 0.25;
        if (grows < uH || length(fract(cell) - root) > 0.7 * (1.0 - uH * 0.75)) discard;
        diffuseColor.rgb *= 0.82 + 0.26 * uH + (grows - 0.5) * 0.12;
        }`
      )
        .replace("#include <lights_lambert_pars_fragment>", `#include <lights_lambert_pars_fragment>\n${THROUGH}`)
        .replace("#include <lights_fragment_begin>", `const vec4 thin = vec4(1.0, 0.62, 0.38, 0.6);\n${withThrough(THREE.ShaderChunk.lights_fragment_begin, "thin")}`);
    };
    m.customProgramCacheKey = () => "fur";
    if (i === 0) {
      body.material = m;
      continue;
    }
    const coat = new THREE.SkinnedMesh(body.geometry, m);
    coat.bind(body.skeleton, body.bindMatrix);
    coat.position.copy(body.position);
    coat.quaternion.copy(body.quaternion);
    coat.scale.copy(body.scale);
    coat.frustumCulled = false;
    coat.receiveShadow = true;
    coats.push(coat);
  }
  body.parent.add(...coats);
  return () => [body, ...coats].forEach((c) => c.material.dispose());
}

export function buildCat({ scene: model, animations }, floor, { calm, layers = LAYERS }) {
  const root = new THREE.Group();
  root.add(model);
  model.scale.setScalar(SIZE);
  // The file also has a rougher copy meant for far away.
  model.getObjectByName("cat_LOD1")?.removeFromParent();
  const body = model.getObjectByName("cat_LOD0");
  body.frustumCulled = false;
  const bones = {};
  model.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
    if (o.name === "Head") o.scale.setScalar(0.76);
  });
  const shave = growFur(body, layers);
  const shade = new THREE.Mesh(new THREE.CircleGeometry(0.2, 40), new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec2 vUv; void main() { float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(0.07, 0.035, 0.015, 0.62 * smoothstep(1.0, 0.1, d)); }",
  }));
  shade.rotation.x = -Math.PI / 2;
  shade.scale.set(0.8, 1.15, 1);
  shade.position.y = 0.003;
  root.add(shade);
  // The model's head is toy-sized; ours stays smaller whatever the animation says.
  for (const c of animations) c.tracks = c.tracks.filter((k) => k.name !== "Head.scale");
  const mixer = new THREE.AnimationMixer(model);
  const clips = Object.fromEntries(animations.map((c) => [c.name, mixer.clipAction(c)]));
  // These hold their last frame instead of starting over.
  for (const n of ["sit", "call"]) if (clips[n]) Object.assign(clips[n], { loop: THREE.LoopOnce, clampWhenFinished: true });
  let playing = null;
  const play = (name, fade = 0.35) => {
    if (playing === name || !clips[name]) return;
    const next = clips[name].reset().setEffectiveWeight(1).fadeIn(fade).play();
    if (name === "walk") next.timeScale = 1.15;
    if (playing) clips[playing].fadeOut(fade);
    playing = name;
  };

  const me = { x: NAPS[0][0], z: NAPS[0][1], turn: NAPS[0][2], path: [] };
  let nap = 0;
  let mood = "sleep"; // sleep, wake, walk, sit, petted
  let left = 14;
  const go = (next, seconds) => {
    mood = next;
    left = seconds;
  };
  play("sleep");

  // Asleep, the tail comes down around the body and the head rolls to one side.
  let asleep = 1;
  const bent = [[bones.Tail_1, -1.2, 0], [bones.Head, -0.42, 0.18]].map(([bone, x, z]) => ({ bone, x, z, rest: bone.quaternion.clone() }));
  // The mixer skips bones whose value hasn't changed, so each goes back to its own pose first.
  const animate = (dt) => {
    for (const { bone, rest } of bent) bone.quaternion.copy(rest);
    mixer.update(dt);
    for (const { bone, x, z, rest } of bent) {
      rest.copy(bone.quaternion);
      bone.rotateX(x * asleep).rotateZ(z * asleep);
    }
  };
  const update = (t, dt, you) => {
    left -= dt;
    let look = null;
    if (mood === "sleep") {
      play("sleep", 0.8);
      if (left < 0 && !calm) go("wake", 2.6);
    } else if (mood === "wake") {
      play("idle_alt");
      if (left < 0) {
        nap = (nap + 1 + Math.floor(Math.random() * (NAPS.length - 1))) % NAPS.length;
        me.path = floor.route([me.x, me.z], NAPS[nap].slice(0, 2));
        go("walk", 40);
      }
    } else if (mood === "walk") {
      play("walk");
      const next = me.path[0];
      if (!next || left < 0) go("sit", 9 + Math.random() * 8);
      else {
        const [dx, dz] = [next[0] - me.x, next[1] - me.z];
        const far = Math.hypot(dx, dz);
        const step = Math.min(far, dt * 0.55);
        if (far < 0.03) me.path.shift();
        else {
          me.x += (dx / far) * step;
          me.z += (dz / far) * step;
          look = Math.atan2(dx, dz);
        }
      }
    } else if (mood === "sit") {
      play("sit", 0.5);
      // Curious about you when you're close
      if (Math.hypot(you.x - me.x, you.z - me.z) < 2.6) look = Math.atan2(you.x - me.x, you.z - me.z);
      if (left < 0) go("sleep", 22 + Math.random() * 25);
    } else if (mood === "petted") {
      play(left > 2.4 ? "call" : "sit", 0.25);
      look = Math.atan2(you.x - me.x, you.z - me.z);
      if (left < 0) go("sit", 7);
    }
    if (look !== null) me.turn = turnTo(me.turn, look, Math.min(1, dt * 5));
    root.position.set(me.x, 0.004 + (Math.abs(me.x - 0.45) < 1.75 && Math.abs(me.z - 0.15) < 1.25 ? 0.012 : 0), me.z);
    root.rotation.y = me.turn;
    // Leans into the hand
    model.rotation.z = mood === "petted" ? Math.sin(t * 5) * 0.05 * Math.min(1, left) : 0;
    asleep += ((mood === "sleep" ? 1 : 0) - asleep) * Math.min(1, dt * 1.6);
    animate(calm && mood === "sleep" ? 0 : dt);
  };

  return {
    root,
    body,
    at: me,
    update,
    dispose: () => {
      shave();
      shade.geometry.dispose();
      shade.material.dispose();
    },
    pet: () => {
      me.path = [];
      go("petted", 3.6);
    },
  };
}
