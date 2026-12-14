// Gloved hands: the WebXR generic hand models (MIT, @webxr-input-profiles/assets, ASSETS.md), rigged, posed in code.
// One fixed frame per hand, the WebXR grip space (spec): origin in the middle of the curled fingers, -z along what the
// fist holds from the little finger to the thumb, the left palm facing +x, the right palm -x, the arm leaving roughly
// toward +y. The hand mesh never moves in this frame (in VR it is where the real hand is on the controller); only the
// fingers change. What is held is placed INTO the frame: its grip axis on -z, its grip centre at the origin.
// The rig's joints are all siblings under one parent, so a finger is bent as a chain: every joint past a knuckle
// turns about that knuckle.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const FINGERS = ['index', 'middle', 'ring', 'pinky'];
const SEG = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];
const SKIN = .011;    // finger half-thickness: the joints sit this far out from what they hold
const OBLIQUE = .3;   // a power grip lies across the palm at a slant: the little-finger end nearer the wrist (~17 deg)
const _q = new THREE.Quaternion(), _o = new THREE.Vector3(), _v = new THREE.Vector3();

// turn every joint in `chain` from index k on about the axis through chain[k]
function bend(chain, k, axis, a) {
  if (!a) return;
  _q.setFromAxisAngle(axis, a); _o.copy(chain[k].position);
  for (let i = k + 1; i < chain.length; i++) chain[i].position.sub(_o).applyQuaternion(_q).add(_o);
  for (let i = k; i < chain.length; i++) chain[i].quaternion.premultiply(_q);
}

// the open hand's frame from its bind pose: across = little finger -> index knuckles, palm = out of the palm (the
// thumb side: the bind fingers are nearly straight, so the thumb, which rests palmward, decides the sign), along =
// knuckles -> fingertips, X = hinge axis (turning about it takes the fingers toward the palm), C0 = where the held
// thing's axis runs under the middle finger, rod = that axis' direction (slanted by OBLIQUE)
function handFrame(J) {
  const P = n => J[n].position.clone();
  const across = P('index-finger-phalanx-proximal').sub(P('pinky-finger-phalanx-proximal')).normalize();
  const tipDir = P('middle-finger-tip').sub(P('middle-finger-phalanx-proximal'));
  const palm = new THREE.Vector3().crossVectors(tipDir, across).normalize();
  if (palm.dot(P('thumb-tip').sub(P('middle-finger-metacarpal'))) < 0) palm.negate();
  const along = new THREE.Vector3().crossVectors(across, palm).normalize(); if (along.dot(tipDir) < 0) along.negate();
  const X = new THREE.Vector3().crossVectors(along, palm).normalize();
  const K = P('middle-finger-phalanx-proximal'), C0 = K.clone().addScaledVector(palm, .024).addScaledVector(along, -.016);
  const rod = across.clone().addScaledVector(along, Math.tan(OBLIQUE)).normalize();
  // the axis point beside a joint: the rod line at that joint's position across the hand
  const centre = (p, out) => out.copy(C0).addScaledVector(rod, _v.copy(p).sub(C0).dot(across) / rod.dot(across));
  return { across, palm, along, X, C0, rod, centre };
}

// curl a finger chain from joint k0 round the held thing: each joint's far neighbour lands on its surface (radius
// r + skin about the rod), as far round in the curl direction as the segment reaches; a joint still further out
// turns straight in. sgn -1 wraps the thumb the other way.
const _c = new THREE.Vector3(), _d = new THREE.Vector3();
function wrap(F, c, k0, sgn, r) {
  const R = r + SKIN;
  const flat = v => { F.centre(v, _c); _d.copy(v).sub(_c); _d.addScaledVector(F.across, -_d.dot(F.across)); return [_d.dot(F.along), _d.dot(F.palm)]; };
  for (let k = k0; k < c.length - 1; k++) {
    const [pa, pn] = flat(c[k].position), d = Math.hypot(pa, pn), L = c[k + 1].position.distanceTo(c[k].position);
    let qa, qn;
    const x = (d * d + R * R - L * L) / (2 * d), h2 = R * R - x * x;
    if (h2 > 0) {   // the two surface points one segment away: take the one further round the curl
      const ua = pa / d, un = pn / d, h = Math.sqrt(h2), base = Math.atan2(pn, pa);
      const c1 = [x * ua - h * un, x * un + h * ua], c2 = [x * ua + h * un, x * un - h * ua];
      const adv = q => { const t = Math.atan2(q[1], q[0]) - base; return sgn * Math.atan2(Math.sin(t), Math.cos(t)); };
      [qa, qn] = adv(c1) > adv(c2) ? c1 : c2;
    } else { qa = pa - pa / d * L; qn = pn - pn / d * L; }
    const [na, nn] = flat(c[k + 1].position), cur = Math.atan2(nn - pn, na - pa), des = Math.atan2(qn - pn, qa - pa);
    bend(c, k, F.X, des - cur);
  }
}
const curlBy = (F, c, a) => a.forEach((t, i) => bend(c, i + 1, F.X, t));

