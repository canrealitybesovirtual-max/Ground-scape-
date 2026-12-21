// Bunkers W and E (areas 4, 5): concrete underground complexes under an entrance blockhouse, at real size.
// One layout drives everything: the geometry (walls, floors, ceilings generated on a 0.5 m grid, so every
// junction is clean), the zones where the forest floor stops being the ground (you can walk below it),
// the terrain openings over the stair head and the escape hatch, and the darkness down there.
//  - Blockhouse 8 x 6 m, 0.4 m walls, open blast door; concrete stairs (18 cm risers) from its floor down
//    to the corridor, steel rails round the well.
//  - Corridor 2 m wide, ceilings 2.6 m, rooms at their plan size off short passages with steel door frames.
//    Cable trays, pipes and caged lamps (dead) along the ceiling.
//  - Dormitory (bunks, lockers, table), radio room (racks, desk), armory (racks, ammo boxes), generator room
//    (diesel set, fuel drums, switch cabinet).
//  - Escape tunnel to a steep stair up to a hatch in a concrete collar, its steel lid thrown open.
// The floor is set so at least 1.2 m of earth covers every ceiling (and never less than 4 m down).
import * as THREE from 'three';
import { SITES } from './sites.js';
import { heightAt, PADS } from './terrain.js';
import { slab } from './buildings.js';
import { caveAt } from './caves.js';
import { trenchAt } from './trench.js';

const G = .5, H = 2.6, CW = 1, X0 = -27, Z0 = -25, NX = 108, NZ = 120;   // grid (area-local), corridor half width
const RISE = .18, TREAD = .28, HEAD = -1.2;   // main stair, head 1.2 m in from the blockhouse's north wall

const itemsOf = it => Object.values(SITES).find(s => s.items.includes(it))?.items || [];
// the layout in the blockhouse's frame (= the area's frame: the blockhouse sits at the area centre)
export function bunkerPlan(items, ground) {
  const rooms = items.filter(it => it.t === 'b' && it.k === 'under');
  const esc = items.find(it => it.t === 'p' && /escape/.test(it.n)).pts, hatch = esc[esc.length - 1];
  let minT = 1e9; for (const it of rooms) for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) minT = Math.min(minT, ground(it.x + u * it.w / 2, it.z + v * it.d / 2));
  for (let i = 0; i < esc.length - 1; i++) for (let t = 0; t <= 1; t += .1) minT = Math.min(minT, ground(esc[i][0] + (esc[i + 1][0] - esc[i][0]) * t, esc[i][1] + (esc[i + 1][1] - esc[i][1]) * t));
  const f = Math.min(-4, Math.round((minT - 1.2 - .3 - H) * 100) / 100);
  const n = Math.ceil(-f / RISE), rise = -f / n, zs1 = HEAD + n * TREAD;
  const hT = ground(hatch[0], hatch[1]), n2 = Math.ceil((hT - f) / .2), rise2 = (hT - f) / n2, tread2 = .27, dir = Math.sign(esc[esc.length - 2][1] - hatch[1]) || 1;
  const cells = new Map(), key = (i, j) => i * 1000 + j;
  const put = (x0, x1, z0, z1, f0) => {
    for (let i = Math.floor((x0 - X0) / G); i < Math.ceil((x1 - X0) / G); i++) for (let j = Math.floor((z0 - Z0) / G); j < Math.ceil((z1 - Z0) / G); j++) {
      const x = X0 + (i + .5) * G, z = Z0 + (j + .5) * G, c = f0(x, z); if (!c) continue;
      const o = cells.get(key(i, j)); if (!o || c.pri > (o.pri || 0)) cells.set(key(i, j), { i, j, x, z, ...c });
    }
  };
  const room = (fl = f) => () => ({ fl, ce: fl + H, cap: true });
  // main stair: rows step down toward +z; inside the blockhouse the well is open to it (no cap, walls to the floor)
  put(-CW, CW, HEAD, zs1, (x, z) => { const k = Math.floor((z - HEAD) / TREAD), lo = -(Math.min(n, k + 2)) * rise, hi = -(k) * rise;
    return { fl: lo, ce: z < 2.6 ? 0 : Math.min(hi + H, ground(x, z) - .35), cap: z >= 2.6, stair: 1, shaft: z < 2.6, pri: 2 }; });
  put(-CW, CW, zs1, 31, room());
  for (const it of rooms) {
    put(it.x - it.w / 2, it.x + it.w / 2, it.z - it.d / 2, it.z + it.d / 2, room());
    const s = Math.sign(it.x), edge = it.x - s * it.w / 2;   // passage from the room to the corridor
    put(Math.min(edge, s * CW), Math.max(edge, s * CW), it.z - .5, it.z + .5, room());
  }
  for (let i = 0; i < esc.length - 1; i++) {   // tunnel legs, 1.4 m wide; the last one stops at the hatch
    const [ax, az] = esc[i], [bx, bz] = esc[i + 1], e = CW * .7, last = i === esc.length - 2;
    put(Math.min(ax, bx) - e, Math.max(ax, bx) + e, Math.min(az, bz) - (last && bz < az ? 0 : e), Math.max(az, bz) + (last && bz > az ? 0 : e), room());
  }
  // escape stair: rises toward the hatch, the last metre open to the sky inside a collar 0.45 m above the ground
  const zT = hatch[1], run2 = n2 * tread2, hx = hatch[0];
  put(hx - CW * .7, hx + CW * .7, Math.min(zT, zT + dir * run2), Math.max(zT, zT + dir * run2), (x, z) => {
    const k = n2 - 1 - Math.floor(Math.abs(z - zT) / tread2), top = f + (k + 1) * rise2, open = Math.abs(z - zT) < 1.4;
    return { fl: Math.max(f, top - rise2 * 3), ce: open ? hT + .45 : top + H, cap: !open, stair: 2, shaft: open, pri: 3 };
  });
  return { f, n, rise, zs1, n2, rise2, tread2, zT, hx, dir, hT, cells, key };
}

