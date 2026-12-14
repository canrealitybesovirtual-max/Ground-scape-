// Timber Yard (area 1) buildings, built in code at real proportions with the scanned PBR sets (ASSETS.md):
// no realistic free models exist for a Soviet-era sawmill. Local frame of each plan item: x along its w,
// z along its d, y up from the pad; doors are real openings, floors and stairs are walkable.
//  - Sawmill hall: steel portal frames every 6.2 m, concrete plinth, ribbed steel cladding with a broken
//    window band, low-pitch roof with missing sheets, saw line, band saw, steel mezzanine with stairs and
//    the office (safe) in the NE corner.
//  - Debarker shed: open steel frame, cladding on the upper walls, the debarking drum.
//  - Admin block: two storeys of brick, concrete floors, stairs, flat roof with a parapet.
//  - Drying kilns: concrete boxes with a big front door, lumber stacked on stickers inside.
//  - Canteen: brick, iron gable roof, tables and benches.
//  - Log decks: six rows of stacked logs. Gantry crane: steel A-frame legs on the rails, box girder, trolley, hook.
import * as THREE from 'three';
import { slab, holedWall, logGeo } from './buildings.js';

const _up = new THREE.Vector3(0, 1, 0), _dir = new THREE.Vector3(), _q = new THREE.Quaternion();
export function beam(add, k, a, b, sx, sz = sx) {   // a square-section member between two points
  _dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = _dir.length(), g = slab(sx, L, sz);
  g.applyQuaternion(_q.setFromUnitVectors(_up, _dir.normalize())); add(k, g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}
export const box = (add, k, w, h, d, x, y, z) => add(k, slab(w, h, d), x, y, z);   // y is the centre

// one wall of a w x d rectangle; holes [u0, u1, y0, y1] along the wall (E / W walls run along z, between the long walls)
export function sideWall(add, k, w, d, side, h, t, holes = [], y0 = 0) {
  const len = side === 'N' || side === 'S' ? w : d - 2 * t;
  holedWall(add, k, len, h, t, holes, g => {
    if (side === 'S') g.translate(0, y0, d / 2 - t / 2);
    else if (side === 'N') g.rotateY(Math.PI).translate(0, y0, -d / 2 + t / 2);
    else if (side === 'E') g.rotateY(-Math.PI / 2).translate(w / 2 - t / 2, y0, 0);
    else g.rotateY(Math.PI / 2).translate(-w / 2 + t / 2, y0, 0);
  });
}
// gable triangle (both faces) on an end wall at x, spanning z +-span/2 from y0 up by rise
export function gableEnd(add, k, span, y0, rise, x, t) {
  const p = [], uv = [], tri = (o, s) => {
    const v = [[-span / 2, y0], [span / 2, y0], [0, y0 + rise]]; if (s < 0) v.reverse();
    for (const [z, y] of v) { p.push(x + o, y, z); uv.push(z / 2, y / 2); }
  };
  tri(t / 2, x > 0 ? 1 : -1); tri(-t / 2, x > 0 ? -1 : 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); add(k, g, 0, 0, 0);
}
// gable roof along x: sheets ribbed down the slope in bays of `seg` m; `gone` says which bays have lost their sheets
export function roofGable(add, k, w, d, He, rise, over, seg, gone = () => false) {
  const run = d / 2 + over, pitch = Math.atan2(rise, d / 2), L = run / Math.cos(pitch), n = Math.round((w + 2 * over) / seg), s = (w + 2 * over) / n;
  for (const sg of [-1, 1]) for (let i = 0; i < n; i++) {
    if (gone(i, sg)) continue;
    const g = slab(s - .01, .03, L); g.rotateX(sg * pitch);
    add(k, g, -w / 2 - over + (i + .5) * s, He + rise + .06 - Math.tan(pitch) * run / 2, sg * run / 2);
  }
}
// straight flight along +x from (x0, y0) up to y1: open steel treads on two stringers, or solid concrete steps
export function stairs(add, k, x0, z, y0, y1, width, solid) {
  const n = Math.round((y1 - y0) / .18), rise = (y1 - y0) / n, tread = .28;
  for (let i = 0; i < n; i++) {
    const top = y0 + rise * (i + 1), x = x0 + tread * (i + .5);
    if (solid) box(add, k, tread, top - y0, width, x, (y0 + top) / 2, z);
    else box(add, k, tread, .05, width, x, top - .025, z);
  }
  if (!solid) for (const s of [-1, 1]) beam(add, k, [x0, y0, z + s * width / 2], [x0 + tread * n, y1, z + s * width / 2], .06, .25);
}
export function railing(add, k, a, b, y) {   // posts every 1.5 m, top and mid rails at 1.1 / 0.55 m
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 1.5));
  for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n; beam(add, k, [x, y, z], [x, y + 1.1, z], .05); }
  for (const h of [.55, 1.1]) beam(add, k, [a[0], y + h, a[1]], [b[0], y + h, b[1]], .04);
}

