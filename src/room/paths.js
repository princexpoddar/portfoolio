// Finding a way across the room, around the furniture.
const CELL = 0.16;
const BODY = 0.2;

export function createFloor(halfX, halfZ, solids) {
  const x1 = halfX - BODY;
  const z1 = halfZ - BODY;
  const free = (x, z, r = BODY) =>
    Math.abs(x) <= x1 && Math.abs(z) <= z1 && !solids.some(([a, b, c, d]) => x > a - r && x < b + r && z > c - r && z < d + r);

  const cols = Math.floor((x1 * 2) / CELL) + 1;
  const rows = Math.floor((z1 * 2) / CELL) + 1;
  const at = (i) => [-x1 + (i % cols) * CELL, -z1 + Math.floor(i / cols) * CELL];
  const open = Array.from({ length: cols * rows }, (_, i) => free(...at(i)));

  const nearest = (x, z) => {
    let best = -1;
    let far = Infinity;
    for (let i = 0; i < open.length; i++) {
      if (!open[i]) continue;
      const [a, b] = at(i);
      const d = (a - x) ** 2 + (b - z) ** 2;
      if (d < far) [best, far] = [i, d];
    }
    return best;
  };
  const clear = (a, b) => {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.06);
    for (let i = 1; i < n; i++) if (!free(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false;
    return true;
  };

  // Breadth first over the grid, then the corners that aren't needed are dropped.
  const route = (from, to) => {
    if (free(...from) && free(...to) && clear(from, to)) return [to];
    const start = nearest(...from);
    const end = nearest(...to);
    const back = new Int32Array(open.length).fill(-1);
    back[start] = start;
    const queue = [start];
    for (let q = 0; q < queue.length && back[end] < 0; q++) {
      const i = queue[q];
      const c = i % cols;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const j = i + dx + dz * cols;
        if (c + dx < 0 || c + dx >= cols || j < 0 || j >= open.length || !open[j] || back[j] >= 0) continue;
        if (dx && dz && !(open[i + dx] && open[i + dz * cols])) continue;
        back[j] = i;
        queue.push(j);
      }
    }
    if (back[end] < 0) return [];
    const points = [free(...to) ? to : at(end)];
    for (let i = end; i !== start; i = back[i]) points.unshift(at(i));
    const out = [];
    let here = from;
    for (let i = 0; i < points.length; ) {
      let j = points.length - 1;
      while (j > i && !clear(here, points[j])) j--;
      here = points[j];
      out.push(here);
      i = j + 1;
    }
    return out;
  };

  // One step by hand: slides along whatever it runs into.
  const slide = (x, z, dx, dz) => {
    if (!free(x, z)) return [x + dx, z + dz].map((v, i) => Math.min([x1, z1][i], Math.max(-[x1, z1][i], v)));
    const nx = free(x + dx, z) ? x + dx : x;
    return [nx, free(nx, z + dz) ? z + dz : z];
  };

  return { route, slide, free };
}
