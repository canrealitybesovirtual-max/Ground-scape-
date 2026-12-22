// Ground-scape: look test + VR. Physical light (lux / candela), dark adaptation, fog by
// meteorological visibility, PC walker and WebXR (Quest) player. See BRIEF.md 2b for the numbers.
import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { makePost } from './post.js';
import { LOOK } from './look.js';
import { buildWorld, heightAt, setSnapRes, psx, SIZE, SWAY, pbrMat, gltfMat, RAIN_WET, RAIN_NOW, RAIN_T, vrTextures } from './world.js';
import { makeWeather } from './weather.js';
import { groundAt, underground } from './under.js';
import { makeHand, torchModel } from './hands.js';
import { SOUND, KINDS, WIND, WEATHER, windTick, hearMargin, seenRange, emit, trail, forget, smell, EVENTS, CRUMBS } from './perception.js';
import { makeAudio } from './audio.js';
import { makeDebug } from './debug.js';
import { drawMap, drawYou, bearing, NAV } from './map.js';
import { makeNet } from './net.js';
import { MAP } from './mapdata.js';
import { makeAvatars } from './avatars.js';
import { makeVoice } from './voice.js';
import { makeCreature } from './creature.js';
import { makeBody, PARTS, KIT_KG } from './body.js';
import { makeWeapons, toH } from './weapons.js';
import { makeArms } from './arms.js';
import { makeSurvival } from './survival.js';
import { makeInvUI } from './invui.js';
import { ITEMS } from './items.js';
import { makeBuild, PID } from './build.js';
import { makeThings } from './things.js';
import { makeShadows } from './shadows.js';
import { makeTouch, TOUCH, onPhone } from './touch.js';
import { warmRays } from './bvh.js';   // fast rays against buildings
import { LED, BEAM_ANGLE, ledColor, VM, viewmodel } from './led.js';

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });   // MSAA also in the headset
renderer.setPixelRatio(1);
renderer.toneMapping = THREE.NoToneMapping;               // exposure + tone map happen in look.js
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;   // look.js writes final display values
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFramebufferScaleFactor(.75);              // fewer, bigger pixels in the headset (and Quest headroom)
document.body.prepend(renderer.domElement);
await vrTextures(renderer);   // headset browsers: compressed scan textures, before anything uses them
const post = makePost(renderer);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, 16 / 9, .05, 200);   // fog leaves nothing visible past ~170 m
const rig = new THREE.Group();   // player's feet; in VR the headset moves the camera inside it
rig.add(camera); scene.add(rig);

// --- night sky: overcast half moon. Moon 0.08 lux (Kyba 2017: full moon 0.05-0.3), plus sky glow.
const MOON_LUX = .08;
const moon = new THREE.DirectionalLight(0xc8d0ff, MOON_LUX);
moon.position.set(-40, 60, -30); scene.add(moon);
const hemi = new THREE.HemisphereLight(0x8890b0, 0x202018, .025); scene.add(hemi);
const SKY_K = { v: 1 }, _camW = new THREE.Vector3();   // 0 underground: no moon or sky light reaches a bunker, only what you carry
// Fog: meteorological visibility V (5 % contrast left) -> extinction 3/V. Fog radiance = moonlight scattered.
const VIS = 140;
const FOG_RAD = new THREE.Color(0x4a5064).multiplyScalar(MOON_LUX * .06);   // dark: overcast moonlight barely lights the haze
scene.fog = new THREE.FogExp2(FOG_RAD, Math.sqrt(3) / VIS);  // three's FogExp2 uses exp(-(d*den)^2)
renderer.setClearColor(FOG_RAD);
// sky dome through the same look shader (a plain clear colour would skip the palette in VR)
// It rides with the camera inside the far plane and draws first behind everything: a dome fixed at the
// map centre was cut open by the far plane away from the centre (a black hole in the sky).
const sky = new THREE.Mesh(new THREE.SphereGeometry(120, 24, 12), psx(new THREE.MeshBasicMaterial({ color: FOG_RAD, side: THREE.BackSide, depthWrite: false, depthTest: false })));
sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);

// --- flashlight: a tactical LED light (led.js: HIGH 12 000 cd hotspot, MEDIUM, LOW, RED, GREEN), with a
// projected beam pattern (hotspot, corona, spill). A real object: held in either hand (the gun hand is
// the right), clipped to the chest strap (VR), or put down on the ground, still shining. The light sits at the lens.
// Hands: both gloved hands are rigged models (hands.js) posed for what they hold (flashlight, gun, or the controller).
const flash = new THREE.SpotLight(0xffffff, LED[0].cd, 0, BEAM_ANGLE, .35, 2);   // the beam pattern: led.js
let ledMode = +(localStorage.getItem('gs.led') ?? 0) % LED.length;
const lamp = new THREE.Group(); lamp.add(flash, flash.target); flash.position.set(0, 0, 0); flash.target.position.set(0, 0, -6);
const torchVM = new THREE.Group(); torchVM.add(lamp); lamp.position.z = -.163;   // origin = the grip point, lens 16 cm ahead
const spill = new THREE.SpotLight(0xfff2dc, 0, .6, 1.4, 1, 2); spill.position.set(0, 0, -.19); spill.target.position.set(0, 0, -1.2); torchVM.add(spill, spill.target);   // a little spill out of the bezel, forward only: lights the fingers round the head, nothing behind the lens
let torchMesh = null; torchModel(m => gltfMat(m)).then(t => { torchMesh = t; torchVM.add(t); t.visible = TORCH.at !== 'head'; });
const glove = pbrMat('leather', { color: 0x4a4440, n: 1.2 });
const arms = makeArms(camera, m => viewmodel(gltfMat(m))), FOREND = toH('rifle', .08, -.006), BOLT = toH('rifle', -.18, .03, .035);   // PC: the jacket-and-glove arms hold the guns
const HAND = {}; for (const side of ['left', 'right']) makeHand(side, glove).then(h => { HAND[side] = h; if (side === 'right') W.hand = h; });
// where the flashlight is: 'left' / 'right' hand, 'chest' (VR strap clip), 'ground' (rests where it fell); 'head' on PC: a headlamp
const TORCH = { at: 'left', vy: 0, rest: false, yaw: 0 };
const torchHeld = () => TORCH.at !== 'ground';
// PC: a headlamp on its strap, 7 cm over the eyes and 4 cm out from the forehead, tipped 3 degrees down (where a
// walker sets it); the lamp body is over the eyes, so it is not drawn and both hands are free
function lampOnHead() { camera.add(torchVM); torchVM.position.set(0, .07, .163 - .04); torchVM.rotation.set(-.05, 0, 0); if (torchMesh) torchMesh.visible = false; }
// The flashlight's frame IS the hand's grip frame (hands.js): beam along the fist from the little finger to the thumb.
// VR: exactly the controller's grip space, so the gloved hand is where the real hand is and the beam goes where the fist points
function torchInGrip(g) { g.add(torchVM); torchVM.position.set(0, 0, 0); torchVM.rotation.set(0, 0, 0); if (torchMesh) torchMesh.visible = true; }
lampOnHead();

const { colliders, treesNear, logsNear, solids, updateLod, trees } = buildWorld(scene);
const weather = makeWeather({ scene, solids, isPC: !navigator.xr });
warmRays(solids);
const _tn = [], _ln = [];
const avatars = makeAvatars(scene);
const audio = makeAudio();
const net = makeNet({ onStatus: s => { netStatus.textContent = s; }, onPose: avatars.pose, onLeave: s => { voice.leave(s); avatars.leave(s); forget(s); }, onNoise: remoteNoise, onShot: remoteShot, onHit: d => body.hit(PARTS[d.p], d.d), onCreature: d => creature.receive(d), onFail: never => { if (P.in) { if (never) P.in = false; goIn(); msg(net.status, 6); } },   // no game to join (or the host left) and you are already past the start screen: your own world if none runs yet, and why
  onRaid: (m, from) => (BUILD_OPS.has(m.op) ? build : THING_OPS.has(m.op) ? things : surv).onNet(m, from), onPeer: slot => { if (surv.on) { net.rsend(surv.snapshot(), slot); net.rsend(build.snapshot(), slot); net.rsend(things.snapshot(), slot); } } });
