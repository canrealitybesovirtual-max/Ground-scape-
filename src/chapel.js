// Ruined chapel village (area 2): a northern Russian log chapel and its separate timber bell tower, the
// graveyard and the village well, built in code at real proportions with the scanned PBR sets (no
// realistic free model exists). Local frame of each plan item: x along w, z along d, y up from the pad.
//  - Chapel: notched log nave (courses 20.5 cm), tall windows, steep plank roof with boards fallen in,
//    a drum with a rusted tin onion dome and an iron cross, open porch at the door, altar step, broken pews.
//  - Bell tower: four heavy corner posts, vertical board cladding, switchback stairs (11 risers of 20 cm per
//    flight, landings in the corners) up to the belfry floor at 13 m, open belfry with a rail and a bell,
//    tent roof and cross. The lookout.
//  - Graveyard: leaning Orthodox wooden crosses (three bars, the lowest slanted) and low grave mounds on the ground.
//  - Well: log crib with a roof and a windlass.
import * as THREE from 'three';
import { slab, holedWall, logGeo, wallLogs, LOG } from './buildings.js';

const _up = new THREE.Vector3(0, 1, 0), _dir = new THREE.Vector3(), _q = new THREE.Quaternion();
function beam(add, k, a, b, sx, sz = sx) {
  _dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = _dir.length(), g = slab(sx, L, sz);
  g.applyQuaternion(_q.setFromUnitVectors(_up, _dir.normalize())); add(k, g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}
const box = (add, k, w, h, d, x, y, z, ry = 0) => add(k, slab(w, h, d), x, y, z, ry);

export const CHAPEL = /^(Chapel|graveyard|well)/;
export function buildChapel(it, r, add, ground) {
  if (/^Chapel tower/.test(it.n)) belltower(it, r, add);
  else if (/^Chapel/.test(it.n)) chapel(it, r, add);
  else if (it.k === 'graves') graves(it, r, add, ground);
  else well(it, r, add);
}

function chapel(it, r, add0) {
  // built with the nave along z, then turned so the nave runs along the plan's w: door W, altar E
  const add = (k, g, x, y, z, ry = 0) => { if (ry) g.rotateY(ry); g.translate(x, y, z); g.rotateY(Math.PI / 2); add0(k, g, 0, 0, 0); };
  const w = it.d - .6, d = it.w - 2.6, H = 4.3, n = Math.round(H / LOG.STEP), z0 = 1;   // nave inside the plan; the porch takes the W end
  const pitch = .95, rise = w / 2 * Math.tan(pitch);
  // the nave runs along z here (plan d 18 m); door in the W gable is the -z end after the plan's rotation: use the zn end
  const holes = [['zn', -.6, .6, 0, 2.3]];
  for (const z of [-d / 3, 0, d / 3]) for (const s of ['xp', 'xn']) holes.push([s, z - .4, z + .4, 1.5, 3]);
  holes.push(['zp', -.35, .35, 2.2, 3.1]);   // small window over the altar
  for (let k = 0; k < n; k++) {
    const yx = k * LOG.STEP + LOG.D / 2, yz = yx + LOG.STEP / 2;
    wallLogs(add, w, yx, 'zp', holes, r, true, d / 2 + z0); wallLogs(add, w, yx, 'zn', holes, r, true, -d / 2 + z0);
    wallLogs(add, d, yz, 'xp', holes, r, false, w / 2, z0); wallLogs(add, d, yz, 'xn', holes, r, false, -w / 2, z0);
  }
  for (let y = n * LOG.STEP + LOG.D / 2; y < H + rise - .15; y += LOG.STEP) {   // log gables
    const len = w * (1 - (y - H) / rise); if (len < .4) break;
    for (const sg of [-1, 1]) { const rad = LOG.D / 2 * (.88 + r() * .2); add('logs', logGeo(len, rad, rad * .94), 0, y, sg * d / 2 + z0); }
  }
  // steep plank roof in 0.6 m strips down the slope; some have rotted through and fallen
  const run = w / 2 + .6, slope = run / Math.cos(pitch), yTop = H + rise + .1, along = d + 1.2;
  for (const sg of [-1, 1]) for (let s = -along / 2 + .3; s < along / 2; s += .6) {
    if ((sg > 0 && s > 1 && s < 3.4) || (sg < 0 && s > -5 && s < -4)) continue;
    const g = slab(slope, .04, .58); g.rotateZ(-sg * pitch); add('planks', g, sg * run / 2, yTop - Math.tan(pitch) * run / 2, s + z0);
  }
  for (const [z, f] of [[2.2, .6], [3, .3]]) { const g = slab(slope * f, .04, .58); g.rotateZ(-1.35); add('planks', g, 1.4, 1, z + z0); }   // fallen boards inside
  box(add, 'planks', .3, .05, along, 0, yTop + .03, z0);
  // drum and onion dome on the ridge, rusted tin, an iron cross
  const dz = d / 2 - 2.5 + z0, dy = yTop - .3;
  const Ld = 1.5 + .8 * Math.tan(pitch) + .1, drum = new THREE.CylinderGeometry(.75, .8, Ld, 16, 1, true); add('logs', drum, 0, dy + 1.5 - Ld / 2, dz);   // down into both roof slopes
  const prof = [[0, 0], [.85, 0], [1.05, .35], [1.1, .7], [.95, 1.15], [.6, 1.55], [.22, 1.9], [.07, 2.15], [0, 2.25]].map(([x, y]) => new THREE.Vector2(x, y));
  const dome = new THREE.LatheGeometry(prof, 20); const uv = dome.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3.2, uv.getY(i) * 1.2);
  add('iron', dome, 0, dy + 1.5, dz);
  const cy = dy + 3.75; box(add, 'metal', .07, 1.8, .07, 0, cy + .9, dz); box(add, 'metal', .9, .06, .06, 0, cy + 1.3, dz); box(add, 'metal', .5, .06, .06, 0, cy + 1.6, dz);
  add('metal', slab(.6, .06, .06).rotateZ(.4), 0, cy + .5, dz);   // the slanted foot bar, in the cross's plane
  // porch on the door: plank deck, two posts, a small gable roof
  const pz = -d / 2 + z0 - 1.1;
  box(add, 'planks', 3, .1, 2.2, 0, .25, pz); for (const x of [-1.3, 1.3]) box(add, 'logs', .2, 2.6, .2, x, 1.5, pz - .9);
  for (const sg of [-1, 1]) { const g = slab(1.9, .04, 2.6); g.rotateZ(-sg * .75); add('planks', g, sg * .72, 3.15, pz); }
  box(add, 'planks', 1, .18, .35, 0, .09, pz - 1.3);
  // inside: plank floor, altar step at the E end, broken pews
  box(add, 'planks', w - LOG.D, .05, d - LOG.D, 0, .03, z0);
  box(add, 'planks', w - LOG.D, .3, 2.2, 0, .15, d / 2 + z0 - 1.25); box(add, 'planks', 1.4, 1, .7, 0, .8, d / 2 + z0 - .9);
  for (let z = -d / 2 + 2.5; z < d / 2 - 3; z += 1.6) for (const x of [-2.1, 2.1]) {
    if (r() < .3) { const g = slab(2.4, .05, .35); g.rotateZ((r() - .5) * .6); add('planks', g, x, .2, z + z0); continue; }   // collapsed
    box(add, 'planks', 2.4, .05, .38, x, .45, z + z0); box(add, 'planks', 2.4, .5, .04, x, .8, z + z0 + .2);
    for (const e of [-1.1, 1.1]) box(add, 'planks', .05, .45, .38, x + e, .22, z + z0);
  }
}

