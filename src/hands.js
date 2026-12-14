// Gloved hands: the WebXR generic hand models (MIT, @webxr-input-profiles/assets, ASSETS.md), posed in code to hold
// things. The rig's joints are all siblings under one parent, so each finger is bent as a chain: every joint past a
// knuckle turns about that knuckle. A hand keeps a set of poses (joints + where it sits in its holder's frame) and
// switches between them when it is moved to what it holds: the flashlight, the gun, or nothing.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const FINGERS = ['index', 'middle', 'ring', 'pinky'];
const SEG = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];
const _q = new THREE.Quaternion(), _o = new THREE.Vector3();

// turn every joint in `chain` from index k on about the axis through chain[k]
function bend(chain, k, axis, a) {
  if (!a) return;
  _q.setFromAxisAngle(axis, a); _o.copy(chain[k].position);
  for (let i = k + 1; i < chain.length; i++) chain[i].position.sub(_o).applyQuaternion(_q).add(_o);
  for (let i = k; i < chain.length; i++) chain[i].quaternion.premultiply(_q);
}

// the open hand's frame: across = little finger -> index knuckles, palm = out of the palm toward what it holds,
// along = knuckles -> fingertips; C0 = where a round grip's axis runs under the middle knuckle
function handFrame(J) {
  const P = n => J[n].position.clone();
  const across = P('index-finger-phalanx-proximal').sub(P('pinky-finger-phalanx-proximal')).normalize();
  const tipDir = P('middle-finger-tip').sub(P('middle-finger-phalanx-proximal'));
  const palm = new THREE.Vector3().crossVectors(tipDir, across).normalize();
  if (palm.dot(P('thumb-phalanx-proximal').sub(P('middle-finger-metacarpal'))) < 0) palm.negate();
  const along = new THREE.Vector3().crossVectors(across, palm).normalize(); if (along.dot(tipDir) < 0) along.negate();
  const X = new THREE.Vector3().crossVectors(along, palm).normalize();   // turning about X takes "along" toward "palm"
  const C0 = P('middle-finger-phalanx-proximal').addScaledVector(palm, .024).addScaledVector(along, -.016);
  return { across, palm, along, X, C0 };
}

// curl a finger chain from joint k0 round the grip: each joint's far neighbour lands on the grip's surface
// (radius r + skin about the axis), as far round in the curl direction as the segment reaches; a joint still
// further out just turns straight toward the axis. sgn -1 wraps the thumb the other way.
const SKIN = .011;   // finger half-thickness: the joints sit this far out from what they hold
function wrap(F, c, k0, sgn, r, k1 = c.length - 1) {
  const flat = v => { const d = v.clone().sub(F.C0); d.addScaledVector(F.across, -d.dot(F.across)); return [d.dot(F.along), d.dot(F.palm)]; };
  const R = r + SKIN;
  for (let k = k0; k < k1; k++) {
    const [pa, pn] = flat(c[k].position), d = Math.hypot(pa, pn), L = c[k + 1].position.distanceTo(c[k].position);
    let qa, qn;
    const x = (d * d + R * R - L * L) / (2 * d), h2 = R * R - x * x;
    if (h2 > 0) {   // the two points on the surface one segment away: take the one further round the curl
      const ua = pa / d, un = pn / d, h = Math.sqrt(h2), base = Math.atan2(pn, pa);
      const c1 = [x * ua - h * un, x * un + h * ua], c2 = [x * ua + h * un, x * un - h * ua];
      const adv = q => { let t = Math.atan2(q[1], q[0]) - base; t = Math.atan2(Math.sin(t), Math.cos(t)); return sgn * t; };
      [qa, qn] = adv(c1) > adv(c2) ? c1 : c2;
    } else { qa = pa - pa / d * L; qn = pn - pn / d * L; }   // too far out to reach the surface: straight in
    const [na, nn] = flat(c[k + 1].position), cur = Math.atan2(nn - pn, na - pa), des = Math.atan2(qn - pn, qa - pa);
    bend(c, k, F.X, des - cur);
  }
}
// bend a finger by fixed angles at its proximal, middle and distal knuckles (the index on a trigger)
const curlBy = (F, c, a) => a.forEach((t, i) => bend(c, i + 1, F.X, t));

const loader = new GLTFLoader(), tpl = {};
const loadSide = side => tpl[side] ??= loader.loadAsync(`assets/models/hand_${side}.glb`).then(g => g.scene);

// pose recipes (r: grip radius, the fingers close round it; trig: the trigger face in the holder's frame, the index
// finger's pad is curled onto it, and onto a point 9 mm further back when pulled; dev: the wrist's bend toward the
// little finger)
// placement in the holder's frame: A = toward the index finger along the grip axis, N = palm normal (into the grip),
// at = grip axis point under the middle knuckle. Left-hand values; the right hand mirrors x.
export const POSES = {
  torch: { r: .021, dev: .55, A: [0, 0, -1], N: [-1, 0, 0], at: [0, 0, 0] },
  // the controller's grip space (WebXR: -z from the little finger to the thumb, the left palm faces +x): loose fist
  rest: { r: .04, dev: .3, A: [0, 0, -1], N: [1, 0, 0], at: [0, 0, 0] },
  // guns: holder origin = the grip under the middle finger (weapons.js), barrel -z. Pistol grip raked 16 deg;
  // the rifle's straight wrist runs nearly along the stock, the palm on its right side, fingers round under it
  pistol: { r: .016, trig: [0, .032, -.062], dev: .45, A: [0, .96, -.27], N: [.9, 0, -.44], at: [0, 0, 0] },
  rifle: { r: .019, trig: [0, -.006, -.078], dev: .85, A: [0, .26, -.96], N: [.95, -.3, 0], at: [0, 0, 0] },
};

