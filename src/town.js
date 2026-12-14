// Workers' town (area 11), built in code at real proportions with the scanned PBR sets.
//  - Panel blocks (Khrushchyovka class, 5 storeys, 2.8 m floor to floor): precast panels with dark joints,
//    1.4 x 1.5 m windows (frames, some boarded), balconies on the far side, four stairwells with concrete
//    switchback stairs (17.5 cm risers) from the entrance to a roof exit hut, two flats off every landing
//    split into rooms, flat roof with a parapet.
//  - School: three storeys of brick, tall windows, a corridor with classrooms, stairs at both ends.
//  - General store (brick, shop counter, shelves, pharmacy counter), fuel station canopy with two pumps, kiosk,
//    bus shelter, garage row (8 bays, steel doors, some open), boiler house with boilers, coal and a 40 m
//    tapered brick chimney with its outside ladder, engine shed with rails and a narrow-gauge locomotive.
import * as THREE from 'three';
import { slab, holedWall } from './buildings.js';
import { beam, box, sideWall, roofGable, gableEnd } from './yard.js';

export const TOWN = /^(Panel block|School|General store|Fuel station|Bus shelter|Boiler house|Garage row|Engine shed)/;
export function buildTown(it, r, add, ground) {
  const n = it.n;
  if (/^Panel block/.test(n)) panelBlock(it, r, add);
  else if (/^School/.test(n)) school(it, r, add);
  else if (/^General store/.test(n)) store(it, r, add);
  else if (/^Fuel station canopy/.test(n)) canopy(it, r, add);
  else if (/^Fuel station kiosk/.test(n)) kiosk(it, r, add);
  else if (/^Bus shelter/.test(n)) busShelter(it, r, add);
  else if (/^Boiler house/.test(n)) boiler(it, r, add, ground);
  else if (/^Garage row/.test(n)) garages(it, r, add);
  else engineShed(it, r, add);
}

// a flight of steps along x from (x0, y0) by dx (sign = direction), rising to y1; each step a 35 cm deep slab of the flight
function flight(add, k, x0, dx, z, width, y0, y1, n) {
  const rise = (y1 - y0) / n, tread = Math.abs(dx) / n, s = Math.sign(dx);
  for (let i = 0; i < n; i++) { const top = y0 + rise * (i + 1); box(add, k, tread, .35, width, x0 + s * tread * (i + .5), top - .175, z); }
}
// horizontal slab covering an inner rect minus holes [x0, x1, z0, z1] (holes must span full strips along x or be disjoint)
function slabWithHoles(add, k, x0, x1, z0, z1, y, t, holes) {
  const xs = [...new Set([x0, x1, ...holes.flatMap(h => [h[0], h[1]])])].sort((a, b) => a - b);
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], b = xs[i + 1], m = (a + b) / 2; if (b - a < .01 || a < x0 || b > x1) continue;
    const cuts = holes.filter(h => m > h[0] && m < h[1]).sort((p, q) => p[2] - q[2]); let z = z0;
    for (const h of cuts) { if (h[2] - z > .01) box(add, k, b - a, t, h[2] - z, m, y - t / 2, (z + h[2]) / 2); z = Math.max(z, h[3]); }
    if (z1 - z > .01) box(add, k, b - a, t, z1 - z, m, y - t / 2, (z + z1) / 2);
  }
}
function windowFrame(add, k, u0, u1, y0, y1, place, r) {   // a frame in the opening; some windows boarded up
  const w = u1 - u0, h = y1 - y0, m = (u0 + u1) / 2, parts = [];
  parts.push(slab(w, .06, .08).translate(m, y0 + .03, 0), slab(w, .06, .08).translate(m, y1 - .03, 0), slab(.06, h, .08).translate(u0 + .03, (y0 + y1) / 2, 0), slab(.06, h, .08).translate(u1 - .03, (y0 + y1) / 2, 0), slab(.05, h, .07).translate(m, (y0 + y1) / 2, 0));
  if (r() < .12) for (let y = y0 + .15; y < y1; y += .28) parts.push(slab(w + .1, .2, .03).rotateZ((r() - .5) * .2).translate(m, y, .05));
  for (const g of parts) { place(g); add(k, g, 0, 0, 0); }
}