function belltower(it, r, add) {
  const B = it.w / 2, F = 13, top = 16, P = .3;   // half width, belfry floor, belfry roof plate, post size
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(add, 'logs', P, top, P, sx * (B - P / 2), top / 2, sz * (B - P / 2));
  // board cladding to the belfry floor: door W, slit windows on each face every 4 m
  const slits = y => [[-.15, .15, y, y + .9]];
  for (const [side, ry, x, z] of [['S', 0, 0, B - .03], ['N', Math.PI, 0, -B + .03], ['E', -Math.PI / 2, B - .03, 0], ['W', Math.PI / 2, -B + .03, 0]]) {
    const holes = [...slits(4), ...slits(8.5), ...(side === 'W' ? [[-.5, .5, 0, 2.1]] : [])];
    holedWall(add, 'planks', 2 * B - .1, F, .05, holes, g => g.rotateY(ry).translate(x, 0, z));
  }
  // switchback stairs round the inside walls: 6 flights x 11 risers, landings in the corners
  const I = B - .1, band = .9, n = 11, rise = F / 66, run = 2 * I - 2 * band, tread = run / n;
  const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]], dirs = [[1, 0], [0, -1], [-1, 0], [0, 1]];
  for (let f = 0; f < 6; f++) {
    const [cx, cz] = corners[f % 4], [dx, dz] = dirs[f % 4], y0 = f * n * rise, c = I - band / 2;
    if (f) box(add, 'planks', band, .12, band, cx * c, y0 - .06, cz * c);   // landing in the corner the last flight ended in
    for (let i = 0; i < n; i++) {   // solid treads 10 cm thick along the wall band
      const s = -I + band + tread * (i + .5), top = y0 + rise * (i + 1);
      box(add, 'planks', dx ? tread : band, .1, dx ? band : tread, dx ? s * dx : cx * c, top - .05, dz ? s * dz : cz * c);
    }
  }
  // belfry floor with the stair hole over the last flight (E side, coming up toward -z)
  box(add, 'planks', 2 * I - band, .12, 2 * I, -band / 2, F - .06, 0);
  box(add, 'planks', band, .12, band, I - band / 2, F - .06, -I + band / 2);
  // belfry: rail, a beam and the bell, plate, tent roof, cross
  for (const [a, b] of [[[-B, B], [B, B]], [[B, B], [B, -B]], [[B, -B], [-B, -B]], [[-B, -B], [-B, B]]]) {
    beam(add, 'planks', [a[0], F + 1.05, a[1]], [b[0], F + 1.05, b[1]], .1); beam(add, 'planks', [a[0], F + .5, a[1]], [b[0], F + .5, b[1]], .06);
  }
  box(add, 'logs', 2 * B, .25, .25, 0, top - .6, 0);
  const bell = new THREE.LatheGeometry([[0, .8], [.25, .78], [.32, .55], [.36, .2], [.48, 0], [.44, -.02], [0, .1]].map(([x, y]) => new THREE.Vector2(x, y)), 16);
  add('metal', bell, 0, top - 1.55, 0);
  box(add, 'planks', 2 * B + .2, .15, 2 * B + .2, 0, top + .07, 0);
  const roof = new THREE.ConeGeometry(B * 1.5, 3.2, 4, 1, true); roof.rotateY(Math.PI / 4);
  const ru = roof.attributes.uv; for (let i = 0; i < ru.count; i++) ru.setXY(i, ru.getX(i) * 4, ru.getY(i) * 1.8);
  add('iron', roof, 0, top + 1.7, 0);
  box(add, 'metal', .07, 1.5, .07, 0, top + 4, 0); box(add, 'metal', .7, .06, .06, 0, top + 4.3, 0); add('metal', slab(.45, .06, .06).rotateZ(.4), 0, top + 3.75, 0);
}

