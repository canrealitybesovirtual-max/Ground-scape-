// Rays against the big merged building meshes. three tests every triangle of a mesh whose sphere the ray enters; the
// town's 48 m cells hold thousands, and feet, bullets, sound, the creature's eyes and the flashlight's metering all
// cast rays. A tree of boxes per geometry, made the first time a ray comes near it, leaves a few dozen to test.
// Same hits as three's own test (material side, face, normal, point), for every plain static mesh over MIN triangles.
import * as THREE from 'three';

const MIN = 200, LEAF = 6, trees = new WeakMap(), old = THREE.Mesh.prototype.raycast;
const _s = new THREE.Sphere(), _inv = new THREE.Matrix4(), _ray = new THREE.Ray(), _e = new THREE.Vector3();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _p = new THREE.Vector3(), _w = new THREE.Vector3(), stack = new Int32Array(128);

function* grow(geo) {   // in slices: a yield every few thousand triangles
  const P = geo.attributes.position, I = geo.index, n = (I ? I.count : P.count) / 3 | 0, box = new Float32Array(n * 6), tri = new Uint32Array(n), v = new THREE.Vector3();
  for (let t = 0; t < n; t++) {
    if (t % 2000 === 1999) yield;
    tri[t] = t; const o = t * 6; box[o] = box[o + 1] = box[o + 2] = Infinity; box[o + 3] = box[o + 4] = box[o + 5] = -Infinity;
    for (let k = 0; k < 3; k++) { v.fromBufferAttribute(P, I ? I.getX(t * 3 + k) : t * 3 + k);
      for (let a = 0; a < 3; a++) { const x = v.getComponent(a); if (x < box[o + a]) box[o + a] = x; if (x > box[o + 3 + a]) box[o + 3 + a] = x; } }
  }
  const nb = [], kid = [], num = [];   // per node: its box; first child (the second follows it) or first triangle; triangles (0: a branch)
  const node = (s, e) => { const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let i = s; i < e; i++) { const o = tri[i] * 6; for (let a = 0; a < 3; a++) { b[a] = Math.min(b[a], box[o + a]); b[a + 3] = Math.max(b[a + 3], box[o + a + 3]); } } nb.push(...b); kid.push(s); num.push(e - s); return num.length - 1; };
  let work = 0; const todo = [[node(0, n), 0, n]];
  while (todo.length) {
    const [id, s, e] = todo.pop(); if (e - s <= LEAF) continue; if ((work += e - s) > 6000) { work = 0; yield; }
    let ax = 0, lo = 0, hi = 0;   // split across the longest spread of centres, at its middle
    for (let a = 0; a < 3; a++) { let l = Infinity, h = -Infinity; for (let i = s; i < e; i++) { const o = tri[i] * 6 + a, c = box[o] + box[o + 3]; if (c < l) l = c; if (c > h) h = c; } if (h - l > hi - lo) { ax = a; lo = l; hi = h; } }
    const mid = (lo + hi) / 2; let i = s, j = e - 1;
    while (i <= j) { const o = tri[i] * 6 + ax; if (box[o] + box[o + 3] < mid) i++; else { const t = tri[i]; tri[i] = tri[j]; tri[j--] = t; } }
    if (i === s || i === e) i = (s + e) >> 1;   // all in one place: halves
    const l = node(s, i), r = node(i, e); kid[id] = l; num[id] = 0; todo.push([l, s, i], [r, i, e]);
  }
  return { ver: P.version, n, tri, box: new Float32Array(nb), kid: new Int32Array(kid), num: new Uint16Array(num) };
}
const build = geo => { const it = grow(geo); let r; do r = it.next(); while (!r.done); return r.value; };

