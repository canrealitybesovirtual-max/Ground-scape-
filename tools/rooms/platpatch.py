"""Kannai platform after the photos: platform doors, floor, ochre tactile strip, wall colours, lamp rows, ribbed roof, posters. Run after trainpatch.py: platpatch.py <game.html>"""
import sys,re
from ed import ed
G=sys.argv[1]
s=open(G,encoding='utf8').read()
# ---- 31b: the platform doors
i=s.index("KITS.add({ no: '31b'"); a=s.index("  const body = M3(0, [196, 198, 199])",i); b=s.index("\n} });\n",a)
new=r"""  // after photos of Kannai's doors (JR East, line 1 and 2): one long smooth white case between two openings with a sky-blue band under its lid, clear leaves between two blue rails, a slotted plate at each opening
  const body = M3(0, [229, 228, 222]), cap = M3(0, [240, 239, 235]), blue = M3(0, [52, 170, 218]), rail = M3(0, [84, 178, 210]), post = M3(0, [150, 154, 156]), rubber = M3(0, [30, 30, 31]), plate = M3(0, [70, 72, 76]), wht = M3(0, [244, 244, 242]), rib = M3(7, [178, 179, 177], .06), rim = M3(0, [196, 197, 195]);
  const H = 1.3, PD = [.06, .34], OP = 1.0, D = [-7.23, -2.41, 2.41, 7.23];
  // a flat piece on the platform face of the cases, d out of it
  const face = (N, s0, s1, y0, y1, d, m) => { const { w } = at(N, (s0 + s1) / 2), e = PD[1] + d; fq(P(N, s0, e, y0), P(N, s1, e, y0), P(N, s1, e, y1), P(N, s0, e, y1), [w[0], 0, w[1]], m); };
  for (const N of [true, false]) {
    // car middles: eastbound trains (north platform, track 1 side) run with their front east, westbound (south) west; car 1 is the west end either way
    const cars = [...Array(10)].map((_, j) => N ? sMid + 90.5 - 20 * j : sMid - 90.5 + 20 * j).sort((a, b) => a - b), doors = cars.flatMap(c => D.map(x => c + x));
    const s0 = max(.1, doors[0] - OP - 2.26), s1 = min(total - .1, doors[doors.length - 1] + OP + 2.26);
    const cas = (p, q) => { box(N, p, q, PD[0], PD[1], .02, H, body, cap); box(N, p - .008, q + .008, PD[0] - .012, PD[1] + .012, H, H + .035, cap); face(N, p + .004, q - .004, H - .17, H - .06, .003, blue); if (q - p > 2) face(N, (p + q) / 2 - .004, (p + q) / 2 + .004, .02, H - .17, .002, post); };
    let last = s0;
    doors.forEach((s, i) => { cas(last, s - OP);
      // where the leaves come out of the cases: dark brush seals; the leaves, shut, meet in the middle of the opening
      for (const x of [s - OP + .002, s + OP - .002]) { const { t } = at(N, x), g = x < s ? 1 : -1; fq(P(N, x, .155, .03), P(N, x, .245, .03), P(N, x, .245, H - .06), P(N, x, .155, H - .06), [t[0] * g, 0, t[1] * g], rubber); }
      const go = (sg, f) => { const { t } = at(N, s); Z = TRAIN.gate(N, [t[0] * sg, t[1] * sg]); f(); Z = k; }; // slid by TRAIN when a train stands behind them
      for (const [p, q, sg] of [[s - OP, s - .004, -1], [s + .004, s + OP, 1]]) go(sg, () => { box(N, p, q, .175, .225, H - .27, H - .1, blue, rail, false); box(N, p, q, .175, .225, .03, .23, blue, rail, false); for (const x of [p + .012, q - .012]) box(N, x - .012, x + .012, .185, .215, .23, H - .27, post, post, false); });
      go(-1, () => box(N, s - .02, s + .02, .17, .23, .03, H - .1, rubber)); for (const [d, y] of [[s - OP - .1, 0], [s + OP + .1, 0], [s + OP + .1, 1.3], [s - OP - .1, 1.3]]) { const [u, h, v] = P(N, d, .2, y), [x, z] = AREA.xz(u, v); TRAIN.gates[N ? 0 : 1].s.push(x, h, z); }
      // the slotted plate one steps over
      fq(P(N, s - OP, -.1, .005), P(N, s + OP, -.1, .005), P(N, s + OP, .37, .005), P(N, s - OP, .37, .005), [0, 1, 0], rim); fq(P(N, s - OP + .02, -.08, .008), P(N, s + OP - .02, -.08, .008), P(N, s + OP - .02, .35, .008), P(N, s - OP + .02, .35, .008), [0, 1, 0], rib, [[0, 0], [0, 1.96], [.43, 1.96], [.43, 0]]);
      // number of the car on a dark plate, the rules on a white one below it (platform face, left of the opening as one looks at it)
      { const c = s - OP - .3, { e: ea } = at(N, c - .12), { e: eb } = at(N, c + .12), w = at(N, c).w, x = [eb[0] - ea[0], eb[1] - ea[1]], fn = [-x[1], x[0]], o = d => [ea[0] + w[0] * d, ea[1] + w[1] * d], o2 = d => [eb[0] + w[0] * d, eb[1] + w[1] * d], f = fn[0] * w[0] + fn[1] * w[1] > 0 ? k.face(o(PD[1]), o2(PD[1])) : k.face(o2(PD[1]), o(PD[1])), y = PF + H;
        f.rect(-.05, .29, y - .36, y - .21, .007, plate); f.sign(.0, .24, y - .325, y - .235, .013, 'car' + (10 - floor(i / 4)), 0); f.rect(-.05, .29, y - .5, y - .37, .007, wht); [[204, 60, 46], [226, 178, 40], [204, 60, 46]].forEach((q, j) => f.rect(-.02 + j * .1, .05 + j * .1, y - .47, y - .4, .012, M3(0, q))); } /* car 1 at the Ofuna (east) end, as on the real platforms */
      last = s + OP; });
    cas(last, s1);
  }"""
