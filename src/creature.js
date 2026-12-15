// The creature (BRIEF 4, owner's pick Dec 15): a walking dead tree, ~5 m tall (rigged, animated, artist-made:
// ASSETS.md). One in the world, owned by the host; joiners only draw what it sends. It hunts like a real
// stalking predator, exaggerated only in size:
//  roam      long loops over the map
//  track     goes to what it heard (perception.js sound table) or smelled downwind (scent crumbs)
//  stalk     holds 40-110 m off behind its target and circles; while the target looks at it, it stands dead
//            still and is just another dead tree in the fog
//  approach  closes in on a vulnerable target (alone, crouched or still, hurt); seen coming: backs off
//  rush      from within 25 m while unseen, or when the target runs; abandoned after ~200 m
//  flee      after a blow, a flare or sustained fire: ~1 km away, then rests and comes back
// Guns cannot kill it: a hit staggers it (Hit), three hits within 10 s drive it off.
// Sound is the warning: heavy wooden footfalls, creaking when it moves, branches snapping while it stalks,
// nothing at all in the last seconds before a rush.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EVENTS, WEATHER, hearMargin, seenRange, smell, S as SCENT } from './perception.js';
import { psx } from './world.js';
import { PARTS } from './body.js';

const HEIGHT = 5, LIM = 470, SEND_HZ = 10, REACH = 4.2, RADIUS = 1.1;
const MODE = ['roam', 'track', 'stalk', 'approach', 'rush', 'flee', 'rest'];
const rnd = (a, b) => a + Math.random() * (b - a);
const ang = a => Math.atan2(Math.sin(a), Math.cos(a));
const norm = s => s.replace(/[^a-z0-9]/gi, '').toLowerCase();

