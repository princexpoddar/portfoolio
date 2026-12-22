// Procedural terrain for the hero specimen: one block of ground that the
// shaders below colour as four different satellite sensors see it.

export const HEIGHT = 0.42; // world units for a raw height of 1
export const WATER = 0.14; // raw height of the water surface
export const BASE = -0.2; // world y of the block's underside
export const PATCHES = 16; // ViT patch grid, 16 x 16

export const MODES = ["Optical", "SAR", "Multispectral", "Patch tokens"];

const smoothstep = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

function hash(ix, iy) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function noise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy);
  const b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1);
  const d = hash(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x, y, octaves = 5) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x * freq + i * 17.3, y * freq - i * 9.1);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

function ridged(x, y, octaves = 5) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  let prev = 1;
  for (let i = 0; i < octaves; i++) {
    let n = 1 - Math.abs(noise(x * freq + i * 31.7, y * freq + i * 7.9) * 2 - 1);
    n *= n;
    sum += n * amp * (0.35 + 0.65 * prev);
    prev = n;
    norm += amp;
    amp *= 0.5;
    freq *= 2.1;
  }
  return sum / norm;
}

// Raw height for a point on the tile, x and z in [-1, 1]. Mountains rise toward
// the back corner, a river runs through farmland toward the front.
export function rawHeight(x, z) {
  const base = fbm(x * 1.3 + 4.2, z * 1.3 + 1.7);
  const hills = ridged(x * 1.6 + 8.1, z * 1.6 + 3.3, 4);
  const mask = smoothstep(0.7, -1.5, x + z);
  let h = 0.27 + (base - 0.45) * 0.34 + hills * mask * 1.0;

  const riverZ = 0.22 * Math.sin(x * 2.6 + 0.9) + 0.14 * x + 0.34;
  const valley = smoothstep(0.012, 0.2, Math.abs(z - riverZ));
  h = h * (0.42 + 0.58 * valley) - (1 - valley) * 0.05;
  return h;
}

export function surfaceY(x, z) {
  return Math.max(rawHeight(x, z), WATER) * HEIGHT;
}

export function buildTerrain(THREE, seg) {
  const n = seg + 1;
  const positions = new Float32Array(n * n * 3);
  const raw = new Float32Array(n * n);

  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = -1 + (2 * i) / seg;
      const z = -1 + (2 * j) / seg;
      const h = rawHeight(x, z);
      const k = j * n + i;
      raw[k] = h;
      positions[k * 3] = x;
      positions[k * 3 + 1] = Math.max(h, WATER) * HEIGHT;
      positions[k * 3 + 2] = z;
    }
  }

  const index = new Uint32Array(seg * seg * 6);
  let p = 0;
  for (let j = 0; j < seg; j++) {
    for (let i = 0; i < seg; i++) {
      const a = j * n + i;
      const b = a + 1;
      const c = a + n;
      const d = c + 1;
      index[p++] = a;
      index[p++] = c;
      index[p++] = b;
      index[p++] = b;
      index[p++] = c;
      index[p++] = d;
    }
  }

  const top = new THREE.BufferGeometry();
  top.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  top.setAttribute("aRaw", new THREE.BufferAttribute(raw, 1));
  top.setIndex(new THREE.BufferAttribute(index, 1));
  top.computeVertexNormals();

  // The four cut faces of the block.
  const edges = [
    { normal: [0, 0, 1], at: (t) => [t, 1] },
    { normal: [1, 0, 0], at: (t) => [1, t] },
    { normal: [0, 0, -1], at: (t) => [t, -1] },
    { normal: [-1, 0, 0], at: (t) => [-1, t] },
  ];
  const sidePos = [];
  const sideNormal = [];
  const sideTop = [];
  const sideIndex = [];
  for (const edge of edges) {
    const start = sidePos.length / 3;
    for (let i = 0; i <= seg; i++) {
      const [x, z] = edge.at(-1 + (2 * i) / seg);
      const y = surfaceY(x, z);
      sidePos.push(x, y, z, x, BASE, z);
      sideNormal.push(...edge.normal, ...edge.normal);
      sideTop.push(y, y);
    }
    for (let i = 0; i < seg; i++) {
      const a = start + i * 2;
      sideIndex.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  const sides = new THREE.BufferGeometry();
  sides.setAttribute("position", new THREE.Float32BufferAttribute(sidePos, 3));
  sides.setAttribute("normal", new THREE.Float32BufferAttribute(sideNormal, 3));
  sides.setAttribute("aTop", new THREE.Float32BufferAttribute(sideTop, 1));
  sides.setIndex(sideIndex);

  return { top, sides, raw, seg };
}

// Per-patch features for the token view: mean height, water share, roughness.
export function patchFeatures(raw, seg) {
  const n = seg + 1;
  const cells = [];
  for (let cz = 0; cz < PATCHES; cz++) {
    for (let cx = 0; cx < PATCHES; cx++) {
      const i0 = Math.floor((cx * seg) / PATCHES);
      const i1 = Math.floor(((cx + 1) * seg) / PATCHES);
      const j0 = Math.floor((cz * seg) / PATCHES);
      const j1 = Math.floor(((cz + 1) * seg) / PATCHES);
      let sum = 0;
      let sumSq = 0;
      let water = 0;
      let count = 0;
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const h = raw[j * n + i];
          const v = Math.max(h, WATER);
          sum += v;
          sumSq += v * v;
          if (h < WATER) water++;
          count++;
        }
      }
      const mean = sum / count;
      cells.push({ mean, water: water / count, rough: Math.sqrt(Math.max(0, sumSq / count - mean * mean)) });
    }
  }
  // Level by rank, so the token tones spread evenly instead of bunching in the lowlands.
  const order = cells.map((c, i) => i).sort((a, b) => cells[a].mean - cells[b].mean);
  order.forEach((cellIndex, rank) => {
    cells[cellIndex].level = rank / (cells.length - 1);
  });
  const roughHi = Math.max(...cells.map((c) => c.rough)) || 1;
  for (const c of cells) c.roughN = c.rough / roughHi;
  return cells;
}

