// Caves in the Pine quarry (area 6): natural passages driven into the hill from the foot of the upper face.
// One description drives everything: the passage mesh (Poly Haven "Rock Face 03" scan on the walls, wet mud
// on the floor), where you can walk below the forest floor, the cut in the cliff at each mouth (the terrain
// shader drops its fragments inside the passage's arch), and the darkness inside.
//  - Cross-section: a flat floor under an elliptical arch, w x h at the mouth, wandering in size further in;
//    the walls are pushed in and out by noise (only outward in the first 8 m, so the cut in the cliff is
//    always inside the rock and no gap opens round the mouth).
//  - The floor ramps down 25 % for the first 8 m (the roof goes under the hill within ~3 m), then 5 %.
//  - The passage mesh is clipped where it comes out of the hill (each vertex knows its height over the
//    terrain), so the mouth is exactly where the tube meets the cliff.
import * as THREE from 'three';
import { SITES } from './sites.js';
import { MAP, fbm } from './mapdata.js';
import { heightAt } from './terrain.js';

const MOUTH = 8, DS = .5;   // straight entry leg (m), centreline sample step
const floorOf = (s, fl0) => fl0 - Math.min(s, MOUTH) * .25 - Math.max(0, s - MOUTH) * .05;
export const CAVES = [];
for (const A of MAP.areas) for (const it of SITES[A.id]?.items || []) if (it.k === 'cave' && it.pts) {
  const P = it.pts.map(([x, z]) => [A.x + x, A.z + z]), [mx, mz] = P[0];
  const d0 = Math.hypot(P[1][0] - mx, P[1][1] - mz), ux = (P[1][0] - mx) / d0, uz = (P[1][1] - mz) / d0;
  // centreline: the straight entry leg, then a Catmull-Rom curve through the rest of the plan points
  let ctrl = [[mx + ux * MOUTH, mz + uz * MOUTH], [mx + ux * (MOUTH + 6), mz + uz * (MOUTH + 6)], ...P.slice(d0 < MOUTH + 9 && P.length > 2 ? 2 : 1)];   // the entry heading held 6 m on, then the rest of the plan (a close second point only set the heading)
  for (let it2 = 0; it2 < 4; it2++) {   // Chaikin: round the plan's corners wide, so the rings never fold over on the inside of a bend
    const o = [ctrl[0]]; for (let i = 0; i < ctrl.length - 1; i++) { const a = ctrl[i], b = ctrl[i + 1]; o.push([.75 * a[0] + .25 * b[0], .75 * a[1] + .25 * b[1]], [.25 * a[0] + .75 * b[0], .25 * a[1] + .75 * b[1]]); }
    o.push(ctrl[ctrl.length - 1]); ctrl = o;
  }
  const line = [[mx, mz]];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    for (let k = 0; k < 3; k++) { const t = k / 3, t2 = t * t, t3 = t2 * t; line.push([0, 1].map(j => .5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3))); }
  }
  line.push(ctrl[ctrl.length - 1]);
  let L = 0; for (let i = 1; i < line.length; i++) L += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
  const fl0 = heightAt(mx, mz), seed = CAVES.length * 17.3, S = [];
  const at = s => {   // point, direction, floor and section at distance s along the line
    let acc = 0; for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (acc + l >= s || i === line.length - 1) { const t = Math.min(1, (s - acc) / l); return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l }; }
      acc += l;
    }
  };
  const end = s => Math.pow(THREE.MathUtils.clamp((L - s) / 3, 0, 1), .6);   // the passage pinches out to a dead end
  const size = (s, base, k) => (s <= MOUTH ? base : base * (1 + .28 * (fbm(s * .09 + seed + k, 3.1 + k) - .5) * 2 * Math.min(1, (s - MOUTH) / 6))) * end(s);
  for (let s = 0; s <= L + 1e-6; s += DS) { const p = at(s); S.push({ ...p, s, fl: floorOf(s, fl0), hw: size(s, it.w / 2, 0), H: size(s, it.h, 5) }); }
  CAVES.push({ it, line, L, fl0, S, at, size, end, seed, box: S.reduce((b, p) => [Math.min(b[0], p.x - 5), Math.min(b[1], p.z - 5), Math.max(b[2], p.x + 5), Math.max(b[3], p.z + 5)], [1e9, 1e9, -1e9, -1e9]),
    A: new THREE.Vector4(mx, mz, fl0, it.w / 2), B: new THREE.Vector4(mx + ux * MOUTH, mz + uz * MOUTH, floorOf(MOUTH, fl0), it.h) });
}