function graves(it, r, add, ground) {
  const R = it.r || 12;
  const at = [];
  for (let i = 0, n = 0; n < 26 && i < 400; i++) {   // rough rows facing one way, no grave across another
    const x = (Math.floor(r() * 9) - 4) * 2.1 + (r() - .5) * .4, z = (Math.floor(r() * 7) - 3) * 3 + (r() - .5) * .5; if (Math.hypot(x, z) > R * .85 || at.some(p => Math.abs(p[0] - x) < 1.5 && Math.abs(p[1] - z) < 2.4)) continue;
    at.push([x, z]); n++; const y = ground(x, z), ry = (r() - .5) * .16;
    const mound = new THREE.PlaneGeometry(1.3, 2.3, 6, 10); mound.rotateX(-Math.PI / 2); mound.rotateY(ry);   // earth heaped over the grave, slumped with the years, its edge under the turf
    const mp = mound.attributes.position, c0 = Math.cos(ry), s0 = Math.sin(ry), hh = .2 + r() * .12;
    for (let k = 0; k < mp.count; k++) { const px = mp.getX(k), pz = mp.getZ(k), u = (px * c0 - pz * s0) / .65, v = (px * s0 + pz * c0) / 1.15, q = Math.max(0, 1 - Math.abs(u) ** 2.4 - Math.abs(v) ** 3.5); mp.setY(k, ground(x + px, z + pz) - y - .06 + hh * Math.sqrt(q) * (.88 + .24 * r())); }
    mound.computeVertexNormals(); add('track', mound, x, y, z);
    if (r() < .2) continue;   // its cross has rotted away
    const H = 1.5 + r() * .4, lean = (r() - .5) * .35, g = new THREE.Group();
    const parts = [slab(.09, H, .07), slab(.5, .06, .06), slab(.3, .05, .05), slab(.36, .05, .05)];
    parts[0].translate(0, H / 2, 0); parts[1].translate(0, H - .45, 0); parts[2].translate(0, H - .18, 0); parts[3].rotateZ(.45); parts[3].translate(0, H - .85, 0);
    for (const p of parts) { p.rotateX(lean); p.rotateY(ry); add('logs', p, x, y - .25, z - .8); }
  }
  // low picket fence round it, gaps where pickets fell
  for (let a = 0; a < 6.283; a += .09) { if (r() < .18) continue; const x = Math.cos(a) * R, z = Math.sin(a) * R; box(add, 'planks', .08, .9, .03, x, ground(x, z) + .4, z, -a - Math.PI / 2); }   // face out
  for (let a = 0; a < 6.283; a += .25) { const am = a + .125, x = Math.cos(am) * (R - .03), z = Math.sin(am) * (R - .03), L = 2 * R * Math.sin(.125) + .02;   // the rails they hang on, inside
    for (const ry of [.2, .7]) box(add, 'logs', L, .07, .03, x, ground(x, z) + ry, z, -am - Math.PI / 2); }
}

function well(it, r, add) {
  for (let k = 0; k < 4; k++) for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {   // square log crib, 0.9 m high
    const g = logGeo(1.5, .1, .09); add('logs', g, sx * .65, .1 + k * .2 + (sz ? .1 : 0), sz * .65, sz ? 0 : Math.PI / 2);
  }
  for (const s of [-1, 1]) box(add, 'logs', .14, 2.2, .14, s * .65, 1.1, 0);
  const axle = logGeo(1.5, .09, .08); add('logs', axle, 0, 1.6, 0);
  box(add, 'metal', .04, .4, .04, .8, 1.45, 0); box(add, 'metal', .25, .04, .04, .9, 1.3, 0);
  for (const sg of [-1, 1]) { const g = slab(1.1, .03, 1.8); g.rotateZ(-sg * .7); add('planks', g, sg * .42, 2.45, 0); }
}
