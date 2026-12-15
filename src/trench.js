// Fire trenches by the bunker blockhouses (site plans: k 'trench'), dug to the Soviet full-profile standard:
// 1.5 m deep, 1.1 m across the top, 0.6 m across the floor. Spade-cut earth walls, revetted to ~1.1 m with
// boards behind round stakes, duckboards on a wet mud floor, the dug spoil thrown up as a grassed berm on the
// outer lip, ramped ends to get in and out. The terrain is cut away over the trench (world.js shader), the walk drops to its floor.
import * as THREE from 'three';
import { SITES } from './sites.js';
import { heightAt } from './terrain.js';
import { MAP, fbm } from './mapdata.js';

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
export function buildTrenches(scene, solids, pbrMat, ground) {
  if (!TRENCHES.length) return;
  // scanned sets (Poly Haven, CC0): excavated soil wall, old planks, wet brown mud; boreal soil is darker than the scan's
  const soil = pbrMat('soilwall', { color: 0x8c7f70, side: THREE.DoubleSide, n: 1.4 }), planks = pbrMat('oldplanks', { color: 0xb0a89c }),
    mud = pbrMat('wetmud', { color: 0x9a8e80, side: THREE.DoubleSide, n: 1.2 }), bark = pbrMat('bark');
  let seed = 9173; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const VR = 7;   // rows up each wall
  for (const T of TRENCHES) {
    const S = []; T.seg.forEach((g, i) => { const n = Math.max(1, Math.ceil(g.l / .25)); for (let k = 0; k < n; k++) S.push(g.s0 + g.l * k / n); if (i === T.seg.length - 1) S.push(T.L); });
    const at = s => { let g = T.seg[T.seg.length - 1]; for (const q of T.seg) if (s <= q.s0 + q.l + 1e-6) { g = q; break; } const t = (s - g.s0) / g.l; return [g.ax + (g.bx - g.ax) * t, g.az + (g.bz - g.az) * t, g]; };
    const nrm = s => {   // averaged at a corner, scaled by the mitre so the wall stays parallel to both legs
      const [, , g] = at(s), i = T.seg.indexOf(g), corner = i < T.seg.length - 1 && Math.abs(s - (g.s0 + g.l)) < 1e-6;
      let dx = (g.bx - g.ax) / g.l, dz = (g.bz - g.az) / g.l, k = 1;
      if (corner) { const h = T.seg[i + 1], ex = (h.bx - h.ax) / h.l, ez = (h.bz - h.az) / h.l, mx = dx + ex, mz = dz + ez, ml = Math.hypot(mx, mz); k = 1 / Math.max(.5, (mx * dx + mz * dz) / ml); dx = mx / ml; dz = mz / ml; }
      return [-dz * k, dx * k];
    };
    const dep = s => depthAt(T, s);
    const floorY = s => { const [x, z] = at(s); return heightAt(x, z) - depthAt(T, s); };
    // earth walls: lumpy (spade-cut, slumped), the lip crumbled and a little overhung by the turf
    const W = { p: [], uv: [] }, F = { p: [], uv: [] }, B = { p: [], uv: [] }, wi = [], fi = [], bi = [];
    S.forEach((s, r) => {
      const [x, z] = at(s), [nx, nz] = nrm(s), fy = floorY(s);
      for (const sd of [-1, 1]) for (let v = 0; v <= VR; v++) {
        const t = v / VR, lip = v === VR, n1 = fbm(s * 1.3 + sd * 17, t * 2.1 + 5) - .5, n2 = fbm(s * 4.1 + sd * 9, t * 5.3) - .5;
        const lump = (n1 * .09 + n2 * .035) * Math.sin(Math.PI * Math.min(1, t * 1.15));
        let o = BOT + (TOP - BOT) * Math.pow(t, .8) + (t < .78 && dep(s) > .7 ? Math.max(0, lump) : lump);   // behind the boards the earth only falls away, never pokes through
        if (lip) o = TOP + .03 + Math.max(0, n1) * .12;   // the cut edge, never inside the ground's cut
        const px = x + nx * o * sd, pz = z + nz * o * sd, gy = heightAt(px, pz);
        let y = fy + (gy - fy) * t; if (v === VR - 1) y = Math.min(y, gy - .06 - Math.max(0, n2) * .1);   // crumbled just under the turf
        W.p.push(px, y, pz); W.uv.push(s / 1.6 + sd * .37, (y - fy) / 1.6);
      }
      for (let c = 0; c <= 4; c++) { const o = -BOT + c * BOT / 2, px = x + nx * o, pz = z + nz * o; F.p.push(px, fy - .05 * Math.sin(Math.PI * c / 4) + (fbm(px * 2.3, pz * 2.3) - .5) * .06, pz); F.uv.push(px / 1.2, pz / 1.2); }
      // spoil berm on the outer lip: 0.45 m high, 2 m wide, the dug earth grassed over (the terrain's own material)
      for (let c = 0; c <= 6; c++) {
        const t = c / 6, o = (TOP + .1 + t * 2.1) * T.side, px = x + nx * o, pz = z + nz * o, ramp = THREE.MathUtils.smoothstep(depthAt(T, s), 0, .8);
        const h = (c === 0 || c === 6 ? -.05 : .45 * Math.sin(Math.PI * Math.pow(t, .8)) * (1 + (fbm(s * .9 + 3, t * 3) - .5) * .5)) * ramp;
        B.p.push(px, heightAt(px, pz) + h, pz); B.uv.push(px / 3, -pz / 3);
      }
      if (r) {
        for (let w = 0; w < 2; w++) { const per = VR + 1, a = (r - 1) * 2 * per + w * per, b = r * 2 * per + w * per; for (let v = 0; v < VR; v++) wi.push(a + v, b + v, a + v + 1, a + v + 1, b + v, b + v + 1); }
        const f = (r - 1) * 5, e = r * 5; for (let c = 0; c < 4; c++) fi.push(f + c, e + c, f + c + 1, f + c + 1, e + c, e + c + 1);
        const g = (r - 1) * 7, h = r * 7; for (let c = 0; c < 6; c++) T.side < 0 ? bi.push(g + c, h + c, g + c + 1, g + c + 1, h + c, h + c + 1) : bi.push(g + c, g + c + 1, h + c, g + c + 1, h + c + 1, h + c);   // faces up on either side
      }
    });
    const mesh = (G, idx, mat, name, mk) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(G.uv, 2));
      g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = m.receiveShadow = true; m.userData.c = g.boundingSphere.center.clone(); m.userData.r = g.boundingSphere.radius; m.userData.mk = mk;
      scene.add(m); solids.push(m);
    };
    mesh(W, wi, soil, 'trench wall', 'concrete'); mesh(F, fi, mud, 'trench floor', 'concrete'); mesh(B, bi, ground, 'spoil berm', 'concrete');
    // revetment: bays of horizontal boards (2.5 cm, 12-19 cm wide) between round stakes ~1.1 m apart, set against the
    // earth up to ~1.1 m; boards cut to the bay with ragged ends, warped and nailed a little crooked, some gone, some bays bare
    const boards = [], stakes = [];
    const board = (cx, cy, cz, len, wid, X, Y, Z, k) => {   // a box in the basis X (along), Y (up the wall), Z (out of the wall); its face shows plank k of the scan
      const g = new THREE.BoxGeometry(len, wid, .025), uv = g.attributes.uv, p = g.attributes.position, v0 = rnd() * 4;
      for (let i = 0; i < uv.count; i++) { const lx = p.getX(i), ly = p.getY(i); uv.setXY(i, (k + .1 + (ly / wid + .5) * .8) / 7, v0 + lx / 1.05); }   // one plank's width of the scan, its grain along the board
      g.applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, Z)); g.translate(cx, cy, cz); boards.push(g);
    };
    for (const g of T.seg) {
      const tx = (g.bx - g.ax) / g.l, tz = (g.bz - g.az) / g.l, nx = -tz, nz = tx, n = Math.max(1, Math.round((g.l - .5) / 1.1)), bay = (g.l - .5) / n;
      for (const sd of [-1, 1]) for (let b = 0; b <= n; b++) {
        const s = g.s0 + .25 + b * bay, dep = depthAt(T, s); if (dep < .7) continue;
        const [x, z] = [g.ax + tx * (s - g.s0), g.az + tz * (s - g.s0)], fy = floorY(s), r0 = .04 + rnd() * .018, tall = dep + .08 + rnd() * .22;
        const lean = (TOP - BOT) / DEPTH, ox = x + nx * sd * (BOT - .045 - r0), oz = z + nz * sd * (BOT - .045 - r0);   // a stake: driven in front of the boards at the wall's foot, leaning back with it
        const sg = new THREE.CylinderGeometry(r0 * .85, r0, tall, 7); sg.translate(0, tall / 2, 0);
        sg.applyMatrix4(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(tx, 0, tz), Math.atan(lean) * sd + (rnd() - .5) * .08)); sg.translate(ox, fy - .1, oz); stakes.push(sg);
        if (b === n || rnd() < .15) continue;   // a bay left bare
        const up = new THREE.Vector3(nx * sd * (TOP - BOT), DEPTH, nz * sd * (TOP - BOT)).normalize(), X = new THREE.Vector3(tx, 0, tz), Z = new THREE.Vector3().crossVectors(X, up);
        if (Z.x * nx * sd + Z.z * nz * sd > 0) { Z.negate(); X.negate(); }   // the board's face toward the trench (basis kept right-handed)
        let h = .02; const top = Math.min(dep, .95 + rnd() * .3);
        while (h < top) {
          const wid = .12 + rnd() * .07; if (rnd() > .07) {
            const mid = s + bay / 2 + (rnd() - .5) * .08, along = h + wid / 2, off = BOT + (TOP - BOT) * Math.pow(along / dep, .8) - .02 + rnd() * .006;
            const bx = g.ax + tx * (mid - g.s0) + nx * sd * off, bz = g.az + tz * (mid - g.s0) + nz * sd * off;
            const Xr = X.clone().applyAxisAngle(Z, (rnd() - .5) * .05);   // nailed a little crooked
            board(bx, fy + along, bz, bay + .06 + rnd() * .08, wid, Xr, up, Z, Math.floor(rnd() * 7));
          }
          h += wid + rnd() * .012;
        }
      }
    }
    // duckboards: slats across on two runners, sections laid end to end, uneven and a slat missing here and there
    for (let i = 0; i < S.length; i++) {
      const s = S[i]; if (depthAt(T, s) < 1.2) continue;
      const [x, z] = at(s), [nx, nz] = nrm(s), fy = floorY(s), X = new THREE.Vector3(nx, 0, nz).normalize(), Zv = new THREE.Vector3(0, 1, 0), Y = new THREE.Vector3().crossVectors(Zv, X);
      for (const o of [-.17, .17]) board(x + X.x * o, fy + .03, z + X.z * o, .27, .05, Y, Zv, X, 0);   // runner
      for (const k of [-.0625, .0625]) { if (rnd() < .05) continue; const tilt = (rnd() - .5) * .06; board(x + Y.x * k + (rnd() - .5) * .015, fy + .068 + (rnd() - .5) * .012, z + Y.z * k + (rnd() - .5) * .015, .46 + rnd() * .06, .1, X.clone().applyAxisAngle(Zv, tilt), Y.clone().applyAxisAngle(Zv, tilt), Zv, Math.floor(rnd() * 7)); }   // two slats per 25 cm: 2.5 cm gaps
    }
    const merge = (list, mat, name, solid) => {
      if (!list.length) return; let n = 0; for (const g of list) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = []; let o = 0;
      for (const g of list) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2); for (const i of g.index.array) idx.push(i + o); o += g.attributes.position.count; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = m.receiveShadow = true; scene.add(m);
      if (solid) { m.userData.c = g.boundingSphere.center.clone(); m.userData.r = g.boundingSphere.radius; m.userData.mk = 'boards'; solids.push(m); }
    };
    merge(stakes, bark, 'trench stakes', false); merge(boards, planks, 'revetment and duckboards', true);
  }
}
