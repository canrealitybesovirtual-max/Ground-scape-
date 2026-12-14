// The raid (BRIEF 5, step 7): one night of 30 minutes. Containers from the site plans, rolled from the raid
// seed (every client rolls the same contents; only what is taken or dropped travels, through the host).
// The player's gear grid with weight, keys, all extract types, death with a lootable body, the timer.
import * as THREE from 'three';
import { MAP } from './mapdata.js';
import { SITES } from './sites.js';
import { ITEMS, BOXES, rng, rollBox, place, itemKg, itemV, KIT } from './items.js';
import { psx } from './world.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const RAID_MIN = 30;
export const GRIDS = [{ g: 'rig', n: 'Chest rig', w: 4, h: 2 }, { g: 'pk', n: 'Pockets', w: 4, h: 1 }, { g: 'bp', n: 'Backpack', w: 5, h: 6 }];
const EX_R = 10, EX_T = 8, FLARE_OPEN = 120;   // extract zone radius (m), seconds to stand in it, minutes a flare keeps it open (s)
const BOX_SIZE = { crate: [.8, .6, .6], bag: [.7, .3, .35], cabinet: [.6, 1.4, .45], medbox: [.55, .7, .3], milbox: [1.1, .45, .55], safe: [.6, .7, .6], armory: [1.5, 1.6, .5], pile: [.5, .1, .5], body: [.5, .3, 1.75] };
// extract rules from their map type
const EXR = { 'always open': {}, 'flare inside': { flare: 1 }, 'flare': { flare: 1 }, 'flare into the sky': { flare: 1 }, 'co-op (2 players)': { coop: 1 },
  'paid boat, one group': { pay: 'roubles', boat: 1 }, 'power (yard generator)': { gen: 1 }, 'hidden (border note)': { need: 'note' } };
const KEYX = { 'Hilltop gate': 'keyGate', 'Bunker E hatch': 'keyBunkerE' };

// static containers from the site plans; greybox buildings are solid until step 9, so loot inside one waits by its door
function siteBoxes(floorY) {
  const out = [];
  for (const A of MAP.areas) {
    const S = SITES[A.id]; if (!S) continue;
    const blds = S.items.filter(it => it.t === 'b' && it.k !== 'under' && !it.glb);
    S.items.forEach((it, pi) => {
      if (it.t !== 'o' || !['loot', 'safe', 'key'].includes(it.k)) return;
      const n = it.n; let kind = 'crate', pool = null, key = null, fix = [];
      if (it.k === 'safe') kind = 'safe';
      else if (it.k === 'key') { kind = 'cabinet'; fix = [/generator/.test(n) ? 'keyGen' : 'keySafe']; }
      else if (/medical|pharmacy/.test(n)) kind = 'medbox';
      else if (/military|crate/.test(n)) { kind = A.id === 5 ? 'armory' : 'milbox'; if (A.id === 4) fix = ['flare']; }
      else if (/low-value|trailers|tents/.test(n)) kind = 'bag';
      else if (/cellar|good loot|shelter/.test(n)) pool = 'high';
      else if (/canteen|store|depot|stores/.test(n)) kind = 'cabinet';
      if (kind === 'armory') key = 'keyBunkerE';
      let x = A.x + it.x, z = A.z + it.z;
      for (const b of blds) {   // inside a solid grey block: move out of its door
        const c = Math.cos(b.r || 0), s = Math.sin(b.r || 0), dx = x - (A.x + b.x), dz = z - (A.z + b.z), u = dx * c + dz * s, v = -dx * s + dz * c;
        if (Math.abs(u) > b.w / 2 || Math.abs(v) > b.d / 2) continue;
        const d = (b.door || 'S')[0], nu = d === 'E' ? b.w / 2 + 1.2 : d === 'W' ? -b.w / 2 - 1.2 : u, nv = d === 'S' ? b.d / 2 + 1.2 : d === 'N' ? -b.d / 2 - 1.2 : v;
        x = A.x + b.x + nu * c - nv * s; z = A.z + b.z + nu * s + nv * c; break;
      }
      const ry = ((A.id * 31 + pi * 17) % 628) / 100;
      out.push({ kind, pool, key, fix, x, z, ry, name: n });
      if (kind === 'crate' || kind === 'cabinet' || kind === 'bag') out.push({ kind: 'bag', x: x + Math.cos(ry) * 2.2, z: z + Math.sin(ry) * 2.2, ry: ry + 1, fix: [], name: n });
    });
  }
  for (const b of out) b.y = floorY(b.x, b.z);
  return out;
}