const BUILD_OPS = new Set(['bput', 'bdoor', 'bdel', 'block', 'bworld']), THING_OPS = new Set(['tput', 'tset', 'tdel', 'tworld']);
let lodT = 0;

// --- building collision against the real meshes (walk in, climb stairs, stopped by walls)
const ray = new THREE.Raycaster(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);
ray.layers.enableAll();   // rays see what the fog cull took off the camera's layer
// Fog cull: past 1.4 V the fog leaves ~0.3 % of a surface, so solids and ground chunks out there go to layer 1
// (not drawn, not in shadow passes). .visible is left alone (hidden colliders stay hidden); rays see every layer.
// Never under 100 m: the moon's shadow box (120 m, recentred every 10 m) must keep its casters.
const fogR = () => Math.max(WEATHER.vis * 1.4, 100);
const FOGC = { list: [], n: -1 };
function fogCull() {
  if (FOGC.n !== solids.length) {   // new pieces built, things placed: re-collect
    FOGC.n = solids.length; FOGC.list = [];
    const add = (o, c, r) => { const ms = []; o.traverse(m => { if (m.isMesh && !m.isSkinnedMesh) { m.layers.mask = 1; ms.push(m); } });   // starts as drawn: what the last list had hidden is judged again
      FOGC.list.push({ o, ms, c, r, far: false }); };
    for (const m of solids) if (m.userData.c) add(m, m.userData.c, m.userData.r);
    for (const m of scene.getObjectByName('terrain')?.children || []) { m.geometry.computeBoundingSphere(); add(m, m.geometry.boundingSphere.center, m.geometry.boundingSphere.radius); }
  }
  const R = fogR(); let near = false;
  for (const e of FOGC.list) {
    const far = Math.hypot(e.c.x - P.x, e.c.z - P.z) - e.r > (e.o.userData.interior ? 35 : R);   // rooms and stairs: only from close by (walls hide them)
    if (far !== e.far) { e.far = far; for (const m of e.ms) m.layers.mask = far ? 2 : 1; if (!far && e.o.userData.interior) near = true; }
  }
  if (near) shadows.world();   // rooms coming into range join the shadow maps
}
const STEP = .45, BODY_R = .3;
const _near = [], _n = new THREE.Vector3();
function nearSolids(x, z) { _near.length = 0; for (const m of solids) if (m.userData.c && Math.hypot(m.userData.c.x - x, m.userData.c.z - z) < m.userData.r + 2) _near.push(m); return _near; }
function floorAt(x, z, feet, near) {  // highest walkable surface at most STEP above the feet
  let y = groundAt(x, z, feet);   // the forest floor, or (in a bunker below it) nothing: the bunker floors are solids
  if (near.length) {
    ray.set(_o.set(x, feet + STEP + .05, z), DOWN); ray.far = STEP + 30;
    for (const h of ray.intersectObjects(near, false)) { if (h.face && Math.abs(_n.copy(h.face.normal).transformDirection(h.object.matrixWorld).y) > .55) { y = Math.max(y, h.point.y); break; } }
  }
  for (const l of logsNear(x, z, .3, _ln)) {   // fallen trunks: their round top, a little over a normal step (your foot is beside it on lower ground)
    const ex = l.bx - l.ax, ez = l.bz - l.az, t = THREE.MathUtils.clamp(((x - l.ax) * ex + (z - l.az) * ez) / (ex * ex + ez * ez), 0, 1), d = Math.hypot(x - l.ax - ex * t, z - l.az - ez * t);
    if (d < l.r) { const top = l.ay + (l.by - l.ay) * t + Math.sqrt(l.r * l.r - d * d); if (top <= feet + STEP + .15) y = Math.max(y, top); }
  }
  return y;
}
function wallSlide(x, z, dx, dz, feet, near) {  // two horizontal rays (knee, chest); slide along what they hit
  const len = Math.hypot(dx, dz); if (!len || !near.length) return [dx, dz];
  for (const hgt of [.5, 1.3]) {
    _d.set(dx / len, 0, dz / len); ray.set(_o.set(x, feet + hgt, z), _d); ray.far = len + BODY_R;
    const h = ray.intersectObjects(near, false)[0]; if (!h || !h.face) continue;
    const n = _n.copy(h.face.normal).transformDirection(h.object.matrixWorld); n.y = 0; if (n.lengthSq() < .01) continue; n.normalize();
    if (n.x * dx + n.z * dz > 0) n.negate();
    const into = dx * n.x + dz * n.z, keep = Math.max(0, h.distance - BODY_R) / len;
    dx -= n.x * into * (1 - keep); dz -= n.z * into * (1 - keep);
  }
  return [dx, dz];
}
function collide(nx, nz) {
  for (const c of treesNear(nx, nz, 2, _tn)) {
    const dx = nx - c.x, dz = nz - c.z, d = Math.hypot(dx, dz), m = c.r + BODY_R;
    if (d < m && d > 1e-4) { nx = c.x + dx / d * m; nz = c.z + dz / d * m; }
  }
  const L = SIZE / 2 - 3; return [THREE.MathUtils.clamp(nx, -L, L), THREE.MathUtils.clamp(nz, -L, L)];
}
// one move of the body: walls, trees, then floor / stairs / falling
const MAX_SLOPE = 1.1;   // ~48 degrees: steeper ground (cliffs, quarry walls) cannot be climbed on foot
function moveBody(dx, dz, dt) {
  const near = nearSolids(P.x, P.z);
  const [mx, mz] = wallSlide(P.x, P.z, dx, dz, P.y, near);
  const [nx, nz] = collide(P.x + mx, P.z + mz), d = Math.hypot(nx - P.x, nz - P.z), g1 = groundAt(nx, nz, P.y), rise = g1 - groundAt(P.x, P.z, P.y);
  if (!(d > 1e-4 && rise > .05 + d * MAX_SLOPE && g1 > P.y + .1)) { P.x = nx; P.z = nz; }
  const fl = floorAt(P.x, P.z, P.y, near);
  if (fl >= P.y - .02) { P.y = fl; P.vy = 0; P.woke = false; } else { P.vy -= 9.81 * dt; P.y = Math.max(fl, P.y + P.vy * dt); if (P.y === fl) { if (!P.woke) body.fall(-P.vy); P.vy = 0; P.woke = false; } }
}