// A few query patches worth showing: the highest ground, open water, flat farmland, forest.
export function pickQueries(cells) {
  const byIndex = (fn) => cells.reduce((best, c, i) => (fn(c) > fn(cells[best]) ? i : best), 0);
  const picks = [
    byIndex((c) => c.level),
    byIndex((c) => c.water),
    byIndex((c) => (c.water > 0 ? -9 : -Math.abs(c.level - 0.18) - c.roughN)),
    byIndex((c) => (c.water > 0 ? -9 : -Math.abs(c.level - 0.45))),
  ];
  return [...new Set(picks)];
}

// Encodes the patch grid as RGBA bytes: level, water share, match flag.
export function encodePatches(cells, query, matches = 12) {
  const data = new Uint8Array(PATCHES * PATCHES * 4);
  const q = cells[query];
  const ranked = cells
    .map((c, i) => ({
      i,
      d: (c.level - q.level) ** 2 + (c.water - q.water) ** 2 + 0.5 * (c.roughN - q.roughN) ** 2,
    }))
    .filter((r) => r.i !== query)
    .sort((a, b) => a.d - b.d)
    .slice(0, matches);
  const matched = new Set(ranked.map((r) => r.i));
  cells.forEach((c, i) => {
    data[i * 4] = Math.round(c.level * 255);
    data[i * 4 + 1] = Math.round(c.water * 255);
    data[i * 4 + 2] = i === query ? 255 : matched.has(i) ? 140 : 0;
    data[i * 4 + 3] = 255;
  });
  return data;
}

const GLSL_COMMON = /* glsl */ `
  #define WATER ${WATER.toFixed(3)}
  const vec3 ORANGE = vec3(0.898, 0.282, 0.110);
  const vec3 INK = vec3(0.078, 0.094, 0.110);

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm2(vec2 p) {
    float s = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      s += a * vnoise(p);
      p *= 2.03;
      a *= 0.5;
    }
    return s / 0.9375;
  }

  float scanLine(float x, float sweep) {
    float d = abs(x - sweep);
    float aa = fwidth(x) * 1.25;
    return 1.0 - smoothstep(0.0035, 0.0035 + aa, d);
  }
`;

