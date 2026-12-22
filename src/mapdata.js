// Map 1 "Blackpine" (BRIEF 5b): one source of truth for the paper map and, later, the grey-box.
// Metres, origin at the map centre, x = east, z = south (north is -z). Playable 1000 x 1000 m.
export const MAP = {
  name: 'BLACKPINE', size: 1000,
  areas: [
    { id: 1, name: 'Timber Yard', x: 120, z: 30, w: 230, h: 150, clear: true, note: 'centre · sawmill, crane, office safe, generator · hot zone' },
    { id: 2, name: 'Ruined chapel village', x: 230, z: -320, r: 110, clear: true, note: 'rotten houses, chapel tower, cellar caches' },
    { id: 3, name: 'Radio mast hill', x: -330, z: -330, r: 70, clear: true, note: 'highest point · overwatch of the yard' },
    { id: 4, name: 'Bunker W', x: -440, z: -90, r: 30, clear: true, note: 'concrete, underground · west spawns' },
    { id: 5, name: 'Bunker E', x: 440, z: -90, r: 30, clear: true, note: 'concrete, underground · east spawns' },
    { id: 6, name: 'Pine quarry', x: -200, z: 40, r: 90, clear: true, note: 'cliff bowl, caves · the creature\'s lair' },
    { id: 7, name: 'Trailer camp', x: -380, z: 175, r: 55, clear: true, note: 'trailers, tents · low-value loot' },
    { id: 8, name: 'Black Lake', x: -40, z: 255, note: 'open shore, long sightlines, fishing hut' },
    { id: 9, name: 'Army checkpoint', x: 380, z: 300, r: 70, clear: true, note: 'sandbags, trucks, container yard' },
    { id: 10, name: 'Crash site', x: -330, z: 395, r: 60, clear: true, note: 'burnt transport plane, military crate · exposed' },
    { id: 11, name: 'Workers\' town', x: 365, z: 145, r: 100, clear: true, lz: -118, note: 'panel blocks, store, school, boiler chimney, depot' },
  ],
  lake: [[-300, 225], [-230, 190], [-120, 180], [-20, 195], [90, 200], [170, 225], [200, 265], [150, 305], [40, 325], [-80, 320], [-190, 310], [-280, 285]],
  creek: [[-500, -170], [-400, -150], [-300, -110], [-190, -95], [-90, -60], [-30, 30], [-10, 120], [-20, 190]],
  river: [[-500, 455], [-350, 445], [-230, 458], [-190, 490], [-130, 494], [-80, 462], [-20, 450], [100, 462], [250, 450], [400, 460], [500, 452]],   // a meander loops under the railway twice
  rail: [[-500, 478], [500, 478]],
  narrow: [[232, 22], [240, 24], [244.5, 32], [246, 42], [249, 53.5], [255, 59.6], [265.9, 70.4]],   // narrow-gauge logging line: Timber Yard siding to the town depot
  power: [[40, -500], [60, -260], [80, -60], [180, -60], [236, 30], [250, 170], [340, 240], [415, 330], [430, 500]],   // round the Timber Yard, clear of every building
  // gravel loop round the lake and the yard, spurs to the areas
  roads: [
    [[-330, 145], [-150, 125], [0, -50], [250, -60], [340, 110], [360, 280], [210, 375], [-80, 375], [-290, 335], [-380, 230], [-330, 145]],
    [[-330, 145], [-370, 133], [-425, 137], [-500, 205]], [[360, 280], [440, 310], [500, 322]],   // west past the trailer camp (round its north side, not through the tents) to the logging extract; east through the checkpoint to the roadblock
    [[250, -60], [215, -208]],   // spur north to the village street
  ],
  tracks: [   // logging tracks (dashed)
    // the quarry is reached only by its haul ramp: the tracks run round the rim to the ramp head (-134, -24), never down the walls
    [[-290, -250], [-260, -170], [-248, -52]], [[-434, -90], [-300, -20], [-248, -52], [-180, -68], [-134, -24]], [[-134, -24], [-80, -14], [2, 30]],
    [[434.5, -90], [300, -40], [270, -24]], [[230, -320], [60, -230], [40, -150], [78, -53]], [[-330, 395], [-260, 340]],   // bunker tracks leave from the blockhouse doors; all end on another road or at a gate
  ],
  spawns: [{ side: 'W', x: -470, z: -10 }, { side: 'E', x: 470, z: -10 }],
};

// terrain height for the contours (m): low rolling forest, the mast hill, northern cliffs, the quarry
// bowl, the lake basin and the river valley
const g = (x, z, cx, cz, r) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
function h2(x, y) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = h2(xi, yi), b = h2(xi + 1, yi), c = h2(xi, yi + 1), d = h2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y) { let s = 0, a = .5, f = 1; for (let i = 0; i < 4; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= .5; } return s; }
function vn(x, z) { const s = Math.sin(x * .0137 + Math.sin(z * .0091) * 1.7) + Math.sin(z * .0113 - x * .0042 + 1.3) + .5 * Math.sin((x + z) * .031); return s; }
export function mapHeight(x, z) {
  let h = 12 + 4 * vn(x, z) + (fbm(x * .012 + 7, z * .012 + 3) - .5) * 9;   // rolling moraine: 5-15 m ridges and hollows
  h += 48 * g(x, z, -330, -330, 150) + 14 * g(x, z, 260, -360, 160);
  h += 30 / (1 + Math.exp((z + 440) / 18));                                  // northern cliffs
  const dq = Math.hypot(x + 200, z - 40);   // quarry: a flat floor 22 m down (r 60), walls cut in two benches (steep faces, a 4 m ledge), spoil rim
  if (dq < 92) { const t = Math.max(0, (dq - 60 + 2.5 * (vn(x * 1.7, z * 1.7) - .5)) / 32), sm = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
    h += -22 * (1 - .45 * sm(0, .3, t) - .55 * sm(.42, .78, t)); }
  h += 6 * g(dq, 0, 105, 0, 18);   // the spoil rim (everywhere: no step at the cut line)
  h -= 10 * g(x, z, -40, 255, 170);                                           // lake basin
  h -= 9 / (1 + Math.exp((455 - z) / 15));                                   // river valley
  return h;
}

// Catmull-Rom through the points (lake shore, streams): the paper map and the site plans share it
export function smoothPath(pts, steps = 8) {
  const o = []; for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < steps; k++) { const t = k / steps, t2 = t * t, t3 = t2 * t; o.push([0, 1].map(j => .5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3))); }
  } o.push(pts[pts.length - 1]); return o;
}