// --- player (real speeds: walk 1.4 m/s, jog 3.5, crouch 0.8; eye 1.68 m, crouched 1.05 m)
const SPAWN = (() => {   // west spawn facing east; ?at=N starts beside area N (testing)
  const n = +new URLSearchParams(location.search).get('at'), a = MAP.areas.find(a => a.id === n);
  if (a) return [a.x, a.z + (a.r ? a.r * .75 : a.h * .62), 0];
  const w = MAP.spawns.find(s => s.side === 'W'); return [w.x, w.z, -Math.PI / 2];
})();
const P = { x: SPAWN[0], z: SPAWN[1], y: heightAt(SPAWN[0], SPAWN[1]), vy: 0, spd: 0, yaw: SPAWN[2], pitch: 0, eye: 1.68, crouch: false, flash: true, bob: 0, in: false };   // in: past the start screen (until then nobody, the creature included, meets you)
const keys = {}, scare = { t: 0, was: false };   // scare: the view turning to the creature when it screams at you
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'KeyF' && !e.repeat) toggleFlash();
  if (e.code === 'KeyL' && !e.repeat) ledNext();
  if (e.code === 'KeyC' && !e.repeat) P.crouch = !P.crouch;
  if (e.code === 'KeyM' && !e.repeat) toggleMap();
  if (e.code === 'KeyV' && !e.repeat) voice.toggle();
  if (e.code === 'Tab' || e.code === 'KeyI') { e.preventDefault(); if (!e.repeat) toggleGear(); }
  if (e.code === 'Escape' && ui.open && ui.mode === 'inv') ui.hide();
  if (e.code === 'F8') {   // crate placement: the crates.js line for a spot 1.2 m in front of you, facing you
    e.preventDefault();
    const x = P.x - Math.sin(P.yaw) * 1.2, z = P.z - Math.cos(P.yaw) * 1.2, low = P.y < heightAt(x, z) - 1 ? `, y: ${P.y.toFixed(2)}` : '';   // y only below the forest floor (bunkers)
    const line = `{ kind: 'crate', x: ${x.toFixed(1)}, z: ${z.toFixed(1)}${low}, ry: ${P.yaw.toFixed(2)} },`;
    navigator.clipboard?.writeText(line).catch(() => {}); console.log(line); msg('Copied for crates.js: ' + line, 8);
  }
  if (body.dead || e.repeat || !surv.on) return;
  if (e.code === 'Escape' && things.cancel()) return;
  if (things.placing() && e.code === 'KeyR') { things.turn(); return; }
  if (e.code === 'KeyE') { if (ui.open) ui.hide(); else if (!torchPickPC()) { const d = build.doorAt(); if (d) build.useDoor(d); else if (!things.useAt()) interact(); } }
  if (e.code === 'KeyH') { if (!build.on) W.select(null); build.toggle(); }
  if (e.code === 'KeyQ' && build.on) build.next(1);
  if (build.on) {   // building: number keys pick the piece, R turns it, X takes your piece down
    if (/^Digit[1-9]$/.test(e.code)) { build.select(+e.code.slice(5) - 1); return; }
    if (e.code === 'KeyR') { build.turn(); return; }
    if (e.code === 'KeyX') { build.demolish(); return; }   // a building piece, or a placed thing
  }
  if (e.code === 'KeyX' && !things.takeAt() && TORCH.at === 'ground') torchPickPC();   // a flashlight left on the ground in VR: X puts it on as the headlamp
  if (e.code === 'KeyG') useFirst(['flare']);
  if (e.code === 'Digit1') W.select('pistol');
  if (e.code === 'Digit2') W.select('rifle');
  if (e.code === 'Digit3') W.select(null);
  if (e.code === 'KeyR') W.reload();
  if (e.code === 'KeyT') W.suppressor();
  if (e.code === 'KeyK') W.check();
  if (e.code === 'KeyB') dress();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('mousemove', e => {
  if (document.pointerLockElement !== renderer.domElement) return;
  const k = .0022 * camera.fov / 72;   // slower through the scope
  P.yaw -= e.movementX * k; P.pitch = THREE.MathUtils.clamp(P.pitch - e.movementY * k, -1.45, 1.45);
});
addEventListener('wheel', e => { if (build.on && document.pointerLockElement === renderer.domElement) build.next(Math.sign(e.deltaY)); });
function press(btn) { if (body.dead) return; if (things.placing()) { if (btn === 0) things.place(); if (btn === 2) things.cancel(); return; } if (btn === 0 && build.on) { build.place(); return; } if (btn === 0) W.trigger(true); if (btn === 2) W.aiming = true; }
addEventListener('mousedown', e => { if (document.pointerLockElement === renderer.domElement) press(e.button); });
addEventListener('mouseup', e => { if (e.button === 0) W.trigger(false); if (e.button === 2) W.aiming = false; });
addEventListener('contextmenu', e => e.preventDefault());
// --- body and guns (BRIEF step 6)
const body = makeBody();
const msgEl = document.getElementById('msg'); let msgT = 0;
const msg = (t, s = 2.5) => { msgEl.textContent = onPhone(t); msgT = s; if (renderer.xr.isPresenting) vrMsg(t); };
const floorY = (x, z, y = heightAt(x, z) + .2) => floorAt(x, z, y - STEP, nearSolids(x, z));
// --- the persistent world: containers that refill, your gear, death and waking up again; the gear screen
const survOpt = { scene, camera, audio, body, net, P, heightAt, floorY, msg, avatars, wind: WIND,
  emit: (k, x, y, z) => emit(k, x, y, z, net.hostTime(), net.slot), dirty: () => { if (ui) ui.dirty = true; },
  onSpawn: fresh => {   // placed in the world: freshly woken, or back where you left
    P.woke = !fresh;   // a saved place whose ground has been reshaped since: the first drop onto it breaks no legs
    ui?.hide(); deadEl.style.display = 'none'; ownX = P.x; ownZ = P.z; P.flash = true; TORCH.at = 'left';
    if (renderer.xr.isPresenting) { rig.position.set(P.x, P.y, P.z); rig.rotation.y = P.yaw; }
    if (fresh) msg('You wake up in the cold. Find light, ammunition, something to eat.', 6);
  } };
survOpt.onUse = it => it.id === 'hammer' || it.id === 'padlock' ? build.useItem(it) : things.useItem(it);
const surv = makeSurvival(survOpt);
const lockMouse = () => { if (!renderer.xr.isPresenting && !TOUCH.on) renderer.domElement.requestPointerLock()?.catch?.(() => {}); };
const ui = makeInvUI({ world: surv, msg, audio, P, onClose: () => { if (!body.dead) lockMouse(); },   // mouse look comes back however the screen was closed
  emit: (k, x, y, z) => emit(k, x, y, z, net.hostTime(), net.slot) });
scene.add(ui.sheet);
function toggleGear() { if (ui.open && ui.mode === 'inv') ui.hide(); else if (!ui.open && surv.on && !body.dead) { ui.show(null, renderer.xr.isPresenting); if (renderer.xr.isPresenting) ui.place(camera); } }
function interact() {   // E / left grip: search the container in reach, or (held) start the generator
  const t = surv.target(); if (!t || t.gen) return;
  if (t.key && !surv.has(t.key)) { msg(`Locked (needs ${ITEMS[t.key].n})`); audio.mech('dry'); return; }
  ui.show(t, renderer.xr.isPresenting); if (renderer.xr.isPresenting) ui.place(camera);
}
function useFirst(ids) { for (const id of ids) { const it = surv.inv.find(it => it.id === id); if (it) { surv.use(it); return true; } } return false; }
function dress() {   // quick treatment: a tourniquet for an arterial limb bleed, else a dressing
  const heavyLimb = body.bleeds.some(b => b.rate > 10 && /arm|leg/.test(b.part));
  if (!body.bleeds.length) { msg('Not bleeding'); return; }
  if (!useFirst(heavyLimb ? ['tourniquet', 'dressing'] : ['dressing'])) msg('No dressings');
}
// VR: the same messages on a small strip low in the view (head-locked text is the only way to read them in the headset)
const vrMsgC = document.createElement('canvas'); vrMsgC.width = 1024; vrMsgC.height = 64;
const vrMsgT = new THREE.CanvasTexture(vrMsgC), vrMsgM = new THREE.Mesh(new THREE.PlaneGeometry(.64, .04), new THREE.MeshBasicMaterial({ map: vrMsgT, transparent: true, depthTest: false, fog: false }));
vrMsgM.position.set(0, -.2, -.7); vrMsgM.renderOrder = 11; vrMsgM.visible = false; camera.add(vrMsgM);
function vrMsg(t) { const g = vrMsgC.getContext('2d'); g.clearRect(0, 0, 1024, 64); g.font = '26px ui-monospace,monospace'; g.fillStyle = '#c9c8d6'; g.textAlign = 'center'; g.fillText(t, 512, 40, 1000); vrMsgT.needsUpdate = true; vrMsgM.visible = true; }
const W = survOpt.W = makeWeapons({ scene, camera, rig, renderer, audio, body, heightAt: groundAt, floorY, solids, treesNear, logsNear, avatars, msg, inv: surv.gunInv, carrying: () => surv.carrying(),
  onSolidHit: (m, E) => build.hit(m, E),
  onShot: d => { const kind = shotKind(d); emit(kind, d.x, d.y, d.z, net.hostTime(), net.slot); net.shot(d); creature.shot(d.x, d.y, d.z, d.dx, d.dy, d.dz); },
  onHitPlayer: (slot, part, dmg) => net.hit(slot, PARTS.indexOf(part), dmg),
  kick: (dp, dy) => { if (!renderer.xr.isPresenting) { P.pitch = Math.min(1.45, P.pitch + dp); P.yaw += dy; } },
  haptic: (k, ms) => handOf.right?.src.gamepad?.hapticActuators?.[0]?.pulse(k, ms) });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; W.trigger(false); W.aiming = false; });   // the releases go to the other window: let go of everything
