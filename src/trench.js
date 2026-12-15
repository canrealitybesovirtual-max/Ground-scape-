// Fire trenches by the bunker blockhouses (site plans: k 'trench'), dug to the Soviet full-profile standard:
// 1.5 m deep, 1.1 m across the top, 0.6 m across the floor, the walls revetted with horizontal planks held by
// round stakes every 1.2 m, duckboards on a mud floor, a sandbag parapet (3 courses) on the outer lip, ramped
// ends to get in and out. The terrain is cut away over the trench (world.js shader), the walk drops to its floor.
import * as THREE from 'three';
import { MAP } from './mapdata.js';
import { SITES } from './sites.js';
import { heightAt } from './terrain.js';

const DEPTH = 1.5, TOP = .55, BOT = .3, RAMP = 3.5;
export const TRENCHES = MAP.areas.flatMap(A => (SITES[A.id]?.items || []).filter(it => it.t === 'p' && it.k === 'trench').map(it => {
  const pts = it.pts.map(([x, z]) => [A.x + x, A.z + z]), seg = [];
  let L = 0; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az); seg.push({ ax, az, bx, bz, l, s0: L }); L += l; }
  // outer side: away from the site's centre (the blockhouse the trench covers)
  let mx = 0, mz = 0; for (const [x, z] of pts) { mx += x / pts.length; mz += z / pts.length; }
  const s = seg[seg.length >> 1], side = Math.sign((mx - A.x) * -(s.bz - s.az) + (mz - A.z) * (s.bx - s.ax)) || 1;
  return { pts, seg, L, side };
}));
const depthAt = (T, s) => DEPTH * THREE.MathUtils.smoothstep(s, 0, RAMP) * THREE.MathUtils.smoothstep(T.L - s, 0, RAMP);
// nearest point on a trench: distance off the centre line and distance along it
function near(x, z) {
  let best = null;
  for (const T of TRENCHES) for (const g of T.seg) {
    const dx = g.bx - g.ax, dz = g.bz - g.az, t = Math.max(0, Math.min(1, ((x - g.ax) * dx + (z - g.az) * dz) / (g.l * g.l))), d = Math.hypot(x - g.ax - dx * t, z - g.az - dz * t);
    if (!best || d < best.d) best = { T, d, s: g.s0 + t * g.l };
  }
  return best;
}
// the floor (or the sloping wall face) under a point inside a trench's top edge, else null
export function trenchAt(x, z) {
  const n = near(x, z); if (!n || n.d >= TOP) return null;
  const dep = depthAt(n.T, n.s) * (n.d <= BOT ? 1 : 1 - (n.d - BOT) / (TOP - BOT));
  return heightAt(x, z) - dep;
}
// terrain shader cut: every segment as (ax, az, bx, bz), half width in the last slot's w
const SEGS = TRENCHES.flatMap(T => T.seg);
export const TRENCH_U = { value: Array.from({ length: 8 }, (_, i) => SEGS[i] ? new THREE.Vector4(SEGS[i].ax, SEGS[i].az, SEGS[i].bx, SEGS[i].bz) : new THREE.Vector4()) };
export const TRENCH_GLSL = `uniform vec4 uTrS[8];
bool inTrench(vec2 p) { for (int i = 0; i < 8; i++) { vec2 a = uTrS[i].xy, ab = uTrS[i].zw - a; float L2 = dot(ab, ab); if (L2 < .01) continue;
  vec2 q = p - a - ab * clamp(dot(p - a, ab) / L2, 0., 1.); if (dot(q, q) < ${(TOP * TOP).toFixed(4)}) return true; } return false; }`;
