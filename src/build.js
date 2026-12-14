// Building and fortifications (BRIEF 5): plank buildings on a 3 m grid, built with a claw hammer from carried boards
// and nails. A floor stands on log sleepers and concrete block piers down to the real ground; walls are a
// photo-scanned plank wall (assets/models/plankwall.glb) both sides of a timber frame; a doorway takes a plank door
// cut from the same scan, which a padlock (scanned, assets/models/padlock.glb) locks to its owner; a ceiling is the
// floor of the next storey. Every piece has health: rounds wear it down (raiding), and what stood on it falls with it.
// The host owns the buildings, saves them with the world and sends them to whoever joins.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gltfMat, pbrMat } from './world.js';
import { slab, logGeo } from './buildings.js';

const G = 3, WALL_H = 2.7, DECK = .1, DOOR_W = .9, DOOR_H = 2.05;   // grid, storey, deck thickness, door opening
// cost in carried items; hp in joules of bullet energy (a 7.62x54R round ~3.3 kJ, a 9 mm ~0.5 kJ)
export const PIECES = {
  floor: { n: 'Floor', cost: { boards: 3, nails: 1 }, hp: 90000 },
  wall: { n: 'Wall', cost: { boards: 3, nails: 1 }, hp: 60000 },
  doorway: { n: 'Doorway', cost: { boards: 2, nails: 1 }, hp: 50000 },
  door: { n: 'Door', cost: { boards: 1, nails: 1 }, hp: 30000 },
  ceiling: { n: 'Ceiling', cost: { boards: 3, nails: 1 }, hp: 70000 },
};
const ORDER = Object.keys(PIECES), KEY = 'gs.build.v1';
const PID = (() => { let p = +localStorage.getItem('gs.pid'); if (!p) { p = (Math.random() * 2 ** 31) | 0 || 1; localStorage.setItem('gs.pid', p); } return p; })();   // you, across sessions
// edges of a cell: 0 north (-z), 1 east (+x), 2 south (+z), 3 west (-x); wall centre and facing
const EDGE = [[0, -1, 0], [1, 0, Math.PI / 2], [0, 1, 0], [-1, 0, Math.PI / 2]];

