import { appById } from "./apps";

export const DOCK = 72;
export const TITLE_BAR = 52;
export const MIN_W = 340;
export const MIN_H = 260;

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));

export const viewport = () => ({ w: window.innerWidth, h: window.innerHeight - DOCK });

// Keeps the title bar reachable whatever the window size.
export function keepReachable(rect, vp) {
  const w = clamp(rect.w, MIN_W, vp.w);
  const h = clamp(rect.h, MIN_H, vp.h);
  return { w, h, x: clamp(rect.x, 140 - w, vp.w - 140), y: clamp(rect.y, 0, vp.h - TITLE_BAR) };
}

export function placed(win, vp) {
  if (win.mode === "max") return { x: 0, y: 0, w: vp.w, h: vp.h };
  const half = Math.round(vp.w / 2);
  if (win.mode === "left") return { x: 0, y: 0, w: half, h: vp.h };
  if (win.mode === "right") return { x: half, y: 0, w: vp.w - half, h: vp.h };
  return win.rect;
}

function firstRect(id, count, vp) {
  const [w0, h0] = appById(id).size;
  const w = Math.min(w0, vp.w - 32);
  const h = Math.min(h0, vp.h - 32);
  const step = (count % 6) * 32;
  const x = Math.min(256 + step, vp.w - w - 16);
  const y = Math.min(24 + step, vp.h - h - 16);
  return { x: Math.max(16, x), y: Math.max(8, y), w, h };
}

const toTop = (order, id) => (order.at(-1) === id ? order : [...order.filter((o) => o !== id), id]);

// A late change to a window that has since closed is ignored.
const patch = (state, id, change) =>
  state.windows[id] ? { ...state, windows: { ...state.windows, [id]: { ...state.windows[id], ...change } } } : state;

export const activeId = (state) => state.order.findLast((id) => !state.windows[id].minimized) ?? null;

export function openWindow(state, id) {
  const existing = state.windows[id];
  const win = existing
    ? { ...existing, minimized: false }
    : { rect: firstRect(id, state.order.length, state.vp), mode: "normal", minimized: false };
  return { ...state, windows: { ...state.windows, [id]: win }, order: toTop(state.order, id) };
}

export function reducer(state, action) {
  const { id } = action;
  switch (action.type) {
    case "open":
      // `project` is the page open inside the Projects window; left out, it stays as it was.
      return { ...openWindow(state, id), project: action.project === undefined ? state.project : action.project };
    case "focus":
      return state.order.at(-1) === id ? state : { ...state, order: toTop(state.order, id) };
    case "close": {
      const windows = { ...state.windows };
      delete windows[id];
      return { ...state, windows, order: state.order.filter((o) => o !== id) };
    }
    case "minimize":
      return patch(state, id, { minimized: true });
    case "mode":
      return patch(state, id, { mode: action.mode });
    case "rect":
      return patch(state, id, { rect: keepReachable(action.rect, state.vp), mode: "normal" });
    case "viewport": {
      const windows = {};
      for (const key of Object.keys(state.windows)) {
        const win = state.windows[key];
        const rect = keepReachable(win.rect, action.vp);
        rect.y = Math.max(0, Math.min(rect.y, action.vp.h - rect.h - 8));
        windows[key] = { ...win, rect };
      }
      return { ...state, vp: action.vp, windows };
    }
    default:
      return state;
  }
}
