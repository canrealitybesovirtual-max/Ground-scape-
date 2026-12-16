// The flashlight is a tactical LED light (~1000 lm class): settings cycled on its tail switch. Real LED numbers:
// HIGH 1000 lm / ~12 000 cd, MEDIUM 400 lm, LOW 60 lm (ANSI FL1); red and green filters for night work, which
// leave the eyes' night adaptation mostly as it was (rods barely see red). Drain is relative to the old 300 lm cells.
import * as THREE from 'three';

export const LED = [
  { name: 'HIGH', cd: 12000, color: 0xeef3ff, drain: 2.2, white: true },    // cool white ~6000 K
  { name: 'MEDIUM', cd: 4500, color: 0xf2f4ff, drain: 1, white: true },
  { name: 'LOW', cd: 800, color: 0xfff1dc, drain: .25, white: true },       // warmer at low current
  { name: 'RED', cd: 1800, color: 0xff2412, drain: .3, white: false },       // ~625 nm
  { name: 'GREEN', cd: 2600, color: 0x3cff6a, drain: .35, white: false },    // ~525 nm: the eye's most sensitive colour
];
export const BEAM_ANGLE = THREE.MathUtils.degToRad(34);   // spill edge (half angle); the hotspot is ~7 degrees
const SAG = new THREE.Color(0xffa648);   // the cells running flat: the LED dims and its white turns warm
export function ledColor(mode, cell, out) { out.setHex(LED[mode].color); if (LED[mode].white && cell < 1) out.lerp(SAG, (1 - cell) * .8); return out; }

// the beam pattern projected through the spot light (SpotLight.map): a hot centre from the reflector, a corona
// with the faint rings of a smooth-reflector LED, and a soft spill falling to the edge of the cone
let tex = null;
export function beamTexture() {
  if (tex) return tex;
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const r = Math.hypot(x + .5 - N / 2, y + .5 - N / 2) / (N / 2);   // 0 centre .. 1 cone edge
    const hot = Math.exp(-((r / .2) ** 2)), corona = .3 * Math.exp(-((r / .45) ** 2)), spill = .1 * Math.max(0, 1 - r) ** .6;
    const ring = 1 + .06 * Math.sin(r * 70) * Math.exp(-r * 3);   // reflector rings, faint
    const v = Math.min(1, (hot + corona + spill) * ring) * (r < 1 ? Math.min(1, (1 - r) * 12) : 0);
    const i = (y * N + x) * 4, s = Math.round(255 * Math.sqrt(v)); d[i] = d[i + 1] = d[i + 2] = s; d[i + 3] = 255;   // sqrt: stored in sRGB-ish steps
  }
  g.putImageData(img, 0, 0);
  tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