export function makeBuild(o) {
  // o: { scene, solids, heightAt, treesNear, surv, net, msg, audio, aimFrom(origin, dir) }
  const B = { on: false, piece: 0, list: [], byU: new Map(), seed: 0, ghost: null, sol: [], doors: [] };   // sol / doors: the pieces' meshes, for aiming
  const mats = { planks: pbrMat('planks', { color: 0x8c867e, n: 1.3 }), logs: pbrMat('bark', { color: 0x6e6a62, n: 1.2 }), block: pbrMat('concrete', { color: 0x7e7c78, n: 1.2 }) };
  const ghostOk = new THREE.MeshBasicMaterial({ color: 0x9ab0c8, transparent: true, opacity: .22, depthWrite: false }), ghostNo = ghostOk.clone(); ghostNo.color.set(0xc87060);
  const geo = {}; let scanMat = null, lockTpl = null;

  // ---- the scanned plank panel: width along z (2.6 m), height along x (2.9 m), face +y. Cut it to wall pieces.
  new GLTFLoader().loadAsync('assets/models/plankwall.glb').then(g => {
    g.scene.updateMatrixWorld(true); let src = null;
    g.scene.traverse(m => { if (m.isMesh && !src) { src = m.geometry.clone().applyMatrix4(m.matrixWorld); scanMat = gltfMat(m.material); } });
    src = src.toNonIndexed(); src.computeBoundingBox();
    const bb = src.boundingBox, sw = G / (bb.max.z - bb.min.z), sh = WALL_H / (bb.max.x - bb.min.x);
    const P = src.attributes.position;   // to wall space: x along the wall (0..3), y up (0..2.7), z out of the face (thin)
    for (let i = 0; i < P.count; i++) P.setXYZ(i, (P.getZ(i) - bb.min.z) * sw, (P.getX(i) - bb.min.x) * sh, P.getY(i) * .3 + .055);
    src.computeVertexNormals();
    // a strip of the panel: every triangle clipped to [x0, x1] x [y0, y1] (straight cut edges), moved so x0 lands at dx
    const cut = (x0, x1, y0, y1, dx = x0) => {
      const p = src.attributes.position, u = src.attributes.uv, out = [], uv = [];
      const clip = (poly, k, v, keep) => {   // one side of one plane; vertex = [x, y, z, u, v]
        const r = []; for (let i = 0; i < poly.length; i++) {
          const A = poly[i], C = poly[(i + 1) % poly.length], ia = keep(A[k] - v), ic = keep(C[k] - v);
          if (ia) r.push(A); if (ia !== ic) { const t = (v - A[k]) / (C[k] - A[k]); r.push(A.map((a, j) => a + (C[j] - a) * t)); }
        } return r;
      };
      for (let t = 0; t < p.count; t += 3) {
        let poly = [0, 1, 2].map(k => [p.getX(t + k), p.getY(t + k), p.getZ(t + k), u.getX(t + k), u.getY(t + k)]);
        poly = clip(poly, 0, x0, d => d >= 0); if (poly.length) poly = clip(poly, 0, x1, d => d <= 0);
        if (poly.length) poly = clip(poly, 1, y0, d => d >= 0); if (poly.length) poly = clip(poly, 1, y1, d => d <= 0);
        for (let i = 1; i + 1 < poly.length; i++) for (const V of [poly[0], poly[i], poly[i + 1]]) { out.push(V[0] - x0 + dx, V[1], V[2]); uv.push(V[3], V[4]); }
      }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gg.computeVertexNormals(); return gg;
    };
    const twoSides = parts => {   // the face outside and the same boards inside, back to back, centred on x
      const f = mergeGeometries(parts), b = f.clone(); b.rotateY(Math.PI); b.translate(G, 0, 0);
      const m = mergeGeometries([f, b]); m.translate(-G / 2, 0, 0); return m;
    };
    const side = (G - DOOR_W) / 2;
    geo.wallScan = twoSides([cut(0, G, 0, WALL_H)]);   // also squares off the scan's ragged border
    geo.doorwayScan = twoSides([cut(0, side, 0, WALL_H), cut(G - side, G, 0, WALL_H), cut(side, G - side, DOOR_H, WALL_H)]);
    const leaf = cut(.9, .9 + DOOR_W - .02, 0, DOOR_H - .02, 0), lb = leaf.clone(); lb.rotateY(Math.PI); lb.translate(DOOR_W - .02, 0, 0);
    geo.leafScan = mergeGeometries([leaf, lb]);   // hinge at x = 0
    for (const b of B.list) if (!b.mesh) dress(b);
  });
  new GLTFLoader().loadAsync('assets/models/padlock.glb').then(g => { lockTpl = g.scene; lockTpl.traverse(m => { if (m.isMesh) m.material = gltfMat(m.material); }); for (const b of B.list) if (b.t === 'door') padlock(b); });

  // timber frame, sleepers and deck (scanned planks / bark), merged once per piece type
  const frame = (...parts) => mergeGeometries(parts.map(([w, h, d, x, y, z]) => slab(w, h, d).translate(x, y, z)));
  geo.wallFrame = frame([.15, WALL_H, .1, -G / 2 + .075, WALL_H / 2, 0], [.15, WALL_H, .1, G / 2 - .075, WALL_H / 2, 0], [G, .15, .1, 0, .075, 0], [G, .15, .1, 0, WALL_H - .075, 0]);
  geo.doorFrame = frame([.15, WALL_H, .1, -G / 2 + .075, WALL_H / 2, 0], [.15, WALL_H, .1, G / 2 - .075, WALL_H / 2, 0], [.1, DOOR_H, .12, -DOOR_W / 2 - .05, DOOR_H / 2, 0], [.1, DOOR_H, .12, DOOR_W / 2 + .05, DOOR_H / 2, 0], [DOOR_W + .2, .12, .12, 0, DOOR_H + .06, 0], [G, .15, .1, 0, WALL_H - .075, 0]);
  const deck = () => { const p = []; for (let x = -G / 2 + .075; x < G / 2; x += .15) p.push(slab(.145, DECK * .4, G).translate(x, -DECK * .2, 0)); return mergeGeometries(p); };
  geo.deck = deck();
  geo.joists = mergeGeometries([-1.2, 0, 1.2].map(z => slab(G, .15, .1).translate(0, -DECK * .4 - .075, z)));
  const sleepers = mergeGeometries([-1.2, 0, 1.2].map(z => logGeo(G, .11, .1).translate(0, -DECK * .4 - .15 - .11, z)));
  geo.sleepers = sleepers;

  // ---- one piece in the world
  function dress(b) {
    if (b.mesh) { o.scene.remove(b.mesh); unsolid(b); }
    const root = new THREE.Group(), add = (g, m) => { if (!g) return; const me = new THREE.Mesh(g, m); root.add(me); return me; };
    const [ex, ez, ry] = b.t === 'floor' || b.t === 'ceiling' ? [0, 0, 0] : EDGE[b.e];
    root.position.set(b.cx * G + G / 2 + ex * G / 2, b.y, b.cz * G + G / 2 + ez * G / 2); root.rotation.y = ry;
    if (b.t === 'floor' || b.t === 'ceiling') {
      add(geo.deck, mats.planks); add(geo.joists, mats.planks);
      if (b.t === 'floor') {
        add(geo.sleepers, mats.logs);
        const p = [];   // concrete block piers from the sleepers down to the real ground, at the corners and middles
        for (const x of [-1.35, 0, 1.35]) for (const z of [-1.2, 0, 1.2]) {
          const gx = root.position.x + x, gz = root.position.z + z, top = -DECK * .4 - .15 - .22, h = Math.max(.2, b.y + top - o.heightAt(gx, gz) + .1);
          p.push(slab(.39, h, .19).translate(x, top - h / 2, z));
        }
        add(mergeGeometries(p), mats.block);
      }
    } else if (b.t === 'wall' || b.t === 'doorway') {
      add(b.t === 'wall' ? geo.wallFrame : geo.doorFrame, mats.planks);
      if (scanMat) add(b.t === 'wall' ? geo.wallScan : geo.doorwayScan, scanMat);
    } else if (b.t === 'door') {
      const hinge = new THREE.Group(); hinge.position.set(-DOOR_W / 2 + .01, 0, 0); root.add(hinge); b.hinge = hinge;
      if (scanMat) { const m = new THREE.Mesh(geo.leafScan, scanMat); hinge.add(m); }
      const hasp = new THREE.Mesh(slab(.03, .12, .03), mats.block); hasp.position.set(DOOR_W - .1, 1, .14); hinge.add(hasp);
      hinge.rotation.y = b.open ? -1.75 : 0; padlock(b);
    }
    root.updateMatrixWorld(true); b.mesh = root; o.scene.add(root); solid(b);
  }
  function padlock(b) {
    if (!b.hinge || !lockTpl) return;
    if (b.lockM) { b.hinge.remove(b.lockM); b.lockM = null; }
    if (b.lock) { b.lockM = lockTpl.clone(); b.lockM.position.set(DOOR_W - .1, .91, .17); b.hinge.add(b.lockM); }
  }
  // the piece's meshes are walls and floors for walking, the flashlight and rounds (main.js, weapons.js)
  const _c = new THREE.Vector3();
  function solid(b) {
    b.mesh.updateMatrixWorld(true); b.solid = [];
    b.mesh.traverse(m => { if (!m.isMesh) return; m.geometry.computeBoundingSphere(); const s = m.geometry.boundingSphere;
      m.userData.c = _c.copy(s.center).applyMatrix4(m.matrixWorld).clone(); m.userData.r = s.radius * 1.05; m.userData.build = b; o.solids.push(m); b.solid.push(m); B.sol.push(m); if (b.t === 'door') B.doors.push(m); });
  }
  function unsolid(b) { for (const m of b.solid || []) for (const L of [o.solids, B.sol, B.doors]) { const i = L.indexOf(m); if (i >= 0) L.splice(i, 1); } b.solid = []; }

  // ---- what is where: decks (floor tops) per cell, walls per edge
  const deckTop = b => b.y;   // floor and ceiling: y is the walking surface
  const at = (t, cx, cz, e, y) => B.list.find(b => b.t === t && b.cx === cx && b.cz === cz && (e == null || b.e === e) && Math.abs(b.y - y) < .3);
  const edgeKey = (cx, cz, e) => e === 2 ? [cx, cz + 1, 0] : e === 1 ? [cx + 1, cz, 3] : [cx, cz, e];   // a shared edge has one owner: N and W of a cell
  const wallAt = (cx, cz, e, y) => { const [a, c, f] = edgeKey(cx, cz, e); return B.list.find(b => (b.t === 'wall' || b.t === 'doorway') && b.cx === a && b.cz === c && b.e === f && Math.abs(b.y - y) < .3); };
  const decks = (cx, cz) => B.list.filter(b => (b.t === 'floor' || b.t === 'ceiling') && b.cx === cx && b.cz === cz);
  function supported(b) {   // a wall stands on a deck either side of its edge; a ceiling on a wall of its cell or a ceiling beside it
    if (b.t === 'floor') return true;
    if (b.t === 'wall' || b.t === 'doorway') { const [ex, ez] = EDGE[b.e]; return decks(b.cx, b.cz).some(d => Math.abs(d.y - b.y) < .3) || decks(b.cx + ex, b.cz + ez).some(d => Math.abs(d.y - b.y) < .3); }
    if (b.t === 'door') return !!wallAt(b.cx, b.cz, b.e, b.y);
    if (b.t === 'ceiling') return [0, 1, 2, 3].some(e => wallAt(b.cx, b.cz, e, b.y - WALL_H)) || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => at('ceiling', b.cx + dx, b.cz + dz, null, b.y) && [0, 1, 2, 3].some(e => wallAt(b.cx + dx, b.cz + dz, e, b.y - WALL_H)));
  }

  // ---- aiming: the cell, edge and height the piece in hand would go
  const ray = new THREE.Raycaster(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _aim = new THREE.Vector3(), _hits = [], _tn = [];
  function aimPoint() {   // where the view (VR: the right hand's ray) meets a building piece or the ground, within 7 m
    o.aimFrom(_o, _d); ray.set(_o, _d); ray.far = 7;
    _hits.length = 0; ray.intersectObjects(B.sol, false, _hits); const h = _hits[0];
    let t = h ? h.distance - .02 : 7;
    for (let s = .2; s < t; s += .1) if (_o.y + _d.y * s < o.heightAt(_o.x + _d.x * s, _o.z + _d.z * s)) { t = s; break; }
    return t >= 7 ? null : _aim.copy(_o).addScaledVector(_d, t);
  }
  function plan(t) {
    const p = aimPoint(); if (!p) return null;
    const cx = Math.floor(p.x / G), cz = Math.floor(p.z / G), fx = p.x / G - cx - .5, fz = p.z / G - cz - .5;
    const e = Math.abs(fx) > Math.abs(fz) ? (fx > 0 ? 1 : 3) : (fz > 0 ? 2 : 0);
    const d = decks(cx, cz).filter(d => d.y <= p.y + .4).sort((a, b) => b.y - a.y)[0];   // the deck you aim at or above
    const q = { t, cx, cz, e, y: 0, ok: true, why: '' };
    if (t === 'floor') {
      let lo = 1e9, hi = -1e9; for (const [x, z] of [[0, 0], [G, 0], [0, G], [G, G], [G / 2, G / 2]]) { const h = o.heightAt(cx * G + x, cz * G + z); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      q.y = hi + .55;   // deck on sleepers over the highest corner, piers down to the lowest
      if (hi - lo > 1.6) { q.ok = false; q.why = 'Too steep here'; }
      else if (decks(cx, cz).some(d => d.t === 'floor')) { q.ok = false; q.why = 'There is a floor here'; }
      else if (o.treesNear(cx * G + G / 2, cz * G + G / 2, 2.4, _tn).some(c => c.r && Math.abs(c.x - cx * G - G / 2) < G / 2 + c.r && Math.abs(c.z - cz * G - G / 2) < G / 2 + c.r)) { q.ok = false; q.why = 'A tree is in the way'; }
      else if (o.solids.some(m => !m.userData.build && m.userData.c && Math.hypot(m.userData.c.x - cx * G - G / 2, m.userData.c.z - cz * G - G / 2) < m.userData.r + 1.5)) { q.ok = false; q.why = 'Too close to another building'; }
      const F = [...B.list].find(b => b.t === 'floor' && Math.abs(b.cx - cx) + Math.abs(b.cz - cz) === 1);   // a floor beside one: the same height
      if (F && q.ok) { if (Math.abs(F.y - q.y) < 1.2) q.y = Math.max(F.y, q.y); }
      return q;
    }
    if (t === 'ceiling') {
      const w = [0, 1, 2, 3].map(e => B.list.find(b => (b.t === 'wall' || b.t === 'doorway') && wallAt(cx, cz, e, b.y) === b)).find(Boolean);
      if (!w) { q.ok = false; q.why = 'A ceiling needs a wall under it'; q.y = (d?.y ?? p.y) + WALL_H; return q; }
      q.y = w.y + WALL_H; if (at('ceiling', cx, cz, null, q.y)) { q.ok = false; q.why = 'There is a ceiling here'; }
      return q;
    }
    if (t === 'door') {   // the doorway nearest the aim
      let best = null, bd = 1.6;
      for (const b of B.list) if (b.t === 'doorway' && p.y > b.y - .5 && p.y < b.y + WALL_H) { const dd = Math.hypot(b.mesh.position.x - p.x, b.mesh.position.z - p.z); if (dd < bd) { bd = dd; best = b; } }
      if (!best) { q.ok = false; q.why = 'A door goes in a doorway'; q.y = p.y; return q; }
      Object.assign(q, { cx: best.cx, cz: best.cz, e: best.e, y: best.y });
      if (at('door', best.cx, best.cz, best.e, best.y)) { q.ok = false; q.why = 'There is a door here'; }
      return q;
    }
    if (!d) { q.ok = false; q.why = 'Build a floor first'; q.y = p.y; return q; }
    q.y = d.y;
    const [a, c, f] = edgeKey(cx, cz, e); q.cx = a; q.cz = c; q.e = f;
    const w = wallAt(cx, cz, e, q.y);
    if (w) { q.ok = false; q.why = 'There is a wall here'; }
    return q;
  }

  // ---- the hammer: building mode
  B.toggle = () => {
    if (!B.on && !o.surv.has('hammer')) { o.msg('You need a hammer'); return; }
    B.on = !B.on; if (!B.on && B.ghost) B.ghost.visible = false;
    o.msg(B.on ? `Building: ${PIECES[ORDER[B.piece]].n} (${costText(ORDER[B.piece])}) · click to build · wheel / Q next piece · H done` : 'Hammer put away', B.on ? 6 : 2);
  };
  const costText = t => Object.entries(PIECES[t].cost).map(([id, n]) => `${n} ${id}`).join(', ');
  B.next = k => { B.piece = (B.piece + k + ORDER.length) % ORDER.length; o.msg(`${PIECES[ORDER[B.piece]].n} (${costText(ORDER[B.piece])})`); };
  B.place = () => {
    const t = ORDER[B.piece], q = plan(t);
    if (!q) return; if (!q.ok) { o.msg(q.why); o.audio.mech('dry'); return; }
    if (!o.surv.consume(PIECES[t].cost)) { o.msg(`Not enough: ${costText(t)}`); o.audio.mech('dry'); return; }
    send({ op: 'bput', t, cx: q.cx, cz: q.cz, e: q.e, y: +q.y.toFixed(3), u: Date.now() % 1e9 * 1e3 + (Math.random() * 1e3 | 0), own: PID });
    o.audio.mech('hit');
  };
  function ghostTick() {
    if (!B.on || !o.surv.has('hammer')) { if (B.on) B.toggle(); if (B.ghost) B.ghost.visible = false; return; }
    const t = ORDER[B.piece], q = plan(t);
    if (!B.ghost) { B.ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), ghostOk); o.scene.add(B.ghost); }
    if (!q) { B.ghost.visible = false; return; }
    const g = B.ghost; g.visible = true; g.material = q.ok ? ghostOk : ghostNo;
    if (t === 'floor' || t === 'ceiling') { g.scale.set(G, DECK, G); g.position.set(q.cx * G + G / 2, q.y - DECK / 2, q.cz * G + G / 2); g.rotation.y = 0; }
    else { const [ex, ez, ry] = EDGE[q.e], w = t === 'door' ? DOOR_W : G, h = t === 'door' ? DOOR_H : WALL_H; g.scale.set(w, h, t === 'door' ? .06 : .24); g.position.set(q.cx * G + G / 2 + ex * G / 2, q.y + h / 2, q.cz * G + G / 2 + ez * G / 2); g.rotation.y = ry; }
  }

  // ---- doors: open and close; a padlock locks one to whoever put it on
  B.doorAt = () => {   // the door in reach where you look (VR: where the right hand points)
    o.aimFrom(_o, _d); ray.set(_o, _d); ray.far = 2.4;
    _hits.length = 0; ray.intersectObjects(B.doors, false, _hits);
    return _hits[0]?.object.userData.build || null;
  };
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
  B.doorNear = (p, r) => B.list.find(b => b.t === 'door' && b.mesh && Math.hypot(b.mesh.position.x - p.x, b.mesh.position.z - p.z) < r && p.y > b.y - .2 && p.y < b.y + DOOR_H) || null;   // VR: a hand at the door
  B.hint = () => { const b = B.doorAt(); if (!b) return ''; return b.lock && b.lock !== PID ? 'locked' : `E · ${b.open ? 'close' : 'open'} the door`; };

  // ---- rounds wear pieces down (the host keeps the score); a piece that falls takes down what stood on it
  B.hit = (m, E) => {
    const b = m.userData.build; if (!b || o.net.role === 'join') return;
    b.hp -= E; if (b.hp > 0) { B.dirty = true; return; }
    send({ op: 'bdel', u: b.u });
  };

  // ---- the host decides; a joiner applies its own changes at once and asks the host
  function send(m) { if (o.net.role === 'join') { apply(m); o.net.rsend(m); } else if (apply(m) !== false && o.net.role === 'host') o.net.rsend(m); }
  function apply(m) {
    if (m.op === 'bput') {
      if (B.byU.has(m.u)) return false;
      const b = { u: m.u, t: m.t, cx: m.cx, cz: m.cz, e: m.e, y: m.y, own: m.own, hp: m.hp ?? PIECES[m.t].hp, open: !!m.open, lock: m.lock || 0 };
      B.list.push(b); B.byU.set(b.u, b); dress(b); B.dirty = true; return;
    }
    const b = B.byU.get(m.u); if (!b) return false;
    if (m.op === 'bdoor') { b.open = !!m.open; if (b.hinge) b.hinge.rotation.y = b.open ? -1.75 : 0; b.mesh.updateMatrixWorld(true); o.audio.mech('cloth', b.mesh.position); B.dirty = true; return; }
    if (m.op === 'block') { b.lock = m.lock; padlock(b); B.dirty = true; return; }
    if (m.op === 'bdel') {
      remove(b);
      if (o.net.role !== 'join') { let more = true; while (more) { more = false; for (const c of [...B.list]) if (!supported(c)) { remove(c); if (o.net.role === 'host') o.net.rsend({ op: 'bdel', u: c.u }); more = true; } } }   // what stood on it falls
      return;
    }
  }
  function remove(b) {
    o.scene.remove(b.mesh); unsolid(b); B.list.splice(B.list.indexOf(b), 1); B.byU.delete(b.u); B.dirty = true;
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
    if (m.op === 'bput') return PIECES[m.t] && [m.cx, m.cz, m.e, m.y, m.u, m.own].every(num) && Math.abs(m.cx) < 400 && Math.abs(m.cz) < 400 && m.e >= 0 && m.e < 4;
    if (m.op === 'bdoor' || m.op === 'bdel') return num(m.u);
    if (m.op === 'block') return num(m.u) && num(m.lock);
    if (m.op === 'bworld') return num(m.seed) && Array.isArray(m.list) && m.list.length < 4000;
    return false;
  }
  // ---- saving with the world (the host) and the snapshot for whoever joins
  const pack = () => B.list.map(b => ({ u: b.u, t: b.t, cx: b.cx, cz: b.cz, e: b.e, y: b.y, own: b.own, hp: Math.round(b.hp), open: b.open, lock: b.lock }));
  function load(w) {
    for (const b of [...B.list]) { o.scene.remove(b.mesh); unsolid(b); }
    B.list = []; B.byU.clear(); B.seed = w.seed;
    for (const m of w.list || []) if (ok({ op: 'bput', ...m })) apply({ op: 'bput', ...m });
    B.dirty = false;
  }
  B.start = seed => { let w = null; try { w = JSON.parse(localStorage.getItem(KEY)); } catch {} load(w?.seed === seed ? w : { seed, list: [] }); };
  B.snapshot = () => ({ op: 'bworld', seed: B.seed, list: pack() });
  B.save = () => { if (o.net.role !== 'join' && B.dirty) { localStorage.setItem(KEY, JSON.stringify({ seed: B.seed, list: pack() })); B.dirty = false; } };
  addEventListener('pagehide', () => B.save());
  let saveT = 0;
  B.update = dt => { ghostTick(); if ((saveT += dt) > 10) { saveT = 0; B.save(); } };
  B.is = m => !!m?.userData.build;
  return B;
}
