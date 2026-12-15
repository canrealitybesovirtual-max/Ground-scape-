// Items found in a raid (BRIEF 5, step 7): real objects of the late-Soviet logging region, real sizes and
// weights. w x h = grid cells (one cell ~ a pocket), kg = mass, v = trade value (roubles), carry = too big for
// any bag (a generator, a bundle of boards, an iron sheet, a work light, a jerrycan): one at a time, in both hands; n = count for
// stacks / rounds / charge. Loot pools are rolled from the raid seed, so every client rolls the same crates.

export const ITEMS = {
  // ammunition
  mag9: { n: 'P38 magazine', s: 'P38 mag', w: 1, h: 2, kg: .12, v: 900, k: 'mag', cap: 8, per: .012 },
  ammo9: { n: '9x19 rounds', s: '9x19', w: 1, h: 1, kg: 0, v: 40, k: 'ammo9', stack: 32, per: .012 },
  clip762: { n: '7.62x54R stripper clip', s: '7.62 clip', w: 1, h: 1, kg: .02, v: 650, k: 'clip', cap: 5, per: .022 },
  ammo762: { n: '7.62x54R rounds', s: '7.62x54R', w: 1, h: 1, kg: 0, v: 120, k: 'ammo762', stack: 20, per: .022 },
  // light and signals
  battery: { n: 'CR123 cells (pair)', s: 'CR123 cells', w: 1, h: 1, kg: .034, v: 1600, k: 'battery' },
  flare: { n: 'Green signal flare', s: 'Green flare', w: 1, h: 2, kg: .25, v: 9000, k: 'flare' },
  // medicine
  dressing: { n: 'Field dressing', s: 'Dressing', w: 1, h: 1, kg: .05, v: 2200, k: 'med' },
  tourniquet: { n: 'Tourniquet', s: 'Tourni- quet', w: 1, h: 1, kg: .09, v: 4500, k: 'med' },
  splint: { n: 'Splint', s: 'Splint', w: 1, h: 2, kg: .15, v: 3800, k: 'med' },
  analgin: { n: 'Analgin tablets', s: 'Analgin', w: 1, h: 1, kg: .02, v: 1900, k: 'med' },
  ai2: { n: 'AI-2 first-aid kit', s: 'AI-2 kit', w: 1, h: 1, kg: .13, v: 8500, k: 'med' },
  // keys and paper
  keyGen: { n: 'Key: yard generator shed', s: 'Key gen shed', w: 1, h: 1, kg: .02, v: 15000, k: 'key' },
  keySafe: { n: 'Key: office safe', s: 'Key office safe', w: 1, h: 1, kg: .02, v: 22000, k: 'key' },
  keyBunkerE: { n: 'Key: bunker E', s: 'Key bunker E', w: 1, h: 1, kg: .03, v: 30000, k: 'key' },
  roubles: { n: 'Bundle of roubles', s: 'Roubles', w: 1, h: 1, kg: .1, v: 10000, k: 'money' },
  // food and trade goods
  tushonka: { n: 'Tushonka (canned beef)', s: 'Tushonka', w: 1, h: 1, kg: .45, v: 3200, k: 'food' },
  water: { n: 'Water flask', s: 'Water flask', w: 1, h: 2, kg: .9, v: 2600, k: 'food' },
  vodka: { n: 'Bottle of vodka', s: 'Vodka', w: 1, h: 2, kg: .9, v: 7800, k: 'loot' },
  cigs: { n: 'Pack of papirosy', s: 'Papirosy', w: 1, h: 1, kg: .03, v: 1400, k: 'loot' },
  matches: { n: 'Box of matches', s: 'Matches', w: 1, h: 1, kg: .005, v: 600, k: 'loot', stack: 50, per: .0002 },
  watch: { n: 'Pocket watch', s: 'Pocket watch', w: 1, h: 1, kg: .09, v: 14000, k: 'loot' },
  chain: { n: 'Gold chain', s: 'Gold chain', w: 1, h: 1, kg: .02, v: 32000, k: 'loot' },
  medal: { n: 'Labour medal', s: 'Labour medal', w: 1, h: 1, kg: .03, v: 11000, k: 'loot' },
  radio: { n: 'Radio valves and parts', w: 2, h: 1, kg: .6, v: 9500, k: 'loot' },
  tools: { n: 'Pliers and screwdrivers', w: 2, h: 1, kg: .8, v: 4200, k: 'loot' },
  docs: { n: 'Military documents', w: 2, h: 1, kg: .2, v: 38000, k: 'loot' },
  binocs: { n: 'Binoculars (BPC 8x30)', w: 2, h: 1, kg: .7, v: 21000, k: 'loot' },
  fuel: { n: 'Petrol can (10 l)', w: 2, h: 3, kg: 1.6, per: .74, full: 10, v: 6000, k: 'loot' },   // petrol is 0.74 kg a litre
  diesel: { n: 'Diesel jerrycan (20 l)', s: 'Diesel can', w: 2, h: 3, kg: 3.6, per: .84, full: 20, v: 9500, k: 'loot', carry: 1 },   // diesel 0.84 kg a litre; a steel 20 l can weighs 3.6 kg empty
  kerosene: { n: 'Kerosene (1 l bottle)', s: 'Kerosene', w: 1, h: 2, kg: .1, per: .8, full: 1, v: 900, k: 'loot' },
  // building (src/build.js): a hammer to build with, boards and nails to build from, a padlock for a door
  hammer: { n: 'Claw hammer', s: 'Hammer', w: 1, h: 2, kg: .7, v: 3500, k: 'tool' },
  boards: { n: 'Boards (3 x 2 m, pine)', s: 'Boards', w: 1, h: 4, kg: 12, v: 2400, k: 'build', carry: 1 },
  nails: { n: 'Box of nails (1 kg)', s: 'Nails', w: 1, h: 1, kg: 1, v: 900, k: 'build' },
  sheet: { n: 'Corrugated iron sheet (1 x 2 m)', s: 'Iron sheet', w: 2, h: 3, kg: 8.5, v: 1800, k: 'build', carry: 1 },
  padlock: { n: 'Padlock with key', s: 'Padlock', w: 1, h: 1, kg: .3, v: 6000, k: 'build' },
  // things to place (src/things.js): a generator, lamps on cables, a lantern
  generator: { n: 'Petrol generator (2.8 kW)', s: 'Generator', w: 3, h: 3, kg: 38, per: .74, v: 48000, k: 'place', carry: 1 },
  worklight: { n: 'Halogen work light (500 W)', s: 'Work light', w: 2, h: 4, kg: 4.5, v: 7000, k: 'place', carry: 1 },
  walllamp: { n: 'Bulkhead wall lamp (60 W)', s: 'Wall lamp', w: 2, h: 2, kg: 1.3, v: 3500, k: 'place' },
  lantern: { n: 'Kerosene hurricane lantern', s: 'Lantern', w: 2, h: 2, kg: 1, v: 4000, k: 'place' },
  cable: { n: 'Extension cable (20 m)', s: 'Cable', w: 2, h: 2, kg: 2.4, v: 2600, k: 'place' },
  saw: { n: 'Chainsaw chain', s: 'Saw chain', w: 1, h: 1, kg: .45, v: 5200, k: 'loot' },
};

