import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { THROUGH, withThrough } from "./effects";

// Lays a texture over a shape at its real size, with the grain along its longest side.
export function drape(geometry, metres, seed = 0) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.computeBoundingBox();
  const size = g.boundingBox.getSize(new THREE.Vector3()).toArray();
  const long = size.indexOf(Math.max(...size));
  const p = g.attributes.position;
  const uv = new Float32Array(p.count * 2);
  const at = p.array;
  const shift = (seed * 0.618) % 1;
  for (let i = 0; i < p.count; i += 3) {
    const k = i * 3;
    const [ax, ay, az] = [at[k + 3] - at[k], at[k + 4] - at[k + 1], at[k + 5] - at[k + 2]];
    const [bx, by, bz] = [at[k + 6] - at[k], at[k + 7] - at[k + 1], at[k + 8] - at[k + 2]];
    // The way the triangle faces picks the two sides to lay the texture along.
    const [nx, ny, nz] = [Math.abs(ay * bz - az * by), Math.abs(az * bx - ax * bz), Math.abs(ax * by - ay * bx)];
    const out = nx >= ny && nx >= nz ? 0 : ny >= nz ? 1 : 2;
    const [p0, p1] = out === 0 ? [1, 2] : out === 1 ? [0, 2] : [0, 1];
    const [u, v] = p0 === long ? [p1, p0] : [p0, p1];
    for (let q = 0; q < 3; q++) {
      uv[(i + q) * 2] = at[k + q * 3 + u] / metres + shift;
      uv[(i + q) * 2 + 1] = at[k + q * 3 + v] / metres + shift * 1.7;
    }
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

// A roughness map worked out from the colours: dark grain and the gaps in a weave are duller, and sit a little in shade.
function roughnessFrom(kit, { image }, contrast) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 384;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  g.drawImage(image, 0, 0, 384, 384);
  const picture = g.getImageData(0, 0, 384, 384);
  const d = picture.data;
  let mean = 0;
  for (let i = 0; i < d.length; i += 4) mean += d[i] + d[i + 1] + d[i + 2];
  mean /= d.length / 4;
  for (let i = 0; i < d.length; i += 4) {
    const dark = ((mean - d[i] - d[i + 1] - d[i + 2]) / 765) * contrast;
    d[i] = 255 * Math.min(1, 1 - dark * 0.6);
    d[i + 1] = 255 * (AVERAGE + dark);
  }
  g.putImageData(picture, 0, 0);
  const t = kit.keep(new THREE.CanvasTexture(canvas));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
const AVERAGE = 0.75;
const CONTRAST = { walnut: 2.2, oak: 2.2, plaster: 1.5, linen: 0.8, wool: 0.8 };

// How much noise a surface gets: in its colour, its roughness and its normal, then whether its map also holds shade.
const GRAIN = { walnut: [0.22, 0.3, 0.05, 1], oak: [0.2, 0.3, 0.05, 1], plaster: [0.09, 0.3, 0.16, 1], linen: [0.1, 0.1, 0.1, 1], wool: [0.14, 0.1, 0.2, 1] };
const PLAIN = [0.05, 0.22, 0.05, 0];
const NONE = [0, 0, 0, 0];

export function createSurfaces(kit, textures) {
  const cache = {};
  const rough = Object.fromEntries(Object.entries(CONTRAST).map(([kind, much]) => [kind, roughnessFrom(kit, textures[`${kind}-color`], much)]));
  const cloth = (kind, color, strength, extra) => {
    const key = `${kind}${color}${JSON.stringify(extra ?? "")}`;
    cache[key] ??= kit.keep(
      new THREE.MeshStandardMaterial({
        map: textures[`${kind}-color`],
        normalMap: textures[`${kind}-normal`],
        normalScale: new THREE.Vector2(strength, strength),
        color,
        roughnessMap: rough[kind],
        ...extra,
        roughness: (extra?.roughness ?? 0.95) / AVERAGE,
        userData: { grain: GRAIN[kind], ...extra?.userData },
      })
    );
    return cache[key];
  };
  const S = {
    walnut: cloth("walnut", "#c79f84", 0.7, { roughness: 0.48 }),
    dark: cloth("walnut", "#7d5a48", 0.7, { roughness: 0.55 }),
    oak: cloth("oak", "#ffffff", 0.7, { roughness: 0.55 }),
    painted: (color, extra) => cloth("plaster", color, 0.12, { roughness: 0.6, ...extra }),
    plaster: (color) => cloth("plaster", color, 0.55),
    linen: (color, extra) => cloth("linen", color, 0.9, extra),
    wool: (color, extra) => cloth("wool", color, 1.2, extra),
    brass: kit.mat("#c99a4b", { metalness: 0.95, roughness: 0.28 }),
    steel: kit.mat("#b9bec2", { metalness: 0.9, roughness: 0.32 }),
    black: kit.mat("#17181a", { metalness: 0.35, roughness: 0.42 }),
    gloss: (color) => kit.mat(color, { roughness: 0.16, metalness: 0.05 }),
  };
  let seed = 0;
  // A board, `metres` being how much of the surface one repeat of the texture covers.
  S.board = (parent, w, h, d, material, x, y, z, r = 0.006, metres = 0.9) => {
    const shape = r ? new RoundedBoxGeometry(w, h, d, r > 0.01 ? 2 : 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1)) : new THREE.BoxGeometry(w, h, d);
    return kit.add(parent, drape(shape, metres, seed++), material, x, y + h / 2, z);
  };
  return S;
}

