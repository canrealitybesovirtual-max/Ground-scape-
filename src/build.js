// Building and fortifications (BRIEF 5): plank buildings put up with a claw hammer from carried boards, nails and
// iron sheets. Any shape: square and triangular decks (3 m sides) snap edge to edge at any turn, so rooms, towers,
// hexagons and walkways all fit. The first floor goes down anywhere (R turns it); everything else snaps to what is
// built. Pieces:
//   floor / triangle floor: plank deck on joists and log sleepers, concrete block piers down to the real ground
//   platform: a deck on timber posts at storey height (a raised walkway, a porch off an upper floor, a lookout)
//   wall, doorway, window, half wall: a photo-scanned plank wall (assets/models/plankwall.glb) both sides of a frame
//   door: plank door cut from the same scan, hinged in a doorway; a scanned padlock (assets/models/padlock.glb) locks it
//   stairs: a straight flight from a deck up one storey; ceiling / triangle ceiling: the next storey's floor
//   roof: a corrugated iron lean-to roof on purlins
//   table, chair, shelf rack: furniture, placed by things.js on any level place
// Every piece has health in joules of bullet energy (raiding); a piece that falls takes down what stood on it.
// The host owns the buildings, saves them with the world and sends them to whoever joins.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gltfMat, pbrMat } from './world.js';
import { slab, logGeo } from './buildings.js';

const S = 3, H = 2.7, DOOR_W = .9, DOOR_H = 2.05, WIN = [1.05, 1.95, 1, 1.9], HALF = 1.1;   // side, storey, openings
const AP = { sq: S / 2, tri: S / (2 * Math.sqrt(3)) };   // apothem: centre to edge
// cost in carried items (a bundle of boards covers ~6 m2: a wall is planked both sides on a stud frame); hp in joules of bullet energy (a 7.62x54R round ~3.3 kJ, a 9 mm ~0.5 kJ)
export const PIECES = {
  floor: { n: 'Floor', cost: { boards: 3, nails: 1 }, hp: 90000, deck: 'sq' },
  floorTri: { n: 'Triangle floor', cost: { boards: 2, nails: 1 }, hp: 60000, deck: 'tri' },
  platform: { n: 'Platform on posts', cost: { boards: 4, nails: 1 }, hp: 80000, deck: 'sq' },
  wall: { n: 'Wall', cost: { boards: 3, nails: 1 }, hp: 60000, edge: true },
  doorway: { n: 'Doorway', cost: { boards: 2, nails: 1 }, hp: 50000, edge: true },
  window: { n: 'Window', cost: { boards: 3, nails: 1 }, hp: 50000, edge: true },
  half: { n: 'Half wall / railing', cost: { boards: 2, nails: 1 }, hp: 30000, edge: true },
  door: { n: 'Door', cost: { boards: 1, nails: 1 }, hp: 30000 },
  stairs: { n: 'Stairs', cost: { boards: 3, nails: 1 }, hp: 50000 },
  ceiling: { n: 'Ceiling', cost: { boards: 3, nails: 1 }, hp: 70000, deck: 'sq' },
  ceilTri: { n: 'Triangle ceiling', cost: { boards: 2, nails: 1 }, hp: 50000, deck: 'tri' },
  roof: { n: 'Iron roof', cost: { boards: 2, sheet: 6, nails: 1 }, hp: 40000 },   // 3 x 3 m of 1 x 2 m sheets, lapped: six, on purlins
  table: { n: 'Table', cost: { boards: 3, nails: 1 }, thing: true },   // furniture: placed by things.js on any level place
  chair: { n: 'Chair', cost: { boards: 1, nails: 1 }, thing: true },
  rack: { n: 'Shelf rack', cost: { sheet: 1, nails: 1 }, thing: true },
};
const ORDER = Object.keys(PIECES), KEY = 'gs.build.v2';
export const PID = (() => { let p = +localStorage.getItem('gs.pid'); if (!p) { p = (Math.random() * 2 ** 31) | 0 || 1; localStorage.setItem('gs.pid', p); } return p; })();   // you, across sessions
const isDeck = t => !!PIECES[t].deck, isEdge = t => !!PIECES[t].edge, high = t => t === 'ceiling' || t === 'ceilTri' || t === 'roof';
// a deck's edges in its own frame: [midpoint x, z, outward normal angle]; direction of angle a is (sin a, cos a)
const R3 = S / Math.sqrt(3);
const EDGES = { sq: [[0, AP.sq, 0], [AP.sq, 0, Math.PI / 2], [0, -AP.sq, Math.PI], [-AP.sq, 0, -Math.PI / 2]],
  tri: [0, 2 * Math.PI / 3, -2 * Math.PI / 3].map(a => [Math.sin(a) * AP.tri, Math.cos(a) * AP.tri, a]) };
const POLY = { sq: [[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]], tri: [[-1.5, AP.tri], [0, AP.tri - S * Math.sqrt(3) / 2], [1.5, AP.tri]] };