// --- what the hands hold, in the holder's own frame (guns: weapons.js holder, barrel -z, origin = the grip under
// the middle finger). A = the grip axis toward the index finger, N = from the right palm into the grip (the left
// hand mirrors x), trig = the trigger face. Measured on the models: the pistol grip is raked 16 deg, the palm flat on
// its right panel; the rifle's straight wrist is taken with the fist slanting across it (55 deg), palm on its right,
// so the forearm runs back and a little down along the stock. Checked: forearm and thumb directions in the gun's frame.
export const HELD = {
  pistol: { r: .016, A: [0, .96, -.27], N: [-1, 0, 0], trig: [0, .032, -.062] },
  rifle: { r: .019, A: [0, .82, -.57], N: [-1, 0, 0], trig: [0, -.012, -.058] },
};
// holder frame -> grip frame of a hand: the grip axis onto -z, the palm side onto the palm, the grip centre at the origin
const _held = {};
export function heldInGrip(kind, side) {
  const key = kind + side; if (_held[key]) return _held[key];
  const D = HELD[kind], m = side === 'left' ? -1 : 1;
  const A = new THREE.Vector3(...D.A).normalize(), N = new THREE.Vector3(D.N[0] * m, D.N[1], D.N[2]); N.addScaledVector(A, -N.dot(A)).normalize();
  const palmG = new THREE.Vector3(side === 'left' ? 1 : -1, 0, 0), zG = new THREE.Vector3(0, 0, -1);
  const mh = new THREE.Matrix4().makeBasis(A, N, new THREE.Vector3().crossVectors(A, N));
  const mg = new THREE.Matrix4().makeBasis(zG, palmG, new THREE.Vector3().crossVectors(zG, palmG));
  return _held[key] = { q: new THREE.Quaternion().setFromRotationMatrix(mg.multiply(mh.transpose())), p: new THREE.Vector3() };
}

// finger recipes: r = radius of what the fingers close round; idx = how the index finger sits: 'wrap' (round it,
// default), 'trigger' (pad on HELD[kind].trig, curling through 9 mm when pulled), or [rest r, pulled r] (on the
// controller: loose, closing with the real trigger); thumb = wrap radius of the thumb (default r); dev = the wrist's
// bend toward the little finger
const POSES = {
  rest: { r: .022, idx: [.045, .02], thumb: .03, dev: .2 },     // empty: a loose fist round the controller's handle
  torch: { r: .021, thumb: .026, dev: .3 },                                 // round the flashlight body, thumb over the top
  pistol: { r: HELD.pistol.r, idx: 'trigger', kind: 'pistol', dev: .25 },
  rifle: { r: HELD.rifle.r, idx: 'trigger', kind: 'rifle', dev: .35 },
};

const loader = new GLTFLoader(), tpl = {};
const loadSide = side => tpl[side] ??= loader.loadAsync(`assets/models/hand_${side}.glb`).then(g => g.scene);