// building with a hammer (build.js): aimed with the view, in VR with the right hand's ray
const _ao = new THREE.Vector3();
const aimFrom = (p, d) => { const r = renderer.xr.isPresenting && XRAY.right; if (r) { r.getWorldPosition(p); r.getWorldDirection(_ao); d.copy(_ao).negate(); } else { camera.getWorldPosition(p); camera.getWorldDirection(d); } };
// placed things (things.js): the generator, lamps on cables, the lantern, furniture
const things = makeThings({ scene, solids, heightAt, floorY, surv, net, msg, audio, P, pid: PID, aimFrom, xr: () => renderer.xr.isPresenting, emit: (k, x, y, z) => emit(k, x, y, z, net.hostTime(), net.slot) });
const build = makeBuild({ scene, solids, heightAt, treesNear, surv, net, msg, audio, P, xr: () => renderer.xr.isPresenting, aimFrom, things, touch: TOUCH.on });
// walls, roofs, doors and crowns stop the moon, lamps and flashlights; the map is redrawn when the world changes
const shadows = makeShadows({ renderer, scene, moon, solids, trees, lamps: things.pool, torches: [flash, ...avatars.torches],
  sig: () => { let k = 0; for (const b of build.list) if (b.open) k++; return solids.length * 1000 + k; } });
flash.shadow.camera.far = 70; flash.shadow.mapSize.set(1024, 1024);   // the HIGH beam reaches ~60 m: its shadows go as far
const load = () => KIT_KG + W.carried() + surv.weight();
const shotKind = d => d.w ? (d.sup ? 'rifleSup' : 'rifle') : (d.sup ? 'supp' : 'shot');
const deadEl = document.getElementById('dead');
body.onDeath = () => { W.trigger(false); W.aiming = false; deadEl.style.display = 'flex'; ui.hide(); surv.died();
  setTimeout(() => { ui.showDead([...avatars.list.values()].some(a => !a.dead && a.buf.length), where => surv.respawn(where), renderer.xr.isPresenting); if (renderer.xr.isPresenting) ui.place(camera); }, 2500); };
body.onBeat = hr => { if (hr > 115 || body.blood < 4400) audio.beat(Math.min(1, (hr - 100) / 60 + (5000 - body.blood) / 1500)); };
function ledNext() {   // the tail switch's next setting (on whether the light is on or off)
  if (!torchHeld()) return;
  ledMode = (ledMode + 1) % LED.length; localStorage.setItem('gs.led', ledMode); audio.click(); msg('Flashlight: ' + LED[ledMode].name, 2);
}
function toggleFlash() {
  if (!torchHeld()) { msg('The flashlight is on the ground'); return; }
  P.flash = !P.flash; adapt.flashT = 0; audio.click();
  emit('click', P.x, P.y + 1.2, P.z, net.hostTime(), net.slot); net.noise(KINDS.indexOf('click'), P.x, P.y + 1.2, P.z);
}
// --- the flashlight as a thing: put down, picked up, passed between hands, clipped to the chest strap (VR)
const _tp = new THREE.Vector3(), _tp2 = new THREE.Vector3(), _tq = new THREE.Quaternion(), _te = new THREE.Euler();
torchVM.rotation.order = 'YXZ';
let dropTold = false;
function torchDrop(ahead = 0) {   // let go: it falls to the floor and lies on its side, still shining where it points
  torchVM.getWorldPosition(_tp); torchVM.getWorldQuaternion(_tq); _te.setFromQuaternion(_tq, 'YXZ');
  if (ahead) { camera.getWorldDirection(_tp2); _tp2.y = 0; _tp2.normalize(); camera.getWorldPosition(_tp).addScaledVector(_tp2, ahead); _tp.y -= .5; }
  scene.add(torchVM); torchVM.position.copy(_tp); torchVM.rotation.set(0, _te.y, 1.2);
  TORCH.at = 'ground'; TORCH.vy = 0; TORCH.rest = false; audio.mech('cloth');
  if (!dropTold && renderer.xr.isPresenting) { dropTold = true; msg('Flashlight put down. Grip at your chest to clip it on instead', 4); }
}
function torchReach(p, r) { torchVM.getWorldPosition(_tp2); return p.distanceTo(_tp2) < r; }
function torchTake(side) { TORCH.at = side; TORCH.rest = false; audio.mech('cloth'); }
function chestPoint(out) {   // the strap clip, left of the sternum
  camera.getWorldPosition(out); camera.getWorldDirection(_tp2); _tp2.y = 0; _tp2.normalize();
  return out.set(out.x + _tp2.x * .13 + _tp2.z * .1, out.y - .34, out.z + _tp2.z * .13 - _tp2.x * .1);
}
function torchGrip(side) {   // a grip press: the flashlight in this hand clips on (at the chest) or is put down; a free hand takes it in reach
  const g = handOf[side]?.grip; if (!g) return false;
  g.getWorldPosition(_tp);
  if (TORCH.at === side) {
    if (_tp.distanceTo(chestPoint(_tp2)) < .22) { TORCH.at = 'chest'; audio.mech('cloth'); } else torchDrop();
    return true;
  }
  const free = side === 'right' ? !W.cur : !W.leftBusy();
  if (free && torchReach(_tp, .16)) { torchTake(side); return true; }
  return false;
}
function torchNearPC() {   // on the ground within 1.7 m in front of you
  if (TORCH.at !== 'ground') return false;
  camera.getWorldPosition(_tp); torchVM.getWorldPosition(_tp2); const d = _tp2.sub(_tp), r = Math.hypot(d.x, d.z);
  camera.getWorldDirection(_tp); return r < 1.7 && (r < .6 || (d.x * _tp.x + d.z * _tp.z) / r > .55);
}
function torchPickPC() { if (!torchNearPC()) return false; torchTake('left'); return true; }
function torchTick(dt, xr) {   // where the flashlight and both hands are this frame
  if (TORCH.at === 'ground') {
    if (torchVM.parent !== scene) scene.add(torchVM);
    if (!TORCH.rest) {
      TORCH.vy -= 9.81 * dt; const p = torchVM.position; p.y += TORCH.vy * dt;
      const f = floorY(p.x, p.z, p.y + .3) + .022;   // lying on its side: the body's radius above the floor
      if (p.y <= f) { p.y = f; TORCH.rest = true; audio.mech('drop', p); }
    }
  } else if (xr) {
    const g = handOf[TORCH.at]?.grip;
    if (g) { if (torchVM.parent !== g) torchInGrip(g); }
    else {   // on the strap (or that hand's controller is gone): beam ahead, tipped a little down
      if (TORCH.at !== 'chest') TORCH.at = 'chest';
      if (torchVM.parent !== scene) scene.add(torchVM);
      chestPoint(torchVM.position); camera.getWorldDirection(_tp2); torchVM.rotation.set(-.12, Math.atan2(-_tp2.x, -_tp2.z), 0);
    }
  } else { if (TORCH.at !== 'head') { TORCH.at = 'head'; lampOnHead(); } }
  if (torchMesh && (TORCH.at === 'left' || TORCH.at === 'right')) torchMesh.rotation.z = TORCH.at === 'left' ? Math.PI / 2 : -Math.PI / 2;   // its switch under the thumb
  for (const side of ['left', 'right']) {
    const H = HAND[side]; if (!H) continue;
    H.obj.visible = !!xr || !arms.ready;   // PC: the arms model draws the hands; the gloved hand only marks where the right one grips
    if (side === 'right' && W.cur && W.guns[W.cur].holder?.visible) continue;   // on the gun (weapons.js mounts it)
    if (TORCH.at === side) H.attach(torchVM, 'torch');
    else if (xr && handOf[side]) { H.attach(handOf[side].grip, 'rest'); H.trigger(handOf[side].src.gamepad?.buttons[0]?.value || 0); }   // empty: on the controller, index on its trigger
    else if (H.root.parent) H.root.removeFromParent();
  }
}
const start = document.getElementById('start');
const netStatus = document.getElementById('netStatus'), codeIn = document.getElementById('code');
const touch = makeTouch({ look: (dx, dy) => { const k = .0055 * camera.fov / 72; P.yaw -= dx * k; P.pitch = THREE.MathUtils.clamp(P.pitch - dy * k, -1.45, 1.45); },
  fire: down => down ? press(0) : W.trigger(false), aim: on => { if (on) { if (!things.cancel()) press(2); } else W.aiming = false; }, aiming: () => W.aiming, gun: () => W.want, building: () => build.on ? 'build' : things.placing() ? 'place' : /\bX (pick|take)/.test(hintTxt) ? 'thing' : '' });