// ---- zones: where the forest floor is not the ground (world coordinates) ----
export const UNDER = [];   // { A (area), y (pad), plan }
for (const P of PADS) if (P.it.n === 'Entrance blockhouse') {
  const { A, it, y } = P, plan = bunkerPlan(itemsOf(it), (x, z) => heightAt(A.x + x, A.z + z) - y);
  UNDER.push({ ax: A.x, az: A.z, y, plan });
}
export function cellAt(x, z) {   // the bunker cell under a world point, or null
  for (const U of UNDER) {
    const i = Math.floor((x - U.ax - X0) / G), j = Math.floor((z - U.az - Z0) / G); if (i < 0 || j < 0 || i >= NX || j >= NZ) continue;
    const c = U.plan.cells.get(U.plan.key(i, j)); if (c) return { c, y: U.y };
  }
  return null;
}
// the ground a point at height y stands on: the forest floor, except in a bunker shaft or below the surface in it
export function groundAt(x, z, y = Infinity) {
  const h = heightAt(x, z), u = cellAt(x, z);
  if (!u) { const c = y < h ? caveAt(x, z) : null; if (c && y < c.fl + c.H + .3) return c.fl;   // in a quarry cave: its floor
    const t = trenchAt(x, z); return t ?? h; }   // in a trench: its floor (or the wall's foot)
  return u.c.shaft || y < h - .8 ? u.y + u.c.fl - .05 : h;
}
export const underground = (x, y, z) => { const u = cellAt(x, z); return (u ? !u.c.shaft : !!caveAt(x, z)) && y < heightAt(x, z) - .5; };
export const HOLES = UNDER.flatMap(U => {   // terrain openings (world rects x0, z0, x1, z1): the stair well and the hatch
  const p = U.plan, a = Math.min(p.zT, p.zT + p.dir * 1.4), b = Math.max(p.zT, p.zT + p.dir * 1.4);
  return [[U.ax - CW, U.az + HEAD, U.ax + CW, U.az + 2.6], [U.ax + p.hx - CW * .7, U.az + a, U.ax + p.hx + CW * .7, U.az + b]];
});

