// Site plans: the build instructions for each area of Blackpine (BRIEF 5b). Coordinates are metres
// local to the area centre given in mapdata.js (x east, z south), so every site drops into the one
// playable map unchanged. Real sizes: doors 2 m, storeys 3 m, logging-site and Soviet-era norms.
//   b: building / structure  {n, x, z, w, d, r (rad), f floors, h height, door: 'NSEW', k: style, note}
//   p: line  {n, k: road|track|fence|wire|rail|conveyor|sandbags|path|pier|under, pts}
//   o: point {n, k: loot|safe|key|gen|extract|spawn|lookout|cave|well|fire|mast|boat|barrier, x, z}
//   c: round {n, k: pile|tank|scar|pool|graves|pit, x, z, r}
export const SITES = {
  1: { ext: 260, items: [
    { t: 'p', k: 'fence', n: 'yard fence (2.2 m, chain-link)', pts: [[-112, -72], [-10, -72], [10, -72], [112, -72], [112, 72], [-112, 72], [-112, 8], [-112, -8], [-112, -72]] },
    { t: 'o', k: 'barrier', n: 'north gate', x: 0, z: -72 }, { t: 'o', k: 'barrier', n: 'west gate', x: -112, z: 0 },
    ...[-2.6, 0, 2.6].flatMap(o => [{ t: 'o', k: 'prop', n: '', x: o, z: -72.6, r: -Math.PI / 2, s: 2.4, glb: 'barrier' }, { t: 'o', k: 'prop', n: '', x: -111.4, z: o, r: 0, s: 2.4, glb: 'barrier' }]),   // jersey barriers across both gates (2.4 x 0.8 m)
    { t: 'b', n: 'Sawmill hall', x: -5, z: -30, w: 62, d: 22, f: 2, h: 10, door: 'SWE', note: 'saw line, steel mezzanine, loud metal floors' },
    { t: 'o', k: 'safe', n: 'office safe (mezzanine, NE corner)', x: 20, z: -36 },
    { t: 'b', n: 'Debarker shed', x: -62, z: -30, w: 20, d: 10, h: 7, door: 'EW' },
    { t: 'p', k: 'conveyor', n: 'log conveyor (raised 4 m)', pts: [[-52, -30], [-36, -30]] },
    { t: 'p', k: 'conveyor', n: 'chip conveyor (raised 6 to 10 m)', pts: [[26, -30], [63, -39.5]] },   // its head over the pile
    { t: 'c', k: 'pile', n: 'wood-chip pile (8 m high)', x: 64, z: -40, r: 9 },
    { t: 'b', n: 'Admin block', x: 70, z: 25, w: 18, d: 10, f: 2, h: 7, door: 'W', note: 'manager office: generator key' },
    { t: 'o', k: 'key', n: 'generator key', x: 74, z: 22 },
    { t: 'b', n: 'Generator shed', x: 92, z: -10, w: 6, d: 4, h: 3, door: 'W', note: 'diesel generator: powers the checkpoint gate' },
    { t: 'o', k: 'gen', n: 'generator', x: 92, z: -10 },
    { t: 'b', n: 'Drying kiln 1', x: 28, z: 15, w: 14, d: 8, h: 5, door: 'S' }, { t: 'b', n: 'Drying kiln 2', x: 46, z: 15, w: 14, d: 8, h: 5, door: 'S' },
    { t: 'b', n: 'Canteen', x: -82, z: 30, w: 15, d: 9, h: 4, door: 'E' },
    { t: 'o', k: 'loot', n: 'canteen stores', x: -86, z: 30 }, { t: 'o', k: 'loot', n: 'tool room', x: -30, z: -24 },
    { t: 'b', n: 'Log decks (6 rows, 2.5 m)', x: -25, z: 55, w: 60, d: 22, k: 'logs' },
    { t: 'p', k: 'rail', n: 'gantry crane rails', pts: [[-62, 42], [12, 42]] }, { t: 'p', k: 'rail', n: '', pts: [[-62, 68], [12, 68]] },
    { t: 'b', n: 'Gantry crane (25 m span, 12 m high)', x: -10, z: 55, w: 4, d: 30, h: 12, k: 'steel' },
    { t: 'p', k: 'rail', n: 'narrow-gauge siding', pts: [[-112, 2], [-40, 2], [40, -4], [112, -8]] },
    { t: 'c', k: 'tank', n: 'diesel tank', x: 86, z: 52, r: 2.5, s: 5, glb: 'dieseltank' },
  ] },
  2: { ext: 240, items: [
    { t: 'p', k: 'track', n: 'village street (dirt)', pts: [[-15, 112], [-5, 40], [0, 0], [8, -60], [12, -110]] },
    { t: 'b', n: 'Chapel', x: 28, z: -28, w: 18, d: 10, r: .1, h: 9, door: 'W', note: 'log chapel, nave W-E, altar E' },
    { t: 'b', n: 'Chapel tower (18 m, lookout)', x: 26, z: -42, w: 5, d: 5, r: .1, h: 18 },
    { t: 'o', k: 'lookout', n: 'belfry lookout', x: 26, z: -42 },
    { t: 'c', k: 'graves', n: 'graveyard', x: 58, z: -30, r: 14 },
    ...[[-25, -72, .08], [-28, -36, -.05], [-30, 4, .04], [-26, 44, -.08], [-22, 82, .06], [30, 14, -.04], [32, 54, .07], [28, 90, -.05], [46, -76, .12]].map(([x, z, r], i) =>
      [0, 4].includes(i) ? { t: 'b', n: 'Collapsed house', x, z, w: 15, d: 12, r, h: 5.4, door: 'E', glb: 'collapsed_house', s: 1.4, note: 'half-fallen two-room house (model in game)' }
        : ({ t: 'b', n: 'Log house', x, z, w: 7, d: 9, r, h: 6, door: x < 0 ? 'E' : 'W', note: [1, 7].includes(i) ? 'rotten log house, attic · cellar cache' : 'rotten log house, attic' })),
    ...[[-34, -36], [38, 90]].map(([x, z]) => ({ t: 'o', k: 'loot', n: 'cellar cache (hatch in the floor)', x, z })),
    ...[[-40, -72], [-42, 4], [42, 54], [-36, 82]].map(([x, z]) => ({ t: 'b', n: 'Shed', x, z, w: 3, d: 4, h: 2.5 })),
    { t: 'o', k: 'well', n: 'well', x: 4, z: 20, r: .4, glb: 'well' },   // stone well with a shingled roof and windlass (scan-textured model)
    { t: 'p', k: 'fence', n: 'garden fences', pts: [[-48, -82], [-48, -26], [-16, -26]] }, { t: 'p', k: 'fence', n: '', pts: [[18, 4], [50, 4], [50, 66], [18, 66]] },
  ] },
  3: { ext: 160, items: [
    { t: 'p', k: 'fence', n: 'compound fence', pts: [[-15, -15], [15, -15], [15, 15], [3, 15], [-3, 15], [-15, 15], [-15, -15]] },
    { t: 'o', k: 'mast', n: 'lattice radio mast (60 m)', x: 0, z: 0 },
    ...[0, 2.09, 4.19].map(a => ({ t: 'p', k: 'wire', n: a ? '' : 'guy wires to anchors (35 m)', pts: [[0, 0], [Math.sin(a) * 35, -Math.cos(a) * 35]] })),
    { t: 'b', n: 'Equipment hut', x: 8, z: 7, w: 6, d: 4, h: 3, door: 'W', note: 'radio racks, batteries' },
    { t: 'o', k: 'loot', n: 'radio parts', x: 9, z: 7 }, { t: 'o', k: 'gen', n: 'old generator', x: -9, z: 9 },
    { t: 'b', n: 'Ruined watchtower (8 m)', x: -28, z: -22, w: 3, d: 3, h: 8, k: 'steel' },
    { t: 'o', k: 'lookout', n: 'overwatch of the Timber Yard (SE)', x: -28, z: -22 },
    { t: 'p', k: 'track', n: 'track down to the quarry', pts: [[0, 15], [10, 60], [40, 80]] },
    { t: 'p', k: 'path', n: 'path north to Hilltop gate (150 m)', pts: [[0, -15], [-4, -78]] },
  ] },
  4: { ext: 90, items: [
    { t: 'b', n: 'Entrance blockhouse', x: 0, z: 0, w: 8, d: 6, h: 3, door: 'E', k: 'concrete', note: 'blast door, ramp 1 storey down' },
    { t: 'p', k: 'under', n: 'underground corridor (-4 m)', pts: [[0, 3], [0, 30]] },
    { t: 'b', n: 'Dormitory (underground)', x: -8, z: 14, w: 10, d: 6, k: 'under' },
    { t: 'b', n: 'Radio room (underground)', x: 7, z: 12, w: 6, d: 5, k: 'under' },
    { t: 'b', n: 'Armory (underground, flare cache)', x: 7, z: 22, w: 6, d: 5, k: 'under' },
    { t: 'b', n: 'Generator room (underground)', x: -7, z: 27, w: 8, d: 5, k: 'under' },
    { t: 'o', k: 'loot', n: 'military loot', x: 7, z: 22 },
    { t: 'o', k: 'extract', n: 'emergency hatch: Bunker W hatch (flare inside)', x: -20, z: -20 },
    { t: 'p', k: 'under', n: 'escape tunnel', pts: [[0, 30], [-20, 30], [-20, -20]] },
    { t: 'p', k: 'trench', n: 'fire trench (1.5 m deep, revetted)', pts: [[18, -10], [10, -16], [-4, -14], [-10, -6]] },
    { t: 'p', k: 'wire', n: 'barbed wire', pts: [[-30, -28], [28, -28], [30, 30]] },
    { t: 'o', k: 'spawn', n: 'west spawn group', x: -30, z: 60 },
  ] },
  5: { ext: 90, items: [
    { t: 'b', n: 'Entrance blockhouse', x: 0, z: 0, w: 8, d: 6, h: 3, door: 'W', k: 'concrete', note: 'blast door, ramp 1 storey down' },
    { t: 'p', k: 'under', n: 'underground corridor (-4 m)', pts: [[0, 3], [0, 30]] },
    { t: 'b', n: 'Dormitory (underground)', x: 8, z: 14, w: 10, d: 6, k: 'under' },
    { t: 'b', n: 'Radio room (underground)', x: -7, z: 12, w: 6, d: 5, k: 'under' },
    { t: 'b', n: 'Armory (underground, locked: bunker E key)', x: -7, z: 22, w: 6, d: 5, k: 'under' },
    { t: 'b', n: 'Generator room (underground)', x: 7, z: 27, w: 8, d: 5, k: 'under' },
    { t: 'o', k: 'loot', n: 'military loot', x: -7, z: 22 },
    { t: 'o', k: 'extract', n: 'emergency hatch: Bunker E hatch (key)', x: 20, z: -20 },
    { t: 'p', k: 'under', n: 'escape tunnel', pts: [[0, 30], [20, 30], [20, -20]] },
    { t: 'p', k: 'trench', n: 'fire trench (1.5 m deep, revetted)', pts: [[-18, -10], [-10, -16], [4, -14], [10, -6]] },
    { t: 'p', k: 'wire', n: 'barbed wire', pts: [[30, -28], [-28, -28], [-30, 30]] },
    { t: 'o', k: 'spawn', n: 'east spawn group', x: 30, z: 60 },
  ] },
  6: { ext: 220, items: [
    { t: 'c', k: 'pit', n: 'quarry rim (cliffs 20 m)', x: 0, z: 0, r: 92 },
    { t: 'c', k: 'pit', n: 'quarry floor (-22 m)', x: 0, z: 0, r: 60 },
    { t: 'p', k: 'road', n: 'haul ramp (9 %, a switchback down the east and south walls)', pts: [[66, -64], [78, -44], [85, -23], [87, -2], [84, 20], [75, 39], [62, 56], [46, 69], [27, 77], [7, 80], [-4, 74], [5, 68], [20, 63], [34, 55], [45, 43], [53, 30], [57, 16]] },
    // caves (caves.js): mouths at the foot of the upper face; pts = the passage, mouth first (first leg >= 8 m, straight)
    { t: 'o', k: 'cave', n: 'LAIR cave (55 m deep, the creature rests here)', x: -73.7, z: 6.5, pts: [[-73.7, 6.5], [-84, 8], [-110, 0], [-124, 18]], w: 4.4, h: 3.2 },
    { t: 'p', k: 'under', n: 'lair cave passage', pts: [[-73.7, 6.5], [-84, 8], [-110, 0], [-124, 18]] },
    { t: 'o', k: 'cave', n: 'small cave', x: -48.6, z: -56.9, pts: [[-48.6, -56.9], [-55, -64], [-60.3, -70]], w: 3, h: 2.4 },
    { t: 'o', k: 'cave', n: 'small cave', x: -26.5, z: 74.3, pts: [[-26.5, 74.3], [-30, 84], [-33.6, 91.2]], w: 3.2, h: 2.5 },
    { t: 'b', n: 'Rusted excavator', x: 8, z: 22, w: 3.1, d: 9, r: .6, h: 5, k: 'steel', glb: 'excavator', note: 'abandoned tracked excavator, CAT 323D (model in game)' },
    { t: 'b', n: 'Crusher hut', x: 28, z: -34, w: 8, d: 6, h: 6, door: 'S' },
    { t: 'p', k: 'conveyor', n: 'conveyor up to the rim', pts: [[28, -38], [52, -76]] },
    { t: 'b', n: 'Blast shelter (concrete)', x: -22, z: -52, w: 4, d: 3, h: 2.5, k: 'concrete', door: 'S' },
    { t: 'o', k: 'loot', n: 'good loot: shelter', x: -22, z: -52 }, { t: 'o', k: 'loot', n: 'crusher hut', x: 28, z: -34 },
    { t: 'c', k: 'pool', n: 'flooded sump', x: -10, z: 32, r: 10 },
  ] },
  7: { ext: 140, items: [
    ...[[-22, -18, .3], [-6, -26, -.2], [14, -20, .5], [20, 4, 1.4], [-26, 12, -.4], [10, 22, .1]].map(([x, z, r], i) =>
      ({ t: 'b', n: `Trailer ${i + 1}`, x, z, w: 10, d: 2.5, r, h: 3, door: 'S' })),
    ...[[-6, 0], [4, 8], [-14, 28], [32, -12]].map(([x, z], i) => ({ t: 'b', n: `Tent ${i + 1}`, x, z, w: 4, d: 3, h: 2, k: 'cloth' })),
    { t: 'o', k: 'fire', n: 'campfire', x: 0, z: 0, s: 1.1, glb: 'campfire' },
    { t: 'b', n: 'Camp lodge (log cabin)', x: 30, z: 25, w: 11, d: 21, h: 8.5, door: 'W', glb: 'forest_cabin', s: 1.15, note: 'foreman\'s cabin, enterable (model in game)' },
    { t: 'b', n: 'Outhouse', x: -38, z: -4, w: 1.2, d: 1.2, h: 2.2 },
    { t: 'c', k: 'pile', n: 'firewood stack', x: 18, z: 36, r: 3 },
    ...[0, 1, 2, 3, 4].flatMap(i => [0, 1].filter(t => !t || i < 4).map(t => ({ t: 'o', k: 'prop', n: '', x: 15.6 + i * .6 + t * .3, z: 36 + (i % 2) * .04, r: (i + t) % 2 ? Math.PI : 0, glb: 'firewood', lift: t * .42 }))),   // a woodpile of split logs, two tiers (photogrammetry scan)
    ...[[16.6, 36, .1], [17.5, 36.2, -.05], [18.4, 35.9, .12], [17.1, 36.1, 3.1, .52]].map(([x, z, r, y]) => ({ t: 'o', k: 'prop', n: '', x, z, r, s: 1.35, glb: 'logpile', lift: y || 0 })),   // split rounds stacked by the lodge
    { t: 'o', k: 'loot', n: 'low-value loot (trailers, tents)', x: -6, z: -26 },
    { t: 'p', k: 'road', n: 'logging road west (Logging road extract 120 m)', pts: [[50, -30], [10, -42], [-45, -38], [-120, 30]] },
  ] },
  8: { ext: 560, items: [
    { t: 'b', n: 'Fishing hut', x: -160, z: -86, w: 5, d: 4, h: 3, door: 'S' },
    { t: 'o', k: 'loot', n: 'fishing hut', x: -160, z: -86 },
    { t: 'p', k: 'pier', n: 'boat dock pier (30 m)', pts: [[140, -55], [140, -25]] },
    { t: 'b', n: 'Boathouse', x: 158, z: -66, w: 10, d: 6, h: 4, door: 'W' },
    { t: 'o', k: 'boat', n: 'rowing boat tied at the pier end', x: 142.3, z: -28, s: 4.2, float: .22, glb: 'boat' },
    { t: 'p', k: 'path', n: 'shore path', pts: [[-284, -24], [-232, -60], [-160, -78], [-80, -84], [0, -74], [80, -64], [120, -72], [175, -58], [215, -30]] },
  ] },
  9: { ext: 200, items: [
    { t: 'p', k: 'road', n: 'road east from the loop (Roadblock extract 120 m)', pts: [[-20, -20], [60, 10], [120, 22]] },
    { t: 'o', k: 'barrier', n: 'road barrier', x: 60, z: 10 },
    ...[-1.3, 1.3].map(o => ({ t: 'o', k: 'prop', n: '', x: 60 - .35 * o, z: 10 + .94 * o, r: .36, s: 2.4, glb: 'barrier' })),
    { t: 'b', n: 'Guard booth', x: 56, z: 0, w: 3, d: 3, h: 2.6, door: 'S' },
    { t: 'p', k: 'sandbags', n: 'sandbag walls (1.2 m)', pts: [[48, -12], [70, -14]] }, { t: 'p', k: 'sandbags', n: '', pts: [[48, 24], [70, 26]] },
    { t: 'b', n: 'Watchtower (6 m)', x: -32, z: -34, w: 3, d: 3, h: 6, k: 'steel' },
    { t: 'o', k: 'lookout', n: 'tower', x: -32, z: -34 },
    { t: 'b', n: 'Command tent', x: -20, z: 30, w: 10, d: 6, h: 3, k: 'cloth', door: 'N' },
    { t: 'o', k: 'loot', n: 'command tent: maps, notes', x: -20, z: 30 },
    ...[0, 1, 2].flatMap(row => [0, 1, 2, 3].flatMap(col => [-3.05, 3.05].map((dz, e) => ({ t: 'b', n: row + col + e ? '' : 'Container yard (24 x 20 ft)', x: 14 + col * 3.4, z: 40 + row * 13 + dz,
      w: 6.06, d: 2.44, r: Math.PI / 2, h: 2.59, k: 'steel', glb: 'container' })))),   // 20 ft ISO containers, two end to end per row
    { t: 'o', k: 'loot', n: 'containers', x: 20, z: 52 },
    { t: 'p', k: 'path', n: 'to Checkpoint gate (power extract, 120 m S)', pts: [[40, 70], [90, 120]] },
  ] },
  10: { ext: 140, items: [
    { t: 'c', k: 'scar', n: 'burn scar', x: 0, z: 0, r: 30 },
    // the burnt An-12 (a model in five pieces, tools/make_an12_wreck.mjs) strewn along its path from the SW: tail torn
    // off first, the right wing ripped away, the hold with the left wing beside it, the cockpit slid on furthest
    { t: 'b', n: 'Tail section', x: -13, z: -9, w: 11.6, d: 11.7, r: 3.47, h: 8.4, k: 'steel', glb: 'an12_tail' },
    { t: 'b', n: 'Wing (torn off)', x: -10, z: 18, w: 7.7, d: 12.9, r: 4.97, h: 4.5, k: 'steel', glb: 'an12_wingR' },
    { t: 'b', n: 'Mid fuselage (cargo hold)', x: 2, z: 2, w: 15.3, d: 6.3, r: 3.77, h: 4.6, k: 'steel', glb: 'an12_mid' },
    { t: 'b', n: 'Wing (attached)', x: 8.8, z: -7.4, w: 7.7, d: 16.7, r: 3.77, h: 4.2, k: 'steel', glb: 'an12_wingL' },
    { t: 'b', n: 'Nose section', x: 17, z: 13, w: 8.9, d: 3.9, r: 4.12, h: 4.3, k: 'steel', glb: 'an12_nose' },
    { t: 'o', k: 'loot', n: 'marked military crate (thrown out of the hold)', x: -5.5, z: -3.3 },
    { t: 'p', k: 'track', n: 'snapped trees (approach path of the crash)', pts: [[-60, -40], [-30, -18]] },
    // debris from the same airframe: cargo doors, the outer right wing tip, both main gear legs
    { n: 'Cargo door (torn off)', x: 24, z: -2, glb: 'an12_doors', r: .6 },
    { n: 'Wing tip', x: -24, z: 26, glb: 'an12_tipR', r: 2.1 },
    { n: 'Main gear (aft)', x: 36, z: 10, glb: 'an12_gearA', r: -.9 },
    { n: 'Main gear (fwd)', x: -34, z: -4, glb: 'an12_gearD', r: 1.7 },
  ] },
  11: { ext: 230, items: [
    // the gravel loop is the main street (from the north-west bend south to the checkpoint)
    { t: 'p', k: 'road', n: 'main street (the gravel loop)', pts: [[-115, -205], [-25, -35], [-5, 135]] },
    ...[['A', 25, -55, 50], ['B', 57, -55, 50], ['C', 25, 15, 50], ['D', 57, 15, 50]].map(([b, x, z, d]) => ({ t: 'b', n: `Panel block ${b} (5 storeys)`, x, z, w: 12, d, f: 5, h: 15, door: 'W', note: '4 stairwells, flats with loot, flat roof' })),
    { t: 'o', k: 'lookout', n: 'block B roof: watches the checkpoint', x: 57, z: -70 },
    { t: 'c', k: 'pile', n: 'courtyard playground', x: 41, z: -55, r: 5, s: 7, glb: 'swings' },
    { t: 'b', n: 'School (3 storeys)', x: 35, z: 75, w: 34, d: 14, f: 3, h: 11, door: 'NW', note: 'classrooms, gym, medical room' },
    { t: 'o', k: 'loot', n: 'school medical room', x: 46, z: 72 },
    { t: 'b', n: 'General store (brick)', x: -50, z: 15, w: 18, d: 12, h: 4, door: 'E', note: 'shop floor, pharmacy counter, stockroom' },
    { t: 'o', k: 'loot', n: 'store and pharmacy', x: -54, z: 15 },
    { t: 'b', n: 'Fuel station canopy', x: -50, z: -15, w: 12, d: 8, h: 5, k: 'steel', note: 'two pumps under it' },
    { t: 'b', n: 'Fuel station kiosk', x: -62, z: -15, w: 5, d: 4, h: 3, door: 'E' },
    { t: 'c', k: 'tank', n: 'underground fuel tank lid', x: -42, z: -4, r: .5, glb: 'tanklid', lift: .03, tilt: true },
    { t: 'b', n: 'Bus shelter', x: -12, z: 0, w: 4, d: 1.5, h: 2.4, k: 'concrete' },
    { t: 'b', n: 'Boiler house', x: -62, z: 45, w: 18, d: 12, h: 8, door: 'E', note: 'coal boilers, heats the whole town' },
    { t: 'o', k: 'mast', n: 'brick chimney (40 m, outside ladder: sniper perch, landmark)', x: -76, z: 45 },
    { t: 'p', k: 'conveyor', n: 'heating pipes on stilts (arch over the street)', pts: [[-53, 45], [-20, 40], [19, 30], [19, -30]] },
    { t: 'b', n: 'Garage row (8 bays)', x: 80, z: -10, w: 6, d: 24, h: 2.6, door: 'W' },
    { t: 'p', k: 'rail', n: 'narrow-gauge line from the Timber Yard', pts: [[-135, -110], [-99.1, -74.6]] },   // ends on the shed's own rails, 6 m out of its door
    { t: 'b', n: 'Engine shed (depot)', x: -84, z: -60, w: 10, d: 30, r: 2.3416, h: 7, door: 'S', note: 'narrow-gauge locomotive, workshop' },
    { t: 'b', n: 'Shunting locomotive', x: -85.43, z: -61.39, w: 2.6, d: 11.2, r: 2.3416, h: 3.8, k: 'steel', glb: 'shunter', note: 'centre-cab diesel shunter on the 750 mm depot track (model in game)' },   // 2 m in from the shed centre, on its rails
    { t: 'b', n: 'Station hut', x: -60, z: -48, w: 8, d: 6, h: 3.5, door: 'W' },
    { t: 'o', k: 'loot', n: 'depot office', x: -60, z: -48 },
  ] },
};

