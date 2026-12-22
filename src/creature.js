// The creature (BRIEF 4, owner's pick Dec 15): a dead tree that runs. ~5.5 m tall, gaunt, near black, two red
// eyes (rigged, animated, artist-made: ASSETS.md). One in the world, owned by the host; joiners only draw
// what it sends. Extremely agile: it sprints across the map, stops dead, screams, turns somewhere else and
// sprints on; where the trees stand dense it leaps from trunk to trunk, clinging high up for a moment.
// When it notices a player it hunts like a real stalking predator, exaggerated in size and speed:
//  roam / track  the sprint - stop - scream - turn loop; track runs toward what it heard or smelled
//  stalk     holds 40-110 m off behind its target and circles; while looked at it stands dead still,
//            just another dead tree in the fog
//  approach  closes in on a vulnerable target (alone, crouched or still, hurt); seen coming: backs off
//  rush      a full sprint from within 30 m while unseen, or when the target runs; given up after ~250 m
//  flee      after a blow, a flare or sustained fire: ~1 km away, then rests and comes back
// Guns cannot kill it: a hit staggers it, three hits within 10 s drive it off.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EVENTS, WEATHER, hearMargin, seenRange, smell, S as SCENT } from './perception.js';
import { psx } from './world.js';
import { PARTS } from './body.js';
import { LOOK } from './look.js';

const HEIGHT = 5.5, LIM = 470, SEND_HZ = 12, REACH = 4.4, RADIUS = 1.1, SPRINT = 7.8, LEAP_V = 13;
const MODE = ['roam', 'track', 'stalk', 'approach', 'rush', 'flee', 'rest'];
const POSE = { ground: 0, air: 1, cling: 2, scream: 3 };
const rnd = (a, b) => a + Math.random() * (b - a);
const ang = a => Math.atan2(Math.sin(a), Math.cos(a));
const norm = s => s.replace(/[^a-z0-9]/gi, '').toLowerCase();
const _trees = [];

