// Blackpine, step 5 grey-box: the whole 1 km map at real scale. Terrain from terrain.js, forest over
// all of it, undergrowth streamed round the player, every site plan as grey blocks on its pad, and
// the restyled CC0 models where a plan names one. Physical light units; the look comes from look.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LOOK, LOOK_GLSL, LOOK_XR_TAIL } from './look.js';
import { heightAt, isClear, isBare, vegMask, waterLevelMap, slopeAt, buildTerrain, PADS, HALF, LAKE_LEVEL, CULVERTS, CULVERT_R } from './terrain.js';
import { BUILT, buildHollow } from './buildings.js';
import { HOLE_U } from './under.js';
import { CAVE_U, CAVE_GLSL, buildCaves } from './caves.js';
import { waterMaterial, waterPatch } from './water.js';
import { TRENCH_U, TRENCH_GLSL, buildTrenches } from './trench.js';
import { buildPaths } from './paths.js';
import { MAP } from './mapdata.js';
import { SITES, LANDMARKS } from './sites.js';
export { heightAt };
export const SIZE = HALF * 2;

// ---------- deterministic noise ----------
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rnd = mulberry(1337);
function h2(x, y) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = h2(xi, yi), b = h2(xi + 1, yi), c = h2(xi, yi + 1), d = h2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y) { let s = 0, a = .5, f = 1; for (let i = 0; i < 4; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= .5; } return s; }

// ---------- PSX vertex snap (screen-space grid, half the render lines) ----------
const SNAP = { value: new THREE.Vector2(320, 180) };
export function setSnapRes(w, h) { SNAP.value.set(w / 2, h / 2); }
export { psx };
// Wind sway: world wind (x, z, speed in m/s) and time, shared by every swaying material. Bending
// grows with height above the plant's base (cantilever), so a trunk and its crown move together.
export const SWAY = { uWind: { value: new THREE.Vector3() }, uTime: { value: 0 } };
// rain rings on standing water: in each ~0.4 m cell a drop lands at its own moment, its ring spreads and fades in ~0.8 s
const RIPPLE_GLSL = `float pdHash(vec2 c){ vec3 q = fract(vec3(mod(c, 289.).xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }   // exact at low GPU precision
float pdNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(pdHash(i), pdHash(i + vec2(1., 0.)), f.x), mix(pdHash(i + vec2(0., 1.)), pdHash(i + 1.), f.x), f.y); }
vec2 ripples(vec2 p, float t){
  vec2 c = floor(p), n = vec2(0.);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 cell = c + vec2(i, j); float h = pdHash(cell);
    float ph = fract(t * 1.3 + h * 7.1), r0 = ph * .55;
    vec2 d = p - cell - vec2(h, fract(h * 13.73)); float r = length(d);
    float ring = sin((r - r0) * 40.) * smoothstep(.09, 0., abs(r - r0)) * (1. - ph) * (1. - ph);
    n += d / max(r, 1e-3) * ring;
  }
  return n * .35;
}`;
const leaf = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize( normalize( vNormal ) + .4 * normalize( vViewPosition ) ); vec3 nonPerturbedNormal = normal;')
  .replace('#include <map_fragment>', `#include <map_fragment>
 { vec2 tx = vMapUv * vec2(textureSize(map, 0)); diffuseColor.a *= 1. + max(0., .5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx))))) * .25; }`); };
function psx(mat, sway = 0, flutter = 0, extra = null, key = '') {
  mat.onBeforeCompile = sh => {
    extra?.(sh);
    sh.uniforms.uSnap = SNAP; Object.assign(sh.uniforms, LOOK, SWAY);
    sh.fragmentShader = LOOK_GLSL + '\n' + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + LOOK_XR_TAIL);
    let vs = 'uniform vec2 uSnap; uniform float uXR; uniform vec3 uWind; uniform float uTime;\n' + sh.vertexShader;
    if (sway) vs = vs.replace('#include <begin_vertex>', `#include <begin_vertex>
 {
  #if defined(USE_BATCHING)
   mat3 R = mat3(batchingMatrix); vec2 wp = batchingMatrix[3].xz;
  #elif defined(USE_INSTANCING)
   mat3 R = mat3(instanceMatrix); vec2 wp = instanceMatrix[3].xz;
  #else
   mat3 R = mat3(modelMatrix); vec2 wp = modelMatrix[3].xz;
  #endif
  float h = max(0., position.y) * length(R[1]), s = uWind.z;
  float ph = uTime * (.55 + .15 * sin(wp.x * .13)) + wp.x * .21 + wp.y * .17;
  float bend = ${sway.toFixed(4)} * s * pow(h, 1.5) * (.65 + .35 * sin(ph));
  float fl = ${flutter.toFixed(4)} * s * length(position.xz) * sin(uTime * 7. + position.x * 9. + position.z * 7. + wp.x);
  vec3 dw = vec3(uWind.x, 0., uWind.y) / max(s, .01) * (bend + fl);
  transformed += transpose(R) * dw / max(dot(R[0], R[0]), 1e-4);
 }`);
    // vertex snap on screen only: in a headset it would make the world jitter against the head
    sh.vertexShader = vs.replace('#include <project_vertex>',
      '#include <project_vertex>\n if (uXR < .5 && gl_Position.w > .01) gl_Position.xy = floor(gl_Position.xy / gl_Position.w * uSnap + .5) / uSnap * gl_Position.w;');
  };
  mat.customProgramCacheKey = () => 'psx' + sway + '_' + flutter + key;
  return mat;
}

// ---------- textures ----------
const loader = new THREE.TextureLoader(), _tex = new Map();
// VR (a browser that can start a headset session): the scan sets as GPU-compressed KTX2 (UASTC, mips,
// tools/ktx2_scans.mjs), about a quarter of the texture memory and bandwidth of the JPGs. Loaded before the
// world is built; tex() then hands them out like the JPGs. ?ktx2=0 / ?ktx2=1 forces it.
export async function vrTextures(renderer) {
  const q = new URLSearchParams(location.search).get('ktx2');
  const vr = q ? q === '1' : await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false);
  if (!vr) return false;
  try {
    const names = await (await fetch('assets/tex/vr/index.json')).json();
    const kl = new KTX2Loader().setTranscoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/basis/').detectSupport(renderer);
    await Promise.all(names.map(async n => { const t = await kl.loadAsync(`assets/tex/vr/${n}.ktx2`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; _tex.set(`assets/tex/${n}.jpg`, t); }));
    kl.dispose(); return true;
  } catch (e) { console.warn('KTX2 textures unavailable, using JPG', e); _tex.clear(); return false; }
}
function tex(url, srgb = true) {   // one image per file on the GPU: later uses are clones sharing its source (own repeat / offset)
  let t = _tex.get(url);
  if (t) return t.clone();
  t = loader.load(url); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; _tex.set(url, t); return t;
}
// a scanned PBR surface (tools/prep_textures.py): colour, normal relief, roughness. Under a flashlight at a
// low angle the relief and the wet / dry sheen are what make ground, bark and concrete read as real.
export const pbrMat = (name, o = {}) => psx(pbr(name, o));   // a scanned PBR set as the game's material
const pbr = (name, o = {}) => new THREE.MeshStandardMaterial({ map: tex(`assets/tex/${name}_d.jpg`), normalMap: tex(`assets/tex/${name}_n.jpg`, false),
  roughnessMap: tex(`assets/tex/${name}_r.jpg`, false), metalness: 0, normalScale: new THREE.Vector2(o.n ?? 1, o.n ?? 1), color: o.color ?? 0xffffff, side: o.side ?? THREE.FrontSide });
// forest floor: rock shows through where the ground is steep (cliffs, the quarry, cuttings); a low-frequency
// tint from the same scan breaks up its 3 m repeat
const GROUND = { d: null, n: null, m: null, w: null };
// culverts: the scanned 1.94 m sections laid end to end; the ground inside each pipe is cut away (terrain shader) so its bore is open
export const RAIN_WET = { value: 0 };   // ground soaked by rain 0..1 (weather.js)
export const RAIN_NOW = { value: 0 }, RAIN_T = { value: 0 };   // rain falling now 0..1, and the ripples' clock
const CV_SEG = 5.66 * CULVERT_R / .969, cvN = c => Math.max(1, Math.round(c.len / CV_SEG));
const CV_U = { a: { value: Array.from({ length: 4 }, (_, i) => { const c = CULVERTS[i]; return c ? new THREE.Vector4(c.x, c.z, c.dx, c.dz) : new THREE.Vector4(); }) },
  b: { value: Array.from({ length: 4 }, (_, i) => { const c = CULVERTS[i]; return c ? new THREE.Vector4(c.y, cvN(c) * CV_SEG * .4975 + .3, CULVERT_R * .97, 0) : new THREE.Vector4(); }) } };
