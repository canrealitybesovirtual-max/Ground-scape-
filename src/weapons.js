// Guns (BRIEF step 6): a cold-war service pistol (9x19, 8-round magazine) and a scoped bolt-action rifle
// (7.62x54R, 5-round internal magazine, stripper clips), both restyled CC0 scans. Every round is a real
// projectile: muzzle velocity, quadratic air drag relative to the wind, gravity, time of flight; sights zeroed
// (pistol 25 m, rifle 100 m). Mechanisms are modelled: chamber, magazine, slide lock, bolt cycle, dry fire.
// PC: viewmodel on the camera, hip / aim down sights / 3.5x scope. VR: the gun in the right hand, drawn from
// a hip holster or the back, magazines and clips taken from the belt with the left hand, bolt and slide worked by hand.
import { viewmodel } from './led.js';
import * as THREE from 'three';
import { ITEMS } from './items.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { psx } from './world.js';
import { WIND } from './perception.js';
import { partAt, PARTS } from './body.js';

const G = 9.81, RHO = 1.24;   // cool night air
// gun-space points (m): muzzle +x, up +y, right side +z (as the scans are built)
export const GUNS = {
  pistol: { url: 'assets/models/pistol.glb', kg: .95, v0: 350, m: .008, d: .009, cd: .3, zero: 25, cap: 8,
    grip: [-.02, -.016, 0], bore: .062, sight: .081, rear: -.03, muzzle: .175, eject: [.02, .07, .016], well: [-.028, -.052, 0],
    rack: [-.03, .065, 0], hip: [.17, -.165, -.37], ads: .5, kick: 5.5, back: .045, cyc: .09, travel: .042, can: [.15, .0155] },
  rifle: { url: 'assets/models/rifle.glb', kg: 4.6, v0: 830, m: .0096, d: .0079, cd: .29, zero: 100, cap: 5,
    grip: [-.355, .003, 0], bore: .01, sight: .07, eye: -.335, muzzle: .597, eject: [-.21, .06, .022], well: [-.2, .085, 0],
    bolt: [-.18, .03, .035], hip: [.16, -.165, -.29], kick: 9, back: .06, cyc: .85, travel: .095, can: [.2, .018], zoom: 3.5 },
};
const TYPES = ['pistol', 'rifle'];
export const gunIndex = t => TYPES.indexOf(t);

// one shared load of both scans: the viewmodel and the other players' hands use it
const loader = new GLTFLoader(), _loads = {};
// PC pistol reloads, motion-captured: "FPS pistol animations" by Cransh (CC-BY 4.0, ASSETS.md), baked into this
// pistol's frame (tools/bake_pistol_clips.py): the gun's move, and the left hand's and the magazine's moves on it
export const CLIPS = {}; fetch('assets/anim/pistol.json').then(r => r.json()).then(j => Object.assign(CLIPS, j)).catch(() => {});
const _ca = new THREE.Quaternion(), _cb = new THREE.Quaternion(), CLIP_POSE = { g: { p: new THREE.Vector3(), q: new THREE.Quaternion() }, l: { p: new THREE.Vector3(), q: new THREE.Quaternion() }, m: { p: new THREE.Vector3(), q: new THREE.Quaternion() } };
export function clipAt(name, t) {   // the clip's pose at t (s), interpolated: { g, l, m } each { p, q } (holder frame)
  const c = CLIPS[name], n = c.frames.length - 1, x = Math.min(n, Math.max(0, t * c.fps)), i = Math.min(n - 1, Math.floor(x)), k = x - i;
  for (const key of ['g', 'l', 'm']) { const a = c.frames[i][key], b = c.frames[i + 1][key], o = CLIP_POSE[key];
    o.p.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
    o.q.slerpQuaternions(_ca.set(a[3], a[4], a[5], a[6]), _cb.set(b[3], b[4], b[5], b[6]), k); }
  return CLIP_POSE;
}
const MAG_ROT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);   // holder <- pistol model (wrapGun)
export function gunScene(type) {
  return _loads[type] ??= loader.loadAsync(GUNS[type].url).then(g => {
    g.scene.traverse(o => { if (o.isMesh) { const m = o.material; if (m.map) m.map.anisotropy = 4; o.material = psx(new THREE.MeshLambertMaterial({ map: m.map, color: m.color, transparent: m.transparent, alphaTest: m.transparent ? .5 : 0 })); } });
    return g.scene;
  });
}
// a gun wrapped so its barrel points down -z and the shooting hand's grip is the origin
export function wrapGun(type, scene) {
  const D = GUNS[type], holder = new THREE.Group(), model = scene.clone(true);
  model.rotation.y = Math.PI / 2; model.position.set(-(D.grip[2] || 0), -D.grip[1], D.grip[0]);
  holder.add(model); holder.userData.model = model;
  const parts = {}; model.traverse(o => { parts[o.name] = o; });
  for (const n of ['service_pistol_bullet', 'bolt_action_rifle_7_62_bullet_54mm']) if (parts[n]) parts[n].visible = false;
  if (parts.service_pistol_magazine_loaded) parts.service_pistol_magazine_loaded.position.set(-.024, -.004, 0);   // seated in the grip
  holder.userData.parts = parts;
  return holder;
}
// gun-space point -> holder space
export const toH = (type, x, y, z = 0, out = new THREE.Vector3()) => { const g = GUNS[type].grip; return out.set(z - (g[2] || 0), y - g[1], -(x - g[0])); };

// launch angle above the sight line so the round crosses it again at the zero range (drag-aware drop)
function zeroAngle(D) {
  const k = RHO * D.cd * Math.PI * D.d * D.d / 4 / (2 * D.m), t = (Math.exp(k * D.zero) - 1) / (k * D.v0);
  return ((D.sight - D.bore) + .5 * G * t * t) / D.zero;
}

