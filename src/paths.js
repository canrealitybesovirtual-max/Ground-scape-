// Line features of the map, built in code at real sizes on the real ground (world coordinates):
//  - Chain-link fences 2.2 m (60 mm posts every 3 m, top rail, mesh), garden fences (grey pickets, leaning, gaps)
//  - Barbed wire (angle-iron posts every 3 m, 5 strands), sandbag walls 1.2 m (bags in a stretcher bond)
//  - Belt conveyors (truss on A-frame trestles every 6 m, rubber belt on idlers), heating mains (two clad pipes on
//    T-stilts, lifted into an arch where they cross a road), crane rails on a concrete beam
//  - Narrow-gauge line (750 mm, timber sleepers), the main railway (1520 mm, concrete sleepers on ballast) with
//    plate-girder bridges where the river cuts under it, the power line (11 m concrete poles every 55 m,
//    crossarm, insulators, three sagging conductors), the 60 m lattice radio mast with its guy wires.
import * as THREE from 'three';
import { MAP } from './mapdata.js';
import { SITES } from './sites.js';
import { heightAt, LAKE_LEVEL, ROADS, RAIL, PADS, STREAMS } from './terrain.js';
import { slab } from './buildings.js';

const _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3(), _q = new THREE.Quaternion();
function member(add, k, a, b, sx, sz = sx) {   // a square member between two world points
  _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = _d.length(); if (L < .01) return;
  const g = slab(sx, L, sz); g.applyQuaternion(_q.setFromUnitVectors(_up, _d.normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); add(k, g);
}
function tube(add, k, a, b, r) {   // a round pipe between two world points
  _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = _d.length(); if (L < .01) return;
  const g = new THREE.CylinderGeometry(r, r, L + .02, 12, 1, true), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * Math.PI * r / .6, uv.getY(i) * L / .6);
  g.applyQuaternion(_q.setFromUnitVectors(_up, _d.normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); add(k, g);
}
const put = (add, k, g, x, y, z, ry = 0) => { if (ry) g.rotateY(ry); g.translate(x, y, z); add(k, g); };
// walk a polyline in steps of ds: f(x, z, heading, distance)
function walk(pts, ds, f) {
  let s = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), h = Math.atan2(bx - ax, bz - az);
    for (let t = (ds - s % ds) % ds; t <= L; t += ds) f(ax + (bx - ax) * t / L, az + (bz - az) * t / L, h, s + t);
    s += L;
  }
}
const segs = (pts, f) => { for (let i = 0; i < pts.length - 1; i++) f(pts[i], pts[i + 1]); };
function rnd(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const H = (x, z) => heightAt(x, z);
// openings in fences and wire: wherever a road, track or footpath crosses the line, and the plan's gates (a 'gate'
// barrier at a segment's middle). Without them a fence ran straight across the road into the yard and over the gates.
const crossAt = ([ax, az], [bx, bz], [cx, cz], [dx, dz]) => { const den = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx); if (!den) return null;
  const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / den, u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [ax + (bx - ax) * t, az + (bz - az) * t] : null; };
function openings(pts) {
  const ways = ROADS.map(r => [r.pts, r.w / 2 + .7]);
  for (const A of MAP.areas) for (const it of SITES[A.id]?.items || []) if (it.t === 'p' && it.k === 'path') ways.push([it.pts.map(([x, z]) => [A.x + x, A.z + z]), .6]);
  const o = [];
  for (let i = 0; i < pts.length - 1; i++) {
    for (const [w, half] of ways) for (let j = 0; j < w.length - 1; j++) { const c = crossAt(pts[i], pts[i + 1], w[j], w[j + 1]); if (c) o.push([c[0], c[1], half]); }
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, mz = (pts[i][1] + pts[i + 1][1]) / 2;
    for (const A of MAP.areas) for (const it of SITES[A.id]?.items || []) if (it.k === 'barrier' && /gate/.test(it.n) && Math.hypot(A.x + it.x - mx, A.z + it.z - mz) < 2.5) o.push([mx, mz, Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) / 2]);
  }
  return (x, z, pad = 0) => o.some(([ox, oz, h]) => Math.hypot(x - ox, z - oz) < h + pad);
}