// sandbag parapets: the outer lip, 0.9 m out from the centre line (paths.js lays the bags)
export const PARAPETS = TRENCHES.map(T => T.pts.map((p, i) => {
  const a = T.pts[Math.max(0, i - 1)], b = T.pts[Math.min(T.pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [p[0] - (b[1] - a[1]) / l * .95 * T.side, p[1] + (b[0] - a[0]) / l * .95 * T.side];
}));

export function buildTrenches(scene, solids, pbrMat) {
  if (!TRENCHES.length) return;
  const planks = pbrMat('planks', { side: THREE.DoubleSide }), mud = pbrMat('mud', { color: 0x8a8478, side: THREE.DoubleSide }), bark = pbrMat('bark');
  for (const T of TRENCHES) {
    // centre line every 0.4 m (and at each corner), mitred normals so the walls meet cleanly at the zig-zags
    const S = []; T.seg.forEach((g, i) => { const n = Math.max(1, Math.ceil(g.l / .4)); for (let k = 0; k < n; k++) S.push(g.s0 + g.l * k / n); if (i === T.seg.length - 1) S.push(T.L); });
    const at = s => { let g = T.seg[T.seg.length - 1]; for (const q of T.seg) if (s <= q.s0 + q.l + 1e-6) { g = q; break; } const t = (s - g.s0) / g.l; return [g.ax + (g.bx - g.ax) * t, g.az + (g.bz - g.az) * t, g]; };
    const nrm = s => {   // averaged at a corner, scaled by the mitre so the wall stays parallel to both legs
      const [, , g] = at(s), i = T.seg.indexOf(g), corner = i < T.seg.length - 1 && Math.abs(s - (g.s0 + g.l)) < 1e-6;
      let dx = (g.bx - g.ax) / g.l, dz = (g.bz - g.az) / g.l, k = 1;
      if (corner) { const h = T.seg[i + 1], ex = (h.bx - h.ax) / h.l, ez = (h.bz - h.az) / h.l, mx = dx + ex, mz = dz + ez, ml = Math.hypot(mx, mz); k = 1 / Math.max(.5, (mx * dx + mz * dz) / ml); dx = mx / ml; dz = mz / ml; }
      return [-dz * k, dx * k];
    };
    const wall = { p: [], uv: [] }, flr = { p: [], uv: [] }, wIdx = [], fIdx = [], stakes = [], boards = [];
    const OFF = [-TOP, -BOT, BOT, TOP];
    S.forEach((s, r) => {
      const [x, z] = at(s), [nx, nz] = nrm(s), dep = depthAt(T, s);
      for (let c = 0; c < 4; c++) {   // cross-section: top left, foot left, foot right, top right
        const o = OFF[c], px = x + nx * o, pz = z + nz * o, top = heightAt(px, pz), y = c === 0 || c === 3 ? top : heightAt(x, z) - dep;
        wall.p.push(px, y, pz); wall.uv.push((y - (heightAt(x, z) - DEPTH)) / 1.2, s / 2);   // boards laid horizontally along the wall
      }
      for (const o of [-BOT, 0, BOT]) { const px = x + nx * o, pz = z + nz * o; flr.p.push(px, heightAt(x, z) - dep + (o ? .02 : -.03), pz); flr.uv.push(px / 1.5, pz / 1.5); }   // a little dished
      if (r) {
        const a = (r - 1) * 4, b = r * 4; wIdx.push(a, b, a + 1, a + 1, b, b + 1, a + 2, b + 2, a + 3, a + 3, b + 2, b + 3);
        const f = (r - 1) * 3, e = r * 3; fIdx.push(f, e, f + 1, f + 1, e, e + 1, f + 1, e + 1, f + 2, f + 2, e + 1, e + 2);
      }
      if (dep > .5) {
        if (r % 3 === 0) for (const sd of [-1, 1]) { const px = x + nx * sd * (BOT + .06), pz = z + nz * sd * (BOT + .06); stakes.push([px, heightAt(x, z) - dep, pz, heightAt(px, pz) + .12]); }   // stakes every 1.2 m, 12 cm proud of the lip
        boards.push([x, heightAt(x, z) - dep, z, Math.atan2(-nz, nx)]);   // duckboards: rows of slats 15 cm apart on two runners
      }
    });
    const mesh = (G, idx, mat, name) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(G.uv, 2));
      g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = m.receiveShadow = true; m.userData.c = g.boundingSphere.center.clone(); m.userData.r = g.boundingSphere.radius; m.userData.mk = name === 'trench floor' ? 'concrete' : 'boards';
      scene.add(m); solids.push(m);
    };
    mesh(wall, wIdx, planks, 'trench wall');
    mesh(flr, fIdx, mud, 'trench floor');
    // stakes (round timber, 9 cm) and duckboard slats (2.5 x 10 cm across the floor on two runners), merged
    const parts = [];
    for (const [x, y0, z, y1] of stakes) { const g = new THREE.CylinderGeometry(.045, .045, y1 - y0, 7); g.translate(x, (y0 + y1) / 2, z); parts.push(g); }
    const slat = [];
    for (let i = 0; i < boards.length; i++) {
      const [x, y, z, h] = boards[i], c = Math.cos(h), sn = Math.sin(h);   // the slat's long axis is (c, -sn): across the trench
      for (const o of [-.18, .18]) { const g = new THREE.BoxGeometry(.05, .05, .42); g.rotateY(h); g.translate(x + c * o, y + .025, z - sn * o); slat.push(g); }
      for (const k of [-1, 0, 1]) { const g = new THREE.BoxGeometry(.5, .025, .1); g.rotateY(h); g.translate(x - sn * k * .135, y + .0625, z - c * k * .135); slat.push(g); }
    }
    const merge = (list, mat, name) => {
      if (!list.length) return; let n = 0; for (const g of list) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = []; let o = 0;
      for (const g of list) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2); for (const i of g.index.array) idx.push(i + o); o += g.attributes.position.count; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
      const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = m.receiveShadow = true; scene.add(m);
    };
    merge(parts, bark, 'trench stakes'); merge(slat, planks, 'duckboards');
  }
}