// Gives every surface the same settings and textures, blank where it has none, so they all share one shader.
// Each extra shader costs a visitor's graphics driver up to a second on the first visit.
export function shareShader(scene, kit, effects) {
  const blank = (r, g, b) => {
    const t = kit.keep(new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1));
    t.needsUpdate = true;
    return t;
  };
  const white = blank(255, 255, 255);
  const flat = blank(128, 128, 255);
  scene.traverse((o) => {
    const m = o.material;
    if (!m?.isMeshStandardMaterial) return;
    o.geometry.deleteAttribute("tangent");
    m.shadowSide ??= m.side === THREE.DoubleSide ? THREE.DoubleSide : THREE.BackSide;
    m.side = THREE.DoubleSide;
    m.alphaTest = 0.5;
    m.map ??= white;
    m.normalMap ??= flat;
    m.roughnessMap ??= white;
    m.metalnessMap ??= white;
    m.aoMap = null;
    m.emissiveMap = null;
    // Leaves cut out of flat cards would cast the shade of the whole card.
    if (!m.transparent && !m.userData.cutout) effects.occluder(o);
    enrich(m, effects);
  });
}

const HEAD = /* glsl */ `
uniform highp sampler3D uNoise;
uniform sampler2D uShade, uMirror;
uniform float uShadeOn, uMirrorOn, uFloor, uLeaf;
uniform vec2 uSize;
uniform vec4 uGrain, uThin;
uniform mat3 normalMatrix;
uniform mat4 uMirrorAt;
varying vec3 vOwn, vRoom;
// Shade worked out at half size, taken only from neighbours at the same depth
float shadeHere(float depth) {
  vec2 at = gl_FragCoord.xy / uSize * vec2(textureSize(uShade, 0)) - 0.5;
  ivec2 low = ivec2(floor(at));
  vec2 f = fract(at);
  float sum = 0.0;
  float total = 0.0;
  for (int i = 0; i < 4; i++) {
    ivec2 o = ivec2(i & 1, i >> 1);
    vec2 s = texelFetch(uShade, clamp(low + o, ivec2(0), textureSize(uShade, 0) - 1), 0).rg;
    vec2 near = mix(1.0 - f, f, vec2(o));
    float w = near.x * near.y * max(0.0, 1.0 - abs(s.g - depth) / (0.05 * depth));
    sum += s.r * w;
    total += w;
  }
  return total > 0.02 ? sum / total : 1.0;
}`;

