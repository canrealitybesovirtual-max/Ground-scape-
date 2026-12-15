// Blackpine terrain (step 5 grey-box): one height grid (2.5 m) built from mapdata.mapHeight, then
// shaped like real ground work: building pads levelled, road beds graded, lake and river beds carved.
// The same grid is the ground mesh, the walking height and the vegetation mask, so nothing floats.
// Rule (owner): the map is never flat; levelling only under buildings and road beds.
import * as THREE from 'three';
import { MAP, mapHeight, smoothPath, fbm } from './mapdata.js';
import { SITES, LANDMARKS } from './sites.js';

export const HALF = 500, EXT = 600, STEP = 2.5, N = Math.round(EXT * 2 / STEP) + 1;
const H = new Float32Array(N * N);
const gi = x => (x + EXT) / STEP;
const at = (i, j) => H[Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i))];
// walking height: the same triangles as the mesh (diagonal from (i, j+1) to (i+1, j))
export function heightAt(x, z) {
  const fx = gi(x), fz = gi(z), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
const smooth01 = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
const world = (A, x, z) => [A.x + x, A.z + z];

// world polylines: map roads and tracks, plus the site plans' own roads and tracks
export const ROADS = [];
for (const r of MAP.roads) ROADS.push({ pts: r, w: 6, k: 'road' });
for (const t of MAP.tracks) ROADS.push({ pts: t, w: 3.2, k: 'track' });
const onRoad = (x, z) => ROADS.some(r => r.pts.some((p, i) => { if (!i) return false; const [ax, az] = r.pts[i - 1], dx = p[0] - ax, dz = p[1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - t * dx, z - az - t * dz) < 1.5; }));
for (const A of MAP.areas) for (const it of SITES[A.id]?.items || []) if (it.t === 'p' && (it.k === 'road' || it.k === 'track') && !/^snapped/.test(it.n)) {   // the crash's approach is broken trees (world.js), not a track
  const pts = it.pts.map(([x, z]) => world(A, x, z));
  if (!pts.every(([x, z]) => onRoad(x, z))) ROADS.push({ pts, w: it.k === 'road' ? 6 : 3.2, k: it.k, ramp: /ramp/.test(it.n) });   // ramp: one even grade top to bottom (cut into the walls)   // a site plan drawing a map road again: one road, not two ribbons z-fighting
}
const resample = (pts, ds) => {
  const o = []; for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / ds));
    for (let k = 0; k < n; k++) o.push([x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n]);
  } o.push(pts[pts.length - 1]); return o;
};
// stamp a band along a path: target(height list per sample), half width, shoulder
function band(pts, target, half, shoulder, mode) {
  const best = new Map();
  pts.forEach(([x, z], s) => {
    const R = half + shoulder, i0 = Math.floor(gi(x - R)), i1 = Math.ceil(gi(x + R)), j0 = Math.floor(gi(z - R)), j1 = Math.ceil(gi(z + R));
    for (let j = Math.max(0, j0); j <= Math.min(N - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(N - 1, i1); i++) {
      const d = Math.hypot(-EXT + i * STEP - x, -EXT + j * STEP - z), k = j * N + i, b = best.get(k);
      if (d <= R && (!b || d < b[0])) best.set(k, [d, target[s]]);
    }
  });
  for (const [k, [d, t]] of best) {
    const w = 1 - smooth01((d - half) / shoulder);
    H[k] = mode === 'carve' ? Math.min(H[k], H[k] + (t - H[k]) * w) : H[k] + (t - H[k]) * w;
  }
}
const inPoly = (x, z, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };

// ---------- build the grid ----------
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = -EXT + i * STEP, z = -EXT + j * STEP;
  H[j * N + i] = mapHeight(x, z) + (fbm(x * .06, z * .06) - .5) * .9 + (fbm(x * .25 + 3, z * .25) - .5) * .25;   // knolls and hummocks underfoot
}
// lake: level just under the lowest shore point, bed deepening away from the shore (up to 4 m)
export const LAKE = smoothPath([...MAP.lake, MAP.lake[0]]);
export const LAKE_LEVEL = Math.min(...LAKE.map(([x, z]) => heightAt(x, z))) - .4;
{
  const xs = LAKE.map(p => p[0]), zs = LAKE.map(p => p[1]);
  const W = 60;   // the shore rises from the water over up to 60 m (a bank that meets the hills, not a wall at a fixed distance)
  for (let j = Math.floor(gi(Math.min(...zs) - W)); j <= Math.ceil(gi(Math.max(...zs) + W)); j++) for (let i = Math.floor(gi(Math.min(...xs) - W)); i <= Math.ceil(gi(Math.max(...xs) + W)); i++) {
    if (i < 0 || j < 0 || i >= N || j >= N) continue;
    const x = -EXT + i * STEP, z = -EXT + j * STEP; let dmin = 1e9;
    for (let k = 0; k < LAKE.length - 1; k++) {   // distance to the shore line itself (its segments, not its points)
      const [ax, az] = LAKE[k], [bx, bz] = LAKE[k + 1], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      dmin = Math.min(dmin, Math.hypot(ax + dx * t - x, az + dz * t - z));
    }
    if (inPoly(x, z, LAKE)) H[j * N + i] = Math.min(H[j * N + i], LAKE_LEVEL - .5 - Math.min(4, dmin * .09));
    else if (dmin < W) H[j * N + i] = Math.max(LAKE_LEVEL + .15 + dmin * .05, Math.min(H[j * N + i], LAKE_LEVEL + .4 + dmin * .14 + dmin * dmin * .006));   // gentle shore, steepening up into the hills
  }
}
// flooded pits (site plan 'pool'): a bowl dug below the ground's lowest point round it, rainwater standing 0.3 m under that rim
export const POOLS = [];
for (const A of MAP.areas) for (const it of SITES[A.id]?.items || []) {
  if (it.k !== 'pool') continue;
  const cx = A.x + it.x, cz = A.z + it.z, r = it.r; let rim = Infinity;
  for (let a = 0; a < 6.28; a += .3) rim = Math.min(rim, heightAt(cx + Math.cos(a) * (r + 2), cz + Math.sin(a) * (r + 2)));
  const lvl = rim - .3;
  for (let j = Math.floor(gi(cz - r - 3)); j <= Math.ceil(gi(cz + r + 3)); j++) for (let i = Math.floor(gi(cx - r - 3)); i <= Math.ceil(gi(cx + r + 3)); i++) {
    const x = -EXT + i * STEP, z = -EXT + j * STEP, d = Math.hypot(x - cx, z - cz), wob = r * (1 + .1 * Math.sin(Math.atan2(z - cz, x - cx) * 3 + 1));
    if (d < wob) H[j * N + i] = Math.min(H[j * N + i], lvl - .4 - 2.2 * (1 - (d / wob) ** 2));   // the bed: 2.6 m deep in the middle
    else if (d < wob + 3) H[j * N + i] = Math.min(H[j * N + i], lvl + .1 + (d - wob) * .5);   // a steep dug bank
  }
  POOLS.push({ x: cx, z: cz, r: r + 1.2, lvl });
}
// river and creek: water level follows the valley (smoothed lowest ground, falling downstream), bed carved
export const STREAMS = [];
for (const [pts, half, depth] of [[MAP.river, 4, 1.3], [MAP.creek, 1.5, .6]]) {
  const p = resample(smoothPath(pts), 2.5), raw = p.map(([x, z]) => heightAt(x, z)), lvl = raw.map((_, s) => {
    let m = 1e9; for (let k = Math.max(0, s - 10); k <= Math.min(raw.length - 1, s + 10); k++) m = Math.min(m, raw[k]); return m - .6;
  });
  for (let s = 1; s < lvl.length; s++) lvl[s] = Math.min(lvl[s], lvl[s - 1] + .02);   // never flows uphill (gently)
  band(p, lvl.map(l => l - depth), half, half * 1.6, 'carve');
  STREAMS.push({ pts: p, lvl, half });
}
// road beds: the road follows the ground smoothed over ~40 m (real grading), shoulders blend back.
// Where one crosses the creek it rides an embankment over a concrete culvert pipe (CULVERTS: world.js lays the
// pipes): the grade dips or rises to 0.6 m of cover over the pipe, at most 5 m of fill, over +-30 m.
export const CULVERT_R = .63;   // pipe radius (the scanned 1.94 m pipe at 0.65)
export const CULVERTS = [];
for (const r of ROADS) {
  const c0 = CULVERTS.length, p = resample(r.pts, 2), raw = p.map(([x, z]) => heightAt(x, z));
  const t = r.ramp ? raw.map((_, s) => raw[0] + (raw[raw.length - 1] - raw[0]) * s / (raw.length - 1)) : raw.map((_, s) => { let a = 0, n = 0; for (let k = Math.max(0, s - 10); k <= Math.min(raw.length - 1, s + 10); k++) { a += raw[k]; n++; } return a / n; });
  for (const st of STREAMS) {
    let best = null; st.pts.forEach(([x, z], s) => p.forEach(([a, b], k) => { const d = Math.hypot(x - a, z - b); if (d < 3 && (!best || d < best.d)) best = { d, s, k }; }));
    if (!best) continue;
    const { s, k } = best, q = st.pts, sp = [q[Math.min(q.length - 1, s + 2)][0] - q[Math.max(0, s - 2)][0], q[Math.min(q.length - 1, s + 2)][1] - q[Math.max(0, s - 2)][1]], sl = Math.hypot(...sp);
    const rd = [p[Math.min(p.length - 1, k + 2)][0] - p[Math.max(0, k - 2)][0], p[Math.min(p.length - 1, k + 2)][1] - p[Math.max(0, k - 2)][1]], rl = Math.hypot(...rd);
    const water = st.lvl[s], top = Math.max(water + .15 + 2 * CULVERT_R + .6, t[k] - 5);
    for (let j = 0; j < t.length; j++) { const w = 1 - smooth01((Math.abs(j - k) * 2 - 6) / 24); if (w > 0) t[j] += (top - t[j]) * w; }
    const sin = Math.max(.5, Math.abs(sp[0] * rd[1] - sp[1] * rd[0]) / sl / rl), half = r.w / 2 + .5 + (r.k === 'road' ? 5 : 3);
    CULVERTS.push({ x: p[k][0], z: p[k][1], dx: sp[0] / sl, dz: sp[1] / sl, y: water - .15 + CULVERT_R, len: 2 * half / sin + 1.5 });
  }
  band(p, t, r.w / 2 + .5, r.k === 'road' ? 5 : 3);
  for (const c of CULVERTS.slice(c0)) {   // the pipe runs out to where the fill falls below its lower half: the ends stand proud of the bank, open to the water
    const run = sg => { let d = 0; while (d < 40 && heightAt(c.x + c.dx * sg * (d + .25), c.z + c.dz * sg * (d + .25)) > c.y - CULVERT_R * .5) d += .25; return d; };
    const a = run(-1), b = run(1); c.x += c.dx * (b - a) / 2; c.z += c.dz * (b - a) / 2; c.len = a + b + .3;
  }
  r.samp = p;
}
// building pads: each footprint levelled to its mean ground height, banks blended over 3 m
export const PADS = [];
for (const A of MAP.areas) for (const it of SITES[A.id]?.items || []) {
  if (it.t !== 'b' || it.k === 'under') continue;
  const c = Math.cos(it.r || 0), s = Math.sin(it.r || 0), cx = A.x + it.x, cz = A.z + it.z, hw = it.w / 2, hd = it.d / 2;
  const toW = (u, v) => [cx + u * c - v * s, cz + u * s + v * c];   // canvas-style rotation, as the plans draw it
  let m = 0, n = 0; for (let u = -1; u <= 1; u += .5) for (let v = -1; v <= 1; v += .5) { const [x, z] = toW(u * hw, v * hd); m += heightAt(x, z); n++; } m /= n;
  const R = Math.hypot(hw, hd) + 4;
  for (let j = Math.floor(gi(cz - R)); j <= Math.ceil(gi(cz + R)); j++) for (let i = Math.floor(gi(cx - R)); i <= Math.ceil(gi(cx + R)); i++) {
    if (i < 0 || j < 0 || i >= N || j >= N) continue;
    const dx = -EXT + i * STEP - cx, dz = -EXT + j * STEP - cz, u = dx * c + dz * s, v = -dx * s + dz * c;
    const d = Math.max(Math.abs(u) - hw, Math.abs(v) - hd, 0), w = 1 - smooth01((d - .5) / 3);
    H[j * N + i] += (m - H[j * N + i]) * w;
  }
  PADS.push({ A, it, y: m });
}

