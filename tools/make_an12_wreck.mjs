// Builds the crash-site An-12 wreck (assets/models/an12_*.glb) from Emmanuel Baranger's (helijah) Antonov An-12
// (CC-BY 4.0, ASSETS.md): an AC3D file, x aft, y up, z left, real size (32.9 m long, 38 m span).
// The airframe is cut in five where it broke (ragged cuts round the fuselage, wing roots torn off the centre
// section), gear collapsed (belly landing), props bent back, belly crushed flat, skin burnt through over the hold,
// windows broken, soot and scorch in vertex colours, a primer-green inner skin and a cargo floor so the pieces can
// be entered. Each piece is centred on x/z with its lowest point at -sink (it settles into the ground).
// Debris thrown along the slide: the right main gear bogie and the nose gear torn off, the outer right wing tip, gear doors.
// Usage: node tools/make_an12_wreck.mjs an12.ac atlas.jpg outdir [uv.json]
// Needs: @gltf-transform/core
import fs from 'fs';
import { Document, NodeIO } from '@gltf-transform/core';

const [, , acFile, atlas, outDir, uvOut] = process.argv;

// ---------- AC3D ----------
function parseAC(file) {
  const L = fs.readFileSync(file, 'latin1').split(/\r?\n/); let i = 0; const objs = [];
  const tok = s => s.match(/"[^"]*"|\S+/g) || [];
  while (i < L.length && !L[i].startsWith('OBJECT')) i++;
  const mul = (a, b) => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]));
  const ap = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
  function obj(M) {
    const o = { name: '', loc: [0, 0, 0], rot: [1, 0, 0, 0, 1, 0, 0, 0, 1], verts: [], tris: [] }; i++;
    for (;;) {
      const t = tok(L[i] || ''), k = t[0];
      if (k === 'name') { o.name = t[1].replace(/"/g, ''); i++; }
      else if (k === 'data') i += 2;
      else if (k === 'loc') { o.loc = t.slice(1).map(Number); i++; }
      else if (k === 'rot') { o.rot = t.slice(1).map(Number); i++; }
      else if (k === 'numvert') { const n = +t[1]; i++; for (let j = 0; j < n; j++) o.verts.push(L[i++].trim().split(/\s+/).map(Number)); }
      else if (k === 'numsurf') {
        const n = +t[1]; i++;
        for (let s = 0; s < n; s++) {
          let flags = 0; const refs = [];
          for (;;) { const u = tok(L[i]); if (u[0] === 'SURF') { flags = parseInt(u[1]); i++; } else if (u[0] === 'refs') { const r = +u[1]; i++; for (let j = 0; j < r; j++) { const a = L[i++].trim().split(/\s+/); refs.push([+a[0], +a[1], +a[2]]); } break; } else i++; }
          if ((flags & 15) === 0) for (let j = 1; j + 1 < refs.length; j++) o.tris.push([refs[0], refs[j], refs[j + 1]]);
        }
      } else if (k === 'kids') {
        const n = +t[1]; i++;
        const R = M.slice(0, 9), T = M.slice(9), lw = ap(R, o.loc).map((x, q) => x + T[q]), W = mul(R, o.rot);
        const pos = o.verts.map(v => ap(W, v).map((x, q) => x + lw[q]));
        if (o.tris.length) objs.push({ name: o.name, tris: o.tris.map(tr => tr.map(([vi, u, v]) => ({ p: pos[vi], uv: [u, 1 - v] }))) });
        for (let c = 0; c < n; c++) obj([...W, ...lw]);
        return;
      } else i++;
    }
  }
  obj([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);
  return objs;
}

// ---------- helpers ----------
let seed = 12;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const h3 = (x, y, z) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function vnoise(x, y, z) {   // value noise, smooth
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - xi), v = f(y - yi), w = f(z - zi);
  let s = 0; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) s += h3(xi + a, yi + b, zi + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
  return s;
}
const fbm = (x, y, z) => vnoise(x, y, z) * .55 + vnoise(x * 2.1, y * 2.1, z * 2.1) * .3 + vnoise(x * 4.3, y * 4.3, z * 4.3) * .15;
const lerpV = (a, b, t) => ({ p: a.p.map((v, i) => v + (b.p[i] - v) * t), uv: a.uv.map((v, i) => v + (b.uv[i] - v) * t) });
// clip a triangle against f(p) < 0 (keep) / >= 0; f evaluated per vertex, cut point by linear interpolation of f
function clip(tri, f) {
  const fs = tri.map(v => f(v.p)), inn = [], out = [];
  for (let k = 0; k < 3; k++) {
    const a = tri[k], b = tri[(k + 1) % 3], fa = fs[k], fb = fs[(k + 1) % 3];
    (fa < 0 ? inn : out).push(a);
    if ((fa < 0) !== (fb < 0)) { const c = lerpV(a, b, fa / (fa - fb)); inn.push(c); out.push(c); }
  }
  const fan = poly => { const r = []; for (let k = 1; k + 1 < poly.length; k++) r.push([poly[0], poly[k], poly[k + 1]]); return r; };
  return [fan(inn), fan(out)];
}

// ---------- the airframe ----------
const DROP = /^(HDR|propdisc|propblur|roue|axe|porteA|porteD|porteG|chokes|cables)/;
const all = parseAC(acFile), objs = all.filter(o => !DROP.test(o.name));
const DEBRIS = { gearD: /^(roueD|axeD)/, gearA: /^(roueA|axeA)/, doors: /^porte[DG]\d/ };   // torn-off parts, from the objects the airframe pieces leave out
const YC = -2.44;   // fuselage axis height
// ragged break lines round the fuselage (x = c + wobble(angle)) and at the wing roots (|z| = c + wobble(x))
const cutX = (c, ph) => p => { const a = Math.atan2(p[1] - YC, p[2]); return p[0] - (c + .5 * Math.sin(3 * a + ph) + .28 * Math.sin(7 * a + 2 * ph) + .13 * Math.sin(13 * a + ph * 3)); };
const CUT1 = cutX(-8.4, .7), CUT2 = cutX(5.6, 2.1);
const rootZ = (s, ph) => p => s * p[2] - (2.75 + .35 * Math.sin(p[0] * 2.3 + ph) + .18 * Math.sin(p[0] * 5.9 + ph * 2));
const ROOT_L = rootZ(1, .4), ROOT_R = rootZ(-1, 1.9), TIP_R = p => -p[2] - (14.6 + .5 * Math.sin(p[0] * 2.1) + .25 * Math.sin(p[0] * 6.3));
const WINGISH = /^(ailes$|moteurs|bol|helice|echappes|aileron|volet|trous)/, TAILONLY = /^(direction|profondeur|ailes2|tourelle)/;
const P = { nose: [], mid: [], tail: [], wingL: [], wingR: [], tipR: [], gearD: [], gearA: [], doors: [] };   // triangles: { t: [v,v,v], o: object name }
const put = (k, tris, o) => { for (const t of tris) P[k].push({ t, o }); };
for (const o of all) for (const k in DEBRIS) if (DEBRIS[k].test(o.name)) put(k, o.tris, o.name);
for (const o of objs) for (const tri of o.tris) {
  if (TAILONLY.test(o.name) || (o.name === 'trous' && tri[0].p[0] > 9)) { put('tail', [tri], o.name); continue; }   // the tailplane's own vents too
  let rest = [tri];
  if (WINGISH.test(o.name)) {   // split off the wings first (whatever lies past the torn roots)
    const keep = [];
    for (const t of rest) {
      const [inL, outL] = clip(t, ROOT_L); put('wingL', outL, o.name);
      for (const t2 of inL) { const [inR, outR] = clip(t2, ROOT_R); keep.push(...inR); for (const t3 of outR) { const [inner, outer] = clip(t3, TIP_R); put('wingR', inner, o.name); put('tipR', outer, o.name); } }
    }
    rest = keep;
  }
  for (const t of rest) { const [a, b] = clip(t, CUT1); put('nose', a, o.name); for (const t2 of b) { const [c, d] = clip(t2, CUT2); put('mid', c, o.name); put('tail', d, o.name); } }
}

// ---------- damage ----------
// propellers: blades bent back (+x) from the hub, each by its own amount, as from hitting the ground under power
const hubs = {};
for (const k of ['wingL', 'wingR']) for (const { t, o } of P[k]) if (/^(helice|bol)/.test(o)) for (const v of t) { const h = hubs[o.slice(-2)] ||= { y: [1e9, -1e9], z: [1e9, -1e9] }; h.y[0] = Math.min(h.y[0], v.p[1]); h.y[1] = Math.max(h.y[1], v.p[1]); h.z[0] = Math.min(h.z[0], v.p[2]); h.z[1] = Math.max(h.z[1], v.p[2]); }
const bend = {};
for (const k in hubs) bend[k] = [0, 1, 2, 3].map(b => b === 2 ? 1.9 + rnd() * .6 : .4 + rnd() * 1.);   // the blade that dug into the ground (pointing down) curled right back
const done = new Set();
for (const k of ['wingL', 'wingR']) for (const { t, o } of P[k]) if (/^helice/.test(o)) for (const v of t) {
  if (done.has(v.p)) continue; done.add(v.p);
  const h = hubs[o.slice(-2)], cy = (h.y[0] + h.y[1]) / 2, cz = (h.z[0] + h.z[1]) / 2, dy = v.p[1] - cy, dz = v.p[2] - cz, r = Math.hypot(dy, dz), r0 = .55;
  if (r <= r0) continue;
  const ang = Math.atan2(dz, dy), blade = ((Math.round(ang / (Math.PI / 2)) % 4) + 4) % 4, A = bend[o.slice(-2)][blade], Lb = 1.7, s = r - r0;
  const rr = r0 + Lb / A * Math.sin(A * s / Lb), dx = Lb / A * (1 - Math.cos(A * s / Lb));
  v.p[0] += dx; v.p[1] = cy + dy / r * rr; v.p[2] = cz + dz / r * rr;
}

// wings: lying on the ground, the nacelles and whatever hung under the wing crushed up into it
const YW = -1.3, crushed = new Set();
for (const k of ['wingL', 'wingR']) for (const { t } of P[k]) for (const v of t) if (!crushed.has(v.p)) { crushed.add(v.p); if (v.p[1] < YW) v.p[1] = YW - (YW - v.p[1]) * .3; }

// ---------- build the pieces ----------
const PRIMER = [.52, .58, .47];
// where on the atlas the inner skin, floor and broken glass take their texture (a flat dark / metal tile)
const UV_DARK = [.03, .97], UV_METAL = [.19, .94];
const PIECES = {
  nose: { cut: [CUT1], roll: .26, pitch: .06, yaw: 0, sink: .35, floor: -3.05 },
  mid: { cut: [CUT1, CUT2], roll: .12, pitch: 0, yaw: 0, sink: .45, floor: -3.05, burn: .45, burnHoles: true },
  tail: { cut: [CUT2], roll: -.2, pitch: -.03, yaw: 0, sink: .3, floor: -2.6, burn: .12 },
  wingL: { cut: [ROOT_L], roll: .04, pitch: 0, yaw: 0, sink: .25, wing: 1 },
  wingR: { cut: [ROOT_R, TIP_R], roll: -.07, pitch: .03, yaw: 0, sink: .2, wing: -1, burn: .25 },
  tipR: { cut: [TIP_R], roll: .35, pitch: -.08, yaw: 0, sink: .15, wing: -1, burn: .1 },
  gearD: { cut: [], roll: 1.45, pitch: .2, yaw: 0, sink: .1, wing: 1, burn: .3 },   // the bogie on its side
  gearA: { cut: [], roll: -1.3, pitch: 0, yaw: 0, sink: .08, wing: 1, burn: .2 },
  doors: { cut: [], roll: .12, pitch: .06, yaw: 0, sink: .05, wing: 1, burn: .2 },
};
const io = new NodeIO();
const finUV = {};
for (const [name, cfg] of Object.entries(PIECES)) {
  seed = name.length * 977;
  const tris = P[name];
  // belly crushed flat onto the ground (the gear folded): the lowest 0.45 m of the fuselage squashed to 0.1 m
  let yb = 1e9; for (const { t, o } of tris) if (o === 'fuselage' || o === 'bosses') for (const v of t) yb = Math.min(yb, v.p[1]);
  const seen = new Map();   // positions are shared between the triangles of an object: change each once
  for (const { t, o } of tris) for (const v of t) {
    if (seen.has(v.p)) { v.dCut = seen.get(v.p); continue; }
    let d = 1e9; for (const f of cfg.cut) d = Math.min(d, Math.abs(f(v.p)));
    seen.set(v.p, d); v.dCut = d;
    if (!cfg.wing && v.p[1] < yb + .45) v.p[1] = yb + .1 + (v.p[1] - yb) * .2;
    // crumpled near the tears: displaced inward/outward by noise, more the closer to the cut
    if (d < 1.6) { const k = (1 - d / 1.6) ** 2 * .22, n = vnoise(v.p[0] * 1.7, v.p[1] * 1.7, v.p[2] * 1.7) - .5; v.p[1] += n * k * 1.2; v.p[2] += (vnoise(v.p[2] * 1.9, v.p[0] * 1.9, 3.3) - .5) * k; }
  }
  // burnt through over the hold: skin panels gone where the fire was hottest (top half of the mid fuselage)
  let list = tris;
  if (cfg.burnHoles) list = tris.filter(({ t, o }) => { if (o !== 'fuselage') return true; const c = [0, 1, 2].map(i => (t[0].p[i] + t[1].p[i] + t[2].p[i]) / 3); return !(c[1] > YC + .3 && fbm(c[0] * .35, c[1] * .35, c[2] * .35) > .62); });
  // broken windows: about half the panes gone, the rest dark
  list = list.filter(({ o }) => !/^vitre/.test(o) || rnd() > .5);
  // geometry arrays
  const pos = [], nrm = [], uv = [], col = [];
  const face = t => { const a = t[0].p, b = t[1].p, c = t[2].p, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; return n.map(x => x / l); };
  // smooth normals per object within 35 degrees (welded by position)
  const key = p => p.map(x => Math.round(x * 500)).join(','), acc = new Map();
  const fn = list.map(({ t }) => face(t));
  list.forEach(({ t, o }, i) => { for (const v of t) { const k = o + key(v.p); (acc.get(k) || acc.set(k, []).get(k)).push(fn[i]); } });
  const soot = (v, o) => {
    const p = v.p; let s = (1.3 - (v.dCut ?? 9) / 3.5); s = Math.max(0, Math.min(1, s)) * .9;   // scorched round the tears
    s += Math.max(0, fbm(p[0] * .22, p[1] * .22, p[2] * .22) - .36) * 1.9;   // smoke and fire patches
    if (cfg.burn) s += cfg.burn * (.6 + .4 * vnoise(p[0] * .6, p[1] * .6, p[2] * .6));
    if (/^(moteurs|echappes|bol)/.test(o)) s += .35;   // engine fires
    if (/^helice/.test(o)) s += .2;
    s = Math.min(.93, s);
    const g = 1 - s, warm = s > .55 ? 1 : 1 + (s - .2) * .12;   // light scorch is brown, heavy soot is black
    return [g * warm, g, g * (2 - warm)];
  };
  list.forEach(({ t, o }, i) => {
    const glass = /^vitre/.test(o);
    for (const v of t) {
      pos.push(...v.p);
      const ns = acc.get(o + key(v.p)), f0 = fn[i]; let n = [0, 0, 0];
      for (const q of ns) if (q[0] * f0[0] + q[1] * f0[1] + q[2] * f0[2] > .82) { n[0] += q[0]; n[1] += q[1]; n[2] += q[2]; }
      const l = Math.hypot(...n) || 1; nrm.push(n[0] / l, n[1] / l, n[2] / l);
      uv.push(...(glass ? UV_DARK : v.uv)); col.push(...(glass ? [.35, .37, .38] : soot(v, o)));
    }
  });
  // inner skin: the fuselage again, 5 cm in, facing in, primer green, sooted
  if (!cfg.wing) list.forEach(({ t, o }, i) => {
    if (o !== 'fuselage') return;
    const f0 = fn[i];
    for (const v of [t[0], t[2], t[1]]) {
      const ns = acc.get(o + key(v.p)); let n = [0, 0, 0]; for (const q of ns) if (q[0] * f0[0] + q[1] * f0[1] + q[2] * f0[2] > .82) { n[0] += q[0]; n[1] += q[1]; n[2] += q[2]; }
      const l = Math.hypot(...n) || 1; n = n.map(x => x / l);
      pos.push(v.p[0] - n[0] * .05, v.p[1] - n[1] * .05, v.p[2] - n[2] * .05); nrm.push(-n[0], -n[1], -n[2]);
      uv.push(UV_METAL[0] + (v.p[0] * .013) % .04, UV_METAL[1] + (v.p[1] * .013) % .03);
      const s = soot(v, o); col.push(PRIMER[0] * s[0], PRIMER[1] * s[1], PRIMER[2] * s[2]);
    }
  });
  // cargo / cockpit floor: a flat deck across the hold at floor height, inside the inner skin
  if (cfg.floor !== undefined) {
    let x0 = 1e9, x1 = -1e9; for (const { t, o } of list) if (o === 'fuselage') for (const v of t) { x0 = Math.min(x0, v.p[0]); x1 = Math.max(x1, v.p[0]); }
    const step = .5;
    for (let x = x0 + .3; x < x1 - .3; x += step) {
      // half width of the hull at floor height here
      let hw = 0; for (const { t, o } of list) if (o === 'fuselage') for (const v of t) if (Math.abs(v.p[0] - x) < .9 && Math.abs(v.p[1] - cfg.floor) < .4) hw = Math.max(hw, Math.abs(v.p[2]));
      if (hw < .5) continue;
      hw -= .12;
      let inside = true; for (const f of cfg.cut) if (f([x + step / 2, cfg.floor, 0]) > -.4 && f([x + step / 2, cfg.floor, 0]) < .4) inside = false;
      const xa = x, xb = Math.min(x + step, x1 - .3), y = cfg.floor + (rnd() - .5) * .04;
      const q = [[xa, y, -hw], [xb, y, -hw], [xb, y, hw], [xa, y, hw]];
      for (const i of [0, 2, 1, 0, 3, 2]) { pos.push(...q[i]); nrm.push(0, 1, 0); uv.push(UV_METAL[0] + q[i][0] * .004 % .03, UV_METAL[1] + q[i][2] * .006); const s = soot({ p: q[i], dCut: inside ? 9 : .5 }, 'floor'); col.push(s[0] * .8, s[1] * .8, s[2] * .8); }
    }
  }
  // fin roundel position for the texture pass (left and right side of the fin, on the tail piece)
  if (name === 'tail') for (const side of [1, -1]) {
    const tx = 13.35, ty = 2.55;
    for (let i = 0; i < list.length; i++) {
      const { t, o } = list[i]; if (o !== 'fuselage' || fn[i][2] * side < .8) continue;
      const a = t[0].p, b = t[1].p, c = t[2].p, det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (!det) continue;
      const l1 = ((tx - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (ty - a[1])) / det, l2 = ((b[0] - a[0]) * (ty - a[1]) - (tx - a[0]) * (b[1] - a[1])) / det;
      if (l1 < 0 || l2 < 0 || l1 + l2 > 1) continue;
      const u = t[0].uv[0] + l1 * (t[1].uv[0] - t[0].uv[0]) + l2 * (t[2].uv[0] - t[0].uv[0]), w = t[0].uv[1] + l1 * (t[1].uv[1] - t[0].uv[1]) + l2 * (t[2].uv[1] - t[0].uv[1]);
      const dudx = ((t[1].uv[0] - t[0].uv[0]) * (c[1] - a[1]) - (t[2].uv[0] - t[0].uv[0]) * (b[1] - a[1])) / det;
      finUV[side] = { u, v: w, perM: Math.abs(dudx) }; break;
    }
  }
  // pose: lying where it came to rest (roll about x, pitch about z), lowest point at -sink, centred on x/z
  const cr = Math.cos(cfg.roll), sr = Math.sin(cfg.roll), cp = Math.cos(cfg.pitch), sp = Math.sin(cfg.pitch);
  const rot = (a, i) => { let x = a[i], y = a[i + 1] - YC, z = a[i + 2]; [y, z] = [y * cr - z * sr, y * sr + z * cr]; [x, y] = [x * cp - y * sp, x * sp + y * cp]; a[i] = x; a[i + 1] = y + YC; a[i + 2] = z; };
  for (let i = 0; i < pos.length; i += 3) { rot(pos, i); rot(nrm, i); }
  const B = [[1e9, -1e9], [1e9, -1e9], [1e9, -1e9]]; for (let i = 0; i < pos.length; i += 3) for (let q = 0; q < 3; q++) { B[q][0] = Math.min(B[q][0], pos[i + q]); B[q][1] = Math.max(B[q][1], pos[i + q]); }
  const ox = (B[0][0] + B[0][1]) / 2, oz = (B[2][0] + B[2][1]) / 2, oy = B[1][0] + cfg.sink;
  for (let i = 0; i < pos.length; i += 3) { pos[i] -= ox; pos[i + 1] -= oy; pos[i + 2] -= oz; }
  console.log(name, 'tris', pos.length / 9, 'size', B.map(b => (b[1] - b[0]).toFixed(2)).join(' x '));
  // write
  const doc = new Document(), buf = doc.createBuffer();
  const tex = doc.createTexture('atlas').setImage(fs.readFileSync(atlas)).setMimeType('image/jpeg');
  const mat = doc.createMaterial('an12').setBaseColorTexture(tex).setRoughnessFactor(.72).setMetallicFactor(0).setDoubleSided(true);
  const acc3 = (a, type) => doc.createAccessor().setType(type).setArray(new Float32Array(a)).setBuffer(buf);
  const prim = doc.createPrimitive().setAttribute('POSITION', acc3(pos, 'VEC3')).setAttribute('NORMAL', acc3(nrm, 'VEC3')).setAttribute('TEXCOORD_0', acc3(uv, 'VEC2')).setAttribute('COLOR_0', acc3(col, 'VEC3')).setMaterial(mat);
  const mesh = doc.createMesh('an12_' + name).addPrimitive(prim);
  doc.createScene().addChild(doc.createNode('an12_' + name).setMesh(mesh));
  await io.write(`${outDir}/an12_${name}.glb`, doc);
}
if (uvOut) fs.writeFileSync(uvOut, JSON.stringify(finUV));
console.log('fin', JSON.stringify(finUV));
