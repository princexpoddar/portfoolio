import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AppIcon } from "./Icons";
import { DOCK, MIN_H, MIN_W, TITLE_BAR, placed } from "./windows";

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const SNAP = 14;
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const HANDLES = [
  ["n", "inset-x-3 -top-1 h-2 cursor-ns-resize"],
  ["s", "inset-x-3 -bottom-1 h-2 cursor-ns-resize"],
  ["w", "inset-y-3 -left-1 w-2 cursor-ew-resize"],
  ["e", "inset-y-3 -right-1 w-2 cursor-ew-resize"],
  ["nw", "-left-1 -top-1 size-4 cursor-nwse-resize"],
  ["se", "-bottom-1 -right-1 size-5 cursor-nwse-resize"],
  ["ne", "-right-1 -top-1 size-4 cursor-nesw-resize"],
  ["sw", "-bottom-1 -left-1 size-4 cursor-nesw-resize"],
];

const ARRANGE = [
  ["left", "Left half"],
  ["right", "Right half"],
  ["max", "Fill the desktop"],
  ["normal", "Original size"],
];

function resized(edge, r, dx, dy, vp) {
  let { x, y, w, h } = r;
  if (edge.includes("e")) w = Math.min(Math.max(MIN_W, r.w + dx), vp.w - r.x);
  if (edge.includes("s")) h = Math.min(Math.max(MIN_H, r.h + dy), vp.h - r.y);
  if (edge.includes("w")) {
    w = Math.max(MIN_W, Math.min(r.w - dx, r.x + r.w));
    x = r.x + r.w - w;
  }
  if (edge.includes("n")) {
    h = Math.max(MIN_H, Math.min(r.h - dy, r.y + r.h));
    y = r.y + r.h - h;
  }
  return { x, y, w, h };
}