// ---- geometry ----
const box = (add, k, w, h, d, x, y, z, ry = 0) => add(k, slab(w, h, d), x, y, z, ry);
export function buildBunker(it, r, add, ground) {
  const P = bunkerPlan(itemsOf(it), ground), { f, cells, key } = P, T = .3;
  const get = (i, j) => cells.get(key(i, j));
  // walls: every cell edge that meets earth (or a lower ceiling / higher floor), merged into runs along each line
  const runs = new Map();
  for (const c of cells.values()) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nb = get(c.i + di, c.j + dj); let spans = [];
    if (!nb) spans = [[c.fl - .05, c.ce]];
    else { if (nb.ce < c.ce - .01) spans.push([nb.ce, c.ce]); if (!c.stair && !nb.stair && nb.fl > c.fl + .01) spans.push([c.fl, nb.fl]); }
    for (const [y0, y1] of spans) {
      const line = di ? `x:${c.i + (di > 0 ? 1 : 0)}:${di}` : `z:${c.j + (dj > 0 ? 1 : 0)}:${dj}`, k = line + '|' + y0.toFixed(2) + '|' + y1.toFixed(2);
      (runs.get(k) || runs.set(k, []).get(k)).push(di ? c.j : c.i);
    }
  }
  for (const [k, list] of runs) {
    const [line, y0s, y1s] = k.split('|'), y0 = +y0s, y1 = +y1s, [ax, ats, ss] = line.split(':'), at = +ats, s = +ss;
    list.sort((a, b) => a - b);
    for (let a = 0; a < list.length;) {
      let b = a; while (b + 1 < list.length && list[b + 1] === list[b] + 1) b++;
      const len = (list[b] - list[a] + 1) * G, mid = (list[a] + list[b] + 1) / 2 * G;
      if (ax === 'x') box(add, 'concrete', T, y1 - y0, len + (y1 - y0 > 1 ? T : 0), X0 + at * G + s * T / 2, (y0 + y1) / 2, Z0 + mid);
      else box(add, 'concrete', len + (y1 - y0 > 1 ? T : 0), y1 - y0, T, X0 + mid, (y0 + y1) / 2, Z0 + at * G + s * T / 2);
      a = b + 1;
    }
  }
  // floors and ceilings as few large slabs: runs along x, then equal runs in neighbouring rows merged (no seam every half metre)
  const rects = (pick, mk) => {
    const rows = new Map(); for (const c of cells.values()) { const v = pick(c); if (v != null) (rows.get(c.j) || rows.set(c.j, []).get(c.j)).push([c.i, v]); }
    const open = new Map();   // "i0|i1|v" -> [j0, j1]
    const flush = (k, [j0, j1]) => { const [i0, i1, v] = k.split('|'); mk(X0 + (+i0 + +i1 + 1) / 2 * G, (+i1 - +i0 + 1) * G, Z0 + (j0 + j1 + 1) / 2 * G, (j1 - j0 + 1) * G, +v); };
    for (const j of [...rows.keys()].sort((a, b) => a - b)) {
      const list = rows.get(j).sort((a, b) => a[0] - b[0]), now = new Set();
      for (let a = 0; a < list.length;) {
        let b = a; while (b + 1 < list.length && list[b + 1][0] === list[b][0] + 1 && list[b + 1][1] === list[a][1]) b++;
        const k = list[a][0] + '|' + list[b][0] + '|' + list[a][1], o = open.get(k);
        if (o && o[1] === j - 1) o[1] = j; else { if (o) flush(k, o); open.set(k, [j, j]); }
        now.add(k); a = b + 1;
      }
      for (const [k, o] of open) if (!now.has(k)) { flush(k, o); open.delete(k); }
    }
    for (const [k, o] of open) flush(k, o);
  };
  rects(c => c.stair ? null : c.fl.toFixed(2), (x, w, z, d, v) => box(add, 'slab', w, .2, d, x, v - .1, z));
  rects(c => c.cap ? c.ce.toFixed(2) : null, (x, w, z, d, v) => box(add, 'concrete', w, T, d, x, v + T / 2, z));
  // stairs: solid concrete steps
  for (let i = 0; i < P.n; i++) { const top = -(i + 1) * P.rise; box(add, 'concrete', 2 * CW, top - f, TREAD, 0, (top + f) / 2, HEAD + (i + .5) * TREAD); }
  for (let i = 0; i < P.n2; i++) { const top = f + (i + 1) * P.rise2, z = P.zT + P.dir * (P.n2 * P.tread2 - (i + .5) * P.tread2); box(add, 'concrete', 1.4, top - f, P.tread2, P.hx, (top + f) / 2, z); }
  blockhouse(it, r, add);
  // hatch lid thrown open beside the collar
  { const g = slab(1.5, .06, 1.5); g.rotateX(-1.9 * P.dir); add('steel', g, P.hx, P.hT + .9, P.zT - P.dir * .75); }
  furnish(itemsOf(it), f, r, add, P);
}

