// Crash site (area 10): a burnt four-engine military transport (An-12 class: fuselage 4.1 m across) broken
// in three, wings off, in a clearing. Built in code: hull skins are lathe / tube shells (double-sided, so the
// inside reads too), torn ends ragged, frames inside, cargo floor, cockpit glazing frames, fin, nacelles with
// bent propellers. Local frame: x along the plan's w (the fuselage), z along d (a wing's span).
import * as THREE from 'three';
import { slab } from './buildings.js';
import { beam, box } from './yard.js';

export const WRECK = /^(Nose section|Mid fuselage|Tail section|Wing)/;
const R = 2.05;   // fuselage radius
export function buildWreck(it, r, add) {
  const n = it.n;
  if (/^Nose/.test(n)) nose(it, r, add);
  else if (/^Mid/.test(n)) hold(it, r, add);
  else if (/^Tail/.test(n)) tail(it, r, add);
  else wing(it, r, add, /torn/.test(n));
}

// a tube shell along x from x0 to x1 (radii r0 -> r1), ragged at the torn ends, an optional gap (a missing panel) round angle a
function shell(add, r, x0, x1, r0, r1, cy, tornA, tornB, gap) {
  const segs = 28, rows = Math.max(2, Math.round((x1 - x0) / .8)), g = new THREE.CylinderGeometry(r1, r0, x1 - x0, segs, rows, true, 0, Math.PI * 2);
  g.rotateZ(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, 0);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), a = Math.atan2(p.getZ(i), p.getY(i));
    if (tornA && Math.abs(x - x0) < .01) p.setX(i, x + r() * .9);   // torn edge: the skin ends raggedly
    if (tornB && Math.abs(x - x1) < .01) p.setX(i, x - r() * .9);
    uv.setXY(i, uv.getX(i) * 6.4, uv.getY(i) * (x1 - x0) / 2);
    if (gap && Math.abs(Math.atan2(Math.sin(a - gap[0]), Math.cos(a - gap[0]))) < gap[1] && x > gap[2] && x < gap[3]) p.setY(i, p.getY(i) * .97);   // dented round the hole
  }
  g.computeVertexNormals(); add('hull', g, 0, cy, 0);
  for (let x = x0 + .6; x < x1 - .3; x += .9) {   // frames inside
    const t = (x - x0) / (x1 - x0), rr = r0 + (r1 - r0) * t, f = new THREE.TorusGeometry(rr - .06, .05, 4, 24); f.rotateY(Math.PI / 2); add('steel', f, x, cy, 0);
  }
}

function hold(it, r, add) {   // cargo hold, lying 0.4 m into the ground, rolled a little, the floor buckled
  const L = it.w / 2, cy = R - .4, add2 = (k, g, x, y, z) => { g.translate(x, y, z); g.rotateX(.12); add(k, g, 0, 0, 0); };
  shell(add2, r, -L, L, R, R, cy, true, true, [Math.PI / 2, .45, -2, 2]);
  const fy = cy - R + 1.35, half = Math.sqrt(R * R - (R - 1.35) ** 2) - .05;
  add2('steel', slab(2 * L - 1.2, .1, 2 * half), 0, fy, 0);
  for (let x = -L + 1; x < L - 1; x += .5) add2('steel', slab(.04, .05, 2 * half - .1), x, fy + .07, 0);   // roller tracks
  for (let i = 0; i < 6; i++) { const g = slab(.8 + r() * .8, .02, .6 + r()); g.rotateZ((r() - .5) * 1.5); g.rotateX((r() - .5) * 1.5); add2('hull', g, (r() - .5) * 2 * L, fy + .4 + r() * 2, (r() - .5) * 2); }   // torn panels
}

