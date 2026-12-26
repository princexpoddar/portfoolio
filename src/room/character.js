import * as THREE from "three";

const HIP = 0.66;
const mixTo = (v, to, k) => v + (to - v) * k;

// A small figure in an orange hoodie, facing +z. `update` blends between standing, walking,
// sitting, crouching and reaching.
export function buildCharacter(kit) {
  const { add, box, tube, ball, mat, keep } = kit;
  const root = new THREE.Group();
  const group = (parent, x, y, z) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  const SKIN = "#c98d63";
  const HAIR = "#231c1a";
  const JEANS = "#34475e";
  const limb = (parent, r, length, color) => add(parent, new THREE.CapsuleGeometry(r, length - r, 6, 16), color, 0, -length / 2, 0);

  const hips = group(root, 0, HIP, 0);
  box(hips, 0.27, 0.16, 0.19, JEANS, 0, -0.08, 0, 0.07);
  const chest = group(hips, 0, 0.05, 0);
  const jumper = add(chest, new THREE.CapsuleGeometry(0.145, 0.17, 8, 22), "orange", 0, 0.17, 0);
  jumper.scale.set(1.06, 1, 0.8);
  tube(chest, 0.133, 0.138, 0.05, "#c4431f", 0, -0.02, 0, 26).scale.z = 0.8;
  box(chest, 0.17, 0.09, 0.03, "#d44a24", 0, 0.05, 0.105, 0.014);
  const hood = add(chest, new THREE.TorusGeometry(0.09, 0.042, 12, 26), "#d44a24", 0, 0.335, -0.025);
  hood.rotation.x = Math.PI / 2 - 0.25;
  for (const s of [-1, 1]) box(chest, 0.009, 0.1, 0.009, "white", s * 0.035, 0.2, 0.124, 0.003);

  const neck = group(chest, 0, 0.35, 0);
  tube(neck, 0.045, 0.05, 0.07, SKIN, 0, -0.02, 0, 18);
  const head = group(neck, 0, 0.16, 0.005);
  ball(head, 0.142, SKIN, 0, 0, 0).scale.set(0.96, 1.05, 0.96);
  const cap = add(head, new THREE.SphereGeometry(0.153, 30, 18, 0, Math.PI * 2, 0, Math.PI * 0.52), HAIR, 0, 0.022, -0.014);
  cap.rotation.x = -0.42;
  for (const [x, y, z, r] of [[-0.075, 0.125, 0.07, 0.05], [0, 0.14, 0.085, 0.055], [0.07, 0.125, 0.07, 0.048], [0.1, 0.09, 0.03, 0.045], [-0.1, 0.09, 0.03, 0.045], [0.02, 0.15, 0, 0.07]]) ball(head, r, HAIR, x, y, z);
  for (const s of [-1, 1]) ball(head, 0.03, SKIN, s * 0.136, -0.01, 0).scale.set(0.5, 1, 0.8);
  ball(head, 0.016, "#bb7d55", 0, -0.012, 0.138);
  const eyes = [-1, 1].map((s) => ball(head, 0.016, "#1b1f24", s * 0.05, 0.015, 0.127));
  for (const s of [-1, 1]) {
    const brow = box(head, 0.04, 0.009, 0.01, HAIR, s * 0.05, 0.052, 0.128, 0.004);
    brow.rotation.z = -s * 0.1;
    const rim = add(head, new THREE.TorusGeometry(0.036, 0.0045, 8, 26), "dark", s * 0.05, 0.013, 0.137);
    rim.rotation.y = s * 0.16;
  }
  box(head, 0.03, 0.005, 0.005, "dark", 0, 0.014, 0.146, 0);
  const smile = add(head, new THREE.TorusGeometry(0.032, 0.0045, 6, 16, Math.PI * 0.7), "#7b4030", 0, -0.045, 0.125);
  smile.rotation.z = Math.PI * 1.15;

  const arms = [-1, 1].map((s) => {
    const shoulder = group(chest, s * 0.168, 0.275, 0);
    limb(shoulder, 0.049, 0.21, "orange");
    const elbow = group(shoulder, 0, -0.2, 0);
    limb(elbow, 0.044, 0.18, "orange");
    ball(elbow, 0.044, SKIN, 0, -0.2, 0);
    return { shoulder, elbow, s };
  });
  const legs = [-1, 1].map((s) => {
    const hip = group(hips, s * 0.072, -0.04, 0);
    limb(hip, 0.066, 0.3, JEANS);
    const knee = group(hip, 0, -0.29, 0);
    limb(knee, 0.057, 0.27, JEANS);
    box(knee, 0.105, 0.075, 0.2, "white", 0, -0.33, 0.035, 0.034);
    box(knee, 0.11, 0.024, 0.208, "blue", 0, -0.332, 0.035, 0.01);
    return { hip, knee, s };
  });

  const blob = add(root, new THREE.CircleGeometry(0.21, 28), keep(new THREE.MeshBasicMaterial({ color: "#1a1410", transparent: true, opacity: 0.2, depthWrite: false })), 0, 0.022, 0);
  blob.rotation.x = -Math.PI / 2;
  blob.castShadow = blob.receiveShadow = false;
  mat("orange");

  const now = { walk: 0, sit: 0, crouch: 0, reach: 0, type: 0, wave: 0, talk: 0 };
  let phase = 0;

  // `pose` holds the wanted amount of each posture; `speed` is metres per second.
  // Returns true on the frame a foot lands.
  const update = (t, dt, speed, pose, seatY) => {
    const k = Math.min(1, dt * 9);
    now.walk = mixTo(now.walk, Math.min(1, speed / 1.5), Math.min(1, dt * 12));
    for (const name of ["sit", "crouch", "reach", "type", "wave", "talk"]) now[name] = mixTo(now[name], pose[name] ?? 0, k);
    const before = Math.floor(phase / Math.PI);
    phase += dt * Math.min(15, speed * 4.1);
    const { walk, sit, crouch, reach, type, wave, talk } = now;
    const swing = Math.sin(phase);

    hips.position.y = HIP - crouch * 0.24 + sit * (seatY + 0.07 - HIP) + Math.abs(Math.cos(phase)) * 0.028 * walk - 0.012 * walk;
    hips.rotation.y = swing * 0.09 * walk;
    chest.rotation.set(0.1 * walk + crouch * 0.6 - sit * 0.06 + type * 0.12, -swing * 0.16 * walk, 0);
    chest.scale.setScalar(1 + Math.sin(t * 1.7) * 0.008);
    neck.rotation.set(-0.06 * walk - crouch * 0.15 + type * 0.03, Math.sin(t * 0.55) * 0.14 * (1 - walk) * (1 - type), Math.sin(t * 0.8) * 0.03 + talk * 0.12);
    const blink = Math.sin(t * 1.3) > 0.992 || Math.sin(t * 2.17 + 1) > 0.994 ? 0.12 : 1;
    eyes.forEach((e) => (e.scale.y = blink));

    for (const { hip, knee, s } of legs) {
      const stride = Math.sin(phase + (s > 0 ? 0 : Math.PI));
      const lift = Math.max(0, Math.cos(phase + (s > 0 ? 0 : Math.PI)));
      hip.rotation.x = -stride * 0.62 * walk - sit * 1.5 - crouch * 1.25;
      hip.rotation.z = s * 0.06 * sit;
      knee.rotation.x = lift * 0.95 * walk + sit * 1.45 + crouch * 1.85;
    }
    for (const { shoulder, elbow, s } of arms) {
      const stride = Math.sin(phase + (s > 0 ? Math.PI : 0));
      const right = s < 0 ? 1 : 0; // facing +z, the figure's right hand is on -x
      const keys = Math.sin(t * 19 + s) * 0.05 * type;
      const raise = right * reach;
      shoulder.rotation.x = -stride * 0.6 * walk - sit * 0.55 * (1 - type) - type * 0.72 - raise * 1.2 - crouch * right * 0.5 + right * talk * -1.1;
      shoulder.rotation.z = s * (0.13 + 0.05 * walk) - right * wave * 2.35 - right * talk * 0.35;
      elbow.rotation.x = -0.18 - 0.5 * walk - sit * 0.5 * (1 - type) - type * 0.85 + keys + raise * 0.05 - right * talk * 1.6;
      elbow.rotation.z = right * wave * (-0.35 + Math.sin(t * 9) * 0.45);
    }
    blob.visible = sit < 0.5;
    return walk > 0.2 && Math.floor(phase / Math.PI) !== before;
  };

  return { root, update };
}