// ---- geometry helpers: a convex prism from a polygon in x-z, clipping a polygon to a rectangle
function prism(poly, y0, y1, tile = 1) {   // flat-shaded, UVs in metres (tile = metres per texture repeat)
  const p = [], u = [], k = 1 / tile, n = poly.length;
  const tri = (a, b, c, up) => {   // wound so the face points along `up` (+1 top, -1 bottom, or a side normal)
    const cr = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
    if (typeof up === 'number' ? (cr > 0) === (up > 0) : false) [b, c] = [c, b];
    for (const v of [a, b, c]) { p.push(v[0], v[1], v[2]); u.push(v[3], v[4]); }
  };
  for (let i = 1; i + 1 < n; i++) for (const [y, up] of [[y1, 1], [y0, -1]]) tri(...[0, i, i + 1].map(j => [poly[j][0], y, poly[j][1], poly[j][0] * k, poly[j][1] * k]), up);
  for (let i = 0; i < n; i++) {   // sides: outward is to the right of a counter-clockwise walk seen from above; fixed by the normal check below
    const A = poly[i], C = poly[(i + 1) % n], L = Math.hypot(C[0] - A[0], C[1] - A[1]) * k, h = (y1 - y0) * k;
    const q = [[A[0], y0, A[1], 0, 0], [C[0], y0, C[1], L, 0], [C[0], y1, C[1], L, h], [A[0], y1, A[1], 0, h]];
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) for (const v of [q[a], q[b], q[c]]) { p.push(v[0], v[1], v[2]); u.push(v[3], v[4]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  // sides: face away from the polygon's centre
  const cx = poly.reduce((s, v) => s + v[0], 0) / n, cz = poly.reduce((s, v) => s + v[1], 0) / n, P = g.attributes.position, U = g.attributes.uv;
  for (let t = (n - 2) * 6; t < P.count; t += 3) {
    const ax = P.getX(t), az = P.getZ(t), bx = P.getX(t + 1), by = P.getY(t + 1), bz = P.getZ(t + 1), Cx = P.getX(t + 2), Cy = P.getY(t + 2), Cz = P.getZ(t + 2), ay = P.getY(t);
    const nx = (by - ay) * (Cz - az) - (bz - az) * (Cy - ay), nz = (bx - ax) * (Cy - ay) - (by - ay) * (Cx - ax);
    if (nx * ((ax + bx + Cx) / 3 - cx) + nz * ((az + bz + Cz) / 3 - cz) < 0) { const sx = [P.getX(t + 1), P.getY(t + 1), P.getZ(t + 1), U.getX(t + 1), U.getY(t + 1)]; P.setXYZ(t + 1, Cx, Cy, Cz); U.setXY(t + 1, U.getX(t + 2), U.getY(t + 2)); P.setXYZ(t + 2, sx[0], sx[1], sx[2]); U.setXY(t + 2, sx[3], sx[4]); }
  }
  g.computeVertexNormals(); return g;
}
function clip(poly, k, v, keep) {   // Sutherland-Hodgman, one side of one axis line; vertices are arrays, k the axis
  const r = []; for (let i = 0; i < poly.length; i++) {
    const A = poly[i], C = poly[(i + 1) % poly.length], ia = keep(A[k] - v), ic = keep(C[k] - v);
    if (ia) r.push(A); if (ia !== ic) { const t = (v - A[k]) / (C[k] - A[k]); r.push(A.map((a, j) => a + (C[j] - a) * t)); }
  } return r;
}
const inRect = (poly, x0, x1, z0, z1) => { let q = clip(poly, 0, x0, d => d >= 0); if (q.length) q = clip(q, 0, x1, d => d <= 0); if (q.length) q = clip(q, 1, z0, d => d >= 0); if (q.length) q = clip(q, 1, z1, d => d <= 0); return q; };
// a deck: 150 mm tongue-and-groove boards (no gaps: feet must not slip through) over three joists, both clipped to the shape
function deckGeo(shape) {
  const poly = POLY[shape], b = [];
  for (let x = -1.5; x < 1.5; x += .15) { const q = inRect(poly, x, x + .15, -3, 3); if (q.length > 2) b.push(prism(q, -.04, 0)); }
  for (const z of [-1.1, 0, 1.1]) { const q = inRect(poly, -3, 3, z - .05, z + .05); if (q.length > 2) b.push(prism(q, -.19, -.04)); }
  return mergeGeometries(b);
}
const box = (w, h, d, x, y, z, ry = 0) => { const g = slab(w, h, d); if (ry) g.rotateY(ry); return g.translate(x, y, z); };
const beam = (a, c, w, h) => {   // a timber from point a to point c (w across, h deep)
  const dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2], L = Math.hypot(dx, dy, dz), g = slab(w, h, L);
  g.rotateX(-Math.asin(dy / L)); g.rotateY(Math.atan2(dx, dz)); return g.translate((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2);
};

export function makeBuild(o) {
  // o: { scene, solids, heightAt, treesNear, surv, net, msg, audio, P, aimFrom(origin, dir), xr(), things }
  const B = { on: false, piece: 0, rot: 0, list: [], byU: new Map(), seed: 0, sol: [], doors: [] };   // sol / doors: the pieces' meshes, for aiming
  const mats = { planks: pbrMat('planks', { color: 0x8c867e, n: 1.3 }), logs: pbrMat('bark', { color: 0x6e6a62, n: 1.2 }), block: pbrMat('concrete', { color: 0x7e7c78, n: 1.2 }),
    iron: pbrMat('cladding', { color: 0x8a8884, n: 1.4, side: THREE.DoubleSide }), metal: pbrMat('iron', { color: 0x5a5652, n: 1 }) };
  const ghostOk = new THREE.MeshBasicMaterial({ color: 0x9ab0c8, transparent: true, opacity: .28, depthWrite: false }), ghostNo = ghostOk.clone(); ghostNo.color.set(0xc87060);
  const geo = {}; let scanMat = null, lockTpl = null;

  // ---- the scanned plank panel: width along z (2.6 m), height along x (2.9 m), face +y. Cut to wall pieces.
  new GLTFLoader().loadAsync('assets/models/plankwall.glb').then(g => {
    g.scene.updateMatrixWorld(true); let src = null;
    g.scene.traverse(m => { if (m.isMesh && !src) { src = m.geometry.clone().applyMatrix4(m.matrixWorld); scanMat = gltfMat(m.material); } });
    src = src.toNonIndexed(); src.computeBoundingBox();
    const bb = src.boundingBox, sw = S / (bb.max.z - bb.min.z), sh = H / (bb.max.x - bb.min.x), P = src.attributes.position, U = src.attributes.uv;
    const tris = [];   // in wall space: x along the wall (0..3), y up (0..2.7), z out of the face (thin)
    for (let i = 0; i < P.count; i += 3) tris.push([0, 1, 2].map(k => [(P.getZ(i + k) - bb.min.z) * sw, (P.getX(i + k) - bb.min.x) * sh, P.getY(i + k) * .3 + .055, U.getX(i + k), U.getY(i + k)]));
    const cut = (x0, x1, y0, y1, dx = x0) => {   // the panel clipped to [x0, x1] x [y0, y1] (straight cut edges), x0 moved to dx
      const p = [], uv = [];
      for (const t of tris) {
        const q = inRect(t, x0, x1, y0, y1);
        for (let i = 1; i + 1 < q.length; i++) for (const V of [q[0], q[i], q[i + 1]]) { p.push(V[0] - x0 + dx, V[1], V[2]); uv.push(V[3], V[4]); }
      }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gg.computeVertexNormals(); return gg;
    };
    const twoSides = parts => { const f = mergeGeometries(parts), b = f.clone(); b.rotateY(Math.PI); b.translate(S, 0, 0); const m = mergeGeometries([f, b]); m.translate(-S / 2, 0, 0); return m; };
    const side = (S - DOOR_W) / 2, [w0, w1, s0, s1] = WIN;
    geo.scan = {
      wall: twoSides([cut(0, S, 0, H)]),
      doorway: twoSides([cut(0, side, 0, H), cut(S - side, S, 0, H), cut(side, S - side, DOOR_H, H)]),
      window: twoSides([cut(0, w0, 0, H), cut(w1, S, 0, H), cut(w0, w1, 0, s0), cut(w0, w1, s1, H)]),
      half: twoSides([cut(0, S, 0, HALF)]),
    };
    const leaf = cut(.9, .9 + DOOR_W - .02, 0, DOOR_H - .02, 0), lb = leaf.clone(); lb.rotateY(Math.PI); lb.translate(DOOR_W - .02, 0, 0);
    geo.leaf = mergeGeometries([leaf, lb]);   // hinge at x = 0
    for (const b of B.list) dress(b);
    ghost = {};
  });
  new GLTFLoader().loadAsync('assets/models/padlock.glb').then(g => { lockTpl = g.scene; lockTpl.traverse(m => { if (m.isMesh) m.material = gltfMat(m.material); }); for (const b of B.list) if (b.t === 'door') padlock(b); });

  // frames for the edge pieces (posts at the ends, plates, jambs, sill, header, cap rail)
  const post = (x, h) => box(.15, h, .1, x, h / 2, 0);
  geo.frame = {
    wall: mergeGeometries([post(-1.425, H), post(1.425, H), box(S, .15, .1, 0, .075, 0), box(S, .15, .1, 0, H - .075, 0)]),
    doorway: mergeGeometries([post(-1.425, H), post(1.425, H), box(.1, DOOR_H, .12, -DOOR_W / 2 - .05, DOOR_H / 2, 0), box(.1, DOOR_H, .12, DOOR_W / 2 + .05, DOOR_H / 2, 0), box(DOOR_W + .2, .12, .12, 0, DOOR_H + .06, 0), box(S, .15, .1, 0, H - .075, 0)]),
    window: mergeGeometries([post(-1.425, H), post(1.425, H), box(S, .15, .1, 0, .075, 0), box(S, .15, .1, 0, H - .075, 0), box(.1, WIN[3] - WIN[2] + .12, .12, WIN[0] - 1.5 - .05, (WIN[2] + WIN[3]) / 2, 0), box(.1, WIN[3] - WIN[2] + .12, .12, WIN[1] - 1.5 + .05, (WIN[2] + WIN[3]) / 2, 0), box(WIN[1] - WIN[0] + .3, .05, .22, 0, WIN[2] - .025, 0), box(WIN[1] - WIN[0] + .2, .12, .12, 0, WIN[3] + .06, 0)]),
    half: mergeGeometries([post(-1.425, HALF + .05), post(1.425, HALF + .05), box(S, .15, .1, 0, .075, 0), box(S + .04, .05, .16, 0, HALF + .025, 0)]),
  };
  geo.deck = { sq: deckGeo('sq'), tri: deckGeo('tri') };
  geo.sleepers = mergeGeometries([-1.1, 0, 1.1].map(z => logGeo(S, .11, .1).translate(0, -.19 - .11, z)));
  // stairs: 15 risers of 180 mm on 193 mm treads, rising toward -z, 1.1 m wide, two stringers, a handrail on the open side
  {
    const n = 15, rise = H / n, run = (S - .1) / n, w = 1.1, z0 = S / 2 - .05, t = [];
    for (let i = 0; i < n; i++) t.push(box(w, .04, run + .02, 0, (i + 1) * rise - .02, z0 - (i + .5) * run));
    for (const x of [-w / 2 - .025, w / 2 + .025]) t.push(beam([x, rise * .5 - .12, z0], [x, H - .12, z0 - n * run + run * .5], .05, .28));
    const rx = w / 2 + .03;
    for (let i = 1; i < n; i += 4) t.push(box(.05, .95, .05, rx, (i + 1) * rise + .45, z0 - (i + .5) * run));
    t.push(beam([rx, rise * 2 + .92, z0 - 1.5 * run], [rx, H + .92 - rise, z0 - (n - .5) * run], .05, .07));
    geo.stairs = mergeGeometries(t);
    // what you walk on: a hidden ramp along the nosings (tread edges would stop the knee-high feeler in main.js)
    geo.ramp = beam([0, -.02, z0 + .05], [0, H - .02, z0 - n * run], w, .04);
  }
  // iron roof: two purlins, sheets falling 0.4 m across the square, 0.25 m overhang
  {
    const fall = .4, L = S + .5, a = Math.atan2(fall, L);
    const sheet = new THREE.BoxGeometry(L, .012, L / Math.cos(a)); { const uv = sheet.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L / 1.2, uv.getY(i) * L / 1.2); }
    sheet.rotateX(a); sheet.translate(0, .17 + fall / 2, 0); geo.roof = sheet;
    geo.purlins = mergeGeometries([box(S + .3, .12, .1, 0, .06 + .17 + fall * .9 - .12, -1.2), box(S + .3, .12, .1, 0, .06 + .17 + fall * .1 - .12, 1.2), box(S + .3, .15, .1, 0, .075, -1.45), box(S + .3, .08, .1, 0, .04, 1.45)]);
  }

  // ---- one piece in the world (b: { t, x, y, z, r }): meshes from the shared geometry, piers / posts to the ground
  function parts(b, ground) {   // [geometry, material] pairs in the piece's own frame
    const t = b.t, out = [];
    if (isDeck(t)) {
      const sh = PIECES[t].deck; out.push([geo.deck[sh], mats.planks]);
      if (!ground) return out;
      const cs = Math.cos(b.r), sn = Math.sin(b.r), gy = (lx, lz) => o.heightAt(b.x + lx * cs + lz * sn, b.z - lx * sn + lz * cs) - b.y;
      const feet = POLY[sh].map(([x, z]) => [x * .9, z * .9]).concat(sh === 'sq' ? [[0, 0]] : []);
      if (t === 'floor' || t === 'floorTri') {   // concrete block piers under the joists, the sleepers on them
        if (sh === 'sq') out.push([geo.sleepers, mats.logs]);
        const top = sh === 'sq' ? -.41 : -.19, p = feet.map(([x, z]) => { const h = Math.max(.2, top - gy(x, z) + .1); return box(.39, h, .19, x, top - h / 2, z); });
        out.push([mergeGeometries(p), mats.block]);
      } else if (t === 'platform') {   // 150 mm timber posts on concrete pads, braced to the joists
        const p = [], f = []; for (const [x, z] of feet) { const g = gy(x, z), h = -.19 - g; if (h < .1) continue; p.push(box(.15, h, .15, x, -.19 - h / 2, z)); f.push(box(.4, .2, .4, x, g + .05, z));
          if (h > 1) p.push(beam([x, -.19 - .8, z], [x * .6, -.19, z * .6], .08, .08)); }
        if (p.length) out.push([mergeGeometries(p), mats.planks]); if (f.length) out.push([mergeGeometries(f), mats.block]);
      }
    } else if (isEdge(t)) { out.push([geo.frame[t], mats.planks]); if (geo.scan) out.push([geo.scan[t], scanMat]); }
    else if (t === 'stairs') { out.push([geo.stairs, mats.planks]); if (ground) out.push([geo.ramp, null]); }
    else if (t === 'roof') { out.push([geo.purlins, mats.planks], [geo.roof, mats.iron]); }
    return out;
  }
  function dress(b) {
    if (b.mesh) { o.scene.remove(b.mesh); unsolid(b); }
    const root = new THREE.Group(); root.position.set(b.x, b.y, b.z); root.rotation.y = b.r;
    for (const [g, m] of parts(b, true)) { const me = new THREE.Mesh(g, m || ghostOk); root.add(me); if (!m) { me.visible = false; me.userData.walkOnly = true; } else if (b.t === 'stairs') me.userData.noSolid = true; }   // stairs: walked on by the hidden ramp
    if (b.t === 'door') {
      const hinge = new THREE.Group(); hinge.position.set(-DOOR_W / 2 + .01, 0, 0); root.add(hinge); b.hinge = hinge;
      if (geo.leaf) hinge.add(new THREE.Mesh(geo.leaf, scanMat));
      hinge.add(new THREE.Mesh(box(.03, .12, .03, DOOR_W - .1, 1, .14), mats.metal));   // hasp
      hinge.rotation.y = b.open ? -1.75 : 0; padlock(b);
    }
    root.updateMatrixWorld(true); b.mesh = root; o.scene.add(root); solid(b);
  }
  function padlock(b) {
    if (!b.hinge || !lockTpl) return;
    if (b.lockM) { b.hinge.remove(b.lockM); b.lockM = null; }
    if (b.lock) { b.lockM = lockTpl.clone(); b.lockM.position.set(DOOR_W - .1, .91, .17); b.hinge.add(b.lockM); }
  }
  // the piece's meshes are floors and walls for walking, the flashlight and rounds (main.js, weapons.js)
  const _c = new THREE.Vector3();
  function solid(b) {
    b.mesh.updateMatrixWorld(true); b.solid = [];
    b.mesh.traverse(m => { if (!m.isMesh || m.userData.noSolid) return; m.geometry.computeBoundingSphere(); const s = m.geometry.boundingSphere;
      m.userData.c = _c.copy(s.center).applyMatrix4(m.matrixWorld).clone(); m.userData.r = s.radius * 1.05; m.userData.build = b;
      m.userData.mk = m.material === mats.iron ? 'iron' : m.material === mats.block ? 'concrete' : m.material === mats.metal ? 'metal' : m.material === scanMat ? 'boards' : 'planks'; o.solids.push(m); b.solid.push(m); B.sol.push(m); if (b.t === 'door') B.doors.push(m); });
  }
  function unsolid(b) { for (const m of b.solid || []) for (const L of [o.solids, B.sol, B.doors]) { const i = L.indexOf(m); if (i >= 0) L.splice(i, 1); } b.solid = []; }

  // ---- where things are: a deck's edges in the world, pieces at a spot
  const edgesOf = b => { const cs = Math.cos(b.r), sn = Math.sin(b.r); return EDGES[PIECES[b.t].deck].map(([x, z, a]) => ({ x: b.x + x * cs + z * sn, z: b.z - x * sn + z * cs, a: b.r + a, y: b.y })); };
  const near2 = (a, x, z, d) => Math.hypot(a.x - x, a.z - z) < d;
  const same = (b, x, y, z, d = .25) => near2(b, x, z, d) && Math.abs(b.y - y) < .3;
  const decksAt = y => B.list.filter(b => (isDeck(b.t) || b.t === 'roof') && Math.abs(b.y - y) < .3);   // a roof takes a ceiling's place
  const overlapsDeck = (sh, x, y, z) => decksAt(y).some(b => Math.hypot(b.x - x, b.z - z) < (AP[sh] + AP[PIECES[b.t].deck || 'sq']) * .93);
  const edgeAt = (x, y, z, f = isEdge) => B.list.find(b => f(b.t) && same(b, x, y, z));
  const bearer = t => t === 'wall' || t === 'doorway' || t === 'window';
  // a ceiling or roof rests on walls under two opposite sides (its joists span between them; a triangle on any two):
  // one wall alone, or a deck hung off its neighbour, would be a 3 m cantilever of boards
  const bears = (b, under) => { const w = edgesOf(b.t === 'roof' ? { ...b, t: 'ceiling' } : b).map(e => under(e.x, b.y - H, e.z));
    return w.length === 4 ? (w[0] && w[2]) || (w[1] && w[3]) : w.filter(Boolean).length >= 2; };
  const wallUnder = b => bears(b, (x, y, z) => !!edgeAt(x, y, z, bearer));
  // what holds a piece up, from the ground (floors, platforms) through what stands on them; the rest falls
  function supportedSet() {
    const ok = new Set(B.list.filter(b => b.t === 'floor' || b.t === 'floorTri' || b.t === 'platform'));
    for (let more = true; more;) {
      more = false;
      for (const b of B.list) {
        if (ok.has(b)) continue; let s = false;
        if (isEdge(b.t)) s = [...ok].some(d => isDeck(d.t) && Math.abs(d.y - b.y) < .3 && edgesOf(d).some(e => near2(e, b.x, b.z, .25)));
        else if (b.t === 'door') s = [...ok].some(d => d.t === 'doorway' && same(d, b.x, b.y, b.z));
        else if (b.t === 'stairs') s = [...ok].some(d => isDeck(d.t) && same(d, b.x, b.y, b.z, .3));
        else if (high(b.t)) s = bears(b, (x, y, z) => [...ok].some(w => bearer(w.t) && same(w, x, y, z)));
        if (s) { ok.add(b); more = true; }
      }
    }
    return ok;
  }

  // ---- aiming: candidate spots ("sockets") the piece in hand can go, the one nearest the aim wins
  const ray = new THREE.Raycaster(); ray.layers.enableAll(); const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _aim = new THREE.Vector3(), _hits = [], _tn = [];
  function aimPoint() {   // the view (VR: the right hand's ray) to the first building piece or the ground, within 8 m: sets _o, _d, aimT
    o.aimFrom(_o, _d); ray.set(_o, _d); ray.far = 8;
    _hits.length = 0; ray.intersectObjects(B.sol, false, _hits); const h = _hits[0];
    let t = h ? h.distance - .02 : 8;
    for (let s = .2; s < t; s += .1) if (_o.y + _d.y * s < o.heightAt(_o.x + _d.x * s, _o.z + _d.z * s)) { t = s; break; }
    aimT = t; return t >= 8 ? null : _aim.copy(_o).addScaledVector(_d, t);
  }
  let aimT = 8;
  const groundSpan = (sh, x, z, r) => {   // lowest and highest ground under a deck
    let lo = 1e9, hi = -1e9; const cs = Math.cos(r), sn = Math.sin(r);
    for (const [px, pz] of POLY[sh].concat([[0, 0]])) { const h = o.heightAt(x + px * cs + pz * sn, z - px * sn + pz * cs); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    return [lo, hi];
  };
  function sockets(t, p) {
    const list = [], near = B.list.filter(b => Math.hypot(b.x - p.x, b.z - p.z) < 10);
    const sh = PIECES[t].deck;
    if (sh && !high(t)) for (const d of near) {   // a deck beside a deck, same level: floors off floors, platforms off any deck
      if (!isDeck(d.t) || (t !== 'platform' && d.t !== 'floor' && d.t !== 'floorTri')) continue;
      for (const e of edgesOf(d)) { const x = e.x + Math.sin(e.a) * AP[sh], z = e.z + Math.cos(e.a) * AP[sh]; list.push({ x, z, y: d.y, r: e.a + Math.PI, ax: x, az: z, ay: d.y }); }
    }
    if (high(t)) for (const d of near) {   // over a room with walls (a ceiling or a roof the same shape), or off a ceiling / platform edge
      if (!isDeck(d.t)) continue; const want = t === 'roof' ? 'sq' : sh;
      if (PIECES[d.t].deck === want && wallUnder({ ...d, y: d.y + H })) list.push({ x: d.x, z: d.z, y: d.y + H, r: d.r, ax: d.x, az: d.z, ay: d.y + H });
      if (t !== 'roof' && (d.t === 'ceiling' || d.t === 'ceilTri' || d.t === 'platform')) for (const e of edgesOf(d)) { const x = e.x + Math.sin(e.a) * AP[sh], z = e.z + Math.cos(e.a) * AP[sh]; list.push({ x, z, y: d.y, r: e.a + Math.PI, ax: x, az: z, ay: d.y }); }
    }
    if (isEdge(t)) for (const d of near) if (isDeck(d.t)) for (const e of edgesOf(d)) list.push({ x: e.x, z: e.z, y: d.y, r: e.a, ax: e.x, az: e.z, ay: d.y + 1.2 });
    if (t === 'door') for (const d of near) if (d.t === 'doorway') list.push({ x: d.x, z: d.z, y: d.y, r: d.r, ax: d.x, az: d.z, ay: d.y + 1 });
    if (t === 'stairs') for (const d of near) if (PIECES[d.t].deck === 'sq') {   // rising away from you, R turns it a quarter
      const k = Math.round(((Math.atan2(d.x - o.P.x, d.z - o.P.z) + Math.PI) - d.r) / (Math.PI / 2)) + B.rot;
      list.push({ x: d.x, z: d.z, y: d.y, r: d.r + k * Math.PI / 2, ax: d.x, az: d.z, ay: d.y + .5 });
    }
    return list;
  }
  function plan(t) {   // the socket nearest the line of sight (not behind what you look at), else a free floor where you aim
    const p = aimPoint(), c = p || _c.copy(_o).addScaledVector(_d, 5);
    let q = null, bd = isEdge(t) ? 1.2 : 1.6;
    for (const s of sockets(t, c)) {
      const ax = s.ax - _o.x, ay = s.ay - _o.y, az = s.az - _o.z, k = ax * _d.x + ay * _d.y + az * _d.z;
      if (k < .3 || k > Math.min(aimT + 1.6, 8)) continue;
      const dd = Math.hypot(ax - _d.x * k, ay - _d.y * k, az - _d.z * k); if (dd < bd) { bd = dd; q = s; }
    }
    if (!q && !p) return null;
    const sh = PIECES[t].deck || (t === 'roof' ? 'sq' : null);
    if (!q && (t === 'floor' || t === 'floorTri' || t === 'platform')) {   // free: a new building where you aim, turned with R
      const r = Math.round(o.P.yaw / (Math.PI / 12)) * Math.PI / 12 + B.rot * Math.PI / 12, [, hi] = groundSpan(sh, p.x, p.z, r);
      q = { x: p.x, z: p.z, r, y: hi + (t === 'platform' ? 2.4 : .42), free: true };   // a deck a step up from the highest ground (main.js STEP .45), its sleepers just clear of it
    }
    if (!q) return { t, ok: false, why: t === 'door' ? 'A door goes in a doorway' : t === 'stairs' ? 'Stairs go on a floor' : high(t) ? 'Needs walls under it' : isEdge(t) ? 'Walls go on the edge of a floor' : 'Nowhere to put it', x: p.x, y: p.y, z: p.z, r: 0 };
    q = { ...q, t, ok: true, why: '' };
    const no = w => { q.ok = false; q.why = w; };
    if (sh) {
      if (overlapsDeck(sh, q.x, q.y, q.z)) no('Something is already there');
      if (t === 'floor' || t === 'floorTri') {
        const [lo, hi] = groundSpan(sh, q.x, q.z, q.r);
        if (hi > q.y - .3) no('The ground is too high here'); else if (q.y - lo > 3) no('Too high above the ground: build a platform');
        else if (hi - lo > 1.8) no('Too steep here');
      }
      if (t === 'platform') { const [lo] = groundSpan(sh, q.x, q.z, q.r); if (q.y - lo > 9) no('Too high for posts'); }
      if (!high(t) && q.ok) {
        const R = AP[sh] + .2;
        const gy = o.heightAt(q.x, q.z), top = q.y + H + .5;   // trunks, and the branches of a tree that reach over the piece below its lowest whorl
        const tr = o.treesNear(q.x, q.z, R + 6, _tn).find(c => c.r && (Math.hypot(c.x - q.x, c.z - q.z) < R + c.r && q.y < gy + 6 || c.cr && Math.hypot(c.x - q.x, c.z - q.z) < R + c.cr * .8 && gy + c.cb < top));
        if (tr) no(Math.hypot(tr.x - q.x, tr.z - q.z) < R + tr.r ? 'A tree is in the way' : 'Tree branches are in the way');
        else if (o.solids.some(m => !m.userData.build && m.userData.c && Math.hypot(m.userData.c.x - q.x, m.userData.c.z - q.z) < m.userData.r + 1)) no('Too close to another building');
      }
      if (high(t) && q.ok && !wallUnder({ t, x: q.x, y: q.y, z: q.z, r: q.r })) no(sh === 'tri' ? 'Needs walls under two of its sides' : 'Needs walls under two opposite sides');
      if (high(t) && B.list.some(b => b.t === 'stairs' && same(b, q.x, q.y - H, q.z, .3))) no('Stairs come up here: leave it open');
    } else if (isEdge(t)) { if (edgeAt(q.x, q.y, q.z)) no('There is a wall here'); }
    else if (t === 'door') { if (B.list.some(b => b.t === 'door' && same(b, q.x, q.y, q.z))) no('There is a door here'); }
    else if (t === 'stairs') { if (B.list.some(b => b.t === 'stairs' && same(b, q.x, q.y, q.z, .3))) no('There are stairs here'); else if (decksAt(q.y + H).some(b => Math.hypot(b.x - q.x, b.z - q.z) < .5)) no('A ceiling is over it: stairs first, then the ceiling round them'); }
    return q;
  }

  // ---- the hammer: building mode, a bar of pieces, a see-through ghost of the real piece
  const bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;left:50%;bottom:118px;transform:translateX(-50%);display:none;font:12px ui-monospace,monospace;color:#c9c8d6;background:rgba(8,8,12,.62);padding:6px 10px;border-radius:4px;white-space:pre;text-align:center;pointer-events:none;z-index:5';
  if (o.touch) Object.assign(bar.style, { bottom: 'auto', top: 'calc(92px + env(safe-area-inset-top, 0px))', maxWidth: '94vw', width: 'max-content', boxSizing: 'border-box', whiteSpace: 'pre-wrap' });   // phones: over the buttons, wrapped to the screen
  document.body.appendChild(bar);
  const costText = t => Object.entries(PIECES[t].cost).map(([id, n]) => `${n} ${id}`).join(' ');
  const has = id => o.surv.count(id), short = t => `Not enough: needs ${costText(t)}. Boards and iron sheets can lie piled beside you (drop them within 4 m)`;
  function drawBar() {
    if (!B.on || o.xr()) { bar.style.display = 'none'; return; }
    const t = ORDER[B.piece], lab = i => { const j = (i + ORDER.length) % ORDER.length; return `${j < 9 ? j + 1 + ' ' : ''}${PIECES[ORDER[j]].n}`; };
    const line = o.touch ? `[ ${PIECES[t].n.toUpperCase()} ]  then ${PIECES[ORDER[(B.piece + 1) % ORDER.length]].n}` : `‹ ${lab(B.piece - 2)}   ${lab(B.piece - 1)}   [ ${lab(B.piece).toUpperCase()} ]   ${lab(B.piece + 1)}   ${lab(B.piece + 2)} ›`;
    bar.textContent = `${line}\nneeds ${costText(t)}  ·  ${o.touch ? 'carried + near' : 'carried + piled within 4 m'}: ${has('boards')} boards, ${has('nails')} nails, ${has('sheet')} iron sheets\n${o.touch ? 'REMOVE takes down your own piece' : 'click build · wheel / Q / 1-9 piece · R turn · X take down yours · H done'}`;
    bar.style.display = 'block';
  }
  B.toggle = () => {
    if (!B.on && !o.surv.has('hammer')) { o.msg('You need a hammer'); return; }
    B.on = !B.on; B.rot = 0; if (!B.on && B.ghost) B.ghost.visible = false;
    drawBar(); if (o.xr()) o.msg(B.on ? `Building: ${PIECES[ORDER[B.piece]].n} (${costText(ORDER[B.piece])}) · trigger build · A next · grip turn · stick click take down · B done` : 'Hammer put away', B.on ? 6 : 2);
  };
  B.next = k => { B.piece = (B.piece + k + ORDER.length) % ORDER.length; B.rot = 0; drawBar(); if (o.xr()) o.msg(`${PIECES[ORDER[B.piece]].n} (${costText(ORDER[B.piece])})`); };
  B.select = i => { if (i >= 0 && i < ORDER.length) { B.piece = i; B.rot = 0; drawBar(); } };
  B.turn = () => { B.rot++; };
  B.place = () => {
    if (PIECES[ORDER[B.piece]].thing) {   // furniture goes to things.js
      const q = o.things.preview(ORDER[B.piece], B.rot); if (!q) return;
      if (!q.ok) { o.msg(q.why); o.audio.mech('dry'); return; }
      if (!o.surv.consume(PIECES[q.k].cost)) { o.msg(short(q.k), 5); o.audio.mech('dry'); return; }
      o.things.put(q); drawBar(); return;
    }
    const q = plan(ORDER[B.piece]); if (!q) return;
    if (!q.ok) { o.msg(q.why); o.audio.mech('dry'); return; }
    const t = q.t; if (!o.surv.consume(PIECES[t].cost)) { o.msg(short(t), 5); o.audio.mech('dry'); return; }
    send({ op: 'bput', t, x: +q.x.toFixed(3), y: +q.y.toFixed(3), z: +q.z.toFixed(3), r: +q.r.toFixed(4), u: Date.now() % 1e9 * 1e3 + (Math.random() * 1e3 | 0), own: PID });
    o.audio.mech('hit'); drawBar();
  };
  B.demolish = () => {   // your own piece, aimed at: down again, the materials back in your gear (what stood on it falls)
    o.aimFrom(_o, _d); ray.set(_o, _d); ray.far = 6; _hits.length = 0; ray.intersectObjects(B.sol, false, _hits);
    const b = _hits[0]?.object.userData.build; if (!b) return o.things.takeAt();   // or a placed thing
    if (b.own !== PID) { o.msg('Not yours to take down'); return true; }
    o.surv.give(Object.entries(PIECES[b.t].cost).flatMap(([id, n]) => Array(n).fill(id)));
    if (b.lock) o.surv.give(['padlock']);
    send({ op: 'bdel', u: b.u }); o.msg(`${PIECES[b.t].n} taken down`); drawBar(); return true;
  };
  let ghost = {}, ghostKey = '', furn = false;
  function ghostTick() {
    if (!B.on) { if (B.ghost) B.ghost.visible = false; if (furn) { furn = false; o.things.preview(null); } return; }
    if (!o.surv.has('hammer')) { B.toggle(); return; }
    const t = ORDER[B.piece];
    if (PIECES[t].thing) { if (B.ghost) B.ghost.visible = false; furn = true; o.things.preview(t, B.rot); return; }
    if (furn) { furn = false; o.things.preview(null); }
    const q = plan(t);
    if (ghostKey !== t) { if (B.ghost) o.scene.remove(B.ghost); B.ghost = ghost[t] ??= makeGhost(t); o.scene.add(B.ghost); ghostKey = t; }
    if (!q) { B.ghost.visible = false; return; }
    B.ghost.visible = true; B.ghost.position.set(q.x, q.y, q.z); B.ghost.rotation.y = q.r;
    B.ghost.traverse(m => { if (m.isMesh) m.material = q.ok ? ghostOk : ghostNo; });
  }
  function makeGhost(t) {
    const g = new THREE.Group();
    for (const [gg] of parts({ t, x: 0, y: 0, z: 0, r: 0 }, false)) g.add(new THREE.Mesh(gg, ghostOk));
    if (t === 'door' && geo.leaf) { const m = new THREE.Mesh(geo.leaf, ghostOk); m.position.x = -DOOR_W / 2 + .01; g.add(m); }
    if (isEdge(t) && !geo.scan) g.add(new THREE.Mesh(box(S, t === 'half' ? HALF : H, .2, 0, (t === 'half' ? HALF : H) / 2, 0), ghostOk));
    g.traverse(m => { if (m.isMesh) m.renderOrder = 3; }); return g;
  }

  // ---- doors: open and close; a padlock locks one to whoever put it on
  B.doorAt = () => {   // the door in reach where you look (VR: where the right hand points)
    o.aimFrom(_o, _d); ray.set(_o, _d); ray.far = 2.4; _hits.length = 0; ray.intersectObjects(B.doors, false, _hits);
    return _hits[0]?.object.userData.build || null;
  };
  B.doorNear = (p, r) => B.list.find(b => b.t === 'door' && Math.hypot(b.x - p.x, b.z - p.z) < r && p.y > b.y - .2 && p.y < b.y + DOOR_H) || null;   // VR: a hand at the door
  B.useDoor = b => {
    if (b.lock && b.lock !== PID) { o.msg('Locked with a padlock'); o.audio.mech('dry'); return; }
    send({ op: 'bdoor', u: b.u, open: !b.open });
  };
  B.useItem = it => {   // from the gear: the hammer toggles building, a padlock goes on the door in reach
    if (it.id === 'hammer') { B.toggle(); return; }
    const b = B.doorAt(); if (!b) { o.msg('Look at a door to put the padlock on'); return; }
    if (b.lock) { o.msg('It already has a padlock'); return; }
    if (b.open) { o.msg('Close the door first'); return; }
    if (!o.surv.consume({ padlock: 1 })) return;
    send({ op: 'block', u: b.u, lock: PID }); o.msg('Padlocked. Only you can open it'); o.audio.mech('round');
  };
  B.hint = () => { const b = B.doorAt(); if (!b) return ''; return b.lock && b.lock !== PID ? 'locked' : `E · ${b.open ? 'close' : 'open'} the door`; };

  // ---- rounds wear pieces down (the host keeps the score)
  B.hit = (m, E) => {
    const b = m.userData.build; if (!b || o.net.role === 'join') return;
    b.hp -= E; B.dirty = true; if (b.hp <= 0) send({ op: 'bdel', u: b.u });
  };

  // ---- the host decides; a joiner applies its own changes at once and asks the host
  function send(m) { if (o.net.role === 'join') { apply(m); o.net.rsend(m); } else if (apply(m) !== false && o.net.role === 'host') o.net.rsend(m); }
  function apply(m) {
    if (m.op === 'bput') {
      if (B.byU.has(m.u)) return false;
      const b = { u: m.u, t: m.t, x: m.x, y: m.y, z: m.z, r: m.r, own: m.own, hp: m.hp ?? PIECES[m.t].hp, open: !!m.open, lock: m.lock || 0 };
      B.list.push(b); B.byU.set(b.u, b); dress(b); B.dirty = true; return;
    }
    const b = B.byU.get(m.u); if (!b) return false;
    if (m.op === 'bdoor') { b.open = !!m.open; if (b.hinge) b.hinge.rotation.y = b.open ? -1.75 : 0; b.mesh.updateMatrixWorld(true); o.audio.mech('cloth', b.mesh.position); B.dirty = true; return; }
    if (m.op === 'block') { b.lock = m.lock; padlock(b); B.dirty = true; return; }
    if (m.op === 'bdel') {
      remove(b);
      if (o.net.role !== 'join') { const ok = supportedSet(); for (const c of [...B.list]) if (!ok.has(c)) { remove(c); if (o.net.role === 'host') o.net.rsend({ op: 'bdel', u: c.u }); } }   // what stood on it falls
    }
  }
  function remove(b) {
    if (!B.byU.has(b.u)) return;
    o.scene.remove(b.mesh); unsolid(b); B.list.splice(B.list.indexOf(b), 1); B.byU.delete(b.u); B.dirty = true; o.things.gone(b.u);   // what stood or hung on it falls
    o.audio.mech('drop', b.mesh.position);
  }
  B.onNet = (m, from) => {
    if (!ok(m)) return;
    if (o.net.role === 'host') { if (m.op === 'bworld') return; if (apply(m) !== false) o.net.rsend(m, -1, from); }
    else if (m.op === 'bworld') load(m); else apply(m);
  };
  const num = v => typeof v === 'number' && Number.isFinite(v);
  function ok(m) {
    if (!m || typeof m.op !== 'string') return false;
    if (m.op === 'bput') return !!PIECES[m.t] && [m.x, m.y, m.z, m.r, m.u, m.own].every(num) && Math.abs(m.x) < 800 && Math.abs(m.z) < 800;
    if (m.op === 'bdoor' || m.op === 'bdel') return num(m.u);
    if (m.op === 'block') return num(m.u) && num(m.lock);
    if (m.op === 'bworld') return num(m.seed) && Array.isArray(m.list) && m.list.length < 4000;
    return false;
  }
  // ---- saving with the world (the host) and the snapshot for whoever joins
  const pack = () => B.list.map(b => ({ u: b.u, t: b.t, x: b.x, y: b.y, z: b.z, r: b.r, own: b.own, hp: Math.round(b.hp), open: b.open, lock: b.lock }));
  function load(w) {
    for (const b of [...B.list]) { o.scene.remove(b.mesh); unsolid(b); }
    B.list = []; B.byU.clear(); B.seed = w.seed;
    for (const m of w.list || []) if (ok({ op: 'bput', ...m })) apply({ op: 'bput', ...m });
    B.dirty = false;
  }
  B.start = seed => { let w = null; try { w = JSON.parse(localStorage.getItem(KEY)); } catch {} load(w?.seed === seed ? w : { seed, list: [] }); };
  B.snapshot = () => ({ op: 'bworld', seed: B.seed, list: pack() });
  B.save = () => { if (o.net.role !== 'join' && !o.surv.guest && B.dirty) { localStorage.setItem(KEY, JSON.stringify({ seed: B.seed, list: pack() })); B.dirty = false; } };
  addEventListener('pagehide', () => B.save());
  let saveT = 0, barT = 0;
  B.update = dt => { ghostTick(); if ((barT += dt) > .5) { barT = 0; drawBar(); } if ((saveT += dt) > 10) { saveT = 0; B.save(); } };
  return B;
}