function blockhouse(it, r, add) {
  const w = it.w, d = it.d, h = it.h || 3, t = .4, door = (it.door || 'E')[0];
  const holes = s => s === door ? [[-.7, .7, 0, 2.1]] : [[-.4, .4, 1.6, 1.9]];   // a door; firing slits elsewhere
  const place = { S: [0, 0, d / 2 - t / 2], N: [Math.PI, 0, -d / 2 + t / 2], E: [-Math.PI / 2, w / 2 - t / 2, 0], W: [Math.PI / 2, -w / 2 + t / 2, 0] };
  for (const s of ['S', 'N', 'E', 'W']) {
    const len = s === 'S' || s === 'N' ? w : d - 2 * t, hs = holes(s);
    const cuts = [-len / 2, ...hs.flatMap(o => [o[0], o[1]]), len / 2].sort((a, b) => a - b);
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i], b = cuts[i + 1], m = (a + b) / 2, o = hs.find(q => m > q[0] && m < q[1]);
      for (const [y0, y1] of o ? [[0, o[2]], [o[3], h]] : [[0, h]]) if (y1 - y0 > .01 && b - a > .01) {
        const g = slab(b - a, y1 - y0, t); g.translate(m, (y0 + y1) / 2, 0); const [ry, x, z] = place[s]; g.rotateY(ry); add('concrete', g, x, 0, z);
      }
    }
  }
  // floor round the stair well, roof slab with a drip edge, blast door open against the wall
  const wx = CW, inner = d / 2 - t;
  box(add, 'slab', w / 2 - t - wx, .2, 2 * inner, (wx + w / 2 - t) / 2, -.06, 0); box(add, 'slab', w / 2 - t - wx, .2, 2 * inner, -(wx + w / 2 - t) / 2, -.06, 0);   // top 4 cm over the pad: level with it, the ground showed through
  box(add, 'slab', 2 * wx, .2, HEAD + inner, 0, -.06, (-inner + HEAD) / 2);
  box(add, 'concrete', w + .5, .35, d + .5, 0, h + .17, 0);
  const sd = door === 'E' ? 1 : -1, leaf = slab(.12, 2.05, 1.4); leaf.rotateY(sd * .5); add('steel', leaf, sd * (w / 2 + .5), 1.03, .9);
  for (const x of [-CW, CW]) for (const y of [.55, 1.1]) box(add, 'steel', .05, .05, 2.6 - HEAD, x, y, (HEAD + 2.6) / 2);
  for (const x of [-CW, CW]) for (let z = HEAD; z <= 2.6; z += 1.3) box(add, 'steel', .05, 1.1, .05, x, .55, z);
}

