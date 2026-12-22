// The persistent world (BRIEF 5): one shared map that keeps going. No timer, no extraction: you live in it with
// friends, loot, fight, die, respawn and (later) build. Containers come from the site plans, rolled from the world
// seed; looted ones refill after a while when nobody is near. The host owns the world, saves it on its device
// and sends it to whoever joins; only what is taken, dropped or refilled travels.
import * as THREE from 'three';
import { MAP } from './mapdata.js';
import { SITES } from './sites.js';
import { ITEMS, BOXES, rng, rollBox, place, itemKg, KIT } from './items.js';
import { gltfMat } from './world.js';
import { CRATES } from './crates.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const GRIDS = [{ g: 'rig', n: 'Chest rig', w: 4, h: 2 }, { g: 'pk', n: 'Pockets', w: 4, h: 1 }, { g: 'bp', n: 'Backpack', w: 5, h: 6 },
  { g: 'hand', n: 'In both hands', w: 3, h: 4, carry: true, x: 360, y: 96 }];   // one bulky thing, carried (no gun meanwhile)
const takes = (G, inv, it) => !!ITEMS[it.id].carry === !!G.carry && (!G.carry || !inv.some(i => i.g === G.g));
// container models (assets/models, restyled CC0 scans; ASSETS.md) at real size, scale where the scan is off
const BOX_GLB = { crate: 1, bag: 1, cabinet: .75, medbox: 1, milbox: 1, safe: 1, armory: 1, generator: 1 };
const REFILL_MIN = 20, NEAR_M = 60, PILE_MIN = 30, BODY_MIN = 20, SAVE_S = 15;   // loot respawn, nobody within, despawn times
const WORLD_KEY = 'gs.world.v1', ME_KEY = 'gs.me.v1', GEN_TANK = 60, GEN_BURN = 1.8;

// static containers, placed by hand in crates.js
function siteBoxes(floorY) {
  // k names a crate by kind and place, h is its number: lines added or moved in crates.js leave the other crates' saved loot alone
  const key = c => [c.kind, (+c.x).toFixed(1), (+c.z).toFixed(1), c.y == null ? '' : (+c.y).toFixed(1)].join('|');
  const hash = k => { let h = 0; for (const ch of k) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0; return h % 1e6; };
  return CRATES.filter(c => BOXES[c.kind]).map(c => ({ k: key(c), h: hash(key(c)), kind: c.kind, pool: c.pool || null, key: BOXES[c.kind].key || null, fix: c.items || [],
    x: c.x, z: c.z, ry: c.ry || 0, y: c.y ?? floorY(c.x, c.z) }));   // y given = below the forest floor (bunkers)
}