function panelBlock(it, r, add) {
  const w = it.w, d = it.d, F = 2.8, NF = it.f || 5, t = .35, top = NF * F, bay = 3.2, ix = w / 2 - t, iz = d / 2 - t;
  const wells = [-3, -1, 1, 3].map(k => k * d / 8), WZ = 1.35, xL = -ix, xF = xL + 1.5, xM = xF + 2.24, xB = xM + 1.2;   // stairwell bands
  const bays = []; for (let u = -d / 2 + bay; u <= d / 2 - bay + .01; u += bay) bays.push(u);
  const near = (u, list, g) => list.some(z => Math.abs(u - z) < g);
  for (let f = 0; f < NF; f++) {
    const y0 = f * F;
    // W (entrance) side: windows except at the stairwells; there a door (ground) or a landing window
    const wh = bays.filter(u => !near(u, wells, 2.2)).map(u => [u - .7, u + .7, .85, 2.35]), sh = wells.map(u => f ? [u - .5, u + .5, 1.6, 2.4] : [u - .6, u + .6, 0, 2.15]);
    sideWall(add, 'concrete', w, d, 'W', F, t, [...wh, ...sh], y0);
    // E side: windows, balcony doors on every other bay above the ground floor
    const eh = bays.map((u, i) => f && i % 2 ? [u - .45, u + .45, 0, 2.15] : [u - .7, u + .7, .85, 2.35]);
    sideWall(add, 'concrete', w, d, 'E', F, t, eh, y0);
    for (const s of ['N', 'S']) sideWall(add, 'concrete', w, d, s, F, t, [[-1.2, -.2, .85, 2.35], [.2, 1.2, .85, 2.35]], y0);
    for (const [side, holes] of [['W', [...wh, ...sh.filter(() => f)]], ['E', eh.filter(h => h[2] > 0)]]) {
      const sx = side === 'E' ? 1 : -1;
      for (const [u0, u1, a, b] of holes) windowFrame(add, 'planks', u0, u1, y0 + a, y0 + b, g => g.rotateY(-sx * Math.PI / 2).translate(sx * (w / 2 - t / 2), 0, 0), r);
    }
    for (const [i, u] of bays.entries()) if (f && i % 2) {   // balcony: slab, concrete parapet, a rusty rail
      box(add, 'concrete', 1.1, .14, 2.8, w / 2 + .55, y0 - .07, u); box(add, 'concrete', .08, 1, 2.8, w / 2 + 1.06, y0 + .5, u);
      for (const dz of [-1.38, 1.38]) box(add, 'concrete', 1.1, 1, .08, w / 2 + .55, y0 + .5, u + dz);
    }
    // floor slab with the stairwell holes (flights and the mid landing), interior: section walls, stairwell walls, flats
    slabWithHoles(add, 'slab', -ix, ix, -iz, iz, y0 + .02, .22, f ? wells.map(z => [xF, xB, z - WZ, z + WZ]) : []);
    for (const z of [-d / 4, 0, d / 4]) box(add, 'concrete', 2 * ix, F - .2, .15, 0, y0 + F / 2, z);
    for (const zc of wells) {
      for (const s of [-1, 1]) holedWall(add, 'concrete', xB - xL, F - .2, .2, [[-(xB - xL) / 2 + .25, -(xB - xL) / 2 + 1.15, 0, 2.05]], g => g.translate((xL + xB) / 2, y0, zc + s * WZ));
      box(add, 'concrete', .2, F - .2, 2 * WZ, xB, y0 + (F - .2) / 2, zc);
      for (const s of [-1, 1]) {   // flat: a wall across with a door between the front and back rooms, a table, a bed frame
        const fz = zc + s * (WZ + (d / 8 - WZ) / 2);
        holedWall(add, 'concrete', d / 8 - WZ - .1, F - .2, .12, [[-.4, .45, 0, 2.05]], g => g.rotateY(Math.PI / 2).translate(1.5, y0, fz));
        if (r() < .7) { box(add, 'planks', 1, .05, .7, 3.8, y0 + .75, fz); for (const [dx, dz] of [[-.45, -.3], [.45, -.3], [-.45, .3], [.45, .3]]) box(add, 'planks', .04, .72, .04, 3.8 + dx, y0 + .38, fz + dz); }
        if (r() < .6) box(add, 'steel', 1.9, .35, .85, -1, y0 + .2, zc + s * (WZ + .6));
      }
      // switchback: flight up along -z half toward the back, mid landing, flight back along the +z half
      flight(add, 'concrete', xF, xM - xF, zc - WZ / 2, WZ - .05, y0, y0 + F / 2, 8);
      box(add, 'concrete', xB - xM, .2, 2 * WZ, (xM + xB) / 2, y0 + F / 2 - .1, zc);
      flight(add, 'concrete', xM, xF - xM, zc + WZ / 2, WZ - .05, y0 + F / 2, y0 + F, 8);
    }
  }
  // roof: slab with the stairwell holes, parapet, exit huts over the stairs, the entrance canopies
  slabWithHoles(add, 'concrete', -w / 2, w / 2, -d / 2, d / 2, top + .25, .25, wells.map(z => [xF, xB, z - WZ, z + WZ]));
  for (const s of ['N', 'S', 'E', 'W']) sideWall(add, 'concrete', w, d, s, .9, .2, [], top);
  for (const zc of wells) {
    for (const s of [-1, 1]) box(add, 'concrete', xB - xL, 2.4, .2, (xL + xB) / 2, top + 1.2, zc + s * (WZ + .1));
    holedWall(add, 'concrete', 2 * WZ + .4, 2.4, .2, [[-.45, .45, 0, 2.05]], g => g.rotateY(Math.PI / 2).translate(xB + .1, top, zc));
    box(add, 'concrete', .2, 2.4, 2 * WZ + .4, xL - .1, top + 1.2, zc); box(add, 'concrete', xB - xL + .4, .15, 2 * WZ + .6, (xL + xB) / 2, top + 2.47, zc);
    box(add, 'concrete', 1.3, .12, 2.4, -w / 2 - .65, 2.6, zc); for (const dz of [-1, 1]) box(add, 'steel', .08, 2.6, .08, -w / 2 - 1.2, 1.3, zc + dz);
  }
  // precast panel joints: dark sealant lines at every floor and every panel edge
  for (let f = 1; f <= NF; f++) for (const s of [-1, 1]) box(add, 'rubber', .02, .03, d, s * (w / 2 + .005), f * F, 0);
  for (let u = -d / 2 + bay / 2; u < d / 2; u += bay) for (const s of [-1, 1]) box(add, 'rubber', .02, top, .025, s * (w / 2 + .005), top / 2, u);
}

