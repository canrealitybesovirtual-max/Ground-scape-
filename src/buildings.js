// Buildings built in code where no realistic free model exists, at real proportions and with scanned PBR textures
// (assets/tex, ASSETS.md). Hollow and enterable: walls stop you, doors and windows are real openings.
//  - Log house (izba): round logs ~24 cm, notched corners that stick out, log gables, rusty corrugated-iron roof at 38 deg,
//    plank floor, one door, windows on the long walls.
//  - Shed: vertical boards on a frame, one door, single-pitch iron roof.
//  - Tent: army frame tent, canvas walls 1.5 m, ridge roof that sags between the poles, door at the front.
//  - Trailer: Soviet-style site wagon (bytovka) on a sledge chassis, corrugated-steel skin, door with steps, windows.
//  - Army truck: Ural-375 proportions (6x6, 1.1 m tyres, long bonnet, canvas tarp over the bed). Logging truck: same
//    cab and chassis, longer, bunks with stakes and a load of logs.
import * as THREE from 'three';

const D = .24, STEP = .205;   // log diameter; course height (logs sit notched into the one below)
export const HOLLOW = it => /^(Log house|Shed|Tent|Trailer|Outhouse|Guard booth|Fishing hut|Equipment hut|Boathouse|Station hut|Crusher hut)/.test(it.n || '');   // enterable: loot stays inside
export const BUILT = it => HOLLOW(it) || /^(Army truck|Logging truck|Watchtower|Ruined watchtower)/.test(it.n || '');

function rng(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// a box with texture tiled in metres on every face
function slab(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const [su, sv] = ax > .5 ? [d, h] : ay > .5 ? [w, d] : [w, h];
    uv.setXY(i, uv.getX(i) * su / 2, uv.getY(i) * sv / 2);
  }
  return g;
}

// corrugated sheets: ribs run down the slope (the texture's ribs are along v)
function ribsDownSlope(g) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i)); return g; }

// one round log along local x, centred at (x, y, z); grain runs along it, a little taper and a slight bow
function logGeo(len, r, r2) {
  const g = new THREE.CylinderGeometry(r2, r, len, 8, 1, false);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * len / 2, uv.getX(i) * .35);
  g.rotateZ(Math.PI / 2); return g;
}

export function buildHollow(it, out) {
  const r = rng((it.x * 73856093) ^ (it.z * 19349663)), L = {};
  const add = (k, g, x, y, z, ry = 0) => { if (ry) g.rotateY(ry); g.translate(x, y, z); (L[k] ||= []).push(g); };
  const door = (it.door || 'S')[0];
  if (/^Log house/.test(it.n)) logHouse(it, r, add, door);
  else if (/^(Shed|Outhouse|Guard booth|Fishing hut|Equipment hut|Boathouse|Station hut|Crusher hut)/.test(it.n)) shed(it, r, add, door);
  else if (/atchtower/.test(it.n)) tower(it, r, add);
  else if (/^Tent/.test(it.n)) tent(it, r, add);
  else if (/^Trailer/.test(it.n)) trailer(it, r, add);
  else truck(it, r, add, /^Logging/.test(it.n));
  for (const k in L) for (const g of L[k]) (out[k] ||= []).push(g.index ? g.toNonIndexed() : g);
}

// openings per wall side: [side, u0, u1, y0, y1] in wall coordinates (u along the wall from its centre)
function wallLogs(add, len, y, side, holes, r, alongX, off) {
  // split one course at the openings it crosses; the part past the corners sticks out like a real notched corner
  const half = len / 2 + .28; let segs = [[-half, half]];
  for (const [s, u0, u1, y0, y1] of holes) {
    if (s !== side || y + D / 2 < y0 || y - D / 2 > y1) continue;
    segs = segs.flatMap(([a, b]) => (u1 <= a || u0 >= b) ? [[a, b]] : [[a, u0], [u1, b]].filter(([p, q]) => q - p > .25));
  }
  for (const [a, b] of segs) {
    const rad = D / 2 * (.9 + r() * .2), g = logGeo(b - a, rad, rad * (.9 + r() * .08)), m = (a + b) / 2;
    if (alongX) add('logs', g, m, y, off); else add('logs', g, off, y, m, Math.PI / 2);
  }
}

