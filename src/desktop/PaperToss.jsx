import { useEffect, useRef, useState } from "react";

// A paper ball on the desktop and a bin to throw it in. Open windows are solid, so
// the ball bounces off them, lands on them, and gets batted about when they are dragged.
const R = 17;
const BIN = { w: 80, h: 88, wall: 7 };
const GRAVITY = 2300;
const BOUNCE = 0.52;
const STEP = 1 / 300;
const LEASH = 130;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function PaperToss({ windows, minX = 0 }) {
  const layer = useRef(null);
  const ballRef = useRef(null);
  const binRef = useRef(null);
  const frontRef = useRef(null);
  const hintRef = useRef(null);
  const api = useRef(null);
  const [score, setScore] = useState(0);
  const [note, setNote] = useState(null);
  const [thrown, setThrown] = useState(false);
  const [room, setRoom] = useState(true);

  useEffect(() => {
    const el = layer.current;
    const size = { w: el.clientWidth, h: el.clientHeight };
    const ball = { x: 0, y: 0, vx: 0, vy: 0, a: 0, spin: 0 };
    const bin = { x: 0 };
    let hold = null;
    let live = false; // thrown and not yet settled
    let banked = false;
    let streak = 0;
    let scoredAt = 0;
    let still = 0;
    let batting = false;
    let placed = false; // false until the ball has found free floor
    let solids = [];
    let raf = 0;
    let last = 0;
    let noteTimer = 0;

    const readSolids = (dt) => {
      const o = el.getBoundingClientRect();
      const before = new Map(solids.map((s) => [s.el, s]));
      solids = [...document.querySelectorAll("[data-window]:not([hidden])")].map((w) => {
        const r = w.getBoundingClientRect();
        const s = { el: w, x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height, vx: 0, vy: 0, window: true };
        const was = before.get(w);
        if (was && dt) {
          s.vx = clamp((s.x - was.x) / dt, -2200, 2200);
          s.vy = clamp((s.y - was.y) / dt, -2200, 2200);
        }
        return s;
      });
    };

    const clear = (x, w, tall) => !solids.some((s) => s.x < x + w && s.x + s.w > x && s.y + s.h > size.h - tall);
    const spots = (w, tall, ok = () => true) => {
      const list = [];
      for (let x = minX + 16; x <= size.w - w - 16; x += 14) if (clear(x, w, tall) && ok(x)) list.push(x);
      return list;
    };
    const gap = () => Math.min(300, size.w * 0.42);

    const paint = () => {
      ballRef.current.style.transform = `translate3d(${ball.x - R}px, ${ball.y - R}px, 0) rotate(${ball.a}rad)`;
      if (hintRef.current) hintRef.current.style.transform = `translate3d(${Math.max(82, ball.x)}px, ${ball.y - 46}px, 0) translateX(-50%)`;
      for (const b of [binRef.current, frontRef.current]) b.style.transform = `translate3d(${bin.x}px, ${size.h - BIN.h}px, 0)`;
    };

    // Puts both back on free floor. With every bit covered, the game steps aside.
    const layOut = (moveBin, moveBall) => {
      if (moveBin) {
        const far = spots(BIN.w, BIN.h + 40);
        if (!far.length) return setRoom(false);
        bin.x = moveBin === "first" ? far.at(-1) : far[Math.floor(Math.random() * far.length)];
      }
      if (moveBall) {
        const free = spots(R * 2, R * 2 + 4, (x) => Math.abs(x + R - bin.x - BIN.w / 2) > gap());
        if (!free.length) return setRoom(false);
        const want = moveBall === "first" ? bin.x - Math.min(560, size.w * 0.6) : free[Math.floor(Math.random() * free.length)];
        const x = free.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a));
        Object.assign(ball, { x: x + R, y: size.h - R, vx: 0, vy: 0, spin: 0 });
        placed = true;
      }
      setRoom(true);
      paint();
      return undefined;
    };

    const hit = (s) => {
      let nx = ball.x - clamp(ball.x, s.x, s.x + s.w);
      let ny = ball.y - clamp(ball.y, s.y, s.y + s.h);
      let d = Math.hypot(nx, ny);
      if (d >= R) return;
      if (d > 0.001) {
        nx /= d;
        ny /= d;
      } else {
        // Centre is inside: leave by the nearest side that has room.
        const ways = [
          [ball.x - s.x, -1, 0],
          [s.x + s.w - ball.x, 1, 0],
          [ball.y - s.y, 0, -1],
        ];
        if (size.h - s.y - s.h > R * 2) ways.push([s.y + s.h - ball.y, 0, 1]);
        const way = ways.sort((a, b) => a[0] - b[0])[0];
        d = -way[0];
        [, nx, ny] = way;
      }
      ball.x += nx * (R - d);
      ball.y += ny * (R - d);
      const rx = ball.vx - (s.vx ?? 0);
      const ry = ball.vy - (s.vy ?? 0);
      const into = rx * nx + ry * ny;
      if (into >= 0) return;
      const kick = into < -60 ? 1 + BOUNCE : 1;
      ball.vx -= kick * into * nx;
      ball.vy -= kick * into * ny;
      const along = (rx * -ny + ry * nx) * 0.02;
      ball.vx += along * ny;
      ball.vy -= along * nx;
      ball.spin = (rx * -ny + ry * nx) / R;
      if (s.window && live && into < -60) banked = true;
    };

    const step = () => {
      ball.vy += GRAVITY * STEP;
      ball.x += ball.vx * STEP;
      ball.y += ball.vy * STEP;
      ball.a += ball.spin * STEP;
      const top = size.h - BIN.h + 6;
      const rims = [
        { x: bin.x + 2, y: top, w: BIN.wall, h: BIN.h },
        { x: bin.x + BIN.w - BIN.wall - 2, y: top, w: BIN.wall, h: BIN.h },
      ];
      solids.forEach(hit);
      rims.forEach(hit);
      if (ball.y > size.h - R) {
        ball.y = size.h - R;
        ball.vy = ball.vy > 90 ? -ball.vy * BOUNCE : 0;
        ball.vx *= 1 - 2.6 * STEP;
        ball.spin = ball.vx / R;
      }
      if (ball.x < R || ball.x > size.w - R) {
        ball.x = clamp(ball.x, R, size.w - R);
        ball.vx *= -BOUNCE;
      }
      const inside = ball.x > bin.x + BIN.wall && ball.x < bin.x + BIN.w - BIN.wall && ball.y > top + R;
      if (inside && live && !scoredAt) {
        scoredAt = last;
        live = false;
        streak += 1;
        const won = banked ? 2 : 1;
        setScore((n) => n + won);
        setNote({ x: bin.x + BIN.w / 2, text: `${banked ? "Off a window, +2" : "+1"}${streak > 1 ? ` · ${streak} in a row` : ""}` });
        clearTimeout(noteTimer);
        noteTimer = setTimeout(() => setNote(null), 1800);
      }
    };

    const frame = (now) => {
      raf = 0;
      if (!ballRef.current) return; // taken off the page before the clean-up runs
      const dt = Math.min(0.032, (now - last) / 1000 || 0.016);
      last = now;
      readSolids(dt);
      if (!hold) for (let t = 0; t < dt; t += STEP) step();
      if (scoredAt && now - scoredAt > 750) {
        scoredAt = 0;
        layOut("any", "any");
      }
      still = !hold && Math.hypot(ball.vx, ball.vy) < 14 ? still + dt : 0;
      if (still > 0.3 && live) {
        live = false;
        streak = 0;
        // Too close to simply drop in, so back to a fair distance.
        if (ball.y > size.h - R - 2 && Math.abs(ball.x - bin.x - BIN.w / 2) < gap() * 0.75) layOut(null, "any");
      }
      paint();
      if (still < 0.4 || scoredAt || batting || hold) wake();
    };
    function wake() {
      if (!raf) raf = requestAnimationFrame(frame);
    }

    const toss = (vx, vy) => {
      const speed = Math.hypot(vx, vy);
      const k = Math.min(1, 2600 / (speed || 1));
      Object.assign(ball, { vx: vx * k, vy: vy * k, spin: vx / 90 });
      live = speed > 160;
      banked = false;
      still = 0;
      if (live) setThrown(true);
      wake();
    };

    const handle = ballRef.current;
    const onDown = (e) => {
      if (e.button !== 0 || scoredAt) return;
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      hold = { px: e.clientX, py: e.clientY, x: ball.x, y: ball.y, trail: [[e.timeStamp, e.clientX, e.clientY]] };
      wake();
    };
    const onMove = (e) => {
      if (!hold) return;
      const dx = e.clientX - hold.px;
      const dy = e.clientY - hold.py;
      const k = Math.min(1, LEASH / (Math.hypot(dx, dy) || 1));
      ball.x = clamp(hold.x + dx * k, R, size.w - R);
      ball.y = clamp(hold.y + dy * k, R, size.h - R);
      hold.trail.push([e.timeStamp, e.clientX, e.clientY]);
      hold.trail = hold.trail.filter(([t]) => e.timeStamp - t < 90);
    };
    const onUp = (e) => {
      if (!hold) return;
      const [t, x, y] = hold.trail[0];
      const dt = Math.max(0.016, (e.timeStamp - t) / 1000);
      hold = null;
      if (e.type === "pointercancel") toss(0, 0);
      else toss((e.clientX - x) / dt, (e.clientY - y) / dt);
    };
    // From the keyboard: a lob at the bin that doesn't always go in.
    const onKey = (e) => {
      if ((e.key !== "Enter" && e.key !== " ") || live || scoredAt) return;
      e.preventDefault();
      const dx = bin.x + BIN.w / 2 - ball.x;
      const rise = clamp(Math.abs(dx) * 0.45, 200, size.h * 0.8);
      const drop = Math.max(20, rise - (BIN.h - (size.h - ball.y)));
      const time = Math.sqrt((2 * rise) / GRAVITY) + Math.sqrt((2 * drop) / GRAVITY);
      toss((dx / time) * (0.95 + Math.random() * 0.1), -Math.sqrt(2 * GRAVITY * rise));
    };
    const startBat = (e) => {
      if (!e.target.closest?.("[data-window]")) return;
      batting = true;
      wake();
    };
    const endBat = () => {
      batting = false;
    };
    handle.addEventListener("pointerdown", onDown);
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onUp);
    handle.addEventListener("pointercancel", onUp);
    handle.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", startBat);
    window.addEventListener("pointerup", endBat);
    window.addEventListener("pointercancel", endBat);

    const ro = new ResizeObserver(() => {
      size.w = el.clientWidth;
      size.h = el.clientHeight;
      if (!size.w) return;
      placed = false;
      readSolids(0);
      layOut("first", "first");
    });
    ro.observe(el);

    api.current = () => {
      if (!size.w || hold || scoredAt) return;
      readSolids(0);
      const buried = solids.some((s) => ball.x > s.x && ball.x < s.x + s.w && ball.y > s.y && ball.y < s.y + s.h);
      if (buried) placed = false;
      layOut(clear(bin.x, BIN.w, BIN.h) ? null : "any", placed ? null : "any");
      if (placed) wake();
    };

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(noteTimer);
      ro.disconnect();
      handle.removeEventListener("pointerdown", onDown);
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onUp);
      handle.removeEventListener("pointercancel", onUp);
      handle.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", startBat);
      window.removeEventListener("pointerup", endBat);
      window.removeEventListener("pointercancel", endBat);
    };
  }, [minX]);

  // A window that opened, moved or closed may have covered the bin or the ball.
  useEffect(() => {
    const id = requestAnimationFrame(() => api.current?.());
    return () => cancelAnimationFrame(id);
  }, [windows]);

  const piece = "absolute left-0 top-0 will-change-transform";
  return (
    <div ref={layer} role="group" aria-label="Paper toss, a small game" className={`pointer-events-none absolute inset-0 ${room ? "" : "invisible"}`}>
      <svg ref={binRef} width={BIN.w} height={BIN.h} viewBox="0 0 80 88" className={piece} aria-hidden="true">
        <ellipse cx="40" cy="84" rx="38" ry="4" fill="#0b0f14" fillOpacity="0.3" />
        <ellipse cx="40" cy="10" rx="36" ry="7" fill="#1d2328" />
      </svg>
      <button
        ref={ballRef}
        type="button"
        aria-label="Paper ball. Press Enter to throw it at the bin"
        className={`${piece} pointer-events-auto touch-none cursor-grab rounded-full active:cursor-grabbing`}
        style={{ width: R * 2, height: R * 2 }}
      >
        <svg viewBox="0 0 34 34" className="size-full" aria-hidden="true">
          <path d="M12 2l9-1 8 6 4 9-3 10-9 7-10-1-8-6-2-10 4-9Z" fill="#f7f5ee" />
          <path d="M12 2l5 9 12-4-8-6ZM33 16l-10 3-2 14 9-7ZM3 26l9-5 9 12-10-1Z" fill="#dcdacf" />
          <path d="M17 11l6 8-11 2-7-14 7-5Z" fill="#ebe9e0" />
          <path d="M17 11l12-4M17 11l6 8M23 19l10-3M23 19l-2 14M12 21l11-2M12 21l-9 5M12 21L5 7" stroke="#a9a79c" strokeWidth="0.800" fill="none" />
        </svg>
      </button>
      <div ref={frontRef} className={piece} style={{ width: BIN.w, height: BIN.h }}>
        <svg viewBox="0 0 80 88" className="size-full" aria-hidden="true">
          <path d="M4 10a36 7 0 0 0 72 0l-7 70a29 5 0 0 1-58 0Z" fill="#38637d" />
          <path d="M4 10a36 7 0 0 0 36 7v68a29 5 0 0 1-29-5Z" fill="#fff" fillOpacity="0.12" />
          <path d="M4 10a36 7 0 0 0 72 0" fill="none" stroke="#7fa6bb" strokeWidth="2.500" />
        </svg>
        <span className="figure absolute inset-x-0 top-9 text-center text-xl font-medium leading-6 text-white">{score}</span>
      </div>
      {note && (
        <p className="rise absolute bottom-[104px] left-0 m-0 whitespace-nowrap rounded-md bg-ink px-2.5 py-1 text-[13px] font-medium text-paper" style={{ marginLeft: clamp(note.x - 60, 8, 1e4) }}>
          {note.text}
        </p>
      )}
      <span aria-live="polite" className="sr-only">
        {score ? `Score ${score}` : ""}
      </span>
      {!thrown && (
        <p ref={hintRef} aria-hidden="true" className="on-sky absolute left-0 top-0 m-0 whitespace-nowrap text-[13px] font-medium text-ink">
          Flick me into the bin
        </p>
      )}
    </div>
  );
}
