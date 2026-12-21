// Placed things (BRIEF 5): a petrol generator, lamps run off it on extension cables, a kerosene lantern, furniture.
// Models: generator (assets/models/generator.glb) and Poly Haven CC0 scans (flood_lights, industrial_wall_lamp,
// Lantern_01, painted_wooden_table, painted_wooden_chair_02, worn_metal_rack; credits in ASSETS.md).
//   generator: 2.8 kW, 15 l tank, burns 0.45-1.3 l/h with the load; refuelled from a fuel can; loud (heard ~600 m)
//   wall lamp: 60 W bulkhead, goes on any wall; work light: 500 W halogen flood on a stand; both on a switch (E)
//   cable: one 20 m extension cable per lamp, to the generator or to a lamp already on it (a daisy chain)
//   over 2.8 kW on one generator trips its breaker: nothing on it lights until lamps are switched off
//   lantern: kerosene (a hurricane lantern takes 0.34 l, ~16 h at ~15 lm), lit with a match from the box, refilled from a kerosene bottle
//   table, chair, shelf rack: built in building mode from boards, nails and iron sheet
// Light: a fixed pool of spot lights, always in the scene (no shader recompiles), goes to the nearest lit lamps;
// the rest show their lit glass. The host owns the things, burns the fuel, saves them and sends them to joiners.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gltfMat } from './world.js';

export const THINGS = {
  gen: { n: 'Generator', glb: 'generator', item: 'generator', solid: true },
  work: { n: 'Work light', glb: 'worklight', item: 'worklight', w: 500, cd: 6000, ang: .55, col: 0xffdcae, glow: 6, solid: true },
  wall: { n: 'Wall lamp', glb: 'walllamp', item: 'walllamp', w: 60, cd: 120, ang: 1.25, col: 0xffc98a, glow: 3, wall: true },
  lantern: { n: 'Lantern', glb: 'lantern', item: 'lantern', cd: 1.5, ang: 1.5, col: 0xffa050, glow: 1.2 },
  table: { n: 'Table', glb: 'table', cost: { boards: 3, nails: 1 }, solid: true },
  chair: { n: 'Chair', glb: 'chair', cost: { boards: 1, nails: 1 }, solid: true },
  rack: { n: 'Shelf rack', glb: 'rack', cost: { sheet: 1, nails: 1 }, solid: true },
};
const BY_ITEM = Object.fromEntries(Object.entries(THINGS).filter(([, d]) => d.item).map(([k, d]) => [d.item, k]));
const CAP = 2800, TANK = 15, OIL = 16, FONT = .34, CABLE = 20, KEY = 'gs.things.v1', REACH = 2.6;
const lamp = t => !!THINGS[t.k].w, N_MIN = .25;   // N_MIN: a closed globe's normals cancel: then it shines down