export function makeRaid(o) {
  // o: { scene, camera, audio, body, W, net, P, heightAt, floorY, msg, emit, avatars, mySide(), onStart(side), onEnd(res) }
  const { scene, audio, net } = o;
  const R = { seed: 0, t0: 0, side: 'W', boxes: [], byId: new Map(), inv: [], state: 'off', uid: 1, ev: { gen: false, boat: false, flare: {} }, battery: 100, extracting: null, exT: 0, end: null };
  const statics = siteBoxes(o.floorY);
  // grey crates merged into one draw (the same every raid; step 9 replaces them with dressed models)
  const boxMat = psx(new THREE.MeshLambertMaterial({ color: 0x5c4a44 }));
  { const gs = []; for (const b of statics) { const [w, h, d] = BOX_SIZE[b.kind], g = new THREE.BoxGeometry(w, h, d); g.rotateY(b.ry); g.translate(b.x, b.y + h / 2, b.z); gs.push(g); }
    const m = new THREE.Mesh(mergeGeometries(gs), boxMat); scene.add(m); }
  const dynMat = psx(new THREE.MeshLambertMaterial({ color: 0x3a3436 }));
  // the flare: a fixed green light, always in the scene (no shader recompiles), plus its glowing star
  const flareLight = new THREE.PointLight(0x7dff8a, 0, 0, 2); scene.add(flareLight);
  const flareSpr = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xbfffc0, fog: false, blending: THREE.AdditiveBlending, depthWrite: false })); flareSpr.visible = false; scene.add(flareSpr);
  const flare = { t: 0, p: new THREE.Vector3(), v: new THREE.Vector3() };
  let genStop = null;

  // ---- the raid starts (host / solo picks the seed; joiners take the host's)
  R.newRaid = () => { const seed = (Math.random() * 2 ** 31) | 0; const msg = { op: 'raid', seed, t0: net.hostTime(), side: seed & 1 ? 'E' : 'W' }; apply(msg); if (net.role === 'host') net.rsend(msg); };
  function start(seed, t0, side) {
    for (const b of R.boxes) if (b.mesh) { scene.remove(b.mesh); b.mesh.geometry.dispose(); }
    R.seed = seed; R.t0 = t0; R.side = side; R.state = 'raid'; R.taken = []; R.dynamic = []; R.end = null; R.extracting = null; R.exT = 0; R.ev = { gen: false, boat: false, flare: {} }; R.battery = 100;
    genStop?.(); genStop = null;
    R.boxes = statics.map((s, i) => {
      const r = rng(seed ^ Math.imul(i + 1, 2654435761)), items = rollBox(s.kind, r, s.pool || undefined).concat(s.fix.map(id => ({ id })));
      const b = { c: i, kind: s.kind, x: s.x, y: s.y, z: s.z, key: s.key, items: items.map((it, j) => ({ ...it, u: i * 16 + j })), seen: 0 };
      layout(b); return b;
    });
    R.byId = new Map(R.boxes.map(b => [b.c, b]));
    R.inv = []; for (const it of KIT()) addItem({ ...it, u: nextU() });
    o.onStart(side);
  }
  const nextU = () => (net.slot + 1) * 1e6 + R.uid++;
  function layout(b) { const B = BOXES[b.kind]; for (const it of b.items) { it.x = it.y = null; } for (const it of b.items) if (!place(b.items, B.w, B.h, it)) it.x = it.y = 0; }

  // ---- own gear: rig, pockets, backpack
  function addItem(it) {
    for (const G of GRIDS) { const own = R.inv.filter(i => i.g === G.g); if (place(own, G.w, G.h, it)) { it.g = G.g; R.inv.push(it); return true; } }
    return false;
  }
  const removeItem = it => { const i = R.inv.indexOf(it); if (i >= 0) R.inv.splice(i, 1); };
  R.weight = () => R.inv.reduce((a, it) => a + itemKg(it), 0);
  R.has = id => R.inv.some(it => it.id === id);
  // the gun's view of the gear (src/weapons.js)
  R.gunInv = {
    bestMag: () => R.inv.reduce((m, it) => it.id === 'mag9' ? Math.max(m, it.n) : m, -1),
    takeMag: () => { let b = null; for (const it of R.inv) if (it.id === 'mag9' && (!b || it.n > b.n)) b = it; if (!b) return -1; removeItem(b); return b.n; },
    putMag: n => { if (!addItem({ id: 'mag9', n, u: nextU() })) drop([{ id: 'mag9', n, u: nextU() }]); },
    spareMags: () => R.inv.filter(it => it.id === 'mag9' && it.n > 0).length,
    rounds: () => R.inv.reduce((a, it) => a + (it.id === 'clip762' || it.id === 'ammo762' ? it.n : 0), 0),
    useRounds: k => {
      let got = 0;
      for (const id of ['clip762', 'ammo762']) for (const it of [...R.inv]) {
        if (it.id !== id || got >= k) continue; const t = Math.min(it.n, k - got); it.n -= t; got += t; if (!it.n) removeItem(it);   // empty clips are thrown away
      }
      return got;
    },
    addRounds: k => { const s = R.inv.find(it => it.id === 'ammo762' && it.n < ITEMS.ammo762.stack); if (s) s.n += k; else if (!addItem({ id: 'ammo762', n: k, u: nextU() })) drop([{ id: 'ammo762', n: k, u: nextU() }]); },
  };

  // ---- items into and out of containers (host decides; solo applies at once)
  // a joiner applies its own changes at once, except a take (the host may have given that item to someone else)
  function send(msg) {
    if (net.role === 'join') { if (msg.op !== 'take') apply(msg); net.rsend(msg); }
    else if (apply(msg) !== false && net.role === 'host') net.rsend(msg);
  }
  R.take = (b, it) => send({ op: 'take', c: b.c, u: it.u, by: net.slot });
  R.put = (b, it) => { removeItem(it); send({ op: 'put', c: b.c, it: pack(it), by: net.slot }); };
  function drop(items) {   // onto the ground at the feet: a pile everyone can see and loot
    const P = o.P; send({ op: 'box', c: nextU(), kind: 'pile', x: P.x - Math.sin(P.yaw) * .6, y: P.y, z: P.z - Math.cos(P.yaw) * .6, items: items.map(pack) });
  }
  R.dropItem = it => { removeItem(it); drop([it]); };
  const pack = it => ({ u: it.u, id: it.id, n: it.n });
  function apply(m) {
    if (m.op === 'raid') { start(m.seed, m.t0, m.side); return; }
    if (m.op === 'snap') { start(m.seed, m.t0, m.side); R.taken = [...m.taken]; for (const u of m.taken) for (const b of R.boxes) { const i = b.items.findIndex(it => it.u === u); if (i >= 0) b.items.splice(i, 1); }
      for (const d of m.dyn) apply(d); Object.assign(R.ev, m.ev); if (R.ev.gen) startGen(); return; }
    if (m.op === 'take') {
      const b = R.byId.get(m.c), i = b ? b.items.findIndex(it => it.u === m.u) : -1; if (i < 0) return false;
      const [it] = b.items.splice(i, 1); if (!b.dyn) R.taken.push(m.u);
      if (m.by === net.slot) { if (!addItem({ ...it })) { b.items.push(it); layout(b); o.msg('No room'); return false; } audio.mech('cloth'); }
      if (b.dyn && !b.items.length && b.kind === 'pile') removeBox(b);
      o.dirty(); return true;
    }
    if (m.op === 'put') { const b = R.byId.get(m.c); if (!b || m.by === net.slot && b.items.some(it => it.u === m.it.u)) return; b.items.push({ ...m.it }); layout(b); o.dirty(); return; }
    if (m.op === 'box') {
      if (R.byId.has(m.c)) return;
      const b = { c: m.c, kind: m.kind, x: m.x, y: m.y, z: m.z, items: m.items.map(it => ({ ...it })), seen: 0, dyn: true };
      const [w, h, d] = BOX_SIZE[m.kind]; b.mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), dynMat); b.mesh.position.set(m.x, m.y + h / 2, m.z); scene.add(b.mesh);
      layout(b); R.boxes.push(b); R.byId.set(b.c, b); R.dynamic.push(m); return;
    }
    if (m.op === 'ev') {
      if (m.k === 'gen' && !R.ev.gen) { R.ev.gen = true; startGen(); }
      if (m.k === 'boat') R.ev.boat = true;
      if (m.k === 'flare') { launchFlare(m); for (let i = 0; i < MAP.extracts.length; i++) { const e = MAP.extracts[i]; if (EXR[e.type]?.flare && Math.hypot(e.x - m.x, e.z - m.z) < 25) R.ev.flare[i] = m.h + FLARE_OPEN * 1000; } }
    }
  }
  function removeBox(b) { scene.remove(b.mesh); b.mesh.geometry.dispose(); R.boxes.splice(R.boxes.indexOf(b), 1); R.byId.delete(b.c); R.dynamic = R.dynamic.filter(d => d.c !== b.c); }
  R.taken = []; R.dynamic = [];
  // network: requests reach the host; the host applies and tells everyone (a take only if the item is still there)
  R.onNet = (m, from) => {
    if (!okMsg(m)) return;
    if (net.role === 'host') {
      if (m.op === 'take') { if (apply(m) !== false) net.rsend(m); return; }
      apply(m); net.rsend(m, -1, from);
    } else apply(m);
  };
  R.snapshot = () => ({ op: 'snap', seed: R.seed, t0: R.t0, side: R.side, taken: R.taken, dyn: R.dynamic, ev: R.ev });
  function okMsg(m) {
    const num = v => typeof v === 'number' && Number.isFinite(v);
    const okIt = it => it && ITEMS[it.id] && num(it.u) && (it.n === undefined || num(it.n));
    if (!m || typeof m.op !== 'string') return false;
    if (m.op === 'take') return num(m.c) && num(m.u) && num(m.by);
    if (m.op === 'put') return num(m.c) && okIt(m.it);
    if (m.op === 'box') return num(m.c) && BOXES[m.kind] && num(m.x) && num(m.y) && num(m.z) && Array.isArray(m.items) && m.items.length < 80 && m.items.every(okIt);
    if (m.op === 'ev') return ['gen', 'boat', 'flare'].includes(m.k) && num(m.x) && num(m.z);
    if (m.op === 'raid') return num(m.seed) && num(m.t0) && (m.side === 'W' || m.side === 'E');
    if (m.op === 'snap') return num(m.seed) && num(m.t0) && Array.isArray(m.taken) && Array.isArray(m.dyn) && m.dyn.length < 200;
    return false;
  }

  // ---- what the player can reach: the nearest container or generator in front, within arm's reach
  const _f = new THREE.Vector3();
  R.target = () => {
    if (R.state !== 'raid') return null; const P = o.P; o.camera.getWorldDirection(_f);
    let best = null, bd = 2.2;
    for (const b of R.boxes) { const dx = b.x - P.x, dz = b.z - P.z, d = Math.hypot(dx, dz); if (d > bd || Math.abs(b.y - P.y) > 1.6) continue; if (d > .8 && (dx * _f.x + dz * _f.z) / d < .45) continue; best = b; bd = d; }
    const gx = GEN.x - P.x, gz = GEN.z - P.z, gd = Math.hypot(gx, gz);
    if (gd < 2.4 && gd < bd && (gx * _f.x + gz * _f.z) / gd > .3) return { gen: true };
    return best;
  };
  const GEN = (() => { const A = MAP.areas.find(a => a.id === 1), g = SITES[1].items.find(it => it.k === 'gen'), shed = SITES[1].items.find(it => it.n === 'Generator shed');
    return { x: A.x + g.x - shed.w / 2 - 1.2, z: A.z + g.z, pos: { x: A.x + g.x, y: o.heightAt(A.x + g.x, A.z + g.z) + .8, z: A.z + g.z } }; })();
  let genHold = 0;
  R.useGen = (dt, holding) => {   // hold to start the yard generator (its shed needs the key)
    if (R.ev.gen) { if (holding && !genHold) o.msg('The generator is running'); genHold = holding ? 1 : 0; return; }
    if (!holding) { genHold = 0; return; }
    if (!R.has('keyGen')) { if (!genHold) o.msg('Shed locked (Key: yard generator shed)'); genHold = .001; return; }
    genHold += dt; o.msg(`Starting the generator… ${Math.min(100, Math.round(genHold / 4 * 100))}%`);
    if (genHold > 4) { genHold = 0; send({ op: 'ev', k: 'gen', x: GEN.x, z: GEN.z }); }
  };
  function startGen() { genStop?.(); genStop = audio.engine(GEN.pos); }

  // ---- using an item from the gear: medicine, batteries, a flare
  R.use = it => {
    const I = ITEMS[it.id];
    if (I.k === 'med' || I.k === 'food') { const r = o.body.treat(it.id); if (!r) { o.msg('Not needed now'); return; } removeItem(it); o.msg(r); audio.mech('cloth'); }
    else if (I.k === 'battery') { const old = R.battery; R.battery = it.n ?? 100; it.n = old; o.msg('Flashlight cells changed'); audio.mech('round'); if (it.n < 2) removeItem(it); }
    else if (I.k === 'flare') { removeItem(it); const P = o.P; o.camera.getWorldDirection(_f); send({ op: 'ev', k: 'flare', x: P.x, y: P.y + 1.8, z: P.z, vx: _f.x * 6, vz: _f.z * 6, h: net.hostTime() }); }
    else o.msg(I.k === 'key' ? 'Keys work by being carried' : 'Nothing to do with it here');
    o.dirty();
  };
  function launchFlare(m) {   // a hand-held rocket flare: climbs ~90 m, burns ~7 s, drifts with the wind
    flare.t = 9; flare.p.set(m.x, m.y ?? 0, m.z); flare.v.set(m.vx || 0, 42, m.vz || 0);
    const P = o.P, d = Math.hypot(m.x - P.x, m.z - P.z); audio.flare(d < 2 ? null : { x: m.x, y: m.y, z: m.z }, -d * .02, d / 343);
    o.emit('flare', m.x, m.y, m.z);
  }

  // ---- per frame: flare flight, battery, extraction, the night running out
  R.timeLeft = () => RAID_MIN * 60 - (net.hostTime() - R.t0) / 1000;
  R.update = (dt, flashOn) => {
    if (flare.t > 0) {
      flare.t -= dt; flare.v.y -= 9.81 * dt; flare.v.x += ((o.wind?.x || 0) - flare.v.x) * dt * .3; flare.v.z += ((o.wind?.z || 0) - flare.v.z) * dt * .3;
      if (flare.v.y < -4) flare.v.y = -4;   // a burning star sinks slowly
      flare.p.addScaledVector(flare.v, dt);
      const burn = flare.t < 7 && flare.t > 0 ? Math.min(1, (7 - flare.t) * 3, flare.t) : 0;
      flareLight.position.copy(flare.p); flareLight.intensity = 25000 * burn; flareSpr.visible = burn > 0; flareSpr.position.copy(flare.p); flareSpr.scale.setScalar(2.5 + Math.random());
    }
    if (R.state !== 'raid') return;
    if (flashOn) R.battery = Math.max(0, R.battery - dt * 100 / (40 * 60));   // cells last ~40 min on high
    if (R.timeLeft() <= 0 && !o.body.dead) { finish('mia'); return; }
    // extraction: stand in an open zone for EX_T seconds
    const P = o.P; let zone = null, why = '';
    MAP.extracts.forEach((e, i) => {
      if (Math.hypot(e.x - P.x, e.z - P.z) > EX_R) return;
      if (e.side !== 'both' && e.side !== R.side) { why = 'This extract is for the other spawn side'; return; }
      const r = EXR[e.type] || {}, need = r.need || KEYX[e.name];
      if (need && !R.has(need)) { why = `Needs ${ITEMS[need].n}`; return; }
      if (r.flare && !(R.ev.flare[i] > net.hostTime())) { why = 'Fire a green flare here to call for pickup'; return; }
      if (r.gen && !R.ev.gen) { why = 'No power: the yard generator is off'; return; }
      if (r.boat && R.ev.boat) { why = 'The boat has gone'; return; }
      if (r.pay && !R.has(r.pay)) { why = `The boatman wants ${ITEMS[r.pay].n}`; return; }
      if (r.coop && ![...o.avatars.list.values()].some(a => !a.dead && Math.hypot(a.pos.x - e.x, a.pos.z - e.z) < EX_R)) { why = 'Needs two players in the zone'; return; }
      zone = { e, i, r };
    });
    if (zone) { if (R.extracting !== zone.i) { R.extracting = zone.i; R.exT = 0; } R.exT += dt; o.msg(`Extracting · ${zone.e.name} · ${Math.ceil(EX_T - R.exT)} s`);
      if (R.exT >= EX_T) { if (zone.r.pay) { const m = R.inv.find(it => it.id === zone.r.pay); removeItem(m); } if (zone.r.boat) send({ op: 'ev', k: 'boat', x: P.x, z: P.z }); finish('extracted', zone.e.name); } }
    else { if (R.extracting !== null) o.msg('Extraction cancelled'); R.extracting = null; if (why && Math.random() < dt) o.msg(why); }
  };
  R.died = () => {   // the body stays: everything carried lies with it for the team
    if (R.state !== 'raid') return;
    const P = o.P, items = R.inv.map(pack); R.inv = []; send({ op: 'box', c: nextU(), kind: 'body', x: P.x, y: P.y, z: P.z, items });
    finish('killed');
  };
  function finish(res, via) {
    R.state = 'ended';
    const value = R.inv.reduce((a, it) => a + itemV(it), 0);
    if (res === 'extracted') { const st = JSON.parse(localStorage.getItem('gs.stash') || '[]'); st.push(...R.inv.map(pack)); localStorage.setItem('gs.stash', JSON.stringify(st)); }   // the stash (step 8)
    R.end = { res, via, value, items: res === 'extracted' ? R.inv.length : 0, time: RAID_MIN * 60 - R.timeLeft() };
    o.onEnd(R.end);
  }
  R.extractList = () => MAP.extracts.map((e, i) => (e.side === 'both' || e.side === R.side) && `${e.name} (${e.type}${R.ev.flare[i] > net.hostTime() ? ', flare seen' : ''}${e.type.startsWith('power') && R.ev.gen ? ', powered' : ''}${e.type.startsWith('paid') && R.ev.boat ? ', gone' : ''})`).filter(Boolean);
  return R;
}