// the passage section under a world point (nearest centreline sample, inside its width), or null
export function caveAt(x, z) {
  for (const C of CAVES) {
    if (x < C.box[0] || z < C.box[1] || x > C.box[2] || z > C.box[3]) continue;
    let best = null, bd = 1e9; for (const p of C.S) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = p; } }
    const side = Math.abs((x - best.x) * best.dz - (z - best.z) * best.dx), along = (x - best.x) * best.dx + (z - best.z) * best.dz;
    if (best.s + along < 0 || side > best.hw * .9 || Math.abs(along) > DS) continue;
    return best;
  }
  return null;
}
// mouths for the terrain shader: the straight entry leg as A (x, z, floor, half width), B (x, z, floor, height)
export const CAVE_U = { a: { value: Array.from({ length: 4 }, (_, i) => CAVES[i]?.A || new THREE.Vector4()) },
  b: { value: Array.from({ length: 4 }, (_, i) => CAVES[i]?.B || new THREE.Vector4(0, 0, 0, 1)) } };
export const CAVE_GLSL = `uniform vec4 uCaveA[4], uCaveB[4];
float cvH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cvN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(cvH(i), cvH(i + vec2(1, 0)), f.x), mix(cvH(i + vec2(0, 1)), cvH(i + 1.), f.x), f.y); }
bool inCave(vec3 p) { for (int i = 0; i < 4; i++) { vec2 ab = uCaveB[i].xy - uCaveA[i].xy; float L2 = dot(ab, ab); if (L2 < 1.) continue;
  vec2 ap = p.xz - uCaveA[i].xy; float t = dot(ap, ab) / L2; if (t < 0. || t > 1.) continue;
  float u = (ap.x * ab.y - ap.y * ab.x) / sqrt(L2) / uCaveA[i].w, v = (p.y - mix(uCaveA[i].z, uCaveB[i].z, t)) / uCaveB[i].w;
  float a = atan(max(v, 0.), u), rr = 1. - .17 * cvN(vec2(t * 6. + float(i) * 7., a * 2.6)) - .07 * cvN(vec2(t * 19., a * 8.));   // a ragged lip, always inside the rock
  if (v > -.02 && u * u + max(v, 0.) * max(v, 0.) < rr * rr) return true; } return false; }
`;