// one gloved hand: H.root is its grip frame (parent it where the hand is), H.set(name) poses the fingers,
// H.trigger(v) curls the index on a trigger (or the controller's), H.mount(holder, kind) hangs the hand on a held
// thing, H.attach(parent, pose) puts it on a grip-frame parent (controller grip, the flashlight)
export function makeHand(side, glove) {
  return loadSide(side).then(src => {
    const obj = SkeletonUtils.clone(src), J = {}, joints = [];
    obj.traverse(o => { if (o.isSkinnedMesh) { o.material = glove; o.frustumCulled = false; o.castShadow = false; o.renderOrder = 1; } if (/finger|thumb|wrist/.test(o.name)) { J[o.name] = o; joints.push(o); } });
    const bind = joints.map(j => [j.position.clone(), j.quaternion.clone()]);
    const reset = () => joints.forEach((j, i) => { j.position.copy(bind[i][0]); j.quaternion.copy(bind[i][1]); });
    const ch = f => SEG.map(s => J[`${f}-finger-${s}`]);
    const thumb = ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'].map(n => J[n]);
    const F = handFrame(J);
    // the fixed placement: rod onto -z, palm onto +x (left) / -x (right), C0 at the origin
    const palmG = new THREE.Vector3(side === 'left' ? 1 : -1, 0, 0), zG = new THREE.Vector3(0, 0, -1);
    const pn = F.palm.clone().addScaledVector(F.rod, -F.palm.dot(F.rod)).normalize();
    const mh = new THREE.Matrix4().makeBasis(F.rod, pn, new THREE.Vector3().crossVectors(F.rod, pn));
    const mg = new THREE.Matrix4().makeBasis(zG, palmG, new THREE.Vector3().crossVectors(zG, palmG));
    obj.quaternion.setFromRotationMatrix(mg.multiply(mh.transpose()));
    obj.position.copy(F.C0).applyQuaternion(obj.quaternion).negate();
    const root = new THREE.Group(); root.add(obj);
    const toGrip = new THREE.Matrix4().compose(obj.position, obj.quaternion, new THREE.Vector3(1, 1, 1));
    const index = ch('index'), ii = index.map(j => joints.indexOf(j)), snapIdx = () => index.map((j, k) => [ii[k], j.position.clone(), j.quaternion.clone()]);
    const resetIdx = () => ii.forEach(i => { joints[i].position.copy(bind[i][0]); joints[i].quaternion.copy(bind[i][1]); });
    const pad = new THREE.Vector3();
    const padTo = T => {   // index pad onto T (grip frame): knuckle bends and the finger's spread (±20 deg) searched,
      let best = [0, 0, 0], bd = 1e9;   // the distal joint following the middle one
      const put = a => { resetIdx(); bend(index, 1, F.palm, a[2]); curlBy(F, index, [a[0], a[1], a[1] * .6]); };
      for (let sp = -.35; sp <= .351; sp += .07) for (let a0 = -.6; a0 <= 1.6; a0 += .05) for (let a1 = -.1; a1 <= 1.8; a1 += .05) {
        put([a0, a1, sp]); pad.lerpVectors(index[3].position, index[4].position, .6).applyMatrix4(toGrip);
        const d = pad.distanceTo(T); if (d < bd) { bd = d; best = [a0, a1, sp]; } }
      put(best); return snapIdx();
    };
    const poses = {};
    for (const [name, p] of Object.entries(POSES)) {
      reset();
      for (const f of FINGERS) if (f !== 'index' || p.idx === undefined) wrap(F, ch(f), 1, 1, p.r);
      // thumb into opposition (toward the index knuckle; the sign flips between a left and a right hand), then round
      const opp = J['index-finger-phalanx-proximal'].position, t0 = thumb[3].position.distanceTo(opp);
      bend(thumb, 0, F.palm, .25); if (thumb[3].position.distanceTo(opp) > t0) bend(thumb, 0, F.palm, -.5);
      wrap(F, thumb, 1, -1, p.thumb ?? p.r);
      // wrist toward the little finger: the forearm leaves the fist slanting back, as a real wrist does round a grip
      const fwd = F.along.clone().negate(), pinky = F.across.clone().negate();
      let a = p.dev; if (fwd.clone().applyAxisAngle(F.palm, a).dot(pinky) < fwd.dot(pinky)) a = -a;
      J.wrist.quaternion.premultiply(_q.setFromAxisAngle(F.palm, a));
      let rest = null, pulled = null;
      if (p.idx === 'trigger') {
        const g = heldInGrip(p.kind, side), T = new THREE.Vector3(...HELD[p.kind].trig).applyQuaternion(g.q).add(g.p);
        pulled = padTo(T.clone().add(new THREE.Vector3(0, 0, .009).applyQuaternion(g.q))); rest = padTo(T);
      } else if (Array.isArray(p.idx)) { resetIdx(); wrap(F, index, 1, 1, p.idx[1]); pulled = snapIdx(); resetIdx(); wrap(F, index, 1, 1, p.idx[0]); rest = snapIdx(); }
      poses[name] = { joint: joints.map(j => [j.position.clone(), j.quaternion.clone()]), rest, pulled };
    }
    const H = { root, obj, side, pose: null, F, toGrip };
    H.set = name => { const P = poses[name]; H.pose = name; joints.forEach((j, i) => { j.position.copy(P.joint[i][0]); j.quaternion.copy(P.joint[i][1]); }); };
    H.trigger = v => {   // 0 = resting, 1 = pulled through
      const P = poses[H.pose]; if (!P?.pulled) return;
      for (let i = 0; i < P.pulled.length; i++) { const [ji, pp, pq] = P.pulled[i], [, rp, rq] = P.rest[i]; joints[ji].position.lerpVectors(rp, pp, v); joints[ji].quaternion.slerpQuaternions(rq, pq, v); }
    };
    H.mount = (holder, kind) => {   // the root takes the inverse of heldInGrip
      if (root.parent !== holder) holder.add(root);
      const g = heldInGrip(kind, side); root.quaternion.copy(g.q).invert(); root.position.copy(g.p).applyQuaternion(root.quaternion).negate();
      if (H.pose !== kind) H.set(kind);
    };
    H.attach = (parent, pose) => { if (root.parent !== parent) { parent.add(root); root.position.set(0, 0, 0); root.quaternion.identity(); } if (H.pose !== pose) H.set(pose); };
    H.set('rest');
    return H;
  });
}

// the flashlight on its own, in the grip frame: grip point at the origin, body along z, beam down -z from the lens
export const TORCH = { gripZ: -.035, lensZ: .123 };   // torch.glb: grip point and lens along its +z axis (metres)
export function torchModel(torchMat) {
  return loader.loadAsync('assets/models/torch.glb').then(t => {
    const torch = t.scene; torch.traverse(o => { if (o.isMesh) { o.material = torchMat(o.material); o.castShadow = false; } });
    torch.rotation.set(0, Math.PI, 0); torch.position.z = TORCH.gripZ;   // its +z (lens) looks down -z
    return torch;
  });
}
