import * as THREE from "three";
import { createKit } from "../lib/kit";
import { createArchery } from "./archery";
import { createBounce } from "./bounce";
import { buildCat } from "./cat";
import { buildCharacter } from "./character";
import { createEffects } from "./effects";
import { HX, HZ, buildHouse } from "./house";
import { buildOutside } from "./outside";
import { createFloor } from "./paths";
import { gradeColors, shareShader } from "./surface";

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const turnTo = (a, b, k) => a + (((((b - a) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * k;
const EYE = 1.56;
const WALK = 2.2;
const START = { x: 3.35, z: 2.35, turn: Math.PI + 0.8 };
const MOVES = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], KeyD: [1, 0], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
};
const typing = (e) => e.target.closest?.("input, textarea, select, [contenteditable]");

// The running room. `on` gets what the page needs to know:
// ready, over(place), near(place), arrive(place), leave, seated, looked, shot, playing(bool).
export function createWorld(wrap, { assets, sound, on, calm }) {
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  let ratio = Math.min(window.devicePixelRatio || 1, small ? 1.75 : 2);
  renderer.setPixelRatio(ratio);
  renderer.autoClear = false;
  // Asking for errors makes the browser finish each shader before it starts the next.
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  renderer.toneMapping = THREE.CustomToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%";
  canvas.setAttribute("aria-hidden", "true");
  wrap.prepend(canvas);

  gradeColors();
  const kit = createKit();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.07, 480);
  scene.add(camera);
  // Drawn first, in a scene of its own, so the room's bounced light stays in the room.
  // Its shaders compile in the background while the room is built.
  const outside = buildOutside(kit, small);
  const compiled = renderer.compileAsync(outside.scene, camera);
  const house = buildHouse(kit, assets);
  const hero = buildCharacter(kit);
  const { places } = house;
  const floor = createFloor(HX, HZ, house.solids);
  const cat = buildCat(assets.models.cat, floor, { calm, layers: small ? 8 : undefined });
  scene.add(house.root, hero.root, cat.root);
  places.cat = { spot: [cat.at.x, cat.at.z], act: true, dot: new THREE.Vector3(), hit: [[0, 0.2, 0, 0.45, 0.4, 0.45]] };
  const archery = createArchery(kit, scene, camera, house.target, house.targetInfo, sound, on.shot);

  scene.environment = assets.reflections;
  scene.environmentIntensity = 0.2;
  const effects = createEffects(renderer, small);
  shareShader(scene, kit, effects);
  effects.occluder(cat.body);
  effects.quickOccluder(cat.body);

  const bounce = createBounce(renderer, house, small, effects);
  scene.add(bounce.light);
  let bakeIn = -1;
  const bake = () => {
    bakeIn = -1;
    bounce.bake(sky);
  };

  // Invisible boxes to click on
  const nothing = kit.keep(new THREE.MeshBasicMaterial());
  const targets = [];
  let catBox;
  for (const [id, p] of Object.entries(places)) {
    for (const [x, y, z, w, h, d] of p.hit) {
      const m = new THREE.Mesh(kit.keep(new THREE.BoxGeometry(w, h, d)), nothing);
      m.position.set(x, y, z);
      m.visible = false;
      m.userData.place = id;
      scene.add(m);
      targets.push(m);
      if (id === "cat") catBox = m;
    }
  }

  // Where a click on the floor landed
  const mark = new THREE.Mesh(
    kit.keep(new THREE.RingGeometry(0.11, 0.135, 48)),
    kit.keep(new THREE.MeshBasicMaterial({ color: "#fff3d8", transparent: true, depthWrite: false }))
  );
  mark.rotation.x = -Math.PI / 2;
  mark.visible = false;
  scene.add(mark);
  let marked = 0;

  // ---- State
  const me = { x: START.x, z: START.z, turn: START.turn, speed: 0, vx: 0, vz: 0, path: [], pace: WALK, then: null };
  const pose = { sit: 0, crouch: 0, reach: 0, type: 0, wave: 0, talk: 0 };
  let place = null; // where we're headed or standing, once the camera has gone there
  let arrived = null;
  let seated = false;
  let busy = 0;
  let near = null;
  let eyes = true;
  let sky = null;
  let hour = 12;
  let paused = false;
  let going = false;
  let started = false;
  let gone = false;
  const look = { yaw: START.turn, pitch: -0.1, toYaw: START.turn, toPitch: -0.1 };
  const orbit = { az: Math.PI / 4, to: Math.PI / 4, up: 0.55, upTo: 0.55, zoom: 1, zoomTo: 1 };
  const shift = { x: 0, y: 0, tx: 0, ty: 0 };
  const pointer = { x: 0, y: 0 };
  const keys = new Set();

  const now = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 30 };
  const from = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 30 };
  const want = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 30 };
  const centre = new THREE.Vector3(0, 0.95, -0.2);
  let flight = 1;
  let flightTime = 1;
  let distance = 20;

  const fly = (seconds) => {
    from.pos.copy(now.pos);
    from.look.copy(now.look);
    from.fov = now.fov;
    flight = 0;
    flightTime = calm ? 0.001 : seconds;
  };
  const face = (yaw, pitch = -0.1) => Object.assign(look, { yaw, pitch, toYaw: yaw, toPitch: pitch });

  // ---- Moving about
  const stand = () => Object.assign(pose, { crouch: 0, reach: 0 });
  const walkTo = (x, z, then, hurry) => {
    stand();
    me.path = floor.route([me.x, me.z], [x, z]);
    me.then = then;
    let length = 0;
    let [a, b] = [me.x, me.z];
    for (const [c, d] of me.path) {
      length += Math.hypot(c - a, d - b);
      [a, b] = [c, d];
    }
    me.pace = hurry ? Math.max(WALK, length / 1.35) : WALK;
    if (calm && hurry && me.path.length) {
      [me.x, me.z] = me.path.at(-1);
      me.path = [];
    }
  };
  const facing = (p) => Math.atan2(p.face[0] - p.spot[0], p.face[1] - p.spot[1]);

  const settle = (id) => {
    const p = places[id];
    arrived = id;
    if (p.face) me.face = facing(p);
    if (id === "clock") house.ring();
    if (id === "archery") archery.enter();
    if (id !== "projects") sound.play(id);
    on.arrive(id);
  };

  // Things that only do something, without the camera leaving you
  let music = false;
  const act = (id) => {
    const go = () => {
      if (id === "cat") cat.pet();
      if (id === "lamp") house.flipLamps();
      if (id === "fire") house.flipFire();
      if (id === "lamp" || id === "fire") bakeIn = 0;
      if (id === "record") {
        music = !music;
        house.setPlaying(music);
        sound.setPlaying(music);
        on.playing(music);
      }
      sound.play(id === "record" ? "needle" : id);
    };
    if (eyes) return go();
    const spot = id === "cat" ? [cat.at.x + 0.4, cat.at.z + 0.3] : places[id].spot;
    walkTo(...spot, () => {
      const p = id === "cat" ? { spot: [me.x, me.z], face: [cat.at.x, cat.at.z] } : places[id];
      me.face = facing(p);
      busy = id === "cat" ? 2.6 : 0.8;
      pose[id === "cat" ? "crouch" : "reach"] = 1;
      go();
    }, true);
  };

  const goTo = (id) => {
    if (id === place) return;
    const was = place;
    if (was === "archery") archery.leave();
    stand();
    place = id;
    arrived = null;
    seated = false;
    busy = 0;
    keys.clear();
    me.path = [];
    me.then = null;
    me.vx = me.vz = 0;
    if (id && !eyes) walkTo(...places[id].spot, () => settle(id), true);
    else if (id) going = true;
    else {
      going = false;
      if (was && eyes) {
        [me.x, me.z] = places[was].spot;
        const p = places[was];
        face(was === "projects" ? Math.PI + 0.35 : facing(p), was === "window" ? 0 : -0.14);
      }
    }
    fly(id === "projects" ? 1.5 : id ? 1.35 : 1.1);
  };

  // ---- Pointer and keys
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  const usable = (id) => eyes || id !== "fire";
  const under = (e) => {
    const r = wrap.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    ray.setFromCamera(ndc, camera);
    const thing = ray.intersectObjects(targets, false).find(({ object }) => usable(object.userData.place))?.object.userData.place;
    if (thing) return { thing };
    if (!ray.ray.intersectPlane(ground, hit) || Math.abs(hit.x) > HX || Math.abs(hit.z) > HZ) return {};
    return { x: hit.x, z: hit.z };
  };
  let grab = null;
  const fingers = new Map();
  let pinch = 0;
  let over = null;
  const setOver = (id) => {
    if (id !== over) on.over((over = id));
  };

  const onDown = (e) => {
    sound.wake();
    if (e.button !== 0) return;
    wrap.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    pinch = 0;
    grab = { x: e.clientX, y: e.clientY, moved: fingers.size > 1, az: orbit.to, up: orbit.upTo, yaw: look.toYaw, pitch: look.toPitch, aimYaw: archery.aim.yaw, aimPitch: archery.aim.pitch };
    if (arrived === "archery") archery.draw();
  };
  const onMove = (e) => {
    const r = wrap.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (place === "archery") {
      if (e.pointerType === "mouse") Object.assign(archery.aim, { yaw: -pointer.x * 0.3, pitch: -pointer.y * 0.2 });
      else if (grab) {
        archery.aim.yaw = clamp(grab.aimYaw - (e.clientX - grab.x) * 0.0011, -0.3, 0.3);
        archery.aim.pitch = clamp(grab.aimPitch - (e.clientY - grab.y) * 0.0011, -0.2, 0.2);
      }
      return;
    }
    if (fingers.size === 2 && !eyes) {
      const [a, b] = [...fingers.values()];
      const apart = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) orbit.zoomTo = clamp((orbit.zoomTo * pinch) / apart, 0.34, 1.12);
      pinch = apart;
      return;
    }
    if (!grab) {
      if (e.pointerType === "mouse" && !place) setOver(under(e).thing ?? null);
      return;
    }
    const dx = e.clientX - grab.x;
    const dy = e.clientY - grab.y;
    if (Math.hypot(dx, dy) > 6) grab.moved = true;
    if (!grab.moved || place) return;
    setOver(null);
    if (eyes) {
      const touch = e.pointerType !== "mouse";
      look.toYaw = grab.yaw + dx * (touch ? 0.0055 : 0.0034);
      look.toPitch = clamp(grab.pitch + dy * (touch ? 0.004 : 0.0028), -1, 0.8);
      if (Math.abs(dx) > 60) on.looked();
    } else {
      orbit.to = clamp(grab.az - dx * 0.005, 0.12, 1.45);
      orbit.upTo = clamp(grab.up + dy * 0.004, 0.16, 1.15);
    }
  };
  const onUp = (e) => {
    fingers.delete(e.pointerId);
    const was = grab;
    if (!fingers.size) grab = null;
    if (place === "archery") {
      if (e.type === "pointerup") archery.loose();
      else archery.cancel();
      return;
    }
    if (e.type !== "pointerup" || !was || was.moved) return;
    const { thing, x, z } = under(e);
    if (thing && thing !== place) on.pick(thing);
    else if (!place && x !== undefined) {
      walkTo(x, z, null);
      const end = me.path.at(-1);
      if (!end) return;
      mark.position.set(end[0], 0.026, end[1]);
      marked = 1;
      on.moved();
    }
  };
  const onWheel = (e) => {
    if (place || eyes) return;
    e.preventDefault();
    orbit.zoomTo = clamp(orbit.zoomTo * Math.exp(e.deltaY * 0.0011), 0.34, 1.12);
  };
  const onLeaveWrap = () => setOver(null);
  const onKeyDown = (e) => {
    if (paused || seated || e.ctrlKey || e.metaKey || e.altKey || typing(e) || document.querySelector("dialog[open]")) return;
    sound.wake();
    if (place === "archery" && e.code === "Space" && !e.target.closest?.("button, a")) {
      e.preventDefault();
      if (!e.repeat) archery.draw();
      return;
    }
    if (MOVES[e.code]) {
      // Arrow keys still scroll an open page.
      if (place && place !== "archery" && e.code.startsWith("Arrow")) return;
      e.preventDefault();
      if (place && place !== "archery") on.leave();
      keys.add(e.code);
      on.moved();
    } else if (e.code === "KeyE" && near && !place) on.pick(near);
  };
  const onKeyUp = (e) => {
    keys.delete(e.code);
    if (e.code === "Space" && place === "archery") archery.loose();
  };
  const onBlur = () => {
    keys.clear();
    archery.cancel();
  };

  wrap.addEventListener("pointerdown", onDown);
  wrap.addEventListener("pointermove", onMove);
  wrap.addEventListener("pointerup", onUp);
  wrap.addEventListener("pointercancel", onUp);
  wrap.addEventListener("pointerleave", onLeaveWrap);
  wrap.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);

  // ---- Each frame
  const moveMe = (dt) => {
    let speed = 0;
    let dx = 0;
    let dz = 0;
    for (const code of keys) {
      // With your own eyes, the side arrows turn you.
      if (eyes && !place && /Arrow(Left|Right)/.test(code)) look.toYaw -= MOVES[code][0] * dt * 1.7;
      else {
        dx += MOVES[code][0];
        dz += MOVES[code][1];
      }
    }
    if (place === "archery") {
      archery.aim.yaw = clamp(archery.aim.yaw - dx * dt * 0.09, -0.3, 0.3);
      archery.aim.pitch = clamp(archery.aim.pitch + dz * dt * 0.09, -0.2, 0.2);
    }
    let [wx, wz] = [0, 0];
    if ((dx || dz) && !place) {
      if (me.path.length) me.then = null;
      me.path = [];
      busy = 0;
      stand();
      const ahead = eyes ? look.yaw : orbit.az + Math.PI;
      const l = Math.hypot(dx, dz);
      const [f, s] = [(dz / l) * WALK, (dx / l) * WALK];
      wx = Math.sin(ahead) * f - Math.cos(ahead) * s;
      wz = Math.cos(ahead) * f + Math.sin(ahead) * s;
    }
    const ease = 1 - Math.exp(-dt / 0.09);
    me.vx += (wx - me.vx) * ease;
    me.vz += (wz - me.vz) * ease;
    if (!place && !me.path.length && Math.hypot(me.vx, me.vz) > 0.05) {
      const [x, z] = floor.slide(me.x, me.z, me.vx * dt, me.vz * dt);
      speed = Math.hypot(x - me.x, z - me.z) / dt;
      if (speed > 0.2) me.face = Math.atan2(me.vx, me.vz);
      Object.assign(me, { x, z });
    } else if (me.path.length) {
      speed = me.pace;
      let go = speed * dt;
      while (go > 0 && me.path.length) {
        const [x, z] = me.path[0];
        const d = Math.hypot(x - me.x, z - me.z);
        if (d > 0.001) me.face = Math.atan2(x - me.x, z - me.z);
        if (d <= go) {
          Object.assign(me, { x, z });
          me.path.shift();
          go -= d;
        } else {
          me.x += ((x - me.x) / d) * go;
          me.z += ((z - me.z) / d) * go;
          go = 0;
        }
      }
    }
    if (!me.path.length && me.then) {
      const then = me.then;
      me.then = null;
      then();
    }
    if (going && flight > 0.72) {
      going = false;
      [me.x, me.z] = places[place].spot;
      settle(place);
    }
    if (busy > 0 && (busy -= dt) <= 0) stand();
    if (me.face !== undefined) me.turn = turnTo(me.turn, me.face, Math.min(1, dt * 11));
    me.speed = speed;
  };

  const V = new THREE.Vector3();
  const seen = new THREE.Vector3();
  const aimCamera = (t) => {
    if (place === "archery") {
      const p = places.archery;
      const [sx, sy] = archery.sway(t);
      const yaw = Math.PI / 2 + archery.aim.yaw + (calm ? 0 : sx);
      const pitch = archery.aim.pitch + (calm ? 0 : sy);
      want.pos.copy(p.cam);
      want.look.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(7.5).add(p.cam);
      want.fov = (camera.aspect < 1 ? 38 : 34) - smooth(archery.power()) * 14;
    } else if (place === "projects") {
      // Close enough for the screen to fill the view, whatever its shape.
      const s = house.screen;
      want.fov = 40;
      const half = Math.tan(THREE.MathUtils.degToRad(want.fov / 2));
      want.look.set(s.x, s.y, s.z);
      want.pos.set(s.x, s.y, s.z + Math.min(s.h / 2 / half, s.w / 2 / (half * camera.aspect)));
    } else if (place && places[place].cam) {
      const p = places[place];
      want.pos.copy(p.cam);
      want.look.copy(p.look);
      want.fov = camera.aspect < 1 ? 62 : 48;
      if (!calm) {
        V.subVectors(want.look, want.pos).cross(camera.up).normalize();
        want.pos.addScaledVector(V, pointer.x * 0.05).y -= pointer.y * 0.03;
      }
    } else if (eyes) {
      want.pos.set(me.x, EYE, me.z);
      want.look.set(Math.sin(look.yaw) * Math.cos(look.pitch), Math.sin(look.pitch), Math.cos(look.yaw) * Math.cos(look.pitch)).multiplyScalar(4).add(want.pos);
      want.fov = camera.aspect < 1 ? 74 : 60;
    } else {
      const lean = 1 - (orbit.zoom - 0.34) / 0.78;
      want.look.set(centre.x + (me.x - centre.x) * (0.12 + lean * 0.88), centre.y, centre.z + (me.z - centre.z) * (0.12 + lean * 0.88));
      want.pos.setFromSphericalCoords(distance * orbit.zoom, Math.PI / 2 - orbit.up, orbit.az).add(want.look);
      want.fov = 30;
    }
  };

  const dots = new Map();
  // Marks what can be used: a dot from a few steps away, and one name at a time up close.
  const placeDots = () => {
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    let close = null;
    let best = Infinity;
    for (const [id, el] of dots) {
      seen.copy(places[id].dot);
      const far = Math.hypot(seen.x - camera.position.x, seen.z - camera.position.z);
      seen.project(camera);
      const show = !place && flight === 1 && usable(id) && seen.z < 1 && Math.abs(seen.x) < 0.98 && Math.abs(seen.y) < 0.94;
      const faint = eyes ? clamp((6.4 - far) / 1.6, 0, 1) : 1;
      el.style.visibility = show && (faint > 0 || over === id) ? "visible" : "hidden";
      if (!show) continue;
      el.style.opacity = over === id ? 1 : faint;
      el.style.transform = `translate3d(${((seen.x + 1) / 2) * w}px, ${((1 - seen.y) / 2) * h}px, 0)`;
      const spot = places[id].spot;
      const score = eyes ? far * 0.4 + Math.hypot(seen.x, seen.y * 0.6) * 1.4 : Math.hypot(spot[0] - me.x, spot[1] - me.z);
      if ((eyes ? far < 2.7 && Math.abs(seen.x) < 0.6 : score < 0.75) && score < best) [close, best] = [id, score];
    }
    if (me.path.length && !eyes) close = null;
    if (close !== near) on.near((near = close));
  };

  let raf = 0;
  let last = 0;
  let t = 0;
  let ready = false;
  let second = -1;
  let slow = 0;
  let count = 0;
  const placeCamera = (dt) => {
    const k0 = 1 - Math.exp(-dt / 0.055);
    look.yaw += (look.toYaw - look.yaw) * k0;
    look.pitch += (look.toPitch - look.pitch) * k0;
    aimCamera(t);
    if (flight < 1) flight = Math.min(1, flight + dt / flightTime);
    const k = smooth(flight);
    now.pos.lerpVectors(from.pos, want.pos, k);
    now.look.lerpVectors(from.look, want.look, k);
    now.fov = from.fov + (want.fov - from.fov) * k;
    camera.position.copy(now.pos);
    camera.lookAt(now.look);
    camera.fov = now.fov;
    const e = calm ? 1 : Math.min(1, dt * 5);
    shift.x += (shift.tx - shift.x) * e;
    shift.y += (shift.ty - shift.y) * e;
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    camera.setViewOffset(w, h, shift.x * w, shift.y * h, w, h);
    camera.updateMatrixWorld();
  };
  const frame = (time) => {
    raf = requestAnimationFrame(frame);
    const gap = Math.min(0.25, (time - last) / 1000 || 0.016);
    const dt = Math.max(0.001, Math.min(0.05, gap));
    last = time;
    t += dt;

    // Too slow for this machine: draw fewer pixels.
    count += 1;
    slow = slow * 0.96 + gap * 0.04;
    if (count > 90 && slow > 0.03 && document.hasFocus()) {
      if (ratio > 0.8) {
        ratio = Math.max(0.75, ratio - 0.35);
        renderer.setPixelRatio(ratio);
        resize();
      } else effects.turnOff();
      count = 0;
    }

    moveMe(dt);
    const e = Math.min(1, dt * 7);
    orbit.az += (orbit.to - orbit.az) * e;
    orbit.up += (orbit.upTo - orbit.up) * e;
    orbit.zoom += (orbit.zoomTo - orbit.zoom) * e;
    hero.root.position.set(me.x, 0, me.z);
    hero.root.rotation.y = me.turn;
    const [rx, rz, rw, rd] = house.rug;
    const onRug = Math.abs(me.x - rx) < rw / 2 && Math.abs(me.z - rz) < rd / 2;
    if (hero.update(t, dt, me.speed, pose, 0.45)) sound.play("step", onRug);
    cat.update(t, dt, me);
    places.cat.dot.set(cat.at.x, 0.52, cat.at.z);
    catBox.position.set(cat.at.x, 0.2, cat.at.z);
    catBox.updateMatrixWorld();

    placeCamera(dt);
    // Seen from outside, the two near walls and the ceiling are taken away.
    const p = camera.position;
    const inside = Math.abs(p.x) < HX && Math.abs(p.z) < HZ && p.y < 3.05;
    house.setInside(inside);
    hero.root.visible = !inside;
    house.setOpen(!inside);
    outside.setFar(inside ? 0 : distance);

    if (place === "projects" && !seated && flight > 0.97) {
      seated = true;
      sound.play("projects");
      on.seated();
    }

    const sec = new Date().getSeconds();
    house.setHands(hour, sec);
    if (sec !== second) {
      second = sec;
      if (place === "clock") sound.play("tick");
    }
    house.update(t, dt, arrived, camera);
    outside.update(calm ? 0 : t, calm ? 0 : dt);
    archery.update(t, dt);
    const byFire = house.heat() * clamp(1.5 - Math.hypot(p.x - places.fire.dot.x, p.z - places.fire.dot.z) / 5, 0.15, 1);
    sound.update(dt, sky.light.night, arrived === "window" ? 1 : 0, inside ? byFire : 0);

    marked = Math.max(0, marked - dt * 1.5);
    mark.visible = marked > 0;
    mark.scale.setScalar(1.6 - marked * 0.6);
    mark.material.opacity = marked * 0.8;

    if (bakeIn >= 0 && (bakeIn -= dt) <= 0) bake();
    renderer.toneMappingExposure = 2.45 - sky.light.night * 1.2;
    effects.render(scene, camera, inside);
    renderer.clear();
    renderer.render(outside.scene, camera);
    renderer.clearDepth();
    renderer.render(scene, camera);
    placeDots();
    if (!ready) {
      ready = true;
      on.ready();
    }
  };

  const resize = () => {
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    effects.resize();
    camera.aspect = w / h;
    // Far enough back for the whole room, whichever way the screen is turned.
    const half = Math.tan(THREE.MathUtils.degToRad(15));
    distance = Math.max(4.9 / half, 6.3 / (half * camera.aspect));
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(wrap);
  resize();

  const run = () => {
    cancelAnimationFrame(raf);
    sound.sleep(document.hidden);
    if (document.hidden || paused || !started) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  document.addEventListener("visibilitychange", run);

  return {
    places,
    dots,
    plan: { places: Object.fromEntries(Object.entries(places).map(([id, p]) => [id, [p.dot.x, p.dot.z]])), solids: house.solids },
    whereAmI: () => ({ x: me.x, z: me.z, turn: eyes ? look.yaw : me.turn }),
    // Where something is on screen, measured from the middle.
    onScreen: (id) => {
      seen.copy(places[id].dot).project(camera);
      return [clamp(seen.x, -1, 1) * 0.5 * wrap.clientWidth, -clamp(seen.y, -1, 1) * 0.5 * wrap.clientHeight];
    },
    start: async (atScreen) => {
      bake();
      if (atScreen) {
        // Getting up from the computer
        place = "projects";
        aimCamera(0);
        place = null;
        [me.x, me.z] = places.projects.spot;
        face(Math.PI + 0.35, -0.14);
      } else {
        aimCamera(0);
        want.pos.add(V.set(0.75, 0.04, 0.55));
      }
      now.pos.copy(want.pos);
      now.look.copy(want.look);
      now.fov = want.fov;
      camera.position.copy(now.pos);
      camera.lookAt(now.look);
      await compiled;
      if (gone) return;
      if (!place || atScreen) fly(atScreen ? 1.1 : 2);
      started = true;
      run();
    },
    goTo,
    act,
    pickSkill: house.pickSkill,
    ring: () => {
      house.ring();
      sound.play("clock");
    },
    newRound: archery.clear,
    setHour: (next, light) => {
      hour = next;
      const first = !sky;
      sky = light;
      house.setLight(light);
      outside.setLight(light);
      if (!first) bakeIn = 0.3;
    },
    // Keeps what you came to see clear of the paper, as fractions of the screen.
    setShift: (x, y) => Object.assign(shift, { tx: x, ty: y }),
    setEyes: (next) => {
      if (eyes === next) return;
      eyes = next;
      face(me.turn, -0.08);
      if (!place) fly(1.3);
    },
    setPaused: (next) => {
      if (paused === next) return;
      paused = next;
      run();
    },
    dispose: () => {
      gone = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener("visibilitychange", run);
      wrap.removeEventListener("pointerdown", onDown);
      wrap.removeEventListener("pointermove", onMove);
      wrap.removeEventListener("pointerup", onUp);
      wrap.removeEventListener("pointercancel", onUp);
      wrap.removeEventListener("pointerleave", onLeaveWrap);
      wrap.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      cat.dispose();
      bounce.dispose();
      effects.dispose();
      kit.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
