// Perception: what a listener hears, what an observer sees, which way the wind blows and what a nose
// smells. The creature (step 6) and every player read the same functions. Numbers from BRIEF.md 2b.
// Zero allocations per frame: events and scent crumbs live in fixed ring buffers.

// ---- sound: base audible range at night, open ground (m), and its source level for propagation
export const SOUND = {
  crouch: 15, walk: 40, run: 80,          // one person's footsteps; running doubles, creeping is near silent
  click: 8,                               // flashlight switch
  speech: 150, metal: 300, load: 500, scream: 1500, shot: 2500, auto: 3500,
  rifle: 4000,                            // 7.62x54R: louder and lower than a pistol
  supp: 600, rifleSup: 1000,              // suppressed: both rounds are supersonic, so their crack still carries
  loot: 45, gen: 600, flare: 350,         // rummaging a crate; a diesel generator running; a signal flare's launch
};
export const KINDS = Object.keys(SOUND);
const FOLIAGE_DB = .06, FOLIAGE_MAX = 8;   // forest excess attenuation, dB/m beyond the first 10 m; ISO 9613-2 counts at most ~200 m of foliage, low-frequency bangs carry on
const WALL_DB = 15;       // one wall / floor between source and listener

// ---- weather (src/weather.js): rain 0..1 masks sounds and washes scent away; vis = fog visibility (m)
export const WEATHER = { rain: 0, vis: 140, wet: 0 };

// ---- wind: a slow random walk of direction and mean speed, with gusts (night forest: 1-6 m/s)
export const WIND = { dir: 2.1, mean: 2.5, speed: 2.5, x: 0, z: 0, gust: 0, t: 0 };
let gTarget = 0, gTimer = 0, seed = 0x9e3779b9;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
export function windTick(dt) {
  WIND.t += dt;
  WIND.dir += (rnd() - .5) * .04 * dt * 10;                               // veers a few degrees a minute
  WIND.mean += ((1.5 + 3 * Math.sin(WIND.t / 170) ** 2) - WIND.mean) * dt * .02;
  if ((gTimer -= dt) <= 0) { gTimer = 4 + rnd() * 14; gTarget = rnd() < .45 ? rnd() * 1.4 : 0; }  // a gust every few seconds
  WIND.gust += (gTarget - WIND.gust) * (1 - Math.exp(-dt * (gTarget > WIND.gust ? 1.2 : .35)));
  WIND.speed = WIND.mean * (1 + WIND.gust);
  WIND.x = Math.sin(WIND.dir) * WIND.speed; WIND.z = Math.cos(WIND.dir) * WIND.speed;   // the way the air moves
}

// Sound margin in dB at a listener: > 0 heard. Spherical spreading against the base range, foliage
// excess attenuation, wind refraction (downwind carries, upwind casts a shadow zone), walls.
export function hearMargin(kind, sx, sz, lx, lz, walls = 0) {
  const R = SOUND[kind], dx = lx - sx, dz = lz - sz, d = Math.max(1, Math.hypot(dx, dz));
  let db = 20 * Math.log10(R / d) - Math.min(FOLIAGE_MAX, FOLIAGE_DB * Math.max(0, d - 10)) - WALL_DB * walls - 16 * WEATHER.rain;   // heavy rain raises the night's background ~16 dB
  if (WIND.speed > .1 && d > 20) db += 6 * Math.min(1, WIND.speed / 5) * (dx * WIND.x + dz * WIND.z) / (d * WIND.speed) * Math.min(1, d / 100);
  return db;
}

// ---- light: the distance at which a target is visible to a dark-adapted observer (m)
// Fog visibility V is where a large dark object vanishes; point lights carry ~3 V (Allard's law),
// a dimly moonlit person ~0.35 V; moving draws the eye, crouching shrinks the outline.
export function seenRange(t, vis, ox, oz) {
  let r = .35 * vis * (t.crouch ? .6 : 1) * (t.speed > .3 ? 1.3 : 1);
  if (t.flash) {
    const dx = ox - t.x, dz = oz - t.z, d = Math.hypot(dx, dz) || 1;
    const toward = (dx * Math.sin(t.yaw) * -1 + dz * Math.cos(t.yaw) * -1) / d;   // beam pointing at the observer
    r = Math.max(r, vis * (toward > .9 ? 3 : 1.6));                               // the lens itself / the lit fog and ground
  }
  return r;
}
// line of sight through trunks: true if a trunk circle sits on the segment
export function trunkBlocked(colliders, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
  for (const c of colliders) {
    const t = ((c.x - ax) * dx + (c.z - az) * dz) / L2; if (t <= 0 || t >= 1) continue;
    const px = ax + dx * t - c.x, pz = az + dz * t - c.z; if (px * px + pz * pz < c.r * c.r) return true;
  }
  return false;
}

// ---- events (heard sounds) and scent crumbs, fixed rings
const EV_N = 64, CR_N = 1024, HALF_LIFE = 600, CRUMB_STEP = 2;
export const EVENTS = Array.from({ length: EV_N }, () => ({ kind: '', x: 0, y: 0, z: 0, t: -1e9, who: -1 }));
let evI = 0;
export function emit(kind, x, y, z, t, who) { const e = EVENTS[evI]; evI = (evI + 1) % EV_N; e.kind = kind; e.x = x; e.y = y; e.z = z; e.t = t; e.who = who; return e; }
export const CRUMBS = Array.from({ length: CR_N }, () => ({ x: 0, z: 0, t: -1e9, who: -1 }));
let crI = 0;
const lastCrumb = new Map();
export function trail(who, x, z, t) {   // every 2 m of travel a body leaves scent on the ground and air
  const l = lastCrumb.get(who); if (l && (x - l[0]) ** 2 + (z - l[1]) ** 2 < CRUMB_STEP * CRUMB_STEP) return;
  if (l) { l[0] = x; l[1] = z; } else lastCrumb.set(who, [x, z]);
  const c = CRUMBS[crI]; crI = (crI + 1) % CR_N; c.x = x; c.z = z; c.t = t; c.who = who;
}
export function forget(who) { lastCrumb.delete(who); }
// Scent concentration at a nose (0..1): each crumb is a source decaying with a 10 min half-life; its
// plume drifts downwind and spreads (Gaussian, sigma grows with distance), so a nose smells only
// what is upwind of it. Returns the strongest crumb's value; S.who / S.x / S.z say whose and where.
export const S = { v: 0, who: -1, x: 0, z: 0 };
export function smell(nx, nz, t) {
  S.v = 0; S.who = -1;
  const ws = Math.max(.3, WIND.speed), ux = WIND.x / ws, uz = WIND.z / ws;
  for (const c of CRUMBS) {
    const age = t - c.t; if (age < 0 || age > HALF_LIFE * 4) continue;
    const dx = nx - c.x, dz = nz - c.z, a = dx * ux + dz * uz;            // along the wind (downwind > 0)
    if (a < -3 || a > 220) continue;
    const cr = dx * uz - dz * ux, sig = 1.5 + .18 * Math.max(0, a);
    const v = Math.exp(-age / HALF_LIFE * Math.LN2 * (1 + 3 * WEATHER.rain)) * Math.exp(-cr * cr / (2 * sig * sig)) / (1 + Math.max(0, a) / 40);
    if (v > S.v) { S.v = v; S.who = c.who; S.x = c.x; S.z = c.z; }
  }
  return S.v;
}