// ---------- vegetation mask (2 m cells over the playable square): 1 = no trees (clearings: grass and weeds grow back), 2 = bare (roads, pads, water, rails) ----------
const MC = 500, CLEAR = new Uint8Array(MC * MC), mi = x => Math.floor((x + HALF) / 2);
const mark = (x, z, r, v = 1) => { for (let j = mi(z - r); j <= mi(z + r); j++) for (let i = mi(x - r); i <= mi(x + r); i++) if (i >= 0 && j >= 0 && i < MC && j < MC && Math.hypot(i * 2 - HALF + 1 - x, j * 2 - HALF + 1 - z) <= r) CLEAR[j * MC + i] = Math.max(CLEAR[j * MC + i], v); };
for (const A of MAP.areas) {
  if (A.w) { for (let z = A.z - A.h / 2; z <= A.z + A.h / 2; z += 2) for (let x = A.x - A.w / 2; x <= A.x + A.w / 2; x += 2) mark(x, z, 1.5); }
  else if (A.r && A.clear) mark(A.x, A.z, A.r * .92);
}
for (const r of ROADS) for (const [x, z] of r.samp) { mark(x, z, r.w / 2 + 1.5); mark(x, z, r.w / 2 + .3, 2); }
for (const [x, z] of resample(MAP.power, 3)) mark(x, z, 13);
for (const st of STREAMS) for (const [x, z] of st.pts) { mark(x, z, st.half + 2); mark(x, z, st.half, 2); }
for (const [x, z] of resample(MAP.rail, 3)) { mark(x, z, 4); mark(x, z, 2, 2); }
for (const A of MAP.areas) for (const it of SITES[A.id]?.items || []) if (it.t === 'p' && it.k === 'path')   // footpaths: a trodden earth line under a 3 m gap in the trees
  for (const [x, z] of resample(it.pts.map(([px, pz]) => world(A, px, pz)), 2)) { mark(x, z, 1.8); mark(x, z, 1.05, 2); }
