// PC viewmodel arms: "fps arms" by DJMaesen (CC-BY 4.0, ASSETS.md; jacket sleeves, fingerless gloves, a 47-bone rig),
// riding the camera. Each wrist is put where a hand frame says (two-bone IK: shoulder, elbow, wrist; elbows down and
// out); the fingers curl round what the hand holds. Hand frames use hands.js' grip-frame convention (origin in the
// middle of the curled fingers, -z along the fist from the little finger to the index, palm toward +x left / -x right),
// so a hand goes wherever a gloved hand would: the right on the gun's grip (weapons.js mounts it), the left on the
// rifle's fore-end or cupping the pistol grip, down to the belt and back while a magazine or clip is changed.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { heldInGrip } from './hands.js';

const OBLIQUE = .3;   // the fist's slant across the palm (hands.js)
const POLE = { right: new THREE.Vector3(.7, -1, .35), left: new THREE.Vector3(-.7, -1, .35) };   // elbows: down, out, back (camera space)
// extra curl from the model's relaxed rest pose (rad) for joints 1..3 of each finger
// what each hand closes round: radius of the grip (m); the index of a firing hand stays out on the trigger
const GRIPS = { pistol: { r: .016, idx: .03, up: .04 }, rifle: { r: .019, idx: .03, up: .02 }, supP: { r: .034, up: .03 }, supR: { r: .024, up: 0 } };   // up: the fist slid along the grip toward the index (this hand's knuckles sit lower than the glove's)
const SKIN = .01;   // finger half-thickness
const FING = ['thumb', 'point', 'middle', 'ring', 'pink'];
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = new THREE.Vector3(),
  _s = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _u = new THREE.Vector3(), _pl = new THREE.Vector3();