function logHouse(it, r, add, door) {
  const w = it.w - .6, d = it.d - .6, H = 2.6, n = Math.round(H / STEP), longZ = d >= w;   // walls inside the plan's footprint (the roof overhangs to it)
  const span = longZ ? w : d, pitch = .66, rise = span / 2 * Math.tan(pitch);
  // openings: door 0.9 x 1.9 on its side, two windows 0.75 x 0.65 on each long wall, one in the gable away from the door
  const side = { E: 'xp', W: 'xn', S: 'zp', N: 'zn' }[door], holes = [[side, -.45, .45, 0, 1.95]];
  const longSides = longZ ? ['xp', 'xn'] : ['zp', 'zn'], longLen = longZ ? d : w;
  for (const s of longSides) for (const u of [-longLen / 4, longLen / 4]) if (s !== side || Math.abs(u) > 1.2) holes.push([s, u - .38, u + .38, .95, 1.6]);
  for (let k = 0; k < n; k++) {
    const yx = k * STEP + D / 2, yz = yx + STEP / 2;   // the two wall pairs are half a course apart
    wallLogs(add, w, yx, 'zp', holes, r, true, d / 2); wallLogs(add, w, yx, 'zn', holes, r, true, -d / 2);
    wallLogs(add, d, yz, 'xp', holes, r, false, w / 2); wallLogs(add, d, yz, 'xn', holes, r, false, -w / 2);
  }
  // log gables on the short walls, each course shorter toward the ridge
  for (let y = n * STEP + D / 2; y < H + rise - .1; y += STEP) {
    const f = 1 - (y - H) / rise, len = span * f; if (len < .4) break;
    for (const sg of [-1, 1]) {
      const rad = D / 2 * (.88 + r() * .2), g = logGeo(len, rad, rad * .94);
      if (longZ) add('logs', g, 0, y, sg * d / 2); else add('logs', g, sg * w / 2, y, 0, Math.PI / 2);
    }
  }
  // roof: two corrugated-iron planes on the ridge, 0.5 m eaves, 0.4 m over the gables
  const run = span / 2 + .5, slope = run / Math.cos(pitch), along = (longZ ? d : w) + .8, yTop = H + rise + .12;
  for (const sg of [-1, 1]) {
    const g = ribsDownSlope(slab(slope, .03, along)); g.rotateZ(-sg * pitch);
    if (!longZ) g.rotateY(-Math.PI / 2);
    const o = sg * run / 2, y = yTop - Math.tan(pitch) * run / 2;
    add('iron', g, longZ ? o : 0, y, longZ ? 0 : o);
  }
  // ridge board and the plank floor on the sills
  const rb = slab(.28, .04, along); if (!longZ) rb.rotateY(Math.PI / 2); add('planks', rb, 0, yTop + .03, 0);
  add('planks', slab(w - D, .05, d - D), 0, .03, 0);
  // a plank door hanging open inward from its hinge at one side of the opening
  const [hx, hz, ry] = { zp: [-.45, d / 2, 0], zn: [.45, -d / 2, Math.PI], xp: [w / 2, .45, Math.PI / 2], xn: [-w / 2, -.45, -Math.PI / 2] }[side];
  const dg = slab(.88, 1.9, .05); dg.translate(.44, 1.0, 0); dg.rotateY(1.1 + r() * .6); dg.rotateY(ry); add('planks', dg, hx, 0, hz);
}