for (const A of MAP.areas) for (const it of SITES[A.id]?.items || []) if (it.t === 'p' && it.k === 'trench')   // dug trenches: spoil and trampled ground round them, nothing grows in them
  for (const [x, z] of resample(it.pts.map(([px, pz]) => world(A, px, pz)), 1)) { mark(x, z, 2.5); mark(x, z, 1.3, 2); }
for (const [x, z] of resample(MAP.narrow, 3)) { mark(x, z, 4.5); mark(x, z, 1.2, 2); }   // a 9 m cut: spruce branches clear the loading gauge
for (const A of MAP.areas) for (const it of SITES[A.id]?.items || []) if (it.k === 'rail' && /narrow-gauge/.test(it.n))   // site spurs: the same cleared corridor and ballast
  for (const [x, z] of resample(it.pts.map(([px, pz]) => [A.x + px, A.z + pz]), 3)) { mark(x, z, 4.5); mark(x, z, 1.2, 2); }
{ const xs = LAKE.map(p => p[0]), zs = LAKE.map(p => p[1]); for (let z = Math.min(...zs); z < Math.max(...zs); z += 2) for (let x = Math.min(...xs); x < Math.max(...xs); x += 2) if (inPoly(x, z, LAKE)) mark(x, z, 4, 2); }
for (const P of PADS) { mark(P.A.x + P.it.x, P.A.z + P.it.z, Math.hypot(P.it.w, P.it.d) / 2 + 2); const it = P.it, c = Math.cos(it.r || 0), sn = Math.sin(it.r || 0), cx = P.A.x + it.x, cz = P.A.z + it.z;   // the footprint itself bare (floors, inside)
  for (let u = -it.w / 2 - 1; u <= it.w / 2 + 1; u += 1.5) for (let v = -it.d / 2 - 1; v <= it.d / 2 + 1; v += 1.5) mark(cx + u * c - v * sn, cz + u * sn + v * c, 1.1, 2); }