// one gloved hand with every pose computed once; H.set(name) applies one, H.trigger(v) curls the index on a trigger
export function makeHand(side, glove) {
  return loadSide(side).then(src => {
    const obj = SkeletonUtils.clone(src), J = {}, joints = [];
    obj.traverse(o => { if (o.isSkinnedMesh) { o.material = glove; o.frustumCulled = false; o.castShadow = false; o.renderOrder = 1; } if (/finger|thumb|wrist/.test(o.name)) { J[o.name] = o; joints.push(o); } });
    const bind = joints.map(j => [j.position.clone(), j.quaternion.clone()]);
    const reset = () => joints.forEach((j, i) => { j.position.copy(bind[i][0]); j.quaternion.copy(bind[i][1]); });
    const snap = () => joints.map(j => [j.position.clone(), j.quaternion.clone()]);
    const ch = f => SEG.map(s => J[`${f}-finger-${s}`]);
    const thumb = ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'].map(n => J[n]);
    const mx = side === 'right' ? -1 : 1, V = a => new THREE.Vector3(a[0] * mx, a[1], a[2]);
    const poses = {};
    for (const [name, p] of Object.entries(POSES)) {
      reset(); const F = handFrame(J);
      for (const f of FINGERS) if (!(f === 'index' && p.trig)) wrap(F, ch(f), 1, 1, p.r);
      bend(thumb, 0, F.palm, .25); wrap(F, thumb, 1, -1, p.r);
      // wrist toward the little finger, so the forearm leaves the fist going back, not straight out
      const fwd = F.along.clone().negate(), pinky = F.across.clone().negate();
      let a = p.dev; if (fwd.clone().applyAxisAngle(F.palm, a).dot(pinky) < fwd.dot(pinky)) a = -a;
      J.wrist.quaternion.premultiply(_q.setFromAxisAngle(F.palm, a));
      // hand space -> holder frame: (across, palm) onto (A, N)
      const A = V(p.A).normalize(), N = V(p.N); N.addScaledVector(A, -N.dot(A)).normalize();
      const mh = new THREE.Matrix4().makeBasis(F.across, F.palm, new THREE.Vector3().crossVectors(F.across, F.palm));
      const mt = new THREE.Matrix4().makeBasis(A, N, new THREE.Vector3().crossVectors(A, N));
      const q = new THREE.Quaternion().setFromRotationMatrix(mt.multiply(mh.transpose()));
      const pos = V(p.at).sub(F.C0.clone().applyQuaternion(q));
      let pulled = null, rest = null;
      if (p.trig) {   // index pad onto the trigger: knuckle angles searched, distal joint following the middle one
        const c = ch('index'), ci = c.map(j => joints.indexOf(j)), T = V(p.trig);
        const put = a => { ci.forEach(i => { joints[i].position.copy(bind[i][0]); joints[i].quaternion.copy(bind[i][1]); }); curlBy(F, c, [a[0], a[1], a[1] * .6]); };
        const pad = new THREE.Vector3();
        const fit = T => { let best = [0, 0], bd = 1e9;
          for (let a0 = -.2; a0 <= 1.4; a0 += .04) for (let a1 = 0; a1 <= 1.6; a1 += .04) {
            put([a0, a1]); pad.lerpVectors(c[3].position, c[4].position, .6).applyQuaternion(q).add(pos);
            const d = pad.distanceTo(T); if (d < bd) { bd = d; best = [a0, a1]; } }
          put(best); return c.map((j, k) => [ci[k], j.position.clone(), j.quaternion.clone()]); };
        pulled = fit(T.clone().add(new THREE.Vector3(0, 0, .009))); rest = fit(T);
      }
      const joint = snap();
      poses[name] = { joint, pulled, rest, q, pos };
    }
    const H = { obj, side, pose: null };
    H.set = name => {
      const P = poses[name]; H.pose = name;
      joints.forEach((j, i) => { j.position.copy(P.joint[i][0]); j.quaternion.copy(P.joint[i][1]); });
      obj.quaternion.copy(P.q); obj.position.copy(P.pos);
    };
    H.trigger = v => {   // 0 = finger resting on the trigger, 1 = pulled through
      const P = poses[H.pose]; if (!P?.pulled) return;
      for (let i = 0; i < P.pulled.length; i++) { const [ji, pp, pq] = P.pulled[i], [, rp, rq] = P.rest[i]; joints[ji].position.lerpVectors(rp, pp, v); joints[ji].quaternion.slerpQuaternions(rq, pq, v); }
    };
    H.set('rest');
    return H;
  });
}

// the flashlight on its own, in its frame: the grip point at the origin, beam down -z from the lens
export const TORCH = { gripZ: -.035, lensZ: .123 };   // torch.glb: grip point and lens along its +z axis (metres)
export function torchModel(torchMat) {
  return loader.loadAsync('assets/models/torch.glb').then(t => {
    const torch = t.scene; torch.traverse(o => { if (o.isMesh) { o.material = torchMat(o.material); o.castShadow = false; } });
    torch.rotation.set(0, Math.PI, Math.PI); torch.position.z = TORCH.gripZ;   // its +z (lens) looks down -z
    return torch;
  });
}