export const YARD = /^(Sawmill hall|Debarker shed|Admin block|Drying kiln|Canteen|Log decks|Gantry crane)/;
export function buildYard(it, r, add) {
  const n = it.n;
  if (/^Sawmill/.test(n)) sawmill(it, r, add);
  else if (/^Debarker/.test(n)) debarker(it, r, add);
  else if (/^Admin/.test(n)) admin(it, r, add);
  else if (/^Drying kiln/.test(n)) kiln(it, r, add);
  else if (/^Canteen/.test(n)) canteen(it, r, add);
  else if (/^Log decks/.test(n)) logDecks(it, r, add);
  else crane(it, r, add);
}

function sawmill(it, r, add) {
  const w = it.w, d = it.d, He = 7.5, H = it.h || 10, rise = H - He, bay = w / 10, P = 1;   // eave, ridge, frame spacing, plinth
  box(add, 'slab', w, .2, d, 0, -.08, 0);
  // portal frames: columns, two rafters to the ridge, haunch braces
  for (let i = 0; i <= 10; i++) {
    const x = -w / 2 + .2 + i * (w - .4) / 10;
    for (const s of [-1, 1]) {
      const z = s * (d / 2 - .25);
      box(add, 'steel', .35, He, .35, x, He / 2, z);
      beam(add, 'steel', [x, He, z], [x, H - .1, 0], .3, .45);
      beam(add, 'steel', [x, He - 1.4, z], [x, He + .3, z - s * 1.5], .12);
    }
  }
  for (const s of [-1, 1]) for (const f of [.3, .65]) beam(add, 'steel', [-w / 2, He + rise * (1 - f) + .25, s * d / 2 * f], [w / 2, He + rise * (1 - f) + .25, s * d / 2 * f], .1, .18);   // purlins
  // doors: S 6 x 5.5 (forklifts), W 6 x 5 (log infeed), E 5 x 5 (sawn timber out); window band 5.2-6.2 m, broken out
  const band = (len) => { const o = []; for (let u = -len / 2 + 1; u < len / 2 - 4; u += bay) if (r() < .7) o.push([u + .4, u + Math.min(bay - .4, 4), 5.2 - P, 6.2 - P]); return o; };
  const door = { S: [[4, 10, 0, 5.5]], W: [[-3, 3, 0, 5]], E: [[-2.5, 2.5, 0, 5]], N: [] };
  for (const side of ['S', 'N', 'E', 'W']) {
    const dh = door[side].map(([a, b, y0, y1]) => [a, b, y0, y1]);
    sideWall(add, 'concrete', w, d, side, P, .25, dh.map(([a, b]) => [a, b, 0, P]));
    const up = dh.map(([a, b, , y1]) => [a, b, 0, y1 - P]), long = side === 'S' || side === 'N';
    sideWall(add, 'cladding', w, d, side, He - P, .06, long ? [...up, ...band(w).filter(o => !up.some(q => o[1] > q[0] && o[0] < q[1]))] : up, P);
  }
  for (const x of [-w / 2 + .03, w / 2 - .03]) gableEnd(add, 'cladding', d, He, rise, x, .06);
  roofGable(add, 'cladding', w, d, He, rise, .3, 3.1, (i, s) => (i === 5 && s > 0) || (i === 13 && s < 0) || (i === 14 && s < 0));
  // saw line: infeed conveyor from the W door, band saw headrig, roller table to the E door
  box(add, 'steel', 40, .12, 1.4, -4, .9, 2); for (const s of [-.7, .7]) box(add, 'steel', 40, .25, .1, -4, 1.05, 2 + s);
  for (let x = -23; x <= 15; x += 2) box(add, 'steel', .12, .85, 1.3, x, .43, 2);
  box(add, 'steel', 2.2, 4.4, 1.6, -4, 2.2, 3.4); box(add, 'steel', 1.4, .6, 3.2, -4, 4.7, 2.6);   // band mill wheels housing and top guide
  box(add, 'steel', 3, 1.2, 1.2, -9, 1.6, 2);   // log carriage on the track
  for (let i = 0; i < 4; i++) box(add, 'planks', 4, .12, 1.1, 10 + i * .2, .2 + i * .14, -3 + (r() - .5) * .3);   // a stack of sawn boards
  // mezzanine along the N wall: 4 m up, 6 m deep, from x 4 to the E end; steel stairs up from the west
  const My = 4, x0 = 4, x1 = w / 2 - .4, z0 = -d / 2 + .3, z1 = z0 + 6;
  box(add, 'steel', x1 - x0, .12, z1 - z0, (x0 + x1) / 2, My - .06, (z0 + z1) / 2);
  for (let x = x0 + .2; x < x1; x += 6.2) box(add, 'steel', .2, My, .2, x, My / 2, z1 - .1);
  stairs(add, 'steel', x0 - 22 * .28, z1 - .6, 0, My, 1, false);
  railing(add, 'steel', [x0, z1], [x1, z1], My); railing(add, 'steel', [x0, z0 + .3], [x0, z1 - 1.1], My);
  // office on the mezzanine (NE corner): plank walls, door facing the walkway
  const ox0 = w / 2 - 9.5, ox1 = w / 2 - .4, oz1 = z1 - .6, ow = ox1 - ox0, od = oz1 - z0;
  holedWall(add, 'planks', ow, 2.6, .06, [[-ow / 2 + 1, -ow / 2 + 2, 0, 2.05], [1, 3, 1, 1.9]], g => g.translate((ox0 + ox1) / 2, My, oz1));
  holedWall(add, 'planks', od, 2.6, .06, [], g => g.rotateY(Math.PI / 2).translate(ox0, My, (z0 + oz1) / 2));
  box(add, 'planks', ow, .05, od, (ox0 + ox1) / 2, My + 2.62, (z0 + oz1) / 2);
  box(add, 'planks', 1.6, .75, .8, ox1 - 2, My + .38, z0 + 1.2);   // desk
}

