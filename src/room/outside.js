import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mergeStatic } from "../lib/kit";

// Everything beyond the walls: a hilltop, a valley, far hills with a fort on one of them, and the sky.

const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const ease = (t) => t * t * (3 - 2 * t);
const step = (a, b, v) => ease(Math.min(1, Math.max(0, (v - a) / (b - a))));
function noise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const u = ease(x - ix);
  const v = ease(y - iy);
  const a = hash(ix, iy) + (hash(ix + 1, iy) - hash(ix, iy)) * u;
  const b = hash(ix, iy + 1) + (hash(ix + 1, iy + 1) - hash(ix, iy + 1)) * u;
  return a + (b - a) * v;
}

const LAWN = -0.34;
const FORT = [16, -82];

function groundY(x, z) {
  const r = Math.hypot(x, z);
  const rough = noise(x * 0.09 + 7, z * 0.09 + 3) - 0.5;
  let y = LAWN - step(9, 46, r) * 10 + step(10, 30, r) * rough * 5;
  y += step(48, 105, r) * (6 + noise(x * 0.028 + 1.7, z * 0.028 + 9) * 19);
  return y;
}

const SKY = {
  vertexShader: `
    varying vec3 vDir;
    void main() {
      vDir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    varying vec3 vDir;
    uniform vec3 uTop, uLow, uSun, uMoon;
    uniform float uNight, uSunUp, uTime;
    float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    void main() {
      vec3 d = normalize(vDir);
      vec3 c = mix(uLow, uTop, pow(clamp(d.y * 1.5, 0.0, 1.0), 0.65));
      float s = max(dot(d, uSun), 0.0);
      c += vec3(1.0, 0.62, 0.32) * (pow(s, 24.0) * 0.28 + pow(s, 220.0) * 0.35) * uSunUp;
      c = mix(c, vec3(1.0, 0.965, 0.85), smoothstep(0.9988, 0.9992, s) * uSunUp);
      vec3 cell = floor(d * 130.0);
      float star = step(0.9965, hash(cell)) * smoothstep(0.55, 0.0, length(fract(d * 130.0) - 0.5));
      star *= 0.6 + 0.4 * sin(uTime * 2.0 + hash(cell + 3.0) * 40.0);
      c += star * uNight * smoothstep(0.02, 0.3, d.y);
      float m = max(dot(d, uMoon), 0.0);
      c += vec3(0.42, 0.55, 0.8) * pow(m, 60.0) * 0.22 * uNight;
      vec2 face = (d - uMoon).xy / 0.055;
      float mark = 1.0 - 0.1 * smoothstep(0.34, 0.26, length(face - vec2(-0.3, 0.3)))
        - 0.08 * smoothstep(0.24, 0.17, length(face - vec2(0.38, 0.05)))
        - 0.09 * smoothstep(0.3, 0.22, length(face - vec2(-0.08, -0.42)));
      c = mix(c, vec3(0.94, 0.96, 0.98) * mark, smoothstep(0.9982, 0.9987, m) * uNight);
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export function buildOutside(kit, small) {
  const { keep } = kit;
  const paints = {};
  const mat = (color, extra) => (paints[color] ??= keep(new THREE.MeshLambertMaterial({ color, ...extra })));
  const root = new THREE.Scene();
  const hemi = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 10, far: 130 });
  sun.shadow.normalBias = 0.05;
  sun.shadow.autoUpdate = false;
  root.add(hemi, sun, sun.target);
  // Stands in for the house, so it still throws a shadow on the lawn.
  const ghost = new THREE.Mesh(keep(new THREE.BoxGeometry(9.4, 3.4, 7.8)), keep(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })));
  ghost.position.set(0, 1.4, 0);
  ghost.castShadow = true;
  root.add(ghost);

  const uniforms = {
    uTop: { value: new THREE.Vector3() },
    uLow: { value: new THREE.Vector3() },
    uSun: { value: new THREE.Vector3(0, 1, 0) },
    uMoon: { value: new THREE.Vector3(-0.066, 0.326, -0.943).normalize() },
    uNight: { value: 0 },
    uSunUp: { value: 1 },
    uTime: { value: 0 },
  };
  const dome = new THREE.Mesh(
    keep(new THREE.SphereGeometry(190, 40, 24)),
    keep(new THREE.ShaderMaterial({ ...SKY, uniforms, side: THREE.BackSide, depthWrite: false }))
  );
  dome.renderOrder = -1;
  root.add(dome);

  // Land: meadow, scrub and bare earth, blended by height, slope and patches of noise
  const n = small ? 130 : 220;
  const land = keep(new THREE.PlaneGeometry(280, 280, n, n));
  land.rotateX(-Math.PI / 2);
  const p = land.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, groundY(p.getX(i), p.getZ(i)));
  land.computeVertexNormals();
  const up3 = land.attributes.normal;
  const colors = new Float32Array(p.count * 3);
  const tone = new THREE.Color();
  const [meadow, grass, scrub, earth] = ["#7f9c50", "#67873f", "#4d7038", "#b39a66"].map((c) => new THREE.Color(c));
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    const wide = noise(x * 0.045 + 3, z * 0.045);
    const fine = noise(x * 0.31, z * 0.31 + 8);
    tone.copy(meadow).lerp(grass, step(0.35, 0.65, wide * 0.7 + fine * 0.3));
    tone.lerp(scrub, step(0.55, 0.78, noise(x * 0.09 + 20, z * 0.09) * 0.75 + fine * 0.25));
    tone.lerp(earth, step(0.985, 0.9, up3.getY(i)) * 0.55 + step(0.62, 0.8, noise(x * 0.06, z * 0.06 + 40)) * 0.3);
    tone.multiplyScalar(0.88 + fine * 0.22).toArray(colors, i * 3);
  }
  land.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const ground = new THREE.Mesh(land, keep(new THREE.MeshLambertMaterial({ vertexColors: true })));
  ground.receiveShadow = true;
  root.add(ground);

  // Trees, kept out of the space the camera looks through
  const spots = [];
  for (let i = 0; spots.length < (small ? 130 : 240) && i < 3000; i++) {
    const a = hash(i, 1) * Math.PI * 2;
    const r = 13 + hash(i, 2) ** 1.5 * 66;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    const toCamera = Math.abs(((a - Math.PI / 4 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (toCamera < 1.25 && r < 45) continue;
    if (Math.abs(x) < 7.5 && z < 0 && z > -16 && x > -1) continue; // the view from the big window
    spots.push([x, groundY(x, z), z, 0.6 + hash(i, 3) * 0.65, hash(i, 4)]);
  }
  const trunk = keep(new THREE.CylinderGeometry(0.09, 0.14, 1, 6));
  trunk.translate(0, 0.5, 0);
  // A crown is a few leafy lumps, darker underneath; a pine is a stack of ragged skirts.
  const shadeUp = (g, low, high) => {
    const q0 = g.attributes.position;
    const c = new Float32Array(q0.count * 3);
    for (let i = 0; i < q0.count; i++) c.fill(0.5 + 0.55 * step(low, high, q0.getY(i)), i * 3, i * 3 + 3);
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    return keep(g);
  };
  const rough = (g, by, k) => {
    const q0 = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < q0.count; i++) {
      v.fromBufferAttribute(q0, i);
      const f = 1 + (hash(Math.round(v.x * 40) + k, Math.round(v.y * 40) + Math.round(v.z * 40) * 3) - 0.5) * by;
      q0.setXYZ(i, v.x * f, v.y * f, v.z * f);
    }
    return g;
  };
  const crown = shadeUp(
    mergeGeometries(
      [[0, 2.1, 0, 0.82], [0.55, 1.75, 0.2, 0.58], [-0.5, 1.8, 0.3, 0.6], [0.1, 1.7, -0.55, 0.6], [-0.15, 2.7, 0.05, 0.55], [0.3, 1.45, 0.5, 0.45]].map(([x, y, z, r], k) =>
        rough(new THREE.IcosahedronGeometry(r, small ? 1 : 2), 0.26, k).translate(x, y, z)
      )
    ),
    1.0,
    2.7
  );
  const pine = shadeUp(
    mergeGeometries([[0.95, 1.2, 1.25], [0.78, 1.15, 1.95], [0.58, 1.05, 2.65], [0.36, 0.95, 3.3]].map(([r, h, y], k) => rough(new THREE.ConeGeometry(r, h, 11, 2, true), 0.16, k).translate(0, y, 0))),
    0.7,
    3.6
  );
  crown.computeVertexNormals();
  pine.computeVertexNormals();
  const leafMat = keep(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  const plainMat = keep(new THREE.MeshLambertMaterial());
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const plant = (geometry, material, list, paint) => {
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach(([x, y, z, s, k], i) => {
      m4.compose(new THREE.Vector3(x, y - 0.1, z), q.setFromAxisAngle(up, k * 6), new THREE.Vector3(s, s * (0.9 + k * 0.35), s));
      mesh.setMatrixAt(i, m4);
      if (paint) mesh.setColorAt(i, tone.set(paint[Math.floor(k * paint.length)]).multiplyScalar(0.85 + k * 0.3));
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    keep(mesh);
    root.add(mesh);
  };
  plant(trunk, mat("#6e4a30"), spots);
  plant(crown, leafMat, spots.filter((s, i) => i % 3), ["#6f9447", "#86a552", "#5b8240", "#c29a3f", "#7c9c4c"]);
  plant(pine, leafMat, spots.filter((s, i) => !(i % 3)), ["#456f45", "#557f4a"]);

  // Tufts and flowers on the lawn
  const tufts = [];
  for (let i = 0; i < 900; i++) {
    const x = (hash(i, 21) - 0.5) * 21;
    const z = (hash(i, 22) - 0.5) * 21;
    if (Math.abs(x) < 5.3 && Math.abs(z) < 4.5) continue;
    tufts.push([x, LAWN + 0.12, z, 0.7 + hash(i, 23) * 0.7, hash(i, 24)]);
  }
  const blade = keep(
    mergeGeometries(
      [[0, 0, 0.26], [0.05, 0.4, 0.2], [-0.05, -0.35, 0.22], [0.02, 0.6, 0.15], [-0.03, -0.65, 0.16]].map(([x, lean, h], i) =>
        new THREE.ConeGeometry(0.014, h, 3).translate(0, h / 2, 0).rotateZ(-lean).rotateY(i * 1.3).translate(x, 0, x * 0.6)
      )
    )
  );
  plant(blade, plainMat, tufts, ["#6d9455", "#86a862", "#5c8450"]);
  const petal = keep(new THREE.IcosahedronGeometry(0.035, 1));
  petal.scale(1, 0.55, 1);
  petal.translate(0, 0.24, 0);
  plant(petal, plainMat, tufts.filter((t, i) => i % 9 === 0), ["#f6f4ee", "#e9b949", "#e5836a"]);

  // The fort: a long flat-topped rock with walls, round towers and domes
  const fort = new THREE.Group();
  const [fx, fz] = FORT;
  fort.position.set(fx, 4.5, fz);
  root.add(fort);
  const put = (geometry, color, x, y, z) => {
    const m = new THREE.Mesh(keep(geometry), mat(color));
    m.position.set(x, y, z);
    fort.add(m);
    return m;
  };
  // Sandstone cliffs, worn into ledges and gullies
  const rock = keep(new THREE.CylinderGeometry(1, 1.32, 15, small ? 90 : 160, 22));
  const rp = rock.attributes.position;
  const stone = new Float32Array(rp.count * 3);
  const [light, rust, dust] = ["#c9a06a", "#98653f", "#7f8a4e"].map((c) => new THREE.Color(c));
  for (let i = 0; i < rp.count; i++) {
    const [x, y, z] = [rp.getX(i), rp.getY(i), rp.getZ(i)];
    const a = Math.atan2(z, x);
    const gully = noise(Math.cos(a) * 9 + 20, Math.sin(a) * 9 + 20);
    const ledge = noise(y * 0.9, Math.cos(a) * 2 + 5);
    const out = 1 + (gully - 0.5) * 0.17 + (ledge - 0.5) * 0.07;
    rp.setX(i, x * out);
    rp.setZ(i, z * out);
    tone.copy(light).lerp(rust, step(0.3, 0.75, ledge * 0.65 + (1 - gully) * 0.4));
    tone.lerp(dust, step(-1.5, -6.5, y) * 0.75).multiplyScalar(0.72 + gully * 0.5).toArray(stone, i * 3);
  }
  rock.computeVertexNormals();
  rock.setAttribute("color", new THREE.BufferAttribute(stone, 3));
  const cliff = new THREE.Mesh(rock, keep(new THREE.MeshLambertMaterial({ vertexColors: true })));
  cliff.scale.set(27, 1, 9);
  cliff.position.y = 0.5;
  fort.add(cliff);
  const [SAND, SHADE, TILE, DARK] = ["#d9b27a", "#c0935c", "#3f86a0", "#5a3c26"];
  put(new THREE.BoxGeometry(46, 2.4, 1), SHADE, 0, 9.0, 5);
  for (let i = 0; i < 46; i++) put(new THREE.BoxGeometry(0.55, 0.6, 1.05), SHADE, -22.5 + i, 10.45, 5);
  // The palace: a long front with a tiled band and two rows of arches, between round towers
  put(new THREE.BoxGeometry(25, 6.4, 6), SAND, -5, 11.0, 1.6);
  put(new THREE.BoxGeometry(25.1, 0.55, 6.1), TILE, -5, 13.2, 1.6);
  put(new THREE.BoxGeometry(25.4, 0.35, 6.4), SHADE, -5, 14.3, 1.6);
  const lampSpots = [];
  const arch = new THREE.Shape().moveTo(-0.38, 0).lineTo(0.38, 0).lineTo(0.38, 0.85).absarc(0, 0.85, 0.38, 0, Math.PI).lineTo(-0.38, 0);
  const archShape = keep(new THREE.ShapeGeometry(arch, 8));
  for (let i = 0; i < 18; i++)
    for (const y of [9.4, 11.3]) {
      const x = -16.2 + i * 1.32;
      if (Math.abs(((x + 16.8) % 6) - 0) < 1.0) continue;
      const w = new THREE.Mesh(archShape, mat(DARK));
      w.position.set(x, y, 4.66);
      fort.add(w);
      if ((i + y) % 2 > 0.6) lampSpots.push(x, y + 0.6, 4.9);
    }
  const drum = (x, r, h, dome, z = 4.8) => {
    put(new THREE.CylinderGeometry(r, r * 1.12, h, 22), SAND, x, 8 + h / 2, z);
    put(new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.5, 22), TILE, x, 8 + h * 0.8, z);
    put(new THREE.CylinderGeometry(r * 1.2, r * 1.05, 0.35, 22), SHADE, x, 8 + h, z);
    // An open pavilion on top, under a dome
    for (let k = 0; k < 6; k++) put(new THREE.CylinderGeometry(0.1, 0.1, 1.2, 6), SHADE, x + Math.cos(k * 1.047) * r * 0.8, 8.7 + h, z + Math.sin(k * 1.047) * r * 0.8);
    put(new THREE.CylinderGeometry(r * 1.08, r * 1.08, 0.18, 22), SHADE, x, 9.4 + h, z);
    put(new THREE.SphereGeometry(r * 0.92, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), dome, x, 9.45 + h, z).scale.y = 1.12;
    put(new THREE.ConeGeometry(0.09, 0.9, 8), "#d8a840", x, 9.8 + h + r, z);
    lampSpots.push(x, 8.8 + h, z + 0.4);
  };
  for (const x of [-17.2, -11, -5, 1, 7.2]) drum(x, 1.35, 7.4, "#4b8fa8");
  for (const x of [-22.6, 14.5, 22.6]) drum(x, 1.15, 3.8, "#cfa25e", 5);
  // Every block of one colour becomes one shape.
  mergeStatic(fort, kit);
  const lampMat = keep(new THREE.PointsMaterial({ color: "#ffc06a", size: 0.9, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  const lampGeo = keep(new THREE.BufferGeometry());
  lampGeo.setAttribute("position", new THREE.Float32BufferAttribute(lampSpots, 3));
  fort.add(new THREE.Points(lampGeo, lampMat));

  // Clouds
  const cloudMat = keep(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, fog: false }));
  const puff = keep(new THREE.IcosahedronGeometry(1, 2));
  const clouds = Array.from({ length: 9 }, (_, i) => {
    const g = new THREE.Group();
    for (let k = 0; k < 5; k++) {
      const m = new THREE.Mesh(puff, cloudMat);
      m.position.set((k - 2) * 2.6, hash(i, k) * 1.1, hash(k, i) * 1.5);
      m.scale.set(2.6 + hash(i, k + 9) * 1.6, 1 + (2 - Math.abs(k - 2)) * 0.55, 1.8);
      g.add(m);
    }
    g.position.set(-90 + i * 23, 27 + hash(i, 40) * 14, -95 - hash(i, 41) * 40);
    if (i % 3 === 0) g.position.set(-120, 26 + i, -70 + i * 14);
    g.rotation.y = i % 3 === 0 ? Math.PI / 2 : 0;
    root.add(g);
    return g;
  });

  // Birds by day, fireflies by night
  const wing = keep(new THREE.BufferGeometry());
  wing.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.16, 0, 0, 0.2, 0.75, 0, 0.12], 3));
  wing.computeVertexNormals();
  const birdMat = keep(new THREE.MeshBasicMaterial({ color: "#2a2f35", side: THREE.DoubleSide }));
  const birds = Array.from({ length: 6 }, (_, i) => {
    const g = new THREE.Group();
    const l = new THREE.Mesh(wing, birdMat);
    const r = new THREE.Mesh(wing, birdMat);
    r.scale.x = -1;
    g.add(l, r);
    root.add(g);
    return { g, l, r, i };
  });
  const flies = keep(new THREE.BufferGeometry());
  const flyAt = [];
  for (let i = 0; i < 46; i++) {
    const a = hash(i, 60) * Math.PI * 2;
    const r = 6.4 + hash(i, 61) * 6;
    flyAt.push(Math.sin(a) * r, 0.2 + hash(i, 62) * 1.7, Math.cos(a) * r);
  }
  flies.setAttribute("position", new THREE.Float32BufferAttribute(flyAt, 3));
  const flyMat = keep(new THREE.PointsMaterial({ color: "#ffe28a", size: 0.09, transparent: true, opacity: 0, depthWrite: false }));
  const swarm = new THREE.Points(flies, flyMat);
  root.add(swarm);

  const fog = new THREE.Fog("#ffffff", 26, 165);
  root.fog = fog;
  let night = 0;

  const setLight = (sky) => {
    const [top, low] = [sky.colors.top, sky.colors.low].map((c) => c.map((v) => v / 255));
    night = sky.light.night;
    uniforms.uTop.value.fromArray(top);
    uniforms.uLow.value.fromArray(low);
    uniforms.uNight.value = night;
    uniforms.uSunUp.value = sky.sun === null ? 0 : Math.min(1, sky.sun * 30, (1 - sky.sun) * 30);
    if (night <= 0.5) uniforms.uSun.value.fromArray(sky.light.direction).normalize();
    fog.color.setRGB(...low, THREE.SRGBColorSpace);
    cloudMat.color.setRGB(...low.map((v, i) => v * 0.55 + top[i] * 0.15 + (1 - night) * 0.32), THREE.SRGBColorSpace);
    cloudMat.opacity = 0.85 - night * 0.45;
    lampMat.opacity = night;
    const { direction, color, power, ambient } = sky.light;
    sun.position.fromArray(direction).normalize().multiplyScalar(70);
    sun.color.setRGB(color[0], color[1] * (1 - night * 0.14), color[2]);
    sun.intensity = power * 3.4;
    sun.shadow.needsUpdate = true;
    hemi.color.setRGB(...ambient);
    // Moonlight takes the green out of the grass.
    hemi.color.r *= 1 + night * 0.12;
    hemi.color.g *= 1 - night * 0.24;
    hemi.color.b *= 1 + night * 0.45;
    hemi.groundColor.setRGB(...ambient.map((v, i) => v * [0.5, 0.52, 0.36][i]));
    hemi.intensity = 1.9 - night * 1.35;
  };
  // From above, the haze starts beyond the house.
  const setFar = (distance) => {
    fog.near = distance ? distance * 1.12 + 12 : 26;
    fog.far = distance ? distance + 150 : 165;
  };

  const update = (t, dt) => {
    uniforms.uTime.value = t;
    for (const c of clouds) {
      const along = c.rotation.y ? "z" : "x";
      c.position[along] += dt * 0.7;
      if (c.position[along] > 115) c.position[along] = -115;
    }
    for (const { g, l, r, i } of birds) {
      const a = t * 0.12 + i * 0.35 + (i > 2 ? 2.4 : 0);
      g.visible = night < 0.6;
      g.position.set(6 + Math.cos(a) * (20 + i * 1.6), 9 + Math.sin(t * 0.5 + i) * 1.3 + i * 0.5, -36 + Math.sin(a) * 15);
      g.rotation.y = -a + Math.PI;
      const flap = Math.sin(t * 7 + i * 1.7) * 0.55;
      l.rotation.z = flap;
      r.rotation.z = -flap;
    }
    flyMat.opacity = night * (0.6 + 0.4 * Math.sin(t * 1.7));
    swarm.position.set(Math.sin(t * 0.3) * 0.5, Math.sin(t * 0.7) * 0.15, Math.cos(t * 0.23) * 0.5);
  };

  return { scene: root, setLight, setFar, update };
}