// rain on open ground, shared by the ground and the road surfaces. In: sampledDiffuseColor, gNrm, gRgh, wB (bare 0..1), rk (rock 0..1), dry (0 under a roof)
const RAIN_GLSL = ` // rain (weather.js): the ground soaks unevenly (open, bare and packed ground first, then the litter), wet soil and
 // stone go darker and satin, never mirror-like; standing water collects only on near-flat ground in the low patches,
 // first in the ruts and pits of bare ground, spreading as it keeps raining, with a wet dark rim; rain rings in it
 float fl = smoothstep(.975, .995, normalize(vWN).y), patchy = texture2D(map, vWXZ * .013 + .71).g;
 float soak = dry * smoothstep(.15 + .5 * patchy * (1. - wB), .65 + .35 * patchy * (1. - wB), uRainWet);   // bare ground first, duff and grass later
 float rw = soak * (1. - .35 * rk);
 float pit = .62 * pdNoise(vWXZ / 9.) + .38 * pdNoise(vWXZ / 2.7 + 17.), lev = (.17 + .13 * smoothstep(.35, 1., uRainWet)) - .1 * (1. - wB);   // dips in metres; the water level rises with the soaking (bare ground ~10 %, litter ~2 %)
 float pud = dry * fl * (1. - rk) * smoothstep(lev, lev - .012, pit) * smoothstep(.35, .6, uRainWet), rim = fl * (1. - rk) * smoothstep(lev + .04, lev, pit) * soak;
 sampledDiffuseColor.rgb *= 1. - .34 * rw - .1 * rim - .12 * pud;   // water in the pores darkens; a puddle is clear water over the dark mud
 gRgh = mix(gRgh, max(gRgh * .5, .36), rw); gRgh = mix(gRgh, .03, pud);
 vec2 rp = vec2(0.); if (pud > .01 && uRainNow > .02) rp = clamp(ripples(vWXZ * 2.6, uRipT) * uRainNow, -1., 1.);
 gNrm = mix(gNrm, vec3(.5 + rp * .5, 1.), pud);`;
const surfNormal = sh => {   // the surface maps' normal and roughness replaced by gNrm / gRgh (the chunks are still #includes here)
  sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv ).xyz', 'gNrm'))
    .replace('#include <roughnessmap_fragment>', THREE.ShaderChunk.roughnessmap_fragment.replace('texture2D( roughnessMap, vRoughnessMapUv )', 'vec4(gRgh)')); };