function debarker(it, r, add) {
  const w = it.w, d = it.d, He = 5.5, H = it.h || 7;
  box(add, 'slab', w, .2, d, 0, -.08, 0);
  for (let x = -w / 2 + .2; x <= w / 2 - .1; x += (w - .4) / 4) for (const s of [-1, 1]) {
    const z = s * (d / 2 - .2); box(add, 'steel', .3, He, .3, x, He / 2, z); beam(add, 'steel', [x, He, z], [x, H - .1, 0], .25, .35);
  }
  for (const side of ['S', 'N']) sideWall(add, 'cladding', w, d, side, He - 2.4, .06, [], 2.4);   // open below for the log line
  roofGable(add, 'cladding', w, d, He, H - He, .4, 2.5, i => i === 3);
  // debarking drum on four trunnion stands, chute at the outfeed
  const drum = new THREE.CylinderGeometry(1.4, 1.4, 10, 16, 1, true); drum.rotateZ(Math.PI / 2);
  const uv = drum.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4.4, uv.getY(i) * 5); add('steel', drum, 0, 1.9, 0);
  for (const x of [-3, 3]) for (const z of [-.9, .9]) {   // trunnion rollers under each tyre, on low stands
    box(add, 'steel', .5, .33, .45, x, .165, z); const g = new THREE.CylinderGeometry(.13, .13, .4, 12); g.rotateZ(Math.PI / 2); add('steel', g, x, .46, z);   // touching the tyre (r 1.57)
  }
  for (const x of [-3, 3]) { const g = new THREE.TorusGeometry(1.45, .12, 6, 20); g.rotateY(Math.PI / 2); add('steel', g, x, 1.9, 0); }
  beam(add, 'steel', [5.2, 1.6, 0], [8.5, .4, 0], .9, .1);
}

