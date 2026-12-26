import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

// Layers: every object that shades others, a quicker set for the same job, and what the floor reflects
const DEPTH = 1;
const QUICK = 2;
const MIRROR = 3;

// Soft noise that repeats, with its slope alongside so one lookup can also bend a normal.
function makeNoise(size = 64) {
  const value = new Float32Array(size ** 3);
  let weight = 0.5;
  for (const cells of [6, 12, 24]) {
    const at = Float32Array.from({ length: cells ** 3 }, Math.random);
    const steps = Array.from({ length: size }, (_, i) => {
      const x = (i / size) * cells;
      const f = x % 1;
      return [Math.floor(x), (Math.floor(x) + 1) % cells, f * f * (3 - 2 * f)];
    });
    let i = 0;
    for (const [z0, z1, fz] of steps)
      for (const [y0, y1, fy] of steps) {
        const rows = [(z0 * cells + y0) * cells, (z0 * cells + y1) * cells, (z1 * cells + y0) * cells, (z1 * cells + y1) * cells];
        for (const [x0, x1, fx] of steps) {
          const [a, b, c, d] = rows.map((r) => at[r + x0] + (at[r + x1] - at[r + x0]) * fx);
          const near = a + (b - a) * fy;
          value[i++] += (near + (c + (d - c) * fy - near) * fz) * weight;
        }
      }
    weight /= 2;
  }
  const data = new Uint8Array(size ** 3 * 4);
  const last = size - 1;
  const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let z = 0, i = 0; z < size; z++)
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++, i++) {
        const v = value[i];
        data[i * 4] = byte(v / 0.875);
        data[i * 4 + 1] = byte(0.5 + (value[i - x + ((x + 1) & last)] - v) * 4);
        data[i * 4 + 2] = byte(0.5 + (value[i + (((y + 1) & last) - y) * size] - v) * 4);
        data[i * 4 + 3] = byte(0.5 + (value[i + (((z + 1) & last) - z) * size * size] - v) * 4);
      }
  const t = new THREE.Data3DTexture(data, size, size, size);
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// Light that sinks in and comes out softer, or straight through where the thing is thin.
export const THROUGH = /* glsl */ `
void throughLight(IncidentLight light, vec3 n, vec3 v, vec3 albedo, vec4 thin, inout ReflectedLight reflected) {
  float facing = dot(n, light.direction);
  float wrapped = max(0.0, saturate((facing + 0.5) / 2.25) - saturate(facing));
  float behind = saturate(-facing) * 0.7 + pow(saturate(dot(v, -normalize(light.direction + n * 0.3))), 4.0) * 0.5;
  reflected.directDiffuse += light.color * albedo * thin.rgb * thin.a * (wrapped + behind) * RECIPROCAL_PI;
}`;
export const withThrough = (chunk, thin) =>
  chunk.replaceAll(
    /RE_Direct\( directLight,[^;]*;/g,
    (call) => `${call}\n if ( ${thin}.a > 0.0 ) throughLight( directLight, geometryNormal, geometryViewDir, diffuseColor.rgb, ${thin}, reflectedLight );`
  );

// Sun shadows, sharp where things touch and softer the further the shadow falls.
// The shadow map only answers "is this covered?", so distance is found by asking again from closer to the sun.
const softShadow = (taps) => /* glsl */ `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
float softShadow(sampler2DShadow map, vec2 size, float bias, vec4 at) {
  vec3 p = at.xyz / at.w;
  p.z += bias;
  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
  float phi = interleavedGradientNoise(gl_FragCoord.xy) * PI2;
  // The map covers 14 m, 36 m deep.
  vec2 gone = vec2(0.0);
  for (int i = 0; i < 7; i++) {
    vec2 q = p.xy + vogelDiskSample(i, 7, 0.0) * (0.07 / 14.0);
    gone += 1.0 - vec2(texture(map, vec3(q, p.z - 0.6 / 36.0)), texture(map, vec3(q, p.z - 2.5 / 36.0)));
  }
  gone = smoothstep(0.0, 3.5, gone);
  float radius = max(1.3 / size.x, (0.012 + gone.x * 0.016 + gone.y * 0.03) / 14.0);
  float lit = 0.0;
  for (int i = ${taps} - 1; i >= 0; i--) {
    lit += texture(map, vec3(p.xy + vogelDiskSample(i, ${taps}, phi) * radius, p.z));
    // The outermost all agree, so this isn't an edge.
    if (i == ${taps} - 6 && (lit < 0.01 || lit > 5.99)) return lit / 6.0;
  }
  return lit / ${taps}.0;
}
#endif`;

const quad = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const occlusion = (taps) => /* glsl */ `
varying vec2 vUv;
uniform sampler2D uDepth, uNormal;
uniform mat4 uUnproject;
uniform vec2 uSize;
uniform float uScale;
const float REACH = 0.42;
vec3 viewAt(vec2 uv) {
  vec4 p = uUnproject * vec4(vec3(uv, texture2D(uDepth, uv).r) * 2.0 - 1.0, 1.0);
  return p.xyz / p.w;
}
void main() {
  if (texture2D(uDepth, vUv).r >= 1.0) { gl_FragColor = vec4(1.0, 1e4, 0.0, 1.0); return; }
  vec3 p = viewAt(vUv);
  vec3 n = normalize(texture2D(uNormal, vUv).xyz * 2.0 - 1.0);
  float phi = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
  float spread = min(REACH * uScale * uSize.y / -p.z, uSize.y * 0.22);
  float sum = 0.0;
  for (int i = 0; i < ${taps}; i++) {
    float r = (float(i) + 0.5) / ${taps}.0;
    float a = float(i) * 2.3999632 + phi;
    vec3 v = viewAt(vUv + vec2(cos(a), sin(a)) * max(r * spread, 1.0) / uSize) - p;
    float d = dot(v, v);
    float fade = max(0.0, 1.0 - d / (REACH * REACH));
    sum += fade * fade * max(0.0, dot(v, n) - 0.006 + p.z * 0.003) / (d + 0.0004);
  }
  gl_FragColor = vec4(max(0.0, 1.0 - sum * REACH * 3.0 / ${taps}.0), -p.z, 0.0, 1.0);
}`;

const soften = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uFrom;
uniform vec2 uSize;
void main() {
  vec2 mid = texture2D(uFrom, vUv).rg;
  float sum = 0.0;
  float total = 0.0;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    vec2 s = texture2D(uFrom, vUv + vec2(x, y) / uSize).rg;
    float w = max(0.001, 1.0 - abs(s.g - mid.g) / (0.03 * mid.g));
    sum += s.r * w;
    total += w;
  }
  gl_FragColor = vec4(sum / total, mid.g, 0.0, 1.0);
}`;

export function createEffects(renderer, small) {
  const able = Boolean(renderer.getContext().getExtension("EXT_color_buffer_float"));
  const share = small ? 0.4 : 0.5;
  const target = (options) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, ...options });
  const shape = target({ type: THREE.UnsignedByteType, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  shape.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
  const pair = { format: THREE.RGFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
  const [rough, smooth] = [target(pair), target(pair)];
  const mirror = target({ depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });

  const noise = makeNoise();
  const shared = {
    uNoise: { value: noise },
    uShade: { value: smooth.texture },
    uShadeOn: { value: 0 },
    uSize: { value: new THREE.Vector2(1, 1) },
    uMirror: { value: mirror.texture },
    uMirrorOn: { value: 0 },
    uMirrorAt: { value: new THREE.Matrix4() },
  };
  const size = new THREE.Vector2();
  const pass = (fragmentShader, uniforms) =>
    new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: quad, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false }));
  const look = { uDepth: { value: shape.depthTexture }, uNormal: { value: shape.texture }, uUnproject: { value: new THREE.Matrix4() }, uSize: { value: size }, uScale: { value: 1 } };
  const occlude = pass(occlusion(small ? 8 : 14), look);
  const blur = pass(soften, { uFrom: { value: rough.texture }, uSize: { value: size } });
  const plain = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });

  const eye = new THREE.PerspectiveCamera();
  eye.layers.set(MIRROR);
  const sky = new THREE.Color();
  const [plane, corner, up] = [new THREE.Plane(), new THREE.Vector4(), new THREE.Vector3()];
  const seenFrom = new THREE.Matrix4();
  const shadedFrom = new THREE.Matrix4();
  const view = new THREE.Matrix4();
  let rest = 0;
  const clearWas = new THREE.Color();
  let stale = true;
  let on = able;

  const drawInto = (to, draw) => {
    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(clearWas);
    renderer.setRenderTarget(to);
    draw();
    renderer.setRenderTarget(null);
    renderer.setClearColor(clearWas, alpha);
  };

  // From inside, the one-piece copy of the room stands in for most of it. From outside its near walls would be in the way.
  const shade = (scene, camera, inside) => {
    // While you stand still only the curtains and the cat move, and a few frames late won't show.
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (rest > 0 && view.equals(shadedFrom)) {
      rest -= 1;
      return;
    }
    rest = 4;
    shadedFrom.copy(view);
    drawInto(shape, () => {
      renderer.setClearColor("#8080ff", 1);
      renderer.clear();
      camera.layers.set(inside ? QUICK : DEPTH);
      scene.overrideMaterial = plain;
      renderer.render(scene, camera);
      scene.overrideMaterial = null;
      camera.layers.set(0);
    });
    look.uUnproject.value.copy(camera.projectionMatrixInverse);
    look.uScale.value = camera.projectionMatrix.elements[5] / 2;
    drawInto(rough, () => occlude.render(renderer));
    drawInto(smooth, () => blur.render(renderer));
  };

  // The room as seen from under the floor, looking up through it
  const reflect = (scene, camera) => {
    const now = shared.uMirrorAt.value;
    now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!stale && now.equals(seenFrom)) {
      now.copy(eye.userData.at);
      return;
    }
    seenFrom.copy(now);
    stale = false;
    const flip = (v) => v.set(v.x, -v.y, v.z);
    eye.position.setFromMatrixPosition(camera.matrixWorld);
    camera.getWorldDirection(up).add(eye.position);
    flip(eye.position);
    flip(up);
    const target = up.clone();
    eye.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    eye.up.set(-eye.up.x, eye.up.y, -eye.up.z);
    eye.lookAt(target);
    eye.updateMatrixWorld();
    eye.projectionMatrix.copy(camera.projectionMatrix);
    eye.projectionMatrix.elements[9] *= -1; // its picture is upside down
    now.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    eye.userData.at = now.clone();
    // Moves the near plane onto the floor, so nothing below it gets in the way (Lengyel's oblique clipping).
    plane.setFromNormalAndCoplanarPoint(up.set(0, 1, 0), target.set(0, 0.001, 0)).applyMatrix4(eye.matrixWorldInverse);
    const e = eye.projectionMatrix.elements;
    const { x, y, z } = plane.normal;
    corner.set((Math.sign(x) + e[8]) / e[0], (Math.sign(y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    const k = 2 / (x * corner.x + y * corner.y + z * corner.z + plane.constant * corner.w);
    [e[2], e[6], e[10], e[14]] = [x * k, y * k, z * k + 1, plane.constant * k];
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    // Or it would redraw waiting shadow maps with only this layer in them
    renderer.shadowMap.autoUpdate = false;
    drawInto(mirror, () => {
      renderer.setClearColor(sky, 1);
      renderer.clear();
      renderer.render(scene, eye);
    });
    renderer.shadowMap.autoUpdate = true;
  };

  return {
    shared,
    able,
    occluder: (mesh) => mesh.layers.enable(DEPTH),
    quickOccluder: (mesh) => mesh.layers.enable(QUICK),
    reflected: (...meshes) => meshes.forEach((m) => m.layers.set(MIRROR)),
    lightsReflection: (o) => o.layers.enable(MIRROR),
    softShadow: softShadow(small ? 12 : 24),
    setSky: (color, strength) => {
      sky.copy(color).multiplyScalar(strength);
      stale = true;
    },
    refresh: () => {
      stale = true;
    },
    resize: () => {
      renderer.getDrawingBufferSize(shared.uSize.value);
      size.copy(shared.uSize.value).multiplyScalar(share).round();
      for (const t of [shape, rough, smooth, mirror]) t.setSize(size.x, size.y);
      rest = 0;
      stale = true;
    },
    render: (scene, camera, inside) => {
      shared.uShadeOn.value = on ? 1 : 0;
      shared.uMirrorOn.value = on && inside ? 1 : 0;
      if (!on) return;
      shade(scene, camera, inside);
      if (inside) reflect(scene, camera);
    },
    turnOff: () => {
      on = false;
    },
    dispose: () => {
      for (const x of [shape.depthTexture, shape, rough, smooth, mirror, noise, plain, occlude.material, blur.material, occlude, blur]) x.dispose();
    },
  };
}