function school(it, r, add) {
  const w = it.w, d = it.d, F = 3.6, NF = it.f || 3, t = .45, top = NF * F, ix = w / 2 - t, iz = d / 2 - t, cw = 2.6;   // corridor along x on the N side
  const win = []; for (let u = -w / 2 + 2; u < w / 2 - 2; u += 3) win.push(u);
  for (let f = 0; f < NF; f++) {
    const y0 = f * F;
    sideWall(add, 'brick', w, d, 'S', F, t, win.map(u => [u - .9, u + .9, .9, 3]), y0);
    sideWall(add, 'brick', w, d, 'N', F, t, win.map(u => f || Math.abs(u - (w / 2 - 5)) > 1.5 ? [u - .9, u + .9, .9, 3] : [u - .8, u + .8, 0, 2.4]), y0);
    for (const s of ['E', 'W']) sideWall(add, 'brick', w, d, s, F, t, [[-.9, .9, .9, 3]], y0);
    for (const [side, list] of [['S', win.map(u => [u - .9, u + .9, .9, 3])]]) for (const [u0, u1, a, b] of list) windowFrame(add, 'planks', u0, u1, y0 + a, y0 + b, g => g.translate(0, 0, d / 2 - t / 2), r);
    // floor with the two stair holes at the ends, corridor wall with classroom doors, cross walls between classrooms
    slabWithHoles(add, 'slab', -ix, ix, -iz, iz, y0 + .02, .25, f ? [[-ix, -ix + 3, -iz, -iz + cw], [ix - 3, ix, -iz, -iz + cw]] : []);
    const cz = -iz + cw, rooms = [-ix + 3, -ix + 10, -ix + 17, -ix + 24, ix - 3];
    holedWall(add, 'concrete', 2 * ix, F - .25, .15, rooms.slice(0, -1).map(x => [x + 1, x + 2, 0, 2.1]), g => g.translate(0, y0, cz));
    for (const x of rooms) box(add, 'concrete', .15, F - .25, 2 * iz - cw, x, y0 + (F - .25) / 2, (cz + iz) / 2);
    for (let x = -ix + 4.5; x < ix - 4; x += 1.6) for (let z = cz + 1.6; z < iz - 1; z += 1.4) if (r() < .55) {   // desks, some knocked over
      const tip = r() < .25, put = g => { if (tip) { g.rotateZ(Math.PI / 2); g.translate(0, .6, 0); } add('planks', g, x, y0, z); };   // a desk on its legs, or knocked onto its side
      put(slab(1.2, .04, .5).translate(0, .73, 0)); for (const [a, b] of [[-.55, -.2], [.55, -.2], [-.55, .2], [.55, .2]]) put(slab(.04, .71, .04).translate(a, .355, b));
    }
    for (const s of [-1, 1]) {   // stairs in the corridor ends, two flights each storey
      const x0 = s * (ix - 3);
      flight(add, 'concrete', x0, s * 2.2, -iz + cw * .25, cw / 2 - .05, y0, y0 + F / 2, 10);
      box(add, 'concrete', .8, .2, cw, x0 + s * 2.6, y0 + F / 2 - .1, -iz + cw / 2);   // half landing as deep as the hole allows
      flight(add, 'concrete', x0 + s * 2.2, -s * 2.2, -iz + cw * .75, cw / 2 - .05, y0 + F / 2, y0 + F, 10);
    }
  }
  box(add, 'concrete', w + .4, .3, d + .4, 0, top + .15, 0); sideWall(add, 'brick', w + .4, d + .4, 'N', .7, .3, [], top + .3); sideWall(add, 'brick', w + .4, d + .4, 'S', .7, .3, [], top + .3);
  box(add, 'concrete', 3, .15, 1.6, -w / 2 + 5, 2.6, -d / 2 - .8);   // entrance canopy (NW)
}

