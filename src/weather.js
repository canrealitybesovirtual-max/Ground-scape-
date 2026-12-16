// Weather (BRIEF 10): night haze, fog banks and rain, the same on every client with no messages: the
// schedule is a pure function of the world seed and the host clock. 25 min spells blend into the next
// over 4 min. Fog sets the visibility everything reads (render, sight ranges); rain masks sounds and
// washes scent (perception.js WEATHER), soaks the ground, drums on roofs and shows as streaks that
// only the moon and your flashlight light. ?weather=clear|fog|drizzle|rain pins a spell (tests).
import * as THREE from 'three';
import { WEATHER, WIND } from './perception.js';
import { psx } from './world.js';

const SPELL = 25 * 60e3, BLEND = 4 * 60e3;
// [name, rain 0..1, fog visibility m, weight]: night haze most often, then fog, drizzle and rain
const KINDS = [['clear', 0, 140, 4], ['fog', 0, 55, 2], ['drizzle', .35, 105, 2], ['rain', .85, 80, 2]];
const pin = KINDS.find(k => k[0] === new URLSearchParams(location.search).get('weather'));
const hash = (a, b) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
function spell(seed, i) {
  if (pin) return pin;
  let r = hash(seed, i) * 10; for (const k of KINDS) if ((r -= k[3]) < 0) return k; return KINDS[0];
}

export function makeWeather({ scene, solids, isPC }) {
  const N = isPC ? 4000 : 2000, BOX = new THREE.Vector3(13, 9, 13), FALL = 7.5;   // drops 2-3 mm fall at ~7 m/s
  const U = { uCam: { value: new THREE.Vector3() }, uBox: { value: BOX }, uFall: { value: FALL }, uT: { value: 0 }, uDrift: { value: new THREE.Vector2() } };
  // each streak: 4 corners (x: across, y: along the fall) and a random start in the box
  const pos = new Float32Array(N * 12), seed = new Float32Array(N * 12), idx = [];
  for (let i = 0; i < N; i++) {
    const s = [Math.random(), Math.random(), Math.random()];
    [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]].forEach(([x, y], k) => { pos.set([x, y, 0], i * 12 + k * 3); seed.set(s, i * 12 + k * 3); });
    const b = i * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3)); g.setIndex(idx);
  const mat = psx(new THREE.MeshLambertMaterial({ color: 0x7c848e, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), 0, 0, sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute vec3 aSeed; uniform vec3 uCam, uBox; uniform float uFall, uT; uniform vec2 uDrift;\nvec3 rainC; vec3 rainD;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `
  // the drop's place: wrapped in a box riding with the eye, falling and drifting with the wind
  vec3 o = uCam - uBox * .5;
  rainC.xz = mod(aSeed.xz * uBox.xz + uDrift - o.xz, uBox.xz) + o.xz;
  rainC.y = mod(aSeed.y * uBox.y - uT * uFall - o.y, uBox.y) + o.y;
  rainD = normalize(vec3(uDrift.x / max(uT, 1.), -uFall, uDrift.y / max(uT, 1.)));
  vec3 objectNormal = normalize(uCam - rainC);`)
      .replace('#include <begin_vertex>', `
  vec3 side = normalize(cross(rainD, objectNormal));
  float nearK = smoothstep(.9, 2.2, length(rainC - uCam));   // drops right at the eye would be huge smears: fade them out
  vec3 transformed = rainC + (side * position.x * .0025 + rainD * position.y * (.18 + .16 * aSeed.x)) * nearK;   // a 2.5 mm streak, 0.18-0.34 m: the fall during the eye's ~1/20 s`);
  }, 'rain');
  const rain = new THREE.Mesh(g, mat); rain.frustumCulled = false; rain.renderOrder = 2; rain.visible = false; scene.add(rain);

  const W = { name: 'clear', cover: 0 }, ray = new THREE.Raycaster(), up = new THREE.Vector3(0, 1, 0), near = []; ray.layers.enableAll();
  let coverT = 0, drift = new THREE.Vector2();
  if (pin) WEATHER.wet = pin[1] > .05 ? 1 : 0;   // a pinned spell (tests) starts soaked
  W.update = (dt, worldSeed, hostMs, cam, sky) => {
    const i = Math.floor(hostMs / SPELL), a = spell(worldSeed, i - 1), b = spell(worldSeed, i), k = THREE.MathUtils.smoothstep(hostMs - i * SPELL, 0, BLEND);
    const gust = .85 + .15 * Math.sin(hostMs / 23e3) * Math.sin(hostMs / 7.1e3);   // showers come and go inside a spell
    WEATHER.rain = (a[1] + (b[1] - a[1]) * k) * gust; WEATHER.vis = a[2] + (b[2] - a[2]) * k; W.name = k < .5 ? a[0] : b[0];
    // the ground soaks in ~10 min of rain and dries over ~40
    WEATHER.wet += ((WEATHER.rain > .05 ? 1 : 0) - WEATHER.wet) * (1 - Math.exp(-dt / (WEATHER.rain > .05 ? 600 / WEATHER.rain : 2400)));
    // roof over the head (a building, the shed, a canopy): no streaks seen there, the rain drums above
    if ((coverT -= dt) <= 0) {
      coverT = .3; near.length = 0;
      for (const o of solids) { const c = o.userData.c; if (!c || (c.x - cam.x) ** 2 + (c.z - cam.z) ** 2 < (o.userData.r + 3) ** 2) near.push(o); }
      ray.set(cam, up); ray.far = 30; W.cover = ray.intersectObjects(near, false).length ? 1 : 0;
    }
    drift.x += WIND.x * dt; drift.y += WIND.z * dt; U.uT.value += dt; U.uDrift.value.copy(drift); U.uCam.value.copy(cam);
    const show = WEATHER.rain * sky * (1 - W.cover);
    rain.visible = show > .01; mat.opacity = .09 * Math.min(1, show * 1.2);   // faint: you notice it mostly in your light and against dark trees
    // the streaks never get further apart than they fall: fewer drawn in a drizzle
    rain.geometry.setDrawRange(0, Math.ceil(N * .5 * Math.min(1, WEATHER.rain * 1.2)) * 6);
  };
  return W;
}
