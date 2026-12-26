// Procedural ground for the SABER demo: a height field and the patches cut from it.

export const WATER = 0.14; // raw height of the water surface
export const PATCHES = 16; // ViT patch grid, 16 x 16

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