function store(it, r, add) {
  const w = it.w, d = it.d, H = 3.6, t = .4;
  sideWall(add, 'brick', w, d, 'E', H, t, [[-.8, .8, 0, 2.3], [-4.5, -2, 1, 2.6], [2, 4.5, 1, 2.6]]);   // door and two shop windows
  sideWall(add, 'brick', w, d, 'W', H, t, [[2, 3, 0, 2.1]]);
  for (const s of ['N', 'S']) sideWall(add, 'brick', w, d, s, H, t, [[-4, -2.5, 1.2, 2.4], [2.5, 4, 1.2, 2.4]]);
  box(add, 'slab', w, .2, d, 0, -.08, 0); box(add, 'concrete', w + .4, .3, d + .4, 0, H + .15, 0);
  box(add, 'concrete', 1.5, .1, 2.6, w / 2 + .75, 2.9, 0);   // canopy over the door
  box(add, 'planks', .6, 1, 6, 3.5, .5, 1); box(add, 'planks', .7, .05, 6.1, 3.5, 1.02, 1);   // shop counter
  for (let z = -4; z <= 4; z += 2) { box(add, 'steel', 4, .03, .5, -2, .4, z); box(add, 'steel', 4, .03, .5, -2, 1.1, z); box(add, 'steel', 4, .03, .5, -2, 1.8, z); for (const x of [-4, 0]) box(add, 'steel', .04, 1.85, .5, x, .93, z); }
  holedWall(add, 'concrete', d - 2 * t, H - .1, .15, [[-.5, .5, 0, 2.05]], g => g.rotateY(Math.PI / 2).translate(-w / 2 + 3.5, 0, 0));   // stockroom wall
  box(add, 'planks', 2.4, 1.05, .6, 0, .53, -d / 2 + t + 1.1); box(add, 'planks', 2.4, .05, .7, 0, 1.08, -d / 2 + t + 1.1);   // pharmacy counter (N corner)
  box(add, 'steel', 2.4, 2, .35, 0, 1, -d / 2 + t + .2);
}