function enrich(m, { shared, softShadow }) {
  const { grain = m.map.isDataTexture ? PLAIN : NONE, thin = [1, 1, 1, 0], leaf = 0, floor = 0 } = m.userData;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, {
      uGrain: { value: new THREE.Vector4(...grain) },
      uThin: { value: new THREE.Vector4(...thin) },
      uLeaf: { value: leaf },
      uFloor: { value: floor },
    });
    shader.vertexShader = `varying vec3 vOwn, vRoom;\n${shader.vertexShader}`.replace(
      "#include <project_vertex>",
      `#include <project_vertex>
      vOwn = position;
      vRoom = (modelMatrix * vec4(transformed, 1.0)).xyz;`
    );
    const lights = withThrough(THREE.ShaderChunk.lights_fragment_begin, "thin")
      .replace(/getShadow\( directionalShadowMap\[ i \],[^:]*:/, "softShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, vDirectionalShadowCoord[ i ] ) :")
      .replace(
        "irradiance += getLightProbeGridIrradiance( probeWorldPos, probeWorldNormal );",
        `$&
        if ( thin.a > 0.0 ) irradiance += getLightProbeGridIrradiance( probeWorldPos, - probeWorldNormal ) * thin.rgb * thin.a * 0.6;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${HEAD}`)
      .replace("#include <shadowmap_pars_fragment>", `#include <shadowmap_pars_fragment>\n${softShadow}`)
      .replace("#include <lights_physical_pars_fragment>", `#include <lights_physical_pars_fragment>\n${THROUGH}`)
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        vec4 blotch = texture(uNoise, vOwn * 0.31);
        vec4 fine = texture(uNoise, vOwn * 2.7);
        diffuseColor.rgb *= 1.0 + uGrain.x * ((blotch.r - 0.5) * 1.6 + (fine.r - 0.5) * 0.6);`
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor * (1.0 + uGrain.y * ((blotch.r - 0.5) * 2.0 + (fine.r - 0.5))), 0.04 + uFloor * 0.38, 1.0);`
      )
      .replace(
        "#include <normal_fragment_maps>",
        `vec3 smoothNormal = normal;
        #include <normal_fragment_maps>
        vec3 slope = normalMatrix * ((fine.gba - 0.5) + (blotch.gba - 0.5) * 0.4);
        normal = normalize(normal - uGrain.z * (slope - normal * dot(slope, normal)));`
      )
      .replace(
        "#include <lights_fragment_begin>",
        `vec4 thin = uThin;
        thin.a *= mix(1.0, smoothstep(0.0, 0.06, diffuseColor.g - max(diffuseColor.r, diffuseColor.b)), uLeaf);
        ${lights}`
      )
      .replace(
        "#include <aomap_fragment>",
        `float shade = uShadeOn > 0.5 ? shadeHere(vViewPosition.z) : 1.0;
        if (uFloor * uMirrorOn > 0.5) {
          float facing = saturate(dot(smoothNormal, geometryViewDir));
          vec4 at = uMirrorAt * vec4(vRoom, 1.0);
          vec2 bend = (vec4(normal - smoothNormal, 0.0) * viewMatrix).xz;
          float phi = interleavedGradientNoise(gl_FragCoord.xy) * PI2;
          vec3 seen = vec3(0.0);
          for (int i = 0; i < 6; i++)
            seen += textureLod(uMirror, at.xy / at.w + bend * vec2(0.02, 0.05) + vogelDiskSample(i, 6, phi) * roughnessFactor * vec2(0.012, 0.03), 1.0 + roughnessFactor * 2.5).rgb;
          float bounce = 0.04 + 0.96 * pow(1.0 - facing, 5.0);
          reflectedLight.indirectSpecular = min(seen / 6.0, vec3(4.0)) * bounce * (1.0 - roughnessFactor * 0.45);
        }
        float hollow = shade * mix(1.0, texelRoughness.r, uGrain.w);
        // Light colours pass more of it on, so their corners stay brighter.
        reflectedLight.indirectDiffuse *= mix(vec3(hollow), vec3(1.0), diffuseColor.rgb * 0.35 * (1.0 - hollow));
        reflectedLight.indirectSpecular *= mix(1.0, hollow, 0.8);
        reflectedLight.directDiffuse *= mix(1.0, shade, 0.3);
        // Low sun would burn the varnish white.
        reflectedLight.directSpecular *= 1.0 - uFloor * 0.7;`
      );
  };
  m.customProgramCacheKey = () => "room";
}

// AgX for its soft highlights, with some depth and colour put back.
export function gradeColors() {
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
    "vec3 CustomToneMapping( vec3 color ) { return color; }",
    `vec3 CustomToneMapping( vec3 color ) {
      vec3 c = AgXToneMapping( color );
      c = pow( c, vec3( 1.18 ) );
      return clamp( mix( vec3( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) ), c, 1.14 ), 0.0, 1.0 );
    }`
  );
}