export function makeWeapons(o) {
  // o: { scene, camera, rig, renderer, audio, body, P, heightAt, floorY, solids, treesNear, logsNear, avatars, onShot(d), onHitPlayer(slot, part, dmg), msg(text), kick(dp, dy) }
  const { scene, camera, audio, body } = o;
  const W = { cur: null, want: null, draw: 0, aim: 0, aiming: false, trig: false, trigV: 0, hold: false, busy: 0, task: null, guns: {}, inv: null };
  const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
  const showParts = g => {   // the model shows what the gun really has on it: suppressor, magazine
    if (g.can) g.can.visible = !!g.sup;
    const m = g.holder?.userData.parts.service_pistol_magazine_loaded; if (m) m.visible = g.magIn !== false;
  };
  W.reset = () => {
    W.task?.end?.();   // cut off in the middle of a reload: the magazine back in its seat
    for (const t of TYPES) Object.assign(W.guns[t] || (W.guns[t] = {}), { mag: GUNS[t].cap, magIn: true, chamber: 'live', lock: false, sup: false, slide: 0, bolt: 0, boltRot: 0, boltReady: false, rec: { p: 0, pv: 0, z: 0, zv: 0 } });
    W.cur = W.want = null; W.draw = 0; W.task = null; W.clip = null;
    for (const t of TYPES) { const g = W.guns[t]; if (g.holder) g.holder.visible = false; showParts(g); }
  };
  W.reset();
  W.save = () => Object.fromEntries(TYPES.map(t => { const g = W.guns[t]; return [t, { mag: g.mag, magIn: g.magIn, chamber: g.chamber, lock: g.lock, sup: g.sup }]; }));
  W.load = d => { W.reset(); for (const t of TYPES) if (d?.[t]) { Object.assign(W.guns[t], d[t]); showParts(W.guns[t]); } };
  // the viewmodel, a suppressor per gun, and the pooled effects
  const canMat = viewmodel(psx(new THREE.MeshLambertMaterial({ color: 0x1b1c1f })));
  for (const t of TYPES) gunScene(t).then(sc => {
    const g = W.guns[t], h = g.holder = wrapGun(t, sc), D = GUNS[t];
    h.visible = false; h.traverse(x => { if (x.isMesh) { x.material = viewmodel(psx(x.material.clone())); x.frustumCulled = false; x.renderOrder = 1; } });
    const can = g.can = new THREE.Mesh(new THREE.CylinderGeometry(D.can[1], D.can[1], D.can[0], 16), canMat);
    can.rotation.x = Math.PI / 2; toH(t, D.muzzle + D.can[0] / 2 - .005, D.bore, 0, can.position); h.add(can); showParts(g);   // the save may have been read before the model came
    g.cart = cartridge(t, h.userData.parts[t === 'pistol' ? 'service_pistol_bullet' : 'bolt_action_rifle_7_62_bullet_54mm']);
  });
  const flashLight = new THREE.PointLight(0xffc890, 0, 18, 2); scene.add(flashLight);   // always in the scene: no shader recompiles
  const flashTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#fff8e8'); gr.addColorStop(.25, '#ffc070'); gr.addColorStop(1, 'rgba(255,120,40,0)'); x.fillStyle = gr;
    for (let i = 0; i < 5; i++) { x.save(); x.translate(32, 32); x.rotate(i * 1.2566 + .3); x.fillRect(-3, -32, 6, 32); x.restore(); } x.beginPath(); x.arc(32, 32, 14, 0, 6.3); x.fill(); return new THREE.CanvasTexture(c); })();
  const flashSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); flashSpr.visible = false; scene.add(flashSpr);
  let flashT = 0;
  function muzzleFlash(p, size) { flashLight.position.copy(p); flashLight.intensity = 60 * size; flashSpr.position.copy(p); flashSpr.scale.setScalar(.22 * size); flashSpr.material.rotation = Math.random() * 6; flashSpr.visible = true; flashT = .045; }
  W.remoteFlash = (p, rifle, sup) => { if (!sup) muzzleFlash(p, rifle ? 1.4 : .8); };

  // bullet holes: a fixed pool of small decals, oldest reused
  const holeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.32, 'rgba(10,8,6,1)'); gr.addColorStop(.45, 'rgba(70,62,52,.8)'); gr.addColorStop(1, 'rgba(70,62,52,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  const holeMat = psx(new THREE.MeshLambertMaterial({ map: holeTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  const holeGeo = new THREE.PlaneGeometry(1, 1), holes = [];
  for (let i = 0; i < 96; i++) { const m = new THREE.Mesh(holeGeo, holeMat); m.visible = false; scene.add(m); holes.push(m); }
  let holeI = 0;
  function hole(p, n, cal) {
    const m = holes[holeI++ % holes.length]; m.visible = true; m.scale.setScalar(cal * 3.2);
    m.position.copy(p).addScaledVector(n, .004); m.lookAt(_v3.copy(m.position).add(n)); m.rotateZ(Math.random() * 6);
  }
  // dust / splinters kicked up by an impact
  const PUFF = 8, PN = 14, puffs = [];
  for (let i = 0; i < PUFF; i++) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PN * 3), 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x4a4438, size: .035, transparent: true, depthWrite: false }));
    pts.visible = false; pts.frustumCulled = false; scene.add(pts); puffs.push({ pts, v: new Float32Array(PN * 3), t: 0 });
  }
  let puffI = 0;
  function puff(p, n, wood) {
    const f = puffs[puffI++ % PUFF], a = f.pts.geometry.attributes.position.array; f.t = .7; f.pts.visible = true;
    f.pts.material.color.setHex(wood ? 0x5a4a38 : 0x3e3a32); f.pts.material.opacity = 1;
    for (let i = 0; i < PN; i++) { a[i * 3] = p.x; a[i * 3 + 1] = p.y; a[i * 3 + 2] = p.z; const s = .6 + Math.random() * 2.2;
      f.v[i * 3] = (n.x + (Math.random() - .5) * 1.2) * s; f.v[i * 3 + 1] = (n.y + Math.random() * .8) * s; f.v[i * 3 + 2] = (n.z + (Math.random() - .5) * 1.2) * s; }
  }
  // spent cases: a small pool thrown from the ejection port, ringing when they land
  const cases = [], mouthMat = psx(new THREE.MeshLambertMaterial({ color: 0x050505 }));
  function cartridge(type, src) {   // the scanned round centred with its nose up, and the fired case: the same scan without the bullet (the case ends on a ring of its vertices), its mouth dark
    const live = src.geometry.clone(), [len, r] = type === 'pistol' ? [.0192, .0045] : [.0537, .004]; if (type === 'rifle') live.rotateZ(Math.PI / 2);
    live.center(); live.computeBoundingBox(); const y0 = live.boundingBox.min.y, p = live.attributes.position, ix = live.index.array, keep = [];
    for (let i = 0; i < ix.length; i += 3) if ([0, 1, 2].every(j => p.getY(ix[i + j]) - y0 < len)) keep.push(ix[i], ix[i + 1], ix[i + 2]);
    const spent = live.clone(); spent.setIndex(keep);
    return { live, spent, mat: src.material, mouth: new THREE.CircleGeometry(r, 12).rotateX(-Math.PI / 2).translate(0, y0 + len - .0008, 0) };
  }
  function eject(type, live) {
    const g = W.guns[type]; if (!g.cart) return;
    let c = cases.find(c => !c.alive && c.type === type);
    if (!c) { if (cases.length > 14) c = cases.find(c => c.type === type && c.t > 6); if (!c) { c = { mesh: new THREE.Mesh(g.cart.live, g.cart.mat), mouth: new THREE.Mesh(g.cart.mouth, mouthMat), type }; c.mesh.add(c.mouth); scene.add(c.mesh); cases.push(c); } }
    c.mesh.geometry = live ? g.cart.live : g.cart.spent; c.mouth.visible = !live; c.mesh.rotation.y = Math.random() * 6.28;
    const D = GUNS[type], h = g.holder; h.updateMatrixWorld();
    toH(type, D.eject[0], D.eject[1], D.eject[2], c.mesh.position).applyMatrix4(h.matrixWorld);
    c.v = (c.v || new THREE.Vector3()).set(1.6 + Math.random(), 1.4 + Math.random(), .2).applyQuaternion(h.getWorldQuaternion(_q));   // out to the right and up
    c.spin = 12 + Math.random() * 14; c.alive = true; c.t = 0; c.landed = false; c.mesh.visible = true;
  }

  // ---- projectiles
  const shots = [];
  for (let i = 0; i < 32; i++) shots.push({ alive: false, p: new THREE.Vector3(), v: new THREE.Vector3(), k: 0, m: 0, cal: 0, A: 0, tum: false, mine: true, pen: 0, life: 0, passed: false });
  const wantK = D => RHO * D.cd * Math.PI * D.d * D.d / 4 / (2 * D.m);
  function fire(type, from, dir, mine, slot = -1) {
    const s = shots.find(s => !s.alive) || shots[0], D = GUNS[type];
    s.alive = true; s.p.copy(from); s.v.copy(dir).multiplyScalar(D.v0); s.k = wantK(D); s.m = D.m; s.cal = D.d; s.mine = mine; s.slot = slot; s.pen = 4; s.life = 4; s.passed = false; s.A = Math.PI * D.d * D.d / 4; s.tum = false;
  }
  W.remoteShot = (d) => {   // another player's round: the same flight here, so holes, cracks and impacts match; only the shooter decides hits
    const type = TYPES[d.w]; if (!type) return;
    fire(type, _v.set(d.x, d.y, d.z), _v2.set(d.dx, d.dy, d.dz).normalize(), false, d.s);
  };
  const ray = new THREE.Raycaster(); ray.layers.enableAll(); const _hits = [], _tn = [], _seg = new THREE.Vector3(), _hp = new THREE.Vector3(), _hn = new THREE.Vector3(), _near = [];
  const hit = { t: 1, kind: '', obj: null, slot: -1, part: '', ch: 0 };
  // what a round must spend to get through: k (J per m^3 of path per m^2 of the round's cross-section, so E = k A t) and, for sheets
  // and models drawn as single surfaces, the thickness t (m); else t is measured through the mesh. Calibrated on penetration tests:
  // 9 mm FMJ (~490 J) through ~10 cm of pine, one course of brick stops it; 7.62x54R (~3300 J) through ~80 cm of pine, a log wall,
  // ~8 mm of mild steel, not through a cast concrete wall
  const PEN = { planks: { k: 8e7 }, logs: { k: 8e7 }, litter: { k: 8e7 }, wood: { k: 1e8 }, boards: { k: 8e7, t: .044 }, logwall: { k: 8e7, t: .22 },
    brick: { k: 6e8 }, brickwall: { k: 6e8, t: .25 }, concrete: { k: 1.2e9 }, slab: { k: 1.2e9 },
    steel: { k: 8e9 }, iron: { k: 8e9, t: .0006 }, cladding: { k: 8e9, t: .0007 }, metal: { k: 8e9, t: .003 }, heavy: { k: 8e9, t: .012 },
    box: { k: 8e9, t: .002 }, hull: { k: 3.2e9, t: .002 }, rubber: { k: 8e9, t: .004 }, canvas: { k: 2e7, t: .001 }, chain: { k: 0, t: 0 } };
  const matOf = m => m.userData.mk ??= (k => PEN[k] ? k : '')((m.name || '').split(' ').pop().split('|')[0]);   // world solids are named '<area> <material>|<cell>'
  const _ro = new THREE.Vector3(), _rd = new THREE.Vector3(), _e1 = new THREE.Vector3(), _e2 = new THREE.Vector3();
  function thickness(m, p, d, probe = 1.5) {   // path length to where the round comes out: a ray back from beyond meets the exit faces (they face along the path)
    ray.set(_ro.copy(d).multiplyScalar(probe).add(p), _rd.copy(d).negate()); ray.far = probe; _hits.length = 0; ray.intersectObject(m, false, _hits);
    let t = -1; for (const h of _hits) { const a = probe - h.distance; if (a > .003 && (t < 0 || a < t)) t = a; } return t;   // -1: thicker than the probe
  }
  // nearest thing a segment A -> A+S crosses: ground, tree trunks, buildings, other players
  function trace(A, S, len, mine) {
    hit.t = 1; hit.kind = '';
    for (let s = 0; s <= len; s += .7) {   // ground (sampled, then refined)
      const f = Math.min(1, s / len);
      if (A.y + S.y * f < o.heightAt(A.x + S.x * f, A.z + S.z * f, A.y + S.y * f)) {   // ground at that height: a bunker below the forest floor is open
        let lo = Math.max(0, f - .7 / len), hi = f; for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (A.y + S.y * m < o.heightAt(A.x + S.x * m, A.z + S.z * m, A.y + S.y * m)) hi = m; else lo = m; }
        hit.t = hi; hit.kind = 'ground'; break;
      }
    }
    const L2 = Math.hypot(S.x, S.z) || 1e-6, ux = S.x / L2, uz = S.z / L2;
    for (const c of o.treesNear(A.x + S.x / 2, A.z + S.z / 2, L2 / 2 + 1, _tn)) {   // trunks as vertical cylinders
      if (!c.r) continue; const ox = c.x - A.x, oz = c.z - A.z, tc = ox * ux + oz * uz, px = ox - ux * tc, pz = oz - uz * tc, d2 = px * px + pz * pz;
      if (d2 > c.r * c.r) continue; const tt = (tc - Math.sqrt(c.r * c.r - d2)) / L2;
      if (tt < 0 || tt >= hit.t) continue; const y = A.y + S.y * tt; if (y > o.heightAt(c.x, c.z) + 14) continue;
      hit.t = tt; hit.kind = 'tree'; hit.cx = c.x; hit.cy = null; hit.cz = c.z; hit.ch = 2 * Math.sqrt(c.r * c.r - d2) * len / L2;   // path through the trunk
    }
    for (const c of o.logsNear(A.x + S.x / 2, A.z + S.z / 2, L2 / 2 + 1, _tn)) {   // fallen trunks: a cylinder lying between its two ends
      const nx = c.bx - c.ax, ny = c.by - c.ay, nz = c.bz - c.az, mx = A.x - c.ax, my = A.y - c.ay, mz = A.z - c.az, nn = nx * nx + ny * ny + nz * nz;
      const md = mx * nx + my * ny + mz * nz, nd = S.x * nx + S.y * ny + S.z * nz, a = len * len * nn - nd * nd; if (a < 1e-6) continue;
      const b = nn * (mx * S.x + my * S.y + mz * S.z) - nd * md, q = b * b - a * (nn * (mx * mx + my * my + mz * mz - c.r * c.r) - md * md); if (q < 0) continue;
      const tt = (-b - Math.sqrt(q)) / a, u = (md + tt * nd) / nn; if (tt < 0 || tt >= hit.t || u < 0 || u > 1) continue;
      hit.t = tt; hit.kind = 'tree'; hit.cx = c.ax + nx * u; hit.cy = c.ay + ny * u; hit.cz = c.az + nz * u; hit.ch = 2 * Math.sqrt(q) / a * len;
    }
    _near.length = 0;
    for (const m of o.solids) { const c = m.userData.c; if (!c || m.userData.walkOnly) continue;   // buildings by bounding sphere first (not hidden walking ramps)
      _v3.copy(c).sub(A); const tc = THREE.MathUtils.clamp(_v3.dot(S) / (len * len), 0, 1); if (_v3.addScaledVector(S, -tc).length() < m.userData.r + .2) _near.push(m); }
    if (_near.length) { ray.set(A, _seg.copy(S).divideScalar(len)); ray.far = len * hit.t; _hits.length = 0; ray.intersectObjects(_near, false, _hits);
      if (_hits.length && _hits[0].face) { hit.t = _hits[0].distance / len; hit.kind = 'solid'; hit.obj = _hits[0].object; _hn.copy(_hits[0].face.normal).transformDirection(hit.obj.matrixWorld); } }
    if (mine) for (const a of o.avatars.list.values()) {   // other players: a capsule round the body, parts by height and side
      if (!a.buf.length || a.dead) continue; const ax = a.pos.x - A.x, az = a.pos.z - A.z, tc = THREE.MathUtils.clamp((ax * S.x + az * S.z) / (L2 * L2), 0, 1);
      const px = ax - S.x * tc, pz = az - S.z * tc; if (px * px + pz * pz > .26 * .26 || tc >= hit.t) continue;
      const y = A.y + S.y * tc - a.pos.y; if (y < 0 || y > a.eye + .12) continue;
      const yaw = a.root.rotation.y - Math.PI, sx = -(px) * Math.cos(yaw) + (pz) * Math.sin(yaw);   // side offset of the hit from the body's centre line
      hit.t = tc; hit.kind = 'player'; hit.slot = a.slot; hit.part = partAt(y, sx, a.eye);
    }
    return hit.kind !== '';
  }
  function updateShots(dt) {
    for (const s of shots) {
      if (!s.alive) continue;
      let left = dt; s.life -= dt; if (s.life < 0 || Math.abs(s.p.x) > 650 || Math.abs(s.p.z) > 650) { s.alive = false; continue; }
      while (left > 0 && s.alive) {
        const sp = s.v.length(), h = Math.min(left, 4 / Math.max(sp, 1)); left -= h;
        // drag acts on the speed through the air (the wind moves the air), gravity pulls down
        _v.set(s.v.x - WIND.x, s.v.y, s.v.z - WIND.z); const ar = _v.length();
        s.v.addScaledVector(_v, -s.k * ar * h); s.v.y -= G * h;
        _seg.copy(s.v).multiplyScalar(h); const len = _seg.length(), S = _v2.copy(_seg);
        if (!s.mine && !s.passed) {   // someone else's round going past: a supersonic crack within a few metres
          camera.getWorldPosition(_v3); _v3.sub(s.p); const tc = THREE.MathUtils.clamp(_v3.dot(S) / (len * len), 0, 1);
          if (_v3.addScaledVector(S, -tc).length() < 30 && sp > 338) { s.passed = true; audio.mech('snap', s.p); }   // the shock cone reaches well off the line
        }
        if (trace(s.p, S, len, s.mine)) {
          _hp.copy(s.p).addScaledVector(S, hit.t); const E = .5 * s.m * s.v.lengthSq();
          if (hit.kind === 'player') { o.onHitPlayer(hit.slot, hit.part, 2.6 * Math.sqrt(E)); s.alive = false; break; }
          if (hit.kind === 'ground') { const e = .5; _hn.set(o.heightAt(_hp.x - e, _hp.z) - o.heightAt(_hp.x + e, _hp.z), 2 * e, o.heightAt(_hp.x, _hp.z - e) - o.heightAt(_hp.x, _hp.z + e)).normalize(); }
          else if (hit.kind === 'tree') _hn.set(_hp.x - hit.cx, hit.cy === null ? 0 : _hp.y - hit.cy, _hp.z - hit.cz).normalize();
          if (_hn.dot(s.v) > 0) _hn.negate();
          if (hit.kind === 'solid' && matOf(hit.obj) === 'chain') { s.p.copy(_hp).addScaledVector(_e1.copy(s.v).normalize(), .01); continue; }   // chain-link: through the mesh
          hole(_hp, _hn, s.cal); puff(_hp, _hn, hit.kind !== 'ground');
          if (hit.kind === 'solid') o.onSolidHit?.(hit.obj, E);   // player-built pieces wear down (build.js)
          camera.getWorldPosition(_v3); if (_v3.distanceTo(_hp) < 40) audio.mech('hit', _hp, -_v3.distanceTo(_hp) * .4);
          // through it if the round has the energy for the path (slower, tumbling after anything solid, turned a little)
          if ((hit.kind === 'solid' || hit.kind === 'tree') && s.pen-- > 0) {
            const dir = _e1.copy(s.v).normalize(), mk = hit.kind === 'tree' ? 'wood' : matOf(hit.obj), M = PEN[mk];
            const t = !M ? -1 : hit.kind === 'tree' ? hit.ch : M.t ?? thickness(hit.obj, _hp, dir);
            const C = t < 0 ? Infinity : M.k * s.A * t * (M.k > 1e9 ? Math.min(1, t / .005) ** .6 : 1);   // thin plates shear out a plug: cheaper per mm
            if (C < E * .97) {
              const f = Math.sqrt(1 - C / E), r = Math.sin(_hp.x * 12.9898 + _hp.y * 78.233 + _hp.z * 37.719) * 43758.5453, a = (1 - f) * .14 * (r - Math.floor(r)), b = r * 7.1;
              _e2.set(dir.z, 0, -dir.x); if (_e2.lengthSq() < 1e-6) _e2.set(1, 0, 0); _e2.normalize(); _ro.crossVectors(dir, _e2);   // turned by a seeded amount: the same on every client
              s.v.copy(dir).addScaledVector(_e2, Math.cos(b) * a).addScaledVector(_ro, Math.sin(b) * a).normalize().multiplyScalar(f * s.v.length());
              s.p.copy(_hp).addScaledVector(dir, t + .004);
              hole(_v3.copy(_hp).addScaledVector(dir, t), dir, s.cal * (s.tum ? 2.4 : 1.6)); puff(_v3, dir, mk !== 'concrete' && mk !== 'brick');   // the exit tears wider
              if (!s.tum && M.k * t > 2e6) { s.tum = true; s.A *= 2.5; s.k *= 3; }   // anything thicker than a board sets it tumbling
              continue;
            }
          }
          s.alive = false; break;
        }
        s.p.add(S);
      }
    }
  }

  // ---- the gun in hand
  const D = () => GUNS[W.cur], g = () => W.guns[W.cur];
  W.ready = () => W.cur && W.draw > .98 && !W.task && g().holder;
  function canFire(gn, type) { return gn.chamber === 'live' && !gn.lock && (type === 'pistol' ? gn.slide < .05 : gn.bolt < .02 && gn.boltRot < .02); }
  function pull() {
    const type = W.cur, gn = g(), Dd = D();
    if (!W.ready()) return;
    if (!canFire(gn, type)) { audio.mech('dry'); return; }
    gn.chamber = 'case';
    const h = gn.holder; h.updateMatrixWorld();
    const muz = toH(type, Dd.muzzle + (gn.sup ? Dd.can[0] : 0), Dd.bore, 0, _v).applyMatrix4(h.matrixWorld);
    // bore direction, raised by the zero angle above the sight line
    h.getWorldQuaternion(_q); const fwd = _v2.set(0, 0, -1).applyQuaternion(_q);
    fwd.addScaledVector(_v3.set(0, 1, 0).applyQuaternion(_q), zeroAngle(Dd)).normalize();
    fire(type, muz, fwd, true);
    o.onShot({ w: gunIndex(type), sup: gn.sup ? 1 : 0, x: muz.x, y: muz.y, z: muz.z, dx: fwd.x, dy: fwd.y, dz: fwd.z });
    audio.shot(type === 'rifle', gn.sup);
    if (!gn.sup) muzzleFlash(muz, type === 'rifle' ? 1.4 : .8);
    // recoil: the gun rises and kicks back, the view follows part of it
    const k = Dd.kick * (1 + .6 * (1 - body.arms())) * (W.aim > .5 ? .8 : 1);
    gn.rec.pv += k * (.8 + Math.random() * .4); gn.rec.zv += Dd.back * 14;
    o.kick(k * .0045, (Math.random() - .5) * k * .0018);
    if (type === 'pistol') {   // short recoil: the slide runs back, throws the case, strips the next round, or locks open on empty
      gn.slide = 1; eject(type, false);
      if (gn.mag > 0) { gn.mag--; gn.chamber = 'live'; } else { gn.chamber = null; gn.lock = gn.magIn; }   // the follower trips the slide stop
    } else gn.boltReady = true;   // the bolt must be worked
    o.haptic?.(type === 'rifle' ? 1 : .7, type === 'rifle' ? 70 : 45);
  }
  // bolt / slide travel state machine shared by PC animations and VR hands (0 closed .. 1 fully back)
  function boltTo(gn, type, rot, travel) {
    const wasBack = gn.bolt > .97;
    if (type === 'rifle') { if (rot > .5 && gn.boltRot <= .5) audio.mech('boltUp'); gn.boltRot = rot; }
    gn.bolt = travel;
    if (!wasBack && travel > .97) {   // fully back: extract and throw what is in the chamber
      if (type === 'rifle') audio.mech('boltBack');
      if (gn.chamber) { eject(type, gn.chamber === 'live'); if (gn.chamber === 'live' && type === 'rifle') o.inv.addRounds(1); gn.chamber = null; }
      gn.boltReady = false; gn.back = true;
    }
    if (gn.back && travel < .03 && (type === 'pistol' || rot < .5)) {   // home again: the next round is chambered
      gn.back = false; if (!gn.chamber && gn.mag > 0) { gn.mag--; gn.chamber = 'live'; }
      audio.mech(type === 'rifle' ? 'boltFwd' : 'slide');
      if (type === 'pistol') gn.lock = false;
    }
  }
  // a timed action (PC): steps of [time, fn] run in order
  function task(steps) { W.task = { t: 0, steps, i: 0 }; }
  function runTask(dt) {
    const T = W.task; if (!T) return; T.t += dt;
    while (T.i < T.steps.length && T.t >= T.steps[T.i][0]) T.steps[T.i++][1]();
    if (T.i >= T.steps.length) { W.task = null; T.end?.(); } else if (T.anim) T.anim(T.t);
  }
  function cycleBolt() {   // PC: work the bolt (lift, back, forward, down)
    const gn = W.guns.rifle; if (W.cur !== 'rifle' || W.task) return;
    task([[0, () => {}], [.85, () => {}]]);
    W.task.anim = t => { const u = t / .85; const rot = u < .15 ? u / .15 : u > .85 ? (1 - u) / .15 : 1, tr = u < .15 ? 0 : u < .45 ? (u - .15) / .3 : u < .55 ? 1 : u < .85 ? 1 - (u - .55) / .3 : 0; boltTo(gn, 'rifle', rot, tr); };   // a beat fully back: the case is thrown
    W.task.steps[1][1] = () => boltTo(gn, 'rifle', 0, 0);
  }
  W.reload = () => {
    if (!W.ready()) return;
    const gn = g(), type = W.cur;
    if (type === 'pistol') {
      const best = o.inv.bestMag();
      if (best <= 0) { o.msg('No loaded magazines'); return; }
      if (gn.magIn && gn.mag >= best) { o.msg('This magazine is the fullest'); return; }
      const mag = gn.holder.userData.parts.service_pistol_magazine_loaded;
      if (!o.renderer.xr.isPresenting && CLIPS.reload) {   // PC: the captured reload (empty: the slide released at the end)
        const name = gn.lock ? 'reloadEmpty' : 'reload', c = CLIPS[name], q0 = mag.quaternion.clone(), seat = mag.position.clone();
        task([[.3, () => audio.mech('magOut')], [.47, () => { if (gn.magIn) o.inv.putMag(gn.mag); gn.mag = 0; gn.magIn = false; audio.mech('cloth'); }],
          [1.12, () => { gn.mag = Math.max(0, o.inv.takeMag()); gn.magIn = true; audio.mech('magIn'); }],
          ...(gn.lock ? [[1.31, () => { gn.lock = false; gn.slide = 0; gn.mag--; gn.chamber = 'live'; audio.mech('slide'); }]] : []), [c.dur, () => {}]]);
        W.task.anim = t => { const P = W.clip = clipAt(name, t);   // the old magazine drops away, the new one comes up from the belt in the left hand
          mag.visible = t < .47 || t > .57; mag.position.copy(P.m.p).applyQuaternion(_cb.copy(MAG_ROT).invert()).add(seat);
          mag.quaternion.copy(MAG_ROT).invert().multiply(P.m.q).multiply(MAG_ROT).multiply(q0); };
        W.task.end = () => { W.clip = null; mag.visible = true; mag.position.copy(seat); mag.quaternion.copy(q0); };
        return;
      }
      task([[0, () => audio.mech('magOut')], [.45, () => { mag.visible = false; if (gn.magIn) o.inv.putMag(gn.mag); gn.mag = 0; gn.magIn = false; audio.mech('cloth'); }],
        [1.3, () => { mag.visible = true; gn.mag = Math.max(0, o.inv.takeMag()); gn.magIn = true; audio.mech('magIn'); }],
        [gn.lock ? 1.75 : 1.55, () => { if (gn.lock) { gn.lock = false; gn.slide = 0; gn.mag--; gn.chamber = 'live'; audio.mech('slide'); } }]]);
      W.task.anim = t => { mag.position.y = -.004 - (t < .45 ? t / .45 : t < 1.3 ? 1 : Math.max(0, 1 - (t - 1.3) / .25)) * .12; };
      W.task.end = () => { mag.position.y = -.004; };
    } else {
      if (gn.mag >= 5 || !o.inv.rounds()) { o.msg(gn.mag >= 5 ? 'Magazine full' : 'No rifle rounds'); return; }
      const clip = gn.mag === 0 && o.inv.rounds() >= 5, n = clip ? 1 : Math.min(5 - gn.mag, o.inv.rounds()), steps = [];
      steps.push([0, () => {}], [.4, () => boltTo(gn, 'rifle', 1, 1)]);
      let t = .55;
      if (clip) { steps.push([t + .9, () => { gn.mag = o.inv.useRounds(5); audio.mech('clip'); }]); t += 1.3; }
      else for (let i = 0; i < n; i++) { steps.push([t + .45, () => { if (gn.mag < 5 && o.inv.useRounds(1)) { gn.mag++; audio.mech('round'); } }]); t += .55; }
      steps.push([t + .4, () => boltTo(gn, 'rifle', 0, 0)]);
      task(steps);
      W.task.anim = tt => { if (tt < .4) boltTo(gn, 'rifle', Math.min(1, tt / .12), Math.max(0, (tt - .12) / .28)); else if (tt > t) { const u = Math.min(1, (tt - t) / .4); boltTo(gn, 'rifle', u > .7 ? 1 - (u - .7) / .3 : 1, Math.max(0, 1 - u / .7)); } };
    }
  };
  W.suppressor = () => {
    if (!W.ready()) return; const gn = g();
    task([[0, () => audio.mech('can')], [6, () => { gn.sup = !gn.sup; gn.can.visible = gn.sup; o.msg(gn.sup ? 'Suppressor on' : 'Suppressor off'); }]]);
  };
  W.check = () => {   // feel the magazine / look in the action: an estimate, not a number
    if (!W.ready()) return; const gn = g(), cap = D().cap, f = gn.mag / cap;
    o.msg(`${f === 0 ? 'Empty' : f < .3 ? 'Almost empty' : f < .7 ? 'About half' : f < 1 ? 'Nearly full' : 'Full'}${gn.chamber === 'live' ? ', one in the chamber' : ''} · ${W.cur === 'pistol' ? o.inv.spareMags() + ' spare magazines' : o.inv.rounds() + ' rifle rounds'}`);
  };
  const full = () => { const c = o.carrying?.(); if (c) o.msg(`Your hands are full: put down the ${(ITEMS[c.id].s || ITEMS[c.id].n).toLowerCase()} first`); return !!c; };
  W.select = type => { if (W.task || full()) return; W.want = W.cur === type ? null : type; };
  W.trigger = down => { if (down && !W.trig) pull(); if (!down && W.trig && W.cur === 'rifle' && W.guns.rifle.boltReady && !o.renderer.xr.isPresenting) cycleBolt(); W.trig = down; };
  W.carried = () => .95 + 4.6;   // both guns (magazines and rounds weigh in the inventory)
  W.flags = () => (W.cur === 'pistol' ? 4 : W.cur === 'rifle' ? 8 : 0) | (W.aim > .5 ? 16 : 0);

  // ---- per frame
  const look = { yaw: 0, pitch: 0, vy: 0, vp: 0 }, hipV = new THREE.Vector3(), adsV = new THREE.Vector3();
  W.update = (dt, xr, P) => {
    updateShots(dt);
    if (flashT > 0) { flashT -= dt; if (flashT <= 0) { flashLight.intensity = 0; flashSpr.visible = false; } }
    for (const f of puffs) { if (f.t <= 0) continue; f.t -= dt; const a = f.pts.geometry.attributes.position.array;
      for (let i = 0; i < a.length; i++) { a[i] += f.v[i] * dt; if (i % 3 === 1) f.v[i] -= 3 * dt; } f.pts.geometry.attributes.position.needsUpdate = true; f.pts.material.opacity = f.t / .7; if (f.t <= 0) f.pts.visible = false; }
    for (const c of cases) { if (!c.alive) continue; c.t += dt; if (c.landed) { if (c.t > 60) { c.alive = false; c.mesh.visible = false; } continue; }
      c.v.y -= G * dt; c.mesh.position.addScaledVector(c.v, dt); c.mesh.rotation.x += c.spin * dt; c.mesh.rotation.z += c.spin * .7 * dt;
      const fy = o.floorY(c.mesh.position.x, c.mesh.position.z, c.mesh.position.y + .5);
      if (c.mesh.position.y < fy + .006) { c.mesh.position.y = fy + .006; c.mesh.rotation.x = 0; c.mesh.rotation.z = Math.PI / 2; c.landed = true; c.t = 0;
        camera.getWorldPosition(_v3); const d = _v3.distanceTo(c.mesh.position); if (d < 15) audio.mech('tink', c.mesh.position, -d); } }
    // draw / holster: the gun comes up from below (PC) or out of the holster (VR); away while both hands carry something
    if (W.want && o.carrying?.() && !W.task) W.want = null;
    if (W.want !== W.cur) { W.draw -= dt / .35; if (W.draw <= 0) { W.draw = 0; if (W.cur) g().holder && (g().holder.visible = false); W.cur = W.want; if (W.cur) audio.mech('cloth'); } }
    else if (W.cur) W.draw = Math.min(1, W.draw + dt / (W.cur === 'rifle' ? 1.1 : .6));
    runTask(dt);
    if (!W.cur) return;
    const gn = g(), Dd = D(), h = gn.holder; if (!h) return;
    h.visible = true;
    if (W.hand) { W.hand.mount(h, W.cur); W.hand.trigger(Math.max(W.trigV, W.trig ? 1 : 0)); }   // the right hand on its grip, index on the trigger
    // slide returns under its spring, unless locked open
    if (W.cur === 'pistol' && !W.grabSlide) { if (gn.lock) gn.slide = Math.min(1, gn.slide + dt * 20); else if (gn.slide > 0) { gn.slide = Math.max(0, gn.slide - dt / Dd.cyc * 2); } }
    const parts = h.userData.parts;
    if (W.cur === 'pistol') { parts.service_pistol_slide_a.position.x = .03 - gn.slide * Dd.travel; parts.service_pistol_trigger_a.rotation.z = -W.trigV * .25; }
    else { parts.bolt_action_rifle_7_62_bolt_a.rotation.x = -gn.boltRot * Math.PI / 2; for (const n of ['bolt_action_rifle_7_62_bolt_a', 'bolt_action_rifle_7_62_bolt_b']) parts[n].position.x = -.237 - gn.bolt * Dd.travel; }
    // recoil spring (sub-stepped: stiff)
    const r = gn.rec; for (let i = 0; i < 4; i++) { const h4 = dt / 4; r.pv += (-160 * r.p - 22 * r.pv) * h4; r.p += r.pv * h4; r.zv += (-420 * r.z - 36 * r.zv) * h4; r.z += r.zv * h4; }
    if (xr) return;   // VR places the gun from the hand (xrHands)
    // PC viewmodel: hip or aimed, weighted lag behind the view, breathing and heartbeat sway
    if (h.parent !== camera) camera.add(h);
    W.aim += ((W.aiming && W.ready() ? 1 : 0) - W.aim) * Math.min(1, dt / (W.cur === 'rifle' ? .12 : .08));
    hipV.fromArray(Dd.hip);
    if (W.cur === 'pistol') adsV.set(0, 0, -Dd.ads).sub(toH('pistol', Dd.rear, Dd.sight, 0, _v));
    else adsV.copy(toH('rifle', Dd.eye, Dd.sight, 0, _v)).negate();
    h.position.lerpVectors(hipV, adsV, W.aim * W.aim * (3 - 2 * W.aim));
    const dy = P.yaw - look.yaw, dp = P.pitch - look.pitch; look.yaw = P.yaw; look.pitch = P.pitch;
    const lag = Dd.kg / 4.6 * .9;
    look.vy += (THREE.MathUtils.clamp(dy / Math.max(dt, 1e-3), -6, 6) * lag * .02 - look.vy) * Math.min(1, dt * 10);
    look.vp += (THREE.MathUtils.clamp(dp / Math.max(dt, 1e-3), -6, 6) * lag * .02 - look.vp) * Math.min(1, dt * 10);
    const sw = body.sway(performance.now() / 1000, Dd.kg), still = W.aim > .5 ? 1 : 2.5, bob = P.moving ? Math.sin(P.bob * 2) : 0;
    _e.set(r.p * .02 + sw.pitch * still - look.vp + bob * .01 * (1 - W.aim * .7), sw.yaw * still - look.vy, (1 - W.aim) * -.06 + (P.moving ? Math.sin(P.bob) * .01 : 0));
    h.rotation.copy(_e);
    h.position.z += r.z; h.position.y += -(1 - W.draw) * .35 + bob * .006 * (1 - W.aim * .6); h.position.x += P.moving ? Math.sin(P.bob) * .008 * (1 - W.aim) : 0;
    h.rotation.x -= (1 - W.draw) * 1.1;
    if (W.clip && W.task) { h.position.add(_v.copy(W.clip.g.p).applyQuaternion(h.quaternion)); h.quaternion.multiply(W.clip.g.q); }   // the captured reload moves the gun
    if (W.cur === 'rifle' && W.aim > .92) h.visible = false;   // the eye is at the scope: the 3.5x picture replaces the gun
  };
  W.scoped = () => W.cur === 'rifle' && W.aim > .92;

  // ---- VR: holsters, hands, magazines, clips, bolt and slide by hand
  const X = { hand: {}, pouch: null, holdT: 0, grab: null, s0: new THREE.Vector3(), t0: 0 };   // VR hand state
  W.xrConnect = (side, grip, ray) => { X.hand[side] = { grip, ray }; };
  W.leftBusy = () => !!X.grab;   // the left hand is working the gun or holds a magazine / clip
  const clipMesh = (() => { const grp = new THREE.Group(); gunScene('rifle').then(sc => { let b; sc.traverse(o2 => { if (o2.name === 'bolt_action_rifle_7_62_bullet_54mm') b = o2; });
    for (let i = 0; i < 5; i++) { const m = b.clone(); m.rotation.set(0, 0, Math.PI / 2); m.position.set(0, 0, (i - 2) * .0125); grp.add(m); }
    const strip = new THREE.Mesh(new THREE.BoxGeometry(.012, .004, .065), canMat); strip.position.y = -.04; grp.add(strip); }); return grp; })();
  let magMesh = null;
  const _r = new THREE.Vector3(), _hip = new THREE.Vector3(), _back = new THREE.Vector3(), _pt = new THREE.Vector3();
  const pt = (type, h, p) => toH(type, p[0], p[1], p[2] || 0, _pt).applyMatrix4(h.matrixWorld);
  W.xrHands = (dt, gp, busy = {}) => {   // busy.right / busy.left: that hand holds something else (the flashlight)
    const R = X.hand.right, L = X.hand.left; if (!R) return;
    R.grip.getWorldPosition(_v); camera.getWorldPosition(_v2); camera.getWorldDirection(_v3); _v3.y = 0; _v3.normalize();
    _r.set(-_v3.z, 0, _v3.x);
    _hip.copy(_v2).addScaledVector(_r, .22); _hip.y -= .78;                               // right hip holster
    _back.copy(_v2).addScaledVector(_r, .12).addScaledVector(_v3, -.18); _back.y -= .08;   // rifle slung on the back, reached over the right shoulder
    // right grip: draw from / return to the holster or the back
    if (gp.edge('right', 1) && !busy.right) {
      if (W.cur) { if (_v.distanceTo(W.cur === 'pistol' ? _hip : _back) < .28) { if (g().holder) g().holder.visible = false; W.cur = W.want = null; W.draw = 0; audio.mech('cloth');
        if (['slide', 'bolt', 'can'].includes(X.grab)) { X.grab = null; W.grabSlide = false; } } }   // the left hand was working it
      else if (_v.distanceTo(_hip) < .25) { if (!full()) { W.cur = W.want = 'pistol'; W.draw = 1; audio.mech('cloth'); } }
      else if (_v.distanceTo(_back) < .3) { if (!full()) { W.cur = W.want = 'rifle'; W.draw = 1; audio.mech('cloth'); } }
    }
    W.trigV = gp.value('right', 0);
    const gn = W.cur && g(), h = gn?.holder;
    if (h) {
      if (h.parent !== scene) scene.add(h);
      // the barrel follows the controller's pointing ray (aim exactly where you point), the gun's grip centre sits in the
      // middle of the fist (grip space origin) and the gloved hand is mounted on the grip (hands.js); recoil rotates
      // it up and back in the hand
      R.ray.getWorldQuaternion(h.quaternion); R.grip.getWorldPosition(h.position);
      h.rotateX(gn.rec.p * .02); h.translateZ(gn.rec.z); h.updateMatrixWorld();
      W.trigger(W.trigV > .85);
      if (W.cur === 'pistol') {
        if (gp.edge('right', 4) && gn.magIn) {   // A: magazine release, it goes into the dump pouch
          o.inv.putMag(gn.mag); gn.mag = 0; gn.magIn = false; h.userData.parts.service_pistol_magazine_loaded.visible = false; audio.mech('magOut');
        }
        if (gp.edge('right', 5) && gn.lock && gn.mag > 0) { gn.lock = false; gn.mag--; gn.chamber = 'live'; audio.mech('slide'); }   // B: slide release
      }
    }
    if (!L) return;
    L.grip.getWorldPosition(_v);
    if (gp.edge('left', 1) && !busy.left) {   // left grip: bolt, slide, suppressor, or a magazine / clip from the belt
      const low = _v.y < _v2.y - .35;
      if (W.cur === 'rifle' && h && _v.distanceTo(pt('rifle', h, GUNS.rifle.bolt)) < .1) { X.grab = 'bolt'; X.s0.copy(_v); X.t0 = gn.boltRot * .15 + gn.bolt * .85; }
      else if (W.cur === 'pistol' && h && _v.distanceTo(pt('pistol', h, GUNS.pistol.rack)) < .09) { X.grab = 'slide'; X.s0.copy(_v); W.grabSlide = true; }
      else if (h && _v.distanceTo(pt(W.cur, h, [D().muzzle + .03, D().bore])) < .09) { X.grab = 'can'; X.holdT = 0; audio.mech('can'); }
      else if (low && W.cur === 'pistol' && h && o.inv.bestMag() > 0) {
        X.pouch = o.inv.takeMag();
        magMesh ??= h.userData.parts.service_pistol_magazine_loaded.clone();
        magMesh.visible = true; magMesh.position.set(0, -.01, -.04); magMesh.rotation.set(0, Math.PI / 2, 0); L.grip.add(magMesh); X.grab = 'mag'; audio.mech('cloth');
      } else if (low && W.cur === 'rifle' && o.inv.rounds() > 0) { clipMesh.position.set(0, 0, -.04); L.grip.add(clipMesh); X.grab = 'clip'; audio.mech('cloth'); }
    }
    if (X.grab && h) {
      h.getWorldQuaternion(_q); const fwd = _v3.set(0, 0, -1).applyQuaternion(_q), pull = _v2.copy(X.s0).sub(_v).dot(fwd);
      if (X.grab === 'bolt') { const u = THREE.MathUtils.clamp(X.t0 + pull / .11, 0, 1); boltTo(gn, 'rifle', Math.min(1, u / .15), Math.max(0, (u - .15) / .85)); }
      else if (X.grab === 'slide') { gn.slide = THREE.MathUtils.clamp(pull / GUNS.pistol.travel, 0, 1); boltTo(gn, 'pistol', 0, gn.slide); if (gn.slide > .97) gn.lock = false; }
      else if (X.grab === 'can' && (X.holdT += dt) > 6) { gn.sup = !gn.sup; gn.can.visible = gn.sup; X.grab = null; }
      else if (X.grab === 'mag' && !gn.magIn && _v.distanceTo(pt('pistol', h, GUNS.pistol.well)) < .07) {   // magazine top at the well: it seats
        gn.mag = X.pouch; gn.magIn = true; X.pouch = null; L.grip.remove(magMesh); X.grab = null; h.userData.parts.service_pistol_magazine_loaded.visible = true; audio.mech('magIn');
      } else if (X.grab === 'clip' && gn.bolt > .9 && _v.distanceTo(pt('rifle', h, GUNS.rifle.well)) < .08) {   // clip over the open action: rounds stripped into the magazine
        const n = o.inv.useRounds(5 - gn.mag); gn.mag += n; L.grip.remove(clipMesh); X.grab = null; audio.mech(n === 5 ? 'clip' : 'round');
      }
    }
    if (X.grab && gp.value('left', 1) < .5) {   // let go
      if (X.grab === 'slide') { W.grabSlide = false; if (W.cur === 'pistol') boltTo(gn, 'pistol', 0, 0); }   // the gun may be gone meanwhile (you died)
      if (X.grab === 'bolt' && W.cur === 'rifle' && gn.bolt < .1) boltTo(gn, 'rifle', 0, 0);
      if (X.grab === 'mag') { o.inv.putMag(X.pouch); X.pouch = null; L.grip.remove(magMesh); }
      if (X.grab === 'clip') L.grip.remove(clipMesh);
      X.grab = null;
    }
  };
  W.xrEnd = () => { for (const t of TYPES) { const h = W.guns[t].holder; if (h && h.parent !== camera) { h.removeFromParent(); } } };
  return W;
}
export { PARTS };