function nose(it, r, add) {   // cockpit and glazed navigator's nose, torn at the back
  const L = it.w / 2, cy = R - .35;
  shell(add, r, -L + 3, L, R * .92, R, cy, false, true);
  const prof = [[0, 0], [.45, .15], [.95, .55], [1.45, 1.2], [1.75, 2], [R * .92, 3.02]].map(([a, b]) => new THREE.Vector2(a, b));
  const cone = new THREE.LatheGeometry(prof, 28); cone.rotateZ(-Math.PI / 2);   // tip forward (-x), base on the cockpit shell const uv = cone.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * 1.5);
  add('hull', cone, -L, cy, 0);
  // glazing frames: cockpit windscreen bars over the top of the nose, navigator's lattice low in front
  for (let a = -1; a <= 1; a += .5) beam(add, 'steel', [-L + 1.7, cy + 1.2, a * .6], [-L + 3.1, cy + 1.75, a * .85], .06);
  beam(add, 'steel', [-L + 1.7, cy + 1.2, -.9], [-L + 1.7, cy + 1.2, .9], .06); beam(add, 'steel', [-L + 3.1, cy + 1.8, -1.2], [-L + 3.1, cy + 1.8, 1.2], .06);
  for (let a = 0; a < 6.28; a += .9) beam(add, 'steel', [-L + .3, cy + Math.cos(a) * .3, Math.sin(a) * .3], [-L + 1.2, cy + Math.cos(a) * 1.1 - .3, Math.sin(a) * 1.1], .05);
  const fy = cy - .6; box(add, 'steel', 2 * L - 2, .08, 2.6, .6, fy, 0);   // cockpit floor
  for (const z of [-.6, .6]) { box(add, 'canvas', .5, .12, .5, -L + 3.4, fy + .5, z); box(add, 'canvas', .1, .7, .5, -L + 3.7, fy + .85, z); }   // seats
  box(add, 'steel', .4, .8, 2, -L + 2.6, fy + .45, 0);   // instrument panel
}

function tail(it, r, add) {   // rear fuselage tapering up to the fin, tailplanes, the gunner's turret frame
  const L = it.w / 2, cy = R - .4;
  shell(add, r, -L, L - 2, R, 1.2, cy, true, false);
  const g = new THREE.CylinderGeometry(.5, 1.2, 2, 20, 1, true); g.rotateZ(Math.PI / 2); add('hull', g, L - 1, cy + .5, 0);
  // fin: a tapered, swept slab (8 m tall, 5 m root chord)
  const fin = new THREE.BufferGeometry(), pts = [[-L + 3, cy + R - .2], [L - 1.5, cy + R * .7], [L - 1.2, cy + 8.2], [L - 3.6, cy + 8.2]], t = .18, P = [], U = [];
  const quad = (a, b, c, d) => { for (const q of [a, b, c, a, c, d]) { P.push(...q); U.push(q[0] / 2, q[1] / 2); } };
  const v = pts.map(([x, y]) => [[x, y, t], [x, y, -t]]);
  quad(v[0][0], v[1][0], v[2][0], v[3][0]); quad(v[3][1], v[2][1], v[1][1], v[0][1]);
  for (let i = 0; i < 4; i++) { const a = v[i], b = v[(i + 1) % 4]; quad(a[1], b[1], b[0], a[0]); }
  fin.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); fin.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); fin.computeVertexNormals();
  fin.rotateX((r() - .5) * .15); add('hull', fin, 0, 0, 0);
  for (const s of [-1, 1]) { const g2 = slab(3, .2, 5.5); g2.rotateY(s * .2); g2.rotateX(s * .05); add('hull', g2, L - 3.5, cy + .9, s * 3.6); }   // tailplanes
}

function wing(it, r, add, torn) {   // span along z: tapered slab with the aerofoil's thickness, nacelles, bent props
  const S = it.d, c0 = it.w, z0 = -S / 2;
  for (let z = z0; z < S / 2; z += 1) {
    const f = (z - z0) / S, c = c0 * (1 - .45 * f), th = .55 * (1 - .5 * f), g = slab(c, th, 1.02);
    g.rotateZ(.02); add('hull', g, -(c0 - c) / 2 * .6, th / 2 + .1 + f * .3, z + .5);
  }
  const eng = torn ? [z0 + 5] : [z0 + 5, z0 + 11];
  for (const ez of eng) {
    const nac = new THREE.CylinderGeometry(.55, .65, 4.2, 16); nac.rotateZ(Math.PI / 2); add('hull', nac, -1.2, .45, ez);
    const hub = new THREE.SphereGeometry(.35, 10, 8); add('steel', hub, -3.4, .45, ez);
    for (let k = 0; k < 4; k++) {   // blades bent back from hitting the ground
      const a = k * Math.PI / 2 + r(), bl = slab(.12, 2.1, .35); bl.translate(0, 1.05, 0); bl.rotateX(a); bl.rotateZ(.4 + r() * .8); add('steel', bl, -3.55, .45, ez);
    }
  }
  if (torn) for (let i = 0; i < 5; i++) beam(add, 'steel', [(r() - .5) * 2, .3, z0], [(r() - .5) * 2.5, .2 + r() * .5, z0 - .6 - r()], .08);   // spars sticking out of the root
}
