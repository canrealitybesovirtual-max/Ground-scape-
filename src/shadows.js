// Shadows: light stops at walls, roofs, doors and tree crowns. Without them the moon lit every room through its
// roof and a lamp or a torch lit the next room through the wall.
//  - Moon: an overcast half moon gives soft, diffuse shadow (a 1024 map over 120 m, soft filtering). It only
//    changes when the world does, so the map is drawn again only when you have walked 10 m or something was
//    built, broken, opened or put down (a few draws every few seconds, never every frame).
//  - Lamps (the lit-lamp pool): drawn again when a pool light moves to another lamp or the world changes.
//  - Flashlights (yours and the other players'): drawn every frame while lit (they move with the hand).
// Shadow-casting lights never change count (no shader recompiles): unlit ones just skip their update.
// Casters are the solid world (buildings, models, built pieces, placed things) and the trees; everything opaque
// receives. Characters cast nothing (the static moon map would leave their shadows behind).
import * as THREE from 'three';

export function makeShadows({ renderer, scene, moon, solids, trees, lamps, torches, sig }) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const S = { moved: new THREE.Vector2(1e9, 1e9), sig: -1, nSol: 0, recvT: 0, my: 0 };
  // moon: a box 120 m across and 300 m deep along the light, centred on the player
  const MOON_HALF = 60, MOON_STEP = 10, dir = moon.position.clone().normalize();
  moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); moon.shadow.autoUpdate = false;
  const mc = moon.shadow.camera; mc.left = mc.bottom = -MOON_HALF; mc.right = mc.top = MOON_HALF; mc.near = 1; mc.far = 320; mc.updateProjectionMatrix();
  moon.shadow.bias = -.0008; moon.shadow.normalBias = .12;
  scene.add(moon.target);
  const spot = (L, size, far) => { L.castShadow = true; L.shadow.mapSize.set(size, size); L.shadow.camera.near = .1; L.shadow.camera.far = far; L.shadow.bias = -.0004; L.shadow.normalBias = .03; };
  for (const L of lamps) { spot(L, 512, 40); L.shadow.autoUpdate = false; L.userData.sp = new THREE.Vector3(1e9, 0, 0); L.userData.st = new THREE.Vector3(); }
  for (const L of torches) spot(L, 512, 30);
  for (const m of trees) { m.castShadow = true; m.receiveShadow = true; }
  const casts = () => { for (let i = S.nSol; i < solids.length; i++) { solids[i].castShadow = !solids[i].userData.noCast; solids[i].receiveShadow = true; } S.nSol = solids.length; };
  // receivers: every lit, opaque mesh (new ones are picked up once a second)
  const recv = o => { if ((o.isMesh || o.isSkinnedMesh) && !o.userData.rs) { o.userData.rs = true; const m = o.material; if (m && !m.transparent && !m.isMeshBasicMaterial) o.receiveShadow = true; } };
  S.world = () => { moon.shadow.needsUpdate = true; for (const L of lamps) L.shadow.needsUpdate = true; };
  S.tick = (dt, x, z, y = 0) => {
    if (solids.length !== S.nSol) { if (solids.length < S.nSol) S.nSol = 0; casts(); }
    const s = sig(); if (s !== S.sig) { S.sig = s; S.world(); }
    // moon: recentre in 10 m steps (the box keeps 50 m round you), snapped to whole texels so edges do not crawl; at your
    // height too: the light slants, so centred on height 0 the box slid 39 m off you on the mast hill
    const my = Math.round(y / MOON_STEP) * MOON_STEP;
    if (Math.abs(x - S.moved.x) > MOON_STEP || Math.abs(z - S.moved.y) > MOON_STEP || Math.abs(y - S.my) > MOON_STEP * .7) {
      const tx = 2 * MOON_HALF / moon.shadow.mapSize.x, cx = Math.round(x / tx) * tx, cz = Math.round(z / tx) * tx;
      S.moved.set(x, z); S.my = my; moon.target.position.set(cx, my, cz); moon.position.copy(dir).multiplyScalar(200).add(moon.target.position);
      moon.target.updateMatrixWorld(); moon.shadow.needsUpdate = true;
    }
    // lamps: a pool light handed to another lamp (or turned) needs its map again
    for (const L of lamps) {
      if (L.intensity <= 0) continue;
      const tp = L.target.getWorldPosition(_v);
      if (L.userData.sp.distanceToSquared(L.position) > 1e-4 || L.userData.st.distanceToSquared(tp) > 1e-4) { L.userData.sp.copy(L.position); L.userData.st.copy(tp); L.shadow.needsUpdate = true; }
    }
    for (const L of torches) L.shadow.autoUpdate = L.intensity > 0;
    if ((S.recvT -= dt) <= 0) { S.recvT = 1; scene.traverse(recv); }
  };
  casts(); scene.traverse(recv);
  return S;
}
const _v = new THREE.Vector3();
