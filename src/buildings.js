// Buildings built in code where no realistic free model exists, at real proportions and with scanned PBR textures
// (assets/tex, ASSETS.md). Hollow and enterable: walls stop you, doors and windows are real openings.
//  - Log house (izba): round logs ~24 cm, notched corners that stick out, log gables, rusty corrugated-iron roof at 38 deg,
//    plank floor, one door, windows on the long walls.
//  - Shed: vertical boards on a frame, one door, single-pitch iron roof.
//  - Tent: army frame tent, canvas walls 1.5 m, ridge roof that sags between the poles, door at the front.
import * as THREE from 'three';

const D = .24, STEP = .205;   // log diameter; course height (logs sit notched into the one below)
export const HOLLOW = it => /^(Log house|Shed|Tent)/.test(it.n || '');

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
  const r = rng((it.x * 73856093) ^ (it.z * 19349663)), L = { logs: [], planks: [], iron: [], canvas: [] };
  const add = (k, g, x, y, z, ry = 0) => { if (ry) g.rotateY(ry); g.translate(x, y, z); L[k].push(g); };
  const door = (it.door || 'S')[0];
  if (/^Log house/.test(it.n)) logHouse(it, r, add, door);
  else if (/^Shed/.test(it.n)) shed(it, r, add, door);
  else tent(it, r, add);
  for (const k in L) for (const g of L[k]) out[k].push(g.index ? g.toNonIndexed() : g);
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
  const w = it.w, d = it.d, H = (it.h || 2.5) - .3, Hb = H - .5, t = .04;
  const side = { E: 'xp', W: 'xn', S: 'zp', N: 'zn' }[door];
  const wall = (len, hA, hB, s, cx, cz, ry) => {   // vertical boards 15 cm wide with gaps, top following the roof
    for (let u = -len / 2 + .08; u < len / 2; u += .155) {
      if (s === side && Math.abs(u) < .45) continue;
      const f = (u + len / 2) / len, h = (hA + (hB - hA) * f) * (.97 + r() * .03), g = slab(.145, h, t);
      g.translate(u, h / 2, 0); g.rotateY(ry); g.translate(cx, 0, cz); add('planks', g, 0, 0, 0);
    }
  };
  wall(w, H, Hb, 'zp', 0, d / 2, 0); wall(w, Hb, H, 'zn', 0, -d / 2, Math.PI);   // roof falls toward +x
  wall(d, H, H, 'xn', -w / 2, 0, Math.PI / 2); wall(d, Hb, Hb, 'xp', w / 2, 0, -Math.PI / 2);
  for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { const g = slab(.1, H, .1); add('planks', g, x * (w / 2 - .05), H / 2, z * (d / 2 - .05)); }
  const tilt = Math.atan2(H - Hb, w), g = ribsDownSlope(slab(w / Math.cos(tilt) + .5, .03, d + .4)); g.rotateZ(-tilt); add('iron', g, 0, (H + Hb) / 2 + .1, 0);
  add('planks', slab(w - .1, .04, d - .1), 0, .02, 0);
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