// loot pools: [item id, weight]; containers draw 1-cap items from their pool
export const POOLS = {
  low: [['boards', 4], ['nails', 4], ['sheet', 2], ['hammer', 1], ['tushonka', 6], ['water', 4], ['cigs', 6], ['matches', 5], ['vodka', 3], ['tools', 3], ['ammo9', 4], ['battery', 3], ['dressing', 3], ['saw', 3], ['fuel', 1], ['roubles', 1], ['walllamp', 2], ['lantern', 2], ['cable', 3], ['kerosene', 3]],
  mid: [['boards', 2], ['nails', 3], ['sheet', 1], ['padlock', 2], ['hammer', 1], ['ammo9', 5], ['mag9', 3], ['ammo762', 4], ['clip762', 3], ['battery', 4], ['dressing', 4], ['analgin', 3], ['vodka', 3], ['watch', 2], ['medal', 2], ['radio', 3], ['roubles', 3], ['flare', 1], ['keySafe', 1], ['generator', 1], ['worklight', 2], ['walllamp', 2], ['cable', 2], ['fuel', 2], ['diesel', 1]],
  med: [['dressing', 6], ['tourniquet', 4], ['splint', 3], ['analgin', 5], ['ai2', 3], ['water', 2]],
  mil: [['ammo762', 6], ['clip762', 5], ['mag9', 3], ['ammo9', 4], ['flare', 3], ['tourniquet', 2], ['ai2', 2], ['binocs', 2], ['docs', 2], ['keyBunkerE', 1], ['battery', 3]],
  high: [['chain', 3], ['docs', 3], ['watch', 3], ['roubles', 4], ['keyBunkerE', 2], ['flare', 2], ['binocs', 2], ['medal', 2]],
};
export const BOXES = {   // container kinds: grid size, pool, items, search seconds per item, the sound of searching
  crate: { n: 'Wooden crate', w: 4, h: 3, pool: 'mid', min: 1, max: 4, s: .7 },
  bag: { n: 'Duffel bag', w: 4, h: 2, pool: 'low', min: 1, max: 3, s: .5 },
  cabinet: { n: 'Cabinet', w: 3, h: 4, pool: 'mid', min: 1, max: 4, s: .6 },
  medbox: { n: 'Medicine cabinet', w: 3, h: 3, pool: 'med', min: 2, max: 4, s: .6 },
  milbox: { n: 'Military crate', w: 5, h: 3, pool: 'mil', min: 2, max: 5, s: .8 },
  safe: { n: 'Safe', w: 3, h: 3, pool: 'high', min: 2, max: 4, s: 1, key: 'keySafe' },
  armory: { n: 'Armory rack', w: 5, h: 4, pool: 'mil', min: 3, max: 6, s: .8, key: 'keyBunkerE' },
  pile: { n: 'Dropped items', w: 6, h: 6, s: .2 },
  body: { n: 'Body', w: 6, h: 7, s: .9 },
};