function shed(it, r, add, door) {
  // small ones (outhouse, booth, shed) have a single-pitch roof; bigger huts a gable roof along their long side
  const w = it.w, d = it.d, t = .04, big = w * d > 15, side = { E: 'xp', W: 'xn', S: 'zp', N: 'zn' }[door];
  const H = big ? 2.6 : (it.h || 2.5) - .3, Hb = big ? H : H - .5, longX = w >= d, span = longX ? d : w, rise = big ? span / 2 * Math.tan(.6) : 0;
  const dw = Math.min(.45, w / 2 - .15, d / 2 - .15);   // door half width (narrow on an outhouse)
  const wall = (len, hOf, s, cx, cz, ry) => {   // vertical boards 15 cm wide with gaps, tops following the roof
    for (let u = -len / 2 + .08; u < len / 2; u += .155) {
      if (s === side && Math.abs(u) < dw) continue;
      const h = hOf(u, len) * (.97 + r() * .03), g = slab(.145, h, t);
      g.translate(u, h / 2, 0); g.rotateY(ry); g.translate(cx, 0, cz); add('planks', g, 0, 0, 0);
    }
  };
  const flat = () => H, slope = (dir) => (u, len) => H + (Hb - H) * (dir * u / len + .5), gable = (u, len) => H + rise * (1 - Math.abs(2 * u / len));
  const gx = big && longX ? flat : big ? gable : null;   // walls facing z: run along x
  wall(w, gx || slope(1), 'zp', 0, d / 2, 0); wall(w, gx || slope(-1), 'zn', 0, -d / 2, Math.PI);
  wall(d, big && !longX ? flat : big ? gable : () => H, 'xn', -w / 2, 0, Math.PI / 2); wall(d, big && !longX ? flat : big ? gable : () => Hb, 'xp', w / 2, 0, -Math.PI / 2);
  for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) add('planks', slab(.1, H, .1), x * (w / 2 - .05), H / 2, z * (d / 2 - .05));
  if (big) {   // two corrugated planes on the ridge, 0.4 m eaves
    const run = span / 2 + .4, pitch = Math.atan2(rise, span / 2), along = (longX ? w : d) + .5, yTop = H + rise + .08;
    for (const sg of [-1, 1]) {
      const g = ribsDownSlope(slab(run / Math.cos(pitch), .03, along)); g.rotateZ(-sg * pitch); if (longX) g.rotateY(-Math.PI / 2);
      const o = sg * run / 2; add('iron', g, longX ? 0 : o, yTop - Math.tan(pitch) * run / 2, longX ? o : 0);
    }
  } else { const tilt = Math.atan2(H - Hb, w), g = ribsDownSlope(slab(w / Math.cos(tilt) + .5, .03, d + .4)); g.rotateZ(-tilt); add('iron', g, 0, (H + Hb) / 2 + .1, 0); }
  add('planks', slab(w - .1, .04, d - .1), 0, .02, 0);
}

// timber (or steel) watchtower: splayed legs, braces, a railed platform with plank walls, a roof, a ladder
function tower(it, r, add) {
  const steel = it.k === 'steel', legK = steel ? 'metal' : 'planks', H = it.h || 6, P = H - 2.6, B = it.w / 2, T = B * .72, ruin = /Ruined/.test(it.n);
  const post = (x0, z0, x1, z1, y0, y1, k = legK, s = .14) => {   // a beam from (x0, y0, z0) to (x1, y1, z1)
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, L = Math.hypot(dx, dy, dz), g = slab(s, L, s);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize());
    g.applyQuaternion(q); add(k, g, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  };
  const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [sx, sz] of C) post(sx * B, sz * B, sx * T, sz * T, 0, P);
  for (let i = 0; i < 4; i++) {   // X braces on each face, two levels
    const [ax, az] = C[i], [bx, bz] = C[(i + 1) % 4];
    for (const [y0, y1] of [[.3, P / 2], [P / 2, P - .2]]) {
      const k0 = 1 - (1 - T / B) * y0 / P, k1 = 1 - (1 - T / B) * y1 / P;
      if (ruin && i === 2 && y0 > 1) continue;   // a brace gone on the ruin
      post(ax * B * k0, az * B * k0, bx * B * k1, bz * B * k1, y0, y1, legK, .08); post(bx * B * k0, bz * B * k0, ax * B * k1, az * B * k1, y0, y1, legK, .08);
    }
  }
  const S = T + .3;   // platform overhangs the legs
  add('planks', slab(2 * S, .08, 2 * S), 0, P, 0);
  for (const [sx, sz] of C) add('planks', slab(.12, 2.2, .12), sx * (S - .06), P + 1.1, sz * (S - .06));
  for (let i = 0; i < 4; i++) {   // waist-high plank walls, one side open at the ladder hatch
    const g = slab(2 * S, 1.05, .04), ry = i * Math.PI / 2; g.translate(0, .55, S - .02); g.rotateY(ry);
    if (!(ruin && i === 1)) add('planks', g, 0, P, 0);
  }
  if (!ruin) { const g = slab(2 * S + .6, .04, 2 * S + .6); add('iron', g, 0, P + 2.25, 0); }
  else { const g = slab(2 * S + .6, .04, S + .3); g.rotateX(.5); g.rotateZ(.25); add('iron', g, .3, P + 1.9, -.6); }   // half the roof hanging
  for (let y = .3; y < P; y += .3) add(legK, slab(.5, .04, .05), 0, y, B + .15 - y / P * (B - T));   // ladder rungs up the +z face
  for (const sx of [-.27, .27]) post(sx, B + .15, sx, T + .15, 0, P + .9, legK, .06);
}

