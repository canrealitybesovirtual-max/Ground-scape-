// Step 1 test patch: 240 m of boreal forest at night. Real scale (metres), physical light units
// (lux for the moon, candela for the flashlight); the look comes from post.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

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
function psx(mat) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uSnap = SNAP;
    sh.vertexShader = 'uniform vec2 uSnap;\n' + sh.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n gl_Position.xy = floor(gl_Position.xy / gl_Position.w * uSnap + .5) / uSnap * gl_Position.w;');
  };
  mat.customProgramCacheKey = () => 'psx';
  return mat;
}

// ---------- textures ----------
const loader = new THREE.TextureLoader();
function tex(url, rep) {
  const t = loader.load(url); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter;
  if (rep) t.repeat.set(rep, rep); return t;
}
// Needle spray card (alpha): drawn, since the scan's twig sheet has no alpha.
function needleCard(light) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d');
  const r = mulberry(light ? 9 : 4);
  const stroke = (x0, y0, x1, y1, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const shade = () => { const k = light ? 70 + r() * 50 : 28 + r() * 34; return `rgb(${k * .7 | 0},${k | 0},${k * .62 | 0})`; };
  // main stem from the trunk side (x=0) out to the tip, side twigs, needles on everything
  const twig = (x0, y0, x1, y1, n, len) => {
    stroke(x0, y0, x1, y1, '#2a2116', 1.4);
    for (let i = 0; i < n; i++) {
      const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, l = len * (1 - t * .6);
      for (const s of [-1, 1]) stroke(x, y, x + l * .55 + r() * 2, y + s * (l * (.6 + r() * .4)), shade(), 1);
    }
  };
  twig(0, 32, 124, 34, 44, 11);
  for (let k = 0; k < 12; k++) {
    const x = 6 + k * 9.5 + r() * 5, s = k % 2 ? 1 : -1, ex = x + 18 + r() * 14, ey = 32 + s * (14 + r() * 13);
    twig(x, 32 + s * 2, ex, ey, 14, 7);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; return t;
}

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
function trunkGeo(kind, h) {
  const r0 = kind === 'pine' ? h * .016 : h * .018;
  const g = new THREE.CylinderGeometry(r0 * .35, r0, h, 6, 3, true); g.translate(0, h / 2, 0);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * h / 1.6);
  return g;
}

export function buildWorld(scene) {
  const colliders = [];   // {x, z, r}
  const mats = {};
  mats.ground = psx(new THREE.MeshLambertMaterial({ map: tex('assets/tex/ground.jpg', SIZE / 3), color: 0x8a8a8a }));
  mats.bark = psx(new THREE.MeshLambertMaterial({ map: tex('assets/tex/bark.jpg') }));
  mats.needles = psx(new THREE.MeshLambertMaterial({ map: needleCard(false), alphaTest: .5, side: THREE.DoubleSide }));
  mats.fern = psx(new THREE.MeshLambertMaterial({ map: needleCard(true), alphaTest: .5, side: THREE.DoubleSide }));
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
    variants[k + v] = { trunk: trunkGeo(k, h), crown: crownGeo(k, h, 11 + v * 7 + k.length), h }; placed[k + v] = [];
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
  for (const key in variants) {
    const list = placed[key]; if (!list.length) continue;
    const parts = [[variants[key].trunk, mats.bark], [variants[key].crown, mats.needles]];
    for (const [geo, mat] of parts) {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(([x, y, z, s, a], i) => { q.setFromAxisAngle(yAx, a); m4.compose(pv.set(x, y, z), q, sv.set(s, s * (.9 + (i % 5) * .05), s)); im.setMatrixAt(i, m4); });
      im.frustumCulled = false; scene.add(im);
    }
  }

  // undergrowth: young spruce, fern / blueberry tufts, fallen logs, rocks
  const sap = crownGeo('spruce', 2.2, 99), fern = crownGeo('pine', 1.0, 77);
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
  scatter(fern, mats.fern, 2200, .35, .8);
  const logG = new THREE.CylinderGeometry(.22, .26, 7, 6); logG.rotateZ(Math.PI / 2);
  const rockG = new THREE.DodecahedronGeometry(1, 0);
  for (let i = 0; i < 40; i++) {
    const x = (rnd() - .5) * SIZE * .9, z = (rnd() - .5) * SIZE * .9; if (clear(x, z)) continue;
    const log = new THREE.Mesh(logG, mats.bark); log.position.set(x, heightAt(x, z) + .15, z); log.rotation.y = rnd() * 6.28; log.rotation.z = (rnd() - .5) * .15; scene.add(log);
    const rx = x + (rnd() - .5) * 20, rz = z + (rnd() - .5) * 20, rs = .4 + rnd() * 1.4;
    const rock = new THREE.Mesh(rockG, mats.rock); rock.position.set(rx, heightAt(rx, rz) + rs * .2, rz); rock.scale.set(rs * 1.3, rs * .7, rs); rock.rotation.y = rnd() * 6; scene.add(rock);
    colliders.push({ x: rx, z: rz, r: rs * 1.1 });
  }
  return { colliders, solids, ground };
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
        if (map) { map.magFilter = THREE.NearestFilter; map.minFilter = THREE.NearestMipmapLinearFilter; }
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
