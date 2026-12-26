import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { buildStudio } from "../lib/studio";

const AZIMUTH = Math.PI / 4;
const ELEVATION = 0.52;
const SWING = 0.6;
const CENTRE = new THREE.Vector3(0, 0.92, 0);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// The studio, lit by `light` from daylight.js. `shift` moves it within its frame, as a
// fraction of the width and height; `fit` is the margin around it. With `onOpen`, the
// objects that stand for a window can be clicked, and `labels` names them on hover.
export function Studio({ className = "", light, shift = null, fit = 3.15, onOpen, labels = {} }) {
  const wrapRef = useRef(null);
  const tipRef = useRef(null);
  const lightRef = useRef(light);
  const openRef = useRef(onOpen);
  const apiRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [over, setOver] = useState(null);

  useEffect(() => {
    openRef.current = onOpen;
  });

  useEffect(() => {
    const wrap = wrapRef.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      setFailed(true);
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    // Nothing in the room moves, so shadows are redrawn only when the light does.
    renderer.shadowMap.autoUpdate = false;
    const canvas = renderer.domElement;
    canvas.style.cssText = "display:block;width:100%;height:100%";
    canvas.setAttribute("aria-hidden", "true");
    wrap.prepend(canvas);

    const scene = new THREE.Scene();
    const studio = buildStudio();
    scene.add(studio.root);
    const camera = new THREE.PerspectiveCamera(20, 1, 1, 80);
    const view = { az: AZIMUTH, to: AZIMUTH, radius: 18 };

    let raf = 0;
    let visible = true;
    let shown = false;
    const frame = () => {
      raf = 0;
      view.az += (view.to - view.az) * 0.14;
      camera.position.setFromSphericalCoords(view.radius, Math.PI / 2 - ELEVATION, view.az).add(CENTRE);
      camera.lookAt(CENTRE);
      renderer.render(scene, camera);
      if (!shown) {
        shown = true;
        setReady(true);
      }
      if (Math.abs(view.to - view.az) > 0.0005) draw();
    };
    function draw() {
      if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
    }

    const resize = () => {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const half = THREE.MathUtils.degToRad(camera.fov / 2);
      view.radius = fit / Math.sin(Math.min(half, Math.atan(Math.tan(half) * camera.aspect)));
      if (shift) camera.setViewOffset(w, h, -shift[0] * w, -shift[1] * h, w, h);
      camera.updateProjectionMatrix();
      draw();
    };
    const showLight = (next) => {
      studio.setLight(next);
      renderer.shadowMap.needsUpdate = true;
      draw();
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      draw();
    });
    io.observe(wrap);
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    document.addEventListener("visibilitychange", draw);

    // Drag turns the room; a click that didn't drag opens what it landed on.
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const under = (e) => {
      const r = wrap.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
      ray.setFromCamera(ndc, camera);
      let o = ray.intersectObject(studio.root, true)[0]?.object;
      while (o && !o.userData.app) o = o.parent;
      return o?.userData.app ?? null;
    };
    let grab = null;
    const onMove = (e) => {
      if (grab) {
        const dx = e.clientX - grab.x;
        if (Math.abs(dx) > 5) grab.moved = true;
        if (!grab.moved) return;
        setOver(null);
        view.to = clamp(grab.az - dx * 0.005, AZIMUTH - SWING, AZIMUTH + SWING);
        draw();
      } else if (openRef.current && e.pointerType === "mouse") {
        setOver(under(e));
        const r = wrap.getBoundingClientRect();
        tipRef.current.style.transform = `translate3d(${e.clientX - r.left}px, ${e.clientY - r.top}px, 0)`;
      }
    };
    const onDown = (e) => {
      if (e.button !== 0) return;
      grab = { x: e.clientX, az: view.to, moved: false };
      wrap.setPointerCapture(e.pointerId);
    };
    const onUp = (e) => {
      const was = grab;
      grab = null;
      if (e.type === "pointerup" && was && !was.moved && openRef.current) {
        const app = under(e);
        if (app) openRef.current(app);
      }
    };
    const onLeave = () => setOver(null);
    wrap.addEventListener("pointermove", onMove);
    wrap.addEventListener("pointerdown", onDown);
    wrap.addEventListener("pointerup", onUp);
    wrap.addEventListener("pointercancel", onUp);
    wrap.addEventListener("pointerleave", onLeave);

    resize();
    showLight(lightRef.current);
    apiRef.current = showLight;

    return () => {
      apiRef.current = null;
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", draw);
      wrap.removeEventListener("pointermove", onMove);
      wrap.removeEventListener("pointerdown", onDown);
      wrap.removeEventListener("pointerup", onUp);
      wrap.removeEventListener("pointercancel", onUp);
      wrap.removeEventListener("pointerleave", onLeave);
      studio.dispose();
      renderer.dispose();
      canvas.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    lightRef.current = light;
    apiRef.current?.(light);
  }, [light]);

  return (
    <div
      ref={wrapRef}
      className={`${className} relative touch-pan-y select-none transition-opacity duration-700 ease-(--ease-out) ${
        over ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"
      } ${ready ? "opacity-100" : "opacity-0"} ${failed ? "rounded-2xl bg-raised" : ""}`}
    >
      <div ref={tipRef} aria-hidden="true" className={`pointer-events-none absolute left-0 top-0 ${over ? "" : "invisible"}`}>
        <span className="absolute bottom-3 left-0 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs text-paper">{labels[over]}</span>
      </div>
    </div>
  );
}

export default Studio;