function admin(it, r, add) {
  const w = it.w, d = it.d, F = 3.3, t = .38, H = 2 * F + .5;
  const win = (len) => { const o = []; for (let u = -len / 2 + 1.6; u < len / 2 - 1; u += 3) o.push([u, u + 1.2, .9, 2.3]); return o; };
  for (let f = 0; f < 2; f++) for (const side of ['S', 'N', 'E', 'W']) {
    const holes = side === 'S' || side === 'N' ? win(w) : side === 'W' && f === 0 ? [[-.5, .5, 0, 2.1]] : [[-.6, .6, .9, 2.3]];
    sideWall(add, 'brick', w, d, side, f ? F + .5 : F, t, holes, f * F);
  }
  box(add, 'slab', w, .2, d, 0, -.08, 0);
  // first floor with the stairwell cut out along the N wall (stairs x -8.4 .. -3.3)
  const sx0 = -w / 2 + .5, sx1 = sx0 + 5.4, sz0 = -d / 2 + t, sz1 = sz0 + 1.4;
  box(add, 'concrete', w - 2 * t, .2, d - 2 * t - (sz1 - sz0), 0, F - .1, (sz1 + d / 2 - t) / 2);
  box(add, 'concrete', w / 2 - t - sx1, .2, sz1 - sz0, (sx1 + w / 2 - t) / 2, F - .1, (sz0 + sz1) / 2);
  stairs(add, 'concrete', sx0, (sz0 + sz1) / 2, 0, F, 1.2, true);
  box(add, 'concrete', w, .25, d, 0, H - .5 - .12, 0);   // flat roof, parapet is the top of the walls
  // cross wall with a door on each floor, a desk and a cabinet in the manager's office (E half, ground)
  for (let f = 0; f < 2; f++) holedWall(add, 'concrete', d - 2 * t, F - .2, .15, [[-.5, .5, 0, 2.05]], g => g.rotateY(Math.PI / 2).translate(1, f * F, 0));
  box(add, 'planks', 1.6, .75, .8, 5, .38, -2.4); box(add, 'steel', .9, 1.9, .5, 8, .95, -d / 2 + t + .3);
}

function kiln(it, r, add) {
  const w = it.w, d = it.d, H = (it.h || 5) - .3, t = .3, open = r() < .5;
  for (const side of ['S', 'N', 'E', 'W']) sideWall(add, 'concrete', w, d, side, H, t, side === 'S' ? [[-1.6, 1.6, 0, 3.6]] : []);
  box(add, 'slab', w, .2, d, 0, -.08, 0); box(add, 'concrete', w + .3, .3, d + .3, 0, H + .15, 0);
  for (const x of [-w / 4, w / 4]) { const g = new THREE.CylinderGeometry(.45, .45, .8, 10); add('steel', g, x, H + .7, 0); }   // roof vent fans
  const leaf = slab(3.3, 3.7, .08); leaf.translate(open ? 1.65 : 0, 1.85, 0); if (open) leaf.rotateY(-1.9); add('steel', leaf, open ? -1.6 : 0, 0, d / 2 + .05);
  if (!open) return;   // the open one shows its load: boards stacked on stickers
  for (let x = -w / 2 + 2; x < w / 2 - 1.5; x += 3.2) for (let y = 0; y < 2.2; y += .3) {
    box(add, 'planks', 2.6, .05, d - 2, x, y + .19, 0); for (const z of [-2, 0, 2]) box(add, 'planks', 2.6, .03, .04, x, y + .15, z);
  }
}

