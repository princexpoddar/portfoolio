import * as THREE from "three";
import { createKit } from "./kit";

// A small studio with two walls cut away. One unit is about a metre.
const HALF = 2.5;
const WALL = 2.7;
const THICK = 0.14;

const BOOKS = ["#e5532a", "#38637d", "#e9dcc0", "#2a2f35", "#4f7a4a", "#c79a45", "#8b3a3a", "#f6f4ee"];

function screenTexture() {
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = 384;
  const g = c.getContext("2d");
  g.fillStyle = "#17202a";
  g.fillRect(0, 0, 640, 384);
  // Code on the left, the layout it draws on the right.
  const inks = ["#ff8f69", "#8fc1d9", "#e9dcc0", "#8fbf82"];
  for (let i = 0; i < 13; i++) {
    let x = 28 + [0, 1, 2, 2, 1, 1, 2, 3, 3, 2, 1, 0, 0][i] * 20;
    for (let k = 0; k < 1 + ((i * 7) % 3); k++) {
      const w = 34 + ((i * 37 + k * 53) % 62);
      g.fillStyle = inks[(i + k * 3) % 4];
      g.fillRect(x, 32 + i * 25, w, 9);
      x += w + 12;
    }
  }
  g.fillStyle = "#f2f3ef";
  g.fillRect(330, 28, 282, 328);
  g.fillStyle = "#e5532a";
  g.beginPath();
  g.arc(540, 112, 46, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#14181c";
  g.fillRect(354, 56, 104, 20);
  g.fillRect(354, 86, 74, 20);
  g.fillStyle = "#b9bfc2";
  for (let i = 0; i < 4; i++) g.fillRect(354, 196 + i * 18, 150 - (i % 2) * 34, 7);
  g.fillStyle = "#38637d";
  g.fillRect(354, 292, 74, 38);
  g.fillStyle = "#e9dcc0";
  g.fillRect(442, 292, 146, 38);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function posterTexture() {
  const c = document.createElement("canvas");
  c.width = 300;
  c.height = 400;
  const g = c.getContext("2d");
  g.fillStyle = "#f3ead6";
  g.fillRect(0, 0, 300, 400);
  g.fillStyle = "#e5532a";
  g.beginPath();
  g.arc(150, 150, 84, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#38637d";
  g.beginPath();
  g.moveTo(24, 316);
  g.lineTo(150, 128);
  g.lineTo(276, 316);
  g.fill();
  g.fillStyle = "#14181c";
  g.fillRect(24, 340, 150, 12);
  g.fillRect(24, 362, 92, 12);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildStudio() {
  const root = new THREE.Group();
  const { mat, keep, add, box, tube, ball, rod, dispose } = createKit();
  // A group that opens a window on the desktop when clicked.
  const thing = (app, x = 0, y = 0, z = 0, turn = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = turn;
    g.userData.app = app;
    root.add(g);
    return g;
  };

  // Floor
  box(root, HALF * 2 + THICK, 0.2, HALF * 2 + THICK, "slab", -THICK / 2, -0.26, -THICK / 2, 0.03);
  for (let i = 0; i < 12; i++) {
    const w = (HALF * 2) / 12;
    const cut = [0.3, 0.62, 0.44, 0.75, 0.22, 0.55][i % 6] * HALF * 2;
    const z = -HALF + w * (i + 0.5);
    const tone = (k) => (["floor", "#b98857", "#c79a69", "#b58250"][(i * 3 + k * 2) % 4]);
    box(root, cut - 0.008, 0.06, w - 0.008, tone(0), -HALF + cut / 2, -0.06, z, 0.006);
    box(root, HALF * 2 - cut - 0.008, 0.06, w - 0.008, tone(1), cut / 2, -0.06, z, 0.006);
  }

  // A wall with one window in it, laid along x and then turned into place.
  const wall = (length, win, parent) => {
    const [x0, x1, y0, y1] = win;
    const part = (a, b, lo, hi) => box(parent, b - a, hi - lo, THICK, "wall", (a + b) / 2, lo, -THICK / 2, 0);
    part(-length / 2, x0, 0, WALL);
    part(x1, length / 2, 0, WALL);
    part(x0, x1, 0, y0);
    part(x0, x1, y1, WALL);
    const f = 0.055;
    const w = x1 - x0;
    const h = y1 - y0;
    const cx = (x0 + x1) / 2;
    box(parent, w + 0.16, 0.05, 0.3, "white", cx, y0 - 0.05, 0.02);
    box(parent, f, h, 0.09, "white", x0 + f / 2, y0, -0.05, 0.005);
    box(parent, f, h, 0.09, "white", x1 - f / 2, y0, -0.05, 0.005);
    box(parent, w, f, 0.09, "white", cx, y1 - f, -0.05, 0.005);
    box(parent, w, f, 0.09, "white", cx, y0, -0.05, 0.005);
    box(parent, 0.035, h, 0.05, "white", cx, y0, -0.05, 0.005);
    box(parent, w, 0.035, 0.05, "white", cx, y0 + h * 0.62, -0.05, 0.005);
    box(parent, length, 0.12, 0.03, "white", 0, 0, 0.015, 0.005);
  };
  const back = new THREE.Group();
  back.position.z = -HALF;
  root.add(back);
  wall(HALF * 2, [0.05, 1.95, 0.98, 2.3], back);
  const left = new THREE.Group();
  left.position.x = -HALF;
  left.rotation.y = Math.PI / 2;
  root.add(left);
  wall(HALF * 2, [-1.75, 0.35, 0.95, 2.3], left);
  box(root, THICK, WALL, THICK, "wall", -HALF - THICK / 2, 0, -HALF - THICK / 2, 0);

  // Desk under the back window
  const desk = new THREE.Group();
  desk.position.set(0.1, 0, -1.98);
  root.add(desk);
  box(desk, 2.7, 0.06, 0.86, "oak", 0, 0.74, 0, 0.02);
  for (const [x, z] of [[-1.25, -0.34], [1.25, -0.34], [-1.25, 0.34], [1.25, 0.34]]) tube(desk, 0.03, 0.022, 0.74, "dark", x, 0, z, 14);
  box(desk, 0.5, 0.42, 0.7, "white", 0.92, 0.3, 0, 0.02);
  box(desk, 0.44, 0.17, 0.02, "cream", 0.92, 0.32, 0.36, 0.008);
  box(desk, 0.44, 0.17, 0.02, "cream", 0.92, 0.52, 0.36, 0.008);
  box(desk, 0.12, 0.015, 0.03, "brass", 0.92, 0.4, 0.38, 0.004);
  box(desk, 0.12, 0.015, 0.03, "brass", 0.92, 0.6, 0.38, 0.004);

  const monitor = thing("projects", -0.42, 0.8, -2.08, 0.1);
  box(monitor, 0.34, 0.02, 0.22, "metal", 0, 0, 0, 0.008);
  box(monitor, 0.06, 0.24, 0.04, "metal", 0, 0.01, -0.04, 0.01);
  box(monitor, 1.08, 0.66, 0.05, "dark", 0, 0.18, 0, 0.02);
  const glow = keep(new THREE.MeshStandardMaterial({ map: keep(screenTexture()), emissive: "#ffffff", roughness: 0.4 }));
  glow.emissiveMap = glow.map;
  const screen = add(monitor, new THREE.PlaneGeometry(1.03, 0.61), glow, 0, 0.51, 0.0265);
  screen.castShadow = false;
  box(monitor, 0.66, 0.025, 0.2, "white", -0.02, 0, 0.4, 0.01);
  for (let r = 0; r < 3; r++) box(monitor, 0.6, 0.012, 0.045, "metal", -0.02, 0.022, 0.342 + r * 0.056, 0.004);
  box(monitor, 0.07, 0.03, 0.11, "white", 0.42, 0, 0.4, 0.014);

  const lampOnDesk = new THREE.Group();
  lampOnDesk.position.set(1.12, 0.8, -2.14);
  root.add(lampOnDesk);
  tube(lampOnDesk, 0.1, 0.11, 0.03, "orange", 0, 0, 0);
  rod(lampOnDesk, [0, 0.03, 0], [0.12, 0.42, 0], 0.012, "orange");
  rod(lampOnDesk, [0.12, 0.42, 0], [-0.2, 0.62, 0.14], 0.012, "orange");
  const shade = add(lampOnDesk, new THREE.ConeGeometry(0.12, 0.16, 28, 1, true), mat("orange", { side: THREE.DoubleSide }), -0.23, 0.58, 0.155);
  shade.rotation.z = -0.25;
  const bulbMat = keep(new THREE.MeshStandardMaterial({ color: "#fff3d8", emissive: "#ffc678" }));
  const bulb = ball(lampOnDesk, 0.04, bulbMat, -0.24, 0.54, 0.16);
  bulb.castShadow = false;

  const post = thing("contact", 0.72, 0.8, -1.74, -0.3);
  box(post, 0.3, 0.014, 0.2, "white", 0, 0, 0, 0.005);
  const flap = add(post, new THREE.ConeGeometry(0.1, 0.006, 3), "cream", 0, 0.018, -0.03);
  flap.scale.set(1.5, 1, 0.8);
  flap.rotation.y = Math.PI;
  tube(post, 0.022, 0.022, 0.006, "orange", 0, 0.017, 0.012, 18);

  const mug = new THREE.Group();
  mug.position.set(0.36, 0.8, -1.86);
  root.add(mug);
  tube(mug, 0.045, 0.04, 0.1, "blue", 0, 0, 0);
  add(mug, new THREE.TorusGeometry(0.03, 0.008, 8, 18), "blue", 0.05, 0.05, 0);

  // Chair
  const chair = new THREE.Group();
  chair.position.set(-0.3, 0, -1.02);
  chair.rotation.y = Math.PI + 0.5;
  root.add(chair);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    rod(chair, [0, 0.08, 0], [Math.cos(a) * 0.27, 0.045, Math.sin(a) * 0.27], 0.016, "dark");
    ball(chair, 0.032, "dark", Math.cos(a) * 0.27, 0.032, Math.sin(a) * 0.27);
  }
  tube(chair, 0.025, 0.025, 0.38, "metal", 0, 0.08, 0, 14);
  box(chair, 0.5, 0.08, 0.48, "orange", 0, 0.45, 0, 0.038);
  rod(chair, [0, 0.47, -0.2], [0, 0.72, -0.27], 0.018, "dark");
  const rest = box(chair, 0.46, 0.44, 0.07, "orange", 0, 0.64, -0.27, 0.034);
  rest.rotation.x = -0.12;

  // Bookcase in the corner
  const shelves = thing("toolkit", -2.28, 0, -1.6, Math.PI / 2);
  const W = 1.3;
  const D = 0.36;
  box(shelves, 0.045, 2.05, D, "walnut", -W / 2, 0, 0, 0.008);
  box(shelves, 0.045, 2.05, D, "walnut", W / 2, 0, 0, 0.008);
  box(shelves, W, 2.05, 0.02, "walnut", 0, 0, -D / 2 + 0.01, 0);
  const levels = [0.06, 0.55, 1.04, 1.53, 2.03];
  levels.forEach((y) => box(shelves, W, 0.04, D, "walnut", 0, y - 0.02, 0, 0.006));
  levels.slice(0, 4).forEach((y, row) => {
    let x = -W / 2 + 0.05;
    const stop = [0.55, 0.2, 0.55, 0.05][row];
    for (let i = 0; x < stop; i++) {
      const n = (row * 5 + i * 3) % 7;
      const w = 0.035 + n * 0.006;
      const h = 0.25 + ((row * 3 + i * 5) % 6) * 0.025;
      box(shelves, w, h, 0.2 + (n % 3) * 0.02, BOOKS[(row * 3 + i * 5 + (i >> 2)) % BOOKS.length], x + w / 2, y + 0.02, 0.02, 0.004);
      x += w + 0.004;
    }
  });
  ball(shelves, 0.11, "blue", 0.42, 0.68, 0.02);
  tube(shelves, 0.05, 0.06, 0.03, "brass", 0.42, 0.57, 0.02);
  box(shelves, 0.22, 0.18, 0.2, "cream", 0.44, 1.55, 0.02, 0.01);
  tube(shelves, 0.06, 0.05, 0.1, "clay", 0.2, 1.55, 0.02);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    const l = ball(shelves, 0.05, "leaf", 0.2 + Math.cos(a) * 0.05, 1.69 + (i % 3) * 0.03, 0.02 + Math.sin(a) * 0.05);
    l.scale.set(0.8, 1.1, 0.8);
  }

  // Low cabinet under the left window, with a trophy on it
  const cabinet = new THREE.Group();
  cabinet.position.set(-2.22, 0, 0.72);
  cabinet.rotation.y = Math.PI / 2;
  root.add(cabinet);
  box(cabinet, 1.7, 0.46, 0.42, "white", 0, 0.14, 0, 0.02);
  for (const x of [-0.42, 0.42]) {
    box(cabinet, 0.8, 0.38, 0.02, "cream", x, 0.18, 0.215, 0.008);
    ball(cabinet, 0.018, "brass", x * 0.2, 0.37, 0.235);
  }
  for (const x of [-0.72, 0.72]) for (const z of [-0.14, 0.14]) tube(cabinet, 0.022, 0.016, 0.14, "oak", x, 0, z, 12);
  const cup = thing("awards", -2.2, 0.6, 0.35, Math.PI / 2);
  box(cup, 0.15, 0.07, 0.15, "dark", 0, 0, 0, 0.01);
  const gold = mat("brass", { metalness: 0.55, roughness: 0.32 });
  tube(cup, 0.022, 0.045, 0.08, gold, 0, 0.07, 0);
  const profile = [[0.02, 0], [0.06, 0.02], [0.095, 0.08], [0.105, 0.17], [0.097, 0.17], [0.085, 0.08], [0.0, 0.03]];
  const bowl = add(cup, new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 32), mat("brass", { metalness: 0.55, roughness: 0.32, side: THREE.DoubleSide }), 0, 0.14, 0);
  bowl.scale.setScalar(1.05);
  for (const s of [-1, 1]) add(cup, new THREE.TorusGeometry(0.045, 0.01, 8, 20), gold, s * 0.115, 0.24, 0);
  const pile = new THREE.Group();
  pile.position.set(-2.22, 0.6, 1.2);
  root.add(pile);
  [["blue", 0.3], ["cream", 0.27], ["orange", 0.24]].forEach(([c, w], i) => {
    box(pile, w * 0.75, 0.045, w, c, 0, i * 0.046, 0, 0.006).rotation.y = i * 0.22 - 0.15;
  });

  // Framed print between desk and window
  const print = thing("about", -1.02, 1.42, -HALF + 0.02);
  box(print, 0.62, 0.8, 0.035, "walnut", 0, 0, 0, 0.008);
  add(print, new THREE.PlaneGeometry(0.53, 0.71), keep(new THREE.MeshStandardMaterial({ map: keep(posterTexture()), roughness: 0.9 })), 0, 0.4, 0.019);

  // Rug, with the cat asleep on it
  const rug = tube(root, 1.02, 1.02, 0.018, "cream", 0.42, 0, 0.72, 64);
  rug.castShadow = false;
  const ring = add(root, new THREE.RingGeometry(0.8, 0.88, 64), "orange", 0.42, 0.0195, 0.72);
  ring.rotation.x = -Math.PI / 2;
  ring.castShadow = false;
  const cat = new THREE.Group();
  cat.position.set(0.1, 0.02, 0.92);
  cat.rotation.y = 0.5;
  root.add(cat);
  const body = ball(cat, 0.2, "cat", 0, 0.1, 0);
  body.scale.set(1.25, 0.62, 0.95);
  const head = ball(cat, 0.1, "cat", 0.2, 0.1, 0.12);
  head.scale.set(1.05, 0.88, 0.95);
  for (const [x, z] of [[0.155, 0.15], [0.25, 0.1]]) {
    const ear = add(cat, new THREE.ConeGeometry(0.035, 0.07, 4), "cat", x, 0.195, z - 0.02);
    ear.rotation.y = 0.6;
  }
  ball(cat, 0.012, "clay", 0.235, 0.1, 0.212);
  const tail = add(cat, new THREE.TorusGeometry(0.23, 0.032, 10, 30, Math.PI * 0.95), "cat", 0, 0.045, 0.02);
  tail.rotation.x = -Math.PI / 2;
  tail.rotation.z = Math.PI * 1.12;
  tail.scale.y = 0.85;

  // Armchair
  const sofa = new THREE.Group();
  sofa.position.set(1.72, 0, 0.02);
  sofa.rotation.y = -0.95;
  root.add(sofa);
  box(sofa, 0.78, 0.2, 0.72, "green", 0, 0.14, 0, 0.06);
  box(sofa, 0.56, 0.14, 0.58, "#5d8a57", 0, 0.32, 0.05, 0.06);
  box(sofa, 0.78, 0.56, 0.18, "green", 0, 0.3, -0.3, 0.08);
  for (const s of [-1, 1]) box(sofa, 0.15, 0.32, 0.7, "green", s * 0.35, 0.26, 0, 0.07);
  for (const x of [-0.3, 0.3]) for (const z of [-0.27, 0.27]) tube(sofa, 0.022, 0.015, 0.15, "oak", x, 0, z, 12);
  const pillow = box(sofa, 0.34, 0.3, 0.11, "cream", 0.05, 0.44, -0.14, 0.054);
  pillow.rotation.x = -0.25;

  // Tall plant by the front of the left wall
  const plant = new THREE.Group();
  plant.position.set(-2.08, 0, 2.02);
  root.add(plant);
  tube(plant, 0.2, 0.15, 0.32, "clay", 0, 0, 0);
  tube(plant, 0.18, 0.18, 0.01, "walnut", 0, 0.31, 0);
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.16, 0.1, 0.15, 0.36, 0, 0.5);
  leafShape.bezierCurveTo(-0.15, 0.36, -0.16, 0.1, 0, 0);
  const leafGeo = keep(new THREE.ShapeGeometry(leafShape, 10));
  const p = leafGeo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, -1.1 * p.getY(i) ** 2 + Math.abs(p.getX(i)) * 0.35);
  leafGeo.computeVertexNormals();
  const leafMats = ["green", "leaf"].map((c) => mat(c, { side: THREE.DoubleSide }));
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4;
    const h = 0.45 + i * 0.062;
    const out = 0.1 + (12 - i) * 0.008;
    rod(plant, [0, 0.3, 0], [Math.sin(a) * out, h, Math.cos(a) * out], 0.008, "green");
    const l = new THREE.Mesh(leafGeo, leafMats[i % 2]);
    l.position.set(Math.sin(a) * out, h, Math.cos(a) * out);
    l.rotation.order = "YXZ";
    l.rotation.set(0.95 - i * 0.05, a, 0);
    l.scale.setScalar(0.92 - i * 0.02);
    l.castShadow = true;
    l.receiveShadow = true;
    plant.add(l);
  }

  // Floor lamp at the end of the desk
  const standing = new THREE.Group();
  standing.position.set(2.2, 0, -1.42);
  root.add(standing);
  tube(standing, 0.15, 0.16, 0.03, "dark", 0, 0, 0);
  tube(standing, 0.012, 0.012, 1.45, "dark", 0, 0.03, 0, 12);
  const shadeMat = keep(new THREE.MeshStandardMaterial({ color: "#f4e6c8", emissive: "#ffb45e", side: THREE.DoubleSide, roughness: 1 }));
  const drum = add(standing, new THREE.CylinderGeometry(0.15, 0.21, 0.27, 36, 1, true), shadeMat, 0, 1.52, 0);
  drum.castShadow = false;

  // Light: one sun or moon, sky from above, a little bounce from the open side, two lamps.
  const key = new THREE.DirectionalLight();
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -4.4, right: 4.4, top: 4.4, bottom: -4.4, near: 1, far: 22 });
  key.shadow.normalBias = 0.022;
  key.shadow.bias = -0.0004;
  key.shadow.radius = 2.5;
  const sky = new THREE.HemisphereLight("#ffffff", "#b08a66", 1);
  const bounce = new THREE.DirectionalLight("#ffffff", 0.5);
  bounce.position.set(4, 3.5, 5);
  const deskLight = new THREE.SpotLight("#ffbe73", 0, 4.5, 1.05, 0.7, 1.6);
  deskLight.position.set(0.88, 1.36, -1.98);
  deskLight.target.position.set(0.55, 0.7, -1.7);
  const roomLight = new THREE.PointLight("#ffb163", 0, 7, 1.7);
  roomLight.position.set(2.2, 1.56, -1.42);
  roomLight.castShadow = true;
  roomLight.shadow.mapSize.set(512, 512);
  roomLight.shadow.normalBias = 0.03;
  roomLight.shadow.radius = 4;
  const screenLight = new THREE.PointLight("#9cc4ff", 0, 2.4, 1.8);
  screenLight.position.set(-0.38, 1.3, -1.65);
  root.add(key, key.target, sky, bounce, deskLight, deskLight.target, roomLight, screenLight);

  const setLight = ({ night, ambient, direction, color, power }) => {
    key.position.fromArray(direction).normalize().multiplyScalar(10);
    key.color.setRGB(...color);
    key.intensity = power * 5.2;
    key.visible = power > 0.004;
    sky.color.setRGB(...ambient);
    sky.intensity = 1.25 - night * 0.8;
    bounce.color.setRGB(...ambient);
    bounce.intensity = 0.85 - night * 0.62;
    const lit = Math.min(1, night * 1.3);
    deskLight.intensity = lit * 7;
    roomLight.intensity = lit * 7;
    roomLight.visible = lit > 0.01;
    screenLight.intensity = lit * 1.2;
    bulbMat.emissiveIntensity = lit * 3;
    shadeMat.emissiveIntensity = lit * 1.1;
    glow.emissiveIntensity = 0.42 + lit * 0.3;
  };

  return { root, setLight, dispose };
}