// your own world, unless it runs already or a friend's is on its way (a friend's world left on the start screen does not count)
const startWorld = () => { if (net.role !== 'join' && (!surv.on || surv.guest && !P.in)) { surv.startHost(); build.start(surv.seed); things.start(surv.seed); } };
const goIn = () => { startWorld(); P.in = true; start.style.display = 'none'; touch.show(); };   // past the start screen: ENTER, or ENTER VR
const enter = () => { audio.start(); if (TOUCH.on) document.documentElement.requestFullscreen?.().catch(() => {}); else lockMouse(); goIn(); };
{ const pb = document.getElementById('play'); pb.onclick = enter; pb.disabled = false; pb.textContent = 'ENTER'; }   // ready: the world is built
// shader warm-up: compile every material in the scene, hidden ones too (muzzle flash, flare, ghosts), before it
// first shows, so nothing stalls the frame the first time it appears; again as late models finish loading
function warmShaders() {
  const hid = []; scene.traverse(o => { if (!o.visible) { hid.push(o); o.visible = true; } });
  try { renderer.compile(scene, camera); } finally { for (const o of hid) o.visible = false; }
}
for (const t of [1500, 8000, 20000]) setTimeout(warmShaders, t);
const voice = makeVoice({ net, audio, avatars, P, walls: wallsBetween, emit: (k, x, y, z) => emit(k, x, y, z, net.hostTime(), net.slot), msg });
// the creature (BRIEF 4): one, host-owned, rests in the quarry lair cave
const creature = makeCreature({ scene, net, audio, P, avatars, body, heightAt, treesNear, lair: [-273.7, 46.5], walls: (ax, ay, az, bx, by, bz) => wallsBetween(ax, ay, az, bx, by, bz, true) });
document.getElementById('hostBtn').onclick = () => { audio.start(); voice.start(); net.host(); startWorld(); };
document.getElementById('joinBtn').onclick = () => { audio.start(); voice.start(); if (/^\d{4}$/.test(codeIn.value)) net.join(codeIn.value, navigator.xr ? 'vr' : 'pc'); else netStatus.textContent = 'enter the 4-digit code'; };
{ const q = new URLSearchParams(location.search); if (q.has('host')) { net.host(); setTimeout(startWorld); } if (q.get('join')) { codeIn.value = q.get('join'); net.join(q.get('join'), 'pc'); } }
renderer.domElement.addEventListener('click', () => { audio.start(); if (net.role !== 'off') voice.start(); if (!ui.open) lockMouse(); });

// --- VR: comfort settings (smooth or snap turn), hands, room-scale walking that walls stop
const VR = { turn: localStorage.getItem('gs.turn') || 'snap', snapArmed: true, vig: 0, run: false, trigT: 0, trigM: false };
const vrBtn = VRButton.createButton(renderer);
vrBtn.style.position = 'static'; vrBtn.style.marginTop = '4px'; start.appendChild(vrBtn);
vrBtn.addEventListener('click', () => audio.start());
const turnBtn = document.createElement('button');
const turnLbl = () => { turnBtn.textContent = `VR TURNING: ${VR.turn === 'snap' ? 'SNAP 30°' : 'SMOOTH'}`; };
turnBtn.onclick = () => { VR.turn = VR.turn === 'snap' ? 'smooth' : 'snap'; localStorage.setItem('gs.turn', VR.turn); turnLbl(); };
turnLbl(); start.appendChild(turnBtn);
const hands = [0, 1].map(i => { const g = renderer.xr.getControllerGrip(i); rig.add(g); return g; });
const rays = [0, 1].map(i => { const r = renderer.xr.getController(i); rig.add(r); return r; });   // pointing ray: the gun's barrel follows it
const XRAY = { left: null, right: null };
const handOf = { left: null, right: null };
hands.forEach((g, i) => {
  g.addEventListener('connected', e => {
    handOf[e.data.handedness] = { grip: g, src: e.data };
    W.xrConnect(e.data.handedness, g, rays[i]); XRAY[e.data.handedness] = rays[i];
  });
  g.addEventListener('disconnected', e => { if (handOf[e.data.handedness]?.grip === g) handOf[e.data.handedness] = null; });
});
renderer.xr.addEventListener('sessionstart', () => {
  goIn();   // before the rig: it may put you somewhere else
  if (ui.open && ui.mode === 'inv') ui.hide(); setTimeout(() => { if (renderer.xr.isPresenting) ui.toXR(camera); }, 600);   // dead: the wake-up sheet, once the headset has told where it is
  LOOK.uXR.value = 1; if (TORCH.at === 'head') TORCH.at = 'left';   // the headset: back in the hand
  rig.position.set(P.x, P.y, P.z); rig.rotation.set(0, P.yaw, 0); camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0);
});
renderer.xr.addEventListener('sessionend', () => { ui.flat(); LOOK.uXR.value = 0; if (TORCH.at !== 'ground') TORCH.at = 'head'; rig.rotation.set(0, 0, 0); W.xrEnd(); });
const _hw = new THREE.Vector3(), _hp = new THREE.Vector3(), _q = new THREE.Quaternion();
const btnPrev = { right: [], left: [] };
const XE = { left: false, right: false };   // grip presses this frame, taken by whoever uses them
const XGP = { edge: (h, i) => i === 1 ? XE[h] : pressed(h, i), value: (h, i) => handOf[h]?.src.gamepad?.buttons[i]?.value || 0 };
function pressed(hand, i) { const gp = handOf[hand]?.src.gamepad, b = !!gp?.buttons[i]?.pressed, was = btnPrev[hand][i]; btnPrev[hand][i] = b; return b && !was; }
function xrUpdate(dt) {
  const L = handOf.left?.src.gamepad, R = handOf.right?.src.gamepad;
  const lx = L?.axes[2] || 0, ly = L?.axes[3] || 0, rx = R?.axes[2] || 0;
  // 1) real head movement: the body follows the head, walls and trees stop it (rig pushed back)
  camera.getWorldPosition(_hw);
  moveBody(_hw.x - P.x, _hw.z - P.z, 0);   // no time passes here: the stick step below does the falling
  // 2) stick locomotion relative to where the head looks
  if (pressed('left', 3)) VR.run = !VR.run;   // left stick click: jog
  const mag = Math.hypot(lx, ly);
  if (mag > .15) {
    camera.getWorldDirection(_hp); _hp.y = 0; _hp.normalize();
    if (VR.run && !body.canRun()) VR.run = false;   // out of breath, a bad leg, too little blood: no jog
    const spd = (VR.run ? 3.5 : 1.4) * Math.min(1, mag) * body.speedK(load()) * (body.dead ? 0 : 1);   // the load and wounds slow you as on PC
    const fx = _hp.x, fz = _hp.z, sx = -fz, sz = fx;   // forward and right
    moveBody((fx * -ly + sx * lx) / mag * spd * dt, (fz * -ly + sz * lx) / mag * spd * dt, dt);
  } else { VR.run = false; moveBody(0, 0, dt); }
  // 3) turning about the head
  let turn = 0;
  if (VR.turn === 'snap') { if (Math.abs(rx) > .7 && VR.snapArmed) { turn = -Math.sign(rx) * Math.PI / 6; VR.snapArmed = false; } if (Math.abs(rx) < .3) VR.snapArmed = true; }
  else if (Math.abs(rx) > .15) turn = -rx * 2.2 * dt;
  if (turn) {
    camera.getWorldPosition(_hw);
    rig.position.sub(_hw).applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn).add(_hw); rig.rotation.y += turn;
  }
  // 4) feet on the floor, head where it is
  camera.getWorldPosition(_hw);
  rig.position.x += P.x - _hw.x; rig.position.z += P.z - _hw.z; rig.position.y = P.y;
  P.yaw = rig.rotation.y;
  // 5) buttons: left trigger flashlight, X map, Y dress a wound; the right hand and left grip work the gun
  // grips: each grip's press this frame goes to the flashlight first, then a container (left), then the gun
  XE.left = pressed('left', 1); XE.right = pressed('right', 1);
  if (!body.dead) for (const side of ['left', 'right']) if (XE[side] && torchGrip(side)) XE[side] = false;
  const ts = TORCH.at === 'chest' ? 'left' : TORCH.at;   // the trigger of the hand holding it switches it (on the strap: the left)
  // that hand's trigger: a click switches it on / off, held half a second steps the LED setting (the tail switch)
  if (!ui.open && (ts === 'left' || ts === 'right')) {
    const down = !!handOf[ts]?.src.gamepad?.buttons[0]?.pressed;
    if (down) { if ((VR.trigT += dt) >= .5 && !VR.trigM) { VR.trigM = true; ledNext(); } }
    else { if (VR.trigT > 0 && !VR.trigM) toggleFlash(); VR.trigT = 0; VR.trigM = false; }
  }
  if (pressed('left', 4)) vrMapToggle();   // X: hold the map
  if (pressed('left', 5)) dress();
  if (ui.open) {   // the gear sheet: right ray points, trigger moves, A uses, B (or right stick click) closes
    const R = handOf.right && rays.find(r => r === XRAY.right); const px = R ? ui.ray(R) : null;
    if (px) { ui.hoverAt(...px); if (pressed('right', 0)) ui.click(...px, false); if (pressed('right', 4)) ui.click(...px, true); }
    if (ui.mode === 'inv' && (pressed('right', 5) || pressed('right', 3))) ui.hide();
  } else if (!body.dead && surv.on) {
    if (pressed('right', 3)) { if (build.on) build.demolish(); else toggleGear(); }
    const t = surv.target(), L = handOf.left;
    if (L && XE.left) { L.grip.getWorldPosition(_hp); const d = build.doorNear(_hp, .9); if (d) { XE.left = false; build.useDoor(d); } else if (things.useNear(_hp)) XE.left = false; }   // left grip at a door: open or close it; at a thing: use it
    if (t && !t.gen && L && XE.left) { L.grip.getWorldPosition(_hp); if (Math.hypot(_hp.x - t.x, _hp.z - t.z) < .9) { XE.left = false; interact(); } }
    surv.useGen(dt, !!(t?.gen && (handOf.left?.src.gamepad?.buttons[1]?.pressed)));
    if (things.placing()) { if (pressed('right', 0)) things.place(); if (pressed('right', 5)) things.cancel(); if (XE.right) { XE.right = false; things.turn(); } }   // a thing in hand: right trigger places, grip turns, B cancels
    else if (build.on) { if (pressed('right', 0)) build.place(); if (pressed('right', 4)) build.next(1); if (pressed('right', 5)) build.toggle(); if (XE.right) { XE.right = false; build.turn(); } }   // building: right trigger builds, A next piece, right grip turns, right stick click takes down, B done
    else W.xrHands(dt, XGP, { left: TORCH.at === 'left', right: TORCH.at === 'right' });
  }
  // comfort vignette while the stick moves you or turns you smoothly
  const target = mag > .15 || (VR.turn === 'smooth' && Math.abs(rx) > .15) ? 1 : 0;
  VR.vig += (target - VR.vig) * Math.min(1, dt * 6); LOOK.uVig.value = VR.vig * .8;
  const vp = renderer.xr.getCamera().cameras[0]?.viewport; if (vp) LOOK.uFB.value.set(vp.z * 2, vp.w);
}

