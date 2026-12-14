// Pine quarry (area 6): the blasting shelter, a half-buried concrete box with 0.4 m walls, a steel door
// hanging open and a vent pipe. The excavator is a model (assets/models/excavator.glb).
import * as THREE from 'three';
import { slab } from './buildings.js';
import { box } from './yard.js';

export const QUARRY = /^Blast shelter/;
export function buildQuarry(it, r, add) { shelter(it, r, add); }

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