export function buildPaths(add) {
  const r = rnd(4242);
  for (const A of MAP.areas) for (const it of SITES[A.id]?.items || []) {
    const pts = it.pts?.map(([x, z]) => [A.x + x, A.z + z]);
    if (it.t === 'p' && it.k === 'fence') /garden/.test(it.n) || (it.n === '' && A.id === 2) ? garden(add, pts, r) : chainlink(add, pts, it.n.match(/(\d\.\d) m/)?.[1] || 2.2);
    else if (it.t === 'p' && it.k === 'wire' && /barbed/.test(it.n)) barbed(add, pts);
    else if (it.t === 'p' && it.k === 'sandbags') sandbags(add, pts, r);
    else if (it.t === 'p' && it.k === 'pier') pier(add, pts, r);
    else if (it.t === 'p' && it.k === 'conveyor') /heating/.test(it.n) ? heating(add, pts) : conveyor(add, pts, it.n.match(/raised (\d+) m/)?.[1] || it.n.match(/raised (\d+) to/)?.[1] || null, it.n.match(/to (\d+) m/)?.[1]);
    else if (it.t === 'p' && it.k === 'rail') /crane/.test(it.n) || (it.n === '' && A.id === 1) ? craneRail(add, pts) : track(add, pts, .75, 'planks', -.03);
    else if (it.t === 'o' && it.k === 'mast' && /lattice/.test(it.n)) mast(add, A.x + it.x, A.z + it.z, (SITES[A.id].items.filter(q => q.k === 'wire' && /guy/.test(q.n) || (q.k === 'wire' && q.n === '' && A.id === 3))).map(q => [A.x + q.pts[1][0], A.z + q.pts[1][1]]));
  }
  track(add, MAP.narrow, .75, 'planks', -.03);
  railway(add, MAP.rail);
  powerLine(add, MAP.power);
}

// a boat pier on the lake: a 1.8 m deck of 140 mm boards on two stringers, 0.6 m over the water, braced post pairs
// every 2.5 m driven into the bed; boards worn, a few missing and some sagging
function pier(add, pts, r) {
  const y = LAKE_LEVEL + .6;
  walk(pts, .16, (x, z, h, s) => { if (r() < .04) return; const g = slab(1.8, .045, .14); g.rotateZ((r() - .5) * .03); put(add, 'planks', g, x, y + (r() - .5) * .02, z, h); });
  walk(pts, 2.5, (x, z, h) => {
    const c = Math.cos(h), sn = Math.sin(h);
    for (const sd of [-.8, .8]) { const px = x + c * sd, pz = z - sn * sd, b = Math.min(H(px, pz), y - .6) - .6;
      put(add, 'logs', new THREE.CylinderGeometry(.1, .11, y - b, 8), px, (y + b) / 2 - .03, pz); }
    put(add, 'planks', slab(1.9, .18, .08), x, y - .3, z, h);   // cross beam under the deck
  });
  for (const sd of [-.6, .6]) segs(pts, ([ax, az], [bx, bz]) => { const L = Math.hypot(bx - ax, bz - az), h = Math.atan2(bx - ax, bz - az), c = Math.cos(h), sn = Math.sin(h);
    put(add, 'planks', slab(.08, .16, L), (ax + bx) / 2 + c * sd, y - .11, (az + bz) / 2 - sn * sd, h); });
}