// one InstancedMesh per model part and kind: every crate of a kind in one draw
function dressBoxes(scene, statics, floorY) {
  statics = statics.concat(MAP.areas.flatMap(A => (SITES[A.id]?.items || []).filter(it => it.k === 'gen')
    .map(it => ({ kind: 'generator', x: A.x + it.x, z: A.z + it.z, ry: 0, y: floorY(A.x + it.x, A.z + it.z) }))));   // portable generators (drawn only)
  const loader = new GLTFLoader(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sc = new THREE.Vector3();
  for (const kind in BOX_GLB) {
    const list = statics.filter(b => b.kind === kind); if (!list.length) continue;
    loader.loadAsync(`assets/models/${kind}.glb`).then(g => {
      g.scene.updateMatrixWorld(true);
      g.scene.traverse(o => {
        if (!o.isMesh) return;
        const geo = o.geometry.clone().applyMatrix4(o.matrixWorld), im = new THREE.InstancedMesh(geo, gltfMat(o.material), list.length);
        list.forEach((b, i) => im.setMatrixAt(i, m4.compose(v.set(b.x, b.y, b.z), q.setFromAxisAngle(up, b.ry), sc.setScalar(BOX_GLB[kind]))));
        im.computeBoundingSphere(); scene.add(im);
      });
    });
  }
}

export function makeSurvival(o) {
  // o: { scene, camera, audio, body, W, net, P, heightAt, floorY, msg, emit, avatars, wind, dirty(), onSpawn(), onDeath() }
  const { scene, audio, net } = o;
  const S = { seed: 0, boxes: [], byId: new Map(), inv: [], on: false, alive: true, uid: 1, gen: false, battery: 100, dyn: [] };
  const statics = siteBoxes(o.floorY);
  dressBoxes(scene, statics, o.floorY);
  // dropped piles are the scanned backpack, bodies the scanned person who died (avatars.js); filled in when the model has loaded
  let bagGlb = null;
  const bagLoaded = new GLTFLoader().loadAsync('assets/models/bag.glb').then(g => { g.scene.traverse(n => { if (n.isMesh) n.material = gltfMat(n.material); }); bagGlb = g.scene; });
  const undress = b => { scene.remove(b.mesh); b.mesh.traverse(n => n.skeleton?.dispose()); };   // geometry and materials are shared
  function dynMesh(b, ry) {
    b.mesh = new THREE.Group(); b.mesh.position.set(b.x, b.y, b.z); b.mesh.rotation.set(0, ry, 0, 'YXZ'); scene.add(b.mesh);
    if (b.kind === 'body' && Math.abs(b.y - o.heightAt(b.x, b.z)) < .2) { const c = .8 * Math.cos(ry), s = .8 * Math.sin(ry); b.mesh.rotation.x = Math.atan2(o.heightAt(b.x - s, b.z - c) - o.heightAt(b.x + s, b.z + c), 1.6); }   // lies along the slope
    const fill = () => { const m = b.kind === 'body' ? o.avatars.corpse() : bagGlb?.clone(); if (m) b.mesh.add(m); return !!m; };
    if (!fill()) (b.kind === 'body' ? o.avatars.loaded : bagLoaded).then(fill);
  }
  // the flare: a fixed green light, always in the scene (no shader recompiles), plus its glowing star
  const flareLight = new THREE.PointLight(0x7dff8a, 0, 0, 2); scene.add(flareLight);
  const flareSpr = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xbfffc0, fog: false, blending: THREE.AdditiveBlending, depthWrite: false })); flareSpr.visible = false; scene.add(flareSpr);
  const flare = { t: 0, p: new THREE.Vector3(), v: new THREE.Vector3() };
  let genStop = null;
  const nextU = () => (Date.now() % 1e9) * 1e3 + (S.uid++ % 250) * 4 + net.slot;   // unique across players and sessions
  const roll = (c, gen) => { const s = statics[c], r = rng(S.seed ^ Math.imul(s.h + 1, 2654435761) ^ Math.imul(gen, 40503));
    return rollBox(s.kind, r, s.pool || undefined).concat(gen ? [] : s.fix.map(id => ({ id }))).map((it, j) => ({ ...it, u: ((gen * 1e6 + s.h) * 16 + j) })); };   // keys only in the first fill
  function layout(b) { const B = BOXES[b.kind]; for (const it of b.items) it.x = it.y = null; for (const it of b.items) if (!place(b.items, B.w, B.h, it)) it.x = it.y = 0; }

  // ---- the world: the host loads its save (or makes a new one) and sends it to everyone who joins
  function load(w) {
    for (const b of S.boxes) if (b.mesh) undress(b);
    const byK = new Map((w.boxes || []).filter(b => b.k).map(b => [b.k, b]));   // an old save has no names: by line number
    S.seed = w.seed; S.gen = !!w.gen; S.dyn = []; S.on = true;
    S.genF = Number.isFinite(w.genF) ? w.genF : 4 + rng(w.seed ^ 0x9e37)() * 8;   // diesel left in the yard set's tank when it was abandoned: 4-12 l
    S.boxes = statics.map((s, c) => { const k = byK.size ? byK.get(s.k) : w.boxes?.[c]; const b = { c, kind: s.kind, x: s.x, y: s.y, z: s.z, key: s.key, gen: k?.gen || 0, looted: k?.looted || 0, items: k ? k.items.map(it => ({ ...it })) : roll(c, 0), seen: 0 }; layout(b); return b; });
    S.byId = new Map(S.boxes.map(b => [b.c, b]));
    for (const d of w.dyn || []) apply(d);
    genStop?.(); genStop = null; if (S.gen) startGen();
  }
  const worldState = () => ({ seed: S.seed, gen: S.gen, genF: +S.genF.toFixed(3), boxes: S.boxes.filter(b => !b.dyn).map(b => ({ k: statics[b.c].k, gen: b.gen, looted: b.looted, items: b.items.map(pack) })),
    dyn: S.dyn.map(d => ({ ...d, items: S.byId.get(d.c)?.items.map(pack) ?? d.items })) });   // bodies and piles with what is in them now, not what they fell with
  S.startHost = () => {   // solo or hosting: this device owns the world
    S.guest = false;
    let w = null; try { w = JSON.parse(localStorage.getItem(WORLD_KEY)); } catch {}
    load(w?.seed ? w : { seed: (Math.random() * 2 ** 31) | 0 });
    enterWorld();
  };
  S.snapshot = () => ({ op: 'world', ...worldState(), near: [o.P.x, o.P.z] });   // a newcomer wakes near the host
  function saveWorld() { if (net.role !== 'join' && !S.guest && S.on) localStorage.setItem(WORLD_KEY, JSON.stringify(worldState())); }

  // ---- you in the world: your gear, place and wounds are kept on your device (per world)
  const meKey = () => ME_KEY + '.' + S.seed;
  function enterWorld() {
    let me = null; try { me = JSON.parse(localStorage.getItem(meKey()) ?? localStorage.getItem(ME_KEY)); } catch {}   // ME_KEY alone: the one record of older versions
    if (me && me.seed === S.seed && me.alive) {
      S.inv = me.inv.filter(it => ITEMS[it.id]); S.battery = me.battery; S.alive = true;
      o.body.load(me.body); o.W.load(me.guns);
      Object.assign(o.P, { x: me.x, y: me.y, z: me.z, yaw: me.yaw, vy: 0 }); o.onSpawn(false);
      o.msg('You wake where you were.', 4);
    } else S.respawn(net.role === 'join' ? 'friend' : 'random');
  }
  S.saveMe = () => {
    if (!S.on) return; const P = o.P;
    localStorage.setItem(meKey(), JSON.stringify({ seed: S.seed, alive: S.alive, x: P.x, y: P.y, z: P.z, yaw: P.yaw, inv: S.inv.map(it => ({ ...pack(it), g: it.g, x: it.x, y: it.y })), battery: S.battery, body: o.body.save(), guns: o.W.save() }));
  };
  // respawn with the clothes on your back: a flashlight on half-used cells, one magazine, one dressing
  S.respawn = where => {
    const P = o.P, friends = [...o.avatars.list.values()].filter(a => !a.dead && a.buf.length);
    let x, z, yaw;
    if (where === 'friend' && friends.length) { const a = friends[Math.floor(Math.random() * friends.length)], ang = Math.random() * 6.28; x = a.pos.x + Math.cos(ang) * 4; z = a.pos.z + Math.sin(ang) * 4; yaw = a.root.rotation.y - Math.PI; }
    else if (where === 'friend' && S.near) { const ang = Math.random() * 6.28; x = S.near[0] + Math.cos(ang) * 4; z = S.near[1] + Math.sin(ang) * 4; yaw = 0; }
    else { const s = MAP.spawns[Math.floor(Math.random() * MAP.spawns.length)]; x = s.x; z = s.z + (Math.random() - .5) * 30; yaw = s.side === 'W' ? -Math.PI / 2 : Math.PI / 2; }
    S.inv = []; for (const it of KIT()) addItem({ ...it, u: nextU() }); S.battery = 60; S.alive = true;
    o.body.reset(); o.W.reset(); Object.assign(o.W.guns.rifle, { mag: 0, chamber: null });   // the pistol is loaded, the rifle empty
    Object.assign(o.P, { x, z, y: o.heightAt(x, z), yaw, pitch: 0, vy: 0 }); o.onSpawn(true);
    S.saveMe();
  };

  // ---- own gear: rig, pockets, backpack
  function addItem(it) {
    for (const G of GRIDS) { if (!takes(G, S.inv, it)) continue; const own = S.inv.filter(i => i.g === G.g); if (place(own, G.w, G.h, it)) { it.g = G.g; S.inv.push(it); return true; } }
    return false;
  }
  const fits = it => GRIDS.some(G => takes(G, S.inv, it) && place(S.inv.filter(i => i.g === G.g), G.w, G.h, { ...it }));
  S.carrying = () => S.inv.find(i => i.g === 'hand') || null;
  const removeItem = it => { const i = S.inv.indexOf(it); if (i >= 0) S.inv.splice(i, 1); };
  S.weight = () => S.inv.reduce((a, it) => a + itemKg(it), 0);
  S.has = id => S.inv.some(it => it.id === id);
  // bulky things (boards, iron sheets) are carried one at a time: what lies dropped within 4 m counts and is used too
  const nearPiles = id => ITEMS[id].carry ? S.boxes.filter(b => b.kind === 'pile' && Math.hypot(b.x - o.P.x, b.z - o.P.z) < 4 && Math.abs(b.y - o.P.y) < 2).flatMap(b => b.items.filter(it => it.id === id).map(it => ({ b, it }))) : [];
  S.count = id => S.inv.filter(it => it.id === id).length + nearPiles(id).length;
  S.consume = cost => {   // building: take the materials from the gear and the piles beside you, all or nothing
    for (const id in cost) if (S.count(id) < cost[id]) return false;
    for (const id in cost) for (let k = 0; k < cost[id]; k++) {
      const own = S.inv.find(it => it.id === id); if (own) { removeItem(own); continue; }
      const { b, it } = nearPiles(id)[0], m = { op: 'take', c: b.c, u: it.u, by: -1 };   // by nobody: used up
      if (net.role === 'join') { apply(m); net.rsend(m); } else send(m);   // a joiner takes it at once, so the next one found is another
    }
    o.dirty(); return true;
  };
  S.remove = it => { removeItem(it); o.dirty(); };   // placed in the world (things.js)
  S.giveItem = it => { if (!addItem(it)) drop([it]); o.dirty(); };
  S.touch = () => o.dirty();
  S.give = ids => { for (const id of ids) { const it = { id, u: nextU() }; if (!addItem(it)) drop([it]); } o.dirty(); };
  // the gun's view of the gear (src/weapons.js)
  S.gunInv = {
    bestMag: () => S.inv.reduce((m, it) => it.id === 'mag9' ? Math.max(m, it.n) : m, -1),
    takeMag: () => { let b = null; for (const it of S.inv) if (it.id === 'mag9' && (!b || it.n > b.n)) b = it; if (!b) return -1; removeItem(b); return b.n; },
    putMag: n => { const it = { id: 'mag9', n, u: nextU() }; if (!addItem(it)) drop([it]); },
    spareMags: () => S.inv.filter(it => it.id === 'mag9' && it.n > 0).length,
    rounds: () => S.inv.reduce((a, it) => a + (it.id === 'clip762' || it.id === 'ammo762' ? it.n : 0), 0),
    useRounds: k => {
      let got = 0;
      for (const id of ['clip762', 'ammo762']) for (const it of [...S.inv]) {
        if (it.id !== id || got >= k) continue; const t = Math.min(it.n, k - got); it.n -= t; got += t; if (!it.n) removeItem(it);   // empty clips are thrown away
      }
      return got;
    },
    addRounds: k => { const s = S.inv.find(it => it.id === 'ammo762' && it.n < ITEMS.ammo762.stack); if (s) s.n += k; else { const it = { id: 'ammo762', n: k, u: nextU() }; if (!addItem(it)) drop([it]); } },
  };

  // ---- items into and out of containers: the host decides; a joiner applies its own changes at once,
  // except a take (the host may have given that item to someone else)
  function send(msg) {
    if (net.role === 'join') { if (msg.op !== 'take') apply(msg); net.rsend(msg); }
    else if (apply(msg) !== false && net.role === 'host') net.rsend(msg);
  }
  S.take = (b, it) => { if (!fits(it)) { const c = S.carrying(); o.msg(ITEMS[it.id].carry && c ? `Your hands are full (${ITEMS[c.id].s || ITEMS[c.id].n}): drop it first` : 'No room'); return; } send({ op: 'take', c: b.c, u: it.u, by: net.slot }); };
  S.put = (b, it) => { removeItem(it); send({ op: 'put', c: b.c, it: pack(it), by: net.slot }); };
  function drop(items, kind = 'pile') {   // a pile (or your body) on the ground that everyone can see and loot
    const P = o.P, f = kind === 'pile' ? .6 : 0;
    send({ op: 'box', c: nextU(), kind, x: P.x - Math.sin(P.yaw) * f, y: P.y, z: P.z - Math.cos(P.yaw) * f, ry: +(kind === 'body' ? P.yaw + Math.PI : P.yaw).toFixed(2), items: items.map(pack), exp: Date.now() + (kind === 'body' ? BODY_MIN : PILE_MIN) * 6e4 });
  }
  S.dropItem = it => { removeItem(it); drop([it]); };
  const pack = it => ({ u: it.u, id: it.id, n: it.n });
  function apply(m) {
    if (m.op === 'world') { S.guest = true; load(m);   // a friend's world: never saved over your own, also after the host has left
      S.near = Array.isArray(m.near) && m.near.every(Number.isFinite) ? m.near : null; enterWorld(); return; }   // sent once per join: always the character of this world
    if (m.op === 'take') {
      const b = S.byId.get(m.c), i = b ? b.items.findIndex(it => it.u === m.u) : -1; if (i < 0) return false;
      const [it] = b.items.splice(i, 1); if (!b.dyn && !b.looted) b.looted = Date.now();
      if (m.by === net.slot) { if (!addItem({ ...it })) drop([it]); audio.mech('cloth'); }
      if (b.dyn && !b.items.length) removeBox(b);
      o.dirty(); return true;
    }
    if (m.op === 'put') { const b = S.byId.get(m.c); if (!b || b.items.some(it => it.u === m.it.u)) return; b.items.push({ ...m.it }); layout(b); o.dirty(); return; }
    if (m.op === 'box') {
      if (S.byId.has(m.c)) return;
      const b = { c: m.c, kind: m.kind, x: m.x, y: m.y, z: m.z, items: m.items.map(it => ({ ...it })), seen: 0, dyn: true, exp: m.exp };
      dynMesh(b, m.ry || 0);
      layout(b); S.boxes.push(b); S.byId.set(b.c, b); S.dyn.push(m); return;
    }
    if (m.op === 'del') { const b = S.byId.get(m.c); if (b?.dyn) removeBox(b); return; }
    if (m.op === 'genf') { S.genF = Math.min(GEN_TANK, Math.max(0, m.f)); if (!m.on && S.gen) { S.gen = false; genStop?.(); genStop = null; if (Math.hypot(GEN.x - o.P.x, GEN.z - o.P.z) < 80) o.msg('The yard generator coughs and stops: out of diesel'); } o.dirty(); return; }
    if (m.op === 'refill') { const b = S.byId.get(m.c); if (!b || b.dyn) return; b.gen = m.gen; b.looted = 0; b.items = roll(b.c, m.gen); b.seen = 0; layout(b); o.dirty(); return; }
    if (m.op === 'ev') {
      if (m.k === 'gen' && !S.gen && S.genF > .05) { S.gen = true; startGen(); }
      if (m.k === 'flare') launchFlare(m);
    }
  }
  function removeBox(b) { undress(b); S.boxes.splice(S.boxes.indexOf(b), 1); S.byId.delete(b.c); S.dyn = S.dyn.filter(d => d.c !== b.c); }
  // network: requests reach the host; the host applies and tells everyone (a take only if the item is still there)
  S.onNet = (m, from) => {
    if (!okMsg(m)) return;
    if (net.role === 'host') {
      if (m.op === 'take') { if (apply(m) !== false) net.rsend(m); return; }
      if (m.op === 'world' || m.op === 'refill' || m.op === 'del') return;   // only the host changes the world itself
      apply(m); net.rsend(m, -1, from);
    } else apply(m);
  };
  function okMsg(m) {
    const num = v => typeof v === 'number' && Number.isFinite(v);
    const okIt = it => it && ITEMS[it.id] && num(it.u) && (it.n == null || num(it.n));   // a missing count arrives as null
    if (!m || typeof m.op !== 'string') return false;
    if (m.op === 'take') return num(m.c) && num(m.u) && num(m.by);
    if (m.op === 'put') return num(m.c) && okIt(m.it);
    if (m.op === 'box') return num(m.c) && BOXES[m.kind] && num(m.x) && num(m.y) && num(m.z) && (m.ry == null || num(m.ry)) && Array.isArray(m.items) && m.items.length < 80 && m.items.every(okIt);
    if (m.op === 'del') return num(m.c);
    if (m.op === 'refill') return num(m.c) && num(m.gen);
    if (m.op === 'genf') return num(m.f);
    if (m.op === 'ev') return ['gen', 'flare'].includes(m.k) && num(m.x) && num(m.z);
    if (m.op === 'world') return num(m.seed) && Array.isArray(m.boxes) && m.boxes.length === statics.length && m.boxes.every(b => Array.isArray(b?.items) && b.items.every(okIt)) && Array.isArray(m.dyn) && m.dyn.length < 400;
    return false;
  }
  // the host keeps the world turning: looted containers refill when nobody is near, piles and bodies rot away
  let hostT = 0;
  function hostTick(dt) {
    if ((hostT += dt) < 5) return; hostT = 0;
    const now = Date.now(), players = [o.P, ...[...o.avatars.list.values()].map(a => a.pos)];
    for (const b of [...S.boxes]) {
      if (b.dyn) { if (b.exp && now > b.exp) send({ op: 'del', c: b.c }); continue; }
      if (!b.looted || now - b.looted < REFILL_MIN * 6e4) continue;
      if (players.some(p => Math.hypot(p.x - b.x, p.z - b.z) < NEAR_M)) continue;
      send({ op: 'refill', c: b.c, gen: b.gen + 1 });
    }
  }

  // ---- what the player can reach: the nearest container or the generator in front, within arm's reach
  const _f = new THREE.Vector3();
  S.target = () => {
    if (!S.on || !S.alive) return null; const P = o.P; o.camera.getWorldDirection(_f);
    let best = null, bd = 2.2;
    for (const b of S.boxes) { const dx = b.x - P.x, dz = b.z - P.z, d = Math.hypot(dx, dz); if (d > bd || Math.abs(b.y - P.y) > 1.6) continue; if (d > .8 && (dx * _f.x + dz * _f.z) / d < .45) continue; best = b; bd = d; }
    const gx = GEN.x - P.x, gz = GEN.z - P.z, gd = Math.hypot(gx, gz);
    if (gd < 2.4 && gd < bd && (gx * _f.x + gz * _f.z) / gd > .3) return { gen: true };
    return best;
  };
  const GEN = (() => { const A = MAP.areas.find(a => a.id === 1), g = SITES[1].items.find(it => it.k === 'gen'), shed = SITES[1].items.find(it => it.n === 'Generator shed');
    return { x: A.x + g.x - shed.w / 2 - 1.2, z: A.z + g.z, pos: { x: A.x + g.x, y: o.heightAt(A.x + g.x, A.z + g.z) + .8, z: A.z + g.z } }; })();
  let genHold = 0;
  S.useGen = (dt, holding) => {   // hold to start the yard generator (its shed needs the key); it runs from then on, loud
    if (S.gen) { if (holding && !genHold) o.msg(`The generator is running · ${S.genF.toFixed(1)} of ${GEN_TANK} l of diesel`); genHold = holding ? 1 : 0; return; }
    if (holding && S.genF <= .05 && S.has('keyGen')) { if (!genHold) o.msg('The tank is dry: it runs on diesel'); genHold = .001; return; }
    if (!holding) { genHold = 0; return; }
    if (!S.has('keyGen')) { if (!genHold) o.msg('Shed locked (Key: yard generator shed)'); genHold = .001; return; }
    genHold += dt; o.msg(`Starting the generator… ${Math.min(100, Math.round(genHold / 4 * 100))}%`);
    if (genHold > 4) { genHold = 0; send({ op: 'ev', k: 'gen', x: GEN.x, z: GEN.z }); }
  };
  function startGen() { genStop?.(); genStop = audio.engine(GEN.pos); }
  // the yard set is a 20 kVA diesel: 60 l tank, ~1.8 l/h at the light load of the yard (a quarter of its rating)
  function pourGen(can) {
    if (!S.has('keyGen')) { o.msg('Shed locked (Key: yard generator shed)'); return; }
    const have = can.n ?? ITEMS.diesel.full, room = GEN_TANK - S.genF; if (room < .2) { o.msg('The tank is full'); return; }
    const l = Math.min(room, have); can.n = +(have - l).toFixed(2);
    send({ op: 'genf', f: +(S.genF + l).toFixed(2), on: S.gen }); o.msg(`Poured ${l.toFixed(1)} l of diesel · tank ${S.genF.toFixed(1)} of ${GEN_TANK} l`); audio.mech('cloth', GEN.pos); S.touch?.();
  }
  let genSync = 0;
  function genTick(dt) {   // the host burns the diesel and tells the others now and then
    if (!S.gen) return;
    S.genF = Math.max(0, S.genF - GEN_BURN * dt / 3600);
    if (S.genF <= 0) { send({ op: 'genf', f: 0, on: false }); return; }
    if ((genSync += dt) > 30) { genSync = 0; send({ op: 'genf', f: +S.genF.toFixed(3), on: true }); }
  }

  // ---- using an item from the gear: medicine, batteries, a flare
  S.use = it => {
    const I = ITEMS[it.id];
    if (I.k === 'med' || I.k === 'food') { const r = o.body.treat(it.id); if (!r) { o.msg('Not needed now'); return; } removeItem(it); o.msg(r); audio.mech('cloth'); }
    else if (I.k === 'battery') { const old = S.battery; S.battery = it.n ?? 100; it.n = old; o.msg('Flashlight cells changed'); audio.mech('round'); if (it.n < 2) removeItem(it); }
    else if (I.k === 'flare') { removeItem(it); const P = o.P; o.camera.getWorldDirection(_f); send({ op: 'ev', k: 'flare', x: P.x, y: P.y + 1.8, z: P.z, vx: _f.x * 6, vz: _f.z * 6 }); }
    else if (it.id === 'diesel' && Math.hypot(GEN.x - o.P.x, GEN.z - o.P.z) < 2.6) pourGen(it);
    else if (I.k === 'tool' || I.k === 'place' || it.id === 'padlock' || it.id === 'fuel' || it.id === 'kerosene' || it.id === 'diesel') o.onUse?.(it);   // the hammer and padlock work on the buildings (build.js); lamps, the generator, cables and fuel on things (things.js)
    else o.msg(I.k === 'key' ? 'Keys work by being carried' : 'Nothing to do with it here');
    o.dirty();
  };
  function launchFlare(m) {   // a hand-held rocket flare: climbs ~90 m, burns ~7 s, drifts with the wind; seen across the map
    flare.t = 9; flare.p.set(m.x, m.y ?? 0, m.z); flare.v.set(m.vx || 0, 42, m.vz || 0);
    const P = o.P, d = Math.hypot(m.x - P.x, m.z - P.z); audio.flare(d < 2 ? null : { x: m.x, y: m.y, z: m.z }, -d * .02, d / 343);
    o.emit('flare', m.x, m.y, m.z);
  }

  // ---- per frame: flare flight, the flashlight cells, the host's world upkeep, saving
  let saveT = 0;
  S.update = (dt, flashOn) => {
    if (flare.t > 0) {
      flare.t -= dt; flare.v.y -= 9.81 * dt; flare.v.x += ((o.wind?.x || 0) - flare.v.x) * dt * .3; flare.v.z += ((o.wind?.z || 0) - flare.v.z) * dt * .3;
      if (flare.v.y < -4) flare.v.y = -4;   // a burning star sinks slowly
      flare.p.addScaledVector(flare.v, dt);
      const burn = flare.t < 7 && flare.t > 0 ? Math.min(1, (7 - flare.t) * 3, flare.t) : 0;
      flareLight.position.copy(flare.p); flareLight.intensity = 25000 * burn; flareSpr.visible = burn > 0; flareSpr.position.copy(flare.p); flareSpr.scale.setScalar(2.5 + Math.random());
    }
    if (!S.on) return;
    if (flashOn) S.battery = Math.max(0, S.battery - dt * flashOn * 100 / (40 * 60));   // flashOn: the LED setting's drain (1 = 40 min; HIGH ~18 min, LOW ~2.7 h)
    if (net.role !== 'join') { hostTick(dt); genTick(dt); }
    if ((saveT += dt) > SAVE_S) { saveT = 0; saveWorld(); if (S.alive) S.saveMe(); }
  };
  addEventListener('pagehide', () => { saveWorld(); if (S.alive) S.saveMe(); });
  S.died = () => {   // the body stays where you fell with everything you carried, for anyone to loot
    if (!S.alive) return;
    S.alive = false; const items = S.inv.splice(0); drop(items, 'body'); S.saveMe();
  };
  return S;
}