export function makeCreature({ scene, net, audio, P, avatars, body, heightAt, treesNear, lair, walls }) {
  const C = { x: lair[0] + 30, z: lair[1], h: 0, yaw: 0, spd: 0, pose: 0, mode: 'rest', t: 30, tgt: -1, goal: new THREE.Vector2(lair[0] + 30, lair[1]), ring: 70, arc: 0, rushD: 0,
    evSeen: 0, hits: [], stagger: 0, act: 0, actN: 0, ready: false,
    ph: 'run', phT: 8, head: 0, leap: null, hops: 0, denseT: 0, leapCd: 0, scrT: 0, scrN: 0, spotAt: {},
    wall: false, wallCk: 0, wallT: 0, wallN: 0, wallK: 0, wsw: 1 };
  let ms0 = 0;   // own clock (s) for cool-downs
  const root = new THREE.Group(); root.rotation.order = 'YXZ'; scene.add(root); root.visible = false;
  let mixer = null, A = {}, walkV = 1.7, eyeMesh = null, one = null, crackT = 10, creakT = 3, sendT = 0, thinkT = 0, rx = null, lastAct = 0, lastPose = 0, lastScr = 0, tilt = 0, runV = 7, wDur = 1, rDur = 1, rOff = 0, gait = 0, vYaw = 0, yawV = 0, bank = 0, landT = 0, rxT = 0;
  const W = { scr: 0, air: 0, hunch: 0, run: 0 };

  new GLTFLoader().loadAsync('assets/models/creature.glb').then(g => {
    const m = g.scene; m.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(m), s = HEIGHT / (box.max.y - box.min.y);
    const inner = new THREE.Group(); inner.add(m); inner.scale.set(s * .86, s, s * .86); inner.position.y = -box.min.y * s; root.add(inner);   // gaunter than the model
    m.traverse(o => {
      if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = true;   // skinned: the bind-pose bounds lie
      const src = o.material;
      if (/eye/i.test(src.name + ' ' + o.name)) { eyeMesh = o; o.material = new THREE.MeshBasicMaterial({ color: 0xff2a14, fog: false }); return; }   // the red accent, read at range
      // charred, wet-dark bark: keeps the carved relief of the normal map, swallows the light
      o.material = psx(new THREE.MeshStandardMaterial({ map: src.map, normalMap: src.normalMap, normalScale: new THREE.Vector2(1.4, 1.4), roughnessMap: src.metalnessMap || src.roughnessMap, color: 0x0d0b0a, roughness: .6, metalness: 0 }));   // albedo ~1 %: the beam finds wet relief, not a lit body
    });
    mixer = new THREE.AnimationMixer(m);
    const clip = k => g.animations.find(c => norm(c.name).startsWith(k));
    A.idle = mixer.clipAction(clip('idle')); A.walk = mixer.clipAction(clip('walk'));
    A.idle.play(); A.walk.play(); A.walk.weight = 0;
    const runC = clip('run'); if (runC) { A.run = mixer.clipAction(runC); A.run.play(); A.run.weight = 0; }   // mocap sprint retargeted onto its rig
    A.walk.timeScale = 0; if (A.run) A.run.timeScale = 0;   // both cycles are driven from one stride phase (draw)
    for (const k of ['attackl', 'attackr', 'hit']) { const a = mixer.clipAction(clip(k)); a.setLoop(THREE.LoopOnce, 1); A[k] = a; }
    // held poses layered on top (additive frames of its own clips): arms flung out to scream, both claws
    // reaching forward in a leap, the hunched crouch of the flinch for sprinting and clinging to a trunk
    // reference = the idle clip's first frame, or the bone's rest pose where idle leaves a bone alone (tracks trimmed)
    const idle = clip('idle'), rest = new Map();
    m.traverse(o => rest.set(o.name, { position: o.position.toArray(), quaternion: o.quaternion.toArray(), scale: o.scale.toArray() }));
    const refOf = c => new THREE.AnimationClip('ref', 1, c.tracks.map(tr => {
      const it = idle.tracks.find(q => q.name === tr.name), n = tr.getValueSize();
      if (it) return new tr.constructor(tr.name, [0], Array.from(it.values.slice(0, n)));
      const { nodeName, propertyName } = THREE.PropertyBinding.parseTrackName(tr.name);
      return new tr.constructor(tr.name, [0], rest.get(nodeName)?.[propertyName] ?? Array.from(tr.values.slice(0, n)));
    }));
    const pose = (k, t, name) => {
      const src = clip(k).clone(), c = THREE.AnimationUtils.makeClipAdditive(src, 0, refOf(src), 24); c.name = name;
      const a = mixer.clipAction(c, undefined, THREE.AdditiveAnimationBlendMode); a.play(); a.time = t; a.paused = true; a.weight = 0; return a;
    };
    A.scrL = pose('attackl', .3, 'scrL'); A.scrR = pose('attackr', .25, 'scrR');
    A.airL = pose('attackl', .5, 'airL'); A.airR = pose('attackr', .45, 'airR');
    A.hunch = pose('hit', .4, 'hunch');
    const fw = stride(m, clip('walk')); walkV = fw.v * s || 1.7; wDur = clip('walk').duration;   // ground speed each clip shows at this size
    if (A.run) { const fr = stride(m, runC); runV = fr.v * s || 7; rDur = runC.duration; rOff = fr.ph - fw.ph; }   // same foot forward at the same phase
    mixer.addEventListener('finished', e => { if (e.action === one) { one.fadeOut(.25); one = null; } });
    C.ready = true; root.visible = true;
  });
  // how fast the feet go backwards during stance (model units / s) and the phase where the first foot is furthest forward
  function stride(m, clip) {
    const feet = []; m.traverse(o => { const n = norm(o.name); if (o.isBone && /^(foot|toes)/.test(n)) feet.push(o); });
    if (!feet.length) return { v: 0, ph: 0 };
    const mx = new THREE.AnimationMixer(m), a = mx.clipAction(clip); a.play();
    const p = new THREE.Vector3(), n = 48, zs = feet.slice(0, 2).map(() => []);
    for (let i = 0; i <= n; i++) { mx.setTime(clip.duration * i / n); m.updateMatrixWorld(true); feet.slice(0, 2).forEach((f, j) => zs[j].push(m.worldToLocal(f.getWorldPosition(p)).z)); }
    a.stop(); mx.uncacheRoot(m);
    return { v: Math.max(...zs.map(z => Math.max(...z) - Math.min(...z))) * 2 / clip.duration, ph: zs[0].indexOf(Math.max(...zs[0])) / n };
  }

  // the players as the host sees them (own body and the others' interpolated avatars)
  const ppl = [];
  function players() {
    ppl.length = 0;
    ppl.push({ slot: net.slot, x: P.x, y: P.y, z: P.z, yaw: P.yaw, crouch: P.eye < 1.3 || P.crouch, spd: P.spd, dead: body.dead, flash: P.flash, hurt: body.bloodFrac?.() < .8 });
    for (const a of avatars.list.values()) if (a.buf.length) ppl.push({ slot: a.slot, x: a.pos.x, y: a.pos.y, z: a.pos.z, yaw: a.root.rotation.y - Math.PI, crouch: a.eye < 1.3, spd: a.buf[a.buf.length - 1][9] || 0, dead: a.dead, flash: a.light?.intensity > 0, hurt: false });
    return ppl;
  }
  const facing = (p, x, z) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1; return (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / d; };   // 1 = looking straight at it
  // in its sight and reach: not underground, no higher than it can grab, no wall or floor between its chest and theirs
  const buried = p => p.y - heightAt(p.x, p.z) < -2;
  const open = p => !buried(p) && p.y - heightAt(p.x, p.z) < 4.5 && !(walls?.(C.x, heightAt(C.x, C.z) + C.h + 2.5, C.z, p.x, p.y + 1.2, p.z) > 0);
  const near = (p, list, r) => list.filter(q => q !== p && !q.dead && Math.hypot(q.x - p.x, q.z - p.z) < r).length;
  const set = (m, t) => { C.mode = m; C.t = t; };
  const goTo = (x, z) => C.goal.set(THREE.MathUtils.clamp(x, -LIM, LIM), THREE.MathUtils.clamp(z, -LIM, LIM));
  const running = () => C.mode === 'roam' || C.mode === 'track' || C.mode === 'flee';
  function flee(fromX, fromZ) {   // straight away from it, turned until there is room to run before the map's edge
    const a0 = Math.atan2(C.x - fromX, C.z - fromZ) + rnd(-.6, .6), M = LIM - 40;
    for (let k = 0; k < 12; k++) {
      const a = a0 + (k & 1 ? 1 : -1) * ((k + 1) >> 1) * .5;
      C.goal.set(THREE.MathUtils.clamp(C.x + Math.sin(a) * 1000, -M, M), THREE.MathUtils.clamp(C.z + Math.cos(a) * 1000, -M, M));
      if (Math.hypot(C.goal.x - C.x, C.goal.y - C.z) > 200) break;
    }
    set('flee', 90); C.tgt = -1; C.ph = 'run'; C.phT = rnd(10, 18);
  }

  function think(dt, ms) {
    const t = ms / 1000;
    const list = players().filter(p => P.in || p.slot !== net.slot), alive = list.filter(p => !p.dead), tgt = list.find(p => p.slot === C.tgt && !p.dead);   // you are not there while you are on the start screen
    // what it hears: new sound events, the loudest margin wins; a flare close by drives it off
    let heard = null, best = 0;
    for (const e of EVENTS) {
      if (e.t <= C.evSeen || e.t > ms + 5e3) continue;
      if (e.kind === 'flare' && Math.hypot(e.x - C.x, e.z - C.z) < 400) { C.evSeen = ms; flee(e.x, e.z); return; }
      const m = hearMargin(e.kind, e.x, e.z, C.x, C.z);
      if (m > best) { best = m; heard = e; }
    }
    for (const e of EVENTS) if (e.t <= ms + 5e3) C.evSeen = Math.max(C.evSeen, e.t);   // not the stamps of a host's clock that has left
    while (C.hits.length && t - C.hits[0] > 10) C.hits.shift();
    if (C.hits.length >= 3 && C.mode !== 'flee') { flee(C.hx, C.hz); C.hits.length = 0; return; }   // sustained fire on it
    const seen = alive.find(p => Math.hypot(p.x - C.x, p.z - C.z) < seenRange(p, WEATHER.vis, C.x, C.z) * 1.4 && open(p));
    const m = C.mode;
    if (m === 'rest' || m === 'flee') { if (C.t <= 0) set(m === 'flee' ? 'rest' : 'roam', m === 'flee' ? rnd(40, 120) : 90); if (m === 'rest' && seen) { set('stalk', rnd(90, 300)); spot(seen, t); } return; }
    if (m === 'roam' || m === 'track') {
      if (seen && !C.leap) { spot(seen, t); set('stalk', rnd(90, 300)); C.ring = rnd(45, 110); return; }
      if (heard && best > 0) { goTo(heard.x, heard.z); set('track', 90); return; }
      if (smell(C.x, C.z, t) > .12) { goTo(SCENT.x, SCENT.z); set('track', 90); return; }
      if (C.t <= 0) set('roam', 200);
      return;
    }
    if (!tgt) { set('roam', 60); C.tgt = -1; return; }
    const d = Math.hypot(tgt.x - C.x, tgt.z - C.z), faced = facing(tgt, C.x, C.z) > .9 && d < WEATHER.vis * 1.2;
    // a group standing together and facing it makes it pull back
    if (faced && near(tgt, alive, 15) >= 2 && alive.filter(p => facing(p, C.x, C.z) > .8).length >= 2) { flee(tgt.x, tgt.z); return; }
    if (m === 'stalk') {
      C.arc += dt;   // circling slowly behind the target, keeping its distance
      const a = tgt.yaw + Math.sin(C.arc * .05) * .9;   // behind: the yaw itself points away from the view
      goTo(tgt.x + Math.sin(a) * C.ring, tgt.z + Math.cos(a) * C.ring);
      const weak = near(tgt, alive, 30) === 0 || tgt.crouch || tgt.spd < .3 || tgt.hurt;
      if (C.t <= 0) { if (weak) set('approach', 60); else { set('roam', 60); C.tgt = -1; } }
      return;
    }
    if (buried(tgt)) { set('stalk', rnd(60, 180)); return; }   // gone underground: it waits about up here
    if (m === 'approach') {
      if (faced && d > 30) { set('stalk', rnd(60, 180)); C.ring = rnd(60, 110); return; }   // seen coming: back off and wait
      goTo(tgt.x, tgt.z);
      if ((d < 30 && !faced) || tgt.spd > 3) { set('rush', 20); C.rushD = 0; C.scrT = 1.1; C.scrN++; }   // a shriek, then the charge   // running away triggers the chase
      return;
    }
    if (m === 'rush') {
      goTo(tgt.x, tgt.z);
      if (d < REACH && !one && open(tgt)) strike(tgt);
      else if (C.rushD > 250 || C.t <= 0) { set('stalk', rnd(120, 300)); C.ring = rnd(80, 110); }
    }
  }
  // it has seen someone: it stands, faces them and screams (once a minute per player), then the stalk
  function spot(p, t) { C.tgt = p.slot; if (t - (C.spotAt[p.slot] ?? -1e9) > 60) { C.spotAt[p.slot] = t; C.scrT = 2.2; C.scrN++; } }
  // a blow with a branch arm: the clip plays everywhere, the damage lands at the swing's peak
  function strike(p) { C.act = Math.random() < .5 ? 1 : 2; C.actN++; C.blow = { slot: p.slot, at: .45 }; }
  function land() {
    const b = C.blow; C.blow = null; const p = players().find(q => q.slot === b.slot);
    if (p && !p.dead && Math.hypot(p.x - C.x, p.z - C.z) < REACH + 1 && open(p)) { if (p.slot === net.slot) body.hit('thorax', 220); else net.hit(p.slot, PARTS.indexOf('thorax'), 220); }
    flee(C.x - Math.sin(C.yaw), C.z - Math.cos(C.yaw));
  }
  // a round from anyone (host only): a vertical capsule around the trunk; returns true on a hit
  C.shot = (x, y, z, dx, dy, dz) => {
    if (net.role === 'join' || !C.ready) return false;
    const ox = C.x - x, oz = C.z - z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, along = ox * ux + oz * uz;
    if (along < 0 || along > 300) return false;
    const off = Math.abs(ox * uz - oz * ux), hy = y + dy / l * along - heightAt(C.x, C.z) - C.h;
    if (off > RADIUS || hy < 0 || hy > HEIGHT) return false;
    C.hits.push(performance.now() / 1000); C.hx = x; C.hz = z; C.stagger = .7; C.act = 3; C.actN++; C.blow = null;   // a flinch spoils the blow
    if (C.mode === 'roam' || C.mode === 'track' || C.mode === 'rest') { goTo(x, z); set('track', 60); }
    return true;
  };

  // ---- trunk to trunk: real trees from the world (not stumps, at least 8 m tall)
  const treeH = c => (c.r - .04) / .0095;
  function pickTree(fx, fz, dir, minD, maxD) {
    let best = null, bs = -1e9;
    for (const c of treesNear(fx, fz, maxD, _trees)) {
      if (c.cb === 99 || treeH(c) < 8) continue;
      const dx = c.x - fx, dz = c.z - fz, d = Math.hypot(dx, dz);
      if (d < minD || d > maxD || (C.leap && c === C.leap.tree)) continue;
      const sc = (dx * Math.sin(dir) + dz * Math.cos(dir)) / d + Math.random() * .6;   // ahead, with some chance
      if (sc > bs) { bs = sc; best = c; }
    }
    return bs > .2 ? best : null;
  }
  function leapTo(tree, gx, gz) {   // tree: cling on its trunk on the side we come from; else down to ground (gx, gz)
    const y0 = heightAt(C.x, C.z) + C.h;
    let x1, z1, y1;
    if (tree) { const dx = C.x - tree.x, dz = C.z - tree.z, d = Math.hypot(dx, dz) || 1; x1 = tree.x + dx / d * (tree.r + .6); z1 = tree.z + dz / d * (tree.r + .6); y1 = heightAt(x1, z1) + THREE.MathUtils.clamp(treeH(tree) * .42, 3, 8); }
    else { x1 = gx; z1 = gz; y1 = heightAt(gx, gz); }
    const dist = Math.hypot(x1 - C.x, y1 - y0, z1 - C.z), T = Math.max(.55, dist / LEAP_V);
    C.leap = { tree, x0: C.x, z0: C.z, y0, x1, z1, y1, T, u: 0, apex: 1 + dist * .08, cling: 0 };
    C.yaw = Math.atan2(x1 - C.x, z1 - C.z); C.pose = POSE.air; C.spd = dist / T;
  }
  function leapStep(dt) {
    const L = C.leap;
    if (L.cling > 0) {   // on the trunk, head turned about, then the next tree or down
      C.pose = POSE.cling; C.spd = 0; L.cling -= dt;
      if (L.cling <= 0) {
        const nt = --C.hops > 0 ? pickTree(C.x, C.z, C.head + rnd(-.8, .8), 5, 13) : null;
        if (nt) leapTo(nt); else { const a = C.head + rnd(-.5, .5), r = rnd(6, 9); leapTo(null, C.x + Math.sin(a) * r, C.z + Math.cos(a) * r); }
      }
      return;
    }
    L.u = Math.min(1, L.u + dt / L.T); const u = L.u;
    C.x = L.x0 + (L.x1 - L.x0) * u; C.z = L.z0 + (L.z1 - L.z0) * u;
    C.h = L.y0 + (L.y1 - L.y0) * u + 4 * L.apex * u * (1 - u) - heightAt(C.x, C.z);
    if (u < 1) return;
    if (L.tree) { L.cling = rnd(.35, 1.1); C.yaw = Math.atan2(L.tree.x - C.x, L.tree.z - C.z); }   // facing the trunk, clinging
    else { C.h = 0; C.leap = null; C.pose = POSE.ground; C.spd = SPRINT * .8; C.yaw = C.head; }
  }

  // ---- the roaming loop: sprint, stop dead, scream, turn elsewhere, sprint on
  function newHeading() {
    // roaming: zig-zags across the map toward a far point, never straight on after a stop
    if (!C.far || Math.hypot(C.far.x - C.x, C.far.z - C.z) < 60) { let x, z; do { x = rnd(-LIM, LIM); z = rnd(-LIM, LIM); } while (Math.hypot(x - C.x, z - C.z) < 300); C.far = { x, z }; }
    let a = Math.atan2(C.far.x - C.x, C.far.z - C.z) + rnd(-1.2, 1.2);
    if (Math.abs(ang(a - C.yaw)) < .9) a = C.yaw + (ang(a - C.yaw) < 0 ? -1 : 1) * rnd(.9, 1.6);
    if (C.mode === 'track' || C.mode === 'flee') a = Math.atan2(C.goal.x - C.x, C.goal.y - C.z) + rnd(-.3, .3);
    if (Math.abs(C.x) > LIM - 40 || Math.abs(C.z) > LIM - 40) a = Math.atan2(-C.x, -C.z) + rnd(-.7, .7);   // the map's edge: back inwards
    return a;
  }
  function roamStep(dt) {
    C.phT -= dt;
    if (C.ph === 'run') {
      if (C.mode === 'flee' && Math.hypot(C.goal.x - C.x, C.goal.y - C.z) < 25) { set('rest', rnd(40, 120)); return 0; }   // far enough
      if (C.mode !== 'roam') C.head = Math.atan2(C.goal.x - C.x, C.goal.y - C.z);
      if (C.mode === 'track' && Math.hypot(C.goal.x - C.x, C.goal.y - C.z) < 8) { set('roam', 200); C.phT = 0; }   // where the sound was: it stops, screams once and moves on
      if (C.mode === 'roam' && (Math.abs(C.x) > LIM - 15 || Math.abs(C.z) > LIM - 15) && Math.cos(C.head - Math.atan2(-C.x, -C.z)) < 0) C.phT = 0;
      if ((C.denseT -= dt) <= 0) {   // the densest stands (well above the forest's ~5 tall trunks within 7 m): sometimes up into them
        C.denseT = 1;
        let n = 0; for (const c of treesNear(C.x, C.z, 7, _trees)) if (c.cb !== 99 && treeH(c) >= 8 && Math.hypot(c.x - C.x, c.z - C.z) < 7) n++;
        if (n >= 8 && Math.random() < .35 && ms0 > C.leapCd) { const t = pickTree(C.x, C.z, C.yaw, 5, 12); if (t) { C.hops = 2 + (Math.random() * 4 | 0); C.leapCd = ms0 + rnd(20, 45); leapTo(t); return 0; } }
      }
      if (C.phT <= 0) { C.ph = 'stop'; C.phT = rnd(.5, 1.2); }
      return C.mode === 'flee' ? SPRINT * 1.1 : SPRINT;
    }
    if (C.ph === 'stop') { if (C.phT <= 0) { C.ph = Math.random() < .8 ? 'scream' : 'turn'; C.phT = C.ph === 'scream' ? 2.4 : 1.2; if (C.ph === 'turn') C.head = newHeading(); } return 0; }
    if (C.ph === 'scream') { if (C.phT <= 0) { C.ph = 'turn'; C.head = newHeading(); C.phT = 1.2; } return 0; }
    if (C.ph === 'turn' && (Math.abs(ang(C.head - C.yaw)) < .15 || C.phT <= 0)) { C.ph = 'run'; C.phT = C.mode === 'flee' ? rnd(12, 20) : rnd(5, 16); }   // whips round on the spot, then off
    return 0;
  }

  // buildings between it and where it goes: the way round, searched a few steps a frame over a 3 m grid (host only)
  const STEP = 3, WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const free = (ax, az, bx, bz) => {   // room for its body along the step: a ray down its middle and along each side
    const L = Math.hypot(bx - ax, bz - az), ox = (bz - az) / L * .8, oz = -(bx - ax) / L * .8, ya = heightAt(ax, az) + 1.5, yb = heightAt(bx, bz) + 1.5;
    return !(walls(ax, ya, az, bx, yb, bz) > 0) && !(walls(ax + ox, ya, az + oz, bx + ox, yb, bz + oz) > 0) && !(walls(ax - ox, ya, az - oz, bx - ox, yb, bz - oz) > 0);
  };
  function* search(gx, gz) {   // the waypoints to the goal, or to a place well on the way to a far one; none: null
    const X = C.x, Z = C.z, far = Math.hypot(gx - X, gz - Z), end = Math.max(4, far - 60), h = (i, j) => Math.hypot(X + i * STEP - gx, Z + j * STEP - gz);
    const todo = [{ i: 0, j: 0, g: 0, f: far, up: null }], best = new Map([[0, 0]]);
    for (let n = 1; todo.length && n < 1600; n++) {
      let k = 0; for (let q = 1; q < todo.length; q++) if (todo[q].f < todo[k].f) k = q;
      const c = todo[k]; todo[k] = todo[todo.length - 1]; todo.pop(); if (c.g > best.get(c.i * 4096 + c.j)) continue;   // reached a shorter way since
      if (h(c.i, c.j) < end) { const out = []; for (let p = c; p.up; p = p.up) out.unshift([X + p.i * STEP, Z + p.j * STEP]); return out; }
      for (const [a, b] of WAYS) {
        const i = c.i + a, j = c.j + b, g = c.g + (a && b ? 1.42 : 1) * STEP, id = i * 4096 + j; if (g >= (best.get(id) ?? 1e9)) continue;
        const ax = X + c.i * STEP, az = Z + c.j * STEP; if (!free(ax, az, ax + a * STEP, az + b * STEP)) continue;
        best.set(id, g); todo.push({ i, j, g, f: g + h(i, j), up: c });
      }
      if (n % 12 === 0) yield;
    }
    return null;
  }
  let find = null, path = null, pathMode = '', pathT = 0, pathCd = 0; const pathG = { x: 0, y: 0 };
  const wallAt = (a, r) => { const y = heightAt(C.x, C.z) + 1.5; return walls?.(C.x, y, C.z, C.x + Math.sin(a) * r, y, C.z + Math.cos(a) * r) > 0; };   // a building within r m that way
  // movement: speed by mode; turning is quick, the walk clip plays at the speed it really goes
  function move(dt) {
    C.t -= dt; C.stagger -= dt; ms0 += dt;
    if (C.leap) { find = path = null; leapStep(dt); return; }   // it lands somewhere else: any way round starts afresh
    C.h = 0;
    const tgt = ppl.find(p => p.slot === C.tgt);
    let v, want;
    if (running()) { v = roamStep(dt); if (C.leap) return; want = C.ph === 'turn' || C.ph === 'run' ? C.head : C.yaw; }
    else {
      v = { stalk: walkV * .7, approach: walkV * 1.1, rush: SPRINT, rest: 0 }[C.mode];
      if (C.mode === 'stalk' && tgt && facing(tgt, C.x, C.z) > .9 && Math.hypot(tgt.x - C.x, tgt.z - C.z) < WEATHER.vis * 1.2) v = 0;   // looked at: a dead tree
      const dx = C.goal.x - C.x, dz = C.goal.y - C.z; if (Math.hypot(dx, dz) < .5) v = 0;
      want = Math.atan2(dx, dz);
    }
    if (C.scrT > 0) { C.scrT -= dt; v = 0; if (tgt) want = Math.atan2(tgt.x - C.x, tgt.z - C.z); }   // stands its ground, faces you, screams
    C.pose = (running() && C.ph === 'scream' && C.phT > .3) || C.scrT > .3 ? POSE.scream : POSE.ground;
    if (C.stagger > 0 || one) v *= .15;
    if (C.spd > 2) {   // weaves between the trunks it is about to hit
      const lx = C.x + Math.sin(C.yaw) * 3.5, lz = C.z + Math.cos(C.yaw) * 3.5;
      let near = 9, sd = 0;   // the nearest trunk in its path decides which way it swerves
      for (const c of treesNear(lx, lz, 3, _trees)) { const dx = c.x - C.x, dz = c.z - C.z, ahead = dx * Math.sin(C.yaw) + dz * Math.cos(C.yaw), side = dx * Math.cos(C.yaw) - dz * Math.sin(C.yaw);
        if (ahead > 0 && ahead < 6 && ahead < near && Math.abs(side) < c.r + .7) { near = ahead; sd = side; } }
      if (near < 9) { if (!C.sw) C.sw = sd > 0 ? 1 : -1; want = want + C.sw * (.6 + .6 * (1 - near / 6)); }   // keeps to one side until past it
      else C.sw = 0;
    }
    // shut in by buildings on its way to somewhere: it finds the way round and follows it
    if ((find || path) && (C.mode !== pathMode || C.stagger > 0 || Math.hypot(C.goal.x - pathG.x, C.goal.y - pathG.y) > 12)) find = path = null;
    if (find) { const r = find.next(); if (r.done) { find = null; path = r.value; pathT = 0; if (!path) pathCd = ms0 + 6; } else v = 0; }
    if (path) {
      if (v > 0 && (pathT += dt) > 2 + 8 / Math.min(v, 7)) { path = null; pathCd = ms0 + 2; }   // held up on it
      else { while (path.length && Math.hypot(path[0][0] - C.x, path[0][1] - C.z) < 1.8) { path.shift(); pathT = 0; }
        if (!path.length) path = null; else if (v > 0) { want = Math.atan2(path[0][0] - C.x, path[0][1] - C.z); v = Math.min(v, 7); } }
    }
    // buildings stop it: it digs in, turns until the way is clear and keeps that heading for a second before it goes for its goal again
    if (v === 0 || path) { C.wall = false; C.wallT = 0; }
    else if ((C.wallCk -= dt) <= 0) {
      C.wallCk = .1; const hit = wallAt(C.yaw, 1.5 + C.spd * .1);
      C.wallN = C.wallN < 0 || hit ? C.wallN + .1 : Math.max(0, C.wallN - .03);
      if (hit && C.wallN > .3 && ms0 > pathCd && C.mode !== 'roam' && C.mode !== 'rest' && walls) { find = search(C.goal.x, C.goal.y); pathMode = C.mode; pathG.x = C.goal.x; pathG.y = C.goal.y; }
      if (C.wallN > 4) C.wallN = -2;   // shut in on every side: it breaks out
      C.wall = hit && C.wallN >= 0;
      if (C.wall) { if (C.wallK <= 0) C.wsw = wallAt(C.yaw + 1, 3) ? -1 : wallAt(C.yaw - 1, 3) ? 1 : Math.sin(want - C.yaw) < 0 ? -1 : 1; C.wallT = 1; C.wallK = 4; }   // round the open side, and the same side until it is past
    }
    C.wallK -= dt;
    if (C.wallT > 0) { C.wallT -= dt; want = C.wall ? C.yaw + C.wsw * 1.2 : C.yaw; }
    const turn = ang(want - C.yaw), tr = C.ph === 'turn' || C.mode === 'rush' || C.scrT > 0 ? 7 : running() ? 3.5 : 1.2;
    yawV += (THREE.MathUtils.clamp(turn * 5, -tr, tr) - yawV) * Math.min(1, dt * 9);   // turn rate builds and settles, no whip
    C.yaw += THREE.MathUtils.clamp(yawV * dt, -Math.abs(turn), Math.abs(turn));
    C.spd += (v * Math.max(running() && C.ph === 'run' ? .8 : 0, Math.cos(turn)) - C.spd) * Math.min(1, dt * (v > C.spd ? 2.5 : 3.5));   // digs in and stops
    if (C.wall) C.spd = 0;
    let nx = C.x + Math.sin(C.yaw) * C.spd * dt, nz = C.z + Math.cos(C.yaw) * C.spd * dt;
    for (const c of treesNear(nx, nz, 2, _trees)) {   // slips past the trunks
      const dx = nx - c.x, dz = nz - c.z, d = Math.hypot(dx, dz), m = c.r + .5;
      if (d < m && d > 1e-4) { nx = c.x + dx / d * m; nz = c.z + dz / d * m; C.yaw += (C.sw || 1) * Math.min(.25, dt * 6); }   // glances off it
    }
    if (C.mode === 'rush') C.rushD += Math.hypot(nx - C.x, nz - C.z);
    C.x = THREE.MathUtils.clamp(nx, -LIM, LIM); C.z = THREE.MathUtils.clamp(nz, -LIM, LIM);
    if (C.blow && (!C.ready || (one && one.time / one.getClip().duration >= C.blow.at))) land();   // no model yet (or a headless host): the blow lands at once
  }

  // drawn the same on every client from (x, z, h, yaw, spd, pose, act)
  const ease = (w, to, dt, r = 6) => w + (to - w) * Math.min(1, dt * r);
  function draw(dt) {
    if (!C.ready) return;
    const g = heightAt(C.x, C.z), sprint = THREE.MathUtils.clamp((C.spd - walkV * 1.5) / (SPRINT - walkV * 1.5), 0, 1);
    const ground = C.pose === POSE.ground, scr = C.pose === POSE.scream;
    tilt = ease(tilt, scr ? -.3 : C.pose === POSE.air ? .55 : C.pose === POSE.cling ? .12 : .34 * sprint * (1 - .6 * W.run), dt, 8);
    root.position.set(C.x, g + C.h, C.z);
    const dy = ang(C.yaw - vYaw); vYaw += Math.abs(dy) > 2.6 ? dy : dy * Math.min(1, dt * 10);   // drawn heading eases (snaps to a trunk, net corrections)
    bank = ease(bank, ground ? THREE.MathUtils.clamp(-dy * 10 * Math.min(1, C.spd / 4), -.22, .22) : 0, dt, 5);   // leans into its turns
    landT = Math.max(0, landT - dt);
    root.rotation.set(tilt + landT * .5, vYaw, bank + (scr ? (Math.random() - .5) * .05 : 0));   // shudders while it screams
    W.scr = ease(W.scr, scr ? 1 : 0, dt, 9); W.air = ease(W.air, C.pose === POSE.air ? 1 : 0, dt, 10); W.run = ease(W.run, ground && A.run ? THREE.MathUtils.clamp((C.spd - walkV * 1.3) / (walkV * 1.7), 0, 1) : 0, dt, 4);
    W.hunch = ease(W.hunch, C.pose === POSE.cling ? 1 : ground ? .7 * sprint * (1 - W.run) + landT * 2 : 0, dt, 6);
    A.scrL.weight = A.scrR.weight = W.scr; A.airL.weight = A.airR.weight = W.air; A.hunch.weight = W.hunch;
    const w = ground ? THREE.MathUtils.clamp(C.spd / (walkV * .4), 0, 1) : 0;
    A.walk.weight = w * (1 - W.run); A.idle.weight = 1 - w; if (A.run) A.run.weight = w * W.run;
    // one stride phase for both cycles: cycles per second from the blended stride length, so the feet never skate
    const cyc = C.spd / ((1 - W.run) * walkV * wDur + W.run * runV * rDur);
    const g0 = gait; gait = (gait + THREE.MathUtils.clamp(cyc, .2 / wDur, 1.9 / rDur) * dt) % 1;
    const footfall = ground && C.spd > .3 && Math.floor(gait * 2) !== Math.floor(g0 * 2);   // two steps a cycle, on the feet
    A.walk.time = gait * wDur; if (A.run) A.run.time = (((gait + rOff) % 1) + 1) % 1 * rDur;
    A.idle.timeScale = C.mode === 'stalk' && C.spd < .05 ? .08 : scr ? 2.5 : 1;   // standing still as a tree: barely breathing
    if (C.actN !== lastAct) {   // a one-shot: blow left / right, flinch
      lastAct = C.actN; const a = [null, A.attackl, A.attackr, A.hit][C.act];
      if (a) { one?.fadeOut(.1); a.reset().setEffectiveWeight(1).fadeIn(.08).play(); a.timeScale = 1.5; one = a; }
      if (C.act <= 2) audio.beast?.('swing', { x: C.x, y: g + 3, z: C.z }, 0);
      if (C.act === 3) audio.beast?.('hit', { x: C.x, y: g + C.h + 2.5, z: C.z }, 0);
    }
    root.visible = Math.hypot(P.x - C.x, P.z - C.z) < 180;   // past the eyes' reach (160 m) nothing of it shows: no skinning, no shadow
    if (root.visible || one) mixer.update(dt);   // a blow or flinch plays out even where the host cannot see it: the damage and the next blow wait on the clip
    // eyes: when its head is turned toward you, and always while it screams
    const dx = P.x - C.x, dz = P.z - C.z, dd = Math.hypot(dx, dz) || 1;
    if (eyeMesh) eyeMesh.visible = scr || ((Math.sin(C.yaw) * dx + Math.cos(C.yaw) * dz) / dd > .7 && dd < 160);
    if (eyeMesh?.visible) eyeMesh.material.color.setHex(0xff2a14).multiplyScalar(Math.min(1, 1.2 / LOOK.uExp.value));   // unlit: held to a dim red whatever the eye adaptation
    // sound, placed with HRTF and run through the same physics as every other sound
    const pos = { x: C.x, y: g + C.h + 1, z: C.z }, loss = k => Math.min(0, hearMargin(k, C.x, C.z, P.x, P.z) - 20 * Math.log10(({ walk: 40, run: 80, metal: 300, scream: 1500 })[k] / dd));
    const yell = (scr && C.pose !== lastPose) || C.scrN !== lastScr; lastScr = C.scrN;   // a new scream (also one at you while it was already roaring)
    if (yell && dd < 900) audio.scream?.({ ...pos, y: g + 5 }, dd, -6 * WEATHER.rain);   // heard across the map: direction and distance from the sound itself
    if (C.pose !== lastPose) {   // a push off, a grip on the bark, a landing
      if (C.pose === POSE.air) audio.beast?.('crack', pos, loss('run'));
      if (C.pose === POSE.cling) audio.beast?.('grip', pos, loss('run'));
      if (C.pose === POSE.ground && lastPose === POSE.air) { audio.beast?.('land', pos, loss('metal')); landT = .35; }   // absorbs the drop
      lastPose = C.pose;
    }
    if (!ground) return;
    if (footfall) { const k = C.spd > walkV * 2 ? 'metal' : C.spd > walkV * .8 ? 'run' : 'walk'; if (hearMargin(k, C.x, C.z, P.x, P.z) > -6 || dd < 45) audio.beast?.('step', pos, Math.max(dd < 45 ? -10 : -40, loss(k))); }   // its heavy tread carries ~45 m even through rain
    if (C.spd > .3 && C.spd < walkV * 2 && dd < 90 && (creakT -= dt) <= 0) { creakT = rnd(2.5, 6); audio.beast?.('creak', { ...pos, y: pos.y + 3 }, loss('walk')); }
    if (C.mode === 'stalk' && dd < 150 && (crackT -= dt) <= 0) { crackT = rnd(12, 40); audio.beast?.('crack', pos, loss('run')); }   // a branch gives under its weight
  }

  C.update = (dt, ms) => {
    if (net.role === 'join') {   // follow the host's creature, smoothed between packets
      if (rx) { const k = Math.min(1, dt * 10), old = performance.now() - rxT > 400; C.x += (rx.x - C.x) * k; C.z += (rx.z - C.z) * k; C.h += (rx.h - C.h) * k; C.yaw += ang(rx.yaw - C.yaw) * k; C.spd += ((old ? 0 : rx.spd) - C.spd) * k; C.mode = MODE[rx.m] || 'roam'; C.pose = old && rx.p === POSE.scream ? POSE.ground : rx.p; C.act = rx.a; C.actN = rx.n; C.tgt = rx.g ?? -1; C.scrN = rx.s ?? C.scrN; }
      draw(dt); return;   // no word for 0.4 s (the host's tab is hidden): it stands, no steps on the spot, no endless scream
    }
    if ((thinkT -= dt) <= 0) { think(.25 - thinkT, ms); thinkT = .25; }   // decisions 4 times a second, movement every frame
    move(dt); draw(dt);
    if ((sendT -= dt) <= 0 && net.role === 'host') { sendT = 1 / SEND_HZ; net.creature({ x: C.x, z: C.z, h: C.h, yaw: C.yaw, spd: C.spd, m: MODE.indexOf(C.mode), p: C.pose, a: C.act, n: C.actN, g: C.tgt, s: C.scrN }); }
  };
  C.info = () => ({ walkV, runV, mode: C.mode, ph: C.ph, pose: C.pose, x: C.x, z: C.z, h: C.h, spd: C.spd, hops: C.hops, ready: C.ready });
  C.receive = d => { rx = d; rxT = performance.now(); if (!C.rxOnce) { C.rxOnce = true; C.x = d.x; C.z = d.z; C.h = d.h; C.yaw = d.yaw; lastAct = d.n; lastScr = d.s ?? 0; } };
  return C;
}