function chainlink(add, pts, h) {
  h = +h; const open = openings(pts);
  walk(pts, 3, (x, z) => { if (open(x, z)) return; const y = H(x, z); const g = new THREE.CylinderGeometry(.03, .03, h + .3, 8); put(add, 'steel', g, x, y + (h + .3) / 2 - .3, z); });
  segs(pts, ([ax, az], [bx, bz]) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 3));
    for (let i = 0; i < n; i++) {   // one mesh panel per bay, following the ground
      const x0 = ax + (bx - ax) * i / n, z0 = az + (bz - az) * i / n, x1 = ax + (bx - ax) * (i + 1) / n, z1 = az + (bz - az) * (i + 1) / n, y0 = H(x0, z0), y1 = H(x1, z1), l = L / n;
      if (open((x0 + x1) / 2, (z0 + z1) / 2, 1)) continue;
      const g = new THREE.BufferGeometry(), P = [x0, y0 + .05, z0, x1, y1 + .05, z1, x1, y1 + h, z1, x0, y0 + h, z0];
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, l / .6, 0, l / .6, h / .6, 0, h / .6], 2));
      g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); add('chain', g.toNonIndexed());
      member(add, 'steel', [x0, y0 + h, z0], [x1, y1 + h, z1], .04);
    }
  });
}
function garden(add, pts, r) {   // grey pickets on two rails, leaning, some gone
  segs(pts, ([ax, az], [bx, bz]) => {
    const L = Math.hypot(bx - ax, bz - az), h = Math.atan2(bx - ax, bz - az), lean = (r() - .5) * .25;
    for (let t = 0; t < L; t += .14) {
      if (r() < .1) continue;
      const x = ax + (bx - ax) * t / L, z = az + (bz - az) * t / L, y = H(x, z), ph = 1.1 + r() * .15, g = slab(.09, ph, .025);
      g.translate(0, ph / 2, 0); g.rotateX(lean); put(add, 'planks', g, x, y - .1, z, h + Math.PI / 2);
    }
    for (let t = 0; t < L; t += 2.5) { const x = ax + (bx - ax) * t / L, z = az + (bz - az) * t / L; put(add, 'logs', slab(.1, 1.3, .1), x, H(x, z) + .5, z); }
    for (let t = 0; t < L - .01; t += 2.5) { const t1 = Math.min(L, t + 2.5), a = [ax + (bx - ax) * t / L, 0, az + (bz - az) * t / L], b = [ax + (bx - ax) * t1 / L, 0, az + (bz - az) * t1 / L];   // the two rails the pickets are nailed to
      for (const ry of [.25, .85]) member(add, 'logs', [a[0], H(a[0], a[2]) + ry, a[2]], [b[0], H(b[0], b[2]) + ry, b[2]], .05, .09); }
  });
}
function barbed(add, pts) {
  const open = openings(pts);
  walk(pts, 3, (x, z, h) => open(x, z) || put(add, 'steel', slab(.05, 1.6, .05), x, H(x, z) + .6, z, h));
  segs(pts, ([ax, az], [bx, bz]) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 3);
    for (let i = 0; i < n; i++) { const x0 = ax + (bx - ax) * i / n, z0 = az + (bz - az) * i / n, x1 = ax + (bx - ax) * (i + 1) / n, z1 = az + (bz - az) * (i + 1) / n;
      if (open((x0 + x1) / 2, (z0 + z1) / 2, 1)) continue;
      for (let s = 0; s < 5; s++) member(add, 'steel', [x0, H(x0, z0) + .3 + s * .27, z0], [x1, H(x1, z1) + .3 + s * .27 - .04, z1], .008); } });
}
function sandbags(add, pts, r, courses = 8) {   // 0.6 x 0.35 x 0.15 m bags, stretcher bond, the top course a little ragged
  segs(pts, ([ax, az], [bx, bz]) => {
    const L = Math.hypot(bx - ax, bz - az), h = Math.atan2(bx - ax, bz - az);
    for (let c = 0; c < courses; c++) for (const off of [-.2, .2]) for (let t = (c % 2) * .3; t < L - .3; t += .6) {
      const x = ax + (bx - ax) * t / L + Math.cos(h) * off, z = az + (bz - az) * t / L - Math.sin(h) * off;
      if (c === courses - 1 && r() < .3) continue;
      const g = slab(.36, .15, .58); g.rotateZ((r() - .5) * .08); put(add, 'canvas', g, x, H(x, z) + .08 + c * .15, z, h + (r() - .5) * .08);
    }
  });
}
function conveyor(add, pts, rise, rise2) {   // ends: a fixed height over the ground (or rising to rise2 at the head), or (quarry) from the floor up to the rim
  const [a, b] = [pts[0], pts[pts.length - 1]], ya = H(...a) + (rise ? +rise : 1), yb = H(...b) + (rise2 ? +rise2 : rise ? +rise : 1.5);
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = uz, nz = -ux, Y = t => ya + (yb - ya) * t / L;
  for (const s of [-1, 1]) member(add, 'steel', [a[0] + nx * s * .55, ya, a[1] + nz * s * .55], [b[0] + nx * s * .55, yb, b[1] + nz * s * .55], .1, .25);
  for (let t = 0; t < L; t += 1.2) {
    const x = a[0] + ux * t, z = a[1] + uz * t, y = Y(t);
    for (const s of [-1, 1]) member(add, 'steel', [x + nx * s * .55, y, z + nz * s * .55], [x + ux * 1.2 + nx * s * .55, Y(t + 1.2) + .4, z + uz * 1.2 + nz * s * .55], .04);
    const g = new THREE.CylinderGeometry(.06, .06, 1, 8); g.rotateX(Math.PI / 2); put(add, 'steel', g, x, y + .2, z, Math.atan2(ux, uz) + Math.PI / 2);
  }
  member(add, 'rubber', [a[0], ya + .27, a[1]], [b[0], yb + .27, b[1]], .02, .8);
  for (let t = 3; t < L; t += 6) {   // A-frame trestles
    const x = a[0] + ux * t, z = a[1] + uz * t, y = Y(t), g0 = H(x, z);
    for (const s of [-1, 1]) member(add, 'steel', [x + nx * s * 1.1, g0, z + nz * s * 1.1], [x + nx * s * .55, y, z + nz * s * .55], .12);
    member(add, 'steel', [x + nx * .8, g0 + (y - g0) * .4, z + nz * .8], [x - nx * .8, g0 + (y - g0) * .4, z - nz * .8], .07);
  }
}
const nearRoad = (x, z) => MAP.roads.some(rd => rd.some((p, i) => i && distSeg(x, z, rd[i - 1], p) < 7));
function distSeg(x, z, [ax, az], [bx, bz]) { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); }
function heating(add, pts) {   // two 0.4 m mains in aluminium cladding on T-stilts; 5.5 m up where they cross a road, 3 m along the panel blocks' doors
  const top = [];   // heights along the line, eased between low runs and the arches
  walk(pts, 1, (x, z) => top.push([x, z, nearRoad(x, z) ? 5.5 : x > 370 ? 3 : 1.4]));
  for (let i = 0; i < top.length; i++) { let m = 0; for (let j = Math.max(0, i - 6); j <= Math.min(top.length - 1, i + 6); j++) m = Math.max(m, top[j][2] - Math.abs(i - j) * .7); top[i][3] = H(top[i][0], top[i][1]) + Math.max(top[i][2], m); }
  for (let i = 0; i < top.length - 1; i++) {
    const [x0, z0, , y0] = top[i], [x1, z1, , y1] = top[i + 1], nx = z1 - z0, nz = -(x1 - x0);
    for (const s of [-.3, .3]) tube(add, 'steel', [x0 + nx * s, y0, z0 + nz * s], [x1 + nx * s, y1, z1 + nz * s], .2);
    if (i % 5 === 0) { const g0 = H(x0, z0); member(add, 'concrete', [x0, g0 - .2, z0], [x0, y0 - .25, z0], .25); member(add, 'steel', [x0 + nx * .6, y0 - .25, z0 + nz * .6], [x0 - nx * .6, y0 - .25, z0 - nz * .6], .12); }
  }
}
function craneRail(add, pts) { segs(pts, ([ax, az], [bx, bz]) => { const ya = H(ax, az), yb = H(bx, bz); member(add, 'concrete', [ax, ya, az], [bx, yb, bz], .6, .4); member(add, 'steel', [ax, ya + .27, az], [bx, yb + .27, bz], .07, .12); }); }
function ballast(add, pts, tw, bed, yOf) {   // the stone prism the sleepers lie in: flat top, 1:1.5 sides down to the ground
  const S = []; walk(pts, 2, (x, z, h) => S.push(sec(x, z, h)));
  function sec(x, z, h) {
    const top = yOf(x, z) + bed, nx = Math.cos(h), nz = -Math.sin(h), o = []; if (top - bed - H(x, z) > 2.5) return null;   // a bridge spans it
    for (const s of [-1, 1]) { const bw = tw + 1.5 * Math.max(.05, top - H(x + nx * s * tw, z + nz * s * tw)), bx = x + nx * s * bw, bz = z + nz * s * bw;
      o.push([x + nx * s * tw, top, z + nz * s * tw, s * tw], [bx, H(bx, bz) - .15, bz, s * bw]); }
    return o;   // left top, left toe, right top, right toe
  }
  const pos = [], uv = []; let run = 0;
  const quad = (a, b, c, d, va, vb) => {   // a-b along this section, c-d the next one; wound to face up
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2], up = uz * wx - ux * wz;
    const T = up >= 0 ? [a, b, c, b, d, c] : [a, c, b, b, c, d], U = { a: [a[3], va], b: [b[3], va], c: [c[3], vb], d: [d[3], vb] };
    for (const p of T) { pos.push(p[0], p[1], p[2]); const k = p === a ? 'a' : p === b ? 'b' : p === c ? 'c' : 'd'; uv.push(U[k][0] / 1.5, U[k][1] / 1.5); }
  };
  for (let i = 0; i < S.length - 1; i++) {
    if (!S[i] !== !S[i + 1]) { const [lt, lo, rt, ro] = S[i] || S[i + 1]; for (const T of [[lo, lt, rt], [lo, rt, ro], [lo, rt, lt], [lo, ro, rt]]) for (const p of T) { pos.push(p[0], p[1], p[2]); uv.push(p[3] / 1.5, p[1] / 1.5); } }   // the embankment's end at a bridge abutment
    if (!S[i] || !S[i + 1]) continue;
    const [lt, lo, rt, ro] = S[i], [lt2, lo2, rt2, ro2] = S[i + 1], v0 = run, v1 = run += Math.hypot(lt2[0] - lt[0], lt2[2] - lt[2]);
    quad(lo, lt, lo2, lt2, v0, v1); quad(lt, rt, lt2, rt2, v0, v1); quad(rt, ro, rt2, ro2, v0, v1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); add('road', g);
}
// sleepers on a bed, two rails; heights follow the graded ground, or an override (bridges)
function track(add, pts, gauge, sleeperK, bed, yOf = H) {
  const half = gauge / 2 + .035, len = gauge + .9;
  if (bed > .2) ballast(add, pts, len / 2 + .35, bed, yOf);
  walk(pts, gauge > 1 ? .55 : .7, (x, z, h) => put(add, sleeperK, slab(len, .14, .2), x, yOf(x, z) + bed + .07, z, h));
  segs(pts, ([ax, az], [bx, bz]) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 4), nx = (bz - az) / L, nz = -(bx - ax) / L;
    for (let i = 0; i < n; i++) {
      const x0 = ax + (bx - ax) * i / n, z0 = az + (bz - az) * i / n, x1 = ax + (bx - ax) * (i + 1) / n, z1 = az + (bz - az) * (i + 1) / n;
      for (const s of [-1, 1]) member(add, 'steel', [x0 + nx * s * half, yOf(x0, z0) + bed + .2, z0 + nz * s * half], [x1 + nx * s * half, yOf(x1, z1) + bed + .2, z1 + nz * s * half], .07, .13);
    }
  });
}
function railway(add, pts) {   // 1520 mm on concrete sleepers and ballast; plate girders over the dips the river cuts
  // on terrain.js RAIL's even grade (the ground is cut and filled to it; the river crossings are open under it)
  const n = RAIL.y.length - 1, [[ax, az], [bx, bz]] = pts, L = Math.hypot(bx - ax, bz - az);
  const yAt = (x, z) => { const f = Math.max(0, Math.min(n, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L / L * n)), i = Math.min(n - 1, Math.floor(f)); return RAIL.y[i] + (RAIL.y[i + 1] - RAIL.y[i]) * (f - i); };
  track(add, pts, 1.52, 'concrete', .35, yAt);
  for (let i = 0; i <= n; i++) {
    const [x, z] = RAIL.pts[i], g = H(x, z), y = RAIL.y[i];
    if (y - g > 2.5) {   // on a bridge (the river gorge): deck girders, piers every 16 m, railings; lower dips are filled by the embankment
      for (const s of [-1, 1]) put(add, 'steel', slab(2.05, 1.1, .03), x, y - .2, z + s * 1.4);
      if (i % 8 === 0) put(add, 'concrete', slab(4, y - g + 1, 1.4), x, g + (y - g) / 2 - .5, z);
      for (const s of [-1, 1]) put(add, 'steel', slab(2.05, .04, .04), x, y + 1.2, z + s * 1.9);
      put(add, 'steel', slab(2.05, .12, 3.2), x, y + .25, z);
    }
  }
}
function powerLine(add, pts) {   // 11 m concrete poles every 55 m, a crossarm with three insulators, sagging conductors
  const taken = (x, z) => ROADS.some(r => r.pts.some((p, i) => i && distSeg(x, z, r.pts[i - 1], p) < r.w / 2 + 1)) || Math.abs(z - MAP.rail[0][1]) < 4 || STREAMS.some(st => st.pts.some(([a, b]) => Math.hypot(a - x, b - z) < st.half * 1.9 + 1.5))
    || PADS.some(({ A, it }) => { const c = Math.cos(it.r || 0), s = Math.sin(it.r || 0), dx = x - A.x - it.x, dz = z - A.z - it.z; return Math.abs(dx * c + dz * s) < it.w / 2 + 1 && Math.abs(-dx * s + dz * c) < it.d / 2 + 1; });
  const poles = []; let next = 0; walk(pts, 1, (x, z, h, s) => { if (s < next || taken(x, z)) return; poles.push([x, z, h, H(x, z)]); next = Math.max(next + 55, s + 20); });   // every 55 m, moved on along the line where a road, the railway, water or a building is
  for (const [x, z, h, y] of poles) {
    const g = new THREE.CylinderGeometry(.13, .2, 12, 10); put(add, 'concrete', g, x, y + 5.5, z);
    put(add, 'steel', slab(2.6, .12, .12), x, y + 10.6, z, h);
    for (const s of [-1, 0, 1]) { const ins = new THREE.CylinderGeometry(.06, .08, .35, 8); put(add, 'rubber', ins, x + Math.cos(h) * s * 1.1, y + 10.85 + (s ? 0 : .3), z - Math.sin(h) * s * 1.1); }
  }
  for (let i = 0; i < poles.length - 1; i++) {
    const [x0, z0, h0, y0] = poles[i], [x1, z1, h1, y1] = poles[i + 1];
    for (const s of [-1, 0, 1]) {
      const a = [x0 + Math.cos(h0) * s * 1.1, y0 + 11.05 + (s ? 0 : .3), z0 - Math.sin(h0) * s * 1.1], b = [x1 + Math.cos(h1) * s * 1.1, y1 + 11.05 + (s ? 0 : .3), z1 - Math.sin(h1) * s * 1.1];
      let prev = a; for (let k = 1; k <= 8; k++) { const t = k / 8, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 1.6 * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; member(add, 'rubber', prev, p, .022); prev = p; }   // 1.6 m sag
    }
  }
}
function mast(add, x, z, anchors) {   // 60 m guyed lattice: triangular, 1.2 m faces, legs, zig-zag bracing every 1.5 m
  const y = H(x, z), Ht = 60, R = .7, leg = k => [x + Math.cos(k * 2.094) * R, z + Math.sin(k * 2.094) * R];
  for (let k = 0; k < 3; k++) { const [lx, lz] = leg(k); member(add, 'steel', [lx, y, lz], [lx, y + Ht, lz], .08); }
  for (let h = 0; h < Ht; h += 1.5) for (let k = 0; k < 3; k++) { const [ax, az] = leg(k), [bx, bz] = leg(k + 1); member(add, 'steel', [ax, y + h, az], [bx, y + h + 1.5, bz], .03); member(add, 'steel', [ax, y + h, az], [bx, y + h, bz], .03); }
  put(add, 'concrete', slab(2.4, .5, 2.4), x, y + .1, z);
  for (const [ax, az] of anchors) for (const hh of [20, 40, 58]) member(add, 'steel', [x, y + hh, z], [ax, H(ax, az) + .3, az], .012);
  for (const [ax, az] of anchors) put(add, 'concrete', slab(1.2, .6, 1.2), ax, H(ax, az) + .1, az);
}