THREE.Mesh.prototype.raycast = function (rc, hits) {
  const geo = this.geometry, P = geo.attributes.position, m = this.material, cnt = P ? (geo.index ? geo.index.count : P.count) : 0;
  if (cnt < MIN * 3 || Array.isArray(m) || !m || this.isSkinnedMesh || this.morphTargetInfluences || geo.drawRange.count !== Infinity || geo.drawRange.start) return old.call(this, rc, hits);
  if (!geo.boundingSphere) geo.computeBoundingSphere();
  _s.copy(geo.boundingSphere).applyMatrix4(this.matrixWorld);
  const toC = _e.copy(_s.center).sub(rc.ray.origin), along = toC.dot(rc.ray.direction), r2 = _s.radius * _s.radius, d2 = toC.lengthSq();
  if (d2 > r2 && (along < 0 || d2 - along * along > r2 || along - _s.radius > rc.far)) return;
  let T = trees.get(geo); if (!T || T.ver !== P.version) trees.set(geo, T = build(geo));
  _inv.copy(this.matrixWorld).invert(); _ray.origin.copy(rc.ray.origin).applyMatrix4(_inv);
  const scale = _ray.direction.copy(rc.ray.direction).transformDirection(_inv) && _w.copy(rc.ray.origin).add(rc.ray.direction).applyMatrix4(_inv).distanceTo(_ray.origin);   // local units per metre along the ray
  const O = _ray.origin, D = _ray.direction, ix = 1 / D.x, iy = 1 / D.y, iz = 1 / D.z, far = rc.far * scale * 1.0001, B = T.box, I = geo.index, side = m.side;
  let sp = 0; stack[sp++] = 0;
  while (sp) {
    const k = stack[--sp], o = k * 6;
    let t0 = (B[o] - O.x) * ix, t1 = (B[o + 3] - O.x) * ix, lo = Math.min(t0, t1), hi = Math.max(t0, t1);   // slabs; a NaN (ray in the face of a box) never rejects
    t0 = (B[o + 1] - O.y) * iy; t1 = (B[o + 4] - O.y) * iy; if (Math.min(t0, t1) > lo) lo = Math.min(t0, t1); if (Math.max(t0, t1) < hi) hi = Math.max(t0, t1);
    t0 = (B[o + 2] - O.z) * iz; t1 = (B[o + 5] - O.z) * iz; if (Math.min(t0, t1) > lo) lo = Math.min(t0, t1); if (Math.max(t0, t1) < hi) hi = Math.max(t0, t1);
    if (lo > hi * (1 + 1e-6) + 1e-4 || hi < -1e-4 || lo > far) continue;
    if (!T.num[k]) { stack[sp++] = T.kid[k]; stack[sp++] = T.kid[k] + 1; continue; }
    for (let i = T.kid[k], e = i + T.num[k]; i < e; i++) {
      const f = T.tri[i], a = I ? I.getX(f * 3) : f * 3, b = I ? I.getX(f * 3 + 1) : f * 3 + 1, c = I ? I.getX(f * 3 + 2) : f * 3 + 2;
      _a.fromBufferAttribute(P, a); _b.fromBufferAttribute(P, b); _c.fromBufferAttribute(P, c);
      if (!(side === THREE.BackSide ? _ray.intersectTriangle(_c, _b, _a, true, _p) : _ray.intersectTriangle(_a, _b, _c, side === THREE.FrontSide, _p))) continue;
      _w.copy(_p).applyMatrix4(this.matrixWorld); const d = _w.distanceTo(rc.ray.origin); if (d < rc.near || d > rc.far) continue;
      const normal = new THREE.Vector3(); THREE.Triangle.getNormal(_a, _b, _c, normal);
      hits.push({ distance: d, point: _w.clone(), object: this, faceIndex: f, face: { a, b, c, normal, materialIndex: 0 } });
    }
  }
};

// the trees made ahead in idle moments, a slice at a time, so no ray has to wait for one (models keep arriving for a while)
export function warmRays(list) {
  let i = 0, it = null, geo = null; const idle = window.requestIdleCallback || (f => setTimeout(f, 60));
  const step = left => {
    do {
      if (it) { const r = it.next(); if (r.done) { if (!trees.has(geo)) trees.set(geo, r.value); it = null; } }
      else { const G = list[i++]?.geometry, P = G?.attributes.position; if (P && (G.index ? G.index.count : P.count) >= MIN * 3 && !trees.has(G)) it = grow(geo = G); }
    } while ((it || i < list.length) && (left?.timeRemaining?.() ?? 0) > 2);
    if (it || i < list.length) idle(step); else { i = list.length; setTimeout(() => idle(step), 1000); }
  };
  idle(step);
}