for (const sp of MAP.spawns) mark(sp.x, sp.z, 7, 2);
for (const L of LANDMARKS) mark(L.x, L.z, L.clear);   // no tree grows through a boulder or a fire ring
for (const P of POOLS) mark(P.x, P.z, P.r, 2);
for (const A of MAP.areas) for (const it of SITES[A.id]?.items || []) if (it.k === 'pit' && /floor/.test(it.n)) mark(A.x + it.x, A.z + it.z, it.r * .92, 2);   // a working quarry floor: blasted rock and gravel, nothing grows   // spawn points: a small open spot
export function isClear(x, z) { const i = mi(x), j = mi(z); return i < 0 || j < 0 || i >= MC || j >= MC || CLEAR[j * MC + i] > 0; }
export function vegMask() {   // the mask for the ground shader: 0 forest floor, .5 clearing (grass come back), 1 bare (roads, pads, water); 2 m cells
  const d = new Uint8Array(MC * MC); for (let i = 0; i < d.length; i++) d[i] = CLEAR[i] * 127;
  const t = new THREE.DataTexture(d, MC, MC, THREE.RedFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
// water level near the shores (2 m cells, -100 where no water within reach): the ground shader darkens and wets the bank
export function waterLevelMap() {
  const L = new Float32Array(MC * MC).fill(-100), D = new Float32Array(MC * MC).fill(1e9);
  const stamp = (x, z, r, lvl) => { for (let j = mi(z - r); j <= mi(z + r); j++) for (let i = mi(x - r); i <= mi(x + r); i++) {
    if (i < 0 || j < 0 || i >= MC || j >= MC) continue; const d = Math.hypot(i * 2 - HALF + 1 - x, j * 2 - HALF + 1 - z); if (d <= r && d < D[j * MC + i]) { D[j * MC + i] = d; L[j * MC + i] = lvl; } } };
  for (const st of STREAMS) st.pts.forEach(([x, z], s) => stamp(x, z, st.half * 1.9 + 4, st.lvl[s]));
  for (const P of POOLS) stamp(P.x, P.z, P.r + 5, P.lvl);
  { const xs = LAKE.map(p => p[0]), zs = LAKE.map(p => p[1]); for (let z = Math.min(...zs) - 6; z < Math.max(...zs) + 6; z += 2) for (let x = Math.min(...xs) - 6; x < Math.max(...xs) + 6; x += 2) if (heightAt(x, z) < LAKE_LEVEL + 1.5) stamp(x, z, 1.5, LAKE_LEVEL); }
  const t = new THREE.DataTexture(Uint16Array.from(L, THREE.DataUtils.toHalfFloat), MC, MC, THREE.RedFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}
export function isBare(x, z) { const i = mi(x), j = mi(z); return i < 0 || j < 0 || i >= MC || j >= MC || CLEAR[j * MC + i] === 2; }
export function slopeAt(x, z) { return Math.hypot(heightAt(x + 1, z) - heightAt(x - 1, z), heightAt(x, z + 1) - heightAt(x, z - 1)) / 2; }

// the final heightfield as a half-float texture (water shader: depth under the surface per pixel); u = (x + EXT) / (2 EXT)
export function heightTexture() {
  const t = new THREE.DataTexture(Uint16Array.from(H, THREE.DataUtils.toHalfFloat), N, N, THREE.RedFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t;
}

// ---------- meshes: ground chunks (100 m, culled), lake and stream water, road and track surfaces ----------
export function buildTerrain(scene, mats) {
  const CH = 100, cells = CH / STEP, group = new THREE.Group(); group.name = 'terrain';
  for (let cz = -EXT; cz < EXT; cz += CH) for (let cx = -EXT; cx < EXT; cx += CH) {
    const g = new THREE.PlaneGeometry(CH, CH, cells, cells); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k) + cx + CH / 2, z = p.getZ(k) + cz + CH / 2;
      p.setXYZ(k, x, at(Math.round(gi(x)), Math.round(gi(z))), z); uv.setXY(k, x / 3, -z / 3);
    }
    g.computeVertexNormals(); g.computeBoundingSphere();
    group.add(new THREE.Mesh(g, mats.ground));
  }
  scene.add(group);
  // lake surface (flat, dark, catches the sky)
  const shape = new THREE.Shape(LAKE.map(([x, z]) => new THREE.Vector2(x, -z)));
  const lg = new THREE.ShapeGeometry(shape, 4); lg.rotateX(-Math.PI / 2); lg.translate(0, LAKE_LEVEL, 0);
  scene.add(new THREE.Mesh(lg, mats.water));
  for (const P of POOLS) { const pg = new THREE.CircleGeometry(P.r, 40); pg.rotateX(-Math.PI / 2); pg.translate(P.x, P.lvl, P.z); scene.add(new THREE.Mesh(pg, mats.water)); }   // the bank hides the circle's edge
  // ribbons: streams at their level; roads 5 cm over the graded bed, with a vertex every ~1 m across so a
  // cambered or cross-sloping bed never pokes through the middle of the gravel
  const ribbon = (pts, half, yOf, mat, flow = 0, cols = 2) => {   // flow: +-1 downstream along the points (water: ripples carried by the current)
    const pos = [], idx = [], uv = [], fl = []; let L = 0;
    pts.forEach(([x, z], s) => {
      const [ax, az] = pts[Math.max(0, s - 1)], [bx, bz] = pts[Math.min(pts.length - 1, s + 1)], tl = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / tl, nz = (bx - ax) / tl;
      if (s) L += Math.hypot(x - pts[s - 1][0], z - pts[s - 1][1]);
      for (let c = 0; c < cols; c++) { const sd = c / (cols - 1) * 2 - 1, px = x + nx * half * sd, pz = z + nz * half * sd; pos.push(px, yOf(px, pz, s), pz); uv.push(sd * half / 3, L / 3); fl.push((bx - ax) / tl * flow, (bz - az) / tl * flow); }
      if (s) for (let c = 0; c < cols - 1; c++) { const a = (s - 1) * cols + c, b = a + cols; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    if (flow) g.setAttribute('aFlow', new THREE.Float32BufferAttribute(fl, 2));
    g.setIndex(idx); g.computeVertexNormals(); scene.add(new THREE.Mesh(g, mat));
  };
  for (const st of STREAMS) ribbon(st.pts, st.half * 1.9, (x, z, s) => st.lvl[s], mats.stream, st.lvl[0] >= st.lvl[st.lvl.length - 1] ? 1 : -1);
  for (const r of ROADS) ribbon(resample(r.pts, 1), r.w / 2, (x, z) => heightAt(x, z) + .05, r.k === 'road' ? mats.road : mats.track, 0, Math.ceil(r.w) + 1);   // a row every 1 m: follows the 2.5 m ground folds
  return group;
}