function canteen(it, r, add) {
  const w = it.w, d = it.d, He = 3, t = .38;
  const win = (len) => { const o = []; for (let u = -len / 2 + 1.5; u < len / 2 - 1; u += 3) o.push([u, u + 1.4, 1, 2.3]); return o; };
  for (const side of ['S', 'N', 'E', 'W']) sideWall(add, 'brick', w, d, side, He, t, side === 'E' ? [[-.5, .5, 0, 2.1]] : side === 'W' ? [] : win(w));
  for (const x of [-w / 2 + .19, w / 2 - .19]) gableEnd(add, 'brick', d, He, 1.6, x, t);
  box(add, 'planks', w - .7, .05, d - .7, 0, .03, 0);
  roofGable(add, 'iron', w, d, He, 1.6, .4, 2, i => i === 2 || i === 3);
  for (let x = -w / 2 + 2.5; x < w / 2 - 2; x += 3.2) {   // long tables with benches
    box(add, 'planks', 2.2, .05, .8, x, .76, 0); for (const z of [-.3, .3]) box(add, 'planks', .06, .74, .06, x - 1, .37, z), box(add, 'planks', .06, .74, .06, x + 1, .37, z);
    for (const z of [-.7, .7]) { box(add, 'planks', 2.2, .05, .3, x, .45, z); for (const bx of [-.95, .95]) box(add, 'planks', .05, .43, .25, x + bx, .215, z); }   // benches on two trestle legs
  }
}

function logDecks(it, r, add) {   // six rows of logs 6 m long, stacked in a pyramid on two bearer logs
  const rows = 6, pitch = it.d / rows, L = 6;
  for (let j = 0; j < rows; j++) {
    const zc = -it.d / 2 + pitch * (j + .5);
    for (let x = -it.w / 2 + L / 2; x <= it.w / 2 - L / 2 + .01; x += L + .4) {
      if (r() < .12) continue;   // a gap where logs were taken
      const R = .27 + r() * .04, base = 4 - (r() < .3 ? 1 : 0);
      for (const bx of [-L * .3, L * .3]) add('litter', logGeo(base * 2 * R + .5, .14, .13).rotateY(Math.PI / 2), x + bx, .14, zc);   // the bearers the stack rests on
      for (let k = 0; k < base; k++) for (let i = 0; i < base - k; i++) {
        const rad = R * (.85 + r() * .3), z = zc + (i - (base - k - 1) / 2) * 2 * R, y = .28 + R + k * R * 1.73;
        add('litter', logGeo(L * (.9 + r() * .1), rad, rad * .88), x + (r() - .5) * .4, y, z);
      }
    }
  }
}

function crane(it, r, add) {   // rail-mounted gantry: legs at both rails (z +-13), box girder at 12 m, trolley, hook
  const H = it.h || 12, Z = 13, B = 2.2;
  for (const s of [-1, 1]) {
    const z = s * Z; box(add, 'steel', 6, .6, .8, 0, .5, z);   // end carriage with wheels
    for (const x of [-2.4, 2.4]) { const g = new THREE.CylinderGeometry(.35, .35, .25, 12); g.rotateX(Math.PI / 2); add('steel', g, x, .35, z); }
    for (const sx of [-1, 1]) beam(add, 'steel', [sx * B, .8, z], [sx * .5, H - .8, z], .35);
    beam(add, 'steel', [-B * .7, 4, z], [B * .7, 4, z], .2); beam(add, 'steel', [-1.6, 2, z], [.9, 7, z], .12);
  }
  box(add, 'steel', 1.4, 1.6, 2 * Z + 4, 0, H - .1, 0);   // box girder with overhangs
  railing(add, 'steel', [.7, -Z - 2], [.7, Z + 2], H + .7);
  const tz = (r() - .5) * 16; box(add, 'steel', 2.4, 1.2, 2.4, 0, H + 1.3, tz);   // trolley and hoist
  beam(add, 'steel', [0, H - .9, tz], [0, 5.2, tz], .03); box(add, 'steel', .5, .8, .3, 0, 4.8, tz);
}
