// Step 1 test patch: 240 m of boreal forest at night. Real scale (metres), physical light units
// (lux for the moon, candela for the flashlight); the look comes from post.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { LOOK, LOOK_GLSL, LOOK_XR_TAIL } from './look.js';

export const SIZE = 240;              // test patch, metres
const HALF = SIZE / 2;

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
export function heightAt(x, z) { return (fbm(x * .012 + 7, z * .012 + 3) - .5) * 7 + (fbm(x * .06, z * .06) - .5) * .8; }

// ---------- PSX vertex snap (screen-space grid, half the render lines) ----------
const SNAP = { value: new THREE.Vector2(320, 180) };
export function setSnapRes(w, h) { SNAP.value.set(w / 2, h / 2); }
export { psx };
// Wind sway: world wind (x, z, speed in m/s) and time, shared by every swaying material. Bending
// grows with height above the plant's base (cantilever), so a trunk and its crown move together.
export const SWAY = { uWind: { value: new THREE.Vector3() }, uTime: { value: 0 } };
function psx(mat, sway = 0, flutter = 0) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uSnap = SNAP; Object.assign(sh.uniforms, LOOK, SWAY);
    sh.fragmentShader = LOOK_GLSL + '\n' + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + LOOK_XR_TAIL);
    let vs = 'uniform vec2 uSnap; uniform float uXR; uniform vec3 uWind; uniform float uTime;\n' + sh.vertexShader;
    if (sway) vs = vs.replace('#include <begin_vertex>', `#include <begin_vertex>
 {
  #ifdef USE_INSTANCING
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
      '#include <project_vertex>\n if (uXR < .5) gl_Position.xy = floor(gl_Position.xy / gl_Position.w * uSnap + .5) / uSnap * gl_Position.w;');
  };
  mat.customProgramCacheKey = () => 'psx' + sway + '_' + flutter;
  return mat;
}

// ---------- textures ----------
const loader = new THREE.TextureLoader();
function tex(url, rep) {
  const t = loader.load(url); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (rep) t.repeat.set(rep, rep); return t;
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
    const base = h * .14, crownR = h * .2, n = Math.round((h - base) / .55);
    for (let w = 0; w < n; w++) {
      const t = w / n, y = base + (h - base) * t, L = crownR * Math.pow(1 - t, .95) + .25, k = 7;
      for (let j = 0; j < k; j++) {
        const a = (j / k + w * .37 + r() * .1) * Math.PI * 2, dir = new THREE.Vector3(Math.cos(a), -.08, Math.sin(a)).normalize();
        card(pos, uv, idx, new THREE.Vector3(0, y, 0), dir, up, L, L * .85 + .3, .4 + r() * .3);
      }
    }
    card(pos, uv, idx, new THREE.Vector3(0, h - .6, 0), up.clone(), new THREE.Vector3(1, 0, 0), .9, .35, 0);
    // inner cone of needles: hides the trunk inside the crown, like real dense spruce
    const segs = 8, rows = 6;
    for (let rr = 0; rr < rows; rr++) for (let sg = 0; sg < segs; sg++) {
      const y0 = base + (h - base) * rr / rows, y1 = base + (h - base) * (rr + 1) / rows;
      const r0 = crownR * .62 * (1 - rr / rows), r1 = crownR * .62 * (1 - (rr + 1) / rows);
      const a0 = sg / segs * Math.PI * 2, a1 = (sg + 1) / segs * Math.PI * 2, i0 = pos.length / 3;
      pos.push(Math.cos(a0) * r0, y0, Math.sin(a0) * r0, Math.cos(a1) * r0, y0, Math.sin(a1) * r0, Math.cos(a0) * r1, y1, Math.sin(a0) * r1, Math.cos(a1) * r1, y1, Math.sin(a1) * r1);
      uv.push(0, 0, 1, 0, 0, 1, 1, 1); idx.push(i0, i0 + 2, i0 + 1, i0 + 1, i0 + 2, i0 + 3);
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
    const base = h * .14, crownR = h * .2, n = Math.round((h - base) / .45);
    for (let w = 0; w < n; w++) {
      const t = w / n, y = base + (h - base) * t, L = crownR * Math.pow(1 - t, .95) + .25;
      for (let j = 0; j < 6; j++) branch(y, (j / 6 + w * .37 + r() * .1) * Math.PI * 2, L, .45 + r() * .3, -.1, Math.max(2, Math.round(L / .45)), .7 + L * .18);
    }
    for (let k = 0; k < 4; k++) { c.set(0, h - .4 - k * .3, 0); a.set((r() - .5) * .3, 1, (r() - .5) * .3).normalize(); spray(pos, uv, idx, c, a, .9, .35, k * .8); }
    const segs = 10, rows = h > 6 ? 8 : 0;   // inner needle mass on grown trees only
    for (let rr = 0; rr < rows; rr++) for (let sg = 0; sg < segs; sg++) {
      const y0 = base + (h - base) * rr / rows, y1 = base + (h - base) * (rr + 1) / rows;
      const r0 = crownR * .6 * (1 - rr / rows), r1 = crownR * .6 * (1 - (rr + 1) / rows);
      const a0 = sg / segs * Math.PI * 2, a1 = (sg + 1) / segs * Math.PI * 2, i0 = pos.length / 3;
      pos.push(Math.cos(a0) * r0, y0, Math.sin(a0) * r0, Math.cos(a1) * r0, y0, Math.sin(a1) * r0, Math.cos(a0) * r1, y1, Math.sin(a0) * r1, Math.cos(a1) * r1, y1, Math.sin(a1) * r1);
      uv.push(0, 0, 1, 0, 0, 1, 1, 1); idx.push(i0, i0 + 2, i0 + 1, i0 + 1, i0 + 2, i0 + 3);
    }
  } else if (kind === 'pine') {
    const base = h * .66;
    for (let w = 0; w < 11; w++) {
      const t = w / 11, y = base + (h - base) * t * .92, L = h * .13 * (1 - t * .6) + .4;
      for (let j = 0; j < 5; j++) branch(y, (j / 5 + w * .29 + r() * .2) * Math.PI * 2, L, .05, .25, Math.max(3, Math.round(L / .35)), .8);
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
  const r0 = kind === 'pine' ? h * .016 : h * .018;
  const g = new THREE.CylinderGeometry(r0 * .35, r0, h, 9, 6, true); g.translate(0, h / 2, 0);
  const uv = g.attributes.uv, p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    uv.setY(i, uv.getY(i) * h / 1.6);
    const y = p.getY(i); if (y < h * .2) { const f = 1 + .45 * Math.pow(1 - y / (h * .2), 2); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } // root flare
  }
  g.computeVertexNormals();
  return g;
}

export function buildWorld(scene) {
  const colliders = [];   // {x, z, r}
  const mats = {};
  mats.ground = psx(new THREE.MeshLambertMaterial({ map: tex('assets/tex/ground.jpg', SIZE / 3), color: 0x8a8a8a }));
  mats.bark = psx(new THREE.MeshLambertMaterial({ map: tex('assets/tex/bark.jpg') }), .0011);
  mats.litter = psx(new THREE.MeshLambertMaterial({ map: mats.bark.map }));   // twigs and logs on the ground: no sway
  const ndl = needleTex(false);
  mats.needles = psx(new THREE.MeshLambertMaterial({ map: ndl, alphaTest: .42, alphaToCoverage: true, side: THREE.DoubleSide }), .0011, .002);
  mats.fern = psx(new THREE.MeshLambertMaterial({ map: fernTex(), alphaTest: .45, alphaToCoverage: true, side: THREE.DoubleSide }), .012, .02);
  mats.grass = psx(new THREE.MeshLambertMaterial({ map: grassTex(), alphaTest: .45, alphaToCoverage: true, side: THREE.DoubleSide }), .03, .03);
  mats.rock = psx(new THREE.MeshLambertMaterial({ color: 0x6d6c68, flatShading: true }));

  // ground
  const gg = new THREE.PlaneGeometry(SIZE, SIZE, 120, 120); gg.rotateX(-Math.PI / 2);
  const gp = gg.attributes.position;
  for (let i = 0; i < gp.count; i++) gp.setY(i, heightAt(gp.getX(i), gp.getZ(i)));
  gg.computeVertexNormals();
  const ground = new THREE.Mesh(gg, mats.ground); scene.add(ground);

  // buildings: real CC0 GLBs restyled by tools/restyle_glb.mjs (see ASSETS.md); clearings round them
  const clear = (x, z) => Math.hypot(x, z) < 5 || BUILDINGS.some(b => Math.hypot(x - b.x, z - b.z) < b.clear);
  const solids = [];   // building meshes: walls and floors for the player's ray collision
  loadBuildings(scene, solids);

  // trees: Poisson-ish scatter, boreal density, variety by species and size
  const kinds = [['spruce', .58], ['pine', .32], ['snag', .1]];
  const variants = {}, placed = {};
  for (const [k] of kinds) for (let v = 0; v < 2; v++) {
    const h = k === 'pine' ? 22 : k === 'spruce' ? 20 : 14;
    variants[k + v] = { trunk: trunkGeo(k, h), crown: crownGeo(k, h, 11 + v * 7 + k.length), detail: crownDetailGeo(k, h, 11 + v * 7 + k.length), h }; placed[k + v] = [];
  }
  const cell = 4.2, pts = [];
  for (let gx = -HALF + 2; gx < HALF - 2; gx += cell) for (let gz = -HALF + 2; gz < HALF - 2; gz += cell) {
    if (rnd() < .42) continue;
    const x = gx + rnd() * cell, z = gz + rnd() * cell;
    if (clear(x, z) || fbm(x * .03 + 50, z * .03) < .32) continue; // natural glades
    pts.push([x, z]);
  }
  for (const [x, z] of pts) {
    let u = rnd(), k = 'spruce'; for (const [kk, w] of kinds) { if (u < w) { k = kk; break; } u -= w; }
    const key = k + (rnd() < .5 ? 0 : 1), s = .55 + rnd() * .6;
    placed[key].push([x, heightAt(x, z) - .2, z, s, rnd() * Math.PI * 2]);
    colliders.push({ x, z, r: variants[key].h * .018 * s + .05 });
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3(), yAx = new THREE.Vector3(0, 1, 0);
  // trunks: one instanced set; crowns: detailed sprays within LOD_NEAR m, flat cards beyond (fog hides them)
  const lods = [];
  for (const key in variants) {
    const list = placed[key]; if (!list.length) continue;
    const mats4 = list.map(([x, y, z, s, a], i) => { q.setFromAxisAngle(yAx, a); return new THREE.Matrix4().compose(pv.set(x, y, z), q, sv.set(s, s * (.9 + (i % 5) * .05), s)); });
    const trunks = new THREE.InstancedMesh(variants[key].trunk, mats.bark, list.length);
    mats4.forEach((m, i) => trunks.setMatrixAt(i, m)); trunks.frustumCulled = false; scene.add(trunks);
    const near = new THREE.InstancedMesh(variants[key].detail, mats.needles, list.length), far = new THREE.InstancedMesh(variants[key].crown, mats.needles, list.length);
    near.frustumCulled = far.frustumCulled = false; scene.add(near, far);
    lods.push({ list, mats4, near, far });
  }
  const LOD_NEAR = 45;
  function updateLod(cx, cz) {
    for (const L of lods) {
      let n = 0, f = 0;
      for (let i = 0; i < L.list.length; i++) {
        const [x, , z] = L.list[i];
        if ((x - cx) ** 2 + (z - cz) ** 2 < LOD_NEAR * LOD_NEAR) L.near.setMatrixAt(n++, L.mats4[i]); else L.far.setMatrixAt(f++, L.mats4[i]);
      }
      L.near.count = n; L.far.count = f; L.near.instanceMatrix.needsUpdate = L.far.instanceMatrix.needsUpdate = true;
    }
  }
  updateLod(0, 0);

  // undergrowth: young spruce, fern / blueberry tufts, fallen logs, rocks
  const sap = crownDetailGeo('spruce', 2.2, 99);
  const scatter = (geo, mat, n, sMin, sMax) => {
    const im = new THREE.InstancedMesh(geo, mat, n); let i = 0;
    while (i < n) {
      const x = (rnd() - .5) * (SIZE - 6), z = (rnd() - .5) * (SIZE - 6); if (clear(x, z)) continue;
      const s = sMin + rnd() * (sMax - sMin); q.setFromAxisAngle(yAx, rnd() * 6.28);
      m4.compose(pv.set(x, heightAt(x, z) - .05, z), q, sv.set(s, s, s)); im.setMatrixAt(i++, m4);
    }
    im.frustumCulled = false; scene.add(im);
  };
  scatter(sap, mats.needles, 380, .4, 1.0);
  scatter(fernGeo(5), mats.fern, 1600, .6, 1.2);
  scatter(grassGeo(), mats.grass, 5000, .7, 1.4);
  // forest-floor litter: fallen twigs and branches
  const twigG = new THREE.CylinderGeometry(.012, .02, 1, 4); twigG.rotateZ(Math.PI / 2);
  const twigs = new THREE.InstancedMesh(twigG, mats.litter, 2500);
  for (let i = 0; i < 2500; i++) {
    const x = (rnd() - .5) * (SIZE - 6), z = (rnd() - .5) * (SIZE - 6), l = .3 + rnd() * 1.5;
    q.setFromEuler(new THREE.Euler((rnd() - .5) * .2, rnd() * 6.28, (rnd() - .5) * .2));
    m4.compose(pv.set(x, heightAt(x, z) + .015, z), q, sv.set(l, 1 + l * .6, 1 + l * .6)); twigs.setMatrixAt(i, m4);
  }
  twigs.frustumCulled = false; scene.add(twigs);
  const logG = new THREE.CylinderGeometry(.22, .26, 7, 6); logG.rotateZ(Math.PI / 2);
  const rockG = new THREE.DodecahedronGeometry(1, 0);
  for (let i = 0; i < 40; i++) {
    const x = (rnd() - .5) * SIZE * .9, z = (rnd() - .5) * SIZE * .9; if (clear(x, z)) continue;
    const log = new THREE.Mesh(logG, mats.litter); log.position.set(x, heightAt(x, z) + .15, z); log.rotation.y = rnd() * 6.28; log.rotation.z = (rnd() - .5) * .15; scene.add(log);
    const rx = x + (rnd() - .5) * 20, rz = z + (rnd() - .5) * 20, rs = .4 + rnd() * 1.4;
    const rock = new THREE.Mesh(rockG, mats.rock); rock.position.set(rx, heightAt(rx, rz) + rs * .2, rz); rock.scale.set(rs * 1.3, rs * .7, rs); rock.rotation.y = rnd() * 6; scene.add(rock);
    colliders.push({ x: rx, z: rz, r: rs * 1.1 });
  }
  return { colliders, solids, ground, updateLod };
}

// Building placements (centre, turn, clearing radius). Doors and glass were removed in the restyle
// so every building can be entered.
const BUILDINGS = [
  { url: 'assets/models/collapsed_house.glb', x: -38, z: -62, a: .35, clear: 15 },
  { url: 'assets/models/collapsed_house.glb', x: 46, z: 34, a: 2.2, clear: 15 },
  { url: 'assets/models/forest_cabin.glb', x: 30, z: -40, a: -.8, clear: 16 },
];
function loadBuildings(scene, solids) {
  const loader = new GLTFLoader(), cache = {};
  for (const b of BUILDINGS) {
    cache[b.url] ??= loader.loadAsync(b.url);
    cache[b.url].then(g => {
      const root = g.scene.clone(true);
      root.traverse(o => {
        if (!o.isMesh) return;
        const m = o.material, map = m.map || null;
        if (map) map.anisotropy = 8;
        o.material = psx(new THREE.MeshLambertMaterial({ map, color: m.color, side: THREE.DoubleSide, alphaTest: map && m.transparent ? .5 : 0 }));
        solids.push(o);
      });
      // sit on the lowest terrain point of the footprint (no floating corners)
      root.rotation.y = b.a; root.position.set(b.x, 0, b.z); root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root); let y = Infinity;
      for (const [x, z] of [[box.min.x, box.min.z], [box.max.x, box.min.z], [box.min.x, box.max.z], [box.max.x, box.max.z], [b.x, b.z]]) y = Math.min(y, heightAt(x, z));
      root.position.y = y - .05; root.updateMatrixWorld(true);
      root.traverse(o => { if (!o.isMesh) return; o.geometry.computeBoundingSphere(); const bs = o.geometry.boundingSphere;
        o.userData.c = bs.center.clone().applyMatrix4(o.matrixWorld); o.userData.r = bs.radius * o.matrixWorld.getMaxScaleOnAxis(); });
      scene.add(root);
    });
  }
}
