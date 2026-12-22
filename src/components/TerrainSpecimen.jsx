import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  BASE,
  MODES,
  PATCHES,
  buildTerrain,
  encodePatches,
  patchFeatures,
  pickQueries,
  sideShader,
  surfaceY,
  terrainShader,
} from "../lib/terrain";

const START = -1.12;
const END = 1.12;
const HOLD_AT = 0.08;
const BASE_AZIMUTH = 0.62;
const ELEVATION = 0.6;

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function makeShadowTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.18, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(20,24,28,0.30)");
  g.addColorStop(0.55, "rgba(20,24,28,0.12)");
  g.addColorStop(1, "rgba(20,24,28,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

export function TerrainSpecimen({ className = "" }) {
  const wrapRef = useRef(null);
  const labelRefs = [useRef(null), useRef(null)];
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      setFailed(true);
      return undefined;
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const small = wrap.clientWidth < 560;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.setAttribute("aria-hidden", "true");
    wrap.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 50);
    const target = new THREE.Vector3(0, 0.03, 0);

    const { top, sides, raw, seg } = buildTerrain(THREE, small ? 160 : 256);
    const cells = patchFeatures(raw, seg);
    const queries = pickQueries(cells);
    let queryIndex = 0;

    const patchTex = new THREE.DataTexture(encodePatches(cells, queries[0]), PATCHES, PATCHES, THREE.RGBAFormat);
    patchTex.magFilter = THREE.NearestFilter;
    patchTex.minFilter = THREE.NearestFilter;
    patchTex.needsUpdate = true;

    const sun = new THREE.Vector3(-0.45, 0.78, 0.45).normalize();
    const uniforms = {
      uSweep: { value: reduceMotion.matches ? HOLD_AT : START },
      uModeA: { value: 0 },
      uModeB: { value: 1 },
      uSun: { value: sun },
      uPatch: { value: patchTex },
    };

    const topMat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: terrainShader.vertex,
      fragmentShader: terrainShader.fragment,
    });
    const sideMat = new THREE.ShaderMaterial({
      uniforms: { uSweep: uniforms.uSweep, uSun: uniforms.uSun },
      vertexShader: sideShader.vertex,
      fragmentShader: sideShader.fragment,
      side: THREE.DoubleSide,
    });
    const terrain = new THREE.Mesh(top, topMat);
    const walls = new THREE.Mesh(sides, sideMat);

    const shadowTex = makeShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
    const shadowGeo = new THREE.PlaneGeometry(3.6, 3.6);
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0.12, BASE - 0.002, -0.06);

    const specimen = new THREE.Group();
    specimen.add(shadow, walls, terrain);
    scene.add(specimen);

    // Camera framing
    const view = { az: BASE_AZIMUTH, azTarget: BASE_AZIMUTH, radius: 8 };
    const placeCamera = () => {
      const { az } = view;
      camera.position.set(
        Math.sin(az) * Math.cos(ELEVATION) * view.radius,
        Math.sin(ELEVATION) * view.radius + target.y,
        Math.cos(az) * Math.cos(ELEVATION) * view.radius
      );
      camera.lookAt(target);
    };

    const resize = () => {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const vFov = THREE.MathUtils.degToRad(camera.fov);
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
      view.radius = 1.5 / Math.sin(Math.min(vFov, hFov) / 2);
      camera.updateProjectionMatrix();
      placeCamera();
      requestRender();
    };

    // Sensor labels pinned to the ground on each side of the scan line
    const modes = { a: 0, b: 1 };
    const setLabelText = () => {
      if (labelRefs[0].current) labelRefs[0].current.querySelector("[data-name]").textContent = MODES[modes.b];
      if (labelRefs[1].current) labelRefs[1].current.querySelector("[data-name]").textContent = MODES[modes.a];
    };
    const anchor = new THREE.Vector3();
    const placeLabel = (el, x0, x1, z) => {
      if (!el) return;
      const width = x1 - x0;
      const x = clamp((x0 + x1) / 2, -0.82, 0.82);
      anchor.set(x, surfaceY(x, z) + 0.01, z).project(camera);
      const px = (anchor.x * 0.5 + 0.5) * wrap.clientWidth;
      const py = (-anchor.y * 0.5 + 0.5) * wrap.clientHeight;
      el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
      el.style.opacity = String(clamp((width - 0.28) / 0.3, 0, 1));
    };

    const advanceModes = () => {
      modes.a = modes.b;
      modes.b = (modes.b + 1) % MODES.length;
      uniforms.uModeA.value = modes.a;
      uniforms.uModeB.value = modes.b;
      if (modes.b === 3) {
        queryIndex = (queryIndex + 1) % queries.length;
        patchTex.image.data.set(encodePatches(cells, queries[queryIndex]));
        patchTex.needsUpdate = true;
      }
      setLabelText();
    };

    // Sweep timeline
    const sweep = { phase: "in", from: START, to: HOLD_AT, t0: performance.now(), dur: 1700, holdUntil: 0 };
    const startTween = (phase, from, to, dur, now) => Object.assign(sweep, { phase, from, to, dur, t0: now });

    const pointer = { hover: false, dragging: false, x: 0, target: HOLD_AT, startX: 0, startAz: 0 };
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    const stepSweep = (now) => {
      if (pointer.hover && !pointer.dragging) {
        uniforms.uSweep.value += (pointer.target - uniforms.uSweep.value) * 0.2;
        return;
      }
      if (reduceMotion.matches) return;
      if (sweep.phase === "hold") {
        if (now >= sweep.holdUntil) startTween("out", uniforms.uSweep.value, END, 1300, now);
        return;
      }
      const k = clamp((now - sweep.t0) / sweep.dur, 0, 1);
      uniforms.uSweep.value = sweep.from + (sweep.to - sweep.from) * easeInOut(k);
      if (k < 1) return;
      if (sweep.phase === "in") {
        sweep.phase = "hold";
        sweep.holdUntil = now + 2600;
      } else {
        advanceModes();
        uniforms.uSweep.value = START;
        startTween("in", START, HOLD_AT, 1700, now);
      }
    };

    // Render loop, only while on screen
    let raf = 0;
    let visible = true;
    let pending = false;
    let shown = false;
    const frame = (now) => {
      raf = 0;
      stepSweep(now);
      view.az += (view.azTarget - view.az) * 0.12;
      placeCamera();
      const s = uniforms.uSweep.value;
      placeLabel(labelRefs[0].current, -1, s, -0.42);
      placeLabel(labelRefs[1].current, s, 1, -0.42);
      renderer.render(scene, camera);
      if (!shown) {
        shown = true;
        setReady(true);
      }
      const settling = Math.abs(view.azTarget - view.az) > 0.0005 || pointer.hover;
      if (visible && !document.hidden && (!reduceMotion.matches || settling || pending)) {
        pending = false;
        raf = requestAnimationFrame(frame);
      }
    };
    function requestRender() {
      pending = true;
      if (!raf) raf = requestAnimationFrame(frame);
    }

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) requestRender();
    });
    io.observe(wrap);
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    const onVisibility = () => !document.hidden && requestRender();
    document.addEventListener("visibilitychange", onVisibility);
    const onMotionChange = () => {
      if (reduceMotion.matches) uniforms.uSweep.value = HOLD_AT;
      else startTween("in", uniforms.uSweep.value, HOLD_AT, 900, performance.now());
      requestRender();
    };
    reduceMotion.addEventListener("change", onMotionChange);

    // Pointer: hover moves the scan line, horizontal drag turns the block
    const toNdc = (e) => {
      const r = wrap.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    };
    const onMove = (e) => {
      if (pointer.dragging) {
        view.azTarget = clamp(pointer.startAz - (e.clientX - pointer.startX) * 0.006, BASE_AZIMUTH - 0.7, BASE_AZIMUTH + 0.7);
        requestRender();
        return;
      }
      if (e.pointerType !== "mouse") return;
      toNdc(e);
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.intersectObject(terrain, false)[0];
      if (hit) {
        pointer.hover = true;
        pointer.target = clamp(hit.point.x, -1.02, 1.02);
        requestRender();
      } else if (pointer.hover) {
        onLeave();
      }
    };
    const onLeave = () => {
      if (!pointer.hover) return;
      pointer.hover = false;
      sweep.phase = "hold";
      sweep.holdUntil = performance.now() + 1400;
      requestRender();
    };
    const onDown = (e) => {
      pointer.dragging = true;
      pointer.startX = e.clientX;
      pointer.startAz = view.azTarget;
      wrap.setPointerCapture?.(e.pointerId);
    };
    const onUp = (e) => {
      pointer.dragging = false;
      wrap.releasePointerCapture?.(e.pointerId);
    };
    wrap.addEventListener("pointermove", onMove);
    wrap.addEventListener("pointerleave", onLeave);
    wrap.addEventListener("pointerdown", onDown);
    wrap.addEventListener("pointerup", onUp);
    wrap.addEventListener("pointercancel", onUp);

    setLabelText();
    resize();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      reduceMotion.removeEventListener("change", onMotionChange);
      wrap.removeEventListener("pointermove", onMove);
      wrap.removeEventListener("pointerleave", onLeave);
      wrap.removeEventListener("pointerdown", onDown);
      wrap.removeEventListener("pointerup", onUp);
      wrap.removeEventListener("pointercancel", onUp);
      top.dispose();
      sides.dispose();
      shadowGeo.dispose();
      topMat.dispose();
      sideMat.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      patchTex.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={wrapRef}
      className={`${className} relative cursor-grab touch-pan-y select-none transition-opacity duration-700 ease-(--ease-out) active:cursor-grabbing ${
        ready ? "opacity-100" : "opacity-0"
      } ${failed ? "rounded-2xl bg-raised" : ""}`}
    >
        {[0, 1].map((i) => (
          <div
            key={i}
            ref={labelRefs[i]}
            className="pointer-events-none absolute left-0 top-0 opacity-0 transition-opacity duration-200"
            aria-hidden="true"
          >
            <div className="absolute bottom-0 left-0 flex -translate-x-1/2 flex-col items-center">
              <span
                data-name
                className="whitespace-nowrap rounded-md border border-line bg-sheet/95 px-2 py-1 text-xs leading-4 text-ink"
              />
              <span className="h-7 w-px bg-ink/40" />
              <span className="size-1.5 translate-y-[3px] rounded-full bg-ink" />
            </div>
          </div>
        ))}
    </div>
  );
}

export default TerrainSpecimen;