export const itemKg = it => { const I = ITEMS[it.id]; return I.kg + (I.per || 0) * (it.n ?? I.full ?? 0); };   // what is in it weighs too
export const itemV = it => { const I = ITEMS[it.id]; return I.stack ? Math.round(I.v * (it.n || 0) / I.stack) : I.v; };
export const itemLabel = it => { const I = ITEMS[it.id]; return I.cap || I.stack ? `${I.n} (${it.n})` : I.k === 'battery' ? `${I.n} ${Math.round(it.n ?? 100)}%` : it.id === 'fuel' || it.id === 'kerosene' || it.id === 'diesel' ? `${I.s || 'Petrol can'} (${(it.n ?? I.full).toFixed(2)} l)` : it.id === 'generator' ? `${I.n}, ${(it.n ?? 0).toFixed(1)} l in the tank` : it.id === 'lantern' ? `${I.n}, ${(it.n ?? 16).toFixed(1)} h of kerosene` : I.n; };

// seeded random (mulberry32)
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pick = (pool, r) => { let s = 0; for (const [, w] of pool) s += w; let x = r() * s; for (const [id, w] of pool) if ((x -= w) <= 0) return id; return pool[0][0]; };
export function rollBox(kind, r, pool = BOXES[kind].pool) {
  const B = BOXES[kind], out = []; if (!pool) return out;
  const n = B.min + Math.floor(r() * (B.max - B.min + 1));
  for (let i = 0; i < n; i++) {
    let id = pick(POOLS[pool], r); for (let k = 0; k < 8 && (ITEMS[id].w > B.w || ITEMS[id].h > B.h); k++) id = pick(POOLS[pool], r);   // only what fits in it
    const I = ITEMS[id]; if (I.w > B.w || I.h > B.h) continue;
    out.push({ id, n: I.stack ? Math.ceil(I.stack * (.3 + .7 * r())) : I.cap ? Math.floor(r() * (I.cap + 1)) : I.k === 'battery' ? 60 + Math.round(r() * 40) : undefined });
  }
  return out;
}

// first-fit grid placement: items get x, y in a w x h grid (null = no room)
export function place(items, w, h, it) {
  const I = ITEMS[it.id], occ = new Uint8Array(w * h);
  for (const o of items) { if (o === it || o.x == null) continue; const J = ITEMS[o.id]; for (let y = 0; y < J.h; y++) for (let x = 0; x < J.w; x++) occ[(o.y + y) * w + o.x + x] = 1; }
  for (let y = 0; y + I.h <= h; y++) for (let x = 0; x + I.w <= w; x++) {
    let ok = true; for (let yy = 0; yy < I.h && ok; yy++) for (let xx = 0; xx < I.w; xx++) if (occ[(y + yy) * w + x + xx]) { ok = false; break; }
    if (ok) { it.x = x; it.y = y; return true; }
  }
  return false;
}
// what a fresh body wakes up with: one magazine and a dressing (the flashlight carries half-used cells)
export const KIT = () => [{ id: 'mag9', n: 8 }, { id: 'dressing' }];