// --- dark adaptation (BRIEF 2b, lightly time-compressed): beam on = eyes light-adapted to what it lands on;
// beam off = slow cone recovery (~25 s) then slower rod adaptation (~4 min) to a still-poor night sensitivity.
const EXP_BEAM = 9, EXP_DARK0 = 15, EXP_DARK = 32, T_CONE = 25, T_ROD = 240;
const adapt = { exp: EXP_BEAM, flashT: 0 };
// illuminance on the hit E = cd / d^2, its luminance E*rho/pi sets how bright the eye sees the beam
// Metered at four points of the beam, not one: down its axis and 6, 13 and 22 degrees below it, with the beam's own
// share there. A level beam's axis can end 60 m off while its spill lands on the ground at your feet.
const _fw = new THREE.Vector3(), _fo = new THREE.Vector3(), _hits = [], METER = [[0, 1], [6, .9], [13, .3], [22, .11]].map(([a, k]) => ({ y: -Math.sin(a * Math.PI / 180), z: -Math.cos(a * Math.PI / 180), k, e: 0 }));
let meterI = 0;
function beamMeter(m) {   // light landing on the surface at one of the points, per candela
  flash.getWorldPosition(_fo); _fw.set(0, m.y, m.z).transformDirection(lamp.matrixWorld);
  let d = 60, lean = 1;   // lean: ground is struck at a slant
  for (let t = .5; t < d; t += .5) { const y = _fo.y + _fw.y * t; if (y < groundAt(_fo.x + _fw.x * t, _fo.z + _fw.z * t, y)) { d = t; lean = Math.max(.08, -_fw.y); break; } }   // ground
  { ray.set(_fo, _fw); ray.far = d; _hits.length = 0; ray.intersectObjects(solids, false, _hits); if (_hits.length) { d = _hits[0].distance; lean = 1; } }
  const fl = Math.hypot(_fw.x, _fw.z) || 1, dx = _fw.x / fl, dz = _fw.z / fl;
  for (const c of treesNear(_fo.x + dx * d / 2, _fo.z + dz * d / 2, d / 2 + 1, _tn)) {   // tree trunks as circles
    if (!c.r) continue; const ox = c.x - _fo.x, oz = c.z - _fo.z, t = ox * dx + oz * dz;
    if (t < 0 || t / fl > d) continue; const px = ox - dx * t, pz = oz - dz * t;
    if (px * px + pz * pz < c.r * c.r && (t - c.r) / fl < d) { d = Math.max(.3, (t - c.r) / fl); lean = 1; }
  }
  m.e = m.k * lean / (d * d);
}
function updateExposure(dt) {
  adapt.flashT += dt;
  let target;
  if (P.flash && torchHeld()) {
    beamMeter(METER[meterI = (meterI + 1) % METER.length]);   // one point a frame
    let top = 0, sum = 0; for (const m of METER) { top = Math.max(top, m.e); sum += m.e; }
    const L = 3000 * (top + sum / METER.length) / 2 * .25 / Math.PI * (LED[ledMode].cd / 3000) ** .45, t = 1 / L; target = THREE.MathUtils.clamp(Math.min(t < .5 ? .5 * (t / .5) ** .75 : t, 2.6 * t), 3e-4, EXP_BEAM);
  }   // the iris closes down only partly: a brighter beam still looks brighter
  else { const c = Math.min(1, adapt.flashT / T_CONE); target = EXP_BEAM + (EXP_DARK0 - EXP_BEAM) * c + (EXP_DARK - EXP_DARK0) * Math.min(1, Math.max(0, adapt.flashT - T_CONE) / T_ROD); }
  const k = target < adapt.exp ? 1 - Math.exp(-dt * 6) : 1 - Math.exp(-dt * .5); // light-adapting is fast, dark-adapting slow
  adapt.exp += (target - adapt.exp) * k;
}

const hud = document.getElementById('hud');
let last = performance.now(), fpsT = 0, fpsN = 0, fps = 0;
function resize() {
  const r = Math.min(devicePixelRatio || 1, TOUCH.on ? 1 : 1.5), w = Math.round(innerWidth * r), h = Math.round(innerHeight * r);   // a scaled PC screen gets its real pixels up to 1.5x; phones keep 1x for speed
  renderer.setSize(w, h, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  post.resize(w, h);
  setSnapRes(Math.round(post.lines * innerWidth / innerHeight), post.lines);
}
addEventListener('resize', resize); resize();

function pcUpdate(dt) {
  const fw = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) + TOUCH.y, st = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + TOUCH.x;   // touch stick: analog
  const run = (keys.ShiftLeft || TOUCH.run) && !P.crouch && fw > 0 && body.canRun() && W.aim < .3;
  const spd = (P.crouch ? .8 : run ? 3.5 : 1.4) * body.speedK(load()) * (body.dead ? 0 : 1);
  P.run = run && (fw || st);
  const len = Math.max(1, Math.hypot(fw, st)), sx = Math.sin(P.yaw), cz = Math.cos(P.yaw);
  moveBody((-sx * fw + cz * st) / len * spd * dt, (-cz * fw - sx * st) / len * spd * dt, dt);
  const moving = P.moving = !!(fw || st) && !body.dead; P.bob += moving ? dt * spd * 2.1 : 0;
  P.eye += ((P.crouch ? 1.05 : 1.68) - P.eye) * Math.min(1, dt * 8);
  rig.position.set(P.x, P.y, P.z);
  camera.position.set(0, P.eye + (moving ? Math.sin(P.bob * 2) * .025 : 0), 0);
  camera.rotation.set(P.pitch, P.yaw, moving ? Math.sin(P.bob) * .006 : 0, 'YXZ');
}