function tent(it, r, add) {
  const w = it.w, d = it.d, Hw = 1.5, Hr = Math.max(2.3, (it.h || 2) + .3), sag = .07;
  // canvas walls: one sheet per side, the front (+z) with a door opening tied back
  const sheet = (len, h, segs = 8) => { const g = new THREE.PlaneGeometry(len, h, segs, 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 1.2, uv.getY(i) * h / 1.2); return g; };
  const wall = (len, cx, cz, ry, gap) => {
    const parts = gap ? [[-len / 2, -.5], [.5, len / 2]] : [[-len / 2, len / 2]];
    for (const [a, b] of parts) { const g = sheet(b - a, Hw); g.translate((a + b) / 2, Hw / 2, 0); g.rotateY(ry); g.translate(cx, 0, cz); add('canvas', g, 0, 0, 0); }
  };
  wall(w, 0, d / 2, 0, true); wall(w, 0, -d / 2, Math.PI); wall(d, w / 2, 0, Math.PI / 2); wall(d, -w / 2, 0, -Math.PI / 2);
  // ridge roof along x, sagging between the end poles
  const run = d / 2 + .15, rise = Hr - Hw, slope = Math.hypot(run, rise), a = Math.atan2(rise, run);
  for (const sg of [-1, 1]) {
    const g = sheet(w + .3, slope, 10), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const fx = p.getX(i) / (w / 2 + .15), fy = .5 - p.getY(i) / slope; p.setZ(i, -sag * (1 - fx * fx) * (1 - Math.abs(fy * 2 - 1) * .5)); }
    g.rotateX(-Math.PI / 2 + a); if (sg < 0) g.rotateY(Math.PI);
    add('canvas', g, 0, (Hw + Hr) / 2, sg * run / 2);
  }
  // gable triangles at both ends
  for (const sg of [-1, 1]) {
    const g = new THREE.BufferGeometry(); const y0 = Hw, x = sg * w / 2;
    g.setAttribute('position', new THREE.Float32BufferAttribute([x, y0, -run + .15, x, y0, run - .15, x, Hr, 0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, d / 1.2, 0, d / 2.4, rise / 1.2], 2)); g.computeVertexNormals();
    add('canvas', g, 0, 0, 0);
  }
  // wooden poles and a plank floor
  for (const x of [-w / 2 + .05, w / 2 - .05]) add('planks', slab(.06, Hr, .06), x, Hr / 2, 0);
  add('planks', slab(w - .2, .03, d - .2), 0, .015, 0);
}

// a wall of slabs along local x with rectangular openings [u0, u1, y0, y1]
function holedWall(add, k, len, h, t, holes, place) {
  const cuts = [-len / 2, ...holes.flatMap(o => [o[0], o[1]]), len / 2].sort((a, b) => a - b);
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i], b = cuts[i + 1]; if (b - a < .01) continue;
    const m = (a + b) / 2, o = holes.find(q => m > q[0] && m < q[1]);
    const spans = o ? [[0, o[2]], [o[3], h]] : [[0, h]];
    for (const [y0, y1] of spans) if (y1 - y0 > .01) { const g = slab(b - a, y1 - y0, t); g.translate(m, (y0 + y1) / 2, 0); place(g); add(k, g, 0, 0, 0); }
  }
}

function trailer(it, r, add) {
  const w = it.w, d = it.d, F = .6, H = 2.4, t = .05;   // floor height on the sledge, wall height
  for (const z of [-d / 2 + .3, d / 2 - .3]) add('rubber', slab(w, .22, .14), 0, .11, z);   // sledge runners (steel channel)
  for (let x = -w / 2 + .5; x < w / 2; x += 1.2) add('rubber', slab(.1, .12, d - .2), x, .28, 0);
  add('planks', slab(w - .1, .06, d - .1), 0, F - .03, 0);
  const dx = -w / 4, holes = [[dx - .45, dx + .45, 0, 1.95], [w / 8, w / 8 + 1, 1, 1.8], [w / 3, w / 3 + 1, 1, 1.8]];
  holedWall(add, 'iron', w, H, t, holes, g => g.translate(0, F, d / 2 - t / 2));
  holedWall(add, 'iron', w, H, t, [[-w / 3 - .5, -w / 3 + .5, 1, 1.8], [w / 4 - .5, w / 4 + .5, 1, 1.8]], g => { g.rotateY(Math.PI); g.translate(0, F, -d / 2 + t / 2); });
  for (const sx of [-1, 1]) { const g = slab(t, H, d); add('iron', g, sx * (w / 2 - t / 2), F + H / 2, 0); }
  const roof = slab(w + .2, .05, d + .2); add('iron', roof, 0, F + H + .03, 0);
  // two steps up to the door and the door hanging open outward
  add('planks', slab(1, .05, .35), dx, .2, d / 2 + .45); add('planks', slab(1, .05, .35), dx, .4, d / 2 + .2);
  const dg = slab(.88, 1.9, .04); dg.translate(-.44, .95, 0); dg.rotateY(-1.2 - r() * .5); add('iron', dg, dx + .45, F, d / 2 + .02);
}

