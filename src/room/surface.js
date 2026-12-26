import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// Lays a texture over a shape at its real size, with the grain along its longest side.
export function drape(geometry, metres, seed = 0) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.computeBoundingBox();
  const size = g.boundingBox.getSize(new THREE.Vector3()).toArray();
  const long = size.indexOf(Math.max(...size));
  const p = g.attributes.position;
  const uv = new Float32Array(p.count * 2);
  const at = p.array;
  const shift = (seed * 0.618) % 1;
  for (let i = 0; i < p.count; i += 3) {
    const k = i * 3;
    const [ax, ay, az] = [at[k + 3] - at[k], at[k + 4] - at[k + 1], at[k + 5] - at[k + 2]];
    const [bx, by, bz] = [at[k + 6] - at[k], at[k + 7] - at[k + 1], at[k + 8] - at[k + 2]];
    // The way the triangle faces picks the two sides to lay the texture along.
    const [nx, ny, nz] = [Math.abs(ay * bz - az * by), Math.abs(az * bx - ax * bz), Math.abs(ax * by - ay * bx)];
    const out = nx >= ny && nx >= nz ? 0 : ny >= nz ? 1 : 2;
    const [p0, p1] = out === 0 ? [1, 2] : out === 1 ? [0, 2] : [0, 1];
    const [u, v] = p0 === long ? [p1, p0] : [p0, p1];
    for (let q = 0; q < 3; q++) {
      uv[(i + q) * 2] = at[k + q * 3 + u] / metres + shift;
      uv[(i + q) * 2 + 1] = at[k + q * 3 + v] / metres + shift * 1.7;
    }
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

export function createSurfaces(kit, textures) {
  const cache = {};
  const cloth = (kind, color, strength, extra) => {
    const key = `${kind}${color}${JSON.stringify(extra ?? "")}`;
    cache[key] ??= kit.keep(
      new THREE.MeshStandardMaterial({
        map: textures[`${kind}-color`],
        normalMap: textures[`${kind}-normal`],
        normalScale: new THREE.Vector2(strength, strength),
        color,
        roughness: 0.95,
        ...extra,
      })
    );
    return cache[key];
  };
  const S = {
    walnut: cloth("walnut", "#c79f84", 0.7, { roughness: 0.48 }),
    dark: cloth("walnut", "#7d5a48", 0.7, { roughness: 0.55 }),
    oak: cloth("oak", "#ffffff", 0.7, { roughness: 0.55 }),
    painted: (color, extra) => cloth("plaster", color, 0.12, { roughness: 0.6, ...extra }),
    plaster: (color) => cloth("plaster", color, 0.55),
    linen: (color, extra) => cloth("linen", color, 0.9, extra),
    wool: (color, extra) => cloth("wool", color, 1.2, extra),
    brass: kit.mat("#c99a4b", { metalness: 0.95, roughness: 0.28 }),
    steel: kit.mat("#b9bec2", { metalness: 0.9, roughness: 0.32 }),
    black: kit.mat("#17181a", { metalness: 0.35, roughness: 0.42 }),
    gloss: (color) => kit.mat(color, { roughness: 0.16, metalness: 0.05 }),
  };
  let seed = 0;
  // A board, `metres` being how much of the surface one repeat of the texture covers.
  S.board = (parent, w, h, d, material, x, y, z, r = 0.006, metres = 0.9) => {
    const shape = r ? new RoundedBoxGeometry(w, h, d, r > 0.01 ? 2 : 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1)) : new THREE.BoxGeometry(w, h, d);
    return kit.add(parent, drape(shape, metres, seed++), material, x, y + h / 2, z);
  };
  return S;
}

// Gives every surface the same settings and textures, blank where it has none, so they all share one shader.
// Each extra shader costs a visitor's graphics driver up to a second on the first visit.
export function shareShader(scene, kit) {
  const blank = (r, g, b) => {
    const t = kit.keep(new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1));
    t.needsUpdate = true;
    return t;
  };
  const white = blank(255, 255, 255);
  const flat = blank(128, 128, 255);
  scene.traverse((o) => {
    const m = o.material;
    if (!m?.isMeshStandardMaterial) return;
    o.geometry.deleteAttribute("tangent");
    m.shadowSide ??= m.side === THREE.DoubleSide ? THREE.DoubleSide : THREE.BackSide;
    m.side = THREE.DoubleSide;
    m.alphaTest = 0.5;
    m.map ??= white;
    m.normalMap ??= flat;
    m.roughnessMap ??= white;
    m.metalnessMap ??= white;
    m.aoMap = null;
    m.emissiveMap = null;
  });
}

// AgX for its soft highlights, with some depth and colour put back.
export function gradeColors() {
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
    "vec3 CustomToneMapping( vec3 color ) { return color; }",
    `vec3 CustomToneMapping( vec3 color ) {
      vec3 c = AgXToneMapping( color );
      c = pow( c, vec3( 1.18 ) );
      return clamp( mix( vec3( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) ), c, 1.14 ), 0.0, 1.0 );
    }`
  );
}