export const terrainShader = {
  vertex: /* glsl */ `
    attribute float aRaw;
    varying vec3 vPos;
    varying vec3 vN;
    varying float vRaw;
    void main() {
      vPos = position;
      vN = normal;
      vRaw = aRaw;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragment: /* glsl */ `
    ${GLSL_COMMON}
    uniform float uSweep;
    uniform float uModeA;
    uniform float uModeB;
    uniform vec3 uSun;
    uniform sampler2D uPatch;
    varying vec3 vPos;
    varying vec3 vN;
    varying float vRaw;

    // Rectangular field parcels: x = field id, y = distance to the nearest boundary.
    vec2 fields(vec2 p) {
      float a = 0.38;
      vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
      float rows = 12.0;
      float row = floor(q.y * rows);
      float rowJitter = hash12(vec2(row, 3.1));
      float colScale = 5.0 + rowJitter * 5.0;
      float cx = q.x * colScale + rowJitter * 5.0;
      float col = floor(cx);
      vec2 f = vec2(fract(cx), fract(q.y * rows));
      float edge = min(min(f.x, 1.0 - f.x) / colScale, min(f.y, 1.0 - f.y) / rows);
      return vec2(hash12(vec2(col, row)), edge);
    }

    vec3 landCover(vec2 p, float h, vec3 N, vec2 fld, vec3 crop, vec3 forestA, vec3 forestB, vec3 rockA, vec3 rockB, vec3 snow) {
      crop *= 0.92 + 0.16 * vnoise(p * 80.0);
      crop = mix(crop * 0.8, crop, smoothstep(0.0, 0.007, fld.y));
      float n = fbm2(p * 7.0);
      float e = h + (n - 0.5) * 0.08;
      float slope = 1.0 - N.y;
      vec3 c = crop;
      c = mix(c, mix(forestA, forestB, n), smoothstep(0.30, 0.37, e));
      vec3 rock = mix(rockA, rockB, fbm2(p * 14.0));
      c = mix(c, rock, clamp(smoothstep(0.52, 0.64, e) + smoothstep(0.35, 0.6, slope) * step(0.36, e), 0.0, 1.0));
      c = mix(c, snow, smoothstep(0.80, 0.87, e) * (1.0 - smoothstep(0.3, 0.5, slope)));
      return c;
    }

    vec3 optical(vec2 p, float h, vec3 N, float lam, float water, vec2 fld) {
      float id = fld.x;
      vec3 crop = id < 0.2 ? vec3(0.435, 0.541, 0.290)
        : id < 0.4 ? vec3(0.553, 0.604, 0.329)
        : id < 0.6 ? vec3(0.702, 0.659, 0.455)
        : id < 0.8 ? vec3(0.482, 0.561, 0.361)
        : vec3(0.639, 0.565, 0.384);
      vec3 c = landCover(p, h, N, fld, crop,
        vec3(0.243, 0.353, 0.212), vec3(0.333, 0.420, 0.255),
        vec3(0.50, 0.47, 0.42), vec3(0.66, 0.63, 0.57), vec3(0.93, 0.925, 0.90));
      c *= 0.5 + 0.64 * lam;
      float shore = smoothstep(WATER, WATER + 0.02, h) * (1.0 - smoothstep(WATER + 0.02, WATER + 0.05, h));
      c = mix(c, vec3(0.71, 0.67, 0.55) * (0.6 + 0.5 * lam), shore * 0.55);
      vec3 w = mix(vec3(0.106, 0.208, 0.243), vec3(0.165, 0.302, 0.333), vnoise(p * 26.0) * 0.6 + 0.2);
      return mix(c, w, water);
    }

    vec3 sar(vec2 p, float h, vec3 N, float water, vec2 fld) {
      vec3 look = normalize(vec3(0.85, 0.55, 0.15));
      float bs = pow(clamp(dot(N, look), 0.0, 1.0), 2.2);
      float rough = mix(0.5, 1.15, fld.x);
      float forest = smoothstep(0.30, 0.38, h + (fbm2(p * 7.0) - 0.5) * 0.08);
      float v = bs * mix(rough, 0.95, forest) * 0.88 + forest * 0.18;
      v *= mix(0.7, 1.0, smoothstep(0.0, 0.008, fld.y));
      vec2 sp = floor(p * 120.0);
      float speckle = -log(max(hash12(sp), 0.002));
      v *= mix(0.72, 1.28, clamp(speckle * 0.5, 0.0, 1.0));
      v = mix(v, 0.035 + 0.025 * hash12(sp * 1.7), water);
      v = pow(clamp(v, 0.0, 1.0), 0.8);
      return vec3(v * 0.95, v * 0.975, v) * 0.94 + 0.025;
    }

    vec3 msi(vec2 p, float h, vec3 N, float lam, float water, vec2 fld) {
      float id = fld.x;
      vec3 crop = id < 0.2 ? vec3(0.78, 0.16, 0.19)
        : id < 0.4 ? vec3(0.86, 0.38, 0.40)
        : id < 0.6 ? vec3(0.55, 0.66, 0.66)
        : id < 0.8 ? vec3(0.70, 0.20, 0.22)
        : vec3(0.64, 0.58, 0.56);
      vec3 c = landCover(p, h, N, fld, crop,
        vec3(0.45, 0.07, 0.10), vec3(0.60, 0.13, 0.15),
        vec3(0.55, 0.63, 0.66), vec3(0.70, 0.76, 0.78), vec3(0.88, 0.96, 0.98));
      c *= 0.6 + 0.5 * lam;
      vec3 w = vec3(0.04, 0.07, 0.13) + vec3(0.02, 0.03, 0.06) * vnoise(p * 26.0);
      return mix(c, w, water);
    }

    vec3 tokens(vec2 p, float lam) {
      vec2 uv = (p + 1.0) * 0.5;
      vec2 g = uv * 16.0;
      vec2 cell = clamp(floor(g), 0.0, 15.0);
      vec2 f = fract(g);
      vec4 t = texture2D(uPatch, (cell + 0.5) / 16.0);
      float level = floor(clamp(t.r, 0.0, 0.999) * 6.0) / 5.0;
      vec3 c = mix(vec3(0.87, 0.875, 0.85), vec3(0.22, 0.255, 0.28), level);
      c = mix(c, vec3(0.29, 0.38, 0.43), step(0.5, t.g));
      float edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
      float isMatch = step(0.4, t.b) * (1.0 - step(0.9, t.b));
      float isQuery = step(0.9, t.b);
      c = mix(c, ORANGE, isMatch);
      c = mix(c, mix(INK, ORANGE, 1.0 - step(0.16, edge)), isQuery);
      c *= 0.8 + 0.24 * lam;
      float aa = fwidth(g.x) * 1.2;
      float grid = 1.0 - smoothstep(0.0, aa, edge);
      return mix(c, c * 0.55, grid * 0.85);
    }

    vec3 sensor(float m, vec2 p, float h, vec3 N, float lam, float water, vec2 fld) {
      if (m < 0.5) return optical(p, h, N, lam, water, fld);
      if (m < 1.5) return sar(p, h, N, water, fld);
      if (m < 2.5) return msi(p, h, N, lam, water, fld);
      return tokens(p, lam);
    }

    void main() {
      vec3 N = normalize(vN);
      float lam = clamp(dot(N, uSun), 0.0, 1.0);
      float water = 1.0 - smoothstep(WATER - 0.003, WATER + 0.003, vRaw);
      vec2 p = vPos.xz;
      vec2 fld = fields(p);
      float behind = 1.0 - step(uSweep, vPos.x);
      vec3 col = mix(sensor(uModeA, p, vRaw, N, lam, water, fld), sensor(uModeB, p, vRaw, N, lam, water, fld), behind);
      col = mix(col, ORANGE, scanLine(vPos.x, uSweep));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export const sideShader = {
  vertex: /* glsl */ `
    attribute float aTop;
    varying vec3 vPos;
    varying vec3 vN;
    varying float vDepth;
    void main() {
      vPos = position;
      vN = normal;
      vDepth = aTop - position.y;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragment: /* glsl */ `
    ${GLSL_COMMON}
    uniform float uSweep;
    uniform vec3 uSun;
    varying vec3 vPos;
    varying vec3 vN;
    varying float vDepth;
    void main() {
      float along = vPos.x + vPos.z;
      float y = vPos.y + (vnoise(vec2(along * 5.0, vPos.y * 3.0)) - 0.5) * 0.03;
      vec3 c = vec3(0.56, 0.50, 0.43);
      c = mix(c, vec3(0.47, 0.42, 0.36), step(y, 0.02));
      c = mix(c, vec3(0.62, 0.56, 0.48), step(y, -0.05));
      c = mix(c, vec3(0.43, 0.39, 0.35), step(y, -0.10));
      c = mix(c, vec3(0.34, 0.32, 0.30), step(y, -0.155));
      c = mix(vec3(0.30, 0.25, 0.20), c, smoothstep(0.0, 0.022, vDepth));
      c *= 0.9 + 0.14 * vnoise(vec2(along * 120.0, vPos.y * 260.0));
      float lam = clamp(dot(normalize(vN), uSun), 0.0, 1.0);
      c *= 0.6 + 0.42 * lam;
      float front = step(0.5, abs(vN.z));
      c = mix(c, ORANGE, scanLine(vPos.x, uSweep) * front);
      gl_FragColor = vec4(c, 1.0);
    }
  `,
};
