// The gear screen (step 7): own rig, pockets and backpack on the left, the searched container or body on the
// right. One canvas: a DOM overlay on PC (mouse), a sheet in front of you in VR (right-hand ray + trigger).
// Click moves an item across; right-click / double-click (VR: A) uses it; with nothing open, a click drops it.
import * as THREE from 'three';
import { ITEMS, BOXES, itemKg, itemV, itemLabel } from './items.js';
import { GRIDS } from './raid.js';

const CW = 1280, CH = 720, CELL = 56, LX = 40, RX = 680;
const INK = '#c9c8d6', DIM = '#6a6d84', LINE = '#4a5068', BG = '#0b0d14', CARD = '#1a1e2b', ACC = '#b0544a';

export function makeInvUI({ raid, msg, audio, emit, P }) {
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
  Object.assign(cv.style, { position: 'fixed', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', width: 'min(96vw, 160vh)', height: 'auto', display: 'none', zIndex: 6, imageRendering: 'auto', border: `1px solid ${LINE}` });
  document.body.appendChild(cv);
  const g = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(.96, .54), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: .97, depthTest: false, fog: false }));
  sheet.renderOrder = 10; sheet.visible = false;
  const U = { open: false, box: null, mode: 'inv', hover: null, end: null, onNext: null, sheet, dirty: true, searchT: 0, lastClick: { it: null, t: 0 } };
  const rects = [];   // hit boxes of the last draw: {x, y, w, h, side, it}

  U.show = (box, xr) => {
    U.box = box; U.mode = 'inv'; U.open = true; U.dirty = true; U.searchT = 0;
    if (xr) sheet.visible = true; else { cv.style.display = 'block'; document.exitPointerLock?.(); }
    if (box) audio.mech('cloth');
  };
  U.hide = () => { U.open = false; U.box = null; cv.style.display = 'none'; sheet.visible = false; };
  U.showEnd = (end, canNext, onNext, xr) => { U.mode = 'end'; U.end = end; U.canNext = canNext; U.onNext = onNext; U.open = true; U.dirty = true; if (xr) sheet.visible = true; else { cv.style.display = 'block'; document.exitPointerLock?.(); } };

  // search: a container's contents come to light one by one, with the rustle (heard by others)
  U.tick = dt => {
    if (!U.open) return;
    const b = U.box;
    if (b && b.seen < b.items.length) {
      U.searchT += dt; const per = BOXES[b.kind].s;
      if (U.searchT > per) { U.searchT = 0; b.seen++; U.dirty = true; audio.mech('cloth'); emit('loot', b.x, b.y + .5, b.z); }
    }
    if (b && Math.hypot(b.x - P.x, b.z - P.z) > 3) U.hide();   // walked away
    if ((U.clock = (U.clock || 0) + dt) > 1) { U.clock = 0; U.dirty = true; }   // the time left on the watch
    if (U.dirty) draw();
  };

  function label(t, x, y, w, size = 12, col = INK) {   // wrap a label into a box
    g.font = `${size}px ui-monospace,Menlo,Consolas,monospace`; g.fillStyle = col;
    const words = t.split(' '); let line = '', yy = y;
    for (const wd of words) { const tl = line ? line + ' ' + wd : wd; if (g.measureText(tl).width > w && line) { g.fillText(line, x, yy); line = wd; yy += size + 2; } else line = tl; }
    if (line) g.fillText(line, x, yy);
  }
  function item(it, x, y, side, hidden) {
    const I = ITEMS[it.id], w = I.w * CELL - 4, h = I.h * CELL - 4, hot = U.hover === it;
    g.fillStyle = hot ? '#2c3244' : CARD; g.fillRect(x + 2, y + 2, w, h);
    const special = I.k === 'key' || I.v >= 15000;
    g.strokeStyle = special ? ACC : LINE; g.lineWidth = hot ? 2 : 1; g.strokeRect(x + 2.5, y + 2.5, w - 1, h - 1);
    if (hidden) { label('?', x + w / 2 - 2, y + h / 2 + 6, w, 18, DIM); return; }
    g.save(); g.beginPath(); g.rect(x + 3, y + 3, w - 2, h - 2); g.clip(); label(I.w > 1 ? I.n : I.s || I.n, x + 6, y + 16, w - 10, 11); g.restore();
    if (I.cap || I.stack) { g.font = '13px ui-monospace,monospace'; g.fillStyle = INK; g.fillText(String(it.n), x + w - g.measureText(String(it.n)).width - 4, y + h - 4); }
    if (I.k === 'battery') { g.fillStyle = it.n > 25 ? '#9a9cb4' : ACC; g.fillRect(x + 6, y + h - 8, (w - 12) * (it.n ?? 100) / 100, 3); }
    rects.push({ x: x + 2, y: y + 2, w, h, side, it });
  }
  function grid(x, y, w, h, title) {
    label(title, x, y - 8, 400, 13, DIM);
    g.strokeStyle = '#232838'; g.lineWidth = 1;
    for (let i = 0; i <= w; i++) { g.beginPath(); g.moveTo(x + i * CELL + .5, y); g.lineTo(x + i * CELL + .5, y + h * CELL); g.stroke(); }
    for (let j = 0; j <= h; j++) { g.beginPath(); g.moveTo(x, y + j * CELL + .5); g.lineTo(x + w * CELL, y + j * CELL + .5); g.stroke(); }
  }
  const mmss = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
  function draw() {
    U.dirty = false; rects.length = 0;
    g.fillStyle = BG; g.fillRect(0, 0, CW, CH);
    if (U.mode === 'end') return drawEnd();
    label(`GEAR · ${raid.weight().toFixed(1)} kg carried`, LX, 34, 600, 16);
    label(`watch: ${mmss(raid.timeLeft())} of the night left · flashlight cells ${Math.round(raid.battery)}%`, LX, 56, 640, 12, DIM);
    let y = 96;
    for (const G of GRIDS) { grid(LX, y, G.w, G.h, G.n); for (const it of raid.inv) if (it.g === G.g) item(it, LX + it.x * CELL, y + it.y * CELL, 'me'); y += G.h * CELL + 34; }
    const b = U.box;
    if (b) {
      const B = BOXES[b.kind];
      label(B.n.toUpperCase() + (b.seen < b.items.length ? ' · searching…' : ''), RX, 34, 560, 16);
      grid(RX, 96, B.w, B.h, b.items.length ? 'contents' : 'empty');
      b.items.forEach((it, i) => item(it, RX + it.x * CELL, 96 + it.y * CELL, 'box', i >= b.seen));
    } else label('Nothing open. Click an item to drop it here.', RX, 120, 540, 13, DIM);
    const h = U.hover;
    if (h) label(`${itemLabel(h)} · ${itemKg(h).toFixed(2)} kg · ${itemV(h).toLocaleString()} ₽ · ${ITEMS[h.id].k === 'med' || ['battery', 'flare', 'food'].includes(ITEMS[h.id].k) ? 'right-click / double-click to use' : 'click to move'}`, RX, CH - 64, 560, 13);
    label('Click: move across · Right-click or double-click: use · Tab / Esc: close · VR: trigger moves, A uses, B closes', LX, CH - 18, 1200, 12, DIM);
    tex.needsUpdate = true;
  }
  function drawEnd() {
    const e = U.end, title = { extracted: 'EXTRACTED', killed: 'KILLED IN ACTION', mia: 'MISSING IN ACTION: the night is over' }[e.res];
    label(title, 80, 200, 1100, 40, e.res === 'extracted' ? INK : ACC);
    label(e.res === 'extracted' ? `Out through ${e.via} after ${mmss(e.time)}. ${e.items} items, worth ${e.value.toLocaleString()} ₽, go to your stash.` : 'Everything you carried stays in the raid.', 80, 260, 1100, 18, DIM);
    if (U.canNext) { g.fillStyle = CARD; g.fillRect(80, 330, 320, 64); g.strokeStyle = LINE; g.strokeRect(80.5, 330.5, 320, 64); label('NEXT RAID', 150, 372, 300, 22); rects.push({ x: 80, y: 330, w: 320, h: 64, side: 'next' }); }
    else label('Waiting for the host to start the next raid…', 80, 370, 1000, 18, DIM);
    tex.needsUpdate = true;
  }

  const at = (px, py) => rects.find(r => px >= r.x && py >= r.y && px < r.x + r.w && py < r.y + r.h);
  U.hoverAt = (px, py) => { const r = at(px, py), it = r?.it || null; if (it !== U.hover) { U.hover = it; U.dirty = true; } };
  U.click = (px, py, use) => {
    const r = at(px, py); if (!r) return;
    if (r.side === 'next') { U.onNext?.(); return; }
    const it = r.it, now = performance.now(), dbl = U.lastClick.it === it && now - U.lastClick.t < 350; U.lastClick = { it, t: now };
    if (r.side === 'me') {
      if (use || dbl) { raid.use(it); U.dirty = true; return; }
      const b = U.box;
      if (b) { const B = BOXES[b.kind]; const probe = { ...it, x: null }; if (!fits(b, probe, B)) { msg('No room in there'); return; } raid.put(b, it); }
      else raid.dropItem(it);
      audio.mech('cloth');
    } else if (r.side === 'box') {
      const b = U.box; if (b.items.indexOf(it) >= b.seen) return;
      raid.take(b, it);
    }
    U.dirty = true;
  };
  const fits = (b, it, B) => place2(b.items, B, it);
  function place2(items, B, it) { const occ = new Uint8Array(B.w * B.h); for (const o of items) { const J = ITEMS[o.id]; for (let y = 0; y < J.h; y++) for (let x = 0; x < J.w; x++) if (o.x + x < B.w && o.y + y < B.h) occ[(o.y + y) * B.w + o.x + x] = 1; }
    const I = ITEMS[it.id]; for (let y = 0; y + I.h <= B.h; y++) for (let x = 0; x + I.w <= B.w; x++) { let ok = true; for (let yy = 0; yy < I.h && ok; yy++) for (let xx = 0; xx < I.w; xx++) if (occ[(y + yy) * B.w + x + xx]) { ok = false; break; } if (ok) return true; } return false; }
  // PC mouse on the canvas
  const toCanvas = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * CW, (e.clientY - r.top) / r.height * CH]; };
  cv.addEventListener('mousemove', e => U.hoverAt(...toCanvas(e)));
  cv.addEventListener('mousedown', e => { e.preventDefault(); U.click(...toCanvas(e), e.button === 2); });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  // VR: the sheet in front of the head where it was opened; the right ray points at it
  const _r = new THREE.Raycaster(), _hits = [];
  U.place = (camera) => { camera.getWorldPosition(sheet.position); const q = camera.getWorldQuaternion(new THREE.Quaternion()); const f = new THREE.Vector3(0, 0, -1).applyQuaternion(q); f.y = 0; f.normalize();
    sheet.position.addScaledVector(f, .62); sheet.position.y -= .18; sheet.lookAt(sheet.position.x - f.x, sheet.position.y + .25, sheet.position.z - f.z); sheet.rotateY(Math.PI); };
  U.ray = (rayObj) => {   // returns canvas px of the ray on the sheet or null
    _r.ray.origin.setFromMatrixPosition(rayObj.matrixWorld); _r.ray.direction.set(0, 0, -1).transformDirection(rayObj.matrixWorld);
    _hits.length = 0; _r.intersectObject(sheet, false, _hits); if (!_hits.length) return null;
    const uv = _hits[0].uv; return [uv.x * CW, (1 - uv.y) * CH];
  };
  return U;
}