export function makeArms(camera, matFn) {
  const A = { ready: false, root: new THREE.Group() }, S = {};
  A.root.visible = false; camera.add(A.root);
  A.root.position.set(.04, -.36, -.15);   // the rig's shoulders 18 cm out, ~21 cm under and level with the eyes
  new GLTFLoader().loadAsync('assets/models/fps_arms.glb').then(g => {
    const m = g.scene; m.rotation.y = Math.PI; m.scale.setScalar(.01); A.root.add(m);   // the model is in cm with its arms along +z
    m.traverse(o => { if (o.isMesh) { o.material = matFn(o.material); o.frustumCulled = false; o.castShadow = false; o.renderOrder = 1; } });
    const bone = {}; m.traverse(o => { if (o.isBone) bone[o.name.replace(/_\d+$/, '')] = o; });
    A.root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(A.root.matrixWorld).invert();
    const rel = o => new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);   // root (= camera) space
    const pos = o => new THREE.Vector3().setFromMatrixPosition(rel(o)), rot = o => { const q = new THREE.Quaternion(); rel(o).decompose(_p, q, _s); return q; };   // the rig is scaled (cm): rotations by decompose
    for (const side of ['right', 'left']) {
      const k = side === 'right' ? 'R_' : 'L_', B = n => bone[k + n];
      const arm = B('arm'), elbow = B('elbow'), wrist = B('wrist'), par = arm.parent;
      const S0 = pos(arm), E0 = pos(elbow), W0 = pos(wrist);
      const s = { arm, elbow, wrist, qp: rot(par), mpInv: rel(par).invert(), S0, la: E0.distanceTo(S0), lb: W0.distanceTo(E0),
        qa0: rot(arm), qe0: rot(elbow), qw0: rot(wrist), u0: E0.clone().sub(S0).normalize(), v0: W0.clone().sub(E0).normalize(), fingers: {}, wrap: {} };
      // the hand's frame from its bones (as hands.js handFrame): across = little -> index knuckles, palm = toward the curl
      const P = n => pos(B(n));
      const across = P('point1').sub(P('pink1')).normalize();
      const palm = new THREE.Vector3().crossVectors(P('middle1').sub(W0), across).normalize();
      if (palm.dot(P('middle4').sub(P('middle1'))) < 0) palm.negate();
      const along = new THREE.Vector3().crossVectors(across, palm).normalize(); if (along.dot(P('middle1').sub(W0)) < 0) along.negate();
      const X = new THREE.Vector3().crossVectors(along, palm).normalize();
      const C0 = P('middle1').addScaledVector(palm, .024).addScaledVector(along, -.016);
      const zg = across.clone().addScaledVector(along, Math.tan(OBLIQUE)).normalize().negate();
      const xg = (side === 'left' ? palm.clone() : palm.clone().negate()).addScaledVector(zg, -0).projectOnPlane(zg).normalize(), yg = new THREE.Vector3().crossVectors(zg, xg);
      const G = new THREE.Matrix4().makeBasis(xg, yg, zg).setPosition(C0);
      s.gw = G.invert().multiply(new THREE.Matrix4().compose(W0, s.qw0, new THREE.Vector3(1, 1, 1)));   // grip frame -> wrist
      // finger joints: local hinge axes and the sign that curls toward the palm
      for (const f of FING) {
        const ch = [1, 2, 3, 4].map(i => B(f + i)); if (ch.some(b => !b)) continue;
        const ax = f === 'thumb' ? new THREE.Vector3().crossVectors(pos(ch[3]).sub(pos(ch[1])), palm).normalize() : X.clone();
        const tip = pos(ch[3]).sub(pos(ch[0])), sg = Math.sign(new THREE.Vector3().crossVectors(ax, tip).dot(palm)) || 1;
        s.fingers[f] = ch.slice(0, 3).map(b => ({ b, q0: b.quaternion.clone(), ax: ax.clone().applyQuaternion(rot(b).invert()).multiplyScalar(sg) }));
        // wrap: joint by joint, the smallest bend that puts the next joint on the grip's surface (axis through C0 along the fist)
        const axw = ax.clone().multiplyScalar(sg), rod = zg.clone().negate(), qa = new THREE.Quaternion(), w = new THREE.Vector3();
        const dist = v => w.subVectors(v, C0).projectOnPlane(rod).length();
        for (const [name, gp] of Object.entries(GRIPS)) {
          const R = (f === 'point' && gp.idx ? gp.r + gp.idx : gp.r) + SKIN + (f === 'thumb' ? .006 : 0), pts = ch.map(b => pos(b)), out = [];
          for (let k = 0; k < 3; k++) {
            let best = 0, bd = 1e9;
            for (let a = -.3; a <= (f === 'thumb' ? 1.4 : 2.4); a += .01) {
              const q = qa.setFromAxisAngle(axw, a), c = _e.copy(pts[k + 1]).sub(pts[k]).applyQuaternion(q).add(pts[k]), d = dist(c) - R;
              if (d <= 0) { best = a; bd = 0; break; } if (d < bd) { bd = d; best = a; }
            }
            qa.setFromAxisAngle(axw, best); for (let i = k + 1; i < 4; i++) pts[i].sub(pts[k]).applyQuaternion(qa).add(pts[k]);
            out.push(best);
          }
          (s.wrap[name] ||= {})[f] = out;
        }
      }
      S[side] = s;
    }
    A.ready = true;
  });

  // hand frames (world) for this frame, or null: the arm hides
  function solve(side, T, curl, trig) {
    const s = S[side]; if (!T) return false;
    _m.copy(A.root.matrixWorld).invert().multiply(T).multiply(_m2.makeTranslation(0, 0, -GRIPS[curl].up)).multiply(s.gw);   // wanted wrist, root space
    _m.decompose(_p, _q, _sc2); const W = _p, qw = _q;
    // shoulder: pushed toward the hand when it is out of reach (the shoulder blade comes forward)
    _s.copy(s.S0); const reach = (s.la + s.lb) * .995; _d.subVectors(W, _s); let L = _d.length();
    if (L > reach) { _s.addScaledVector(_d, (L - reach) / L); L = reach; }
    s.arm.position.copy(_s).applyMatrix4(s.mpInv);
    _d.subVectors(W, _s).normalize();
    const a = s.la, b = s.lb, ca = THREE.MathUtils.clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1);
    _pl.copy(POLE[side]).projectOnPlane(_d).normalize();
    _e.copy(_s).addScaledVector(_d, a * ca).addScaledVector(_pl, a * Math.sqrt(1 - ca * ca));   // elbow
    // upper arm onto shoulder -> elbow, forearm onto elbow -> wrist, the hand to the wanted turn
    _u.subVectors(_e, _s).normalize(); const qa = _q2.setFromUnitVectors(s.u0, _u).multiply(s.qa0);
    s.arm.quaternion.copy(s.qp).invert().multiply(qa);
    const carry = new THREE.Quaternion().copy(qa).multiply(_qInv.copy(s.qa0).invert());
    const vc = _vc.copy(s.v0).applyQuaternion(carry); _u.subVectors(W, _e).normalize();
    const qe = _qe.setFromUnitVectors(vc, _u).multiply(carry).multiply(s.qe0);
    s.elbow.quaternion.copy(qa).invert().multiply(qe);
    s.wrist.quaternion.copy(qe).invert().multiply(qw);
    for (const f in s.fingers) {
      const c = s.wrap[curl][f];
      s.fingers[f].forEach((j, i) => j.b.quaternion.copy(j.q0).multiply(_q.setFromAxisAngle(j.ax, c[i] + (f === 'point' && GRIPS[curl].idx ? trig * [.35, .4, .25][i] : 0))));
    }
    return true;
  }
  const _sc2 = new THREE.Vector3(), _qInv = new THREE.Quaternion(), _qe = new THREE.Quaternion(), _vc = new THREE.Vector3();

  // gun: weapons.js state (W); right: the gloved right hand's grip frame (mounted on the grip by weapons.js)
  const _hr = new THREE.Matrix4(), _bv = new THREE.Vector3(), _p2 = new THREE.Vector3(), LP = new THREE.Matrix4(), LR = new THREE.Matrix4(), _hl = new THREE.Matrix4(), _o = new THREE.Vector3(), _sc = new THREE.Vector3(1, 1, 1);
  { const g = heldInGrip('pistol', 'left'); LP.compose(g.p, g.q, _sc).invert().premultiply(new THREE.Matrix4().makeTranslation(-.004, -.014, -.012)); }   // cupping: the left palm on the left panel, under and ahead of the right fingers
  { const z = new THREE.Vector3(0, 0, 1), x = new THREE.Vector3(.35, .94, 0).normalize(), y = new THREE.Vector3().crossVectors(z, x); LR.makeBasis(x, y, z); }   // fore-end from below: fist along the barrel, palm up into the wood
  A.update = (W, right, xr, forend, bolt) => {
    const gun = !xr && A.ready && W.cur && W.draw > 0 && right && W.guns[W.cur].holder?.visible;
    A.root.visible = !!gun; if (!gun) return;
    const h = W.guns[W.cur].holder; camera.updateMatrixWorld(true);
    _hl.copy(W.cur === 'pistol' ? LP : LR); if (W.cur === 'rifle') _hl.setPosition(forend);
    if (W.clip && W.task) {   // the captured pistol reload: the left hand's path on the gun (turned about where it holds)
      _o.setFromMatrixPosition(_hl); _hl.premultiply(_m2.makeTranslation(-_o.x, -_o.y, -_o.z)).premultiply(_m2.makeRotationFromQuaternion(W.clip.l.q))
        .premultiply(_m2.makeTranslation(_o.x + W.clip.l.p.x, _o.y + W.clip.l.p.y, _o.z + W.clip.l.p.z));
    } else if (W.task) { const t = W.task.t, k = Math.sin(Math.min(1, t / 1.1) * Math.PI); _hl.premultiply(_m2.makeTranslation(0, -.16 * k, .06 * k)); }   // rifle: to the belt and back
    _hl.premultiply(h.matrixWorld);
    // rifle bolt: the right hand leaves the grip for the knob (lifted, back, forward, down) and returns
    const gn = W.guns[W.cur], kb = W.cur === 'rifle' ? Math.min(1, Math.max(gn.bolt, gn.boltRot) * 4) : 0;
    _hr.copy(right.root.matrixWorld);
    if (kb > 0) { _o.copy(bolt).add(_bv.set(0, .02 * gn.boltRot, gn.bolt * .095)).applyMatrix4(h.matrixWorld); _p2.setFromMatrixPosition(_hr).lerp(_o, kb); _hr.setPosition(_p2); }
    solve('right', _hr, kb > .5 ? 'supP' : W.cur, kb > .5 ? 0 : W.trigV || 0); solve('left', _hl, W.cur === 'pistol' ? 'supP' : 'supR', 0);
  };
  return A;
}