// own pose for the other players (device independent)
const _cq = new THREE.Euler(0, 0, 0, 'YXZ'), _cw = new THREE.Vector3(), poseArr = new Array(14).fill(0);
let lastPx = SPAWN[0], lastPz = SPAWN[1], speed = 0;
function localPose(dt, xr) {
  speed += (Math.hypot(P.x - lastPx, P.z - lastPz) / Math.max(dt, 1e-3) - speed) * Math.min(1, dt * 8); lastPx = P.x; lastPz = P.z;
  camera.getWorldPosition(_cw); _cq.setFromQuaternion(camera.getWorldQuaternion(_q), 'YXZ');
  const a = poseArr; a.length = 8;
  a[0] = P.x; a[1] = P.y; a[2] = P.z; a[3] = _cq.y; a[4] = _cq.x; a[5] = _cw.y - P.y; a[6] = (xr ? 1 : 0) | (P.flash && torchHeld() ? 2 : 0) | W.flags() | (body.dead ? 32 : 0) | ledMode << 6; a[7] = speed;
  if (xr && handOf.left && handOf.right) for (const g of [handOf.left.grip, handOf.right.grip]) { g.getWorldPosition(_cw); a.push(_cw.x - P.x, _cw.y - P.y, _cw.z - P.z); }
  if (P.flash && TORCH.at === 'ground' && !body.dead) { a[6] |= 512; flash.getWorldPosition(_cw); a.push(_cw.x, _cw.y, _cw.z, torchVM.rotation.y); }   // put down and lit: the others see it lie there
  return a;
}

// --- sound and scent from bodies: own steps and other players' steps by the same rules (BRIEF 2b)
const onFloor = (x, y, z) => y > heightAt(x, z) + .15;   // standing on a building floor, not the forest floor
const LOUD = { crouch: .22, walk: .55, run: 1 };
let ownStepD = 0, ownX = SPAWN[0], ownZ = SPAWN[1];
const _wr = new THREE.Raycaster(); _wr.layers.enableAll(); const _wa = new THREE.Vector3(), _wb = new THREE.Vector3(), _wh = [];
function wallsBetween(ax, ay, az, bx, by, bz, see = false) {   // walls / floors crossed (hits closer than 0.4 m are one wall); see: for eyes, chain-link and hidden walking ramps do not count
  _wa.set(ax, ay, az); _wb.set(bx - ax, by - ay, bz - az); const d = _wb.length(); if (d < .5) return 0;
  _wr.set(_wa, _wb.divideScalar(d)); _wr.far = d; _wh.length = 0; _wr.intersectObjects(solids, false, _wh);
  let n = 0, last = -1; for (const h of _wh) { if (see && (h.object.userData.walkOnly || h.object.name.includes('chain|'))) continue; if (h.distance - last > .4) n++; last = h.distance; } return Math.min(3, n);
}
function ownSteps(dt) {
  camera.getWorldPosition(_cw);
  const eyeH = _cw.y - P.y, moved = Math.hypot(P.x - ownX, P.z - ownZ); ownX = P.x; ownZ = P.z;
  if (moved > 3) return;   // teleport / spawn
  const spd = P.spd = moved / Math.max(dt, 1e-3), gait = eyeH < 1.3 ? 'crouch' : spd > 2.4 ? 'run' : 'walk';
  ownStepD += moved; if (ownStepD < .45 + .24 * spd) return; ownStepD = 0;
  audio.step(onFloor(P.x, P.y, P.z) ? 'wood' : 'litter', LOUD[gait]);
  emit(gait, P.x, P.y, P.z, net.hostTime(), net.slot);
}
avatars.onStep = a => {
  const p = a.pos; emit(a.gait, p.x, p.y, p.z, net.hostTime(), a.slot);
  const walls = wallsBetween(p.x, p.y + 1, p.z, P.x, P.y + 1.2, P.z), m = hearMargin(a.gait, p.x, p.z, P.x, P.z, walls);
  if (m < -6) return;   // below the night-time threshold of hearing
  const d = Math.max(1, Math.hypot(p.x - P.x, p.z - P.z));
  audio.step(onFloor(p.x, p.y, p.z) ? 'wood' : 'litter', LOUD[a.gait], p, m - 20 * Math.log10(SOUND[a.gait] / d));
};
function remoteShot(d) {   // another player fired: the round flies here too, the bang arrives at the speed of sound
  const kind = shotKind(d); emit(kind, d.x, d.y, d.z, d.h, d.s); W.remoteShot(d); W.remoteFlash(_wa.set(d.x, d.y, d.z), d.w, d.sup);
  creature.shot(d.x, d.y, d.z, d.dx, d.dy, d.dz);   // the host decides whether the round met the creature
  const walls = wallsBetween(d.x, d.y, d.z, P.x, P.y + 1.2, P.z), m = hearMargin(kind, d.x, d.z, P.x, P.z, walls);
  const dd = Math.max(1, Math.hypot(d.x - P.x, d.y - P.y, d.z - P.z));
  if (m > -6) audio.shot(!!d.w, !!d.sup, { x: d.x, y: d.y, z: d.z }, Math.min(0, m - 20 * Math.log10(SOUND[kind] / dd)), dd / 343);
}
function remoteNoise(d) {
  const kind = KINDS[d.k]; emit(kind, d.x, d.y, d.z, d.h, d.s);
  const walls = wallsBetween(d.x, d.y, d.z, P.x, P.y + 1.2, P.z), m = hearMargin(kind, d.x, d.z, P.x, P.z, walls);
  const dd = Math.max(1, Math.hypot(d.x - P.x, d.z - P.z));
  if (m > -6 && kind === 'click') audio.click(d, m - 20 * Math.log10(SOUND.click / dd));
}
// --- paper map (BRIEF 5b): drawn once from mapdata.js. PC: full screen, as bright as the light you
// read it by. VR: held in the left hand as a real sheet, lit by the moon and your flashlight.
let mapCanvas = null, mapTex = null, mapSheet = null;
const mapView = document.getElementById('mapView'), mapCompass = document.getElementById('mapCompass');
let mapBase = null, mapYouT = 0;
const getMap = () => { if (!mapCanvas) { mapBase = drawMap(); mapCanvas = document.createElement('canvas'); mapCanvas.width = mapBase.width; mapCanvas.height = mapBase.height; drawYou(mapCanvas, mapBase, NAV.x, NAV.z, P.yaw, NAV.rad); } return mapCanvas; };
function toggleMap() {
  const on = mapView.style.display !== 'flex';
  if (on && !mapView.querySelector('canvas')) mapView.prepend(getMap());
  mapView.style.display = on ? 'flex' : 'none';
}
function mapTick(dt) {
  const open = mapView.style.display === 'flex', held = mapSheet?.parent; NAV.tick(P.x, P.z);
  if ((open || held) && (mapYouT -= dt) <= 0) { mapYouT = .25; drawYou(mapCanvas, mapBase, NAV.x, NAV.z, P.yaw, NAV.rad); if (mapTex) mapTex.needsUpdate = true; }   // you-are-here, 4 times a second
  if (open) {
    const dark = Math.max(0, (adapt.exp - EXP_BEAM) / (EXP_DARK - EXP_BEAM));
    mapCanvas.style.filter = `brightness(${P.flash ? .95 : (.12 + .2 * dark).toFixed(2)})`;
    mapCompass.textContent = `compass ${bearing(P.yaw)}`;
  }
}
function vrMapToggle() {
  const L = handOf.left; if (!L) return;
  if (!mapSheet) {
    mapTex = new THREE.CanvasTexture(getMap()); mapTex.colorSpace = THREE.SRGBColorSpace; mapTex.anisotropy = 8;
    mapSheet = new THREE.Mesh(new THREE.PlaneGeometry(.45, .3), psx(new THREE.MeshLambertMaterial({ map: mapTex, side: THREE.DoubleSide })));
    mapSheet.position.set(.08, .06, -.16); mapSheet.rotation.set(-1.05, .25, 0);
  }
  if (mapSheet.parent === L.grip) L.grip.remove(mapSheet); else L.grip.add(mapSheet);
}
const debug = new URLSearchParams(location.search).has('debug') ? makeDebug() : null;
const scopeEl = document.getElementById('scope');
const hintEl = document.getElementById('hint'); let hintTxt = '';
function hint(t) {   // what E would do, for what is in reach
  const s = build.on ? '' : things.hint() || build.hint() || (torchNearPC() ? 'E · pick up the flashlight' : !t ? '' : t.gen ? (surv.gen ? `generator running · ${surv.genF.toFixed(1)} l of diesel` : surv.genF > .05 ? 'hold E · start the generator' : 'generator · the tank is dry (diesel)') : `E · search ${t.kind === 'body' ? 'the body' : t.kind === 'pile' ? 'the dropped items' : ({ crate: 'crate', bag: 'bag', cabinet: 'cabinet', medbox: 'medicine cabinet', milbox: 'military crate', safe: 'safe', armory: 'armory rack' })[t.kind]}`);
  if (s !== hintTxt) { hintTxt = s; hintEl.textContent = onPhone(s); }
}

