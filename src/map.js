// The paper map item: a printed topographic sheet of Blackpine (BRIEF 5b) with pencil and red-marker
// notes, drawn once from mapdata.js onto a canvas. PC: M opens it full screen (dim unless the
// flashlight is on). VR: X on the left controller holds it in the left hand, lit by the real lights.
// Your position is marked (user) the way a walker knows it: read off a landmark when you stand by one, else carried on
// by compass and pace count (NAV), drifting with distance walked, drawn as a pencil circle that grows until the next landmark.
import { MAP, mapHeight, smoothPath } from './mapdata.js';
import { SITES, LANDMARKS } from './sites.js';

const W = 2400, H = 1600, M0 = 50, S = 1.5, SZ = 1000 * S;   // map square 1500 px = 1000 m
const X = x => M0 + (x + 500) * S, Y = z => M0 + (z + 500) * S;
export const INK = '#2a241c', BROWN = 'rgba(128,78,38,', BLUE = '#3f6a86', RED = '#a3271d';
export const HAND = "'Segoe Print','Bradley Hand','Comic Sans MS',cursive", PRINT = "Georgia,'Times New Roman',serif";

export function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function paper(g, r) {   // aged sheet: fibre noise and stains
  g.fillStyle = '#d6ccb0'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < .5 ? '90,70,40' : '255,250,235'},${r() * .06})`; g.fillRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 3); }
  for (let i = 0; i < 14; i++) { const x = r() * W, y = r() * H, rr = 40 + r() * 160, gr = g.createRadialGradient(x, y, rr * .2, x, y, rr); gr.addColorStop(0, 'rgba(120,90,40,0)'); gr.addColorStop(.85, `rgba(120,90,40,${.05 + r() * .07})`); gr.addColorStop(1, 'rgba(120,90,40,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
}
export function wear(g) {   // fold creases and darkened edges
  g.strokeStyle = 'rgba(80,60,30,.25)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
  const eg = g.createRadialGradient(W / 2, H / 2, H * .55, W / 2, H / 2, W * .62); eg.addColorStop(0, 'rgba(60,40,15,0)'); eg.addColorStop(1, 'rgba(60,40,15,.45)'); g.fillStyle = eg; g.fillRect(0, 0, W, H);
}
// the base sheet plus a "you are here" arrow (x, z in metres, yaw: 0 = facing north / -z), drawn into out
export function drawYou(out, base, x, z, yaw, rad = 0) {
  const g = out.getContext('2d'); g.drawImage(base, 0, 0);
  const px = X(x), py = Y(z), a = Math.atan2(-Math.cos(yaw), -Math.sin(yaw));
  if (rad > 8) { g.strokeStyle = 'rgba(60,55,50,.55)'; g.lineWidth = 2; g.setLineDash([9, 7]); g.beginPath(); g.arc(px, py, rad * S, 0, 7); g.stroke(); g.setLineDash([]); }   // pencilled: somewhere in here
  g.save(); g.translate(px, py); g.rotate(a);
  g.fillStyle = 'rgba(163,39,29,.25)'; g.beginPath(); g.arc(0, 0, 26, 0, 7); g.fill();
  g.fillStyle = RED; g.strokeStyle = '#f4ead8'; g.lineWidth = 3; g.beginPath(); g.moveTo(22, 0); g.lineTo(-12, 12); g.lineTo(-5, 0); g.lineTo(-12, -12); g.closePath(); g.stroke(); g.fill();
  g.restore();
  g.font = `bold 26px ${HAND}`; g.fillStyle = RED; g.fillText(rad > 8 ? 'you?' : 'you', px + 22, py - 18);
}
// where you think you are: a fix by any building or site on the sheet (within 30 m), then dead reckoning. Each leg has its own
// compass error (up to 4 deg) and pace-count error (up to 5 %), so the estimate drifts a few metres per hundred walked
const MARKS = [...MAP.areas.flatMap(A => (SITES[A.id]?.items || []).filter(it => it.t === 'b').map(it => [A.x + it.x, A.z + it.z])), ...LANDMARKS.map(L => [L.x, L.z])];
export const NAV = { x: 0, z: 0, px: 0, pz: 0, d: 0, th: 0, k: 1, set: false,
  tick(x, z) {
    if (!this.set || MARKS.some(([mx, mz]) => (mx - x) ** 2 + (mz - z) ** 2 < 900)) {   // a landmark: you know where you are
      Object.assign(this, { x, z, px: x, pz: z, d: 0, set: true, th: (Math.random() - .5) * .14, k: 1 + (Math.random() - .5) * .1 }); return;
    }
    const dx = x - this.px, dz = z - this.pz, L = Math.hypot(dx, dz); this.px = x; this.pz = z; if (L > 20) { this.set = false; return; }   // carried or put somewhere: lost
    const c = Math.cos(this.th), s = Math.sin(this.th); this.x += (dx * c - dz * s) * this.k; this.z += (dx * s + dz * c) * this.k; this.d += L;
  },
  get rad() { return 5 + .07 * this.d; },
};

export function drawMap() {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), r = rng(77);
  const path = (pts, close, jit = 1.2) => {
    g.beginPath(); pts.forEach(([x, z], i) => { const px = X(x) + (r() - .5) * jit, py = Y(z) + (r() - .5) * jit; i ? g.lineTo(px, py) : g.moveTo(px, py); }); if (close) g.closePath();
  };
  const smooth = smoothPath;

  paper(g, r);

  // ---- forest: tinted layer with tree stipple, cut open where the ground is clear
  const f = document.createElement('canvas'); f.width = W; f.height = H; const fg = f.getContext('2d');
  fg.fillStyle = 'rgba(96,118,82,.34)'; fg.fillRect(M0, M0, SZ, SZ);
  for (let i = 0; i < 26000; i++) { const x = M0 + r() * SZ, y = M0 + r() * SZ; fg.fillStyle = `rgba(52,70,44,${.25 + r() * .3})`; fg.beginPath(); fg.arc(x, y, .9 + r() * 1.6, 0, 7); fg.fill(); }
  fg.globalCompositeOperation = 'destination-out'; fg.fillStyle = '#000'; fg.strokeStyle = '#000'; fg.lineCap = 'round'; fg.lineJoin = 'round';
  for (const a of MAP.areas) if (a.clear) { fg.beginPath(); if (a.w) fg.rect(X(a.x - a.w / 2) - 10, Y(a.z - a.h / 2) - 10, a.w * S + 20, a.h * S + 20); else fg.arc(X(a.x), Y(a.z), a.r * S, 0, 7); fg.fill(); }
  const lakeS = smooth([...MAP.lake, MAP.lake[0]]);
  fg.beginPath(); lakeS.forEach(([x, z], i) => i ? fg.lineTo(X(x), Y(z)) : fg.moveTo(X(x), Y(z))); fg.lineWidth = 55; fg.stroke(); fg.fill();
  fg.lineWidth = 30 * S; fg.beginPath(); MAP.power.forEach(([x, z], i) => i ? fg.lineTo(X(x), Y(z)) : fg.moveTo(X(x), Y(z))); fg.stroke();
  fg.lineWidth = 12 * S; for (const rd of MAP.roads) { fg.beginPath(); rd.forEach(([x, z], i) => i ? fg.lineTo(X(x), Y(z)) : fg.moveTo(X(x), Y(z))); fg.stroke(); }
  g.drawImage(f, 0, 0);

  // ---- contours every 4 m (index every 20 m), marching squares on a 6 m grid
  const step = 6, n = Math.round(1000 / step), hs = new Float32Array((n + 1) * (n + 1));
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) hs[j * (n + 1) + i] = mapHeight(-500 + i * step, -500 + j * step);
  for (let lv = -12; lv <= 80; lv += 4) {
    const idx = lv % 20 === 0; g.strokeStyle = BROWN + (idx ? '.75)' : '.4)'); g.lineWidth = idx ? 2.2 : 1.1; g.beginPath();
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = hs[j * (n + 1) + i], b = hs[j * (n + 1) + i + 1], cc = hs[(j + 1) * (n + 1) + i + 1], d = hs[(j + 1) * (n + 1) + i];
      const pts = [];
      const e = (h0, h1, x0, z0, x1, z1) => { if ((h0 < lv) !== (h1 < lv)) { const t = (lv - h0) / (h1 - h0); pts.push([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]); } };
      const x0 = -500 + i * step, z0 = -500 + j * step, x1 = x0 + step, z1 = z0 + step;
      e(a, b, x0, z0, x1, z0); e(b, cc, x1, z0, x1, z1); e(cc, d, x1, z1, x0, z1); e(d, a, x0, z1, x0, z0);
      for (let k = 0; k + 1 < pts.length; k += 2) { g.moveTo(X(pts[k][0]), Y(pts[k][1])); g.lineTo(X(pts[k + 1][0]), Y(pts[k + 1][1])); }
    }
    g.stroke();
  }
  // height spot of the mast hill
  g.fillStyle = INK; g.font = `italic 22px ${PRINT}`; g.fillText(`▲ ${mapHeight(-330, -330) | 0}`, X(-322), Y(-338));

  // ---- water
  g.beginPath(); lakeS.forEach(([x, z], i) => i ? g.lineTo(X(x), Y(z)) : g.moveTo(X(x), Y(z)));
  g.fillStyle = 'rgba(120,160,178,.75)'; g.fill(); g.strokeStyle = BLUE; g.lineWidth = 2.5; g.stroke();
  g.save(); g.clip(); g.strokeStyle = 'rgba(50,90,115,.35)'; g.lineWidth = 1.2;
  for (let y = Y(170); y < Y(340); y += 9) { g.beginPath(); for (let x = X(-320); x < X(220); x += 6) g.lineTo(x, y + Math.sin(x * .05 + y) * 1.5); g.stroke(); }
  g.restore();
  g.strokeStyle = BLUE; g.lineCap = 'round'; g.lineJoin = 'round';
  g.lineWidth = 3; path(smooth(MAP.creek), false, 0); g.stroke();
  g.lineWidth = 10; path(smooth(MAP.river), false, 0); g.stroke(); g.strokeStyle = 'rgba(120,160,178,.9)'; g.lineWidth = 6; path(smooth(MAP.river), false, 0); g.stroke();

  // ---- roads (cased), logging tracks (dashed), railway with ties, power line with pylons
  for (const rd of MAP.roads) { g.strokeStyle = INK; g.lineWidth = 7; path(rd); g.stroke(); g.strokeStyle = '#e6dcc0'; g.lineWidth = 3.5; path(rd); g.stroke(); }
  g.setLineDash([12, 8]); g.strokeStyle = INK; g.lineWidth = 2; for (const t of MAP.tracks) { path(t); g.stroke(); } g.setLineDash([]);
  const [ra, rb] = MAP.rail; g.strokeStyle = INK; g.lineWidth = 3; path(MAP.rail); g.stroke();
  for (let x = ra[0]; x <= rb[0]; x += 14) { g.beginPath(); g.moveTo(X(x), Y(ra[1]) - 6); g.lineTo(X(x), Y(ra[1]) + 6); g.lineWidth = 1.5; g.stroke(); }
  g.strokeStyle = 'rgba(42,36,28,.8)'; g.lineWidth = 1.5; path(MAP.power, false, 0); g.stroke();
  for (let i = 0; i < MAP.power.length - 1; i++) {
    const [x0, z0] = MAP.power[i], [x1, z1] = MAP.power[i + 1], L = Math.hypot(x1 - x0, z1 - z0);
    for (let d = 0; d < L; d += 70) { const x = X(x0 + (x1 - x0) * d / L), y = Y(z0 + (z1 - z0) * d / L); g.strokeRect(x - 5, y - 5, 10, 10); g.beginPath(); g.moveTo(x - 5, y - 5); g.lineTo(x + 5, y + 5); g.moveTo(x + 5, y - 5); g.lineTo(x - 5, y + 5); g.stroke(); }
  }
  // rail bridge over the river
  g.lineWidth = 3; for (const bx of [-201, -96]) { g.beginPath(); g.moveTo(X(bx), Y(478) - 9); g.lineTo(X(bx + 18), Y(478) - 9); g.moveTo(X(bx), Y(478) + 9); g.lineTo(X(bx + 18), Y(478) + 9); g.stroke(); }

  // ---- buildings and structures: drawn from the site plans, so the sheet and the plans always agree
  for (const A of MAP.areas) for (const it of SITES[A.id]?.items || []) {
    if (it.t === 'b' && it.k !== 'under') {
      g.save(); g.translate(X(A.x + it.x), Y(A.z + it.z)); g.rotate(it.r || 0);
      g.fillStyle = it.k === 'logs' ? 'rgba(120,80,45,.85)' : it.k === 'cloth' ? 'rgba(90,84,66,.8)' : INK;
      g.fillRect(-it.w * S / 2, -it.d * S / 2, it.w * S, it.d * S); g.restore();
    } else if (it.t === 'p' && (it.k === 'pier' || it.k === 'conveyor')) {
      g.strokeStyle = INK; g.lineWidth = it.k === 'pier' ? 4 : 2; g.beginPath();
      it.pts.forEach(([x, z], i) => i ? g.lineTo(X(A.x + x), Y(A.z + z)) : g.moveTo(X(A.x + x), Y(A.z + z))); g.stroke();
    } else if (it.t === 'o' && it.k === 'mast') { g.fillStyle = INK; g.beginPath(); g.arc(X(A.x + it.x), Y(A.z + it.z), 5, 0, 7); g.fill(); }
  }
  // forest landmarks (sites.js LANDMARKS): boulder, fire ring, dump; small print names
  g.font = `italic 13px ${PRINT}`;
  for (const L of LANDMARKS) {
    const x = X(L.x), y = Y(L.z); g.fillStyle = INK; g.strokeStyle = INK; g.lineWidth = 1.5;
    if (L.k === 'boulder') { g.beginPath(); for (let a = 0; a < 6.3; a += .9) g.lineTo(x + Math.cos(a) * (5 + 2 * Math.sin(a * 3)), y + Math.sin(a) * (4 + Math.cos(a * 2))); g.closePath(); g.fill(); }
    else if (L.k === 'fire') { g.beginPath(); g.moveTo(x - 6, y + 4); g.lineTo(x, y - 7); g.lineTo(x + 6, y + 4); g.closePath(); g.stroke(); }
    else for (const [u, v] of [[-4, -2], [3, -3], [0, 3]]) { g.beginPath(); g.arc(x + u, y + v, 2.4, 0, 7); g.stroke(); }
    g.fillText(L.n, x + 9, y + 4);
  }
  // narrow-gauge logging line (thin rail)
  g.strokeStyle = INK; g.lineWidth = 2; path(MAP.narrow, false, 0); g.stroke();
  for (let i = 0; i < MAP.narrow.length - 1; i++) {
    const [x0, z0] = MAP.narrow[i], [x1, z1] = MAP.narrow[i + 1], L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L, nz = (x1 - x0) / L;
    for (let d = 0; d < L; d += 8) { const x = X(x0 + (x1 - x0) * d / L), y = Y(z0 + (z1 - z0) * d / L); g.beginPath(); g.moveTo(x - nx * 4, y - nz * 4); g.lineTo(x + nx * 4, y + nz * 4); g.stroke(); }
  }
  // quarry cliffs: hachures inward round the bowl
  g.strokeStyle = INK; g.lineWidth = 1.5; for (let a = 0; a < 6.28; a += .09) { const R = 92 * S; g.beginPath(); g.moveTo(X(-200) + Math.cos(a) * R, Y(40) + Math.sin(a) * R); g.lineTo(X(-200) + Math.cos(a) * (R - 12), Y(40) + Math.sin(a) * (R - 12)); g.stroke(); }
  // northern cliffs and minefield strip
  for (let x = -500; x < 500; x += 9) { g.beginPath(); g.moveTo(X(x), Y(-440)); g.lineTo(X(x + 3), Y(-428)); g.stroke(); }
  g.fillStyle = RED; g.font = `bold 20px ${PRINT}`; for (const x of [-480, -200, 150, 300]) g.fillText('✕ MINES ✕', X(x), Y(-468));

  // ---- grid every 100 m, letters across, numbers down
  g.strokeStyle = 'rgba(42,36,28,.35)'; g.lineWidth = 1; g.font = `bold 22px ${PRINT}`; g.fillStyle = INK;
  for (let i = 0; i <= 10; i++) {
    const p = M0 + i * 100 * S; g.beginPath(); g.moveTo(p, M0); g.lineTo(p, M0 + SZ); g.moveTo(M0, p); g.lineTo(M0 + SZ, p); g.stroke();
    if (i < 10) { g.fillText('ABCDEFGHIJ'[i], p + 66, M0 - 12); g.fillText(String(i + 1), M0 - 34, p + 82); }
  }
  g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(M0, M0, SZ, SZ);

  // ---- area numbers and names
  for (const a of MAP.areas) {
    const x = X(a.x), y = Y(a.z), ly = a.lz ? y + a.lz * S : a.r ? y + a.r * S * .55 : y + (a.h || 0) * S * .62;   // lz: label offset where the default would sit on buildings
    g.fillStyle = RED; g.beginPath(); g.arc(x - 6, ly - 8, 17, 0, 7); g.fill();
    g.fillStyle = '#efe6cc'; g.font = `bold 20px ${PRINT}`; g.textAlign = 'center'; g.fillText(a.id, x - 6, ly - 1);
    g.fillStyle = INK; g.font = `bold italic 26px ${PRINT}`; g.fillText(a.name.toUpperCase(), x, ly + 34); g.textAlign = 'left';
  }
  // ---- spawn arrows (where people come into the district)
  for (const s of MAP.spawns) {
    const x = X(s.x), y = Y(s.z), d = s.side === 'W' ? 1 : -1; g.fillStyle = RED;
    g.beginPath(); g.moveTo(x - d * 14, y - 18); g.lineTo(x + d * 22, y); g.lineTo(x - d * 14, y + 18); g.closePath(); g.fill();
    g.font = `bold 22px ${PRINT}`; g.textAlign = 'center'; g.fillText(`SPAWN ${s.side}`, x + d * 24, y + 44); g.textAlign = 'left';
  }
  // ---- pencil and marker notes left by someone before you
  const note = (t, x, z, rot, col = 'rgba(40,36,30,.85)', size = 24) => { g.save(); g.translate(X(x), Y(z)); g.rotate(rot); g.fillStyle = col; g.font = `${size}px ${HAND}`; g.fillText(t, 0, 0); g.restore(); };
  note('IT SLEEPS HERE?', -270, -30, -.12, RED, 28);
  g.strokeStyle = RED; g.lineWidth = 3; g.beginPath(); g.ellipse(X(-200), Y(40), 112 * S, 104 * S, .2, 0, 7); g.stroke();
  note("don't walk the shore at night", -290, 360, .04);
  note('loud floors — it comes', 140, -40, -.05, RED);
  note('gen. key in office?', 200, 120, .06);
  note('heard it at 2am', 120, -400, -.08);

  // ---- legend: title block, areas, symbols
  const lx = M0 + SZ + 60; let ly = M0 + 20;
  g.fillStyle = INK; g.font = `bold 58px ${PRINT}`; g.fillText(MAP.name, lx, ly + 40);
  g.font = `italic 22px ${PRINT}`; g.fillText('Logging district · sheet 1 · 1 : 5 000 · contours 4 m', lx, ly + 76);
  // north arrow and scale bar
  const nx = W - 110, ny = ly + 40; g.beginPath(); g.moveTo(nx, ny - 40); g.lineTo(nx + 13, ny + 8); g.lineTo(nx, ny); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(nx, ny - 40); g.lineTo(nx - 13, ny + 8); g.lineTo(nx, ny); g.closePath(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
  g.font = `bold 26px ${PRINT}`; g.textAlign = 'center'; g.fillText('N', nx, ny + 36); g.textAlign = 'left';
  const sx = lx, sy = ly + 112; for (let i = 0; i < 4; i++) g[i % 2 ? 'strokeRect' : 'fillRect'](sx + i * 50 * S, sy, 50 * S, 9); g.strokeRect(sx, sy, 200 * S, 9);
  g.font = `18px ${PRINT}`; for (const m of [0, 100, 200]) g.fillText(m === 200 ? '200 m' : String(m), sx + m * S - 4, sy - 8);
  ly += 150;
  g.lineWidth = 2; g.beginPath(); g.moveTo(lx, ly); g.lineTo(W - 50, ly); g.stroke(); ly += 40;
  g.font = `bold 26px ${PRINT}`; g.fillText('AREAS', lx, ly); ly += 14;
  for (const a of MAP.areas) {
    ly += 44; g.fillStyle = RED; g.beginPath(); g.arc(lx + 16, ly - 8, 15, 0, 7); g.fill();
    g.fillStyle = '#efe6cc'; g.font = `bold 17px ${PRINT}`; g.textAlign = 'center'; g.fillText(a.id, lx + 16, ly - 2); g.textAlign = 'left';
    g.fillStyle = INK; g.font = `bold 23px ${PRINT}`; g.fillText(a.name, lx + 44, ly - 1);
    g.font = `italic 18px ${PRINT}`; g.fillStyle = 'rgba(42,36,28,.85)'; g.fillText(a.note, lx + 44, ly + 20); ly += 14;
  }
  ly += 56; g.font = `bold 26px ${PRINT}`; g.fillText('KEY', lx, ly); ly += 36;
  const key = (draw, t) => { draw(lx, ly - 8); g.fillStyle = INK; g.font = `19px ${PRINT}`; g.fillText(t, lx + 70, ly); ly += 32; };
  key((x, y) => { g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 50, y); g.stroke(); g.strokeStyle = '#e6dcc0'; g.lineWidth = 3.5; g.stroke(); }, 'gravel road');
  key((x, y) => { g.setLineDash([12, 8]); g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 50, y); g.stroke(); g.setLineDash([]); }, 'logging track');
  key((x, y) => { g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 50, y); g.stroke(); g.strokeRect(x + 20, y - 5, 10, 10); }, 'power line and pylons');
  key((x, y) => { g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 50, y); for (let k = 0; k <= 50; k += 8) { g.moveTo(x + k, y - 4); g.lineTo(x + k, y + 4); } g.stroke(); }, 'narrow-gauge logging line');
  key((x, y) => { g.fillStyle = 'rgba(96,118,82,.6)'; g.fillRect(x, y - 10, 50, 20); }, 'forest · open ground left white');
  key((x, y) => { g.strokeStyle = BROWN + '.75)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 25, y - 12, x + 50, y); g.stroke(); }, 'contour (index every 20 m)');

  wear(g);
  return c;
}

export function bearing(yaw) {   // compass heading of the view (0 = north, 90 = east)
  const d = ((-yaw * 180 / Math.PI) % 360 + 360) % 360;
  return `${Math.round(d).toString().padStart(3, '0')}° ${['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(d / 45) % 8]}`;
}
