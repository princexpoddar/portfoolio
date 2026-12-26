import * as THREE from "three";

const GRAVITY = 9.8;
const FULL = 34; // metres per second at full draw
const RINGS = 10;
export const QUIVER = 5;

// The bow in your hands, the arrows in flight, and the ones stuck in the wall.
// `target` is the group whose face looks along +z; `info` has its centre and radius.
export function createArchery(kit, scene, camera, target, info, sound, onShot) {
  const { box, rod, add, mat, ball } = kit;
  const face = info.x;

  const buildArrow = (parent) => {
    const g = new THREE.Group(); // the point is at the origin, the shaft runs back along +z
    rod(g, [0, 0, 0.03], [0, 0, 0.62], 0.0042, "oak");
    const tip = add(g, new THREE.ConeGeometry(0.009, 0.045, 12), "metal", 0, 0, 0.012);
    tip.rotation.x = -Math.PI / 2;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const f = box(g, 0.002, 0.026, 0.09, i ? "white" : "orange", Math.sin(a) * 0.017, Math.cos(a) * 0.017 - 0.013, 0.55, 0);
      f.rotation.z = -a;
    }
    parent.add(g);
    return g;
  };

  // Bow, seen from behind
  const bow = new THREE.Group();
  bow.scale.setScalar(0.62);
  bow.position.set(0.07, -0.12, -0.8);
  bow.rotation.z = -0.3;
  bow.visible = false;
  camera.add(bow);
  const curve = new THREE.CatmullRomCurve3(
    [[-0.44, 0.13], [-0.4, 0.1], [-0.2, 0.0], [0, -0.035], [0.2, 0.0], [0.4, 0.1], [0.44, 0.13]].map(([y, z]) => new THREE.Vector3(0, y, z))
  );
  const limbs = new THREE.Group();
  bow.add(limbs);
  add(limbs, new THREE.TubeGeometry(curve, 48, 0.011, 10), "walnut", 0, 0, 0);
  add(limbs, new THREE.CapsuleGeometry(0.019, 0.1, 6, 14), "orange", 0, -0.02, -0.032);
  ball(limbs, 0.04, "#c98d63", -0.012, -0.045, -0.026).scale.set(0.9, 1.25, 0.9);
  const cord = kit.keep(new THREE.BufferGeometry());
  cord.setAttribute("position", new THREE.Float32BufferAttribute(9, 3));
  bow.add(new THREE.Line(cord, kit.keep(new THREE.LineBasicMaterial({ color: "#f6f4ee" }))));
  const nocked = buildArrow(bow);
  bow.traverse((o) => (o.castShadow = false));

  const shot = []; // on their way or stuck
  const spot = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  let on = false;
  let drawing = false;
  let power = 0;
  let held = 0;
  let wait = 0;
  let left = QUIVER;
  let wobble = 0;
  const aim = { yaw: 0, pitch: 0 };

  const clear = () => {
    shot.splice(0).forEach(({ g }) => g.removeFromParent());
    left = QUIVER;
  };

  const loose = () => {
    if (!drawing) return;
    drawing = false;
    if (power < 0.18) return;
    const speed = FULL * (0.35 + 0.65 * power);
    const g = buildArrow(scene);
    g.scale.setScalar(1.9); // big enough to see across the room
    camera.getWorldDirection(ahead);
    // Sighted in at full draw, so a weaker pull falls short of the mark.
    const seconds = (camera.position.x - face) / FULL;
    const v = ahead.clone().multiplyScalar(speed);
    v.y += ((0.5 * GRAVITY * seconds + 0.06 / seconds) * speed) / FULL;
    g.position.copy(camera.position).y -= 0.06;
    shot.push({ g, v, flying: true, quiver: 0 });
    left -= 1;
    wait = 0.55;
    sound.play("loose", power);
    power = 0;
  };

  const land = (a, where, points) => {
    a.flying = false;
    a.quiver = 0.5;
    if (points === null) sound.play("miss");
    else {
      wobble = 1;
      target.attach(a.g);
      sound.play("hit");
      if (points === 10) sound.play("bullseye");
    }
    onShot({ points: points ?? 0, where, left });
  };

  const fly = (a, dt) => {
    const steps = 4;
    for (let i = 0; i < steps && a.flying; i++) {
      const h = dt / steps;
      a.v.y -= GRAVITY * h;
      a.g.position.addScaledVector(a.v, h);
      const p = a.g.position;
      const off = Math.hypot(p.y - info.y, p.z - info.z);
      if (p.x < face && off < info.r + 0.05) {
        p.x = face - 0.05;
        const ring = Math.floor((off / info.r) * RINGS);
        land(a, "target", ring < RINGS ? RINGS - ring : 0);
      } else if (p.x < -4.56) {
        p.x = -4.62;
        land(a, "wall", null);
      } else if (p.y < 0.01) {
        p.y = 0.004;
        land(a, "floor", null);
      } else if (Math.abs(p.z) > 3.78 || p.y > 3.09) {
        land(a, "wall", null);
      }
    }
    spot.copy(a.g.position).sub(a.v);
    if (a.flying) a.g.lookAt(spot);
  };

  const update = (t, dt) => {
    for (const a of shot) {
      if (a.flying) {
        // Object3D.lookAt points +z at the spot, and the shaft runs back along +z.
        fly(a, dt);
      } else if (a.quiver > 0) {
        a.quiver = Math.max(0, a.quiver - dt);
        a.g.children.forEach((c) => (c.position.x += Math.sin(t * 90) * 0.0016 * a.quiver));
      }
    }
    wobble = Math.max(0, wobble - dt * 1.6);
    target.rotation.x = Math.sin(t * 26) * 0.035 * wobble;

    bow.visible = on;
    if (!on) return;
    wait = Math.max(0, wait - dt);
    if (drawing) {
      power = Math.min(1, power + dt / 0.85);
      held += dt;
      sound.bend(power);
    } else {
      power = 0;
      held = 0;
      sound.bend(0);
    }
    const pull = 1 - (1 - power) ** 2;
    limbs.scale.set(1, 1 - pull * 0.09, 1 + pull * 0.75);
    const tipY = 0.44 * limbs.scale.y;
    const tipZ = 0.13 * limbs.scale.z;
    const back = 0.13 + pull * 0.27;
    cord.attributes.position.array.set([0, -tipY, tipZ, 0, 0, back, 0, tipY, tipZ]);
    cord.attributes.position.needsUpdate = true;
    cord.computeBoundingSphere();
    nocked.visible = wait === 0 && left > 0;
    nocked.position.set(-0.016, 0.02, back - 0.62);
    bow.position.y = -0.12 - (wait > 0 ? Math.sin((wait / 0.55) * Math.PI) * 0.07 : 0) + Math.sin(t * 1.4) * 0.002;
    bow.position.z = -0.8 + pull * 0.05;
  };

  // How far the hands drift: steady at full draw, shaky when held too long.
  const sway = (t) => {
    const s = 0.0035 * (1 - power * 0.6) + Math.min(0.012, Math.max(0, held - 2.4) * 0.006);
    return [Math.sin(t * 1.1) * s + Math.sin(t * 2.7) * s * 0.5, Math.sin(t * 1.7 + 1) * s];
  };

  mat("walnut");
  return {
    aim,
    sway,
    update,
    clear,
    loose,
    draw: () => {
      if (on && !drawing && wait === 0 && left > 0) drawing = true;
    },
    cancel: () => {
      drawing = false;
    },
    enter: () => {
      on = true;
      aim.yaw = aim.pitch = 0;
      clear();
    },
    leave: () => {
      on = false;
      drawing = false;
    },
    power: () => power,
  };
}
