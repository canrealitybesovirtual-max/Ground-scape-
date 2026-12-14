// Hands that hold things: the WebXR generic hand models (MIT, @webxr-input-profiles/assets, ASSETS.md), gloved,
// with the fingers curled around a round grip by moving the rig's joints. The rig's joints are all siblings
// under one parent, so each finger is bent as a chain here: every joint past a knuckle turns about that knuckle.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const FINGERS = ['index', 'middle', 'ring', 'pinky'];
const _q = new THREE.Quaternion();

// turn every joint in `chain` from index k on about the axis through chain[k]
function bend(chain, k, axis, a) {
  if (!a) return;
  _q.setFromAxisAngle(axis, a); const o = chain[k].position.clone();
  for (let i = k + 1; i < chain.length; i++) chain[i].position.sub(o).applyQuaternion(_q).add(o);
  for (let i = k; i < chain.length; i++) chain[i].quaternion.premultiply(_q);
}

// curl the fingers round a cylinder of radius r (a power grip): each finger segment is turned so its far joint lands
// on a circle round the grip's axis (radius = the knuckle's distance to it), the thumb wraps the other way over them.
// Returns the grip axis (index side -> little finger side), the axis point under the middle knuckle, and the palm frame.
export function grip(root, r = .021) {
  const J = {}; root.traverse(o => { if (/finger|thumb|wrist/.test(o.name)) J[o.name] = o; });
  const ch = f => ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map(s => J[`${f}-finger-${s}`]);
  const P = n => J[n].position.clone();
  const across = P('index-finger-phalanx-proximal').sub(P('pinky-finger-phalanx-proximal')).normalize();
  const along = P('middle-finger-tip').sub(P('middle-finger-phalanx-proximal')).normalize();
  const palm = new THREE.Vector3().crossVectors(along, across).normalize();
  if (palm.dot(P('thumb-phalanx-proximal').sub(P('middle-finger-metacarpal'))) < 0) palm.negate();   // palm side = thumb side
  along.crossVectors(across, palm).normalize(); if (along.dot(P('middle-finger-tip').sub(P('middle-finger-phalanx-proximal'))) < 0) along.negate();
  const X = new THREE.Vector3().crossVectors(along, palm).normalize();   // turning about X takes "along" toward "palm"
  const skin = .011;   // finger half-thickness: the joints sit this far out from the grip's surface
  const K = P('middle-finger-phalanx-proximal'), C0 = K.clone().addScaledVector(palm, .024).addScaledVector(along, -.016);
  const flat = v => { const d = v.clone().sub(C0); d.addScaledVector(across, -d.dot(across)); return [d.dot(along), d.dot(palm)]; };
  const wrap = (c, k0, sgn) => {
    for (let k = k0; k < c.length - 1; k++) {
      const [ja, jn] = flat(c[k].position), R = Math.max(Math.hypot(ja, jn), r + skin), L = c[k + 1].position.distanceTo(c[k].position);
      const th = Math.atan2(jn, ja) + sgn * 2 * Math.asin(Math.min(1, L / (2 * R)));
      const [na, nn] = flat(c[k + 1].position), cur = Math.atan2(nn - jn, na - ja), des = Math.atan2(R * Math.sin(th) - jn, R * Math.cos(th) - ja);
      bend(c, k, X, des - cur);
    }
  };
  for (const f of FINGERS) wrap(ch(f), 1, 1);
  const th = ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'].map(n => J[n]);
  bend(th, 0, palm, .25); wrap(th, 1, -1);   // thumb: in toward the grip, then round it over the fingers
  return { axis: across, palm, along, centre: C0, J };
}

// the flashlight in a gloved left hand, in its own frame: beam along -z from the lens, the grip at the origin,
// palm toward +x (the hand's inside), fingers wrapping under. lens: where the light sits.
const GRIP_Z = -.035, LENS_Z = .123;   // torch.glb: grip point and lens along its +z axis (metres)
export function torchHand(glove, torchMat, { dev = .55, roll = Math.PI } = {}) {
  const L = new GLTFLoader();
  return Promise.all([L.loadAsync('assets/models/hand_left.glb'), L.loadAsync('assets/models/torch.glb')]).then(([h, t]) => {
    const group = new THREE.Group(), hand = h.scene;
    hand.traverse(o => { if (o.isSkinnedMesh) { o.material = glove; o.frustumCulled = false; } });
    const g = grip(hand);
    // the wrist bends toward the little finger (ulnar deviation), so the forearm leaves the fist going back, not straight out
    const w = g.J.wrist, f = g.along.clone().negate(), pinky = g.axis.clone().negate();
    let a = dev; if (f.clone().applyAxisAngle(g.palm, a).dot(pinky) < f.dot(pinky)) a = -a;
    w.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(g.palm, a));
    // hand space -> torch frame: grip axis to -z (beam out past the index finger), palm to +x
    const q = new THREE.Quaternion().setFromUnitVectors(g.axis, new THREE.Vector3(0, 0, -1)), p = g.palm.clone().applyQuaternion(q);
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll - Math.atan2(p.y, p.x)));
    hand.quaternion.copy(q); hand.position.copy(g.centre).applyQuaternion(q).negate();
    const torch = t.scene; torch.traverse(o => { if (o.isMesh) o.material = torchMat(o.material); });
    torch.rotation.set(0, Math.PI, roll); torch.position.z = GRIP_Z;   // its +z (lens) now looks down -z, grip point at the origin
    const lens = new THREE.Object3D(); lens.position.z = GRIP_Z - LENS_Z - .005;
    group.add(hand, torch, lens);
    return { group, lens };
  });
}
