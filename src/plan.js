// Site plan sheets: one per area, drawn from sites.js on the same paper as the world map. They are
// the build instructions: every footprint at real size, doors, floors, heights, loot and extracts,
// with the surrounding roads and water from mapdata.js so each site meets the world map exactly.
import { MAP, smoothPath } from './mapdata.js';
import { SITES } from './sites.js';
import { rng, paper, wear, INK, BROWN, BLUE, RED, HAND, PRINT } from './map.js';

const W = 2400, H = 1600, M0 = 50, SZ = 1500;
const DIR = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };

export function drawPlan(id) {
  const A = MAP.areas.find(a => a.id === id), site = SITES[id], ext = site.ext, s = SZ / ext;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), r = rng(id * 101);
  const PX = x => M0 + SZ / 2 + x * s, PY = z => M0 + SZ / 2 + z * s;
  const wx = x => x - A.x, wz = z => z - A.z;   // world -> local
  paper(g, r);
  g.save(); g.beginPath(); g.rect(M0, M0, SZ, SZ); g.clip();

  // context: forest round the cleared ground, then the world features passing through
  g.fillStyle = 'rgba(96,118,82,.28)'; g.fillRect(M0, M0, SZ, SZ);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(52,70,44,${.2 + r() * .25})`; g.fillRect(M0 + r() * SZ, M0 + r() * SZ, 2, 2); }
  g.fillStyle = '#d6ccb0'; g.beginPath();
  if (A.w) g.rect(PX(-A.w / 2), PY(-A.h / 2), A.w * s, A.h * s); else if (A.r) g.arc(PX(0), PY(0), A.r * s, 0, 7);
  g.fill();
  if (A.r || A.w) { g.setLineDash([14, 10]); g.strokeStyle = 'rgba(52,70,44,.8)'; g.lineWidth = 2; g.stroke(); g.setLineDash([]); }
  const line = (pts, local) => { g.beginPath(); pts.forEach(([x, z], i) => { const X = PX(local ? x : wx(x)), Y = PY(local ? z : wz(z)); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); };
  line(smoothPath([...MAP.lake, MAP.lake[0]])); g.fillStyle = 'rgba(120,160,178,.7)'; g.fill(); g.strokeStyle = BLUE; g.lineWidth = 3; g.stroke();
  g.lineWidth = 3; line(smoothPath(MAP.creek)); g.stroke(); g.lineWidth = 12; line(smoothPath(MAP.river)); g.stroke();
  for (const rd of MAP.roads) { g.strokeStyle = 'rgba(42,36,28,.45)'; g.lineWidth = Math.max(4, 6 * s); line(rd); g.stroke(); }
  g.strokeStyle = 'rgba(42,36,28,.4)'; g.lineWidth = 1.5; g.setLineDash([10, 8]); line(MAP.power); g.stroke(); g.setLineDash([]);

  // grid
  const step = ext <= 100 ? 5 : ext <= 260 ? 10 : 25, major = step * (ext <= 260 ? 5 : 4);
  for (let v = -Math.floor(ext / 2 / step) * step; v <= ext / 2; v += step) {
    g.strokeStyle = v % major === 0 ? 'rgba(42,36,28,.32)' : 'rgba(42,36,28,.12)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(PX(v), M0); g.lineTo(PX(v), M0 + SZ); g.moveTo(M0, PY(v)); g.lineTo(M0 + SZ, PY(v)); g.stroke();
  }

  // round features
  for (const it of site.items) if (it.t === 'c') {
    const x = PX(it.x), y = PY(it.z), R = it.r * s; g.beginPath(); g.arc(x, y, R, 0, 7);
    if (it.k === 'pit') { g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke(); for (let a = 0; a < 6.28; a += .06) { g.beginPath(); g.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R); g.lineTo(x + Math.cos(a) * (R - 14), y + Math.sin(a) * (R - 14)); g.lineWidth = 1.3; g.stroke(); } }
    else if (it.k === 'scar') { const gr = g.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, 'rgba(30,24,18,.55)'); gr.addColorStop(1, 'rgba(30,24,18,0)'); g.fillStyle = gr; g.fill(); }
    else if (it.k === 'pool') { g.fillStyle = 'rgba(120,160,178,.8)'; g.fill(); g.strokeStyle = BLUE; g.lineWidth = 2; g.stroke(); }
    else if (it.k === 'reeds') { g.strokeStyle = 'rgba(52,70,44,.8)'; g.lineWidth = 1.5; for (let i = 0; i < 40; i++) { const a = r() * 6.28, d = R * Math.sqrt(r()), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; g.beginPath(); g.moveTo(px, py); g.lineTo(px + (r() - .5) * 6, py - 10); g.stroke(); } }
    else if (it.k === 'graves') { g.strokeStyle = INK; g.lineWidth = 1.5; g.setLineDash([6, 5]); g.stroke(); g.setLineDash([]); for (let i = 0; i < 18; i++) { const px = x + (r() - .5) * R * 1.3, py = y + (r() - .5) * R * 1.3; g.beginPath(); g.moveTo(px, py - 6); g.lineTo(px, py + 6); g.moveTo(px - 4, py - 2); g.lineTo(px + 4, py - 2); g.stroke(); } }
    else { g.fillStyle = it.k === 'tank' ? 'rgba(42,36,28,.85)' : 'rgba(120,90,50,.45)'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); }
  }
  // lines
  for (const it of site.items) if (it.t === 'p') {
    g.lineCap = 'round'; g.lineJoin = 'round'; g.setLineDash([]); line(it.pts, true);
    switch (it.k) {
      case 'road': g.strokeStyle = INK; g.lineWidth = 6 * s + 4; g.stroke(); line(it.pts, true); g.strokeStyle = '#e6dcc0'; g.lineWidth = 6 * s; g.stroke(); break;
      case 'track': g.setLineDash([16, 10]); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); break;
      case 'path': g.setLineDash([4, 8]); g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke(); break;
      case 'fence': g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); g.setLineDash([2, 14]); g.lineWidth = 7; g.stroke(); break;
      case 'wire': g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke(); g.setLineDash([3, 9]); g.lineWidth = 8; g.strokeStyle = 'rgba(42,36,28,.6)'; g.stroke(); break;
      case 'rail': g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); g.setLineDash([2, 8]); g.lineWidth = 12; g.stroke(); break;
      case 'conveyor': g.strokeStyle = INK; g.lineWidth = 9; g.stroke(); line(it.pts, true); g.strokeStyle = '#d6ccb0'; g.lineWidth = 5; g.stroke(); break;
      case 'sandbags': g.strokeStyle = 'rgba(120,96,60,.95)'; g.lineWidth = 1.2 * s + 4; g.stroke(); break;
      case 'pier': g.strokeStyle = INK; g.lineWidth = 2.5 * s + 4; g.stroke(); line(it.pts, true); g.strokeStyle = '#b89c6c'; g.lineWidth = 2.5 * s; g.stroke(); break;
      case 'under': g.setLineDash([10, 7]); g.strokeStyle = 'rgba(42,36,28,.7)'; g.lineWidth = 2.5 * s; g.stroke(); break;
    }
    g.setLineDash([]);
  }
  // buildings and structures, numbered
  let n = 0; const keyed = [];
  for (const it of site.items) if (it.t === 'b') {
    g.save(); g.translate(PX(it.x), PY(it.z)); g.rotate(it.r || 0);
    const w = it.w * s, d = it.d * s;
    if (it.k === 'under') { g.setLineDash([10, 7]); g.strokeStyle = INK; g.lineWidth = 2.5; g.strokeRect(-w / 2, -d / 2, w, d); g.setLineDash([]); }
    else if (it.k === 'logs') { for (let y = -d / 2; y < d / 2; y += 4.5 * s) { g.fillStyle = 'rgba(120,80,45,.85)'; g.fillRect(-w / 2, y, w, 2.8 * s); for (let x = -w / 2; x < w / 2; x += 3) { g.fillStyle = 'rgba(42,30,18,.5)'; g.fillRect(x, y, 1, 2.8 * s); } } }
    else if (it.k === 'cloth') { g.fillStyle = 'rgba(160,150,120,.6)'; g.fillRect(-w / 2, -d / 2, w, d); g.setLineDash([5, 4]); g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(-w / 2, -d / 2, w, d); g.setLineDash([]); }
    else {
      g.fillStyle = it.k === 'steel' ? 'rgba(80,82,86,.85)' : it.k === 'concrete' ? 'rgba(120,118,110,.95)' : 'rgba(42,36,28,.88)';
      g.fillRect(-w / 2, -d / 2, w, d); g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(-w / 2, -d / 2, w, d);
      if (it.k === 'steel') { g.strokeStyle = 'rgba(214,204,176,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-w / 2, -d / 2); g.lineTo(w / 2, d / 2); g.moveTo(w / 2, -d / 2); g.lineTo(-w / 2, d / 2); g.stroke(); }
    }
    for (const ch of it.door || '') {   // 2 m door gap, opening side
      const [dx, dz] = DIR[ch], dw = Math.max(6, 2.2 * s);
      g.fillStyle = '#e6dcc0'; g.fillRect(dx * w / 2 - (dz ? dw / 2 : 3), dz * d / 2 - (dx ? dw / 2 : 3), dz ? dw : 6, dx ? dw : 6);
    }
    g.restore();
    if (it.n) {
      keyed.push(it); n++;
      const x = PX(it.x), y = PY(it.z), big = Math.min(it.w, it.d) * s > 40;
      const lx = big ? x : x + Math.max(it.w, it.d) * s * .5 + 18, ly = big ? y : y - 14;
      g.fillStyle = '#efe6cc'; g.beginPath(); g.arc(lx, ly, 16, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
      g.fillStyle = INK; g.font = `bold 17px ${PRINT}`; g.textAlign = 'center'; g.fillText(n, lx, ly + 6); g.textAlign = 'left';
    }
  }
  // points
  const sym = (k, x, y) => {
    g.fillStyle = RED; g.strokeStyle = RED; g.lineWidth = 3;
    switch (k) {
      case 'loot': g.strokeRect(x - 9, y - 9, 18, 18); g.fillRect(x - 4, y - 4, 8, 8); break;
      case 'safe': g.fillRect(x - 11, y - 11, 22, 22); g.fillStyle = '#efe6cc'; g.font = `bold 16px ${PRINT}`; g.textAlign = 'center'; g.fillText('S', x, y + 6); g.textAlign = 'left'; break;
      case 'key': g.beginPath(); g.arc(x - 5, y, 6, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x + 1, y); g.lineTo(x + 13, y); g.lineTo(x + 13, y + 6); g.stroke(); break;
      case 'gen': g.beginPath(); g.arc(x, y, 11, 0, 7); g.stroke(); g.font = `bold 15px ${PRINT}`; g.textAlign = 'center'; g.fillText('G', x, y + 5); g.textAlign = 'left'; break;
      case 'extract': g.beginPath(); g.moveTo(x, y + 14); g.lineTo(x, y - 24); g.stroke(); g.beginPath(); g.moveTo(x, y - 24); g.lineTo(x + 20, y - 16); g.lineTo(x, y - 8); g.fill(); break;
      case 'spawn': g.beginPath(); g.moveTo(x - 12, y - 16); g.lineTo(x + 18, y); g.lineTo(x - 12, y + 16); g.closePath(); g.fill(); break;
      case 'lookout': g.beginPath(); g.ellipse(x, y, 13, 8, 0, 0, 7); g.stroke(); g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); break;
      case 'cave': g.fillStyle = INK; g.beginPath(); g.arc(x, y, 12, Math.PI, 0); g.closePath(); g.fill(); break;
      case 'well': g.strokeStyle = INK; g.beginPath(); g.arc(x, y, 8, 0, 7); g.stroke(); break;
      case 'fire': for (let a = 0; a < 6.28; a += 1.05) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11); g.stroke(); } break;
      case 'mast': g.strokeStyle = INK; g.beginPath(); g.moveTo(x, y - 16); g.lineTo(x - 11, y + 12); g.lineTo(x + 11, y + 12); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x + 6, y); g.stroke(); break;
      case 'boat': g.beginPath(); g.moveTo(x - 16, y - 5); g.lineTo(x + 16, y - 5); g.lineTo(x + 9, y + 6); g.lineTo(x - 9, y + 6); g.closePath(); g.fill(); break;
      case 'barrier': g.fillRect(x - 16, y - 3, 32, 6); break;
      case 'debris': g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 6, y - 6); g.lineTo(x + 6, y + 6); g.moveTo(x + 6, y - 6); g.lineTo(x - 6, y + 6); g.stroke(); break;
    }
  };
  for (const it of site.items) if (it.t === 'o') sym(it.k, PX(it.x), PY(it.z));
  g.restore();
  g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(M0, M0, SZ, SZ);
  // edge distances
  g.fillStyle = INK; g.font = `16px ${PRINT}`;
  for (let v = -Math.floor(ext / 2 / major) * major; v <= ext / 2; v += major) { g.fillText(`${v} m`, PX(v) - 14, M0 - 10); g.fillText(`${v}`, M0 + SZ + 8, PY(v) + 5); }

  // ---- legend
  const lx = M0 + SZ + 60; let ly = M0 + 40;
  g.fillStyle = RED; g.beginPath(); g.arc(lx + 24, ly - 14, 24, 0, 7); g.fill();
  g.fillStyle = '#efe6cc'; g.font = `bold 26px ${PRINT}`; g.textAlign = 'center'; g.fillText(id, lx + 24, ly - 4); g.textAlign = 'left';
  g.fillStyle = INK; g.font = `bold 42px ${PRINT}`; g.fillText(A.name.toUpperCase(), lx + 62, ly); ly += 36;
  g.font = `italic 19px ${PRINT}`;
  g.fillText(`Site plan · ${MAP.name} · centre E ${A.x} m, S ${A.z} m on the map`, lx, ly); ly += 26;
  g.fillText(`grid ${step} m · sheet ${ext} x ${ext} m · north up · ${A.note}`, lx, ly); ly += 18;
  g.lineWidth = 2; g.beginPath(); g.moveTo(lx, ly); g.lineTo(W - 50, ly); g.stroke(); ly += 34;
  const wrap = (t, x, maxW) => { const words = t.split(' '); let lineT = ''; for (const wd of words) { if (g.measureText(lineT + wd).width > maxW && lineT) { g.fillText(lineT, x, ly); ly += 22; lineT = ''; } lineT += wd + ' '; } if (lineT) { g.fillText(lineT, x, ly); ly += 22; } };
  const tight = keyed.length > 16;
  g.font = `bold 24px ${PRINT}`; g.fillText('STRUCTURES', lx, ly); ly += 32;
  keyed.forEach((it, i) => {
    g.fillStyle = '#efe6cc'; g.beginPath(); g.arc(lx + 14, ly - 7, 14, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
    g.fillStyle = INK; g.font = `bold 15px ${PRINT}`; g.textAlign = 'center'; g.fillText(i + 1, lx + 14, ly - 2); g.textAlign = 'left';
    g.font = `bold 20px ${PRINT}`; g.fillText(it.n, lx + 38, ly);
    const dims = `${it.w} x ${it.d} m${it.f ? ` · ${it.f} floors` : ''}${it.h ? ` · ${it.h} m high` : ''}${it.door ? ` · doors ${it.door.split('').join(' ')}` : ''}${it.k === 'under' ? ' · underground' : ''}`;
    g.font = `italic 17px ${PRINT}`; g.fillStyle = 'rgba(42,36,28,.85)'; ly += 21;
    wrap(dims + (it.note && !tight ? ` · ${it.note}` : ''), lx + 38, W - 90 - lx - 38);
    ly += tight ? 2 : 8;
  });
  ly += 12; g.fillStyle = INK; g.font = `bold 24px ${PRINT}`; g.fillText('MARKED', lx, ly); ly += 30;
  const seen = new Set();
  for (const it of site.items) {
    if (it.t === 'b' || !it.n || seen.has(it.n)) continue; seen.add(it.n);
    if (it.t === 'o') sym(it.k, lx + 14, ly - 6);
    else if (it.t === 'p') { g.strokeStyle = INK; g.lineWidth = it.k === 'road' ? 6 : 2.5; g.setLineDash(it.k === 'track' ? [10, 6] : it.k === 'path' || it.k === 'under' ? [4, 6] : []); g.beginPath(); g.moveTo(lx, ly - 7); g.lineTo(lx + 28, ly - 7); g.stroke(); g.setLineDash([]); }
    else { g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(lx + 14, ly - 7, 9, 0, 7); g.stroke(); }
    g.fillStyle = INK; g.font = `18px ${PRINT}`; g.fillText(it.n, lx + 38, ly); ly += 26;
  }
  // scale bar
  const bar = step * 5, by = H - 70; g.fillStyle = INK;
  for (let i = 0; i < 5; i++) g[i % 2 ? 'strokeRect' : 'fillRect'](lx + i * step * s, by, step * s, 9); g.lineWidth = 2; g.strokeRect(lx, by, bar * s, 9);
  g.font = `18px ${PRINT}`; g.fillText('0', lx - 4, by - 8); g.fillText(`${bar} m`, lx + bar * s - 16, by - 8);
  g.font = `22px ${HAND}`; g.fillStyle = RED; g.fillText('build from this sheet · sizes are real', lx + bar * s + 50, by + 8);
  wear(g);
  return c;
}