function furnish(items, f, r, add, P) {
  const y = f;
  // corridor: cable tray and two pipes along the ceiling, caged lamps every 5 m
  box(add, 'steel', .3, .05, 31 - P.zs1, .55, y + H - .25, (P.zs1 + 31) / 2);
  for (const x of [-.6, -.4]) { const g = new THREE.CylinderGeometry(.06, .06, 31 - P.zs1, 8); g.rotateX(Math.PI / 2); add('steel', g, x, y + H - .18, (P.zs1 + 31) / 2); }
  for (let z = P.zs1 + 2; z < 31; z += 5) { box(add, 'steel', .2, .12, .2, 0, y + H - .06, z); box(add, 'steel', .14, .14, .14, 0, y + H - .2, z); }
  for (const it of items.filter(i => i.t === 'b' && i.k === 'under')) {
    const s = Math.sign(it.x), ex = it.x - s * it.w / 2, cx = it.x, cz = it.z, w = it.w, d = it.d;
    // steel door frame and an open leaf at the room's mouth
    box(add, 'steel', .15, 2.05, .1, ex, y + 1.02, cz - .55); box(add, 'steel', .15, 2.05, .1, ex, y + 1.02, cz + .55); box(add, 'concrete', .3, H - 2.05, 1.2, ex, y + (H + 2.05) / 2, cz);
    { const g = slab(.06, 2, 1); g.rotateY(s * 1.3); add('steel', g, ex + s * .45, y + 1, cz + .8); }
    const n = it.n;
    if (/^Dormitory/.test(n)) for (let k = 0; k < 4; k++) {   // two-tier steel bunks along the far wall
      const bx = cx - w / 2 + 1.4 + k * 2.3, bz = cz - d / 2 + .5;
      for (const by of [.4, 1.4]) { box(add, 'steel', 2, .06, .9, bx, y + by, bz); box(add, 'canvas', 1.9, .12, .8, bx, y + by + .09, bz); }
      for (const [dx, dz] of [[-1, -.43], [1, -.43], [-1, .43], [1, .43]]) box(add, 'steel', .05, 1.8, .05, bx + dx, y + .9, bz + dz);
      if (k < 3) box(add, 'steel', .5, 1.8, .5, bx + 1.15, y + .9, cz + d / 2 - .35);   // lockers
    } else if (/^Radio/.test(n)) {
      box(add, 'planks', 2.4, .05, .8, cx, y + .76, cz - d / 2 + .5); for (const x of [-1.1, 1.1]) box(add, 'steel', .05, .74, .7, cx + x, y + .37, cz - d / 2 + .5);
      for (let k = 0; k < 3; k++) box(add, 'steel', .55, 1.9, .5, cx + w / 2 - .4, y + .95, cz - 1.2 + k * .65);   // equipment racks
      box(add, 'steel', .5, .3, .35, cx - .5, y + .94, cz - d / 2 + .4); box(add, 'steel', .4, .22, .3, cx + .4, y + .9, cz - d / 2 + .4);   // sets on the desk
    } else if (/^Armory/.test(n)) {
      for (let k = 0; k < 2; k++) { const rz = cz - d / 2 + .4; box(add, 'steel', 1.8, .05, .35, cx - 1.6 + k * 2.2, y + 1.6, rz); box(add, 'steel', 1.8, .05, .35, cx - 1.6 + k * 2.2, y + .5, rz); }
      for (let k = 0; k < 5; k++) box(add, 'planks', .9, .3, .45, cx - 1.5 + (k % 3) * .95, y + .15 + Math.floor(k / 3) * .3, cz + d / 2 - .5);
    } else if (/^Generator/.test(n)) {
      box(add, 'steel', 2.8, 1.3, 1.1, cx, y + .75, cz); box(add, 'steel', 3.2, .15, 1.3, cx, y + .07, cz);   // diesel set on its skid
      box(add, 'steel', .2, 1.1, 1, cx + 1.5, y + .7, cz);   // radiator
      { const g = new THREE.CylinderGeometry(.08, .08, H - 1.4, 8); add('steel', g, cx - .9, y + 1.4 + (H - 1.4) / 2, cz); }
      for (let k = 0; k < 3; k++) { const g = new THREE.CylinderGeometry(.29, .29, .88, 14); add('metal', g, cx - w / 2 + .5 + k * .62, y + .44, cz + d / 2 - .45); }
      box(add, 'steel', .8, 1.8, .4, cx + w / 2 - .5, y + .9, cz - d / 2 + .3);   // switch cabinet
    }
  }
}

// one terrain-hole uniform for the ground shader (world rects)
export const HOLE_U = { value: Array.from({ length: 8 }, (_, i) => new THREE.Vector4(...(HOLES[i] || [0, 0, 0, 0]))) };