function canopy(it, r, add) {   // steel columns, deep fascia, two pumps on an island
  const w = it.w, d = it.d, H = it.h || 5;
  for (const [x, z] of [[-w / 2 + 1, -d / 2 + 1], [w / 2 - 1, -d / 2 + 1], [-w / 2 + 1, d / 2 - 1], [w / 2 - 1, d / 2 - 1]]) box(add, 'steel', .3, H - .6, .3, x, (H - .6) / 2, z);
  box(add, 'steel', w, .6, d, 0, H - .3, 0);
  box(add, 'concrete', 6, .18, 1.2, 0, .09, 0);
  for (const x of [-1.8, 1.8]) { box(add, 'steel', .5, 1.6, .4, x, .98, 0); box(add, 'rubber', .06, .9, .06, x + .3, 1.1, .15); }
}
function kiosk(it, r, add) {
  const w = it.w, d = it.d, H = 2.8, t = .25;
  sideWall(add, 'brick', w, d, 'E', H, t, [[-1.3, -.4, 0, 2.1], [.2, 1.5, 1, 2]]);
  for (const s of ['W', 'N', 'S']) sideWall(add, 'brick', w, d, s, H, t, s === 'N' ? [[-1, 1, 1, 2]] : []);
  box(add, 'slab', w, .15, d, 0, -.05, 0); box(add, 'concrete', w + .5, .2, d + .5, 0, H + .1, 0); box(add, 'planks', .5, 1, 2, w / 2 - .6, .5, .4);
}
function busShelter(it, r, add) {   // precast: back wall, two side wings, a roof slab, a bench
  const w = it.w, d = it.d;
  box(add, 'concrete', w, 2.2, .15, 0, 1.1, -d / 2 + .08); for (const s of [-1, 1]) box(add, 'concrete', .15, 2.2, d, s * (w / 2 - .08), 1.1, 0);
  box(add, 'concrete', w + .4, .15, d + .4, 0, 2.3, 0); box(add, 'planks', w - .4, .05, .35, 0, .45, -d / 2 + .35); box(add, 'concrete', w - .4, .4, .1, 0, .2, -d / 2 + .5);
}

function boiler(it, r, add, ground) {
  const w = it.w, d = it.d, H = it.h || 8, t = .5;
  const tall = []; for (let u = -w / 2 + 2.5; u < w / 2 - 2; u += 3.2) tall.push([u - .8, u + .8, 2.5, 6.5]);
  sideWall(add, 'brick', w, d, 'E', H, t, [[-1.8, 1.8, 0, 3.6], [3, 4.5, 2.5, 6.5]]);
  sideWall(add, 'brick', w, d, 'W', H, t, [[-1, 1, 0, 2.2]]);   // door to the chimney
  for (const s of ['N', 'S']) sideWall(add, 'brick', w, d, s, H, t, tall);
  box(add, 'slab', w, .2, d, 0, -.08, 0); roofGable(add, 'iron', w, d, H, 1.2, .3, 2.2, i => i === 3);
  for (const z of [-2.8, 2.8]) {   // two horizontal fire-tube boilers on brick plinths, flue to the chimney
    box(add, 'brick', 6, .8, 2.2, -1, .4, z); const g = new THREE.CylinderGeometry(1.1, 1.1, 6.5, 18); g.rotateZ(Math.PI / 2); add('steel', g, -1, 1.9, z);
    beam(add, 'steel', [-4.5, 2.5, z], [-w / 2 + .3, 3.5, z * .3], .5);
  }
  for (let i = 0; i < 9; i++) { const g = slab(2.2 - i * .2, .3, 2.6 - i * .2); g.rotateY(r() * .3); add('track', g, 5.5, .15 + i * .3, -3); }   // coal heap
  // chimney: 40 m tapered brick, 14 m west of the house (plan), steel ladder hoops up the outside
  const cx = -14, H2 = 40, b0 = Math.min(0, ground(cx, 0)) - .3, ch = new THREE.CylinderGeometry(.95, 1.9, H2 - b0, 24, 8, true);   // footed below the ground there
  const uv = ch.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * H2 / 2); add('brick', ch, cx, (H2 + b0) / 2, 0);
  const cap = new THREE.CylinderGeometry(1.1, 1.1, .6, 24, 1, true); add('concrete', cap, cx, H2 - .3, 0);
  beam(add, 'steel', [-w / 2, 3.5, 0], [cx + 1.5, 3, 0], .7);   // flue duct from the house
  for (let y = .6; y < H2 - .5; y += .3) { const R = 1.9 - .95 * y / H2; box(add, 'steel', .03, .03, .45, cx - R - .18, y, 0); }
  for (let y = 2.5; y < H2 - 1; y += .9) { const R = 1.9 - .95 * y / H2, g = new THREE.TorusGeometry(.38, .02, 4, 12, Math.PI); g.rotateX(Math.PI / 2); g.rotateY(-Math.PI / 2); add('steel', g, cx - R - .18, y, 0); }   // horizontal half hoops round the climber
}

