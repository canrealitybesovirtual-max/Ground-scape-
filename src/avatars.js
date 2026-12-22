// Other players: the Mixamo soldier from the three.js examples (rigged, idle / walk / run), played back 100 ms behind the
// host clock and interpolated between pose packets. Their flashlights come from a fixed pool of spot
// lights that is always in the scene (adding lights at run time would recompile every shader).
import * as THREE from 'three';
import { LED, BEAM_ANGLE } from './led.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { psx } from './world.js';
import { gunScene, wrapGun } from './weapons.js';

const DELAY = 100, MAXP = 4, _ax = new THREE.Vector3(), _ap = new THREE.Vector3(), _wq = new THREE.Quaternion(), _bq = new THREE.Quaternion(),
  _eu = new THREE.Euler(0, 0, 0, 'YXZ');
export function makeAvatars(scene) {
  const A = { list: new Map() };
  let tpl = null;
  A.loaded = new GLTFLoader().loadAsync('assets/models/survivor.glb').then(g => {
    g.scene.traverse(o => { if (o.isMesh) o.material = psx(new THREE.MeshLambertMaterial({ map: o.material.map, color: o.material.color })); });
    tpl = g;
  });
  // someone who died: the same scanned person on his back, limbs loose, head toward -z, origin at the middle of the body
  const LIMP = [['LeftArm', 0, 0, 1, .95], ['RightArm', 0, 0, 1, -.7], ['LeftForeArm', 0, 0, 1, .35], ['RightForeArm', 0, 0, 1, -.5], ['LeftUpLeg', 0, 0, 1, -.2], ['RightUpLeg', 0, 0, 1, .1], ['Neck', 0, 1, 0, .6]];   // bone, axis (the standing model: x his right, y up, faces -z), angle: from the arms-out rest pose
  A.corpse = () => {
    if (!tpl) return null;
    const m = SkeletonUtils.clone(tpl.scene), g = new THREE.Group(); m.updateMatrixWorld(true);
    for (const [n, x, y, z, a] of LIMP) { const b = m.getObjectByName('mixamorig' + n); b.parent.getWorldQuaternion(_wq).invert(); b.quaternion.premultiply(_bq.setFromAxisAngle(_ax.set(x, y, z).applyQuaternion(_wq), a)); b.updateMatrixWorld(true); }
    m.rotation.set(-Math.PI / 2, Math.PI, 0); m.position.set(0, .16, .9); g.add(m); g.updateMatrixWorld(true);
    m.traverse(o => { if (o.isSkinnedMesh) o.computeBoundingSphere(); });   // round this pose, not the arms-out one
    return g;
  };
  const lights = [];
  for (let i = 0; i < MAXP - 1; i++) {   // one per other player, intensity 0 when unused
    const l = new THREE.SpotLight(0xffffff, 0, 0, BEAM_ANGLE, .35, 2);
    scene.add(l, l.target); lights.push(l);
  }
  A.torches = [...lights];   // their flashlights cast shadows (shadows.js)
  const glove = new THREE.BoxGeometry(.085, .045, .11), gloveM = psx(new THREE.MeshLambertMaterial({ color: 0x3a3a36 }));

  function make(slot) {
    const root = new THREE.Group(), a = { slot, root, buf: [], model: null, mixer: null, acts: null, head: null, headRest: null, light: lights.pop(), hands: [], pos: new THREE.Vector3(), stepD: 0, gait: 'walk', eye: 1.68, vr: false, dead: false, guns: {} };
    for (const t of ['pistol', 'rifle']) gunScene(t).then(sc => { const h = a.guns[t] = wrapGun(t, sc); h.visible = false; root.add(h); });
    for (let i = 0; i < 2; i++) { const h = new THREE.Mesh(glove, gloveM); h.visible = false; root.add(h); a.hands.push(h); }
    scene.add(root); A.list.set(slot, a); return a;
  }
  function dress(a) {   // attach the model once it has loaded
    if (a.model || !tpl) return;
    a.model = SkeletonUtils.clone(tpl.scene); a.model.rotation.y = Math.PI; a.root.add(a.model);   // the model faces -z, the avatar's root +z
    // drawn only when in view (frustum culled); the bind-pose sphere is padded so a walking or crouching pose stays inside it
    a.model.traverse(o => { if (o.isSkinnedMesh) { o.computeBoundingSphere(); o.boundingSphere.radius *= 1.6; } if (o.name === 'mixamorigHead') { a.head = o; a.headRest = o.quaternion.clone(); } });
    const b = n => a.model.getObjectByName('mixamorig' + n), wp = o => o.getWorldPosition(new THREE.Vector3());   // bones for a real crouch (knees and hips bend)
    a.model.updateMatrixWorld(true);
    a.legs = ['Left', 'Right'].map(s => ({ thigh: b(s + 'UpLeg'), shin: b(s + 'Leg'), foot: b(s + 'Foot') })); a.spine = b('Spine2');
    a.rest = [...a.legs.map(L => L.foot), a.spine].filter(Boolean).map(o => [o, o.quaternion.clone()]);   // bones the clips do not move: reset each frame
    a.legLen = wp(a.legs[0].thigh).distanceTo(wp(a.legs[0].shin)) + wp(a.legs[0].shin).distanceTo(wp(a.legs[0].foot));
    a.mixer = new THREE.AnimationMixer(a.model);
    a.acts = Object.fromEntries(['idle', 'walk', 'run'].map(n => { const c = tpl.animations.find(x => x.name === n); const act = a.mixer.clipAction(c); act.play(); act.weight = n === 'idle' ? 1 : 0; return [n, act]; }));
  }
  A.pose = p => {
    const slot = p[0]; if (slot < 0 || slot >= MAXP) return;
    const a = A.list.get(slot) || make(slot);
    if (a.buf.length && p[1] <= a.buf[a.buf.length - 1][1]) return;   // out of order
    a.buf.push(p); if (a.buf.length > 30) a.buf.shift();
  };
  A.leave = slot => { const a = A.list.get(slot); if (!a) return; scene.remove(a.root); a.light.intensity = 0; lights.push(a.light); A.list.delete(slot); };

  const q = new THREE.Quaternion(), v = new THREE.Vector3();
  A.update = (dt, hostNow) => {
    const t = hostNow - DELAY;
    for (const a of A.list.values()) {
      dress(a);
      const b = a.buf; if (!b.length) continue;
      let i = b.length - 1; while (i > 0 && b[i - 1][1] > t) i--;
      const p1 = b[i], pp = b[Math.max(0, i - 1)], p0 = pp.length === p1.length ? pp : p1, k = p1[1] === p0[1] ? 1 : THREE.MathUtils.clamp((t - p0[1]) / (p1[1] - p0[1]), 0, 1);
      const L = j => p0[j] + (p1[j] - p0[j]) * k;
      let dy = p1[5] - p0[5]; dy -= Math.round(dy / (2 * Math.PI)) * 2 * Math.PI;
      const yaw = p0[5] + dy * k, pitch = L(6), eye = L(7), flags = p1[8], speed = t - b[b.length - 1][1] > 300 ? 0 : L(9);   // silent for 0.3 s (hidden tab, dropped link): he stands
      const gnd = flags & 512, nh = p1.length - (gnd ? 4 : 0);   // numbers without the grounded flashlight's four: 16 = with hands
      const nx = L(2), nz = L(4), moved = Math.hypot(nx - a.pos.x, nz - a.pos.z);
      a.root.position.set(nx, L(3), nz); a.root.rotation.y = yaw + Math.PI;
      // footsteps: a step every stride length (longer when faster), gait from speed and head height
      a.eye = eye; a.vr = !!(flags & 1); a.gait = eye < 1.3 ? 'crouch' : speed > 2.4 ? 'run' : 'walk';
      if (moved < 3) { a.stepD += moved; const stride = .45 + .24 * speed; if (a.stepD > stride) { a.stepD = 0; a.pos.copy(a.root.position); A.onStep?.(a); } }
      a.pos.copy(a.root.position);
      // walk / run blend by real speed (walk clip ~1.4 m/s, run ~3.5 m/s)
      if (a.mixer) {
        const w = THREE.MathUtils.clamp(speed / 1.4, 0, 1), r = THREE.MathUtils.clamp((speed - 1.6) / 1.9, 0, 1);
        a.acts.idle.weight = 1 - w; a.acts.walk.weight = w * (1 - r); a.acts.run.weight = w * r;
        if (a.head) a.head.quaternion.copy(a.headRest);
        a.mixer.update(dt);
        // a taller player is drawn taller; a lower head is a crouch: hips drop as the knees bend, the torso leans over the knees
        a.model.scale.setScalar(THREE.MathUtils.clamp(eye / 1.62, 1, 1.15));
        for (const [o, r] of a.rest || []) o.quaternion.copy(r);
        const drop = THREE.MathUtils.clamp(1.62 - eye, 0, .8), th = drop > .02 && a.legLen ? Math.acos(Math.max(-.2, 1 - drop / a.legLen)) : 0;
        // bends about the body's sideways axis, in each bone's parent frame (the rig's own axes are not the hinges); a negative angle swings a bone's end forward
        a.model.updateMatrixWorld(true); _ax.set(1, 0, 0).applyQuaternion(a.root.getWorldQuaternion(_wq));
        const bend = (o, ang) => { o.parent.getWorldQuaternion(_wq).invert(); o.quaternion.premultiply(_bq.setFromAxisAngle(_ap.copy(_ax).applyQuaternion(_wq), ang)); };
        if (th) { for (const L of a.legs) { bend(L.thigh, -th); bend(L.shin, 2 * th); bend(L.foot, -th); } if (a.spine) bend(a.spine, -th * .35); }   // knees forward, feet flat, a lean over the knees
        if (a.head) bend(a.head, th * .35 - pitch * .7);   // the head stays level over the lean, then looks up or down
        a.model.position.y = -a.legLen * (1 - Math.cos(th));
      }
      a.dead = !!(flags & 32); a.root.visible = !a.dead;
      // the gun in hand: shouldered / aimed along the look, else carried at the low ready (VR: in the right hand)
      const gt = flags & 4 ? 'pistol' : flags & 8 ? 'rifle' : null;
      for (const t in a.guns) {
        const h = a.guns[t]; h.visible = t === gt; if (!h.visible) continue;
        const aim = flags & 16, rifle = t === 'rifle';
        if (flags & 1 && nh >= 16) h.position.set(L(13), L(14), L(15)).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -a.root.rotation.y);
        else if (aim) h.position.set(-.13, eye - (rifle ? .1 : .14), rifle ? .26 : .42);
        else h.position.set(-.15, eye - (rifle ? .62 : .58), rifle ? .32 : .26);
        h.rotation.set(aim || flags & 1 ? pitch : -.7, Math.PI, rifle && !aim ? .5 : 0, 'YXZ');
      }
      // VR hands (relative to the feet), else none drawn
      const vr = flags & 1;
      for (let h = 0; h < 2; h++) { a.hands[h].visible = !!vr && nh >= 16; if (a.hands[h].visible) a.hands[h].position.set(L(10 + h * 3), L(11 + h * 3), L(12 + h * 3)).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -a.root.rotation.y); }
      // flashlight: from the right hand in VR, from the chest otherwise, along the look direction
      const led = ((flags >> 6) & 7) % LED.length, lit = !!(flags & 2 || gnd) && !a.dead; a.led = lit && !LED[led].white; a.light.intensity = lit ? LED[led].cd : 0; a.light.color.setHex(LED[led].color);   // their LED setting
      if (gnd) { const n = p1.length; a.light.position.set(p1[n - 4], p1[n - 3], p1[n - 2]); a.light.target.position.copy(a.light.position).add(v.set(-Math.sin(p1[n - 1]) * 6, 0, -Math.cos(p1[n - 1]) * 6)); }   // put down: it lies there, still shining
      else if (flags & 2) {
        if (vr && a.hands[1].visible) a.hands[1].getWorldPosition(a.light.position); else a.light.position.set(L(2), L(3) + eye + (vr ? -.3 : .07), L(4));   // VR: on the chest strap; PC: the headlamp
        q.setFromEuler(_eu.set(pitch, yaw, 0)); v.set(0, 0, -6).applyQuaternion(q);
        a.light.target.position.copy(a.light.position).add(v);
      }
    }
  };
  return A;
}
