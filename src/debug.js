// ?debug: a top-down 1 px = 1 m map round the player showing what the senses work with.
// Rings = the real hearing range of each recent sound (fading over 3 s); dots = scent crumbs
// (brightness = strength left); arrow = wind; dashed circle = how far you can be seen right now from behind (beam pointing away).
import { EVENTS, CRUMBS, SOUND, WIND, smell } from './perception.js';

export function makeDebug() {
  const c = document.createElement('canvas'); c.width = c.height = 240;
  Object.assign(c.style, { position: 'fixed', right: '10px', top: '10px', left: 'auto', width: '240px', height: '240px', background: 'rgba(0,0,0,.6)', border: '1px solid #556', zIndex: 5, pointerEvents: 'none', imageRendering: 'pixelated' });
  document.body.appendChild(c);
  const g = c.getContext('2d'); let acc = 0;
  return {
    draw(dt, P, avatars, now, seen) {
      if ((acc += dt) < .1) return; acc = 0;
      const t = now / 1000, cx = 120, cz = 120, X = x => cx + (x - P.x), Z = z => cz + (z - P.z);
      g.clearRect(0, 0, 240, 240);
      for (const k of CRUMBS) { const age = t - k.t; if (age < 0 || age > 2400) continue; g.fillStyle = `rgba(200,120,80,${Math.pow(.5, age / 600)})`; g.fillRect(X(k.x) - 1, Z(k.z) - 1, 2, 2); }
      for (const e of EVENTS) {
        const age = now - e.t; if (age < 0 || age > 3000 || !e.kind) continue;
        g.strokeStyle = `rgba(140,200,255,${1 - age / 3000})`; g.beginPath(); g.arc(X(e.x), Z(e.z), Math.min(400, SOUND[e.kind]), 0, 6.283); g.stroke();
      }
      g.setLineDash([3, 3]); g.strokeStyle = '#e6e4ee'; g.beginPath(); g.arc(cx, cz, seen, 0, 6.283); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#fff'; g.fillRect(cx - 2, cz - 2, 4, 4);
      g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(cx, cz); g.lineTo(cx - Math.sin(P.yaw) * 10, cz - Math.cos(P.yaw) * 10); g.stroke();
      g.fillStyle = '#b0544a'; for (const a of avatars.list.values()) g.fillRect(X(a.pos.x) - 2, Z(a.pos.z) - 2, 4, 4);
      // wind arrow (where the air goes)
      const wx = WIND.x / Math.max(.1, WIND.speed), wz = WIND.z / Math.max(.1, WIND.speed);
      g.strokeStyle = '#9fd'; g.beginPath(); g.moveTo(30 - wx * 14, 30 - wz * 14); g.lineTo(30 + wx * 14, 30 + wz * 14); g.lineTo(30 + wx * 8 - wz * 5, 30 + wz * 8 + wx * 5); g.stroke();
      g.fillStyle = '#ccd'; g.font = '10px monospace';
      g.fillText(`wind ${WIND.speed.toFixed(1)} m/s`, 4, 228);
      g.fillText(`seen ${seen | 0} m  smell ${smell(P.x, P.z, t).toFixed(2)}`, 4, 238);
    },
  };
}