function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  { const c = camera.getWorldPosition(_camW), t = underground(c.x, c.y, c.z) ? 0 : 1; SKY_K.v += (t - SKY_K.v) * Math.min(1, dt * 3);
    moon.intensity = MOON_LUX * SKY_K.v; hemi.intensity = .025 * SKY_K.v; scene.fog.color.copy(FOG_RAD).multiplyScalar(SKY_K.v);
    // weather: the same spell on every client (world seed + host clock); fog thins the sight, rain soaks and drums
    weather.update(dt, surv.seed || 1, net.hostTime(), c, SKY_K.v);
    scene.fog.density = Math.sqrt(3) / WEATHER.vis; RAIN_WET.value = WEATHER.wet; RAIN_NOW.value = WEATHER.rain; RAIN_T.value = (RAIN_T.value + dt) % 1000; audio.rain(WEATHER.rain * SKY_K.v, weather.cover); }
  const xr = renderer.xr.isPresenting;
  if (xr) xrUpdate(dt); else pcUpdate(dt);
  // body: exertion from the gait, the load carried, the gun held up; breath and pulse heard
  const gait = body.dead ? 'idle' : P.spd > 2.4 ? 'run' : P.spd > .3 ? (camera.position.y < 1.3 && !xr ? 'crouch' : 'walk') : 'idle';
  body.tick(dt, { gait, load: load(), aiming: W.cur ? (xr ? .4 : .25 + .75 * W.aim) : 0, gunKg: W.cur === 'rifle' ? 4.6 : W.cur ? .95 : 0, hold: !xr && keys.Space && W.aim > .5 });
  audio.breathe(body.breathPh, body.dead ? 0 : body.breathDepth);
  W.update(dt, xr, P);
  touch.sync(); torchTick(dt, xr); arms.update(W, HAND.right, xr, FOREND, BOLT);
  if (!xr) { const f = W.scoped() ? 72 / 3.5 : innerWidth < innerHeight ? 95 : 72; if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); } scopeEl.style.display = W.scoped() ? 'block' : 'none'; }
  if ((msgT -= dt) <= 0) { msgEl.textContent = ''; vrMsgM.visible = false; }
  // the world: flares, the cells in the flashlight, upkeep and saving; the gear screen
  surv.update(dt, P.flash && P.in ? LED[ledMode].drain : 0); if (surv.on) { build.update(dt); things.update(dt); }
  if (surv.battery <= 0 && P.flash) { P.flash = false; msg('The flashlight dies'); }
  if (!xr && !ui.open && surv.on) { const t = surv.target(); surv.useGen(dt, !!(t?.gen && keys.KeyE)); hint(t); } else hint(null);
  ui.tick(dt);
  const cell = surv.battery > 20 ? 1 : .15 + .85 * surv.battery / 20;   // the cells sag at the end: the beam yellows and dims
  const L = LED[ledMode], k = cell * cell; ledColor(ledMode, cell, flash.color); spill.color.copy(flash.color);
  flash.intensity = P.flash ? L.cd * k : 0; spill.intensity = P.flash ? .006 * k * L.cd / 3000 : 0;
  updateExposure(dt);
  windTick(dt); SWAY.uWind.value.set(WIND.x, WIND.z, WIND.speed); SWAY.uTime.value += dt;
  const ht = net.hostTime();
  ownSteps(dt); if (P.in) trail(net.slot, P.x, P.z, ht / 1000);
  for (const a of avatars.list.values()) if (a.buf.length) trail(a.slot, a.pos.x, a.pos.z, ht / 1000);
  audio.wind(onFloor(P.x, P.y, P.z)); audio.listen(camera.matrixWorld);
  LOOK.uExp.value = adapt.exp * (.3 + .7 * Math.max(0, body.bloodFrac()) ** .6); LOOK.uFrame.value++;   // blood loss dims the world
  LOOK.uLed.value = (P.flash && !LED[ledMode].white) || [...avatars.list.values()].some(a => a.led && Math.hypot(a.pos.x - P.x, a.pos.z - P.z) < 60) ? 1 : 0;   // a red / green LED near: its colour keeps through the grade
  VM.value = xr ? 1 : Math.min(1, 25 / (LOOK.uExp.value * Math.max(1, flash.intensity)));   // the gun and arms sit just under the lamp: not burnt white
  if ((lodT += dt) > .4) { lodT = 0; updateLod(P.x, P.z, fogR()); fogCull(); }   // trees, saplings, undergrowth tiles; what the fog hides
  shadows.tick(dt, P.x, P.z, P.y);
  net.tick(dt, net.role === 'off' || !P.in ? null : localPose(dt, xr));
  avatars.update(dt, net.hostTime()); voice.update(dt); creature.update(dt, net.hostTime());
  // it screams at you: your head snaps round to it (not in the headset: never move a VR view)
  { const me = creature.tgt === net.slot && creature.pose === 3 && !body.dead && !xr && Math.hypot(creature.x - P.x, creature.z - P.z) < 160;
    if (me && !scare.was) scare.t = .8; scare.was = me;
    if (scare.t > 0) { scare.t -= dt; const dx = creature.x - P.x, dz = creature.z - P.z, k = Math.min(1, dt * 7);
      const yaw = Math.atan2(-dx, -dz), pitch = Math.atan2(heightAt(creature.x, creature.z) + creature.h + 3 - P.y - P.eye, Math.hypot(dx, dz));
      P.yaw += Math.atan2(Math.sin(yaw - P.yaw), Math.cos(yaw - P.yaw)) * k; P.pitch += (THREE.MathUtils.clamp(pitch, -1.2, 1.2) - P.pitch) * k; } }
  camera.getWorldPosition(sky.position);
  if (xr) renderer.render(scene, camera); else post.render(scene, camera);
  mapTick(dt);
  if (debug) debug.draw(dt, P, avatars, ht, seenRange({ x: P.x, z: P.z, yaw: P.yaw, crouch: camera.position.y < 1.3, speed: P.spd, flash: P.flash }, WEATHER.vis, P.x + Math.sin(P.yaw), P.z + Math.cos(P.yaw)));
  fpsT += dt; fpsN++; if (fpsT > .5) { fps = Math.round(fpsN / fpsT); fpsT = fpsN = 0; }
  if (!xr) hud.textContent = `${net.role !== 'off' ? net.status + ' · ' : ''}${fps} fps · flashlight ${P.flash ? 'on' : 'off'} · eyes ${Math.max(0, Math.round(100 * (adapt.exp - EXP_BEAM) / (EXP_DARK - EXP_BEAM)))}% dark-adapted · pulse ${Math.round(body.hr)} · stamina ${Math.round(body.stamina * 100)}%${body.bleeds.length ? ' · bleeding' : ''} · load ${load().toFixed(1)} kg`;
}
renderer.setAnimationLoop(frame);
window.__gs = { P, voice, creature, weather, WEATHER, adapt, body, W, surv, build, things, ui, camera, rig, scene, colliders, solids, heightAt, VR, LOOK, renderer, net, avatars, audio, WIND, EVENTS, CRUMBS, smell, hearMargin, TORCH, HAND, torchVM };