s=s[:a]+new+s[b:]
open(G,'w',encoding='utf8').write(s)
ed(G,[
# ---- tactile blocks for the kits: 30 cm blocks with 5 x 5 raised points
("else if(id==33){vec2 s=max(","else if(id==34){vec2 t=q/.3,w=fwidth(t)+1e-5,d=.5-abs(fract(t)-.5),p=fract(t*5.)-.5;float l=length(p),a=1.-smoothstep(.10,.32,max(w.x,w.y)*2.5),r=h21(floor(t));c*=(.93+.14*r)*mix(1.,g,.45)*(1.-.4*max(clamp((.012-d.x)/w.x+.5,0.,1.)*min(1.,.024/w.x),clamp((.012-d.y)/w.y+.5,0.,1.)*min(1.,.024/w.y)));c*=1.+a*(smoothstep(.36,.27,l)*(.10+.34*smoothstep(.15,.33,l)*dot(p/max(l,.01),vec2(-.6,.8)))-.16*smoothstep(.27,.34,l)*smoothstep(.46,.36,l));}\nelse if(id==33){vec2 s=max("),
# ---- 31: floor, strip, roof sheet: colours only, the number of pieces stays
("ro.map(v => v - .22), ri.map(v => v - .28), M3(0, [172, 168, 158]), lo);","ro.map(v => v - .22), ri.map(v => v - .28), M3(7, [150, 146, 138], .25), lo);"),
("y1A = lerp(oA, iA, .86), y1B = lerp(oB, iB, .86), y2A = lerp(oA, iA, .815), y2B = lerp(oB, iB, .815); sheet(oA, oB, eB, eA, PF, PF, M3(1, [176, 174, 168], .3, .3)); /* light grey platform tiles, as photographed */ sheet(y2A, y2B, y1B, y1A, PF + .012, PF + .012, M3(0, [214, 176, 52]));",
 "y1A = lerp(oA, iA, .86), y1B = lerp(oB, iB, .86), y2A = lerp(oA, iA, .815), y2B = lerp(oB, iB, .815), tiles = M3(6, [186, 184, 176], .2, .1); sheet(oA, oB, eB, eA, PF, PF, tiles); /* small light grey platform tiles, as photographed */ sheet(y2A, y2B, y1B, y1A, PF + .012, PF + .012, tiles); /* once the yellow line: kept as floor, its place in the fine light picture is counted; the tactile strip is in 31f */"),
# ---- 31f: wall in three bands, lamps, beams, posters
("    if (!(N ? hidN(um) : hidS(um))) { f.rect(0, L, PF, yS(i), 0, blueW); f.box(0, L, PF, PF + .1, 0, .015, dk, { top: false }); }",
 """    if (!(N ? hidN(um) : hidS(um))) { const full = um < -101 || um > -61, bt = j => W ? (N ? [14.05, 14.05] : [13.8, 13.8])[j] : tab(N ? yNO : ySO, (j ? oB : oA)[0]), top = (bt(0) + bt(1)) / 2 - .1, y1 = full ? PF + 2.12 : yS(i), y2 = full ? y1 + .32 : H ? 12.9 : 12.4;
      f.rect(0, L, PF, y1, 0, blueW); f.box(0, L, PF, PF + .1, 0, .015, sky, { top: false }); if (full) f.rect(0, L, y1, y2, 0, sky); f.rect(0, L, y2, top, 0, whiteW, [[0, 0], [L, 0], [L, top - y2], [0, top - y2]]); // deep blue, a sky-blue stripe, white up to the roof (above the window band where there is one)
      // framed posters on the long wall, unevenly; not where a bench, a bin or a machine stands
      if (full && i % 6 !== 3 && i !== 25 && i !== 27 && (i * 7 + N * 3) % 5 < 2 && i > 1 && i < 39) { const q = ['31:poster1', '12:poster', '31:poster2', '53:adv', '31:banner1'][(i * 3 + N * 2) % 5], [w, h, y] = { '12:poster': [.62, 1.32, .62], '31:banner1': [.6, 1.26, .66], '53:adv': [1.5, .45, 1.3] }[q] || [1.36, .76, 1.0], c = L * (.34 + .3 * ((i * 5) % 3) / 2), u = c - w / 2, v = c + w / 2;
        f.box(u - .03, v + .03, PF + y - .03, PF + y + h + .03, 0, .03, frame, { bottom: true }); f.sign(u, v, PF + y, PF + y + h, .034, q, .15); } }
    { const p = [P(0, .835), P(1, .835), P(1, .918), P(0, .918)].map(q => V(q, PF + .018)), lo = [[ST[i], 0], [ST[i + 1], 0], [ST[i + 1], .6], [ST[i], .6]]; N ? k.quad(p[3], p[2], p[1], p[0], M3(34, [198, 154, 74]), [lo[3], lo[2], lo[1], lo[0]]) : k.quad(...p, M3(34, [198, 154, 74]), lo); } // two rows of ochre tactile blocks along the doors
    // the lamp row over the platform edge side: a dark rail with three tubes a bay, a cable tray beside it, two long beams under the sheet
    { const rA = t => ro + (ri - ro) * t - .25, r1 = W ? ro : tab(N ? yNO : ySO, oB[0]), r2 = W ? ri : tab(N ? yNI : ySI, iB[0]), rB = t => r1 + (r2 - r1) * t - .25, V0 = (s, t, y) => V(P(s, t), rA(t) * (1 - s) + rB(t) * s - y), [lm, lo] = lampM(), side = N ? 1 : -1;
      k.rod(V0(0, .82, .27), V0(1, .82, .27), .06, dk); k.rod(V0(0, .87, .2), V0(1, .87, .2), .09, dk); for (const t of [.3, .6]) k.rod(V0(0, t, .08), V0(1, t, .08), .13, beam);
      const wd = dist(oA, iA), h = .075 / wd; for (const c of [.17, .5, .83]) { const a = c - .68 / L, b = c + .68 / L, z = .36, A0 = V0(a, .82 - h, z), B0 = V0(b, .82 - h, z), B1 = V0(b, .82 + h, z), A1 = V0(a, .82 + h, z), up = q => [q[0], q[1] + .07, q[2]]; for (const q of [A1, B1]) q[1] = q === A1 ? A0[1] : B0[1]; k.quad(...(N ? [A0, B0, B1, A1] : [A0, A1, B1, B0]), lm, lo); for (let j = 0; j < 4; j++) k.N.splice(k.N.length - 4 * j - 4, 3, 38, 0, -121); /* tubes: as bright from below as from the side */ k.quad(A0, up(A0), up(B0), B0, wht, [[0, 0], [0, .07], [1.3, .07], [1.3, 0]]); k.quad(A1, up(A1), up(B1), B1, wht, [[0, 0], [0, .07], [1.3, .07], [1.3, 0]]); } }"""),
("  const M = STN.M, blueW = M3(2, [34, 91, 172], 1.25, 1.65),","  const M = STN.M, sky = M3(0, [104, 168, 214]), whiteW = M3(2, [226, 225, 218], 1.25, 1.65), beam = M3(0, [142, 142, 138]), lampM = () => { const c = BLOCK.kit.c['31:lamp'], x = (c[0] + c[2] / 2) / BLOCK.kit.w, y = 1 - (c[1] + c[3] / 2) / BLOCK.kit.h; return [{ k: 5, c: [1, 1, 1], a: 1, b: 0 }, [0, 1, 2, 3].map(() => [0, 0, x, y])]; }, blueW = M3(2, [34, 91, 172], 1.25, 1.65),"),
# ---- no rain indoors
('    if (this.rm) this.rm.visible = !day; PU.uRain', '    if (this.rm) this.rm.visible = !day && !RIDE.on && !ROOMS.list.some(r => r.inside); PU.uRain'),
])
