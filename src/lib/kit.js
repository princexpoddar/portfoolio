import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const PALETTE = {
  wall: "#efe9de",
  edge: "#d9d2c5",
  floor: "#c0905f",
  plank: "#a87a4c",
  slab: "#6b6459",
  oak: "#b98552",
  walnut: "#6e4a30",
  white: "#f6f4ee",
  dark: "#2a2f35",
  metal: "#9aa3a8",
  brass: "#c79a45",
  orange: "#e5532a",
  blue: "#38637d",
  green: "#4f7a4a",
  leaf: "#5f8f52",
  clay: "#c46a48",
  cream: "#e9dcc0",
  cat: "#d98a4a",
};

// Small helpers for modelling things out of simple shapes, sharing one material per colour.
export function createKit() {
  const trash = [];
  const keep = (x) => {
    trash.push(x);
    return x;
  };
  const mats = {};
  const mat = (name, extra) => {
    const key = extra ? `${name}${JSON.stringify(extra)}` : name;
    mats[key] ??= keep(new THREE.MeshStandardMaterial({ color: PALETTE[name] ?? name, roughness: 0.82, ...extra }));
    return mats[key];
  };

  const add = (parent, geometry, material, x, y, z) => {
    const m = new THREE.Mesh(keep(geometry), typeof material === "string" ? mat(material) : material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  // Position is the centre of the footprint and the height of the underside.
  const box = (parent, w, h, d, material, x, y, z, r = 0.015) =>
    add(parent, r ? new RoundedBoxGeometry(w, h, d, r > 0.01 ? 2 : 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1)) : new THREE.BoxGeometry(w, h, d), material, x, y + h / 2, z);
  const tube = (parent, r0, r1, h, material, x, y, z, seg = 28) =>
    add(parent, new THREE.CylinderGeometry(r0, r1, h, seg), material, x, y + h / 2, z);
  const ball = (parent, r, material, x, y, z) => add(parent, new THREE.SphereGeometry(r, 28, 20), material, x, y, z);
  const rod = (parent, from, to, r, material) => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const m = add(parent, new THREE.CylinderGeometry(r, r, a.distanceTo(b), 12), material, 0, 0, 0);
    m.position.copy(a).lerp(b, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    return m;
  };

  // A canvas drawn as a texture. `draw` gets the 2D context and the size.
  const pictures = [];
  const picture = (w, h, draw) => {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext("2d");
    draw(g, w, h);
    const t = keep(new THREE.CanvasTexture(canvas));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    pictures.push(() => {
      g.reset();
      draw(g, w, h);
      t.needsUpdate = true;
    });
    return t;
  };

  return { mat, keep, add, box, tube, ball, rod, picture, redraw: () => pictures.forEach((again) => again()), dispose: () => trash.forEach((x) => x.dispose()) };
}

// Joins everything under `group` that shares a material into one mesh, to save draw calls.
export function mergeStatic(group, kit) {
  group.updateMatrixWorld(true);
  const undo = group.matrixWorld.clone().invert();
  const byMaterial = new Map();
  group.traverse((o) => {
    if (!o.isMesh) return;
    const key = `${o.material.uuid}${o.castShadow}`;
    if (!byMaterial.has(key)) byMaterial.set(key, { material: o.material, cast: o.castShadow, parts: [] });
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(name) && !(name === "color" && o.material.vertexColors)) g.deleteAttribute(name);
    byMaterial.get(key).parts.push(g.applyMatrix4(o.matrixWorld).applyMatrix4(undo));
  });
  group.clear();
  for (const { material, cast, parts } of byMaterial.values()) {
    const m = new THREE.Mesh(kit.keep(mergeGeometries(parts)), material);
    m.castShadow = cast;
    m.receiveShadow = true;
    group.add(m);
    parts.forEach((p) => p.dispose());
  }
}
