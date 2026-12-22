// The player's body (BRIEF step 6): stamina, heart rate, breathing, carried weight, wounds and blood.
// Real figures, lightly game-tuned: resting pulse ~62, sprinting drives it past 160; a light bleed loses
// ~3 ml/s, an arterial bleed ~35 ml/s; losing 2 of 5 litres (class IV haemorrhage) kills.
// Damage scales with the round's energy at impact (9x19 ~450 J -> ~55, 7.62x54R ~3300 J -> ~150).

export const PARTS = ['head', 'thorax', 'stomach', 'armL', 'armR', 'legL', 'legR'];
const MAXHP = { head: 35, thorax: 85, stomach: 70, armL: 60, armR: 60, legL: 65, legR: 65 };
const BLOOD = 5000, BLOOD_DEAD = 3000, LIGHT = 3, HEAVY = 35;
export const KIT_KG = 6.5;   // clothes, boots, empty pack and rig, flashlight, knife

export function makeBody() {
  const B = { onBeat: null, onDeath: null };
  B.reset = () => {
    Object.assign(B, { stamina: 1, hr: 64, beatPh: 0, breathPh: 0, breathDepth: .25, breathRate: .22, blood: BLOOD, bleeds: [],
      holdT: 0, held: false, gasp: 0, dead: false, armFat: 0, painOff: 0, splint: false, hp: { ...MAXHP } });
  };
  B.reset();
  B.save = () => ({ hp: { ...B.hp }, blood: B.blood, bleeds: B.bleeds.map(b => ({ ...b })), stamina: B.stamina });
  B.load = d => { B.reset(); if (!d) return; Object.assign(B.hp, d.hp); B.blood = d.blood; B.bleeds = d.bleeds || []; B.stamina = d.stamina ?? 1; };
  const frac = p => Math.max(0, B.hp[p]) / MAXHP[p];
  B.legs = () => Math.min(frac('legL'), frac('legR'));
  B.arms = () => Math.min(frac('armL'), frac('armR'));
  B.bloodFrac = () => (B.blood - BLOOD_DEAD) / (BLOOD - BLOOD_DEAD);
  // run speed and whether running is possible: weight, stamina, legs
  B.speedK = load => (B.splint ? .35 : B.legs() <= 0 ? .55 : 1 - .3 * (1 - B.legs())) * Math.max(.15, 1 - Math.max(0, load - 15) * .012);   // a splinted leg barely bears weight; never below a crawl
  B.canRun = () => B.stamina > .04 && B.legs() > 0 && !B.splint && B.bloodFrac() > .35;

  // s: { gait 'idle'|'crouch'|'walk'|'run', load kg, aiming 0..1, gunKg, hold (wants to hold breath) }
  B.tick = (dt, s) => {
    if (B.dead) return;
    const e = s.gait === 'run' ? 1 : s.gait === 'walk' ? .3 : s.gait === 'crouch' ? .25 : 0, over = Math.max(0, s.load - 10) / 25;
    // stamina: a jog (3.5 m/s) is held a few minutes unloaded, far less under a heavy pack; rest refills it
    if (s.gait === 'run') B.stamina -= dt / 180 * (1 + 2.5 * over);
    else B.stamina += dt * (s.gait === 'idle' ? 1 / 14 : 1 / 40) * Math.max(.3, B.bloodFrac());
    // holding a gun up tires the arms (rifle ~4.5 kg at arm's length within a minute)
    B.armFat = Math.max(0, Math.min(1, B.armFat + dt * (s.aiming * s.gunKg / 300 - (s.aiming ? 0 : .05))));
    // holding the breath steadies the aim; a few seconds, less when winded, then a gasp
    const canHold = s.hold && !B.gasp && B.stamina > .08;
    if (canHold) { B.holdT += dt; B.stamina -= dt / 35; if (B.holdT > 4 + 6 * B.stamina) { B.gasp = 3; B.holdT = 0; } }
    else if (B.holdT) { if (s.hold) B.gasp = 3; else B.gasp = Math.min(3, B.holdT * .3); B.holdT = 0; }
    B.held = canHold && !B.gasp;
    B.gasp = Math.max(0, B.gasp - dt);
    B.stamina = Math.min(1, Math.max(0, B.stamina));
    // heart rate: exertion, oxygen debt, blood loss (compensating), pain
    const loss = (BLOOD - B.blood) / (BLOOD - BLOOD_DEAD), pain = B.painOff > 0 ? 0 : PARTS.some(p => frac(p) < .5) ? 14 : 0;
    B.painOff = Math.max(0, B.painOff - dt);
    if (!B.bleeds.length) {   // wounds knit slowly by themselves once nothing bleeds (days, not minutes); never a destroyed limb
      const p = PARTS.find(p => B.hp[p] > 0 && B.hp[p] < MAXHP[p]); if (p) B.hp[p] = Math.min(MAXHP[p], B.hp[p] + dt / 900);
    }
    const target = Math.min(195, 62 + 90 * e + 32 * (1 - B.stamina) + 75 * loss + pain);
    B.hr += (target - B.hr) * (1 - Math.exp(-dt / (target > B.hr ? 6 : 24)));
    const ph = B.beatPh + dt * B.hr / 60; if (ph >= 1) B.onBeat?.(B.hr); B.beatPh = ph % 1;
    // breathing: rate and depth follow the pulse and the oxygen debt; held breath stops it
    B.breathRate = .2 + Math.max(0, B.hr - 62) / 130 * .55;
    B.breathDepth = B.held ? 0 : Math.min(1, .2 + .6 * (1 - B.stamina) + .4 * e + (B.gasp ? .6 : 0));
    if (!B.held) B.breathPh += dt * B.breathRate;
    // bleeding
    for (let i = B.bleeds.length - 1; i >= 0; i--) { const b = B.bleeds[i]; B.blood -= b.rate * dt;
      if (b.rate <= LIGHT) { b.rate *= Math.exp(-dt / 240); if (b.rate < LIGHT * .1) B.bleeds.splice(i, 1); } }   // a venous ooze clots within minutes; an arterial bleed does not
    if (B.hp.head <= 0 || B.hp.thorax <= 0 || B.blood <= BLOOD_DEAD) { B.dead = true; B.onDeath?.(); }
  };
  // aim sway in radians: breathing, the heartbeat's twitch, tired or wounded arms (no sway in VR: real hands)
  B.sway = (t, gunKg) => {
    const k = (1 + 1.6 * (1 - B.arms()) + 1.4 * B.armFat) * (.5 + gunKg / 6);
    const br = Math.sin(B.breathPh * 6.283) * B.breathDepth * .006 * k;
    const beat = Math.exp(-B.beatPh * 14) * Math.max(0, B.hr - 70) / 120 * .0035 * k;
    const tremor = (Math.sin(t * 7.3) * .5 + Math.sin(t * 11.9) * .3) * .0009 * k * (.4 + 1 - B.stamina);
    return { pitch: br + beat + tremor, yaw: Math.sin(B.breathPh * 3.14 + .7) * B.breathDepth * .004 * k + Math.sin(t * 5.1) * .0007 * k };
  };
  B.hit = (part, dmg) => {
    if (B.dead || !(part in B.hp)) return;
    B.hp[part] -= dmg;
    if (B.hp[part] < 0 && /arm|leg|stomach/.test(part)) { B.hp[part] = 0; if (!B.bleeds.some(b => b.part === part && b.rate === HEAVY)) B.bleeds.push({ part, rate: HEAVY }); }   // a shattered limb kills by blood loss, not by itself
    if (Math.random() < Math.min(.9, dmg / 55)) B.bleeds.push({ part, rate: dmg > 40 && Math.random() < .55 ? HEAVY : LIGHT });
  };
  B.fall = v => { if (v > 6.5) { const d = (v - 6.5) ** 2 * 3.5; B.hit('legL', d); B.hit('legR', d); } };   // ~3 m drop hurts, ~6 m breaks legs
  // treatment with an item: returns what happened, or null when it would do nothing (the item is kept)
  B.treat = id => {
    const heavy = B.bleeds.find(b => b.rate === HEAVY), light = B.bleeds.find(b => b.rate <= LIGHT);   // a light bleed's rate falls as it clots
    if (id === 'dressing') { if (heavy) { heavy.rate = LIGHT; return 'Arterial bleed packed down'; } if (light) { B.bleeds.splice(B.bleeds.indexOf(light), 1); return 'Bleeding stopped'; } return null; }
    if (id === 'tourniquet') { const h = B.bleeds.find(b => b.rate === HEAVY && /arm|leg/.test(b.part)); if (!h) return null; B.bleeds.splice(B.bleeds.indexOf(h), 1); return 'Tourniquet on: arterial bleed stopped'; }
    if (id === 'splint') { const p = ['legL', 'legR', 'armL', 'armR'].find(p => B.hp[p] <= 0); if (!p) return null; B.hp[p] = 1; if (/leg/.test(p)) B.splint = true; return 'Broken limb splinted'; }
    if (id === 'analgin') { B.painOff = 300; return 'Pain dulled'; }
    if (id === 'ai2') { if (B.painOff > 60) return null; B.painOff = 1800; return 'AI-2: the promedol syrette takes the pain away'; }   // a painkiller kit, it closes no wounds
    if (id === 'water') return 'You drink';
    if (id === 'tushonka') return 'You eat';
    return null;
  };
  return B;
}

// hit capsule of a standing / crouching person: which part a point at height h over the feet and
// side offset sx (m, + right) hits, eye = head height over the feet
export function partAt(h, sx, eye) {
  const k = eye / 1.68;
  if (h > eye - .14 * k) return 'head';
  if (Math.abs(sx) > .19 && h > .85 * k) return sx > 0 ? 'armR' : 'armL';
  if (h > 1.12 * k) return 'thorax';
  if (h > .86 * k) return 'stomach';
  return sx > 0 ? 'legR' : 'legL';
}