// ---- geometry ----
const NA = 18, NF = 4;   // arch segments, floor segments
function clipped(mat) {   // drop fragments where the passage comes out of the hill
  const ob = mat.onBeforeCompile, ck = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => { ob?.(sh, r);
    sh.vertexShader = 'attribute float aAbove; varying float vAbove;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vAbove = aAbove;');
    sh.fragmentShader = 'varying float vAbove;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', 'if (vAbove > 0.) discard;\n#include <clipping_planes_fragment>'); };
  mat.customProgramCacheKey = () => (ck ? ck() : '') + 'cave';
  return mat;
}
export function buildCaves(scene, solids, pbrMat) {
  if (!CAVES.length) return;
  const rock = clipped(pbrMat('rock', { side: THREE.DoubleSide })), mud = clipped(pbrMat('mud', { side: THREE.DoubleSide }));
  for (const C of CAVES) {
    const rows = []; for (let s = -1.2; s < C.L; s += s < MOUTH ? .3 : .7) rows.push(s); rows.push(C.L);
    const wall = { p: [], uv: [], ab: [] }, flr = { p: [], uv: [], ab: [] };
    for (const s of rows) {
      const q = C.at(Math.max(0, s)), cx = q.x + q.dx * Math.min(0, s), cz = q.z + q.dz * Math.min(0, s), rx = q.dz, rz = -q.dx;   // right of the walking direction
      const fl = floorOf(Math.max(0, s), C.fl0), hw = C.size(Math.max(0, s), C.it.w / 2, 0), H = C.size(Math.max(0, s), C.it.h, 5);
      const out = THREE.MathUtils.smoothstep(s, MOUTH - 3, MOUTH);   // 0: outward-only noise at the mouth, 1: in and out
      let arc = 0, px = 0, py = 0;
      const ring = [];
      for (let k = 0; k <= NA; k++) {
        const th = Math.PI * k / NA, ex = hw * Math.cos(th), ey = H * Math.sin(th);
        let nx = Math.cos(th) / Math.max(hw, .01), ny = Math.sin(th) / Math.max(H, .01); const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
        if (k) arc += Math.hypot(ex - px, ey - py); px = ex; py = ey;
        const n = (fbm(s * .42 + C.seed, arc * .42 + 9.7) - .5) * 2, n2 = fbm(s * 1.6 + 40, arc * 1.6 + C.seed) - .5;   // big lumps + fine ledges
        const amp = (.38 + .5 * Math.abs(n2)) * C.end(Math.max(0, s)), d = amp * (out * n + (1 - out) * (.5 + .5 * n)) + .06 * (1 - out);
        const lx = ex + nx * d, ly = Math.max(0, ey + ny * d);
        const x = cx + rx * lx, z = cz + rz * lx, y = fl + ly;
        ring.push([x, y, z]); wall.p.push(x, y, z); wall.uv.push(s / 2.5, arc / 2.5); wall.ab.push(y - heightAt(x, z));
      }
      const L0 = ring[NA], R0 = ring[0];   // floor between the wall feet, a little dished, a few stones' worth of bumps
      for (let k = 0; k <= NF; k++) { const t = k / NF, x = L0[0] + (R0[0] - L0[0]) * t, z = L0[2] + (R0[2] - L0[2]) * t, y = fl - .06 * Math.sin(Math.PI * t) + .05 * (fbm(x * 1.3, z * 1.3) - .5);
        flr.p.push(x, y, z); flr.uv.push(x / 2, z / 2); flr.ab.push(y - heightAt(x, z) - .02); }
    }
    const mk = (G, n, mat, name) => {   // one mesh per ~10 m (the walk and bullet rays test only what is near)
      const per = n + 1, nr = rows.length;
      for (let r0 = 0; r0 < nr - 1; r0 += 14) {
        const r1 = Math.min(nr - 1, r0 + 14), v0 = r0 * per, idx = [];
        for (let r = r0; r < r1; r++) for (let k = 0; k < n; k++) {
          const a = r * per + k, b = a + 1, c = a + per, d = c + 1;
          for (const [i, j, l] of [[a, c, b], [b, c, d]]) if (G.ab[i] <= .05 || G.ab[j] <= .05 || G.ab[l] <= .05) idx.push(i - v0, j - v0, l - v0);   // whole triangles out in the air go
        }
        if (!idx.length) continue;
        const v1 = (r1 + 1) * per, g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(G.p.slice(v0 * 3, v1 * 3), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(G.uv.slice(v0 * 2, v1 * 2), 2));
        g.setAttribute('aAbove', new THREE.Float32BufferAttribute(G.ab.slice(v0, v1), 1)); g.setIndex(idx); g.computeVertexNormals();
        const m = new THREE.Mesh(g, mat); g.computeBoundingSphere(); m.userData.c = g.boundingSphere.center.clone(); m.userData.r = g.boundingSphere.radius; m.userData.mk = 'concrete';
        m.name = name; m.castShadow = m.receiveShadow = true; scene.add(m); solids.push(m);
      }
    };
    mk(wall, NA, rock, C.it.n + ' (rock)'); mk(flr, NF, mud, C.it.n + ' (floor)');
  }
}
