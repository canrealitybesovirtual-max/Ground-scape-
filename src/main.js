// Ground-scape step 1: look test. Physical light (lux / candela), dark adaptation, fog by
// meteorological visibility, PC walker. See BRIEF.md 2b for the numbers.
import * as THREE from 'three';
import { makePost } from './post.js';
import { buildWorld, heightAt, setSnapRes, SIZE } from './world.js';

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.toneMapping = THREE.NoToneMapping;  // exposure + tone map happen in post.js
document.body.prepend(renderer.domElement);
const post = makePost(renderer);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, 16 / 9, .05, 260);
scene.add(camera);

// --- night sky: overcast half moon. Moon 0.08 lux (Kyba 2017: full moon 0.05-0.3), plus sky glow.
const MOON_LUX = .08;
const moon = new THREE.DirectionalLight(0xc8d0ff, MOON_LUX);
moon.position.set(-40, 60, -30); scene.add(moon);
scene.add(new THREE.HemisphereLight(0x8890b0, 0x202018, .025));
// Fog: meteorological visibility V (5 % contrast left) -> extinction 3/V. Fog radiance = moonlight scattered.
const VIS = 140;
const FOG_RAD = new THREE.Color(0x9aa0c8).multiplyScalar(MOON_LUX * .19);
scene.fog = new THREE.FogExp2(FOG_RAD, Math.sqrt(3) / VIS);  // three's FogExp2 uses exp(-(d*den)^2)
scene.background = FOG_RAD.clone();

// --- flashlight: a typical 300 lm handheld, ~3000 cd hotspot, 20 deg beam, attached to the camera.
const LIGHT_CD = 3000;
const flash = new THREE.SpotLight(0xfff2dc, LIGHT_CD, 0, THREE.MathUtils.degToRad(24), .95, 2);
flash.position.set(.18, -.22, 0); flash.target.position.set(.1, -.15, -6);
camera.add(flash, flash.target);
// fog backscatter: a faint additive cone along the beam (thicker fog = brighter haze near the lens)
const coneG = new THREE.ConeGeometry(2.2, 12, 18, 1, true); coneG.translate(0, -6, 0); coneG.rotateX(-Math.PI / 2);
const cone = new THREE.Mesh(coneG, new THREE.MeshBasicMaterial({ color: 0xfff2dc, transparent: true, opacity: .045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
cone.position.set(.18, -.22, 0); camera.add(cone);

const { colliders } = buildWorld(scene);

// --- player (real speeds: walk 1.4 m/s, jog 3.5, crouch 0.8; eye 1.68 m, crouched 1.05 m)
const P = { x: 0, z: 0, yaw: 0, pitch: 0, eye: 1.68, crouch: false, flash: true, bob: 0 };
const keys = {};
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'KeyF') { P.flash = !P.flash; adapt.flashT = 0; }
  if (e.code === 'KeyC') P.crouch = !P.crouch;
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('mousemove', e => {
  if (document.pointerLockElement !== renderer.domElement) return;
  P.yaw -= e.movementX * .0022; P.pitch = THREE.MathUtils.clamp(P.pitch - e.movementY * .0022, -1.45, 1.45);
});
document.getElementById('play').onclick = () => { document.getElementById('start').style.display = 'none'; renderer.domElement.requestPointerLock(); };
renderer.domElement.addEventListener('click', () => renderer.domElement.requestPointerLock());

function collide(nx, nz) {
  const R = .3;
  for (const c of colliders) {
    if (c.box) { // rotated rectangle
      const ca = Math.cos(-c.box.a), sa = Math.sin(-c.box.a), dx = nx - c.x, dz = nz - c.z;
      const lx = dx * ca - dz * sa, lz = dx * sa + dz * ca, hx = c.box.w / 2 + R, hz = c.box.d / 2 + R;
      if (Math.abs(lx) < hx && Math.abs(lz) < hz) {
        const px = hx - Math.abs(lx), pz = hz - Math.abs(lz);
        const ox = px < pz ? Math.sign(lx) * px : 0, oz = px < pz ? 0 : Math.sign(lz) * pz;
        nx += ox * Math.cos(c.box.a) + oz * Math.sin(c.box.a); nz += -ox * Math.sin(c.box.a) + oz * Math.cos(c.box.a);
      }
      continue;
    }
    const dx = nx - c.x, dz = nz - c.z, d = Math.hypot(dx, dz), m = c.r + R;
    if (d < m && d > 1e-4) { nx = c.x + dx / d * m; nz = c.z + dz / d * m; }
  }
  const L = SIZE / 2 - 3; return [THREE.MathUtils.clamp(nx, -L, L), THREE.MathUtils.clamp(nz, -L, L)];
}

// --- dark adaptation (BRIEF 2b, time-compressed): beam on = eyes light-adapted to the beam;
// beam off = quick partial recovery (~6 s) then slow rod adaptation (~90 s) to full night sensitivity.
const EXP_BEAM = 9, EXP_DARK0 = 24, EXP_DARK = 60;
const adapt = { exp: EXP_BEAM, flashT: 0 };
function updateExposure(dt) {
  adapt.flashT += dt;
  let target = EXP_BEAM;
  if (!P.flash) target = EXP_DARK0 * Math.min(1, adapt.flashT / 6) + (EXP_DARK - EXP_DARK0) * Math.min(1, Math.max(0, adapt.flashT - 6) / 90) + EXP_BEAM * (1 - Math.min(1, adapt.flashT / 6));
  const k = target < adapt.exp ? 1 - Math.exp(-dt * 6) : 1 - Math.exp(-dt * 1.5); // light-adapting is fast
  adapt.exp += (target - adapt.exp) * k;
}

const hud = document.getElementById('hud');
let last = performance.now(), fpsT = 0, fpsN = 0, fps = 0;
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  post.resize(innerWidth, innerHeight);
  setSnapRes(Math.round(360 * innerWidth / innerHeight), 360);
}
addEventListener('resize', resize); resize();

function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  const fw = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), st = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  const run = keys.ShiftLeft && !P.crouch && fw > 0;
  const spd = P.crouch ? .8 : run ? 3.5 : 1.4;
  const len = Math.hypot(fw, st) || 1, sx = Math.sin(P.yaw), cz = Math.cos(P.yaw);
  const vx = (-sx * fw + cz * st) / len * spd, vz = (-cz * fw - sx * st) / len * spd;
  [P.x, P.z] = collide(P.x + vx * dt, P.z + vz * dt);
  const moving = fw || st; P.bob += moving ? dt * spd * 2.1 : 0;
  P.eye += ((P.crouch ? 1.05 : 1.68) - P.eye) * Math.min(1, dt * 8);
  const ground = heightAt(P.x, P.z);
  camera.position.set(P.x, ground + P.eye + (moving ? Math.sin(P.bob * 2) * .025 : 0), P.z);
  camera.rotation.set(P.pitch, P.yaw, moving ? Math.sin(P.bob) * .006 : 0, 'YXZ');
  flash.intensity = P.flash ? LIGHT_CD : 0; cone.visible = P.flash;
  updateExposure(dt);
  post.render(scene, camera, adapt.exp);
  fpsT += dt; fpsN++; if (fpsT > .5) { fps = Math.round(fpsN / fpsT); fpsT = fpsN = 0; }
  hud.textContent = `${fps} fps · flashlight ${P.flash ? 'on' : 'off'} · eyes ${Math.round(100 * (adapt.exp - EXP_BEAM) / (EXP_DARK - EXP_BEAM))}% dark-adapted`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__gs = { P, adapt, camera, scene, colliders };