export function makeThings(o) {
  // o: { scene, solids, heightAt, floorY(x, z, below), surv, net, msg, audio, emit, P, pid, aimFrom(origin, dir), xr() }
  const T = { list: [], byU: new Map(), seed: 0, sol: [], hold: null, rot: 0, wire: null, dirty: false };
  const tpl = T.tpl = {}, loader = new GLTFLoader();
  for (const [k, d] of Object.entries(THINGS)) loader.loadAsync(`assets/models/${d.glb}.glb`).then(g => {
    const root = g.scene, box = new THREE.Box3().setFromObject(root), glass = [];
    root.traverse(m => { if (!m.isMesh) return; const gl = !!d.cd && /glass/i.test(m.material.name); m.material = gltfMat(m.material); m.castShadow = m.receiveShadow = true; if (gl) glass.push(m); });
    root.position.y -= box.min.y; const wrap = new THREE.Group(); wrap.add(root); wrap.updateMatrixWorld(true);
    const t = { obj: wrap, r: Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / 2, h: box.max.y - box.min.y, x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z, at: new THREE.Vector3(0, .5, 0), dir: new THREE.Vector3(0, -1, 0) };
    if (glass.length) {   // the light comes out of the glass: its centre, and the way its surface faces on average
      const gb = new THREE.Box3(), n = new THREE.Vector3(), q = new THREE.Vector3();
      for (const m of glass) { gb.expandByObject(m); const N = m.geometry.attributes.normal; for (let i = 0; i < N.count; i++) n.add(q.fromBufferAttribute(N, i).transformDirection(m.matrixWorld)); }
      gb.getCenter(t.at); if (n.length() > N_MIN * glass.reduce((a, m) => a + m.geometry.attributes.normal.count, 0)) t.dir.copy(n.normalize());
      t.glass = glass.map(m => m.name);
    }
    tpl[k] = t; for (const b of T.list) if (b.k === k && !b.mesh) { dress(b); sound(b); }
  });

  // ---- lights: a fixed pool, given to the nearest lit lamps
  const POOL = [];
  for (let i = 0; i < 4; i++) { const L = new THREE.SpotLight(0xffffff, 0, 0, 1, .7, 2); o.scene.add(L, L.target); POOL.push(L); }   // each casts a shadow (shadows.js): 4 keeps the shader's texture units in budget
  T.pool = POOL;
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x161514, roughness: .55 });
  const ghostOk = new THREE.MeshBasicMaterial({ color: 0x9ab0c8, transparent: true, opacity: .3, depthWrite: false }), ghostNo = ghostOk.clone(); ghostNo.color.set(0xc87060);

  function dress(b) {
    const t = tpl[b.k]; if (!t) return;
    const g = t.obj.clone(true); g.position.set(b.x, b.y, b.z); g.rotation.y = b.r;
    b.glass = null; if (t.glass) g.traverse(m => { if (m.isMesh && t.glass.includes(m.name)) { m.material = m.material.clone(); m.material.emissive = new THREE.Color(THINGS[b.k].col); b.glass = (b.glass || []).concat(m.material); } });
    o.scene.add(g); g.updateMatrixWorld(true); b.mesh = g;
    b.light = t.at.clone().applyMatrix4(g.matrixWorld); b.ldir = t.dir.clone().transformDirection(g.matrixWorld);
    b.plug = new THREE.Vector3(0, b.k === 'wall' ? .03 : .08, b.k === 'wall' ? .05 : 0).applyMatrix4(g.matrixWorld);
    g.traverse(m => { if (!m.isMesh) return; m.userData.thing = b; T.sol.push(m); if (THINGS[b.k].cd) m.userData.noCast = true;   // a lamp's housing would shadow its own light
      if (THINGS[b.k].solid) { m.geometry.computeBoundingSphere(); const s = m.geometry.boundingSphere; m.userData.c = s.center.clone().applyMatrix4(m.matrixWorld); m.userData.r = s.radius * 1.05;
        m.userData.mk = THINGS[b.k].cost?.boards ? 'boards' : 'metal'; o.solids.push(m); } });   // rounds: furniture is boards, the rest sheet steel
    glow(b); cables();
  }
  function undress(b) {
    if (!b.mesh) return; o.scene.remove(b.mesh);
    b.mesh.traverse(m => { for (const L of [T.sol, o.solids]) { const i = L.indexOf(m); if (i >= 0) L.splice(i, 1); } });
    b.mesh = null; b.stop?.(); b.stop = null;
  }

  // ---- power: a lamp is fed if its cables lead to a running generator that is not overloaded
  const rootOf = b => { for (let i = 0; i < 32 && b; i++) { if (b.k === 'gen') return b; b = T.byU.get(b.l); } return null; };
  const runs = g => g.on && g.f > 0;
  const loadOf = g => T.list.reduce((a, b) => a + (lamp(b) && b.on && rootOf(b) === g ? THINGS[b.k].w : 0), 0);
  const tripped = g => loadOf(g) > CAP;
  const lit = b => b.k === 'lantern' ? b.on && b.f > 0 : lamp(b) && b.on && (() => { const g = rootOf(b); return !!g && runs(g) && !tripped(g); })();
  const glow = b => { if (b.glass) for (const m of b.glass) m.emissiveIntensity = lit(b) ? THINGS[b.k].glow : 0; };
  let lightT = 0;
  function lights() {
    const P = o.P, on = T.list.filter(b => b.mesh && THINGS[b.k].cd && lit(b));
    on.sort((a, b) => (a.x - P.x) ** 2 + (a.z - P.z) ** 2 - (b.x - P.x) ** 2 - (b.z - P.z) ** 2);
    const n = POOL.length;
    POOL.forEach((L, i) => {
      const b = i < n ? on[i] : null; if (!b) { L.intensity = 0; return; }
      const d = THINGS[b.k]; L.color.set(d.col); L.angle = d.ang; L.position.copy(b.light); L.target.position.copy(b.light).add(b.ldir); L.target.updateMatrixWorld();
      L.intensity = d.cd * (b.k === 'lantern' ? .9 + .1 * Math.sin(performance.now() * .013 + b.u) : 1);   // a wick flickers
    });
  }

  // ---- cables: a rubber lead sagging between plugs, resting on the ground where it reaches it
  const cableGroup = new THREE.Group(); o.scene.add(cableGroup);
  function lead(a, b) {   // down from each plug to the floor, then lying along the floor (a deck, or the ground) between them
    const fa = o.floorY(a.x, a.z, a.y + .05), fb = o.floorY(b.x, b.z, b.y + .05), pts = [a.clone()];
    if (a.y - fa > .25) pts.push(new THREE.Vector3(a.x, fa + .3, a.z));
    for (let i = 1; i < 24; i++) { const t = i / 24, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; pts.push(new THREE.Vector3(x, o.floorY(x, z, Math.max(fa, fb) + .3) + .012, z)); }
    if (b.y - fb > .25) pts.push(new THREE.Vector3(b.x, fb + .3, b.z));
    pts.push(b.clone());
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .006, 5, false);
  }
  function cables() {
    for (const m of cableGroup.children) m.geometry.dispose(); cableGroup.clear();
    for (const b of T.list) { const t = T.byU.get(b.l); if (b.mesh && t?.mesh) cableGroup.add(new THREE.Mesh(lead(b.plug, t.plug), cableMat)); }
  }
  let wireMesh = null, wireT = 0; const hand = new THREE.Vector3();
  function wireTick(dt) {
    const w = T.wire && T.byU.get(T.wire); if (!w) { T.wire = null; if (wireMesh) { o.scene.remove(wireMesh); wireMesh.geometry.dispose(); wireMesh = null; } return; }
    const P = o.P; hand.set(P.x, P.y + .9, P.z);
    if (hand.distanceTo(w.plug) > CABLE) { o.msg(`The cable is ${CABLE} m`); T.wire = null; return; }
    if ((wireT += dt) < .1) return; wireT = 0;
    if (wireMesh) { o.scene.remove(wireMesh); wireMesh.geometry.dispose(); }
    wireMesh = new THREE.Mesh(lead(w.plug, hand), cableMat); o.scene.add(wireMesh);
  }

  // ---- aiming: what thing is in reach where you look, and where a thing in hand would go
  const ray = new THREE.Raycaster(); ray.layers.enableAll(); const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3(), _hits = [];
  const aimed = (far = REACH) => { o.aimFrom(_o, _d); ray.set(_o, _d); ray.far = far; _hits.length = 0; ray.intersectObjects(T.sol, false, _hits); return _hits[0]?.object.userData.thing || null; };
  function surface() {   // the first solid face or the ground within 5 m
    o.aimFrom(_o, _d); ray.set(_o, _d); ray.far = 5;
    const near = o.solids.filter(m => m.userData.c && m.userData.c.distanceTo(_o) < m.userData.r + 5);
    _hits.length = 0; ray.intersectObjects(near, false, _hits);
    const h = _hits.find(h => h.face); let t = h ? h.distance : 5;
    for (let s = .2; s < t; s += .05) if (_o.y + _d.y * s < o.heightAt(_o.x + _d.x * s, _o.z + _d.z * s)) return { p: _o.clone().addScaledVector(_d, s), n: new THREE.Vector3(0, 1, 0), ground: true };
    if (!h) return null;
    return { p: h.point.clone(), n: _n.copy(h.face.normal).transformDirection(h.object.matrixWorld).clone(), on: h.object.userData.build?.u || 0 };
  }
  T.preview = (k, rot = 0) => {   // where the thing in hand would go (shows its ghost); null when nothing is aimed at
    if (!k || !tpl[k]) { if (ghost) ghost.visible = false; return null; }
    if (ghostK !== k) { if (ghost) o.scene.remove(ghost); ghost = tpl[k].obj.clone(true); ghost.traverse(m => { if (m.isMesh) { m.renderOrder = 3; m.castShadow = false; } }); o.scene.add(ghost); ghostK = k; }
    const s = surface(); if (!s) { ghost.visible = false; return null; }
    const d = THINGS[k], t = tpl[k], q = { k, x: s.p.x, y: s.p.y, z: s.p.z, r: 0, s: s.on, ok: true };
    const no = why => { if (q.ok) { q.ok = false; q.why = why; } };
    if (d.wall) { if (Math.abs(s.n.y) > .3) no('Aim at a wall'); q.r = Math.atan2(s.n.x, s.n.z); q.x += s.n.x * .005; q.z += s.n.z * .005; q.y -= t.h / 2; if (q.y - o.heightAt(q.x, q.z) < .4) no('Too low'); }
    else {
      if (s.n.y < .8) no('Needs a level place');
      const fx = t.dir.x, fz = t.dir.z, fl = Math.hypot(fx, fz);   // a lamp points where you look; furniture faces you
      q.r = Math.atan2(_d.x, _d.z) - (fl > .3 ? Math.atan2(fx, fz) : Math.PI) + rot * Math.PI / 12;
      if (s.ground) { let lo = 1e9, hi = -1e9; for (const [a, c] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const y = o.heightAt(q.x + a * t.r * .7, q.z + c * t.r * .7); lo = Math.min(lo, y); hi = Math.max(hi, y); } if (hi - lo > .2) no('Too steep'); q.y = hi - .01; }
    }
    if (!d.wall && t.h > .6 && inFoot(t, q, o.P.x, o.P.z, .3)) no('You are standing there');
    for (const b of T.list) { const u = tpl[b.k], tuck = k === 'chair' && b.k === 'table' || k === 'table' && b.k === 'chair';   // a chair tucks under a table
      if (!u || tuck || d.wall || THINGS[b.k].wall || Math.abs(b.y - q.y) > .5) continue;
      if (overlap(t, q, u, b) || overlap(u, b, t, q)) { no(`The ${THINGS[b.k].n.toLowerCase()} is in the way`); break; } }
    ghost.visible = true; ghost.position.set(q.x, q.y, q.z); ghost.rotation.y = q.r;
    ghost.traverse(m => { if (m.isMesh) m.material = q.ok ? ghostOk : ghostNo; });
    return q;
  };
  let ghost = null, ghostK = '';
  function inFoot(t, b, x, z, pad = 0) {   // a point inside a thing's footprint (its turn taken into account)
    const dx = x - b.x, dz = z - b.z, c = Math.cos(b.r), s = Math.sin(b.r), lx = dx * c - dz * s, lz = dx * s + dz * c;
    return lx > t.x0 - pad && lx < t.x1 + pad && lz > t.z0 - pad && lz < t.z1 + pad;
  }
  function overlap(t, q, u, b) {   // a corner or the middle of one footprint inside the other (shrunk 10%)
    const c = Math.cos(q.r), s = Math.sin(q.r);
    for (const [lx, lz] of [[t.x0, t.z0], [t.x1, t.z0], [t.x0, t.z1], [t.x1, t.z1], [(t.x0 + t.x1) / 2, (t.z0 + t.z1) / 2]]) {
      const a = lx * .9, e = lz * .9; if (inFoot(u, b, q.x + a * c + e * s, q.z - a * s + e * c, -.05)) return true; }
    return false;
  }
  T.put = (q, item) => {   // a placement from preview(): the item (or the materials) were already taken
    send({ op: 'tput', u: Date.now() % 1e9 * 1e3 + (Math.random() * 1e3 | 0), k: q.k, x: +q.x.toFixed(3), y: +q.y.toFixed(3), z: +q.z.toFixed(3), r: +q.r.toFixed(4), s: q.s || 0, own: o.pid,
      f: q.k === 'gen' ? (item?.n ?? 0) : q.k === 'lantern' ? (item?.n ?? OIL) : 0 });
    o.audio.mech(q.k === 'wall' ? 'hit' : 'drop', { x: q.x, y: q.y, z: q.z });
  };

  // ---- a thing in hand from the gear: place it (click / right trigger), R turn, Esc cancel
  T.useItem = it => {
    const k = BY_ITEM[it.id];
    if (k) { T.hold = it; T.rot = 0; o.msg(o.xr() ? `${THINGS[k].n}: right trigger place · right grip turn · B cancel` : `${THINGS[k].n}: click place · R turn · Esc cancel`, 4); return; }
    if (it.id === 'cable') { o.msg('Look at a lamp and press E to run a cable from it'); return; }
    if (it.id === 'diesel') { o.msg('Diesel is for the yard\'s diesel generator; this one runs on petrol, lanterns on kerosene'); return; }
    if (it.id === 'fuel' || it.id === 'kerosene') { const b = aimed();
      if (!b || (b.k !== 'gen' && b.k !== 'lantern')) { o.msg(`Look at a ${it.id === 'fuel' ? 'generator' : 'lantern'} to fill it`); return; }
      if (b.k === 'lantern' && it.id === 'fuel') { o.msg('Petrol would flare up in a wick lantern: it takes kerosene'); return; }
      if (b.k === 'gen' && it.id === 'kerosene') { o.msg('The generator runs on petrol'); return; }
      pour(b, it); return; }
    o.msg('Nothing to do with it here');
  };
  T.placing = () => !!T.hold;
  T.turn = () => { T.rot++; };
  T.cancel = () => { if (!T.hold && !T.wire) return false; T.hold = null; T.wire = null; T.preview(null); return true; };
  T.place = () => {
    const it = T.hold; if (!it) return; const q = T.preview(BY_ITEM[it.id], T.rot); if (!q) return;
    if (!q.ok) { o.msg(q.why); o.audio.mech('dry'); return; }
    if (!o.surv.inv.includes(it)) { T.cancel(); return; }
    o.surv.remove(it); T.put(q, it); T.hold = null; T.preview(null);
  };
  function pour(b, can) {
    const have = can.n ?? (can.id === 'fuel' ? 10 : 1);
    if (b.k === 'gen') {
      const room = TANK - b.f; if (room < .2) { o.msg('The tank is full'); return; }
      const l = Math.min(room, have); can.n = +(have - l).toFixed(2); send({ op: 'tset', u: b.u, f: +(b.f + l).toFixed(2) });
      o.msg(`Poured ${l.toFixed(1)} l · tank ${(b.f).toFixed(1)} of ${TANK} l · can ${can.n.toFixed(1)} l`);
    } else {
      const l = Math.min(FONT * (1 - b.f / OIL), have); if (l < .01) { o.msg('The lantern is full'); return; }
      can.n = +(have - l).toFixed(2); send({ op: 'tset', u: b.u, f: +(b.f + l / FONT * OIL).toFixed(2) }); o.msg(`Lantern filled · ${can.n.toFixed(2)} l left`);
    }
    if (can.n < .01 && can.id === 'kerosene') { o.surv.remove(can); o.msg('The kerosene bottle is empty'); }   // an empty can is kept (it weighs its own 1.6 kg)
    o.audio.mech('cloth', b); o.surv.touch();
  }

  // ---- E on a thing: start / stop the generator, a lamp's switch, run a cable, light the lantern
  T.use = b => {
    if (T.wire) {   // finishing a cable run
      const w = T.byU.get(T.wire); T.wire = null;
      if (!w || b === w) return true;
      if (!lamp(b) && b.k !== 'gen') { o.msg('A cable goes to the generator or a lamp on it'); return true; }
      if (b.k !== 'gen' && !rootOf(b)) { o.msg('That lamp is not on a generator'); return true; }
      if (w.plug.distanceTo(b.plug) > CABLE) { o.msg(`Too far for a ${CABLE} m cable`); return true; }
      if (!o.surv.consume({ cable: 1 })) { o.msg('You need an extension cable'); return true; }
      send({ op: 'tset', u: w.u, l: b.u }); o.msg('Plugged in'); o.audio.mech('round', b); return true;
    }
    if (b.k === 'gen') {
      if (b.on) { send({ op: 'tset', u: b.u, on: false }); o.msg('Generator stopped'); return true; }
      if (b.f <= 0) { o.msg('No petrol in the tank. Use a fuel can on it'); o.audio.mech('dry'); return true; }
      send({ op: 'tset', u: b.u, on: true }); o.msg(`Generator running · ${b.f.toFixed(1)} l`); return true;
    }
    if (b.k === 'lantern') {
      if (b.on) { send({ op: 'tset', u: b.u, on: false }); return true; }
      if (b.f <= 0) { o.msg('No kerosene in the lantern'); return true; }
      const box = o.surv.inv.find(i => i.id === 'matches' && (i.n ?? 1) > 0); if (!box) { o.msg('You need matches'); return true; }
      box.n = (box.n ?? 50) - 1; if (box.n <= 0) { o.surv.remove(box); o.msg('That was the last match'); } o.surv.touch();
      send({ op: 'tset', u: b.u, on: true }); o.audio.mech('cloth', b); return true;
    }
    if (lamp(b)) {
      if (!b.l) {
        if (!o.surv.has('cable')) { o.msg('Not plugged in. You need an extension cable'); return true; }
        T.wire = b.u; o.msg(`Running a cable from the ${THINGS[b.k].n.toLowerCase()}: E on the generator or on a lamp plugged into it (${CABLE} m)`, 5); return true;
      }
      send({ op: 'tset', u: b.u, on: !b.on }); o.audio.mech('round', b); return true;
    }
    return false;   // furniture: nothing to do with E
  };
  T.useAt = () => { const b = aimed(); return b ? T.use(b) : false; };
  T.useNear = p => { const b = T.list.find(b => b.mesh && Math.hypot(b.x - p.x, b.z - p.z) < .7 && p.y > b.y - .3 && p.y < b.y + (tpl[b.k]?.h || 1) + .3); return b ? T.use(b) : false; };
  T.takeAt = () => {   // X: your own thing back into the gear (furniture back to its materials); its cables come with it
    const b = aimed(); if (!b) return false;
    if (b.own !== o.pid) { o.msg('Not yours'); return true; }
    const d = THINGS[b.k];
    if (d.item) { const it = { id: d.item, u: Date.now() % 1e9 * 1e3 + (Math.random() * 1e3 | 0), n: b.k === 'gen' || b.k === 'lantern' ? +b.f.toFixed(2) : undefined }; o.surv.giveItem(it); }
    else o.surv.give(Object.entries(d.cost).flatMap(([id, n]) => Array(n).fill(id)));
    const cablesBack = (b.l ? 1 : 0) + T.list.filter(c => c.l === b.u).length;
    if (cablesBack) o.surv.give(Array(cablesBack).fill('cable'));
    send({ op: 'tdel', u: b.u }); o.msg(`${d.n} picked up${cablesBack ? ` (${cablesBack} cable${cablesBack > 1 ? 's' : ''})` : ''}`); return true;
  };
  T.hint = () => {
    if (T.hold) return o.xr() ? '' : 'click place · R turn · Esc cancel';
    if (T.wire) return 'E on the generator or a lamp on it · Esc cancel';
    const b = aimed(); if (!b) return '';
    if (b.k === 'gen') { const g = b, w = loadOf(g); return `E · ${g.on ? 'stop' : 'start'} the generator (${g.f.toFixed(1)} l, ${w} of ${CAP} W${g.on && w > CAP ? ', breaker tripped' : ''}) · X pick up`; }
    if (b.k === 'lantern') return `E · ${b.on ? 'put out' : 'light'} the lantern (${b.f.toFixed(1)} h of oil) · X pick up`;
    if (lamp(b)) { const g = rootOf(b); return !b.l ? 'E · run a cable from it · X pick up' : `E · switch ${b.on ? 'off' : 'on'}${!g ? '' : !runs(g) ? ' (generator off)' : tripped(g) ? ' (breaker tripped)' : ''} · X pick up`; }
    return `${THINGS[b.k].n} · X take down`;
  };
  T.gone = u => {   // a building piece came down: what stood or hung on it falls to the ground (host)
    if (o.net.role === 'join') return;
    for (const b of T.list) if (b.s === u) send({ op: 'tset', u: b.u, y: +o.heightAt(b.x, b.z).toFixed(3), s: 0 });
  };

  // ---- the host decides; a joiner applies its own changes at once and asks the host
  function send(m) { if (o.net.role === 'join') { apply(m); o.net.rsend(m); } else if (apply(m) !== false && o.net.role === 'host') o.net.rsend(m); }
  function apply(m) {
    if (m.op === 'tput') {
      if (T.byU.has(m.u)) return false;
      const b = { u: m.u, k: m.k, x: m.x, y: m.y, z: m.z, r: m.r, s: m.s || 0, own: m.own, on: !!m.on, f: m.f || 0, l: m.l || 0 };
      T.list.push(b); T.byU.set(b.u, b); dress(b); T.dirty = true; return;
    }
    const b = T.byU.get(m.u); if (!b) return false;
    if (m.op === 'tset') {
      const moved = m.y != null && m.y !== b.y;
      for (const f of ['on', 'f', 'l', 'y', 's']) if (m[f] != null) b[f] = f === 'on' ? !!m[f] : m[f];
      if (moved) { undress(b); dress(b); } else if (m.l != null) cables();
      sound(b); for (const c of T.list) glow(c); T.dirty = true; return;
    }
    if (m.op === 'tdel') {
      undress(b); T.list.splice(T.list.indexOf(b), 1); T.byU.delete(b.u);
      for (const c of T.list) if (c.l === b.u) c.l = 0;   // its cables came away with it
      cables(); for (const c of T.list) glow(c); T.dirty = true;
    }
  }
  function sound(b) {   // a running generator's engine (heard by everyone, close to it)
    if (b.k !== 'gen') return; const want = runs(b) && b.mesh;
    if (want && !b.stop) b.stop = o.audio.engine({ x: b.x, y: b.y + .4, z: b.z }); else if (!want && b.stop) { b.stop(); b.stop = null; }
  }
  T.onNet = (m, from) => {
    if (!ok(m)) return;
    if (o.net.role === 'host') { if (m.op === 'tworld') return; if (apply(m) !== false) o.net.rsend(m, -1, from); }
    else if (m.op === 'tworld') load(m); else apply(m);
  };
  const num = v => typeof v === 'number' && Number.isFinite(v);
  function ok(m) {
    if (!m || typeof m.op !== 'string') return false;
    if (m.op === 'tput') return !!THINGS[m.k] && [m.x, m.y, m.z, m.r, m.u, m.own].every(num) && Math.abs(m.x) < 800 && Math.abs(m.z) < 800;
    if (m.op === 'tset') return num(m.u) && ['f', 'l', 'y', 's'].every(f => m[f] == null || num(m[f]));
    if (m.op === 'tdel') return num(m.u);
    if (m.op === 'tworld') return num(m.seed) && Array.isArray(m.list) && m.list.length < 2000;
    return false;
  }
  const pack = () => T.list.map(b => ({ u: b.u, k: b.k, x: b.x, y: b.y, z: b.z, r: b.r, s: b.s, own: b.own, on: b.on, f: +b.f.toFixed(3), l: b.l }));
  function load(w) {
    for (const b of [...T.list]) undress(b);
    T.list = []; T.byU.clear(); T.seed = w.seed;
    for (const m of w.list || []) if (ok({ op: 'tput', ...m })) apply({ op: 'tput', ...m });
    for (const b of T.list) sound(b); cables(); T.dirty = false;
  }
  T.start = seed => { let w = null; try { w = JSON.parse(localStorage.getItem(KEY)); } catch {} load(w?.seed === seed ? w : { seed, list: [] }); };
  T.snapshot = () => ({ op: 'tworld', seed: T.seed, list: pack() });
  T.save = () => { if (o.net.role !== 'join' && !o.surv.guest && T.dirty) { localStorage.setItem(KEY, JSON.stringify({ seed: T.seed, list: pack() })); T.dirty = false; } };
  addEventListener('pagehide', () => T.save());

  // ---- each frame: the ghost, the cable in hand; the host burns fuel and oil and tells the others now and then
  let saveT = 0, syncT = 0, emitT = 0;
  T.update = dt => {
    if (T.hold) { if (!o.surv.inv.includes(T.hold)) T.cancel(); else T.preview(BY_ITEM[T.hold.id], T.rot); }
    wireTick(dt);
    if ((lightT += dt) > .25) { lightT = 0; lights(); }
    if (o.net.role !== 'join') {
      const sync = (syncT += dt) > 30; if (sync) syncT = 0;
      const loud = (emitT += dt) > 2; if (loud) emitT = 0;
      for (const b of T.list) {
        if (b.k === 'gen' && runs(b)) {
          const w = tripped(b) ? 0 : loadOf(b); b.f = Math.max(0, b.f - (.45 + .85 * w / CAP) * dt / 3600); T.dirty = true;
          if (loud) o.emit('gen', b.x, b.y + .5, b.z);
          if (b.f <= 0) { send({ op: 'tset', u: b.u, on: false, f: 0 }); o.msg('A generator ran out of petrol'); } else if (sync) send({ op: 'tset', u: b.u, f: +b.f.toFixed(3) });
        } else if (b.k === 'lantern' && b.on && b.f > 0) {
          b.f = Math.max(0, b.f - dt / 3600); T.dirty = true;
          if (b.f <= 0) send({ op: 'tset', u: b.u, on: false, f: 0 }); else if (sync) send({ op: 'tset', u: b.u, f: +b.f.toFixed(3) });
        }
      }
    }
    if ((saveT += dt) > 10) { saveT = 0; T.save(); }
  };
  return T;
}