function garages(it, r, add) {   // 8 bays along z, doors facing W
  const w = it.w, d = it.d, H = it.h || 2.6, n = 8, b = d / n;
  for (const s of ['E', 'N', 'S']) sideWall(add, 'brick', w, d, s, H, .25, []);
  for (let i = 0; i <= n; i++) box(add, 'brick', w - .3, H, .25, -.1, H / 2, -d / 2 + i * b);
  box(add, 'concrete', w + .3, .2, d + .3, 0, H + .1, 0);
  for (let i = 0; i < n; i++) {
    const z = -d / 2 + (i + .5) * b, open = r() < .35;
    if (open) { const g = slab(.05, 2.1, b - .5); g.rotateZ(-1.35); add('steel', g, -w / 2 - .2, 2.4, z); }   // up-and-over door, stuck half open
    else box(add, 'steel', .05, 2.1, b - .5, -w / 2 + .05, 1.05, z);
    box(add, 'brick', .3, H - 2.15, b - .3, -w / 2 + .15, 2.15 + (H - 2.15) / 2, z);
  }
}

function engineShed(it, r, add) {   // brick shed, rails through the S door, a narrow-gauge diesel loco inside
  const w = it.w, d = it.d, H = it.h || 7, t = .4;
  const win = []; for (let u = -d / 2 + 3; u < d / 2 - 2; u += 4) win.push([u - .9, u + .9, 2.5, 5]);
  sideWall(add, 'brick', w, d, 'S', H, t, [[-2.2, 2.2, 0, 5]]); sideWall(add, 'brick', w, d, 'N', H, t, []);
  for (const s of ['E', 'W']) sideWall(add, 'brick', w, d, s, H, t, win);
  // ridge along the shed's length (z): two iron planes, gable triangles over the N and S walls
  const rise = 1.8, run = w / 2 + .3, pitch = Math.atan2(rise, w / 2);
  for (const sg of [-1, 1]) for (let z = -d / 2 - .3; z < d / 2 + .3; z += 3.06) {
    if (sg > 0 && z > 2 && z < 5) continue;   // sheets gone
    const g = slab(run / Math.cos(pitch), .03, 3.04); g.rotateZ(-sg * pitch); add('iron', g, sg * run / 2, H + rise + .06 - Math.tan(pitch) * run / 2, z + 1.52);
  }
  for (const sz of [-1, 1]) gableEnd((k, g) => { g.rotateY(Math.PI / 2); add(k, g, 0, 0, 0); }, 'brick', w, H, rise, sz * (d / 2 - t / 2), t);
  box(add, 'track', w - .8, .1, d - .8, 0, .03, 0);
  for (const x of [-.41, .41]) box(add, 'steel', .07, .12, d + 6, x, .17, 3);   // 750 mm between the railheads, on the sleepers, out the door
  for (let z = -d / 2; z < d / 2 + 6; z += .7) box(add, 'planks', 1.5, .12, .2, 0, .05, z);
  // TU4-class loco: frame, hood, cab, two bogies
  const lz = -2; box(add, 'steel', 1.6, .3, 8.5, 0, .98, lz);   // everything up on wheels that stand on the railheads (top .23)
  for (const bz of [-2.5, 2.5]) { for (const dz of [-.6, .6]) for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(.32, .32, .1, 14); g.rotateZ(Math.PI / 2); add('steel', g, s * .41, .55, lz + bz + dz); } box(add, 'steel', 1.2, .35, 1.8, 0, .78, lz + bz); }
  box(add, 'metal', 1.3, 1.4, 4.2, 0, 1.83, lz - 1.6); box(add, 'metal', 1.9, 2.2, 2.4, 0, 2.23, lz + 1.9);
  box(add, 'metal', 2, .12, 2.6, 0, 3.38, lz + 1.9); box(add, 'steel', .2, .5, .2, 0, 2.73, lz - 2.8);
}
