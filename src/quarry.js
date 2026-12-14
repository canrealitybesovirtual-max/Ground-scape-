// Pine quarry (area 6): a rusted tracked excavator left on the floor (EO-5126 class, ~35 t: 5 m crawlers,
// 3.2 m wide upper works, cab on the left, 6 m boom, stick and bucket resting on the ground) and the
// blasting shelter: a half-buried concrete box with 0.4 m walls, a steel door hanging open and a vent pipe.
import * as THREE from 'three';
import { slab } from './buildings.js';
import { beam, box } from './yard.js';

export const QUARRY = /^(Rusted excavator|Blast shelter)/;
export function buildQuarry(it, r, add) { if (/^Rusted/.test(it.n)) excavator(it, r, add); else shelter(it, r, add); }

function excavator(it, r, add) {
  // crawlers along x at z +-1.25: track frame, sprocket and idler, track shoes, rollers
  for (const s of [-1, 1]) {
    const z = s * 1.25;
    box(add, 'metal', 4.2, .55, .5, -1, .6, z);
    for (const x of [-3.2, 1.2]) { const g = new THREE.CylinderGeometry(.42, .42, .55, 16); g.rotateX(Math.PI / 2); add('steel', g, x, .45, z); }
    for (let x = -3.2; x <= 1.2; x += .34) { box(add, 'steel', .32, .06, .62, x, .92, z); box(add, 'steel', .32, .06, .62, x, .03, z); }   // track shoes, top and bottom runs
    for (const [cx, sg] of [[-3.2, -1], [1.2, 1]]) for (let a = -1.3; a <= 1.3; a += .45) {   // round the sprocket and idler
      const g = slab(.06, .32, .62); g.rotateZ(a); add('steel', g, cx + sg * Math.cos(a) * .47, .47 + Math.sin(a) * .47, z);
    }
    for (const x of [-2.4, -1.4, -.4, .6]) { const g = new THREE.CylinderGeometry(.16, .16, .45, 10); g.rotateX(Math.PI / 2); add('steel', g, x, .25, z); }
  }
  box(add, 'metal', 2, .5, 2, -1, 1.05, 0);   // car body and slew ring
  // upper works, slewed 0.5 rad: counterweight, engine house with louvres, cab on the left, boom foot
  const up = (k, g, x, y, z) => { g.translate(x, y, z); g.rotateY(.5); g.translate(-1, 0, 0); add(k, g, 0, 0, 0); };
  up('metal', slab(3.2, 1.2, 2.8), -1.3, 1.95, 0); up('metal', slab(.9, 1.1, 2.9), -3.2, 1.8, 0);
  for (let i = 0; i < 6; i++) up('steel', slab(.6, .03, .05), -1.8, 2.2 + i * .12, 1.42);
  up('metal', slab(1.3, 1.6, 1), .6, 2.35, .95); up('rubber', slab(1.1, .7, .02), .62, 2.75, 1.46); up('rubber', slab(.02, .7, .8), 1.26, 2.75, .95);   // cab with dark broken glazing
  up('metal', slab(1.2, .6, 1.4), .8, 1.85, -.5);
  // boom, stick, bucket in one vertical plane at the slew angle, with the hydraulic cylinders
  const c = Math.cos(.5), s = Math.sin(.5), P = (x, y) => [-1 + x * c, y, -x * s + -.4 * c];
  const foot = [.9, 2.2], knee = [4.8, 5.1], tip = [7.6, .9];
  beam(add, 'metal', P(...foot), P(...knee), .5, .75); beam(add, 'metal', P(...knee), P(...tip), .35, .5);
  beam(add, 'steel', P(1.5, 1.6), P(3.6, 4.1), .2); beam(add, 'steel', P(3.2, 5), P(5, 5.6), .16); beam(add, 'steel', P(5.5, 4.4), P(7.1, 1.6), .14);
  box(add, 'metal', 1.2, .9, 1.3, ...P(7.9, .5)); for (let i = 0; i < 4; i++) box(add, 'steel', .12, .1, .2, ...P(8.5, .1 + i * 0).map((v, j) => j === 2 ? v + (i - 1.5) * .3 : v));   // bucket and teeth
  for (let i = 0; i < 5; i++) { const g = slab(.3 + r() * .4, .02, .2 + r() * .3); g.rotateZ(r() * 3); add('steel', g, (r() - .5) * 6, .02, (r() - .5) * 4); }   // fallen rust flakes and panels
}

function shelter(it, r, add) {
  const w = it.w, d = it.d, H = it.h || 2.5, t = .4;
  // walls: door on the S face; the north half sunk in a bank of spoil
  for (const [x, z, ww, dd] of [[0, -d / 2 + t / 2, w, t], [-w / 2 + t / 2, 0, t, d - 2 * t], [w / 2 - t / 2, 0, t, d - 2 * t]]) box(add, 'concrete', ww, H, dd, x, H / 2, z);
  for (const sg of [-1, 1]) box(add, 'concrete', w / 2 - .5, H, t, sg * (w / 4 + .25), H / 2, d / 2 - t / 2);   // front wall either side of the 1 m door
  box(add, 'concrete', 1, H - 2.05, t, 0, 2.05 + (H - 2.05) / 2, d / 2 - t / 2);
  box(add, 'concrete', w + .6, .45, d + .6, 0, H + .22, 0); box(add, 'slab', w - 2 * t, .15, d - 2 * t, 0, .05, 0);
  const g = slab(.06, 2, .95); g.translate(0, 1, .47); g.rotateY(1.2 + r() * .3); add('steel', g, -.5, 0, d / 2 + .03);
  { const p = new THREE.CylinderGeometry(.09, .09, 1.2, 10); add('steel', p, w / 2 - .6, H + .9, -d / 2 + .6); }
  for (let i = 0; i < 6; i++) { const s2 = slab(w + 3 - i * .4, .4, 1.4 - i * .15); add('track', s2, 0, .2 + i * .38, -d / 2 - .4 - i * .05); }   // spoil bank against the back
  box(add, 'planks', 1.6, .05, .5, 0, .45, -d / 2 + t + .3);   // bench inside
}
