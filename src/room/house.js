import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mergeStatic } from "../lib/kit";
import { experience, person, toolkit } from "../data/portfolioData";
import { createSurfaces, drape } from "./surface";

// The room is 9.2 x 7.6 metres, +x to the right and +z towards the front.
export const HX = 4.6;
export const HZ = 3.8;
export const H = 3.1;
const T = 0.2;
const FONT = "Geist, sans-serif";
const SERIF = "Newsreader, Georgia, serif";
const QUARTER = Math.PI / 2;
const SAGE = "#8c9d86";
const CREAM = "#fff3e0";

const out = (t) => 1 - (1 - t) ** 3;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
// Moves `v` towards `to` at a steady rate, for things that open and close.
const toward = (v, to, by) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));
// A springy settle, 0 to 1, that runs a little past the end.
const spring = (t) => 1 - Math.exp(-6 * t) * Math.cos(11 * t);

function wrap(g, text, x, y, width, line) {
  let row = "";
  for (const word of text.split(" ")) {
    if (g.measureText(`${row}${word}`).width > width && row) {
      g.fillText(row.trim(), x, y);
      row = "";
      y += line;
    }
    row += `${word} `;
  }
  g.fillText(row.trim(), x, y);
  return y + line;
}

export function buildHouse(kit, { models, textures }) {
  const { mat, keep, add, box, tube, ball, rod, picture } = kit;
  const S = createSurfaces(kit, textures);
  const { board } = S;
  const root = new THREE.Group();
  const still = new THREE.Group(); // everything that never moves, merged at the end
  const near = new THREE.Group(); // what hangs on the two open walls and the ceiling
  const nearStill = new THREE.Group();
  near.add(nearStill);
  root.add(still, near);
  const small = []; // left out when the bounced light is worked out, to save time
  const updates = [];
  const solids = []; // [x0, x1, z0, z1], what you walk around
  const block = (x, z, w, d) => solids.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]);
  const group = (parent, x, y, z, turn = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = turn;
    parent.add(g);
    return g;
  };
  const place = (name, parent, x, y, z, turn = 0, scale = 1) => {
    const g = models[name].scene.clone(true);
    g.position.set(x, y, z);
    g.rotation.y = turn;
    g.scale.setScalar(scale);
    parent.add(g);
    return g;
  };
  const label = (parent, w, h, texture, x, y, z, extra) => {
    const m = add(parent, new THREE.PlaneGeometry(w, h), keep(new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9, ...extra })), x, y, z);
    m.castShadow = false;
    return m;
  };

  // Soft dark patches where things meet the floor, which the bounced light is too coarse to catch.
  const softTex = picture(128, 128, (g) => {
    const d = g.createImageData(128, 128);
    for (let y = 0; y < 128; y++)
      for (let x = 0; x < 128; x++) {
        const u = clamp01((1 - Math.abs(x / 63.5 - 1)) / 0.42);
        const v = clamp01((1 - Math.abs(y / 63.5 - 1)) / 0.42);
        d.data[(y * 128 + x) * 4 + 3] = 255 * (u * u * (3 - 2 * u)) * (v * v * (3 - 2 * v));
      }
    g.putImageData(d, 0, 0);
  });
  const shadeMat = (o) => {
    const m = keep(new THREE.MeshBasicMaterial({ map: softTex, color: "#1a0f08", transparent: true, opacity: o, depthWrite: false }));
    return m;
  };
  const [soft, hard] = [shadeMat(0.26), shadeMat(0.42)];
  const under = (x, z, w, d, turn = 0, material = soft, y = 0.004, parent = root) => {
    const m = add(parent, new THREE.PlaneGeometry(w * 1.45, d * 1.45), material, x, y, z);
    m.rotation.set(-QUARTER, 0, turn);
    m.castShadow = m.receiveShadow = false;
    small.push(m);
    return m;
  };

  // ---- Shell: parquet, sage panelling, plaster, beams
  box(still, HX * 2 + T, 0.28, HZ * 2 + T, "slab", -T / 2, -0.34, -T / 2, 0.03);
  const floorMat = keep(
    new THREE.MeshStandardMaterial({
      map: textures["floor-color"],
      normalMap: textures["floor-normal"],
      roughnessMap: textures["floor-arm"],
      normalScale: new THREE.Vector2(0.8, 0.8),
      color: "#ffe9d2",
      roughness: 1.5, // the map runs glossy, and lamps would leave white spots on it
      userData: { floor: 1, grain: [0.16, 0.35, 0.03, 1] },
    })
  );
  const parquet = add(still, drape(new THREE.BoxGeometry(HX * 2, 0.06, HZ * 2), 2.3), floorMat, 0, -0.03, 0);
  parquet.castShadow = false;

  const DADO = 0.98;
  const wallMat = S.plaster(CREAM);
  // Shadows are cast by the outer face, or sunlight creeps in where things meet the wall.
  wallMat.shadowSide = THREE.FrontSide;
  const sage = S.painted(SAGE);
  const trim = S.painted("#fbf6ec");
  const rail = (g, a, b, y, h, d, m = sage) => b - a > 0.02 && board(g, b - a, h, d, m, (a + b) / 2, y, d / 2 - 0.002, 0.008, 1.6);
  // One wall seen from inside, `length` wide and facing +z, with openings [x0, x1, y0, y1].
  const wall = (parent, length, holes, at, turn, { solid = true, gaps = [] } = {}) => {
    const g = group(parent, ...at, turn);
    const piece = (a, b, lo, hi) => {
      if (b - a < 0.001) return;
      const shape = solid ? new THREE.BoxGeometry(b - a, hi - lo, T) : new THREE.PlaneGeometry(b - a, hi - lo);
      const m = add(g, drape(shape, 2.6), wallMat, (a + b) / 2, (lo + hi) / 2, solid ? -T / 2 : 0);
      m.castShadow = solid;
    };
    let x = -length / 2;
    for (const [x0, x1, y0, y1] of holes) {
      piece(x, x0, 0, H);
      piece(x0, x1, 0, y0);
      piece(x0, x1, y1, H);
      x = x1;
    }
    piece(x, length / 2, 0, H);
    // Panelling between the gaps (doors and the hearth)
    let from = -length / 2;
    for (const [a, b] of [...gaps, [length / 2, length / 2]]) {
      const w = a - from;
      if (w > 0.05) {
        const skin = add(g, drape(new THREE.PlaneGeometry(w, DADO), 1.6), sage, from + w / 2, DADO / 2, 0.006);
        skin.castShadow = false;
        rail(g, from, a, 0, 0.15, 0.034);
        rail(g, from, a, 0.15, 0.018, 0.022);
        rail(g, from, a, DADO - 0.05, 0.05, 0.05);
        rail(g, from, a, DADO - 0.075, 0.025, 0.03);
        const count = Math.max(1, Math.round(w / 0.82));
        const each = w / count;
        for (let i = 0; i < count; i++) {
          const [p, q] = [from + i * each + 0.085, from + (i + 1) * each - 0.085];
          rail(g, p, q, 0.25, 0.022, 0.024);
          rail(g, p, q, 0.82, 0.022, 0.024);
          for (const s of [p, q - 0.022]) board(g, 0.022, 0.59, 0.024, sage, s + 0.011, 0.25, 0.01, 0.006, 1.6);
        }
      }
      from = b;
    }
    // Cornice
    rail(g, -length / 2, length / 2, H - 0.09, 0.09, 0.06, trim);
    rail(g, -length / 2, length / 2, H - 0.13, 0.04, 0.035, trim);
    return g;
  };
  const BIG = { x0: 0.3, x1: 2.5, y0: 0.62, y1: 2.68 };
  const SIDE = { x0: -0.98, x1: 0.78, y0: 1.02, y1: 2.62 };
  wall(still, HX * 2, [[BIG.x0, BIG.x1, BIG.y0, BIG.y1]], [0, 0, -HZ], 0, { gaps: [[BIG.x0 - 0.12, BIG.x1 + 0.12]] });
  const side = wall(still, HZ * 2, [[SIDE.x0, SIDE.x1, SIDE.y0, SIDE.y1]], [-HX, 0, 0], QUARTER);
  box(still, T, H + 0.05, T, "wall", -HX - T / 2, 0, -HZ - T / 2, 0);
  for (const [l, x, z, turn] of [[HX * 2 + T, -T / 2, -HZ - T / 2, 0], [HZ * 2, -HX - T / 2, 0, QUARTER]]) {
    const cap = board(still, l, 0.05, T + 0.05, trim, x, H, z, 0.01);
    cap.rotation.y = turn;
  }
  const HEARTH = 0.7; // centre of the fireplace along the front wall
  wall(nearStill, HX * 2, [], [0, 0, HZ], Math.PI, { solid: false, gaps: [[-HEARTH - 0.83, -HEARTH + 0.83]] });
  const DOOR = 1.2;
  const right = wall(nearStill, HZ * 2, [], [HX, 0, 0], -QUARTER, { solid: false, gaps: [[DOOR - 0.6, DOOR + 0.6]] });
  const ceiling = add(nearStill, drape(new THREE.PlaneGeometry(HX * 2, HZ * 2), 2.6), S.plaster("#fdf8ef"), 0, H, 0);
  ceiling.rotation.x = QUARTER;
  // The roof keeps the sun out even when it's hidden for the view from above.
  const unseen = keep(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.DoubleSide }));
  // The two near walls can be taken away, so these keep the sun out behind them.
  add(root, new THREE.BoxGeometry(HX * 2 + T * 2, H + 0.4, T), unseen, 0, H / 2, HZ + T / 2 + 0.01);
  add(root, new THREE.BoxGeometry(T, H + 0.4, HZ * 2 + T * 2), unseen, HX + T / 2 + 0.01, H / 2, 0);
  // And these close the seams at the corners.
  for (const [x, z] of [[-1, -1], [-1, 1], [1, -1]]) add(root, new THREE.BoxGeometry(T * 1.8, H + 0.4, T * 1.8), unseen, x * (HX + T * 0.92), H / 2, z * (HZ + T * 0.92));
  const roof = add(root, new THREE.BoxGeometry(HX * 2 + T, 0.1, HZ * 2 + T), unseen, -T / 2, H + 0.1, -T / 2);
  roof.receiveShadow = false;
  for (const x of [-3.1, -1.05, 1.05, 3.1]) board(nearStill, 0.17, 0.17, HZ * 2, S.dark, x, H - 0.17, 0, 0.012, 1.1);

  // Door, with four panels and a brass handle
  const door = group(near, HX - 0.01, 0, DOOR, -QUARTER);
  board(door, 0.98, 2.14, 0.04, S.walnut, 0, 0, 0.015, 0.004, 1.2);
  for (const [y, h] of [[0.2, 0.72], [1.06, 0.92]])
    for (const s of [-1, 1]) {
      board(door, 0.36, h, 0.02, S.dark, s * 0.225, y, 0.032, 0.008, 1.2);
      board(door, 0.28, h - 0.08, 0.02, S.walnut, s * 0.225, y + 0.04, 0.042, 0.01, 1.2);
    }
  for (const s of [-1, 1]) board(door, 0.11, 2.24, 0.06, trim, s * 0.545, 0, 0.026, 0.01, 1.6);
  board(door, 1.24, 0.13, 0.07, trim, 0, 2.16, 0.03, 0.01, 1.6);
  tube(door, 0.026, 0.026, 0.012, S.brass, 0.41, 1.0, 0.05).rotation.x = QUARTER;
  rod(door, [0.41, 1.006, 0.05], [0.41, 1.006, 0.09], 0.009, S.brass);
  rod(door, [0.41, 1.006, 0.09], [0.3, 1.0, 0.092], 0.01, S.brass);
  // Pegs with a scarf, by the door
  const pegs = group(right, 2.55, 1.72, 0.02);
  board(pegs, 0.9, 0.1, 0.03, S.walnut, 0, -0.05, 0, 0.01);
  for (let i = 0; i < 4; i++) {
    rod(pegs, [-0.33 + i * 0.22, 0, 0], [-0.33 + i * 0.22, 0.03, 0.08], 0.01, S.brass);
    ball(pegs, 0.017, S.brass, -0.33 + i * 0.22, 0.034, 0.088);
  }
  const drop = (w, h, folds, depth) => {
    const g = new THREE.PlaneGeometry(w, h, 40, 14);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / w + 0.5;
      const low = 0.5 - p.getY(i) / h;
      p.setZ(i, Math.sin(u * Math.PI * 2 * folds + low) * depth * (0.55 + low * 0.7));
    }
    g.computeVertexNormals();
    return g;
  };
  for (const [x, h, c] of [[-0.11, 0.95, "#8f4632"], [-0.07, 0.72, "#7d3b2a"]]) add(pegs, drop(0.15, h, 2.4, 0.016), S.linen(c, { side: THREE.DoubleSide }), x, 0.03 - h / 2, 0.085 + (h < 0.8 ? 0.025 : 0));

  // ---- Windows: deep sills, sashes, glass
  const glassMat = keep(new THREE.MeshBasicMaterial({ color: "#dfeaf0", transparent: true, opacity: 0.06, depthWrite: false }));
  const sash = (parent, w, h, s, bars) => {
    const at = (x) => -s * x;
    for (const x of [0.03, w - 0.03]) board(parent, 0.06, h, 0.05, trim, at(x), 0, 0, 0.008, 1.6);
    for (const y of [0, h - 0.06]) board(parent, w, 0.06, 0.05, trim, at(w / 2), y, 0, 0.008, 1.6);
    for (const y of bars) board(parent, w - 0.08, 0.026, 0.034, trim, at(w / 2), h * y, 0, 0.006, 1.6);
    const pane = add(parent, new THREE.PlaneGeometry(w - 0.1, h - 0.1), glassMat, at(w / 2), h / 2, 0);
    pane.castShadow = pane.receiveShadow = false;
  };
  const surround = (g, { x0, x1, y0, y1 }) => {
    const mid = (x0 + x1) / 2;
    board(g, x1 - x0 + 0.34, 0.055, 0.46, trim, mid, y0 - 0.055, 0.03, 0.014, 1.6);
    for (const [x, s] of [[x0, -1], [x1, 1]]) {
      board(g, 0.13, y1 - y0 + 0.13, 0.05, trim, x + s * 0.065, y0, 0.018, 0.012, 1.6);
      board(g, 0.03, y1 - y0, T, trim, x - s * 0.015, y0, -T / 2, 0, 1.6);
    }
    board(g, x1 - x0 + 0.3, 0.13, 0.06, trim, mid, y1, 0.02, 0.012, 1.6);
    board(g, x1 - x0, 0.03, T, trim, mid, y1 - 0.03, -T / 2, 0, 1.6);
  };
  const back = group(still, 0, 0, -HZ);
  // Panelling carries on under the big window, only lower.
  const LOW = [BIG.x0 - 0.12, BIG.x1 + 0.12];
  add(back, drape(new THREE.PlaneGeometry(LOW[1] - LOW[0], 0.57), 1.6), sage, (LOW[0] + LOW[1]) / 2, 0.285, 0.006).castShadow = false;
  rail(back, ...LOW, 0, 0.15, 0.034);
  rail(back, ...LOW, 0.15, 0.018, 0.022);
  for (let i = 0; i < 3; i++) {
    const each = (LOW[1] - LOW[0]) / 3;
    const [p, q] = [LOW[0] + i * each + 0.085, LOW[0] + (i + 1) * each - 0.085];
    for (const y of [0.23, 0.48]) rail(back, p, q, y, 0.022, 0.024);
    for (const x of [p, q - 0.022]) board(back, 0.022, 0.27, 0.024, sage, x + 0.011, 0.23, 0.01, 0.006, 1.6);
  }
  surround(back, BIG);
  surround(side, SIDE);
  for (const s of [-1, 1]) {
    const g = group(side, s < 0 ? SIDE.x0 + 0.03 : SIDE.x1 - 0.03, SIDE.y0, -0.12);
    sash(g, (SIDE.x1 - SIDE.x0) / 2 - 0.035, SIDE.y1 - SIDE.y0 - 0.03, s, [0.5]);
  }
  const mid = (BIG.x0 + BIG.x1) / 2;
  const sashes = [-1, 1].map((s) => {
    const g = group(root, s < 0 ? BIG.x0 + 0.03 : BIG.x1 - 0.03, BIG.y0, -HZ - 0.1);
    sash(g, mid - BIG.x0 - 0.035, BIG.y1 - BIG.y0 - 0.03, s, [0.36, 0.68]);
    const w = mid - BIG.x0 - 0.065;
    rod(g, [-s * w, 0.95, 0.03], [-s * w, 1.06, 0.045], 0.007, S.brass);
    tube(g, 0.014, 0.014, 0.05, S.brass, -s * w, 0.92, 0.03, 12);
    return g;
  });
  let opened = 0;
  updates.push((t, dt, on) => {
    opened = toward(opened, on === "window" ? 1 : 0, dt * 0.8);
    const a = -(opened ? spring(opened) * 1.75 : 0) + Math.sin(t * 0.8) * 0.025 * opened;
    sashes[0].rotation.y = -a;
    sashes[1].rotation.y = a;
  });

  // Linen curtains that breathe, and billow when the window opens
  rod(still, [BIG.x0 - 0.5, 2.86, -HZ + 0.13], [BIG.x1 + 0.5, 2.86, -HZ + 0.13], 0.014, S.brass);
  for (const x of [BIG.x0 - 0.52, BIG.x1 + 0.52]) ball(still, 0.03, S.brass, x, 2.86, -HZ + 0.13);
  const curtains = [BIG.x0 - 0.2, BIG.x1 + 0.2].map((x, i) => {
    const g = keep(new THREE.PlaneGeometry(0.62, 2.78, 84, 14));
    const uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 2.2, uv.getY(k) * 4.6);
    add(root, g, S.linen("#fff3e0", { side: THREE.DoubleSide, userData: { thin: [1, 0.86, 0.66, 0.75] } }), x, 1.45, -HZ + 0.15);
    for (let k = 0; k < 9; k++) {
      const ring = add(still, new THREE.TorusGeometry(0.021, 0.0035, 6, 16), S.brass, x - 0.26 + k * 0.065, 2.852, -HZ + 0.13);
      ring.rotation.y = QUARTER;
    }
    return { g, p: g.attributes.position, rest: Float32Array.from(g.attributes.position.array), i };
  });
  let still2 = 0;
  updates.push((t) => {
    // Indoors the air barely moves, so every third frame is plenty.
    if (!opened && still2++ % 3) return;
    for (const { g, p, rest, i } of curtains) {
      for (let k = 0; k < p.count; k++) {
        const x = rest[k * 3];
        const low = 0.5 - rest[k * 3 + 1] / 2.78;
        const fold = Math.sin(x * 72 + Math.sin(low * 3 + i) * 0.5);
        p.setX(k, x * (1 - 0.16 * Math.sin(low * Math.PI) * (1 - opened)));
        p.setZ(k, fold * (0.03 + low * 0.018) + Math.sin(t * 1.25 + i * 2 + x * 4) * low * (0.008 + opened * 0.1) + low * low * opened * 0.22);
      }
      p.needsUpdate = true;
      g.computeVertexNormals();
    }
  });
  place("succulent", root, BIG.x0 + 0.36, BIG.y0, -HZ + 0.12, 0.6, 1.05);
  place("jug", root, BIG.x1 - 0.32, BIG.y0, -HZ + 0.12, 0.4, 0.75);
  // Dried stems in the jug
  const stems = group(root, BIG.x1 - 0.32, BIG.y0 + 0.24, -HZ + 0.12);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const tip = [Math.sin(a) * 0.09, 0.26 + (i % 4) * 0.05, Math.cos(a) * 0.07];
    rod(stems, [0, -0.05, 0], tip, 0.0018, "#a98a55");
    for (let k = 0; k < 7; k++) ball(stems, 0.009 - k * 0.0006, k % 2 ? "#d8b878" : "#c9a262", tip[0] * (0.72 + k * 0.06) + Math.sin(k * 3) * 0.006, tip[1] * (0.72 + k * 0.06), tip[2] * (0.72 + k * 0.06) + Math.cos(k * 3) * 0.006).scale.y = 1.7;
  }

  // ---- Desk
  const DX = -2.05;
  const DZ = -3.32;
  const TOP = 0.765;
  const desk = group(still, DX, 0, DZ);
  block(DX, DZ, 2.35, 0.95);
  board(desk, 2.3, 0.045, 0.86, S.walnut, 0, 0.72, 0, 0.012, 1.1);
  board(desk, 2.12, 0.09, 0.03, S.walnut, 0, 0.63, -0.36, 0.004, 1.1);
  for (const s of [-1, 1]) {
    const box3 = group(desk, s * 0.86, 0, 0);
    board(box3, 0.5, 0.36, 0.72, S.walnut, 0, 0.36, 0, 0.006, 1.1);
    for (const y of [0.375, 0.545]) {
      board(box3, 0.47, 0.16, 0.02, S.walnut, 0, y, 0.365, 0.006, 1.1);
      rod(box3, [-0.06, y + 0.08, 0.385], [0.06, y + 0.08, 0.385], 0.006, S.brass);
      for (const k of [-0.055, 0.055]) rod(box3, [k, y + 0.08, 0.37], [k, y + 0.08, 0.386], 0.004, S.brass);
    }
    for (const x of [-0.2, 0.2])
      for (const z of [-0.3, 0.3]) {
        const leg = add(box3, drape(new THREE.CylinderGeometry(0.022, 0.013, 0.37, 16), 0.9), S.walnut, x + s * 0.02, 0.18, z);
        leg.rotation.z = s * (x * s > 0 ? 0.1 : 0);
        tube(box3, 0.014, 0.014, 0.03, S.brass, x + s * 0.02 + (x * s > 0 ? s * 0.018 : 0), 0, z, 14);
      }
  }
  under(DX, DZ, 2.3, 0.86);
  // Leather mat, keyboard, mouse, notebook, mug
  board(desk, 0.92, 0.004, 0.38, mat("#4a3226", { roughness: 0.7 }), 0, TOP, 0.2, 0.002);
  const keys = group(desk, -0.06, TOP + 0.004, 0.2);
  board(keys, 0.36, 0.014, 0.125, mat("#d9d7d1", { metalness: 0.5, roughness: 0.4 }), 0, 0, 0, 0.006);
  for (let r = 0; r < 5; r++) {
    let x = -0.168;
    for (let c = 0; x < 0.16; c++) {
      const w = r === 4 && c === 3 ? 0.11 : c === 0 ? 0.02 + r * 0.004 : 0.0195;
      if (x + w > 0.172) break;
      box(keys, w, 0.007, 0.0185, r === 4 && c === 3 ? "#d8512c" : (r + c) % 13 ? "#f4f1ea" : "#c9c3b6", x + w / 2, 0.012, -0.046 + r * 0.0228, 0.003);
      x += w + 0.0035;
    }
  }
  const mouse = ball(desk, 0.05, "#f4f1ea", 0.26, TOP + 0.012, 0.21);
  mouse.scale.set(0.62, 0.36, 1.05);
  const note = group(desk, 0.5, TOP, 0.17, -0.22);
  board(note, 0.16, 0.014, 0.22, mat("#8c3b26", { roughness: 0.75 }), 0, 0, 0, 0.004);
  board(note, 0.152, 0.01, 0.212, "cream", 0.002, 0.002, 0, 0);
  rod(note, [0.03, 0.02, 0.09], [0.06, 0.02, -0.06], 0.0045, S.black);
  rod(note, [0.06, 0.02, -0.06], [0.0625, 0.02, -0.072], 0.002, S.brass);
  const mug = group(still, DX - 0.42, TOP, DZ + 0.16, 0.7);
  add(mug, new THREE.LatheGeometry([[0, 0], [0.034, 0], [0.039, 0.006], [0.04, 0.088], [0.0375, 0.09], [0.036, 0.086], [0.035, 0.01], [0, 0.008]].map(([x, y]) => new THREE.Vector2(x, y)), 36), mat("#e9e2d3", { roughness: 0.35, side: THREE.DoubleSide }), 0, 0, 0);
  tube(mug, 0.0355, 0.0355, 0.002, mat("#3a2115", { roughness: 0.2 }), 0, 0.074, 0, 30);
  const ear = add(mug, new THREE.TorusGeometry(0.024, 0.005, 10, 24), mat("#e9e2d3", { roughness: 0.35 }), 0.044, 0.046, 0);
  ear.scale.y = 1.15;
  const steamTex = picture(64, 128, (g) => {
    const s = g.createRadialGradient(32, 64, 2, 32, 64, 32);
    s.addColorStop(0, "rgba(255,255,255,.55)");
    s.addColorStop(1, "rgba(255,255,255,0)");
    g.setTransform(1, 0, 0, 2, 0, -64);
    g.fillStyle = s;
    g.fillRect(0, 0, 64, 128);
  });
  const steam = [0, 1, 2, 3].map((i) => {
    const m = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: steamTex, transparent: true, depthWrite: false })));
    root.add(m);
    small.push(m);
    return { m, i };
  });
  updates.push((t) => {
    for (const { m, i } of steam) {
      const k = (t * 0.22 + i / 4) % 1;
      m.position.set(DX - 0.42 + Math.sin(k * 5 + i * 2) * 0.012, TOP + 0.09 + k * 0.17, DZ + 0.16);
      m.scale.set(0.045 + k * 0.05, 0.09 + k * 0.07, 1);
      m.material.opacity = Math.sin(Math.PI * k) * 0.22;
    }
  });
  place("deskLamp", root, DX - 0.92, TOP + 0.09, DZ - 0.2, 0.85, 0.85);
  place("photo", root, DX + 0.98, TOP, DZ - 0.24, -QUARTER - 0.35, 1);
  // A cup of pens
  const pens = group(still, DX + 0.76, TOP, DZ - 0.24);
  tube(pens, 0.036, 0.033, 0.1, S.brass, 0, 0, 0, 30);
  ["#d8512c", "#2f5d78", "#e2b04a", "#17181a", "#6b8a5e"].forEach((c, i) => {
    const a = i * 1.3;
    rod(pens, [Math.sin(a) * 0.012, 0.02, Math.cos(a) * 0.012], [Math.sin(a) * 0.034, 0.155 + (i % 3) * 0.012, Math.cos(a) * 0.034], 0.0038, c);
  });

  // Monitor
  const SCREEN = { x: DX, y: 1.2, z: DZ - 0.17, w: 0.96, h: 0.54 };
  const monitor = group(still, DX, 0, DZ - 0.2);
  board(monitor, 0.28, 0.012, 0.19, S.steel, 0, TOP, 0, 0.005);
  board(monitor, 0.05, 0.3, 0.012, S.steel, 0, TOP + 0.01, -0.05, 0.004).rotation.x = -0.05;
  board(monitor, SCREEN.w + 0.02, SCREEN.h + 0.02, 0.024, S.black, 0, SCREEN.y - SCREEN.h / 2 - 0.01, 0.012, 0.01);
  const screenMat = keep(new THREE.MeshBasicMaterial({ map: textures["screen-day"], toneMapped: false }));
  const screen = add(root, new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), screenMat, SCREEN.x, SCREEN.y, SCREEN.z + 0.0);
  screen.position.z = DZ - 0.1745 + 0.0005;
  SCREEN.z = screen.position.z;
  screen.castShadow = screen.receiveShadow = false;

  const CH = [DX, -2.42];
  const chair = place("chair", root, CH[0] + 0.12, 0, CH[1] + 0.12, Math.PI + 0.35, 1);
  under(CH[0] + 0.1, CH[1] + 0.1, 0.5, 0.55);
  let pulled = 0;
  updates.push((t, dt, on) => {
    pulled = toward(pulled, on === "projects" ? 1 : 0, dt * 1.5);
    chair.position.z = CH[1] + 0.12 + out(pulled) * 0.25;
  });

  // ---- Alarm clock
  const DIAL = 0.0646;
  const CLOCK = [DX + 0.36, TOP, DZ - 0.02];
  const clock = group(root, CLOCK[0] + 0.28, CLOCK[1], CLOCK[2] - 0.1, 0);
  const ticker = place("clock", clock, 0, 0, 0, 0.12, 1.25);
  // Each hand gets a pivot at the middle of the dial, set so that zero points at twelve.
  const hands = ["houd_hand", "minute_hand", "second_hand"].map((name) => {
    const hand = ticker.getObjectByName(name);
    const pivot = new THREE.Group();
    pivot.position.set(0, DIAL, 0);
    ticker.add(pivot);
    ticker.updateMatrixWorld(true);
    pivot.attach(hand);
    const tip = new THREE.Vector3();
    const v = new THREE.Vector3();
    hand.traverse((o) => {
      if (!o.isMesh) return;
      for (let i = 0; i < o.geometry.attributes.position.count; i++) {
        pivot.worldToLocal(o.localToWorld(v.fromBufferAttribute(o.geometry.attributes.position, i)));
        if (Math.hypot(v.x, v.y) > Math.hypot(tip.x, tip.y)) tip.copy(v);
      }
    });
    return { pivot, rest: Math.atan2(tip.x, tip.y) };
  });
  let ringing = 0;
  const setHands = (hour, seconds) => {
    [hour / 12, hour % 1, seconds / 60].forEach((turn, i) => {
      hands[i].pivot.rotation.z = hands[i].rest - turn * Math.PI * 2;
    });
  };
  updates.push((t, dt) => {
    ringing = Math.max(0, ringing - dt);
    const k = Math.min(1, ringing * 2);
    ticker.rotation.z = Math.sin(t * 62) * 0.07 * k;
    ticker.position.set(Math.sin(t * 47) * 0.004 * k, Math.abs(Math.sin(t * 31)) * 0.014 * k, 0);
  });

  // ---- Printer on a small oak stand
  const PX = -0.42;
  const stand = group(still, PX, 0, -3.45);
  block(PX, -3.48, 0.62, 0.62);
  under(PX, -3.45, 0.6, 0.5);
  for (const y of [0.08, 0.5]) board(stand, 0.6, 0.03, 0.48, S.oak, 0, y, 0, 0.006);
  for (const x of [-0.285, 0.285]) for (const z of [-0.225, 0.225]) board(stand, 0.03, 0.53, 0.03, S.oak, x, 0, z, 0.005);
  for (let i = 0; i < 6; i++) board(stand, 0.3 - (i % 3) * 0.02, 0.018, 0.21, ["#e8e2d4", "#c86a45", "#f3efe4", "#45657a", "#e6dcc4", "#8a9a7c"][i], -0.08 + (i % 2) * 0.012, 0.11 + i * 0.018, 0.02, 0.002);
  const machine = group(still, PX, 0.53, -3.45);
  board(machine, 0.46, 0.17, 0.36, "#eeebe4", 0, 0, 0, 0.022);
  board(machine, 0.44, 0.012, 0.34, "#dcd8ce", 0, 0.17, 0, 0.005);
  board(machine, 0.4, 0.045, 0.02, S.black, 0, 0.052, 0.173, 0.006);
  board(machine, 0.09, 0.03, 0.006, S.gloss("#1b2a30"), -0.14, 0.125, 0.18, 0.002);
  for (let i = 0; i < 3; i++) ball(machine, 0.007, i ? "#b9b4a8" : "#6fbf73", 0.1 + i * 0.03, 0.14, 0.18);
  board(machine, 0.3, 0.006, 0.14, "#d3cec2", 0, 0.045, 0.235, 0.002);
  board(machine, 0.27, 0.16, 0.012, "#e2ded4", 0, 0.17, -0.13, 0.004).rotation.x = -0.28;
  board(machine, 0.22, 0.17, 0.004, "#ffffff", 0, 0.18, -0.118, 0).rotation.x = -0.28;
  const sheetTex = picture(420, 594, (g, w, h) => {
    g.fillStyle = "#fdfcf8";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#1c1813";
    g.font = `400 40px ${SERIF}`;
    g.fillText(person.name, 36, 72);
    g.fillStyle = "#c9431d";
    g.fillRect(36, 90, 74, 4);
    g.fillStyle = "#8d857a";
    for (let i = 0; i < 24; i++) if (i % 7 !== 6) g.fillRect(36, 122 + i * 18, 348 - ((i * 53) % 130), 5);
  });
  const slot = group(root, PX, 0.59, -3.27);
  slot.rotation.x = 0.2;
  const paper = label(slot, 0.21, 0.297, sheetTex, 0, 0, 0, { side: THREE.DoubleSide });
  paper.rotation.x = -QUARTER;
  small.push(paper);
  let printed = 0;
  updates.push((t, dt, on) => {
    printed = toward(printed, on === "resume" ? 1 : 0, on === "resume" ? dt / 1.5 : dt * 2);
    paper.visible = printed > 0.01;
    const k = Math.min(1, (Math.floor(printed * 9) + out((printed * 9) % 1)) / 9);
    paper.position.z = -0.15 + k * 0.28;
  });

  // ---- Side table and a rotary phone
  const TX = 3.02;
  place("sideTable", root, TX, 0, -3.38, 0, 1);
  block(TX, -3.4, 0.5, 0.55);
  under(TX, -3.38, 0.4, 0.4);
  const phone = group(root, TX, 0.762, -3.37, -0.22);
  const red = S.gloss("#b3261e");
  const profile = new THREE.Shape();
  profile.moveTo(-0.098, 0);
  profile.lineTo(0.098, 0);
  profile.quadraticCurveTo(0.108, 0.012, 0.098, 0.026);
  profile.lineTo(0.03, 0.088);
  profile.quadraticCurveTo(0.01, 0.104, -0.02, 0.104);
  profile.lineTo(-0.066, 0.1);
  profile.quadraticCurveTo(-0.098, 0.09, -0.1, 0.05);
  const shell = new THREE.ExtrudeGeometry(profile, { depth: 0.15, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.012, bevelSegments: 5, curveSegments: 10 });
  shell.translate(0, 0.012, -0.075);
  shell.rotateY(-QUARTER);
  add(phone, shell, red, 0, 0, 0);
  for (const s of [-1, 1]) for (const z of [-0.055, 0.002]) rod(phone, [s * 0.062, 0.1, z], [s * 0.07, 0.146, z], 0.008, red);
  const rotor = group(phone, 0, 0.0755, 0.0785);
  rotor.rotation.x = 0.74;
  tube(rotor, 0.056, 0.058, 0.006, S.brass, 0, 0, 0, 40);
  tube(rotor, 0.052, 0.052, 0.004, "#f7f1e4", 0, 0.006, 0, 40);
  const plate = group(rotor, 0, 0.011, 0);
  const plateShape = new THREE.Shape().absarc(0, 0, 0.05, 0, Math.PI * 2);
  for (let i = 0; i < 10; i++) {
    const a = 0.2 + (i / 10) * 5.4;
    plateShape.holes.push(new THREE.Path().absarc(Math.cos(a) * 0.037, Math.sin(a) * 0.037, 0.0078, 0, Math.PI * 2, true));
  }
  const disc0 = new THREE.ExtrudeGeometry(plateShape, { depth: 0.002, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.0008, bevelSegments: 2, curveSegments: 20 });
  disc0.rotateX(-QUARTER);
  add(plate, disc0, S.black, 0, 0, 0);
  tube(plate, 0.02, 0.02, 0.003, S.brass, 0, 0.002, 0, 30);
  const receiver = group(phone, 0, 0.15, -0.026);
  const arc = new THREE.CatmullRomCurve3([[-0.1, 0], [-0.075, 0.026], [0, 0.036], [0.075, 0.026], [0.1, 0]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  add(receiver, new THREE.TubeGeometry(arc, 40, 0.0135, 14), red, 0, 0, 0);
  for (const s of [-1, 1]) {
    const cup = add(receiver, new THREE.LatheGeometry([[0, 0.022], [0.016, 0.02], [0.024, 0.006], [0.033, -0.01], [0.033, -0.02], [0.028, -0.024], [0, -0.022]].map(([x, y]) => new THREE.Vector2(x, y)), 28), red, s * 0.103, 0, 0);
    cup.rotation.z = -s * 0.12;
  }
  const curl = new (class extends THREE.Curve {
    getPoint(u, v = new THREE.Vector3()) {
      const a = u * Math.PI * 2 * 17;
      return v.set(-0.085 - Math.sin(u * Math.PI) * 0.085 + Math.cos(a) * 0.0075, 0.014 + Math.sin(a) * 0.0075, 0.0 + u * 0.15);
    }
  })();
  add(phone, new THREE.TubeGeometry(curl, 340, 0.0022, 6), S.black, 0, 0, -0.06);
  let lifted = 0;
  updates.push((t, dt, on) => {
    lifted = toward(lifted, on === "contact" ? 1 : 0, dt * 1.3);
    const k = lifted ? spring(lifted) : 0;
    const buzz = clamp01(1.4 - ((t * 0.7) % 2));
    receiver.position.set(0, 0.15 + k * 0.15 + Math.sin(t * 2) * 0.006 * k, -0.026);
    receiver.rotation.set(k * 0.25, k * 0.35, k * 0.42 + Math.sin(t * 34) * 0.035 * k * buzz);
    plate.rotation.y = -Math.sin(Math.PI * clamp01(lifted)) * 2.6;
  });

  // ---- Reading corner: lounge chair, tripod lamp, paintings
  const SEAT = { x: 3.45, z: -2.05, turn: -0.95 };
  const lounge = place("lounge", root, SEAT.x, 0, SEAT.z, SEAT.turn, 0.98);
  // The letter, laid on the seat whatever its slope
  lounge.updateMatrixWorld(true);
  const onSeat = (ahead) => {
    const from = new THREE.Vector3(SEAT.x + Math.sin(SEAT.turn) * ahead, 0.75, SEAT.z + Math.cos(SEAT.turn) * ahead);
    return new THREE.Raycaster(from, new THREE.Vector3(0, -1, 0)).intersectObject(lounge, true)[0]?.point.y ?? 0.4;
  };
  const [backY, frontY] = [onSeat(0.0), onSeat(0.26)];
  const letterTex = picture(420, 560, (g, w, h) => {
    g.fillStyle = "#f7ecd2";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#2b211a";
    g.font = `400 46px ${SERIF}`;
    g.fillText(`Hello, I’m ${person.name.split(" ")[0]}`, 40, 96);
    g.fillStyle = "#7d6f5e";
    for (let i = 0; i < 13; i++) if (i !== 6) g.fillRect(40, 140 + i * 24, i === 5 || i === 12 ? 190 : 340 - ((i * 37) % 40), 4);
    g.fillStyle = "#2b211a";
    g.font = "400 56px 'Herr Von Muellerhoff', cursive";
    g.fillText(person.name, 40, 510);
  });
  const letterAt = group(root, SEAT.x + Math.sin(SEAT.turn) * 0.13, Math.max((backY + frontY) / 2, 0) + 0.02, SEAT.z + Math.cos(SEAT.turn) * 0.13, SEAT.turn);
  const letter = label(letterAt, 0.21, 0.28, letterTex, 0, 0, 0, { side: THREE.DoubleSide });
  letter.rotation.set(-QUARTER + Math.atan2(backY - frontY, 0.26), 0, 0.16);
  small.push(letter);
  updates.push((t, dt, on) => {
    letter.visible = on !== "about";
  });
  block(SEAT.x, SEAT.z, 0.95, 0.95);
  under(SEAT.x, SEAT.z, 0.8, 0.8);
  const LAMP = [4.12, -3.32];
  const tripod = group(still, LAMP[0], 0, LAMP[1]);
  block(LAMP[0], LAMP[1], 0.5, 0.5);
  under(LAMP[0], LAMP[1], 0.5, 0.5);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const leg = rod(tripod, [Math.sin(a) * 0.27, 0, Math.cos(a) * 0.27], [Math.sin(a) * 0.03, 1.36, Math.cos(a) * 0.03], 0.014, S.walnut);
    leg.geometry = drape(leg.geometry, 0.9, i);
  }
  tube(tripod, 0.045, 0.045, 0.05, S.brass, 0, 1.34, 0);
  tube(tripod, 0.01, 0.01, 0.14, S.brass, 0, 1.38, 0, 12);
  const shade = S.linen("#fff0d6", { side: THREE.DoubleSide, emissive: "#ffb062", emissiveIntensity: 0, userData: { thin: [1, 0.8, 0.55, 0.8] } });
  const drum = new THREE.CylinderGeometry(0.2, 0.25, 0.32, 48, 1, true);
  const duv = drum.attributes.uv;
  for (let i = 0; i < duv.count; i++) duv.setXY(i, duv.getX(i) * 5, duv.getY(i) * 1.1);
  add(root, drum, shade, LAMP[0], 1.62, LAMP[1]).castShadow = false;
  for (const [y, r] of [[1.78, 0.2], [1.46, 0.25]]) add(root, new THREE.TorusGeometry(r, 0.004, 6, 48), S.brass, LAMP[0], y, LAMP[1]).rotation.x = QUARTER;

  // ---- Bookcase: a shelf for each skill group, a book for each skill
  const BZ = -1.9;
  const shelves = group(still, -HX + 0.21, 0, BZ, QUARTER);
  block(-HX + 0.21, BZ, 0.44, 1.76);
  under(-HX + 0.24, BZ, 0.42, 1.7);
  const W = 1.66;
  const D = 0.36;
  for (const s of [-1, 1]) board(shelves, 0.045, 2.4, D, S.walnut, (s * W) / 2, 0, 0, 0.006, 1.1);
  board(shelves, W, 2.4, 0.02, S.dark, 0, 0, -D / 2 + 0.01, 0, 1.1);
  const levels = [0.12, 0.68, 1.22, 1.76, 2.36];
  levels.forEach((y) => board(shelves, W, 0.035, D - 0.01, S.walnut, 0, y - 0.018, 0, 0.004, 1.1));
  board(shelves, W + 0.12, 0.05, D + 0.06, S.walnut, 0, 2.39, 0.01, 0.012, 1.1);
  board(shelves, W, 0.09, 0.02, S.walnut, 0, 0.01, D / 2 - 0.05, 0.004, 1.1);
  const PAINT = ["#b8432a", "#2d4f63", "#4d6547", "#74302f", "#b98a3c", "#2a2c31"];
  const SPARE = ["#cdbd9d", "#8c6e54", "#6d7f7f", "#a4502f", "#dcd2bd", "#3f4c46", "#93803f"];
  const shelfRoot = group(root, -HX + 0.21, 0, BZ, QUARTER);
  // Boards, pages and a rounded spine; the spine faces +z.
  const book = (parent, w, h, d, cover, spine) => {
    box(parent, w * 0.94, h, 0.004, cover, 0, 0, -d / 2, 0);
    for (const s of [-1, 1]) box(parent, 0.004, h, d, cover, s * (w / 2 - 0.002), 0, 0, 0.0015);
    box(parent, w - 0.009, h - 0.012, d - 0.008, "#efe6d2", 0, 0.006, -0.002, 0);
    const back2 = new THREE.CylinderGeometry(w / 2, w / 2, h, 14, 1, true, -QUARTER, Math.PI);
    back2.scale(1, 1, 0.32);
    return add(parent, back2, spine ?? cover, 0, h / 2, d / 2 - 0.001);
  };
  const books = [];
  toolkit.forEach((set, row) => {
    const y = levels[3 - row];
    let x = -W / 2 + 0.05;
    set.items.forEach((skill, i) => {
      const w = 0.062 + ((i * 3 + row) % 3) * 0.007;
      const h = 0.35 + ((i * 5 + row) % 4) * 0.022;
      const color = PAINT[(row * 2 + i) % PAINT.length];
      const g = group(shelfRoot, x + w / 2, y, 0.02);
      const spine = picture(96, 512, (c) => {
        c.fillStyle = color;
        c.fillRect(0, 0, 96, 512);
        c.fillStyle = "rgba(0,0,0,.14)";
        for (let k = 0; k < 500; k++) c.fillRect((k * 37) % 96, (k * 97) % 512, 1, 3);
        c.fillStyle = "#e0b868";
        for (const b of [22, 30, 474, 482]) c.fillRect(0, b, 96, 3);
        c.translate(48, 256);
        c.rotate(QUARTER);
        c.fillStyle = "#fbf0d6";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.font = `500 52px ${SERIF}`;
        c.fillText(skill, 0, 2, 400);
      });
      book(g, w, h, 0.23, mat(color, { roughness: 0.7 }), keep(new THREE.MeshStandardMaterial({ map: spine, roughness: 0.6 })));
      books.push({ g, skill, order: books.length, slide: 0 });
      small.push(g);
      x += w + 0.004;
    });
    const end = W / 2 - [0.5, 0.36, 0.62, 0.42][row];
    for (let i = 0; x < end; i++) {
      const w = 0.026 + ((i * 5 + row) % 4) * 0.009;
      const g = group(shelves, x + w / 2, y, 0.01);
      const last = x + w + 0.003 >= end;
      if (last) g.rotation.z = 0.16;
      book(g, w, 0.25 + ((i * 3 + row * 2) % 6) * 0.022, 0.19, mat(SPARE[(i * 3 + row) % SPARE.length], { roughness: 0.75 }));
      x += w + 0.003;
    }
  });
  place("vase", shelfRoot, 0.56, levels[2], 0, 0, 0.75);
  place("camera", shelfRoot, 0.5, levels[3], 0.05, 0.5, 1.05);
  place("succulent", shelfRoot, 0.6, levels[0], 0, 0, 0.9);
  // Globe
  const globe = group(root, -HX + 0.24, levels[1], BZ - 0.5, 0.4);
  tube(globe, 0.065, 0.075, 0.02, S.walnut, 0, 0, 0);
  tube(globe, 0.01, 0.014, 0.07, S.brass, 0, 0.02, 0, 14);
  const ringG = add(globe, new THREE.TorusGeometry(0.135, 0.005, 8, 48, Math.PI * 1.1), S.brass, 0, 0.22, 0);
  ringG.rotation.set(0, 0, -QUARTER - 0.6);
  const earthTex = picture(512, 256, (g) => {
    g.fillStyle = "#3f6f80";
    g.fillRect(0, 0, 512, 256);
    // Rough continents, as [x, y, rx, ry, turn]
    for (const [x, y, a, b, r] of [[108, 78, 46, 30, 0.3], [140, 104, 18, 18, 0.9], [160, 158, 22, 42, -0.2], [262, 74, 26, 18, 0], [276, 134, 28, 40, 0.1], [350, 66, 76, 30, 0.05], [370, 104, 18, 24, 0.2], [322, 96, 22, 18, 0], [432, 170, 24, 16, 0.1], [205, 36, 16, 14, 0], [404, 124, 16, 8, 0.4]]) {
      g.fillStyle = "#d9c08a";
      g.beginPath();
      g.ellipse(x, y, a, b, r, 0, 7);
      g.fill();
    }
    g.fillStyle = "#eee6d2";
    g.fillRect(0, 240, 512, 16);
    g.strokeStyle = "rgba(255,255,255,.16)";
    for (let i = 0; i < 12; i++) g.strokeRect(i * 42.7, 0, 42.7, 256);
  });
  const earth = add(globe, new THREE.SphereGeometry(0.122, 40, 28), keep(new THREE.MeshStandardMaterial({ map: earthTex, roughness: 0.42 })), 0, 0.22, 0);
  earth.rotation.z = -0.41;
  let shelfTime = 0;
  let picked = null;
  updates.push((t, dt, on) => {
    shelfTime = on === "toolkit" ? shelfTime + dt : 0;
    earth.rotation.y += dt * (on === "toolkit" ? 0.9 * Math.exp(-shelfTime * 0.35) + 0.06 : 0.015);
    for (const b of books) {
      const wave = clamp01((shelfTime - b.order * 0.045) * 2.4);
      const nudge = on === "toolkit" ? Math.sin(Math.PI * wave) * 0.08 : 0;
      const want = on === "toolkit" && picked === b.skill ? 0.13 : nudge;
      b.slide += (want - b.slide) * Math.min(1, dt * 12);
      b.g.position.z = 0.02 + b.slide;
      b.g.rotation.x = b.slide * 0.9;
    }
  });

  // ---- Slatted cabinet with trophies and a record player
  const CAB = 0.12;
  place("cabinet", root, -HX + 0.37, 0, CAB, QUARTER, 1);
  block(-HX + 0.37, CAB, 0.72, 2.46);
  under(-HX + 0.38, CAB, 0.68, 2.4);
  const top = group(root, -HX + 0.36, 0.683, CAB, QUARTER);
  const goldIn = mat("#c99a4b", { metalness: 0.95, roughness: 0.24, side: THREE.DoubleSide });
  const lathe = (parent, points, m, x, y, z, s = 1) => {
    const o = add(parent, new THREE.LatheGeometry(points.map(([a, b]) => new THREE.Vector2(a * s, b * s)), 40), m, x, y, z);
    return o;
  };
  const awards = [0, 1, 2, 3, 4].map((i) => {
    const g = group(top, -0.22 + i * 0.29, 0, i % 2 ? 0.09 : -0.04);
    small.push(g);
    if (i === 2) {
      board(g, 0.15, 0.07, 0.15, S.dark, 0, 0, 0, 0.008);
      board(g, 0.09, 0.03, 0.002, S.brass, 0, 0.02, 0.0755, 0);
      lathe(g, [[0, 0], [0.05, 0], [0.052, 0.008], [0.03, 0.022], [0.013, 0.045], [0.011, 0.07], [0.02, 0.085], [0.014, 0.095], [0.03, 0.115], [0.075, 0.16], [0.092, 0.22], [0.094, 0.285], [0.099, 0.29], [0.096, 0.293], [0.088, 0.286], [0.085, 0.22], [0.068, 0.166], [0, 0.122]], goldIn, 0, 0.07, 0, 1.1);
      for (const s of [-1, 1]) {
        const c = new THREE.CatmullRomCurve3([[0.085, 0.29], [0.135, 0.31], [0.155, 0.265], [0.125, 0.205], [0.07, 0.195]].map(([x, y]) => new THREE.Vector3(s * x * 1.1, y * 1.1 + 0.05, 0)));
        add(g, new THREE.TubeGeometry(c, 30, 0.007, 10), goldIn, 0, 0, 0);
      }
    } else if (i === 4) {
      // The maze robot: wheels, a board, two eyes that light up
      board(g, 0.11, 0.022, 0.15, "#2c6e5b", 0, 0.03, 0, 0.004);
      for (const s of [-1, 1])
        for (const z of [-0.045, 0.045]) {
          const w = add(g, new THREE.CylinderGeometry(0.028, 0.028, 0.02, 26), S.black, s * 0.067, 0.028, z);
          w.rotation.z = QUARTER;
          add(g, new THREE.CylinderGeometry(0.013, 0.013, 0.022, 18), mat("#e2b04a"), s * 0.067, 0.028, z).rotation.z = QUARTER;
        }
      board(g, 0.05, 0.012, 0.03, S.steel, 0, 0.052, -0.03, 0.002);
      board(g, 0.075, 0.034, 0.02, "#e9e2d3", 0, 0.052, 0.058, 0.005);
      for (const s of [-1, 1]) {
        const eye = add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.012, 20), S.steel, s * 0.02, 0.07, 0.07);
        eye.rotation.x = QUARTER;
        add(g, new THREE.CylinderGeometry(0.008, 0.008, 0.013, 20), S.gloss("#1a2226"), s * 0.02, 0.07, 0.0705).rotation.x = QUARTER;
      }
      for (let k = 0; k < 4; k++) rod(g, [-0.03 + k * 0.02, 0.055, -0.01], [-0.02 + k * 0.012, 0.06, 0.045], 0.0014, ["#d8512c", "#e2b04a", "#3f86a8", "#e9e2d3"][k]);
    } else {
      // Medals on little stands with a ribbon
      board(g, 0.13, 0.02, 0.08, S.walnut, 0, 0, 0, 0.004);
      board(g, 0.1, 0.15, 0.012, S.walnut, 0, 0.016, -0.012, 0.004).rotation.x = -0.12;
      const metal = [S.steel, S.brass, null, S.brass][i];
      const m = group(g, 0, 0.078, 0.012);
      m.rotation.x = -0.12;
      tube(m, 0.036, 0.036, 0.006, metal, 0, 0, 0, 40).rotation.x = QUARTER;
      add(m, new THREE.TorusGeometry(0.034, 0.0028, 8, 40), metal, 0, 0.003, 0.004);
      const star = new THREE.Shape();
      for (let k = 0; k < 10; k++) star[k ? "lineTo" : "moveTo"](Math.sin((k * Math.PI) / 5) * (k % 2 ? 0.009 : 0.021), Math.cos((k * Math.PI) / 5) * (k % 2 ? 0.009 : 0.021));
      add(m, new THREE.ExtrudeGeometry(star, { depth: 0.0015, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 1 }), metal, 0, 0.003, 0.0035);
      for (const s of [-1, 1]) box(m, 0.018, 0.05, 0.002, s > 0 ? "#b3261e" : "#2f5d78", s * 0.009, 0.032, -0.001, 0).rotation.z = s * -0.18;
    }
    return g;
  });
  const bits = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(0.018, 0.03)), keep(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), 110);
  keep(bits);
  bits.frustumCulled = false;
  bits.visible = false;
  top.add(bits);
  const bitColor = new THREE.Color();
  for (let i = 0; i < 110; i++) bits.setColorAt(i, bitColor.set(["#d8512c", "#2f5d78", "#e2b04a", "#f6f1e4", "#7d8b78"][i % 5]));
  const dummy = new THREE.Object3D();
  let party = 0;
  updates.push((t, dt, on) => {
    party = on === "awards" ? party + dt : 0;
    awards.forEach((g, i) => {
      const k = clamp01((party - i * 0.13) / 0.65);
      g.position.y = Math.sin(Math.PI * k) * 0.13;
      g.scale.set(1 + Math.sin(Math.PI * clamp01(k * 4)) * 0.06, 1 - Math.sin(Math.PI * clamp01(k * 4)) * 0.1, 1);
      g.rotation.y = on === "awards" ? out(k) * Math.PI * 2 + (i === 2 ? Math.max(0, party - 1.2) * 0.7 : 0) : 0;
    });
    bits.visible = party > 0.5 && party < 4.4;
    if (!bits.visible) return;
    const s = party - 0.5;
    for (let i = 0; i < 110; i++) {
      const a = i * 2.399;
      const v = 0.2 + ((i * 37) % 50) / 60;
      const drift = Math.min(s, 1.6);
      dummy.position.set(0.36 + Math.cos(a) * v * drift + Math.sin(s * 5 + i) * 0.03, 0.4 + (1.5 + ((i * 13) % 20) / 18) * drift - 0.95 * s * s, 0.15 + Math.abs(Math.sin(a)) * v * drift);
      dummy.rotation.set(s * 7 + i, s * 4 + i, i);
      dummy.updateMatrix();
      bits.setMatrixAt(i, dummy.matrix);
    }
    bits.instanceMatrix.needsUpdate = true;
  });

  const player = group(top, -0.82, 0, 0);
  small.push(player);
  for (const x of [-0.19, 0.19]) for (const z of [-0.14, 0.14]) tube(player, 0.018, 0.02, 0.014, S.black, x, 0, z, 18);
  board(player, 0.46, 0.075, 0.36, S.walnut, 0, 0.012, 0, 0.01, 0.7);
  board(player, 0.44, 0.004, 0.34, S.black, 0, 0.087, 0, 0.002);
  tube(player, 0.156, 0.158, 0.014, S.steel, -0.05, 0.091, 0.005, 60);
  const disc = group(player, -0.05, 0.105, 0.005);
  const grooves = picture(512, 512, (g) => {
    g.fillStyle = "#101113";
    g.fillRect(0, 0, 512, 512);
    for (let r = 96; r < 252; r += 1.6) {
      g.strokeStyle = `rgba(255,255,255,${0.035 + ((r * 7) % 5) * 0.012 + (Math.floor(r / 36) !== Math.floor((r + 1.6) / 36) ? -0.03 : 0)})`;
      g.beginPath();
      g.arc(256, 256, r, 0, 7);
      g.stroke();
    }
    // A sheen that turns with the record
    const s = g.createConicGradient(0.4, 256, 256);
    for (let i = 0; i <= 8; i++) s.addColorStop(i / 8, i % 4 === 1 ? "rgba(255,255,255,.13)" : "rgba(255,255,255,0)");
    g.fillStyle = s;
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = "#d8512c";
    g.beginPath();
    g.arc(256, 256, 84, 0, 7);
    g.fill();
    g.fillStyle = "#f7ead0";
    g.font = `500 30px ${SERIF}`;
    g.textAlign = "center";
    g.fillText("Side A", 256, 220);
    g.fillRect(206, 300, 100, 4);
    g.fillStyle = "#101113";
    g.beginPath();
    g.arc(256, 256, 7, 0, 7);
    g.fill();
  });
  const vinylEdge = tube(disc, 0.15, 0.15, 0.003, S.gloss("#101113"), 0, 0, 0, 64);
  vinylEdge.castShadow = false;
  const vinyl = add(disc, new THREE.CircleGeometry(0.15, 64), keep(new THREE.MeshStandardMaterial({ map: grooves, roughness: 0.32, metalness: 0.2 })), 0, 0.0034, 0);
  vinyl.rotation.x = -QUARTER;
  const arm = group(player, 0.172, 0.12, -0.115);
  tube(arm, 0.022, 0.026, 0.03, S.steel, 0, -0.03, 0, 24);
  const tonearm = new THREE.CatmullRomCurve3([[0, 0.012, -0.03], [0, 0.012, 0.05], [0.012, 0.01, 0.12], [0, 0.006, 0.19]].map((v) => new THREE.Vector3(...v)));
  add(arm, new THREE.TubeGeometry(tonearm, 30, 0.004, 10), S.steel, 0, 0, 0);
  tube(arm, 0.013, 0.013, 0.024, S.black, 0, 0, -0.04, 24).rotation.x = QUARTER;
  box(arm, 0.017, 0.007, 0.03, S.black, -0.002, 0, 0.2, 0.002);
  for (const [x, z] of [[0.18, 0.12], [0.18, 0.08]]) tube(player, 0.012, 0.012, 0.01, S.brass, x, 0.09, z, 20);
  const lid = group(player, 0, 0.09, -0.18);
  lid.rotation.x = -1.25;
  const lidMat = keep(new THREE.MeshBasicMaterial({ color: "#cfd6d8", transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
  for (const [w, h, d, x, y, z] of [[0.45, 0.004, 0.35, 0, 0.07, 0.175], [0.45, 0.07, 0.004, 0, 0, 0.348], [0.004, 0.07, 0.35, -0.223, 0, 0.175], [0.004, 0.07, 0.35, 0.223, 0, 0.175]]) box(lid, w, h, d, lidMat, x, y, z, 0).castShadow = false;
  const notes = [0, 1, 2, 3].map((i) => {
    const g = group(player, 0, 0, 0);
    ball(g, 0.013, ["#d8512c", "#e2b04a", "#2f5d78", "#7d8b78"][i], 0, 0, 0).scale.set(1.25, 0.85, 0.6);
    rod(g, [0.014, 0, 0], [0.014, 0.058, 0], 0.0024, "#2a231c");
    rod(g, [0.014, 0.058, 0], [0.034, 0.042, 0], 0.0034, "#2a231c");
    return { g, i };
  });
  let playing = false;
  let armTurn = 0;
  let spin = 0;
  updates.push((t, dt) => {
    spin = toward(spin, playing ? 1 : 0, dt * 0.9);
    disc.rotation.y -= dt * 3.5 * spin;
    armTurn = toward(armTurn, playing ? 1 : 0, dt * 0.9);
    const k = armTurn;
    arm.rotation.y = -0.02 - out(clamp01(k * 1.6 - 0.3)) * 0.52 - (playing && k === 1 ? ((t * 0.004) % 0.2) : 0);
    arm.rotation.x = -Math.sin(Math.PI * k) * 0.14;
    for (const { g, i } of notes) {
      const q = (t * 0.26 + i / 4) % 1;
      g.visible = playing && armTurn === 1;
      g.position.set(-0.05 + Math.sin(q * 7 + i * 2) * 0.08, 0.16 + q * 0.55, 0.05);
      g.rotation.z = Math.sin(q * 9 + i) * 0.3;
      g.scale.setScalar(Math.sin(Math.PI * q) * 1.1 + 0.01);
    }
  });

  // ---- Cork board with the places worked
  const CZ = 1.95;
  const boardG = group(still, -HX + 0.03, 1.66, CZ, QUARTER);
  const corkTex = picture(512, 400, (g) => {
    g.fillStyle = "#b98d5c";
    g.fillRect(0, 0, 512, 400);
    for (let i = 0; i < 9000; i++) {
      const x = (i * 193.7) % 512;
      const y = (i * i * 0.713 + i * 71.3) % 400;
      g.fillStyle = ["#9d7244", "#d1a878", "#86603a", "#c79a66", "#e0bb8d"][i % 5];
      g.globalAlpha = 0.55;
      g.beginPath();
      g.ellipse(x, y, 0.8 + (i % 7) * 0.38, 0.6 + (i % 5) * 0.3, i, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
  });
  label(boardG, 1.12, 0.84, corkTex, 0, 0, 0.012);
  for (const s of [-1, 1]) {
    board(boardG, 0.045, 0.93, 0.035, S.oak, s * 0.5775, -0.465, 0.008, 0.006);
    board(boardG, 1.2, 0.045, 0.035, S.oak, 0, s * 0.4425 - 0.0225, 0.008, 0.006);
  }
  const pins = group(root, -HX + 0.048, 1.66, CZ, QUARTER);
  small.push(pins);
  const cards = [
    ...experience.map((e, i) => ({
      w: 0.46,
      h: 0.32,
      x: i ? 0.25 : -0.25,
      y: i ? 0.02 : 0.33,
      draw: (g, w, h) => {
        g.fillStyle = "#fbf6ea";
        g.fillRect(0, 0, w, h);
        g.strokeStyle = "rgba(168,54,26,.55)";
        g.beginPath();
        g.moveTo(0, 86);
        g.lineTo(w, 86);
        g.stroke();
        g.fillStyle = "#a8361a";
        g.font = `500 24px ${FONT}`;
        g.fillText(e.dates, 30, 66);
        g.fillStyle = "#2a231c";
        g.font = `400 36px ${SERIF}`;
        const y = wrap(g, e.org, 30, 132, w - 60, 40);
        g.fillStyle = "#65594c";
        g.font = `400 25px ${FONT}`;
        wrap(g, e.role, 30, y + 6, w - 60, 30);
      },
    })),
    { w: 0.2, h: 0.2, x: 0.33, y: 0.35, draw: (g, w, h) => { g.fillStyle = "#efcf6d"; g.fillRect(0, 0, w, h); g.fillStyle = "#2a231c"; g.font = "500 112px Caveat, cursive"; g.textAlign = "center"; g.fillText("Ship it", w / 2, h * 0.58, w - 40); } },
    { w: 0.27, h: 0.2, x: -0.32, y: -0.1, draw: (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, "#e9a77d"); s.addColorStop(1, "#f7dcae"); g.fillStyle = "#fdf8ec"; g.fillRect(0, 0, w, h); g.fillStyle = s; g.fillRect(18, 18, w - 36, h - 60); g.fillStyle = "#fff4d8"; g.beginPath(); g.arc(w * 0.7, h * 0.34, 28, 0, 7); g.fill(); g.fillStyle = "#8a5638"; g.beginPath(); g.moveTo(18, h - 42); g.lineTo(w * 0.24, h * 0.5); g.lineTo(w * 0.66, h * 0.5); g.lineTo(w - 18, h - 42); g.fill(); for (let k = 0; k < 5; k++) g.fillRect(w * (0.26 + k * 0.085), h * 0.36, 16, h * 0.16); } },
  ].map((c, i) => {
    const g = group(pins, c.x, c.y, 0.004 + i * 0.002);
    const sheet = label(g, c.w, c.h, picture(520, Math.round((520 * c.h) / c.w), c.draw), 0, -c.h / 2 + 0.015, 0);
    // Paper curls a little at its lower corners.
    const bend = new THREE.PlaneGeometry(c.w, c.h, 8, 8);
    const p = bend.attributes.position;
    for (let k = 0; k < p.count; k++) p.setZ(k, 0.014 * clamp01(0.5 - p.getY(k) / c.h) ** 2 * (0.4 + Math.abs(p.getX(k) / c.w) * 2));
    bend.computeVertexNormals();
    sheet.geometry = keep(bend);
    sheet.castShadow = true;
    ball(g, 0.011, S.gloss(["#c9431d", "#2f5d78", "#4d6547", "#e2b04a"][i]), 0, 0, 0.014);
    rod(g, [0, 0, 0], [0, 0, 0.012], 0.003, S.steel);
    return { g, i, tilt: [0.03, -0.035, 0.08, -0.06][i], swing: 0 };
  });
  const thread = new THREE.CatmullRomCurve3([[-0.32, -0.1], [-0.02, -0.09], [0.25, 0.02]].map(([x, y]) => new THREE.Vector3(x, y, 0.022)));
  add(pins, new THREE.TubeGeometry(thread, 30, 0.0016, 6), "#b3261e", 0, 0, 0);
  updates.push((t, dt, on) => {
    for (const c of cards) {
      c.swing += ((on === "experience" ? 1 : 0) - c.swing) * Math.min(1, dt * 2.5);
      const settle = c.swing * (1 - c.swing) * 4;
      c.g.rotation.z = c.tilt + Math.sin(t * 7 + c.i) * 0.14 * settle;
      c.g.rotation.x = -0.12 * settle;
    }
  });

  // ---- Fireplace on the front wall
  const hearth = group(near, HEARTH, 0, HZ, Math.PI);
  const hearthStill = group(nearStill, HEARTH, 0, HZ, Math.PI);
  block(HEARTH, HZ - 0.2, 1.75, 0.62);
  under(HEARTH, HZ - 0.24, 1.7, 0.5, 0, soft, 0.004, near);
  const stone = S.painted("#efe6d6", { roughness: 0.55 });
  board(hearthStill, 1.72, 0.05, 0.62, S.painted("#4a4642"), 0, 0, 0.3, 0.012, 1.4);
  for (const s of [-1, 1]) {
    board(hearthStill, 0.27, 1.02, 0.24, stone, s * 0.64, 0.05, 0.12, 0.008, 1.6);
    board(hearthStill, 0.17, 0.72, 0.03, stone, s * 0.64, 0.2, 0.245, 0.01, 1.6);
    board(hearthStill, 0.31, 0.07, 0.28, stone, s * 0.64, 0.05, 0.13, 0.01, 1.6);
    board(hearthStill, 0.31, 0.05, 0.28, stone, s * 0.64, 1.0, 0.13, 0.01, 1.6);
  }
  board(hearthStill, 1.55, 0.2, 0.22, stone, 0, 0.88, 0.11, 0.008, 1.6);
  board(hearthStill, 1.74, 0.06, 0.34, stone, 0, 1.08, 0.16, 0.014, 1.6);
  board(hearthStill, 1.66, 0.03, 0.3, stone, 0, 1.05, 0.14, 0.01, 1.6);
  const brickTex = picture(512, 512, (g) => {
    g.fillStyle = "#2a211c";
    g.fillRect(0, 0, 512, 512);
    for (let r = 0; r < 14; r++)
      for (let c = -1; c < 6; c++) {
        const k = (r * 7 + c * 13 + 20) % 5;
        g.fillStyle = ["#5a3a2c", "#4a3026", "#664232", "#3f2b23", "#533629"][k];
        g.fillRect(c * 96 + (r % 2) * 48 + 3, r * 37 + 3, 90, 31);
      }
    const soot = g.createLinearGradient(0, 0, 0, 512);
    soot.addColorStop(0, "rgba(10,7,5,.85)");
    soot.addColorStop(1, "rgba(10,7,5,.15)");
    g.fillStyle = soot;
    g.fillRect(0, 0, 512, 512);
  });
  const brick = keep(new THREE.MeshStandardMaterial({ map: brickTex, roughness: 1 }));
  const flat = (w, h, x, y, z, turn) => {
    const m = add(hearthStill, new THREE.PlaneGeometry(w, h), brick, x, y, z);
    m.rotation.y = turn;
  };
  flat(1.02, 0.86, 0, 0.47, 0.012, 0);
  for (const s of [-1, 1]) flat(0.24, 0.86, s * 0.502, 0.47, 0.12, -s * QUARTER);
  // Grate and logs
  for (let i = 0; i < 7; i++) rod(hearthStill, [-0.24 + i * 0.08, 0.1, 0.05], [-0.24 + i * 0.08, 0.1, 0.24], 0.008, S.black);
  for (const x of [-0.27, 0.27]) rod(hearthStill, [x, 0.05, 0.23], [x, 0.24, 0.24], 0.011, S.black);
  const bark = mat("#4b3323", { roughness: 1 });
  const cut = mat("#c79a68", { roughness: 1 });
  const log = (parent, a, b, r) => {
    const m = rod(parent, a, b, r, bark);
    m.geometry = keep(new THREE.CylinderGeometry(r, r * 1.08, new THREE.Vector3(...a).distanceTo(new THREE.Vector3(...b)), 9));
    for (const [e, s] of [[a, -1], [b, 1]]) {
      const c = add(parent, new THREE.CircleGeometry(r * 0.9, 9), cut, 0, 0, 0);
      const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize().multiplyScalar(s);
      c.position.set(...e).addScaledVector(d, 0.002);
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
    }
  };
  log(hearthStill, [-0.27, 0.155, 0.1], [0.26, 0.155, 0.13], 0.048);
  log(hearthStill, [-0.25, 0.155, 0.21], [0.27, 0.16, 0.2], 0.043);
  log(hearthStill, [-0.2, 0.235, 0.12], [0.2, 0.25, 0.19], 0.04);
  const embers = keep(new THREE.MeshBasicMaterial({ color: "#ff5a1a", toneMapped: false }));
  for (let i = 0; i < 16; i++) {
    const c = add(hearth, new THREE.IcosahedronGeometry(0.016 + (i % 3) * 0.006, 0), embers, -0.22 + ((i * 7) % 16) * 0.03, 0.112, 0.08 + ((i * 5) % 7) * 0.022);
    c.castShadow = false;
  }
  const flameMat = keep(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uHeat: { value: 0 } },
      vertexShader: "varying vec2 vUv; varying float vX; void main(){ vUv=uv; vX=(modelMatrix*vec4(position,1.)).z*7.+modelMatrix[3].x*3.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: `
        varying vec2 vUv; varying float vX; uniform float uTime, uHeat;
        float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
        float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
        void main(){
          vec2 p=vUv; float x=(p.x-.5)*2.;
          float w=n(vec2(x*2.2+vX,p.y*2.6-uTime*2.1))*.65+n(vec2(x*5.+vX,p.y*6.-uTime*3.6))*.35;
          float tall=.42+.5*n(vec2(x*2.6+vX*2.,uTime*1.1));
          float body=smoothstep(1.,.15,abs(x+(w-.5)*.5*p.y))*smoothstep(tall,tall*.2,p.y+ (w-.5)*.55)*smoothstep(0.,.05,p.y);
          vec3 c=mix(vec3(.9,.13,.02),vec3(1.,.5,.1),smoothstep(.1,.55,body));
          c=mix(c,vec3(1.,.87,.5),smoothstep(.55,1.,body*(1.15-p.y)));
          gl_FragColor=vec4(c*body*uHeat*1.35,1.);
        }`,
    })
  );
  const flames = [[0, 0.13, 0.62, 0.5, 0.05], [-0.06, 0.17, 0.5, 0.42, -0.25], [0.08, 0.15, 0.46, 0.46, 0.3], [0, 0.16, 0.3, 0.36, 1.3]].map(([x, z, w, h, turn]) => {
    const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, h)), flameMat);
    m.position.set(x, 0.14 + h / 2, z);
    m.rotation.y = turn;
    hearth.add(m);
    small.push(m);
    return m;
  });
  const sparks = keep(new THREE.BufferGeometry());
  sparks.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(14 * 3), 3));
  const sparkMat = keep(new THREE.PointsMaterial({ color: "#ffb347", size: 0.012, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const sparkCloud = new THREE.Points(sparks, sparkMat);
  sparkCloud.frustumCulled = false;
  hearth.add(sparkCloud);
  const fireLight = new THREE.PointLight("#ff9b57", 0, 6, 1.7);
  fireLight.position.set(HEARTH, 0.45, HZ - 0.55);
  root.add(fireLight);
  let burning = false;
  let open = false; // seen from above, without the wall the fire is in
  let heat = 0;
  updates.push((t, dt) => {
    heat = toward(heat, burning ? 1 : 0, dt * 0.7);
    flameMat.uniforms.uTime.value = t;
    flameMat.uniforms.uHeat.value = heat;
    flames.forEach((m) => (m.visible = heat > 0));
    sparkCloud.visible = heat > 0.4;
    embers.color.setRGB(0.12 + heat * (0.95 + Math.sin(t * 3) * 0.12), 0.06 + heat * 0.24, 0.04 + heat * 0.03);
    fireLight.intensity = heat * (open ? 0.25 : 1) * (2.7 + Math.sin(t * 9.3) * 0.35 + Math.sin(t * 14.7 + 2) * 0.3 + Math.sin(t * 5.1) * 0.35);
    fireLight.position.x = HEARTH + Math.sin(t * 6) * 0.015;
    const p = sparks.attributes.position;
    for (let i = 0; i < 14; i++) {
      const k = (t * (0.35 + (i % 4) * 0.09) + i * 0.37) % 1;
      p.setXYZ(i, Math.sin(i * 7 + k * 5) * 0.16 * (1 - k * 0.4), 0.22 + k * 0.6, 0.14 + Math.cos(i * 3 + k * 4) * 0.05);
    }
    p.needsUpdate = true;
  });
  // On the mantel and beside the hearth
  place("brass", hearth, -0.62, 1.14, 0.15, 0.5, 0.62);
  place("photo", hearth, 0.56, 1.14, 0.12, -QUARTER - 0.3, 1.15);
  for (const [x, h] of [[0.28, 0.16], [0.36, 0.11]]) {
    tube(hearthStill, 0.036, 0.04, 0.012, S.brass, x, 1.14, 0.15);
    tube(hearthStill, 0.02, 0.021, h, "#f3e8d2", x, 1.152, 0.15, 22);
    rod(hearthStill, [x, 1.15 + h, 0.15], [x, 1.164 + h, 0.15], 0.0016, S.black);
  }
  const canvasTex = picture(900, 640, (g, w, h) => {
    // The fort at dusk, in flat gouache shapes
    const s = g.createLinearGradient(0, 0, 0, h);
    [[0, "#33506a"], [0.38, "#b9826f"], [0.6, "#f0b27a"], [1, "#f7d9a4"]].forEach(([k, c]) => s.addColorStop(k, c));
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#fff0cc";
    g.beginPath();
    g.arc(630, 250, 52, 0, 7);
    g.fill();
    const hill = (c, pts) => {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, h);
      pts.forEach(([x, y]) => g.lineTo(x, y));
      g.lineTo(w, h);
      g.fill();
    };
    hill("#a96a55", [[0, 420], [160, 360], [190, 330], [700, 330], [740, 372], [900, 430]]);
    g.fillStyle = "#8d5141";
    g.fillRect(240, 285, 400, 50);
    for (let i = 0; i < 6; i++) {
      g.fillRect(232 + i * 76, 240, 34, 96);
      g.beginPath();
      g.arc(249 + i * 76, 240, 19, Math.PI, 0);
      g.fill();
    }
    hill("#7b5a55", [[0, 470], [240, 420], [520, 480], [900, 410]]);
    hill("#4f5d54", [[0, 540], [200, 500], [460, 545], [700, 505], [900, 530]]);
    hill("#2f3f3a", [[0, 600], [300, 575], [600, 606], [900, 580]]);
    g.globalAlpha = 0.06;
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = i % 2 ? "#fff" : "#000";
      g.fillRect((i * 137.5) % w, (i * i * 0.37) % h, 14, 2);
    }
    g.globalAlpha = 1;
  });
  board(hearthStill, 1.16, 0.86, 0.035, S.walnut, 0, 1.5, 0.02, 0.006);
  label(hearth, 1.06, 0.754, canvasTex, 0, 1.93, 0.039);
  place("basket", near, HEARTH + 1.25, 0, HZ - 0.33, 0.1, 1.15);
  under(HEARTH + 1.25, HZ - 0.33, 0.42, 0.34, 0, soft, 0.004, near);
  block(HEARTH + 1.25, HZ - 0.33, 0.5, 0.42);
  const woodpile = group(nearStill, HEARTH + 1.25, 0, HZ - 0.33, 0.1);
  for (const [x, y, z] of [[-0.09, 0.1, 0], [0.02, 0.1, 0.03], [0.11, 0.11, -0.02], [-0.03, 0.17, 0], [0.07, 0.18, 0.01]]) log(woodpile, [x - 0.02, y, z - 0.13], [x + 0.01, y + 0.01, z + 0.14], 0.04);

  // ---- Left end of the front wall: plant and a ukulele
  place("plant", root, -4.02, 0, -3.28, 0.7, 1.75);
  block(-4.05, -3.32, 0.62, 0.62);
  under(-4.02, -3.28, 0.5, 0.5);
  place("plant", root, 4.02, 0, -0.62, 2.4, 1.45);
  block(4.05, -0.62, 0.6, 0.6);
  under(4.02, -0.62, 0.45, 0.45);
  const uke = place("ukulele", near, 2.75, 1.32, HZ - 0.05, Math.PI, 1.25);
  uke.rotation.z = 0.12;
  // Gallery between the chair and the door
  place("frame", near, HX - 0.02, 1.95, -1.55, -QUARTER, 1.05);
  const gallery = group(near, HX - 0.02, 0, 0, -QUARTER);
  const gallerySt = group(nearStill, HX - 0.02, 0, 0, -QUARTER);
  const print = (x, y, w, h, draw, frame = S.oak) => {
    board(gallerySt, w + 0.05, h + 0.05, 0.028, frame, x, y - h / 2 - 0.025, 0.012, 0.004);
    label(gallery, w, h, picture(Math.round(w * 900), Math.round(h * 900), draw), x, y, 0.0275);
  };
  print(-0.55, 2.02, 0.4, 0.54, (g, w, h) => {
    g.fillStyle = "#f3e6cd";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#c9502c";
    g.beginPath();
    g.arc(w / 2, h * 0.36, w * 0.27, 0, 7);
    g.fill();
    g.strokeStyle = "#2f4b45";
    g.lineWidth = 5;
    for (let i = 0; i < 11; i++) {
      g.beginPath();
      for (let x = 0; x <= w; x += 8) g.lineTo(x, h * (0.58 + i * 0.036) + Math.sin(x / 38 + i * 0.7) * (16 - i));
      g.stroke();
    }
  });
  print(0.02, 2.16, 0.36, 0.28, (g, w, h) => {
    g.fillStyle = "#fbf5e8";
    g.fillRect(0, 0, w, h);
    ["#7d8b78", "#d0a14a", "#2f5d78", "#b8432a"].forEach((c, i) => {
      g.globalAlpha = 0.86;
      g.fillStyle = c;
      g.beginPath();
      g.arc(w * (0.27 + i * 0.155), h * (0.5 + (i % 2 ? -0.09 : 0.09)), h * 0.2, 0, 7);
      g.fill();
    });
    g.globalAlpha = 1;
  }, S.walnut);
  print(0.02, 1.78, 0.36, 0.32, (g, w, h) => {
    g.fillStyle = "#e7dcc3";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#35503f";
    g.fillStyle = "#4d6a54";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(w / 2, h - 20);
    g.quadraticCurveTo(w / 2 + 14, h / 2, w / 2 - 4, 30);
    g.stroke();
    for (let i = 0; i < 6; i++)
      for (const s of [-1, 1]) {
        g.save();
        g.translate(w / 2 + 4, h - 60 - i * 34);
        g.rotate(s * (0.95 - i * 0.07));
        g.beginPath();
        g.ellipse(0, -36 + i * 2.5, 11, 36 - i * 3.4, 0, 0, 7);
        g.fill();
        g.restore();
      }
  });

  // ---- Rug, coffee table, tea
  const RUG = [0.45, 0.15, 3.5, 2.5];
  const rugTex = picture(1024, 732, (g, w, h) => {
    g.fillStyle = "#e9dcc4";
    g.fillRect(0, 0, w, h);
    const frame = (inset, line, c) => {
      g.strokeStyle = c;
      g.lineWidth = line;
      g.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
    };
    frame(26, 22, "#8f3a28");
    frame(48, 5, "#2f4b56");
    frame(104, 5, "#2f4b56");
    g.fillStyle = "#b98a3c";
    const run = (n, at) => {
      for (let i = 0; i < n; i++) {
        const [x, y] = at(i / (n - 1));
        g.save();
        g.translate(x, y);
        g.rotate(Math.PI / 4);
        g.fillStyle = i % 2 ? "#8f3a28" : "#b98a3c";
        g.fillRect(-13, -13, 26, 26);
        g.fillStyle = "#e9dcc4";
        g.fillRect(-5, -5, 10, 10);
        g.restore();
      }
    };
    run(23, (k) => [76 + k * (w - 152), 76]);
    run(23, (k) => [76 + k * (w - 152), h - 76]);
    run(16, (k) => [76, 76 + k * (h - 152)]);
    run(16, (k) => [w - 76, 76 + k * (h - 152)]);
    const diamond = (x, y, a, b, c) => {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(x, y - b);
      g.lineTo(x + a, y);
      g.lineTo(x, y + b);
      g.lineTo(x - a, y);
      g.fill();
    };
    for (const x of [w * 0.27, w * 0.5, w * 0.73]) {
      diamond(x, h / 2, 112, 190, "#8f3a28");
      diamond(x, h / 2, 90, 154, "#e9dcc4");
      diamond(x, h / 2, 72, 124, "#2f4b56");
      diamond(x, h / 2, 44, 76, "#b98a3c");
      diamond(x, h / 2, 18, 32, "#e9dcc4");
    }
    for (const x of [w * 0.155, w * 0.385, w * 0.615, w * 0.845]) for (const y of [h * 0.24, h * 0.76]) {
      diamond(x, y, 32, 48, "#2f4b56");
      diamond(x, y, 16, 24, "#e9dcc4");
    }
  });
  const rugMat = keep(new THREE.MeshStandardMaterial({ map: rugTex, normalMap: textures["wool-normal"].clone(), normalScale: new THREE.Vector2(1.5, 1.5), roughness: 1, userData: { grain: [0.12, 0, 0.2, 0] } }));
  keep(rugMat.normalMap).repeat.set(9, 6.4);
  under(RUG[0], RUG[1], RUG[2] * 0.76, RUG[3] * 0.78, 0, hard, 0.002);
  const rug = add(root, new THREE.PlaneGeometry(RUG[2], RUG[3]), rugMat, RUG[0], 0.013, RUG[1]);
  rug.rotation.x = -QUARTER;
  rug.castShadow = false;
  const fringe = [];
  for (const s of [-1, 1])
    for (let i = 0; i < 84; i++) {
      const g = new THREE.BoxGeometry(0.075, 0.004, 0.006);
      g.rotateY(Math.sin(i * 9.1) * 0.16);
      g.translate(RUG[0] + s * (RUG[2] / 2 + 0.035), 0.006, RUG[1] - RUG[3] / 2 + 0.02 + i * ((RUG[3] - 0.04) / 83));
      fringe.push(g);
    }
  add(still, mergeGeometries(fringe), "#e6d8bc", 0, 0, 0).castShadow = false;
  const CT = [0.75, -0.35];
  place("coffeeTable", root, CT[0], 0.013, CT[1], QUARTER + 0.06, 0.95);
  block(CT[0], CT[1], 1.2, 0.62);
  under(CT[0], CT[1], 1.05, 0.55, 0, soft, 0.0155);
  const tea = models.tea.scene;
  const teaTop = 0.386;
  for (const [n, x, z, turn] of [["teapot_01", -0.3, -0.06, 0.6], ["teapot_01_lid", -0.3, -0.06, 0.6], ["saucer_circular_03", -0.08, 0.12, 0], ["cup_small_01", -0.08, 0.12, 2]]) {
    const o = tea.getObjectByName(`tea_set_01_${n}`).clone(true);
    o.position.set(CT[0] + x, teaTop + (n.includes("cup") ? 0.008 : 0), CT[1] + z);
    o.rotation.y = turn;
    root.add(o);
    small.push(o);
  }
  const mags = group(still, CT[0] + 0.3, teaTop, CT[1] + 0.02, 0.25);
  board(mags, 0.21, 0.018, 0.28, mat("#2d4f63", { roughness: 0.6 }), 0, 0, 0, 0.003);
  board(mags, 0.2, 0.014, 0.26, mat("#d8b04c", { roughness: 0.6 }), 0.008, 0.018, 0, 0.003).rotation.y = 0.16;

  // ---- String lights
  const string = [];
  for (let i = 0; i <= 30; i++) {
    const u = i / 30;
    string.push(new THREE.Vector3(-HX + 0.07, 2.86 - Math.abs(Math.sin(u * Math.PI * 4)) * 0.17, -HZ + 0.35 + u * (HZ * 2 - 0.6)));
  }
  add(still, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(string), 160, 0.0032, 5), S.black, 0, 0, 0).castShadow = false;
  const fairyMat = keep(new THREE.MeshStandardMaterial({ color: "#fff3d8", emissive: "#ffb55a", roughness: 0.3 }));
  string.forEach(({ x, y, z }, i) => {
    if (i % 2) return;
    tube(still, 0.006, 0.007, 0.018, S.black, x + 0.008, y - 0.02, z, 10);
    const b = ball(still, 0.0165, fairyMat, x + 0.01, y - 0.036, z);
    b.scale.y = 1.35;
    b.castShadow = false;
  });
  const pendant = place("pendant", near, RUG[0], H - 1.17 * 1.15 - 0.02, RUG[1] - 0.1, 0, 1.15);
  const pendantGlow = keep(new THREE.MeshStandardMaterial({ color: "#fff2da", emissive: "#ffc27a", emissiveIntensity: 0, roughness: 0.35 }));
  pendant.traverse((o) => {
    if (o.isMesh && o.material.name === "modern_ceiling_lamp_01_glass") o.material = pendantGlow;
  });

  // ---- Archery: a straw target on the wall, the line, the quiver
  const TARGET = { x: -HX + 0.2, y: 1.5, z: 3.08, r: 0.46 };
  const target = group(root, TARGET.x, TARGET.y, TARGET.z, QUARTER);
  board(still, 0.05, 0.6, 0.12, S.walnut, -HX + 0.03, TARGET.y + 0.42, TARGET.z, 0.006);
  rod(still, [-HX + 0.05, TARGET.y + 0.92, TARGET.z], [TARGET.x - 0.03, TARGET.y + 0.92, TARGET.z], 0.012, S.brass);
  const strawTex = picture(512, 512, (g) => {
    g.fillStyle = "#c8a062";
    g.fillRect(0, 0, 512, 512);
    for (let r = 4; r < 262; r += 3) {
      g.strokeStyle = r % 18 < 3 ? "#8a6632" : ["#d9b67a", "#c19a5a", "#b58c4c"][Math.floor(r / 3) % 3];
      g.lineWidth = 2.4;
      g.beginPath();
      g.arc(256, 256, r, 0, 7);
      g.stroke();
    }
  });
  const straw = keep(new THREE.MeshStandardMaterial({ map: strawTex, roughness: 1 }));
  const butt = add(target, new THREE.CylinderGeometry(TARGET.r + 0.055, TARGET.r + 0.055, 0.1, 64), straw, 0, 0, -0.055);
  butt.rotation.x = QUARTER;
  for (const z of [-0.09, -0.055, -0.02]) add(target, new THREE.TorusGeometry(TARGET.r + 0.052, 0.018, 8, 72), mat("#b98f52", { roughness: 1 }), 0, 0, z);
  const faceTex = picture(768, 768, (g) => {
    const rings = ["#f3eddf", "#f3eddf", "#26282c", "#26282c", "#3b7d9e", "#3b7d9e", "#c23a26", "#c23a26", "#ecbc45", "#ecbc45"];
    rings.forEach((c, i) => {
      g.beginPath();
      g.arc(384, 384, 384 - i * 38.4, 0, Math.PI * 2);
      g.fillStyle = c;
      g.fill();
      g.lineWidth = 2.5;
      g.strokeStyle = i === 2 || i === 3 ? "#8a949b" : "#26282c";
      g.stroke();
    });
    g.globalAlpha = 0.05;
    g.fillStyle = "#4a2f12";
    for (let i = 0; i < 5000; i++) g.fillRect((i * 151.3) % 768, (i * i * 0.61) % 768, 3, 3);
    g.globalAlpha = 1;
  });
  const targetFace = add(target, new THREE.CircleGeometry(TARGET.r, 72), keep(new THREE.MeshStandardMaterial({ map: faceTex, normalMap: textures["linen-normal"], roughness: 0.95 })), 0, 0, 0.001);
  targetFace.castShadow = false;
  board(still, 0.05, 0.002, 1.1, "#f4ecdf", 2.95, 0.0005, TARGET.z, 0);
  const quiver = group(still, 4.05, 0, 3.4);
  block(4.05, 3.4, 0.4, 0.4);
  under(4.05, 3.4, 0.26, 0.26);
  const leather = mat("#6b3f26", { roughness: 0.6 });
  tube(quiver, 0.115, 0.095, 0.5, leather, 0, 0, 0, 36);
  for (const y of [0.03, 0.44]) tube(quiver, 0.12, 0.119, 0.03, mat("#4b2a18", { roughness: 0.6 }), 0, y, 0, 36);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    const [x, z] = [Math.sin(a), Math.cos(a)];
    rod(quiver, [x * 0.03, 0.1, z * 0.03], [x * 0.085, 0.86, z * 0.085], 0.0045, S.oak);
    for (let k = 0; k < 3; k++) {
      const f = box(quiver, 0.03, 0.1, 0.0015, i % 2 ? "#d8512c" : "#f3eddf", x * 0.08, 0.74, z * 0.08, 0);
      f.rotation.y = (k / 3) * Math.PI * 2 + a;
    }
  }

  // ---- Sunlight through both windows, thick enough to see
  const beamMat = () =>
    keep(
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uColor: { value: new THREE.Color() }, uDensity: { value: 0 }, uCam: { value: new THREE.Vector3() } },
        vertexShader: "varying vec3 vP, vW; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }",
        fragmentShader: `
          varying vec3 vP, vW; uniform vec3 uColor, uCam; uniform float uDensity;
          void main(){
            vec3 d=vP-uCam, a=(-.5-uCam)/d, b=(.5-uCam)/d, lo=min(a,b), hi=max(a,b);
            float t0=max(max(max(lo.x,lo.y),lo.z),0.), t1=min(min(hi.x,hi.y),hi.z);
            float dy=vW.y-cameraPosition.y; if(dy<0.) t1=min(t1,-cameraPosition.y/dy);
            if(t1<=t0) discard;
            float len=(t1-t0)*distance(vW,cameraPosition);
            vec3 m=uCam+d*.5*(t0+t1); vec2 e=smoothstep(.5,.24,abs(m.xy));
            gl_FragColor=vec4(uColor*(1.-exp(-uDensity*len))*e.x*e.y*smoothstep(.55,-.4,m.z),1.);
          }`,
      })
    );
  const beams = [
    { centre: new THREE.Vector3(mid, (BIG.y0 + BIG.y1) / 2, -HZ), u: new THREE.Vector3(BIG.x1 - BIG.x0, 0, 0), h: BIG.y1 - BIG.y0, n: new THREE.Vector3(0, 0, 1) },
    { centre: new THREE.Vector3(-HX, (SIDE.y0 + SIDE.y1) / 2, 0.1), u: new THREE.Vector3(0, 0, SIDE.x1 - SIDE.x0), h: SIDE.y1 - SIDE.y0, n: new THREE.Vector3(1, 0, 0) },
  ].map((w) => {
    const m = new THREE.Mesh(keep(new THREE.BoxGeometry(1, 1, 1)), beamMat());
    m.matrixAutoUpdate = false;
    m.frustumCulled = false;
    m.renderOrder = 5;
    root.add(m);
    small.push(m);
    const motes = keep(new THREE.BufferGeometry());
    motes.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: 90 * 3 }, (_, i) => ((Math.sin(i * 12.99) * 43758.5) % 1) * 0.46), 3));
    const dust = new THREE.Points(motes, keep(new THREE.PointsMaterial({ color: "#fff0d0", size: 0.006, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })));
    dust.matrixAutoUpdate = false;
    dust.frustumCulled = false;
    root.add(dust);
    small.push(dust);
    return { ...w, m, dust, inverse: new THREE.Matrix4() };
  });
  const moteDrift = new THREE.Matrix4();
  updates.push((t, dt, on, camera) => {
    for (const b of beams) {
      if (!b.m.visible) continue;
      b.m.material.uniforms.uCam.value.copy(camera.position).applyMatrix4(b.inverse);
      b.dust.matrix.copy(b.m.matrix).premultiply(moteDrift.makeTranslation(Math.sin(t * 0.11) * 0.12, Math.sin(t * 0.07) * 0.09, Math.cos(t * 0.09) * 0.1));
      b.dust.matrixWorldNeedsUpdate = true;
    }
  });

  // ---- Lights
  const key = new THREE.DirectionalLight();
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 4, far: 40 });
  key.shadow.normalBias = 0.02;
  key.shadow.bias = -0.0003;
  key.shadow.radius = 2.6;
  key.shadow.autoUpdate = false;
  root.add(key, key.target);
  const lampAt = (x, y, z, color, power, reach, shadow) => {
    const l = new THREE.PointLight(color, 0, reach, 1.7);
    l.position.set(x, y, z);
    if (shadow) {
      l.castShadow = true;
      l.shadow.mapSize.set(512, 512);
      l.shadow.camera.near = 0.3;
      l.shadow.bias = -0.002;
      l.shadow.normalBias = 0.03;
      l.shadow.radius = 4;
      l.shadow.autoUpdate = false;
    }
    root.add(l);
    return { l, power };
  };
  const lamps = [
    lampAt(LAMP[0] - 0.02, 1.62, LAMP[1] + 0.02, "#ffc894", 5.2, 8),
    lampAt(RUG[0], 1.98, RUG[1] - 0.1, "#ffd6a8", 5.6, 10, true),
    lampAt(DX - 0.62, 1.3, DZ + 0.22, "#ffca92", 1.5, 3),
  ];
  const glow = lampAt(DX, 1.2, DZ + 0.35, "#a9c8ff", 0.5, 2.2);

  let flipped = false;
  let fireChosen = null;
  let sky = null;
  const dir = new THREE.Vector3();
  const setLight = (next) => {
    sky = next ?? sky;
    const { night, direction, color, power } = sky.light;
    dir.fromArray(direction).normalize();
    key.position.copy(dir).multiplyScalar(20);
    key.color.setRGB(...color);
    key.intensity = power * (night > 0.5 ? 4 : 15);
    key.shadow.needsUpdate = true;
    const auto = clamp01(night * 1.3);
    const lit = flipped ? (auto > 0.5 ? 0 : 1) : auto;
    lamps.forEach(({ l, power: p }) => {
      l.intensity = lit * p;
      if (l.castShadow) l.shadow.needsUpdate = true;
    });
    glow.l.intensity = (0.25 + night * 0.75) * glow.power;
    shade.emissiveIntensity = lit * 0.95;
    pendantGlow.emissiveIntensity = lit * 1.7;
    fairyMat.emissiveIntensity = lit * 3;
    screenMat.map = textures[sky.dark ? "screen-night" : "screen-day"];
    screenMat.color.setScalar(sky.dark ? 0.92 : 0.96);
    burning = fireChosen ?? night > 0.5;
    // Each beam runs from its window, the way the sun points, down to the floor.
    for (const b of beams) {
      const facing = -b.n.dot(dir);
      const strength = night > 0.5 ? power * 0.05 : power * clamp01(facing * 3) * 0.12;
      b.m.visible = b.dust.visible = strength > 0.002;
      if (!b.m.visible) continue;
      const L = Math.min(9, (b.centre.y + b.h / 2) / Math.max(0.12, dir.y));
      const c = b.centre.clone().addScaledVector(dir, -L / 2);
      b.m.matrix.makeBasis(b.u, new THREE.Vector3(0, b.h, 0), dir.clone().multiplyScalar(-L)).setPosition(c);
      b.m.matrixWorldNeedsUpdate = true;
      b.inverse.copy(b.m.matrix).invert();
      b.m.material.uniforms.uDensity.value = strength;
      b.m.material.uniforms.uColor.value.setRGB(...color).multiplyScalar(night > 0.5 ? 0.35 : 0.85);
      b.dust.material.opacity = night > 0.5 ? 0.1 : 0.4 * clamp01(power);
    }
    return lit;
  };

  mergeStatic(still, kit);
  mergeStatic(nearStill, kit);

  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const [CX, CY, CZc] = [clock.position.x, clock.position.y, clock.position.z];
  // Where you stand, where the camera goes, and what can be clicked.
  const places = {
    projects: { spot: [DX + 0.75, -2.35], dot: V(DX, 1.56, DZ), hit: [[DX, 1.18, DZ, 1.05, 0.8, 0.5], [DX, 0.5, -2.4, 0.55, 1, 0.6]] },
    about: { spot: [2.35, -1.25], face: [SEAT.x, SEAT.z], cam: V(2.02, 1.18, -0.72), look: V(SEAT.x - 0.05, 0.86, SEAT.z + 0.05), dot: V(SEAT.x - 0.1, 1.42, SEAT.z + 0.1), hit: [[SEAT.x, 0.62, SEAT.z, 1, 1.25, 1]] },
    toolkit: { spot: [-3.35, -1.6], face: [-HX, BZ], cam: V(-2.5, 1.5, -1.62), look: V(-4.4, 1.4, BZ - 0.02), dot: V(-HX + 0.42, 1.5, BZ), hit: [[-HX + 0.22, 1.2, BZ, 0.5, 2.4, 1.72]] },
    awards: { spot: [-3.15, 0.0], face: [-HX, -0.2], cam: V(-3.1, 1.32, 0.12), look: V(-4.3, 0.83, -0.28), dot: V(-HX + 0.38, 1.16, -0.24), hit: [[-HX + 0.37, 0.75, -0.24, 0.7, 0.7, 1.55]] },
    experience: { spot: [-3.25, 1.95], face: [-HX, CZ], cam: V(-3.2, 1.66, 1.86), look: V(-4.55, 1.64, CZ), dot: V(-HX + 0.12, 2.2, CZ), hit: [[-HX + 0.08, 1.66, CZ, 0.25, 0.95, 1.2]] },
    resume: { spot: [PX, -2.55], face: [PX, -3.4], cam: V(PX + 0.3, 1.22, -2.4), look: V(PX, 0.66, -3.36), dot: V(PX, 0.95, -3.4), hit: [[PX, 0.45, -3.45, 0.62, 0.95, 0.6]] },
    contact: { spot: [2.75, -2.75], face: [TX, -3.36], cam: V(2.72, 1.25, -2.62), look: V(TX, 0.86, -3.37), dot: V(TX, 1.08, -3.37), hit: [[TX, 0.55, -3.37, 0.5, 1.1, 0.5]] },
    window: { spot: [mid, -2.95], face: [mid, -9], cam: V(mid - 0.12, 1.5, -2.9), look: V(mid + 0.12, 1.66, -7), dot: V(mid, 1.72, -HZ + 0.05), hit: [[mid, 1.65, -HZ, 2.2, 2.0, 0.3]] },
    clock: { spot: [CX + 0.25, -2.45], face: [CX, CZc], cam: V(CX + 0.1, CY + 0.24, CZc + 0.62), look: V(CX, CY + 0.1, CZc), dot: V(CX, CY + 0.3, CZc), hit: [[CX, CY + 0.12, CZc, 0.24, 0.3, 0.24]] },
    archery: { spot: [3.35, 2.98], face: [-HX, TARGET.z], cam: V(3.1, 1.55, TARGET.z), look: V(-HX, 1.5, TARGET.z), dot: V(-HX + 0.3, 2.14, TARGET.z), hit: [[-HX + 0.2, 1.5, TARGET.z, 0.35, 1.1, 1.1], [4.05, 0.45, 3.4, 0.4, 0.95, 0.4]] },
    record: { spot: [-3.15, 0.95], face: [-HX, 0.94], act: true, dot: V(-HX + 0.36, 1.0, 0.94), hit: [[-HX + 0.37, 0.8, 0.94, 0.6, 0.4, 0.55]] },
    lamp: { spot: [3.45, -2.95], face: [LAMP[0], LAMP[1]], act: true, dot: V(LAMP[0], 1.9, LAMP[1]), hit: [[LAMP[0], 1.6, LAMP[1], 0.55, 0.45, 0.55], [LAMP[0], 0.8, LAMP[1], 0.35, 1.3, 0.35]] },
    fire: { spot: [HEARTH, 2.75], face: [HEARTH, HZ], act: true, dot: V(HEARTH, 0.8, HZ - 0.3), hit: [[HEARTH, 0.55, HZ - 0.15, 1.6, 1.1, 0.4]] },
  };

  return {
    root,
    lights: [key, key.target, fireLight, ...lamps.map(({ l }) => l), glow.l],
    places,
    solids,
    small,
    rug: RUG,
    screen: SCREEN,
    target,
    targetInfo: TARGET,
    setLight,
    setHands,
    pickSkill: (skill) => {
      picked = skill;
    },
    setOpen: (is) => {
      open = is;
    },
    // Holds the fire steady while the bounced light is worked out; returns how to let go.
    settle: () => {
      const was = fireLight.intensity;
      fireLight.intensity = burning ? 2.8 : 0;
      return () => {
        fireLight.intensity = was;
      };
    },
    setInside: (inside) => {
      near.visible = inside;
    },
    ring: () => {
      ringing = 1.8;
    },
    flipLamps: () => {
      flipped = !flipped;
      setLight();
    },
    flipFire: () => {
      fireChosen = !burning;
      burning = fireChosen;
      return burning;
    },
    heat: () => heat,
    setPlaying: (on) => {
      playing = on;
    },
    shadows: () => {
      key.shadow.needsUpdate = true;
      for (const { l } of lamps) if (l.castShadow) l.shadow.needsUpdate = true;
    },
    update: (t, dt, on, camera) => updates.forEach((fn) => fn(t, dt, on, camera)),
  };
}