function wheel(add, x, z, R = .55, W = .4) {
  const g = new THREE.CylinderGeometry(R, R, W, 16); g.rotateX(Math.PI / 2); add('rubber', g, x, R, z);
  const h = new THREE.CylinderGeometry(R * .45, R * .45, W + .02, 10); h.rotateX(Math.PI / 2); add('metal', h, x, R, z);
}

function truck(it, r, add, logs) {
  const L = it.w, f = L / 2, Wt = 2.5, sink = .06 + r() * .1;   // sunk a little into the ground after years standing
  const y = v => v - sink;
  // chassis rails, axles, 6x6 wheels (front, rear tandem), all-terrain tyres 1.1 m
  for (const z of [-.45, .45]) add('rubber', slab(L - .4, .22, .12), -.1, y(.95), z);
  const xf = f - 1.5, xr = [-f + 1.5, -f + 2.85];
  for (const x of [xf, ...xr]) { for (const z of [-1, 1]) wheel(add, x, z, .55, .4); const ax = slab(.16, .16, 2); add('rubber', ax, x, y(.55), 0); }
  // long bonnet, front wings over the wheels, grille, bumper
  const xb = f - .35;
  add('metal', slab(1.6, .55, 1.05), xb - .8, y(1.55), 0);
  for (const z of [-.95, .95]) add('metal', slab(1.3, .06, .55), xf, y(1.22), z);
  add('metal', slab(.08, .7, 1.0), xb + .02, y(1.45), 0); add('rubber', slab(.02, .5, .8), xb + .07, y(1.45), 0);
  add('metal', slab(.18, .2, 2.3), f - .1, y(.95), 0);
  // cab with dark windows
  const xc0 = xb - 1.6 - 1.4, xc1 = xb - 1.6;
  add('metal', slab(1.4, 1.35, 2.2), (xc0 + xc1) / 2, y(1.95), 0);
  add('rubber', slab(.03, .6, 1.9), xc1 + .015, y(2.2), 0);
  for (const z of [-1.1, 1.1]) add('rubber', slab(.7, .5, .02), (xc0 + xc1) / 2 + .2, y(2.2), z * 1.005);
  add('metal', slab(1.5, .05, 2.3), (xc0 + xc1) / 2, y(2.65), 0);
  const bed0 = -f + .1, bed1 = xc0 - .15, bl = bed1 - bed0, bm = (bed0 + bed1) / 2;
  add('planks', slab(bl, .08, Wt), bm, y(1.3), 0);
  if (!logs) {
    // wooden drop sides, then the canvas tarp on its bows; the rear flap is rolled up
    for (const z of [-1, 1]) add('planks', slab(bl, .6, .05), bm, y(1.64), z * Wt / 2);
    add('planks', slab(.05, .6, Wt), bed1, y(1.64), 0);
    for (const z of [-1, 1]) add('canvas', slab(bl, 1.2, .03), bm, y(2.5), z * (Wt / 2 + .02));
    add('canvas', slab(.03, 1.2, Wt), bed1 + .02, y(2.5), 0);
    const top = slab(bl + .05, .03, Wt + .08), p = top.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - .06 * (1 - (2 * p.getZ(i) / Wt) ** 2));
    add('canvas', top, bm, y(3.1), 0);
    add('canvas', slab(.12, .2, Wt), bed0 + .05, y(2.95), 0);   // the rolled flap
  } else {
    // log bunks with stakes, and a load of pine logs
    for (const x of [bed0 + .6, bm, bed1 - .6]) { add('rubber', slab(.15, .15, Wt), x, y(1.42), 0); for (const z of [-1.15, 1.15]) add('rubber', slab(.1, 1.3, .1), x, y(2.1), z); }
    for (let row = 0; row < 3; row++) for (let j = 0; j < 5 - row; j++) {
      const R = .14 + r() * .05, len = bl + .6 + r() * .8, g = new THREE.CylinderGeometry(R, R * 1.08, len, 9);
      const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.2, uv.getY(i) * len / 2.5);
      g.rotateZ(Math.PI / 2); add('litter', g, bm - .2 + (r() - .5) * .4, y(1.65 + row * .32), (j - (4 - row) / 2) * .4);
    }
  }
}