// landmarks in the forest between the sites (world coordinates): something to find and to fix your place by on
// the paper map. Every piece is a photo-scanned model (ASSETS.md). items: glb, offset from the spot, scale, yaw, lift
export const LANDMARKS = [
  // glacial erratics: a lone boulder the size of a car, mossy stones round it (the moraine country left them)
  ...[[-50, -50, .4], [390, -230, 2.1], [-390, 0, 4.2]].map(([x, z, r]) => ({ k: 'boulder', n: 'erratic boulder', x, z, r, clear: 5,
    items: [{ glb: 'boulder', dx: 0, dz: 0, s: 3, r, lift: -.35 }, { glb: 'mossrocks', dx: 3.5 * Math.cos(r), dz: 3.5 * Math.sin(r), s: .45, r: r + 1, lift: -.1 }] })),
  // hunters' fire: a ring of stones, two stumps to sit on, an old drum
  ...[[130, 320, 1.1], [-80, -390, 3.6]].map(([x, z, r]) => ({ k: 'fire', n: "hunters' fire", x, z, r, clear: 6,
    items: [{ glb: 'firepit', dx: 0, dz: 0, s: 1 }, { glb: 'stump', dx: 1.7 * Math.cos(r), dz: 1.7 * Math.sin(r), s: .75, r }, { glb: 'stump', dx: 1.6 * Math.cos(r + 2.3), dz: 1.6 * Math.sin(r + 2.3), s: .7, r: r + 2 },
      { glb: 'barrel', dx: 2.8 * Math.cos(r - 1.4), dz: 2.8 * Math.sin(r - 1.4), s: 1, r }] })),
  // dumped by a logging track: worn tyres, drums, a spare culvert pipe
  ...[[-260, -190, .3], [240, -140, 2.5], [-210, 340, 5.1]].map(([x, z, r]) => ({ k: 'dump', n: 'dumped tyres and drums', x, z, r, clear: 6,
    items: [{ glb: 'culvert', dx: 0, dz: 0, s: .55, r, lift: .58 },
      ...[[2.2, .4, 0], [2.5, -.3, 1.4], [-2.4, .9, .6], [1.8, 2.1, 2.2]].map(([u, v, a]) => ({ glb: 'tyre', dx: u * Math.cos(r) - v * Math.sin(r), dz: u * Math.sin(r) + v * Math.cos(r), s: 1, r: r + a, rx: Math.PI / 2, lift: .13 })),
      ...[[-1.6, -1.8, 0], [-2.3, -1.2, 1]].map(([u, v, a]) => ({ glb: 'barrel', dx: u * Math.cos(r) - v * Math.sin(r), dz: u * Math.sin(r) + v * Math.cos(r), s: 1, r: r + a }))] })),
];