export function makeCreature({ scene, net, audio, P, avatars, body, heightAt, lair }) {
  const C = { x: lair[0] + 30, z: lair[1], yaw: 0, spd: 0, mode: 'rest', t: 30, tgt: -1, goal: new THREE.Vector2(lair[0] + 30, lair[1]), ring: 70, arc: 0, rushD: 0,
    evSeen: 0, hits: [], stagger: 0, act: 0, actN: 0, ready: false };
  const root = new THREE.Group(); scene.add(root); root.visible = false;
  let mixer = null, A = {}, walkV = 1.6, eyeMesh = null, one = null, oneHit = 0, stepPh = 0, crackT = 10, creakT = 3, sendT = 0, thinkT = 0, rx = null, lastAct = 0;

  new GLTFLoader().loadAsync('assets/models/creature.glb').then(g => {
    const m = g.scene; m.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(m), s = HEIGHT / (box.max.y - box.min.y);
    const inner = new THREE.Group(); inner.add(m); inner.scale.setScalar(s); inner.position.y = -box.min.y * s; root.add(inner);
    m.traverse(o => {
      if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = true;   // skinned: the bind-pose bounds lie
      const src = o.material;
      if (/eye/i.test(src.name)) { eyeMesh = o; o.material = new THREE.MeshBasicMaterial({ color: 0xb0544a, fog: false }); return; }   // the red accent, read at range
      o.material = psx(new THREE.MeshStandardMaterial({ map: src.map, normalMap: src.normalMap, roughnessMap: src.metalnessMap || src.roughnessMap, color: 0x8a8580, roughness: 1, metalness: 0 }));
    });
    mixer = new THREE.AnimationMixer(m);
    const clip = k => g.animations.find(c => norm(c.name).startsWith(k));
    A.idle = mixer.clipAction(clip('idle')); A.walk = mixer.clipAction(clip('walk'));
    A.idle.play(); A.walk.play(); A.walk.weight = 0;
    for (const k of ['attackl', 'attackr', 'hit']) { const a = mixer.clipAction(clip(k)); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = false; A[k] = a; }
    walkV = strideSpeed(m, clip('walk')) * s || 1.6 * s;   // ground speed the walk clip shows at this size
    mixer.addEventListener('finished', e => { if (e.action === one) { one.fadeOut(.25); one = null; } });
    C.ready = true; root.visible = true;
  });
  // how fast the feet go backwards during stance in the walk clip (model units / s)
  function strideSpeed(m, clip) {
    const feet = []; m.traverse(o => { const n = norm(o.name); if (o.isBone && /^(foot|toes)/.test(n) && !/^c|ik|fk|pole/.test(n)) feet.push(o); });
    if (!feet.length) return 0;
    const mx = new THREE.AnimationMixer(m), a = mx.clipAction(clip); a.play();
    const p = new THREE.Vector3(), n = 48, zs = feet.slice(0, 2).map(() => []);
    for (let i = 0; i <= n; i++) { mx.setTime(clip.duration * i / n); m.updateMatrixWorld(true); feet.slice(0, 2).forEach((f, j) => zs[j].push(m.worldToLocal(f.getWorldPosition(p)).z)); }
    a.stop(); mx.uncacheRoot(m);
    const span = Math.max(...zs.map(z => Math.max(...z) - Math.min(...z)));
    return span * 2 / clip.duration;   // each foot sweeps its span once per cycle, in about half the cycle
  }

  // the players as the host sees them (own body and the others' interpolated avatars)
  const ppl = [];
  function players() {
    ppl.length = 0;
    ppl.push({ slot: net.slot, x: P.x, z: P.z, yaw: P.yaw, crouch: P.eye < 1.3 || P.crouch, spd: P.spd, dead: body.dead, flash: P.flash, hurt: body.bloodFrac?.() < .8 });
    for (const a of avatars.list.values()) if (a.buf.length) ppl.push({ slot: a.slot, x: a.pos.x, z: a.pos.z, yaw: a.root.rotation.y - Math.PI, crouch: a.eye < 1.3, spd: a.buf[a.buf.length - 1][9] || 0, dead: a.dead, flash: a.light?.intensity > 0, hurt: false });
    return ppl;
  }
  const facing = (p, x, z) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1; return (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / d; };   // 1 = looking straight at it
  const near = (p, list, r) => list.filter(q => q !== p && !q.dead && Math.hypot(q.x - p.x, q.z - p.z) < r).length;
  const set = (m, t) => { C.mode = m; C.t = t; };
  const goTo = (x, z) => C.goal.set(THREE.MathUtils.clamp(x, -LIM, LIM), THREE.MathUtils.clamp(z, -LIM, LIM));
  function flee(fromX, fromZ) { const a = Math.atan2(C.x - fromX, C.z - fromZ) + rnd(-.6, .6); goTo(C.x + Math.sin(a) * 1000, C.z + Math.cos(a) * 1000); set('flee', 90); C.tgt = -1; }

  function think(dt, ms) {
    const t = ms / 1000;
    const list = players(), alive = list.filter(p => !p.dead), tgt = list.find(p => p.slot === C.tgt && !p.dead);
    // what it hears: new sound events, the loudest margin wins; a flare close by drives it off
    let heard = null, best = 0;
    for (const e of EVENTS) {
      if (e.t <= C.evSeen || e.t > ms + 5e3) continue;
      if (e.kind === 'flare' && Math.hypot(e.x - C.x, e.z - C.z) < 400) { C.evSeen = ms; flee(e.x, e.z); return; }
      const m = hearMargin(e.kind, e.x, e.z, C.x, C.z);
      if (m > best) { best = m; heard = e; }
    }
    for (const e of EVENTS) C.evSeen = Math.max(C.evSeen, e.t);
    while (C.hits.length && t - C.hits[0] > 10) C.hits.shift();
    if (C.hits.length >= 3 && C.mode !== 'flee') { flee(C.hx, C.hz); C.hits.length = 0; return; }   // sustained fire on it
    const seen = alive.find(p => Math.hypot(p.x - C.x, p.z - C.z) < seenRange(p, WEATHER.vis, C.x, C.z) * 1.4);
    const m = C.mode;
    if (m === 'rest' || m === 'flee') { if (C.t <= 0) set(m === 'flee' ? 'rest' : 'roam', m === 'flee' ? rnd(60, 180) : 60); if (m === 'rest' && seen) { set('stalk', rnd(120, 480)); C.tgt = seen.slot; } return; }
    if (m === 'roam' || m === 'track') {
      if (seen) { C.tgt = seen.slot; set('stalk', rnd(120, 480)); C.ring = rnd(45, 110); return; }
      if (heard && best > 0) { goTo(heard.x, heard.z); set('track', 120); return; }
      if (smell(C.x, C.z, t) > .12) { goTo(SCENT.x, SCENT.z); set('track', 120); return; }
      if (C.t <= 0 || C.goal.distanceTo({ x: C.x, y: C.z }) < 15) { goTo(rnd(-LIM, LIM), rnd(-LIM, LIM)); set('roam', rnd(60, 150)); }
      return;
    }
    if (!tgt) { set('roam', 30); C.tgt = -1; return; }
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
    if (m === 'approach') {
      if (faced && d > 25) { set('stalk', rnd(60, 180)); C.ring = rnd(60, 110); return; }   // seen coming: back off and wait
      goTo(tgt.x, tgt.z);
      if ((d < 25 && !faced) || tgt.spd > 3) { set('rush', 20); C.rushD = 0; }   // running away triggers the chase
      return;
    }
    if (m === 'rush') {
      goTo(tgt.x, tgt.z);
      if (d < REACH && !one) strike(tgt);
      else if (C.rushD > 200 || C.t <= 0) { set('stalk', rnd(120, 300)); C.ring = rnd(80, 110); }
    }
  }
  // a blow with a branch arm: the clip plays everywhere, the damage lands at the swing's peak
  function strike(p) {
    C.act = Math.random() < .5 ? 1 : 2; C.actN++; C.blow = { slot: p.slot, at: .45 };
  }
  function land() {
    const b = C.blow; C.blow = null; const p = players().find(q => q.slot === b.slot);
    if (p && !p.dead && Math.hypot(p.x - C.x, p.z - C.z) < REACH + 1) { if (p.slot === net.slot) body.hit('thorax', 220); else net.hit(p.slot, PARTS.indexOf('thorax'), 220); }
    flee(C.x - Math.sin(C.yaw), C.z - Math.cos(C.yaw));
  }
  // a round from anyone (host only): a vertical capsule around the trunk; returns true on a hit
  C.shot = (x, y, z, dx, dy, dz) => {
    if (net.role === 'join' || !C.ready) return false;
    const ox = C.x - x, oz = C.z - z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, along = ox * ux + oz * uz;
    if (along < 0 || along > 300) return false;
    const off = Math.abs(ox * uz - oz * ux), hy = y + dy / l * along - heightAt(C.x, C.z);
    if (off > RADIUS || hy < 0 || hy > HEIGHT) return false;
    C.hits.push(performance.now() / 1000); C.hx = x; C.hz = z; C.stagger = 1.1; C.act = 3; C.actN++; C.blow = null;   // a flinch spoils the blow
    if (C.mode === 'roam' || C.mode === 'track' || C.mode === 'rest') { goTo(x, z); set('track', 60); }
    return true;
  };

  // movement toward the goal; speed by mode; the walk clip plays at the speed it really goes
  function move(dt) {
    const tgt = ppl.find(p => p.slot === C.tgt);
    const V = { roam: walkV * .9, track: walkV * 1.2, stalk: walkV * .6, approach: walkV * .9, rush: walkV * 2.4, flee: walkV * 1.8, rest: 0 };
    let v = V[C.mode];
    if (C.mode === 'stalk' && tgt && facing(tgt, C.x, C.z) > .9 && Math.hypot(tgt.x - C.x, tgt.z - C.z) < WEATHER.vis * 1.2) v = 0;   // looked at: a dead tree
    if (C.stagger > 0 || one) v *= .15;
    const dx = C.goal.x - C.x, dz = C.goal.y - C.z, d = Math.hypot(dx, dz);
    if (d < .5) v = 0;
    const want = Math.atan2(dx, dz), turn = ang(want - C.yaw), tr = C.mode === 'rush' ? 1.4 : .8;
    C.yaw += THREE.MathUtils.clamp(turn, -dt * tr, dt * tr);
    C.spd += (v * Math.max(0, Math.cos(turn)) - C.spd) * Math.min(1, dt * (v > C.spd ? 1.2 : 2.5));
    const step = Math.min(C.spd * dt, d);
    C.x += Math.sin(C.yaw) * step; C.z += Math.cos(C.yaw) * step; if (C.mode === 'rush') C.rushD += step;
    C.t -= dt; C.stagger -= dt;
    if (C.blow && (!C.ready || (one && one.time / one.getClip().duration >= C.blow.at))) land();   // no model yet (or a headless host): the blow lands at once
  }

  // drawn the same on every client from (x, z, yaw, spd, act)
  function draw(dt) {
    if (!C.ready) return;
    root.position.set(C.x, heightAt(C.x, C.z), C.z); root.rotation.y = C.yaw;
    const w = THREE.MathUtils.clamp(C.spd / (walkV * .4), 0, 1);
    A.walk.weight = w; A.idle.weight = 1 - w; A.walk.timeScale = Math.max(.2, C.spd / walkV);
    A.idle.timeScale = C.mode === 'stalk' && C.spd < .05 ? .08 : 1;   // standing still as a tree: barely breathing
    if (C.actN !== lastAct) {   // a one-shot: blow left / right, flinch
      lastAct = C.actN; const a = [null, A.attackl, A.attackr, A.hit][C.act];
      if (a) { one?.fadeOut(.1); a.reset().setEffectiveWeight(1).fadeIn(.1).play(); one = a; }
      if (C.act <= 2) audio.beast?.('swing', { x: C.x, y: heightAt(C.x, C.z) + 3, z: C.z }, 0);
      if (C.act === 3) audio.beast?.('hit', { x: C.x, y: heightAt(C.x, C.z) + 2.5, z: C.z }, 0);
    }
    mixer.update(dt);
    // eyes: only when its head is turned toward you
    const dx = P.x - C.x, dz = P.z - C.z, dd = Math.hypot(dx, dz) || 1;
    if (eyeMesh) eyeMesh.visible = (Math.sin(C.yaw) * dx + Math.cos(C.yaw) * dz) / dd > .75 && dd < 140;
    // sound, placed with HRTF and run through the same physics as every other sound
    const pos = { x: C.x, y: heightAt(C.x, C.z) + 1, z: C.z }, loss = k => Math.min(0, hearMargin(k, C.x, C.z, P.x, P.z) - 20 * Math.log10(({ walk: 40, run: 80, metal: 300 })[k] / dd));
    stepPh += C.spd * dt / (walkV * .55);
    if (stepPh >= 1) { stepPh -= 1; const k = C.spd > walkV * 1.5 ? 'metal' : C.spd > walkV * .8 ? 'run' : 'walk'; if (hearMargin(k, C.x, C.z, P.x, P.z) > -6 && C.spd > .3) audio.beast?.('step', pos, loss(k)); }
    if (C.spd > .3 && C.mode !== 'rush' && dd < 90 && (creakT -= dt) <= 0) { creakT = rnd(2.5, 6); audio.beast?.('creak', { ...pos, y: pos.y + 3 }, loss('walk')); }
    if (C.mode === 'stalk' && dd < 150 && (crackT -= dt) <= 0) { crackT = rnd(12, 40); audio.beast?.('crack', pos, loss('run')); }   // a branch gives under its weight
  }

  C.update = (dt, ms) => {
    if (net.role === 'join') {   // follow the host's creature, smoothed between packets
      if (rx) { const k = Math.min(1, dt * 8); C.x += (rx.x - C.x) * k; C.z += (rx.z - C.z) * k; C.yaw += ang(rx.yaw - C.yaw) * k; C.spd = rx.spd; C.mode = MODE[rx.m] || 'roam'; C.act = rx.a; C.actN = rx.n; }
      draw(dt); return;
    }
    if ((thinkT -= dt) <= 0) { think(.25 - thinkT, ms); thinkT = .25; }   // decisions 4 times a second, movement every frame
    move(dt); draw(dt);
    if ((sendT -= dt) <= 0 && net.role === 'host') { sendT = 1 / SEND_HZ; net.creature({ x: C.x, z: C.z, yaw: C.yaw, spd: C.spd, m: MODE.indexOf(C.mode), a: C.act, n: C.actN }); }
  };
  C.info = () => ({ walkV, mode: C.mode, x: C.x, z: C.z, spd: C.spd, ready: C.ready });
  C.receive = d => { rx = d; if (!C.rxOnce) { C.rxOnce = true; C.x = d.x; C.z = d.z; C.yaw = d.yaw; lastAct = d.n; } };
  return C;
}