const Glyph = ({ d }) => (
  <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

const control =
  "inline-flex size-9 items-center justify-center rounded-lg text-ink-2 transition-colors duration-150 hover:bg-raised hover:text-ink";

export function Window({ app, win, vp, z, active, trail, onBack, onFocus, onClose, onMinimize, onMode, onRect, onSnapHint, children }) {
  const outer = useRef(null);
  const inner = useRef(null);
  const scroller = useRef(null);
  const [menu, setMenu] = useState(false);
  const rect = placed(win, vp);
  const titleId = `title-${app.id}`;

  useLayoutEffect(() => {
    if (calm()) return;
    inner.current.animate(
      [{ opacity: 0, transform: "translateY(10px) scale(0.975)" }, { opacity: 1, transform: "none" }],
      { duration: 240, easing: EASE }
    );
  }, [win.minimized]);

  useEffect(() => {
    if (active && !outer.current.contains(document.activeElement)) scroller.current.focus({ preventScroll: true });
  }, [active]);

  // A new page inside the window starts from its top.
  useEffect(() => {
    scroller.current.scrollTop = 0;
  }, [trail]);

  // The callback can change while the window is still flying to the dock.
  const finishMinimize = useRef(onMinimize);
  const mounted = useRef(true);
  useEffect(() => {
    finishMinimize.current = onMinimize;
  });
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const minimize = async () => {
    const target = document.getElementById(`dock-${app.id}`)?.getBoundingClientRect();
    if (target && !calm()) {
      const dx = target.left + target.width / 2 - (rect.x + rect.w / 2);
      const dy = target.top + target.height / 2 - (rect.y + rect.h / 2);
      inner.current.animate(
        [
          { opacity: 1, transform: "none" },
          { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(0.08)` },
        ],
        { duration: 260, easing: "cubic-bezier(0.5, 0, 0.75, 0)" }
      );
      // A timer, not animation.finished: a background tab never finishes the animation.
      await new Promise((done) => setTimeout(done, 250));
    }
    if (mounted.current) finishMinimize.current();
  };

  // Moves the element directly while the pointer is down; state changes once, on release.
  const track = (e, step, done) => {
    const el = e.currentTarget;
    const from = { x: e.clientX, y: e.clientY };
    const id = e.pointerId;
    let next = null;
    let raf = 0;
    el.setPointerCapture(id);
    const paint = () => {
      raf = 0;
      const s = outer.current.style;
      s.transform = `translate3d(${next.x}px, ${next.y}px, 0)`;
      s.width = `${next.w}px`;
      s.height = `${next.h}px`;
    };
    const move = (ev) => {
      const dx = ev.clientX - from.x;
      const dy = ev.clientY - from.y;
      if (!next && Math.hypot(dx, dy) < 4) return;
      next = step(dx, dy, ev);
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const end = (ev) => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", end);
      el.removeEventListener("pointercancel", end);
      if (!next) return;
      if (ev.type === "pointercancel") {
        next = rect;
        paint();
      }
      done(next, ev);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  };

  const startMove = (e) => {
    if (e.button !== 0 || e.target.closest("button")) return;
    // A window pulled off an edge returns to its own size under the pointer.
    const size = { w: win.rect.w, h: win.rect.h };
    const grip = win.mode === "normal" ? e.clientX - rect.x : Math.min(e.clientX - rect.x, size.w * 0.6);
    const originX = e.clientX - grip;
    let snap = null;
    track(
      e,
      (dx, dy, ev) => {
        snap = ev.clientY <= SNAP ? "max" : ev.clientX <= SNAP ? "left" : ev.clientX >= vp.w - SNAP ? "right" : null;
        onSnapHint(snap);
        return {
          ...size,
          x: Math.min(Math.max(originX + dx, 140 - size.w), vp.w - 140),
          y: Math.min(Math.max(rect.y + dy, 0), vp.h - TITLE_BAR),
        };
      },
      (next, ev) => {
        onSnapHint(null);
        if (ev.type === "pointercancel") return;
        if (snap) onMode(snap);
        else onRect(next);
        // React may see no change in value, so put the final geometry back by hand.
        const final = snap ? placed({ mode: snap }, vp) : next;
        Object.assign(outer.current.style, {
          transform: `translate3d(${final.x}px, ${final.y}px, 0)`,
          width: `${final.w}px`,
          height: `${final.h}px`,
        });
      }
    );
  };

  const startResize = (edge) => (e) => {
    if (e.button !== 0) return;
    track(
      e,
      (dx, dy) => resized(edge, rect, dx, dy, vp),
      (next, ev) => ev.type !== "pointercancel" && onRect(next)
    );
  };

  const toggleMax = () => onMode(win.mode === "max" ? "normal" : "max");

  return (
    <section
      ref={outer}
      data-window
      role="dialog"
      aria-labelledby={titleId}
      hidden={win.minimized}
      onPointerDownCapture={onFocus}
      onFocusCapture={onFocus}
      className="absolute left-0 top-0"
      style={{ transform: `translate3d(${rect.x}px, ${rect.y}px, 0)`, width: rect.w, height: rect.h, zIndex: 10 + z }}
    >
      <div
        ref={inner}
        className={`flex h-full flex-col bg-sheet transition-shadow duration-200 ${win.mode === "normal" ? "rounded-xl" : ""} ${
          active
            ? "shadow-[0_0_0_1px_var(--edge),var(--cast)_26px_56px_-14px_rgb(6_10_16/0.45)]"
            : "shadow-[0_0_0_1px_var(--edge),var(--cast)_10px_26px_-12px_rgb(6_10_16/0.32)]"
        }`}
      >
        <header
          onPointerDown={startMove}
          onDoubleClick={(e) => !e.target.closest("button") && toggleMax()}
          className={`relative z-10 flex h-[52px] shrink-0 cursor-grab touch-none select-none items-center gap-0.5 border-b border-line-strong bg-paper pl-3 pr-2 active:cursor-grabbing ${win.mode === "normal" ? "rounded-t-xl" : ""}`}
        >
          {onBack && (
            <button type="button" className={control} aria-label={`Back to ${app.label}`} title="Back" onClick={onBack}>
              <Glyph d="M10 3L5 8l5 5" />
            </button>
          )}
          <span className={`flex min-w-0 items-center gap-2.5 pl-1 text-sm transition-opacity duration-150 ${active ? "" : "opacity-60"}`}>
            <AppIcon id={app.id} className="size-6 shrink-0" />
            <span id={titleId} className="truncate font-medium text-ink">
              {trail && <span className="font-normal text-ink-3">{app.label} / </span>}
              {trail ?? app.label}
            </span>
          </span>
          <span className="flex-1" />
          <div
            className="relative"
            onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setMenu(false)}
            onKeyDown={(e) => e.key === "Escape" && setMenu(false)}
          >
            <button type="button" className={control} aria-expanded={menu} aria-label="Arrange window" title="Arrange" onClick={() => setMenu((v) => !v)}>
              <Glyph d="M2.500 3h11v10h-11zM8 3v10" />
            </button>
            {menu && (
              <ul className="absolute right-0 top-11 z-10 w-44 rounded-xl bg-sheet p-1 shadow-[0_0_0_1px_var(--edge),0_12px_28px_-8px_rgb(6_10_16/0.35)]">
                {ARRANGE.map(([mode, label]) => (
                  <li key={mode}>
                    <button
                      type="button"
                      className="flex h-9 w-full items-center rounded-md px-3 text-left text-sm text-ink hover:bg-raised"
                      onClick={() => {
                        setMenu(false);
                        onMode(mode);
                      }}
                    >
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <button type="button" className={control} aria-label="Minimise" title="Minimise" onClick={minimize}>
            <Glyph d="M3 12.500h10" />
          </button>
          <button type="button" className={`${control} hover:!bg-[#d23f2a] hover:!text-white`} aria-label="Close" title="Close" onClick={onClose}>
            <Glyph d="M3.500 3.500l9 9M12.500 3.500l-9 9" />
          </button>
        </header>
        <div ref={scroller} tabIndex={0} aria-label={`${app.label} content`} role="group" className="@container min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-b-xl outline-none [scrollbar-color:var(--thumb)_transparent] [scrollbar-width:thin]">
          {children}
        </div>
      </div>
      {win.mode === "normal" &&
        HANDLES.map(([edge, cls]) => (
          <span key={edge} aria-hidden="true" onPointerDown={startResize(edge)} className={`absolute touch-none ${cls}`} />
        ))}
    </section>
  );
}

export function SnapHint({ mode, vp }) {
  if (!mode) return null;
  const r = placed({ mode }, vp);
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute rounded-lg border-2 border-ink/50 bg-ink/10"
      style={{ left: r.x + 8, top: r.y + 8, width: r.w - 16, height: r.h - 16, zIndex: 9, maxHeight: `calc(100dvh - ${DOCK + 16}px)` }}
    />
  );
}