function roadWet(sh) {   // gravel and mud roads soak and puddle with the bare ground they lie on
  Object.assign(sh.uniforms, { uRainWet: RAIN_WET, uRainNow: RAIN_NOW, uRipT: RAIN_T });
  sh.vertexShader = 'varying vec3 vWN; varying vec2 vWXZ;\n' + sh.vertexShader.replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n vWN = normalize(mat3(modelMatrix) * objectNormal); vWXZ = (modelMatrix * vec4(position, 1.)).xz;');
  sh.fragmentShader = `varying vec3 vWN; varying vec2 vWXZ; uniform float uRainWet, uRainNow, uRipT;
${RIPPLE_GLSL}
` + sh.fragmentShader.replace('#include <map_fragment>', `float wB = 1., rk = 0., dry = 1.;
 vec4 sampledDiffuseColor = texture2D(map, vMapUv); vec3 gNrm = texture2D(normalMap, vNormalMapUv).xyz; float gRgh = texture2D(roughnessMap, vRoughnessMapUv).g;
${RAIN_GLSL}
 diffuseColor *= sampledDiffuseColor;`);
  surfNormal(sh);
}
function groundBlend(sh) {   // three layers by the vegetation mask (terrain.js vegMask): pine-needle duff under the trees, worn dry grass in clearings, the bare scan on roads, pads and shores; rock on steep ground
  sh.uniforms.gaD = { value: GROUND.d }; sh.uniforms.gaN = { value: GROUND.n }; sh.uniforms.vegM = { value: GROUND.m }; sh.uniforms.watL = { value: GROUND.w };
  sh.uniforms.uHole = HOLE_U;   // openings over bunker stairs and hatches (world rects)
  sh.uniforms.uCaveA = CAVE_U.a; sh.uniforms.uCaveB = CAVE_U.b;   // cave mouths cut in the quarry faces
  sh.uniforms.uCvA = CV_U.a; sh.uniforms.uCvB = CV_U.b; sh.uniforms.uTrS = TRENCH_U; sh.uniforms.uRainWet = RAIN_WET; sh.uniforms.uRainNow = RAIN_NOW; sh.uniforms.uRipT = RAIN_T;
  sh.vertexShader = 'uniform sampler2D vegM, watL; varying vec3 vWN; varying vec2 vWXZ; varying float vVeg, vRoof, vWY, vWet;\n' + sh.vertexShader.replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n vWN = normalize(mat3(modelMatrix) * objectNormal); vec4 wp4 = modelMatrix * vec4(position, 1.); vWXZ = wp4.xz; vWY = wp4.y; vec2 vm2 = texture2D(vegM, (vWXZ + 500.) / 1000.).rg; vVeg = vm2.r; vRoof = vm2.g; vWet = texture2D(watL, (vWXZ + 500.) / 1000.).r - vWY;');   // vWet: water level over this point (linear over a triangle: exact per pixel)
  sh.fragmentShader = `varying vec3 vWN; varying vec2 vWXZ; varying float vVeg, vRoof, vWY, vWet; uniform sampler2D gaD, gaN; uniform vec4 uHole[8], uCvA[4], uCvB[4]; uniform float uRainWet, uRainNow, uRipT;
${RIPPLE_GLSL}
${CAVE_GLSL}
${TRENCH_GLSL}
bool inCulvert(vec3 p) { for (int i = 0; i < 4; i++) { if (uCvB[i].z < .1) continue; vec2 d = p.xz - uCvA[i].xy; if (abs(dot(d, uCvA[i].zw)) > uCvB[i].y) continue;
  float b = d.x * uCvA[i].w - d.y * uCvA[i].z, v = p.y - uCvB[i].x; if (b * b + v * v < uCvB[i].z * uCvB[i].z) return true; } return false; }
// atlas tiles (tools/make_ground_atlas.py): k = 0 turf, 1 duff, 2 rock; 1024 px each with 64 px wrapped margins; the footprint capped at the margin
vec2 gaUv(vec2 uv, float k) { return vec2((fract(uv.x) * 1024. + 64. + k * 1152.) / 3456., uv.y); }
vec4 gaG(vec2 uv) { vec2 gx = dFdx(uv), gy = dFdy(uv); float l = max(length(gx), length(gy)); if (l > .06) { gx *= .06 / l; gy *= .06 / l; } return vec4(gx, gy) * vec4(1024. / 3456., 1., 1024. / 3456., 1.); }
vec4 gaSG(sampler2D t, vec2 uv, float k, vec4 g) { return textureGrad(t, gaUv(uv, k), g.xy, g.zw); }   // gradients taken outside any branch
vec4 gaS(sampler2D t, vec2 uv, float k) { return gaSG(t, uv, k, gaG(uv)); }
vec3 gaN3(vec4 n, out float r) { r = n.b; vec2 xy = n.rg * 2. - 1.; return vec3(n.rg, sqrt(max(0., 1. - dot(xy, xy))) * .5 + .5); }
vec3 gaNrm(vec2 uv, float k, out float r) { return gaN3(gaS(gaN, uv, k), r); }
` + sh.fragmentShader
    .replace('#include <map_fragment>', `for (int i = 0; i < 8; i++) if (vWXZ.x > uHole[i].x && vWXZ.x < uHole[i].z && vWXZ.y > uHole[i].y && vWXZ.y < uHole[i].w) discard;
 if (inCave(vec3(vWXZ.x, vWY, vWXZ.y)) || inCulvert(vec3(vWXZ.x, vWY, vWXZ.y)) || inTrench(vWXZ)) discard;
 float rk = smoothstep(.8, .6, normalize(vWN).y), gn = texture2D(map, vMapUv * .061 + .37).g;
 float vm = vVeg + (gn - .5) * .35 + (texture2D(map, vMapUv * .23).r - .5) * .15;   // ragged edges, not the 2 m mask cells
 float wB = smoothstep(.62, .82, vm), wD = 1. - smoothstep(.16, .36, vm), wT = 1. - wB - wD;
 vec2 uT = vMapUv * 1.4, uR = vMapUv * .5; float rT, rD, rR;
 vec3 nT = gaNrm(uT, 0., rT), nD = gaNrm(vMapUv, 1., rD), nR = vec3(.5, .5, 1.); rR = .5; vec3 cR = vec3(0.);
 // rock: projected from the side it faces (triplanar), not smeared down a cliff from above; only fetched where there is rock
 vec3 aw = pow(abs(normalize(vWN)), vec3(4.)); aw /= aw.x + aw.y + aw.z;
 vec2 uX = vec2(vWXZ.y, -vWY) / 6., uZ = vec2(vWXZ.x, -vWY) / 6.; vec4 gR = gaG(uR), gX = gaG(uX), gZ = gaG(uZ);
 if (rk > .002) { float r1, r2, r3;
   nR = gaN3(gaSG(gaN, uR, 2., gR), r1) * aw.y + gaN3(gaSG(gaN, uX, 2., gX), r2) * aw.x + gaN3(gaSG(gaN, uZ, 2., gZ), r3) * aw.z; rR = r1 * aw.y + r2 * aw.x + r3 * aw.z;
   cR = gaSG(gaD, uR, 2., gR).rgb * aw.y + gaSG(gaD, uX, 2., gX).rgb * aw.x + gaSG(gaD, uZ, 2., gZ).rgb * aw.z; }
 vec3 gNrm = mix(texture2D(normalMap, vMapUv).xyz * wB + nT * wT + nD * wD, nR, rk);
 float gRgh = mix(texture2D(roughnessMap, vMapUv).g * wB + rT * wT + rD * wD, rR, rk);
 vec4 sampledDiffuseColor = vec4(mix(texture2D(map, vMapUv).rgb * wB + gaS(gaD, uT, 0.).rgb * wT + gaS(gaD, vMapUv, 1.).rgb * wD, cR, rk), 1.);
 sampledDiffuseColor.rgb *= .78 + .44 * gn;
 float gWet = vWet > -50. ? smoothstep(-.5, -.04, vWet + (gn - .5) * .18) : 0.;   // the bank soaked to ~0.4 m over the water, ragged; under it all wet
 sampledDiffuseColor.rgb *= 1. - .48 * gWet; gRgh = mix(gRgh, gRgh * .3, gWet);   // water fills the pores: darker, glossy
 float dry = 1. - smoothstep(.3, .7, vRoof);   // under a roof no rain falls
${RAIN_GLSL}
 diffuseColor *= sampledDiffuseColor;`);
  surfNormal(sh);
}
// Weathering for everything built in code: walls are never one clean colour. Mud splashed up the base
// (ragged, ~0.4-0.8 m), dark rain streaks running down, and broad uneven grime, all in world space so
// no two walls repeat. aH = height above the building's own base (set in builtStructures).
function weather(sh) {
  sh.vertexShader = 'attribute float aH; varying float vH; varying vec3 vWP;\n' + sh.vertexShader
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n vH = aH; vWP = (modelMatrix * vec4(transformed, 1.)).xyz;');
  sh.fragmentShader = `varying float vH; varying vec3 vWP;
float wHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(wHash(i), wHash(i + vec2(1, 0)), f.x), mix(wHash(i + vec2(0, 1)), wHash(i + 1.), f.x), f.y); }
` + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
 { float along = vWP.x * .71 + vWP.z * .7;
   float splash = 1. - smoothstep(.05, .45 + .35 * wNoise(vec2(along * 2.3, 0.)), vH);
   float streak = smoothstep(.62, .92, wNoise(vec2(along * 3.7, vWP.y * .18))) * smoothstep(.2, 1.2, vH);
   float grime = .8 + .3 * wNoise(vec2(along * .35, vWP.y * .45)) + .1 * wNoise(vWP.xz * 1.9);
   diffuseColor.rgb *= grime * (1. - .5 * splash) * (1. - .3 * streak); }`);
}
// Alpha cards drawn at high resolution (the scan's twig sheet has no alpha). Fine strokes so a spray
// held up to the face still reads as hundreds of needles, not blocks.
function cardTex(w, h, seed, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  draw(g, mulberry(seed));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const line = (g, x0, y0, x1, y1, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
// spruce / pine spray: stem along x (0 = attached end), side twigs, dense short needles
function needleTex(light) {
  return cardTex(512, 256, light ? 9 : 4, (g, r) => {
    const shade = () => { const k = light ? 70 + r() * 55 : 34 + r() * 48; return `rgb(${k * .72 | 0},${k | 0},${k * .6 | 0})`; };
    const twig = (x0, y0, x1, y1, n, len, w) => {
      line(g, x0, y0, x1, y1, '#2b2117', w);
      for (let i = 0; i < n; i++) {
        const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, l = len * (1 - t * .55) * (.8 + r() * .4);
        for (const sd of [-1, 1]) for (const k of [.35, .75]) line(g, x, y, x + l * k + r() * 3, y + sd * l * (.55 + r() * .45), shade(), 1.1);
      }
    };
    twig(0, 128, 500, 132, 140, 26, 3.5);
    for (let k = 0; k < 18; k++) {
      const x = 16 + k * 26 + r() * 10, sd = k % 2 ? 1 : -1, ex = x + 60 + r() * 50, ey = 128 + sd * (60 + r() * 50) * (1 - k / 26);
      twig(x, 128 + sd * 4, ex, ey, 40, 16, 1.8);
    }
  });
}
// bracken / fern frond: rachis along y (0 = base), pinnae with pinnules
const fernTex = () => cardTex(256, 512, 21, (g, r) => {
  line(g, 128, 512, 128, 6, '#3a3a22', 3);
  for (let i = 0; i < 34; i++) {
    const y = 470 - i * 13.5, L = 110 * Math.sin(Math.PI * Math.min(1, (i + 2) / 34)) + 6;
    for (const sd of [-1, 1]) {
      const ex = 128 + sd * L, ey = y - 18;
      line(g, 128, y, ex, ey, '#3f4a24', 1.6);
      for (let k = 1; k < 9; k++) { const t = k / 9, x = 128 + sd * L * t, yy = y - 18 * t, pl = 9 * (1 - t * .6); const v = 60 + r() * 50;
        g.fillStyle = `rgb(${v * .75 | 0},${v | 0},${v * .5 | 0})`; g.beginPath(); g.ellipse(x, yy - pl * .4, pl * .45, pl, sd * .5, 0, 7); g.fill(); }
    }
  }
});
// grass tuft: thin tapering blades
const grassTex = () => cardTex(256, 256, 33, (g, r) => {
  for (let i = 0; i < 70; i++) {
    const x = 128 + (r() - .5) * 180, h = 90 + r() * 160, lean = (r() - .5) * 90, v = 70 + r() * 70;
    g.strokeStyle = `rgb(${v * .8 | 0},${v | 0},${v * .55 | 0})`; g.lineWidth = 2.2 + r() * 1.5;
    g.beginPath(); g.moveTo(x, 256); g.quadraticCurveTo(x + lean * .3, 256 - h * .6, x + lean, 256 - h); g.stroke();
  }
});

// ---------- tree geometry (real proportions, PSX budget) ----------
// Norway spruce: conical crown from ~15 % of height, drooping branches. Scots pine: tall clean
// trunk, flat crown in the top third. Dead snag: trunk and a few bare stubs.
function card(pos, uv, idx, base, dir, up, len, width, droop) {
  // a branch card bent in two segments: trunk -> mid -> tip, dropping by droop
  const side = new THREE.Vector3().crossVectors(dir, up).normalize().multiplyScalar(width / 2);
  const pts = [0, .5, 1].map(t => base.clone().addScaledVector(dir, len * t).addScaledVector(up, -droop * t * t * len));
  const i0 = pos.length / 3;
  pts.forEach((p, k) => {
    const w = k === 0 ? .35 : 1;
    pos.push(p.x - side.x * w, p.y - side.y * w, p.z - side.z * w, p.x + side.x * w, p.y + side.y * w, p.z + side.z * w);
    uv.push(k / 2, 0, k / 2, 1);
  });
  for (let k = 0; k < 2; k++) { const a = i0 + k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
}
function crownGeo(kind, h, seed) {
  const r = mulberry(seed), pos = [], uv = [], idx = [], up = new THREE.Vector3(0, 1, 0);
  if (kind === 'spruce') {
    // branches at random heights and angles (no whorl rings), denser low, shorter up top
    const base = h * .14, crownR = h * .2, H = h - base, n = Math.round(H / .55 * 9);
    for (let i = 0; i < n; i++) {
      const t = (i + r()) / n, y = base + H * t, L = crownR * Math.pow(1 - t, .95) * (.7 + r() * .5) + .25;
      const ang = r() * Math.PI * 2, dir = new THREE.Vector3(Math.cos(ang), -.08 + (r() - .5) * .2, Math.sin(ang)).normalize();
      card(pos, uv, idx, new THREE.Vector3(0, y, 0), dir, up, L, L * .85 + .3, .3 + r() * .4);
    }
    card(pos, uv, idx, new THREE.Vector3(0, h - .6, 0), up.clone(), new THREE.Vector3(1, 0, 0), .9, .35, 0);
    // inner needle mass: short cards close to the trunk at random heights hide it like real dense spruce
    for (let i = 0; i < 40; i++) {
      const t = r() * .9, ang = r() * Math.PI * 2, L = crownR * .55 * (1 - t) + .3;
      card(pos, uv, idx, new THREE.Vector3(0, base + H * t, 0), new THREE.Vector3(Math.cos(ang), (r() - .5) * .6, Math.sin(ang)).normalize(), up, L, L * .9, .2);
    }
  } else if (kind === 'pine') {
    const base = h * .66, n = 9;
    for (let w = 0; w < n; w++) {
      const t = w / n, y = base + (h - base) * t * .92, L = h * .13 * (1 - t * .6) + .4;
      for (let j = 0; j < 6; j++) {
        const a = (j / 4 + w * .29 + r() * .2) * Math.PI * 2, dir = new THREE.Vector3(Math.cos(a), .18, Math.sin(a)).normalize();
        card(pos, uv, idx, new THREE.Vector3(0, y, 0), dir, up, L, L * .8, .05);
      }
    }
  } else { // snag: bare stubs, uses the card texture's stem only at small width
    for (let w = 0; w < 7; w++) {
      const y = h * (.35 + .6 * r()), a = r() * Math.PI * 2;
      card(pos, uv, idx, new THREE.Vector3(0, y, 0), new THREE.Vector3(Math.cos(a), .1, Math.sin(a)).normalize(), up, .6 + r(), .12, .1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // foliage lit as a volume: normals point out from the trunk axis, not per card
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3(p.getX(i), (p.getY(i) - h * .6) * .5, p.getZ(i)).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
// one small spray quad: centred at c, long axis a, tilted by roll about a
const _side = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion();
function spray(pos, uv, idx, c, a, len, wid, roll) {
  _side.crossVectors(a, _up); if (_side.lengthSq() < 1e-4) _side.set(1, 0, 0); _side.normalize();
  _side.applyQuaternion(_q.setFromAxisAngle(a, roll)).multiplyScalar(wid / 2);
  const i0 = pos.length / 3, hx = a.x * len / 2, hy = a.y * len / 2, hz = a.z * len / 2;
  pos.push(c.x - hx - _side.x, c.y - hy - _side.y, c.z - hz - _side.z, c.x - hx + _side.x, c.y - hy + _side.y, c.z - hz + _side.z,
           c.x + hx - _side.x, c.y + hy - _side.y, c.z + hz - _side.z, c.x + hx + _side.x, c.y + hy + _side.y, c.z + hz + _side.z);
  uv.push(0, 0, 0, 1, 1, 0, 1, 1); idx.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
}
function crownDetailGeo(kind, h, seed) {
  const r = mulberry(seed), pos = [], uv = [], idx = [], c = new THREE.Vector3(), a = new THREE.Vector3();
  const branch = (y, ang, L, droop, up, nSpray, sz) => {
    for (let k = 0; k < nSpray; k++) {
      const t = .25 + .75 * (k + r() * .5) / nSpray, rad = L * t;
      c.set(Math.cos(ang) * rad, y + up * rad - droop * t * t * L, Math.sin(ang) * rad);
      const yaw = ang + (r() - .5) * .9, dip = -droop * t * 1.2 + up + (r() - .5) * .5;
      a.set(Math.cos(yaw), dip, Math.sin(yaw)).normalize();
      spray(pos, uv, idx, c, a, sz * (1.1 - t * .4), sz * .62, (r() - .5) * 1.6);
    }
  };
  if (kind === 'spruce') {
    // every branch at its own height and angle with its own length: no whorl rings up the trunk
    const base = h * .14, crownR = h * .2, H = h - base, n = Math.round(H / .3 * 7);
    for (let i = 0; i < n; i++) {
      const t = (i + r()) / n, L = crownR * Math.pow(1 - t, .95) * (.7 + r() * .5) + .25;
      branch(base + H * t, r() * Math.PI * 2, L, .35 + r() * .45, -.15 + r() * .1, Math.max(2, Math.round(L / .45)), .7 + L * .18);
    }
    for (let k = 0; k < 4; k++) { c.set(0, h - .4 - k * .3, 0); a.set((r() - .5) * .3, 1, (r() - .5) * .3).normalize(); spray(pos, uv, idx, c, a, .9, .35, k * .8); }
    // inner needle mass on grown trees: loose sprays near the trunk at random heights and tilts
    if (h > 6) for (let i = 0; i < 380; i++) {
      const t = r() * .92, ang = r() * Math.PI * 2, rad = (crownR * .6 * (1 - t) + .15) * (.25 + .75 * Math.sqrt(r()));
      c.set(Math.cos(ang) * rad, base + H * t, Math.sin(ang) * rad);
      a.set(Math.cos(ang + (r() - .5) * 2), (r() - .5) * 1.4, Math.sin(ang + (r() - .5) * 2)).normalize();
      spray(pos, uv, idx, c, a, .9 + r() * .5, .6, (r() - .5) * 3);
    }
  } else if (kind === 'pine') {
    const base = h * .66;
    for (let i = 0, n = 70; i < n; i++) {
      const t = (i + r()) / n, L = (h * .13 * (1 - t * .6) + .4) * (.7 + r() * .5);
      branch(base + (h - base) * t * .92, r() * Math.PI * 2, L, .02 + r() * .1, .15 + r() * .2, Math.max(3, Math.round(L / .35)), .8);
    }
  } else {
    for (let w = 0; w < 9; w++) branch(h * (.35 + .6 * r()), r() * 6.28, .7 + r(), .1, .1, 2, .35);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const p = g.attributes.position, nrm = new Float32Array(p.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.set(p.getX(i), (p.getY(i) - h * .6) * .5, p.getZ(i)).normalize(); nrm.set([v.x, v.y, v.z], i * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  return g;
}
// fern: arched fronds radiating from the crown
function fernGeo(seed) {
  const r = mulberry(seed), pos = [], uv = [], idx = [];
  for (let f = 0; f < 8; f++) {
    const ang = f / 8 * 6.28 + r() * .4, L = .7 + r() * .4, lean = .55 + r() * .35, ca = Math.cos(ang), sa = Math.sin(ang);
    const sx = -sa * .2, sz = ca * .2, i0 = pos.length / 3;
    for (let k = 0; k <= 3; k++) {   // 3 segments arching out and down
      const t = k / 3, d = L * Math.sin(lean) * t, y = L * Math.cos(lean) * t * (1 - t * .5);
      pos.push(ca * d - sx, y, sa * d - sz, ca * d + sx, y, sa * d + sz); uv.push(0, t, 1, t);
    }
    for (let k = 0; k < 3; k++) { const a = i0 + k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return g;
}
// grass tuft: three crossed cards
function grassGeo() {
  const pos = [], uv = [], idx = [];
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI / 3, ca = Math.cos(a) * .25, sa = Math.sin(a) * .25, i0 = pos.length / 3;
    pos.push(-ca, 0, -sa, ca, 0, sa, -ca, .45, -sa, ca, .45, sa); uv.push(0, 0, 1, 0, 0, 1, 1, 1); idx.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); return g;
}
function trunkGeo(kind, h) {
  const r0 = kind === 'pine' ? h * .0085 : h * .0095;   // a 20 m spruce is ~0.35 m through at breast height
  const g = new THREE.CylinderGeometry(r0 * .15, r0, h, 9, 6, true); g.translate(0, h / 2, 0);
  const uv = g.attributes.uv, p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    uv.setY(i, uv.getY(i) * h / 1.6);
    const y = p.getY(i); if (y < h * .2) { const f = 1 + .45 * Math.pow(1 - y / (h * .2), 2); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } // root flare
  }
  g.computeVertexNormals();
  return g;
}

export function buildWorld(scene) {
  const mats = {};
  Object.assign(GROUND, { d: tex('assets/tex/groundatlas_d.jpg'), n: tex('assets/tex/groundatlas_n.jpg', false), m: vegMask(), w: waterLevelMap() });
  mats.ground = psx(pbr('ground', { color: 0x9a9a9a, n: 1.3 }), 0, 0, groundBlend, 'ground');
  mats.road = psx(pbr('gravel', { color: 0xa09c94, n: 1.2 }), 0, 0, roadWet, 'roadwet');
  mats.track = psx(pbr('mud', { color: 0xc8c2ba, n: 1.2 }), 0, 0, roadWet, 'roadwet');
  for (const m of [mats.road, mats.track]) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });   // the surface wins where a ground fold comes within a few cm
  mats.water = psx(waterMaterial(), 0, 0, waterPatch(false), 'water');   // lake and pools: wind ripples (water.js)
  mats.stream = psx(waterMaterial(), 0, 0, waterPatch(true), 'stream');   // the creek: ripples carried by the current
  mats.bark = psx(pbr('bark', { n: 1.4 }), .0011);
  mats.litter = psx(pbr('bark', { n: 1.4 }));   // twigs and logs on the ground: no sway
  mats.logs = psx(pbr('planks', { color: 0x9a948c, n: 1.5 }));   // weathered round logs, grain along each log
  mats.planks = psx(pbr('planks', { color: 0x8c867e, n: 1.3 }));
  mats.iron = psx(pbr('iron', { color: 0xb8b0a8, n: 1.4 }));   // rusty corrugated roofing
  mats.metal = psx(pbr('metal', { color: 0x7c9068, n: 1.3 }));   // olive army paint gone to rust
  mats.slab = psx(pbr('slab', { color: 0xa8a6a2, n: 1.2 }));   // worn concrete floors
  mats.concrete = psx(pbr('concrete', { color: 0x7e7c78, n: 1.3 }));   // cast concrete walls, plinths, roofs
  mats.brick = psx(pbr('brick', { color: 0xb0a8a0, n: 1.4 }));
  mats.steel = psx(pbr('steel', { color: 0x8a8884, n: 1.2 }));   // structural steel, painted grey and rusting through
  mats.cladding = psx(pbr('cladding', { color: 0x9a9894, n: 1.5, side: THREE.DoubleSide }));   // ribbed steel wall and roof sheets
  mats.hull = psx(pbr('steel', { color: 0x4e4c48, n: 1.1, side: THREE.DoubleSide }));   // aircraft skin, burnt: soot over bare aluminium
  mats.chain = psx(new THREE.MeshStandardMaterial({ map: chainTex(), alphaTest: .5, side: THREE.DoubleSide, metalness: .5, roughness: .55 }));
  mats.rubber = psx(new THREE.MeshStandardMaterial({ color: 0x161616, roughness: .92 }));   // tyres, chassis steel, dark glass
  mats.canvas = psx(pbr('canvas', { color: 0x6f7452, n: 1.2, side: THREE.DoubleSide }));   // army canvas
  mats.needles = psx(new THREE.MeshLambertMaterial({ map: needleTex(false), alphaTest: .42, alphaToCoverage: true, side: THREE.DoubleSide }), .0011, .002, leaf, 'leaf');
  mats.fern = psx(new THREE.MeshLambertMaterial({ map: fernTex(), alphaTest: .45, alphaToCoverage: true, side: THREE.DoubleSide }), .012, .02, leaf, 'leaf');
  mats.grass = psx(new THREE.MeshLambertMaterial({ map: grassTex(), color: 0xaeac9a, alphaTest: .45, alphaToCoverage: true, side: THREE.DoubleSide }), .03, .03, leaf, 'leaf');

  buildTerrain(scene, mats);
  const solids = [];   // building meshes: walls and floors for the player's ray collision
  builtStructures(scene, mats, solids);
  builtPaths(scene, mats, solids);
  loadModels(scene, solids);
  chipPiles(scene, solids);
  burnScars(scene);
  buildCaves(scene, solids, pbrMat);
  buildTrenches(scene, solids, pbrMat, mats.ground);

  // tree trunks as circles in an 8 m hash grid (collision, flashlight beam, lines of sight)
  const GRID = 8, cellsOf = new Map(), colliders = [];
  const key = (i, j) => i * 4096 + j;
  const addCollider = c => { colliders.push(c); const k = key(Math.floor(c.x / GRID), Math.floor(c.z / GRID)); (cellsOf.get(k) || cellsOf.set(k, []).get(k)).push(c); };
  function treesNear(x, z, r, out) {
    out.length = 0;
    for (let i = Math.floor((x - r) / GRID); i <= Math.floor((x + r) / GRID); i++) for (let j = Math.floor((z - r) / GRID); j <= Math.floor((z + r) / GRID); j++) { const l = cellsOf.get(key(i, j)); if (l) for (const c of l) out.push(c); }
    return out;
  }

  // fallen trunks as capsules (two axis ends, radius) in the same kind of grid, under every cell they cross: stepped over (main.js floorAt), stop rounds (weapons.js)
  const logCells = new Map(), gridOf = v => Math.floor(v / GRID);
  const addLog = l => { const n = Math.ceil(Math.hypot(l.bx - l.ax, l.bz - l.az) * 2); for (let i = 0, last = -1; i <= n; i++) { const t = i / n, k = key(gridOf(l.ax + (l.bx - l.ax) * t), gridOf(l.az + (l.bz - l.az) * t)); if (k !== last) { const c = logCells.get(k) || logCells.set(k, []).get(k); if (!c.includes(l)) c.push(l); last = k; } } };
  function logsNear(x, z, r, out) {   // a log lying across cells may come twice
    out.length = 0;
    for (let i = gridOf(x - r); i <= gridOf(x + r); i++) for (let j = gridOf(z - r); j <= gridOf(z + r); j++) { const l = logCells.get(key(i, j)); if (l) for (const c of l) out.push(c); }
    return out;
  }

  // trees: boreal density over the whole map; not in clearings, on roads, in water or on cliffs; glades by noise
  const kinds = [['spruce', .58], ['pine', .32], ['snag', .1]];
  const variants = {}, placed = {};
  for (const [k] of kinds) for (let v = 0; v < 2; v++) {
    const h = k === 'pine' ? 22 : k === 'spruce' ? 20 : 14;
    variants[k + v] = { trunk: trunkGeo(k, h), crown: crownGeo(k, h, 11 + v * 7 + k.length), detail: crownDetailGeo(k, h, 11 + v * 7 + k.length), h }; placed[k + v] = [];
  }
  // the crash's approach (sites.js 'snapped trees'): the plane came in low over the forest, its 38 m wings
  // clipping the trees; the further from the wreck, the higher they broke. Snapped trunks keep standing with a
  // splintered top, the tops lie thrown forward along the flight line.
  const snapLines = MAP.areas.flatMap(A => (SITES[A.id]?.items || []).filter(it => it.k === 'track' && /^snapped/.test(it.n)).map(it => it.pts.map(([x, z]) => [A.x + x, A.z + z])));
  const snapped = [];
  function snapOf(x, z) {   // { m: break height, dx, dz: flight direction } for a tree under the wings
    for (const L of snapLines) { const [a, b] = [L[0], L[L.length - 1]], ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez);
      const t = ((x - a[0]) * ex + (z - a[1]) * ez) / (l * l), side = Math.abs((x - a[0]) * ez - (z - a[1]) * ex) / l;
      if (t < -.6 || t > 1 || side > 13 - 5 * Math.max(0, -t)) continue;   // the fuselage and inner wings: the outer wings only lopped tops
      return { m: 1.3 + 4.5 * THREE.MathUtils.clamp(.4 - t, 0, 1) + side * .08, dx: ex / l, dz: ez / l };   // break height (m): lower toward the wreck
    }
    return null;
  }
  const cell = 4.2;
  for (let gx = -HALF + 2; gx < HALF - 2; gx += cell) for (let gz = -HALF + 2; gz < HALF - 2; gz += cell) {
    if (rnd() < .42) continue;
    const x = gx + rnd() * cell, z = gz + rnd() * cell;
    if (isClear(x, z) || slopeAt(x, z) > 1.1 || fbm(x * .03 + 50, z * .03) < .32) continue;
    let u = rnd(), k = 'spruce'; for (const [kk, w] of kinds) { if (u < w) { k = kk; break; } u -= w; }
    const vk = k + (rnd() < .5 ? 0 : 1), s = .55 + rnd() * .6, sn = snapOf(x, z);
    if (sn) { snapped.push([vk, x, heightAt(x, z) - .2, z, s, rnd() * Math.PI * 2, sn]); addCollider({ x, z, r: variants[vk].h * s * .0095 + .04, cr: 0, cb: 99 }); continue; }   // the stump still blocks
    placed[vk].push([x, heightAt(x, z) - .2, z, s, rnd() * Math.PI * 2]);
    const h = variants[vk].h * s;   // trunk; crown radius and the height its lowest branches start (for building next to it)
    addCollider({ x, z, r: h * .0095 + .04, cr: k === 'spruce' ? h * .2 : k === 'pine' ? h * .13 : 0, cb: k === 'spruce' ? h * .14 : h * .66 });
  }
  const _e = new THREE.Euler(), _q2 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3(), yAx = new THREE.Vector3(0, 1, 0);
  // Every tree, sapling, fern, grass tuft, twig and log is one instance of a BatchedMesh: one draw call per
  // material, instances outside the view skipped per frame, instances beyond the fog switched off.
  const batch = (geos, mat, maxInst, sort = true) => {
    let nv = 0, ni = 0; for (const g of geos) { nv += g.attributes.position.count; ni += g.index ? g.index.count : 0; }
    const bm = new THREE.BatchedMesh(maxInst, nv, ni, mat); bm.sortObjects = sort;
    const ids = geos.map(g => bm.addGeometry(g)); scene.add(bm); return { bm, ids };
  };
  const keys = Object.keys(variants).filter(k => placed[k].length), sap = crownDetailGeo('spruce', 2.2, 99);
  const nTrees = keys.reduce((n, k) => n + placed[k].length, 0);
  const saps = [];
  for (let i = 0; i < 9000; i++) { const x = (rnd() - .5) * (HALF * 2 - 6), z = (rnd() - .5) * (HALF * 2 - 6); if (!isClear(x, z) && slopeAt(x, z) < .8) saps.push([x, z, .4 + rnd() * .6, rnd() * 6.28]); }
  const trunks = batch(keys.map(k => variants[k].trunk), mats.bark, nTrees);
  const crowns = batch([...keys.flatMap(k => [variants[k].detail, variants[k].crown]), sap], mats.needles, nTrees + saps.length);
  const items = [];   // { x, z, bm, inst, near, far, trunk, cur, vis, max }
  keys.forEach((vk, ki) => placed[vk].forEach(([x, y, z, s, a], i) => {
    q.setFromAxisAngle(yAx, a); m4.compose(pv.set(x, y, z), q, sv.set(s, s * (.9 + (i % 5) * .05), s));
    const trunk = trunks.bm.addInstance(trunks.ids[ki]); trunks.bm.setMatrixAt(trunk, m4);
    const inst = crowns.bm.addInstance(crowns.ids[ki * 2 + 1]); crowns.bm.setMatrixAt(inst, m4);
    items.push({ x, z, inst, trunk, near: crowns.ids[ki * 2], far: crowns.ids[ki * 2 + 1], cur: crowns.ids[ki * 2 + 1], vis: true, max: 170 });
  }));
  // snapped trees: the stump is the trunk cut at the break; the broken-off rest lies beyond it along the flight
  // line, its butt end on the ground, rolled a little; a splintered crown of shards on each stump
  const splG = (() => { const g = new THREE.CylinderGeometry(1, 1, 1, 9, 1, true), p = g.attributes.position; let r = 9;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { r = (r * 16807) % 2147483647; p.setY(i, .5 + (r % 1000) / 1000 * 1.6); p.setX(i, p.getX(i) * .55); p.setZ(i, p.getZ(i) * .55); }
    g.translate(0, .5, 0); g.computeVertexNormals(); return g; })();
  const nSnap = snapped.length, trunksS = nSnap && batch([...keys.map(k => variants[k].trunk), splG], mats.bark, nSnap * 3), crownsS = nSnap && batch(keys.map(k => variants[k].detail), mats.needles, nSnap);
  for (const [vk, x, y, z, s, a, sn] of snapped) {
    const ki = keys.indexOf(vk), H = variants[vk].h * s, hb = Math.min(sn.m, H * .45), r0 = H * .0095; sn.h = hb / H;
    if (ki < 0) continue;
    // stump: the trunk scaled down to the break (its taper is a little steep; nobody measures a broken spruce)
    q.setFromAxisAngle(yAx, a); m4.compose(pv.set(x, y, z), q, sv.set(s, s * sn.h, s)); trunksS.bm.setMatrixAt(trunksS.bm.addInstance(trunksS.ids[ki]), m4);
    m4.compose(pv.set(x, y + hb - .05, z), q, sv.set(r0 * (1 - sn.h * .8), .25 + sn.h * .2, r0 * (1 - sn.h * .8))); trunksS.bm.setMatrixAt(trunksS.bm.addInstance(trunksS.ids[keys.length]), m4);
    // the broken-off rest: a whole tree of that height lying along the flight line, butt 1-3 m past the stump
    const Lr = H - hb, sr = Lr / variants[vk].h, fx = x + sn.dx * (1 + hb * .25), fz = z + sn.dz * (1 + hb * .25), yaw = Math.atan2(sn.dx, sn.dz) + (a - Math.PI) * .12;
    const tx = fx + Math.sin(yaw) * Lr, tz = fz + Math.cos(yaw) * Lr, y0 = heightAt(fx, fz), y1 = heightAt(tx, tz);
    q.setFromEuler(_e.set(Math.PI / 2 - Math.atan2(y1 - y0, Lr), yaw, 0, 'YXZ')).multiply(_q2.setFromAxisAngle(yAx, a));   // laid along the line, rolled about its own axis
    m4.compose(pv.set(fx, y0 + r0 * .6, fz), q, sv.set(sr, sr, sr));
    trunksS.bm.setMatrixAt(trunksS.bm.addInstance(trunksS.ids[ki]), m4); crownsS.bm.setMatrixAt(crownsS.bm.addInstance(crownsS.ids[ki]), m4);
    addLog({ ax: fx, ay: y0 + r0 * .6, az: fz, bx: fx + (tx - fx) * .8, by: y0 + r0 * .6 + (y1 - y0) * .8, bz: fz + (tz - fz) * .8, r: r0 * .6 });   // the thin top end gives way
  }
  const sapId = crowns.ids[crowns.ids.length - 1];
  for (const [x, z, s, a] of saps) {
    q.setFromAxisAngle(yAx, a); m4.compose(pv.set(x, heightAt(x, z) - .05, z), q, sv.set(s, s, s));
    const inst = crowns.bm.addInstance(sapId); crowns.bm.setMatrixAt(inst, m4); items.push({ x, z, inst, trunk: -1, near: sapId, far: sapId, cur: sapId, vis: true, max: 95 });
  }
  // fallen logs (global, few)
  const logG = new THREE.CylinderGeometry(.22, .26, 7, 10); logG.rotateZ(Math.PI / 2);
  const logs = batch([logG], mats.litter, 700, false);
  for (let n = 0; n < 700;) {
    const x = (rnd() - .5) * HALF * 1.96, z = (rnd() - .5) * HALF * 1.96; if (isClear(x, z) || slopeAt(x, z) > .5) continue;
    const a = rnd() * 6.28, dx = Math.cos(a) * 3.5, dz = -Math.sin(a) * 3.5, h0 = heightAt(x - dx, z - dz), h1 = heightAt(x + dx, z + dz), hm = heightAt(x, z);
    if (Math.abs(hm - (h0 + h1) / 2) > .35) continue;   // a hump or a hollow under the middle: it would hang or sink
    q.setFromEuler(_e.set(0, a, Math.atan2(h1 - h0, 7), 'YXZ')); m4.compose(pv.set(x, (h0 + h1) / 2 + .2, z), q, sv.set(1, 1, 1));
    logs.bm.setMatrixAt(logs.bm.addInstance(logs.ids[0]), m4); n++;
    const ym = (h0 + h1) / 2 + .2, k = 3.5 / Math.hypot(3.5, (h1 - h0) / 2); addLog({ ax: x - dx * k, ay: ym - (h1 - h0) / 2 * k, az: z - dz * k, bx: x + dx * k, by: ym + (h1 - h0) / 2 * k, bz: z + dz * k, r: .24 });
  }
  // LOD and range: detailed crowns within 45 m, cards to the fog's end, nothing past it
  const LOD_NEAR = 45;
  function updateLod(cx, cz, fog = 1e9) {   // fog: draw distance the fog leaves (m)
    for (const t of items) {
      const d2 = (t.x - cx) ** 2 + (t.z - cz) ** 2, mx = Math.min(t.max, fog + 6), on = d2 < mx * mx;
      if (on !== t.vis) { crowns.bm.setVisibleAt(t.inst, on); if (t.trunk >= 0) trunks.bm.setVisibleAt(t.trunk, on); t.vis = on; }
      if (on) { const g = d2 < LOD_NEAR * LOD_NEAR ? t.near : t.far; if (g !== t.cur) { crowns.bm.setGeometryIdAt(t.inst, g); t.cur = g; } }
    }
    for (const st of streams) st.update(cx, cz);
  }
  // undergrowth streamed in 16 m tiles round the player (deterministic per tile, so it is always the same)
  const twigG = new THREE.CylinderGeometry(.012, .02, 1, 4); twigG.rotateZ(Math.PI / 2);
  const streams = [
    streamer(batch([grassGeo()], mats.grass, 121 * 60, false), 60, .7, 1.4, 101, 0, .8, .37),
    streamer(batch([fernGeo(5)], mats.fern, 121 * 7, false), 7, .6, 1.2, 202, 0),
    streamer(batch([twigG], mats.litter, 121 * 11, false), 11, .3, 1.8, 303, 1),
  ];
  updateLod(0, 0);
  return { colliders, treesNear, logsNear, solids, updateLod, trees: [trunks.bm, crowns.bm, logs.bm, ...(nSnap ? [trunksS.bm, crownsS.bm] : [])] };   // trees: shadow casters (shadows.js)
}

function streamer(B, per, sMin, sMax, seed, twig, open = 0, shade = 1) {   // share kept in clearings (open: weeds grow back thicker in the light; never on roads, pads or water) and under the trees (shade)
  const T = 16, R = 5, W = 2 * R + 1, slot = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  for (let k = 0; k < W * W; k++) { const ids = []; for (let i = 0; i < per; i++) { const id = B.bm.addInstance(B.ids[0]); B.bm.setVisibleAt(id, false); ids.push(id); } slot.push({ ti: 1e9, tj: 1e9, ids }); }
  return { update(px, pz) {
    const ci = Math.floor(px / T), cj = Math.floor(pz / T);
    for (let k = 0; k < slot.length; k++) {   // slot (wi, wj) holds the tile in range that is congruent to it mod W
      const sl = slot[k], wi = k % W, wj = (k / W) | 0, ni = ci - R + ((wi - (ci - R)) % W + W) % W, nj = cj - R + ((wj - (cj - R)) % W + W) % W;
      if (sl.ti === ni && sl.tj === nj) continue;
      sl.ti = ni; sl.tj = nj; const r = mulberry(seed ^ Math.imul(ni, 73856093) ^ Math.imul(nj, 19349663));
      for (const id of sl.ids) {
        const x = (ni + r()) * T, z = (nj + r()) * T, sc = sMin + r() * (sMax - sMin), a = r() * 6.28, tilt = (r() - .5) * .2;
        const keep = r(); if ((isClear(x, z) ? isBare(x, z) || keep > open || slopeAt(x, z) > .7 : keep > shade) || Math.abs(x) > HALF - 2 || Math.abs(z) > HALF - 2) { B.bm.setVisibleAt(id, false); continue; }
        q.setFromEuler(e.set(twig ? tilt : 0, a, twig ? tilt : 0));
        m4.compose(p.set(x, heightAt(x, z) + (twig ? .015 : -.05), z), q, twig ? s.set(sc, 1 + sc * .6, 1 + sc * .6) : s.set(sc, sc, sc));
        B.bm.setMatrixAt(id, m4); B.bm.setVisibleAt(id, true);
      }
    }
  } };
}

function addSolid(scene, solids, geo, mat, name) {
  const mesh = new THREE.Mesh(geo, mat); geo.computeBoundingSphere(); const bs = geo.boundingSphere;
  mesh.userData.c = bs.center.clone(); mesh.userData.r = bs.radius; mesh.name = name; scene.add(mesh); solids.push(mesh);
}

const WEATHERED = {};
function weathered(mats, k) {   // the same scanned set, with the weathering pass; one material per key
  const b = mats[k];
  return WEATHERED[k] ??= psx(new THREE.MeshStandardMaterial({ map: b.map, normalMap: b.normalMap, roughnessMap: b.roughnessMap, normalScale: b.normalScale,
    color: b.color, roughness: b.roughness, metalness: b.metalness, side: b.side }), 0, 0, weather, 'weather');
}
function builtStructures(scene, mats, solids) {   // the buildings and vehicles built in code (buildings.js); no grey blocks
  const yOf = new Map(PADS.map(p => [p.it, p.y]));
  for (const A of MAP.areas) {
    const hol = {};
    for (const it of SITES[A.id]?.items || []) {
      if (!BUILT(it)) continue;
      const cx = A.x + it.x, cz = A.z + it.z, y = yOf.get(it) ?? heightAt(cx, cz), loc = {}, c = Math.cos(it.r || 0), sn = Math.sin(it.r || 0);
      buildHollow(it, loc, (x, z) => heightAt(cx + x * c - z * sn, cz + x * sn + z * c) - y);
      for (const k in loc) for (const g of loc[k]) {
        const p = g.attributes.position, h = new Float32Array(p.count); for (let i = 0; i < p.count; i++) h[i] = p.getY(i);
        g.setAttribute('aH', new THREE.BufferAttribute(h, 1)); g.rotateY(-(it.r || 0)); g.translate(cx, y, cz);
        (hol[k + '|' + Math.floor(cx / 48) + ',' + Math.floor(cz / 48)] ||= []).push(g);   // 48 m cells: what is out of view is culled
      }
    }
    for (const key in hol) { const k = key.split('|')[0], kk = k.replace(':in', ''); addSolid(scene, solids, mergeGeometries(hol[key]), weathered(mats, kk), A.name + ' ' + key); if (kk !== k) solids.at(-1).userData.interior = true; }
  }
}

// Restyled CC0 models (tools/restyle_glb.mjs, ASSETS.md) where a site plan names one, on its levelled pad.
// Doors and glass were removed in the restyle, so every one can be entered.
// a GLB material as the game's PSX-styled PBR material: keeps the model's own colour, normal and roughness maps
export function gltfMat(m, side = THREE.FrontSide) {
  const map = m.map || null; if (map) map.anisotropy = 8;
  return psx(new THREE.MeshStandardMaterial({ map, color: m.color, normalMap: m.normalMap, roughnessMap: m.roughnessMap, roughness: m.roughness ?? 1,
    metalness: m.metalnessMap ? 0 : Math.min(m.metalness ?? 0, .3), side, alphaTest: map && m.transparent ? .5 : 0 }));
}

// fences, wire, sandbags, conveyors, pipes, rails, the railway and the power line (paths.js), world coordinates
function builtPaths(scene, mats, solids) {
  const hol = {};
  buildPaths((k, g) => {
    if (g.index) g = g.toNonIndexed();
    const p = g.attributes.position, h = new Float32Array(p.count); let cx = 0, cz = 0;
    for (let i = 0; i < p.count; i++) { h[i] = p.getY(i) - heightAt(p.getX(i), p.getZ(i)); cx += p.getX(i); cz += p.getZ(i); }
    g.setAttribute('aH', new THREE.BufferAttribute(h, 1));
    (hol[k + '|' + Math.floor(cx / p.count / 48) + ',' + Math.floor(cz / p.count / 48)] ||= []).push(g);
  });
  for (const key in hol) { const k = key.split('|')[0]; addSolid(scene, solids, mergeGeometries(hol[key]), k === 'chain' ? mats.chain : weathered(mats, k), 'paths ' + key); }
}
// chain-link mesh: 50 mm galvanised diamonds, drawn on a card (alpha cut)
function chainTex() {
  const t = cardTex(128, 128, 7, g => {
    g.clearRect(0, 0, 128, 128); g.lineWidth = 4; g.strokeStyle = '#b8bab6';
    for (let k = -128; k <= 256; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 128, 128); g.stroke(); g.beginPath(); g.moveTo(k, 128); g.lineTo(k + 128, 0); g.stroke(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

const GLB_PEN = { dieseltank: 'metal', logpile: 'logwall', firewood: 'logwall', well: 'brickwall', boat: 'boards', campfire: 'brickwall', barrier: 'concrete', swings: 'metal', collapsed_house: 'brickwall', forest_cabin: 'logwall', container: 'box', excavator: 'heavy', shunter: 'heavy', an12_nose: 'hull', an12_mid: 'hull', an12_tail: 'hull', an12_doors: 'hull', an12_tipR: 'hull', an12_gearA: 'heavy', an12_gearD: 'heavy', tanklid: 'iron', culvert: 'concrete', boulder: 'concrete', mossrocks: 'concrete', firepit: 'concrete', stump: 'logwall', tyre: 'rubber', barrel: 'metal' };
// burn scars (crash site): scorched, ash-grey ground draped on the terrain, stretched along the line the burning wreck
// slid in on (from the SW), its edge ragged and fading into the grass
function burnScars(scene) {
  const mat = pbrMat('burnt', { color: 0x55524e, n: 1.2 }); Object.assign(mat, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, vertexColors: true });
  for (const A of MAP.areas) for (const it of SITES[A.id]?.items || []) {
    if (it.k !== 'scar') continue;
    const cx = A.x + it.x, cz = A.z + it.z, R = it.r * 1.15, S = 2.5, pos = [], uv = [], col = [], idx = [], dir = Math.atan2(40, 60), ca = Math.cos(dir), sa = Math.sin(dir);
    const n = Math.ceil(R * 1.35 / S) + 1, i0 = Math.round(cx / S), j0 = Math.round(cz / S), W = 2 * n + 1;   // the terrain's own 2.5 m grid cells and diagonals: it lies exactly on the ground
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const x = (i0 + i) * S, z = (j0 + j) * S, dx = x - cx, dz = z - cz, u = (dx * ca + dz * sa) / 1.35, v = (-dx * sa + dz * ca) / .8, t = Math.hypot(u, v) / R, a = Math.atan2(v, u);
      const edge = .72 + .14 * Math.sin(a * 5 + .7) + .09 * Math.sin(a * 11 + 2.1) + .05 * Math.sin(a * 23);
      pos.push(x, heightAt(x, z) + .02, z); uv.push(x / 3, -z / 3); col.push(1, 1, 1, 1 - THREE.MathUtils.smoothstep(t, edge - .22, edge));
    }
    for (let j = 0; j < 2 * n; j++) for (let i = 0; i < 2 * n; i++) { const a = j * W + i, b = a + W; if (col[a * 4 + 3] + col[a * 4 + 7] + col[b * 4 + 3] + col[b * 4 + 7] > 0) idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.renderOrder = -1; scene.add(m);
  }
}
// wood-chip piles under the chipper conveyors: a cone at the chips' angle of repose (~38 deg) with a rounded crown, slumps and
// lumps, its foot on the real ground; the scanned chip set, rounds stop in it (measured: chips are wood)
function chipPiles(scene, solids) {
  const mat = pbrMat('chips', { color: 0xa09486, n: 1.4 });
  for (const A of MAP.areas) for (const it of SITES[A.id]?.items || []) {
    if (it.k !== 'pile' || !/chip/.test(it.n)) continue;
    const cx = A.x + it.x, cz = A.z + it.z, R = it.r, Hh = +(it.n.match(/(\d+) m high/)?.[1] || 6), NR = 22, NS = 48, pos = [], uv = [], idx = [];
    const hash = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0; i <= NR; i++) for (let j = 0; j <= NS; j++) {
      const t = i / NR, a = j / NS * Math.PI * 2, wob = 1 + .12 * Math.sin(a * 3 + 1.3) + .07 * Math.sin(a * 7 + .4);   // not a perfect circle: it was tipped from one side
      const r = t * R * wob, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, u = 1 - t, crown = u > .85 ? .85 + (u - .85) * .45 : u;   // flattened where the conveyor drops
      const lump = i > 0 && i < NR ? (hash(i, j % NS) - .5) * .35 : 0;
      pos.push(x, heightAt(x, z) - .15 + Hh * crown / .9175 + lump, z); uv.push((x - cx) / 2.2, (z - cz) / 2.2);
    }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NS; j++) { const a = i * (NS + 1) + j, b = a + NS + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    addSolid(scene, solids, g, mat, A.name + ' planks|chips');
  }
}
function loadModels(scene, solids) {
  const loader = new GLTFLoader(), cache = {};
  // loose props on the site plans (not buildings, so no levelled pad): on the ground under their footprint, or afloat
  const loose = MAP.areas.flatMap(A => (SITES[A.id]?.items || []).filter(it => it.glb && it.t !== 'b').map(it => {
    const x = A.x + it.x, z = A.z + it.z, R = .4 * (it.s || 1); let y = Infinity;
    for (const [dx, dz] of [[0, 0], [R, 0], [-R, 0], [0, R], [0, -R]]) y = Math.min(y, heightAt(x + dx, z + dz));   // the lowest corner: never hanging over a dip
    return { A, it, y: (it.float ? LAKE_LEVEL - it.float + .05 : y) + (it.lift || 0) };   // lift: stacked on another
  }));
  // culvert pipes under the road embankments where they cross the creek (terrain.js CULVERTS): scanned concrete
  // pipe sections laid end to end along the stream, invert just under the water
  const O = { x: 0, z: 0 };
  for (const c of CULVERTS) { const n = cvN(c); for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * CV_SEG * .995;
    loose.push({ A: O, it: { glb: 'culvert', x: c.x + c.dx * o, z: c.z + c.dz * o, r: -Math.atan2(c.dx, c.dz) + (i % 2) * Math.PI, s: CULVERT_R / .969, dim: .55 }, y: c.y + .05 }); } }   // dim: silt and algae on the old concrete
  for (const L of LANDMARKS) for (const q of L.items) loose.push({ A: O, it: { ...q, x: L.x + q.dx, z: L.z + q.dz }, y: Math.min(...[[0, 0], [.4, 0], [-.4, 0], [0, .4], [0, -.4]].map(([u, v]) => heightAt(L.x + q.dx + u * (q.s || 1), L.z + q.dz + v * (q.s || 1)))) + (q.lift || 0) });
  for (const P of [...PADS, ...loose]) {
    const it = P.it; if (!it.glb) continue;
    const url = `assets/models/${it.glb}.glb`;
    cache[url] ??= loader.loadAsync(url);
    cache[url].then(g => {
      const root = g.scene.clone(true);
      root.traverse(o => {
        if (!o.isMesh) return;
        o.material = gltfMat(o.material, THREE.DoubleSide); o.material.vertexColors = !!o.geometry.attributes.color; if (it.dim) o.material.color.multiplyScalar(it.dim);   // the wreck's soot is in its vertex colours
        o.userData.mk = GLB_PEN[it.glb] || 'metal';   // rounds: the models are surfaces, so a wall or skin thickness per model (weapons.js)
        solids.push(o);
      });
      root.rotation.set(it.rx || 0, -(it.r || 0), 0, 'YXZ'); root.scale.setScalar(it.s || 1); root.position.set(P.A.x + it.x, P.y - .05, P.A.z + it.z);
      if (it.tilt) {   // set into the slope (a lid in its collar): square to the ground, centred on it
        const x = P.A.x + it.x, z = P.A.z + it.z, e = .6, n = new THREE.Vector3(heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e)).normalize();
        root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -(it.r || 0)));
        root.position.y = heightAt(x, z) + (it.lift || 0);
      }
      root.updateMatrixWorld(true);
      root.traverse(o => { if (!o.isMesh) return; o.geometry.computeBoundingSphere(); const bs = o.geometry.boundingSphere;
        o.userData.c = bs.center.clone().applyMatrix4(o.matrixWorld); o.userData.r = bs.radius * o.matrixWorld.getMaxScaleOnAxis(); });
      scene.add(root);
    });
  }
}
