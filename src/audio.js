// Audio, all synthesised (no clips): wind in the pines driven by the perception wind, footsteps by
// surface and gait, other players' footsteps placed with HRTF, dulled by distance, forest and walls.
import { WIND } from './perception.js';

export function makeAudio() {
  const A = { ctx: null, on: false };
  let white, brown, master, deaf, ring, ringG, windLo, windLoG, windHi, windHiG, breathF, breathG, rainHi, rainHiG, rainLo, rainLoG;

  A.start = () => {   // must run inside a user gesture
    if (A.ctx) { A.ctx.resume(); return; }
    const ctx = A.ctx = new AudioContext(), sr = ctx.sampleRate;
    const buf = (sec, fill) => { const b = ctx.createBuffer(2, sr * sec, sr); for (let c = 0; c < 2; c++) fill(b.getChannelData(c)); return b; };
    white = buf(2, d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
    brown = buf(6, d => { let l = 0; for (let i = 0; i < d.length; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } });
    master = ctx.createGain(); master.gain.value = .9;
    // deaf: after an unsuppressed shot close by the world goes dull for a few seconds, with a ringing tone
    deaf = ctx.createBiquadFilter(); deaf.type = 'lowpass'; deaf.frequency.value = 20000;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 8;
    master.connect(deaf).connect(comp).connect(ctx.destination);
    ring = ctx.createOscillator(); ring.frequency.value = 6800; ringG = ctx.createGain(); ringG.gain.value = 0; ring.connect(ringG).connect(comp); ring.start();
    // wind: a low roar through the trunks and a high hiss of air through needles, both swell with gusts
    const loop = (b) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.start(0, Math.random() * b.duration); return s; };
    windLo = ctx.createBiquadFilter(); windLo.type = 'lowpass'; windLo.frequency.value = 300;
    windLoG = ctx.createGain(); windLoG.gain.value = 0;
    loop(brown).connect(windLo).connect(windLoG).connect(master);
    windHi = ctx.createBiquadFilter(); windHi.type = 'bandpass'; windHi.frequency.value = 2800; windHi.Q.value = .4;
    windHiG = ctx.createGain(); windHiG.gain.value = 0;
    loop(white).connect(windHi).connect(windHiG).connect(master);
    // own breathing: air through the mouth, swelling with each breath
    breathF = ctx.createBiquadFilter(); breathF.type = 'bandpass'; breathF.frequency.value = 1100; breathF.Q.value = .8;
    breathG = ctx.createGain(); breathG.gain.value = 0;
    loop(white).connect(breathF).connect(breathG).connect(master);
    // rain: a broadband hiss of drops on needles and ground, a low patter; under a roof a dull drumming
    rainHi = ctx.createBiquadFilter(); rainHi.type = 'bandpass'; rainHi.frequency.value = 4200; rainHi.Q.value = .35;
    rainHiG = ctx.createGain(); rainHiG.gain.value = 0; loop(white).connect(rainHi).connect(rainHiG).connect(master);
    rainLo = ctx.createBiquadFilter(); rainLo.type = 'lowpass'; rainLo.frequency.value = 900;
    rainLoG = ctx.createGain(); rainLoG.gain.value = 0; loop(brown).connect(rainLo).connect(rainLoG).connect(master);
    A.out = master; A.on = true;
  };
  A.rain = (r, roof) => {   // r 0..1; roof over the head: the hiss goes, a drumming on it stays
    if (!A.on) return; const t = A.ctx.currentTime;
    rainHiG.gain.setTargetAtTime((roof ? .006 : .05) * r, t, .6);
    rainLoG.gain.setTargetAtTime((roof ? .09 : .05) * r, t, .6); rainLo.frequency.setTargetAtTime(roof ? 420 : 900, t, .4);
  };

  // listener on the head
  A.listen = (m) => {   // m: camera matrixWorld
    if (!A.on) return; const L = A.ctx.listener, e = m.elements, t = A.ctx.currentTime;
    L.positionX.setValueAtTime(e[12], t); L.positionY.setValueAtTime(e[13], t); L.positionZ.setValueAtTime(e[14], t);
    L.forwardX.setValueAtTime(-e[8], t); L.forwardY.setValueAtTime(-e[9], t); L.forwardZ.setValueAtTime(-e[10], t);
    L.upX.setValueAtTime(e[4], t); L.upY.setValueAtTime(e[5], t); L.upZ.setValueAtTime(e[6], t);
  };
  A.wind = (indoor) => {   // level ~ dynamic pressure; indoors the roar is dull and the hiss gone
    if (!A.on) return; const t = A.ctx.currentTime, s = WIND.speed, k = indoor ? .35 : 1;
    windLoG.gain.setTargetAtTime(.018 * s * k, t, .4);
    windLo.frequency.setTargetAtTime((indoor ? 160 : 220) + 70 * s, t, .5);
    windHiG.gain.setTargetAtTime(indoor ? 0 : .0016 * s * s, t, .4);
    windHi.frequency.setTargetAtTime(2200 + 260 * s, t, .5);
  };

  // one footstep. surface 'litter' (needles, twigs, moss) or 'wood'; loud 0..1 by gait;
  // pos {x,y,z} for another player (HRTF), extraDb = forest / walls / wind loss, null = own feet.
  A.step = (surface, loud, pos, extraDb = 0) => {
    if (!A.on) return; const ctx = A.ctx, t = ctx.currentTime + .005;
    const out = placed(pos && { x: pos.x, y: pos.y + .05, z: pos.z }, extraDb, 600);
    const wood = surface === 'wood';
    // body of the step: filtered noise burst (litter crunch / board thud)
    const n = ctx.createBufferSource(); n.buffer = white; n.playbackRate.value = .8 + Math.random() * .4;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = wood ? 380 + Math.random() * 120 : 1300 + Math.random() * 900; bp.Q.value = wood ? 1.4 : .7;
    const g = ctx.createGain(), dur = wood ? .09 : .14 + Math.random() * .05;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5 * loud, t + .004); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    n.connect(bp).connect(g).connect(out); n.start(t, Math.random() * 1.8, dur + .02);
    // heel thump: low sine
    const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.setValueAtTime(wood ? 95 : 70, t); o.frequency.exponentialRampToValueAtTime(40, t + .07);
    og.gain.setValueAtTime(.0001, t); og.gain.exponentialRampToValueAtTime((wood ? .5 : .25) * loud, t + .006); og.gain.exponentialRampToValueAtTime(.0001, t + .09);
    o.connect(og).connect(out); o.start(t); o.stop(t + .1);
    // litter: dry twigs and needles crackle under the sole (a few micro-snaps); wood: a faint board creak
    const snaps = wood ? (Math.random() < .3 ? 1 : 0) : 2 + (Math.random() * 4 | 0);
    for (let i = 0; i < snaps; i++) {
      const st = t + .01 + Math.random() * .07, c = ctx.createBufferSource(); c.buffer = white;
      const hp = ctx.createBiquadFilter(); hp.type = wood ? 'bandpass' : 'highpass'; hp.frequency.value = wood ? 900 : 2500 + Math.random() * 3000; hp.Q.value = wood ? 9 : .7;
      const cg = ctx.createGain(), cd = wood ? .06 : .004 + Math.random() * .006;
      cg.gain.setValueAtTime((wood ? .25 : .35 + Math.random() * .4) * loud, st); cg.gain.exponentialRampToValueAtTime(.001, st + cd);
      c.connect(hp).connect(cg).connect(out); c.start(st, Math.random() * 1.8, cd + .01);
    }
  };
  // place a one-shot: own hand (pos null) or another player's (HRTF, dulled by extraDb)
  function placed(pos, extraDb, life, ownGain = 1) {
    const ctx = A.ctx;
    if (!pos) { if (ownGain === 1) return master; const g = ctx.createGain(); g.gain.value = ownGain; g.connect(master); setTimeout(() => g.disconnect(), life); return g; }
    const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1.5; p.rolloffFactor = 1;
    p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.max(500, 9000 * Math.pow(10, extraDb / 25));  // forest dulls the highs first
    const g = ctx.createGain(); g.gain.value = Math.pow(10, extraDb / 20);
    p.connect(lp).connect(g).connect(master); setTimeout(() => p.disconnect(), life);
    return p;
  }
  A.click = (pos = null, extraDb = 0) => {   // flashlight switch
    if (!A.on) return; const ctx = A.ctx, t = ctx.currentTime + .005, out = placed(pos, extraDb, 300);
    const c = ctx.createBufferSource(); c.buffer = white; const hp = ctx.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 3200; hp.Q.value = 3;
    const g = ctx.createGain(); g.gain.setValueAtTime(.4, t); g.gain.exponentialRampToValueAtTime(.001, t + .015);
    c.connect(hp).connect(g).connect(out); c.start(t, Math.random(), .03);
  };

  // a noise burst: filter type / frequency / Q, peak gain, attack and decay (s), start time
  function burst(out, t, type, f, q, peak, att, dec, src = white) {
    const n = A.ctx.createBufferSource(); n.buffer = src; const b = A.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q;
    const g = A.ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + att + dec);
    n.connect(b).connect(g).connect(out); n.start(t, Math.random() * Math.max(0, src.duration - att - dec - .1), att + dec + .05);
  }
  function thump(out, t, f0, f1, peak, dec) {
    const o = A.ctx.createOscillator(), g = A.ctx.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dec);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + dec);
    o.connect(g).connect(out); o.start(t); o.stop(t + dec + .02);
  }
  // a gunshot: muzzle blast (crack + low boom), the bullet's sonic crack (rifle), then the night forest and
  // hills answering for seconds. Remote shots arrive late at the speed of sound (delay s).
  A.shot = (rifle, sup, pos = null, extraDb = 0, delay = 0) => {
    if (!A.on) return; const ctx = A.ctx, t = ctx.currentTime + .005 + delay, tail = rifle ? 2.8 : 1.9;
    const out = placed(pos, extraDb, (delay + tail + .5) * 1000, pos ? 1 : .8);
    if (!sup) {
      burst(out, t, 'highpass', 1400, .6, rifle ? 1.6 : 1.1, .0015, rifle ? .045 : .03);
      burst(out, t, 'lowpass', 700, .7, rifle ? 1.4 : 1, .003, rifle ? .22 : .14, brown);
      thump(out, t, rifle ? 110 : 140, 38, rifle ? 1.3 : .8, rifle ? .5 : .32);
    } else {
      burst(out, t, 'bandpass', 950, 1.1, rifle ? .35 : .45, .002, .09);   // the gas out of the can
      burst(out, t + .012, 'bandpass', 2600, 4, .25, .001, .02);            // the action cycling
      burst(out, t, 'highpass', 2500, .7, rifle ? 1.1 : .5, .001, .02);     // both rounds leave faster than sound (~338 m/s in this air): the can does not silence their crack
    }
    // forest reverb and echoes off the hills (less for a suppressed shot)
    const k = sup ? (rifle ? .35 : .08) : 1;
    burst(out, t + .03, 'bandpass', 520, .5, .22 * k, .06, tail, brown);
    for (const [d, a] of [[.38, .18], [.9, .11], [1.55, .07]]) burst(out, t + d, 'lowpass', 900, .5, a * k, .02, .5 + d * .3, brown);
    if (!pos && !sup) {   // own unsuppressed shot: ears ring, the world goes dull
      const n = ctx.currentTime;
      deaf.frequency.cancelScheduledValues(n); deaf.frequency.setValueAtTime(rifle ? 1400 : 2600, n); deaf.frequency.exponentialRampToValueAtTime(20000, n + (rifle ? 25 : 14));   // temporary threshold shift: tens of seconds, not a blink
      ringG.gain.cancelScheduledValues(n); ringG.gain.setValueAtTime(rifle ? .012 : .006, n); ringG.gain.exponentialRampToValueAtTime(.0001, n + (rifle ? 40 : 22));
    }
  };
  // gun mechanics, from the own hands or another player's
  A.mech = (what, pos = null, extraDb = 0) => {
    if (!A.on) return; const t = A.ctx.currentTime + .005, out = placed(pos, extraDb, 1500);
    const clack = (dt, f, a) => burst(out, t + dt, 'bandpass', f, 5, a, .001, .03);
    if (what === 'slide') { clack(0, 2200, .5); clack(.07, 3000, .6); }
    else if (what === 'magOut') { clack(0, 1800, .4); burst(out, t + .02, 'bandpass', 900, 2, .15, .005, .08); }
    else if (what === 'magIn') { clack(0, 1400, .5); clack(.05, 2600, .35); }
    else if (what === 'dry') clack(0, 3400, .4);
    else if (what === 'boltUp') clack(0, 1900, .35);
    else if (what === 'boltBack') { burst(out, t, 'bandpass', 1500, 2, .3, .01, .12); clack(.12, 2400, .45); }
    else if (what === 'boltFwd') { burst(out, t, 'bandpass', 1500, 2, .3, .01, .1); clack(.1, 1700, .55); clack(.2, 2000, .35); }
    else if (what === 'clip') { for (let i = 0; i < 5; i++) clack(.05 + i * .06, 2800 + i * 90, .3); clack(.4, 1500, .45); }
    else if (what === 'round') clack(0, 3000, .3);
    else if (what === 'can') { for (let i = 0; i < 6; i++) clack(i * .2, 3600, .12); }   // screwing a suppressor on
    else if (what === 'tink') { for (let i = 0; i < 3; i++) burst(out, t + i * .09 + Math.random() * .03, 'bandpass', 4200 + Math.random() * 800, 12, .2 / (i + 1), .001, .12); }
    else if (what === 'snap') burst(out, t, 'highpass', 2600, .7, 1, .0008, .012);   // a supersonic round passing close
    else if (what === 'hit') { burst(out, t, 'bandpass', 600, 1.2, .5, .002, .06, brown); burst(out, t, 'highpass', 1800, .7, .25, .001, .03); }
    else if (what === 'drop') { burst(out, t, 'lowpass', 500, .7, .35, .002, .08, brown); clack(.01, 1100, .25); clack(.1, 1300, .12); }   // a plastic flashlight landing
    else if (what === 'cloth') burst(out, t, 'bandpass', 1800, .6, .2, .05, .25);
  };
  // a running diesel generator at a place in the world (HRTF): a low firing thump plus mechanical noise
  A.engine = (pos) => {
    if (!A.on) return () => {}; const ctx = A.ctx, out = placed(pos, 0, 1e9);
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 25;   // 1500 rpm, 2 strokes: 25 Hz firing
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160; const og = ctx.createGain(); og.gain.value = .5;
    const n = ctx.createBufferSource(); n.buffer = brown; n.loop = true; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = .8; const ng = ctx.createGain(); ng.gain.value = .5;
    o.connect(lp).connect(og).connect(out); n.connect(bp).connect(ng).connect(out); o.start(); n.start();
    return () => { o.stop(); n.stop(); out.disconnect(); };
  };
  A.flare = (pos = null, extraDb = 0, delay = 0) => {   // the launch: a pop, then the hiss of the rising rocket
    if (!A.on) return; const t = A.ctx.currentTime + .005 + delay, out = placed(pos, extraDb, (delay + 3) * 1000);
    burst(out, t, 'bandpass', 900, 1, .7, .002, .08); burst(out, t + .05, 'highpass', 3000, .5, .3, .2, 1.6);
  };
  A.beat = (loud) => {   // own pulse in the ears when it races
    if (!A.on || loud <= 0) return; const t = A.ctx.currentTime + .005;
    thump(master, t, 62, 40, .35 * loud, .12); thump(master, t + .14, 58, 38, .22 * loud, .12);
  };
  A.breathe = (ph, depth) => {   // inhale is quieter and higher than the exhale
    if (!A.on) return; const s = Math.sin(ph * 6.283), inhale = s > 0, t = A.ctx.currentTime;
    breathG.gain.setTargetAtTime(Math.abs(s) ** 1.5 * depth * (inhale ? .035 : .06), t, .05);
    breathF.frequency.setTargetAtTime(inhale ? 1500 : 900, t, .1);
  };
  // the creature, placed with HRTF: a dead tree walking (wood under load, not flesh)
  // its scream: deep and huge, carried across the whole map so you can always tell where it is and how far. Near: shrill
  // tearing highs over a sub roar that you feel; far: the highs soaked up by the air and trees (a deep rumble with
  // the hills' echo). The level falls gently with distance (a big source in open terrain), positioned with HRTF.
  A.scream = (pos, dist, extraDb = 0) => {
    if (!A.on) return; const ctx = A.ctx, t = ctx.currentTime + .005, D = 3.1;
    const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 20; p.rolloffFactor = .55; p.maxDistance = 1e4;
    p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z;
    const air = ctx.createBiquadFilter(); air.type = 'lowpass'; air.frequency.value = Math.max(280, 12000 * Math.exp(-dist / 170)); air.Q.value = .5;
    const lvl = ctx.createGain(); lvl.gain.value = Math.pow(10, extraDb / 20);
    air.connect(p).connect(lvl).connect(master); setTimeout(() => p.disconnect(), (D + 4) * 1000);
    const sh = ctx.createWaveShaper(), curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(x * 5); }
    sh.curve = curve; const g = ctx.createGain();
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(1, t + .18); g.gain.setValueAtTime(1, t + D * .5); g.gain.exponentialRampToValueAtTime(.0001, t + D);
    sh.connect(g).connect(air);
    // a deep chest roar under two lowered shrieks and a rasping overtone, all bending down as it runs out of breath
    for (const [f0, f1, type, a] of [[410, 280, 'sawtooth', .42], [610, 440, 'sawtooth', .28], [880, 630, 'square', .12], [64, 38, 'sawtooth', .95], [96, 58, 'sawtooth', .5]]) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0 * .8, t); o.frequency.linearRampToValueAtTime(f0, t + .25); o.frequency.exponentialRampToValueAtTime(f1, t + D);
      const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 5 + Math.random() * 4; vg.gain.value = f0 * .05; vib.connect(vg).connect(o.frequency);
      const og = ctx.createGain(); og.gain.value = a; o.connect(og).connect(sh); o.start(t); o.stop(t + D + .05); vib.start(t); vib.stop(t + D + .05);
    }
    burst(air, t, 'lowpass', 170, .8, 1.1, .2, D * .9, brown);   // the roar's breath, felt more than heard
    for (const f of [900, 2200]) burst(air, t, 'bandpass', f, 1.4, .3, .1, D * .85);   // rasp in the throat
    // the forest and hills answering: more of the echo the further away it is (a distant scream is mostly echo)
    const wet = .12 + .45 * Math.min(1, dist / 400);
    for (const [dl, k] of [[.38, .55], [.95, .35], [1.7, .2], [2.6, .1]]) {
      const e = ctx.createDelay(3); e.delayTime.value = dl; const eg = ctx.createGain(); eg.gain.value = k * wet; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
      g.connect(e).connect(lp).connect(eg).connect(air);
    }
    if (dist < 45) thump(master, t + .05, 42, 22, .9 * (1 - dist / 45), 1.4);   // close by: the ground and your chest shake with it
  };
  A.beast = (what, pos, extraDb = 0) => {
    if (!A.on) return; const ctx = A.ctx, t = ctx.currentTime + .005, out = placed(pos, extraDb, 4000);
    if (what === 'step') {   // tons on a root-foot: a deep thud, litter crushed, a split of wood under the strain
      thump(out, t, 55, 28, .9, .35); burst(out, t, 'lowpass', 260, .7, .6, .004, .25, brown);
      for (let i = 0; i < 4; i++) burst(out, t + .01 + Math.random() * .08, 'highpass', 2200 + Math.random() * 2500, .7, .25, .001, .008);
      if (Math.random() < .35) burst(out, t + .05, 'bandpass', 700 + Math.random() * 300, 8, .2, .01, .18);
    } else if (what === 'creak') {   // trunk and limbs bending: a slow resonant groan with a gliding pitch
      const o = ctx.createOscillator(); o.type = 'sawtooth'; const f = 70 + Math.random() * 60, d = .8 + Math.random() * 1.2;
      o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * (.7 + Math.random() * .7), t + d);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420 + Math.random() * 300; bp.Q.value = 6;
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 9 + Math.random() * 10; lg.gain.value = .5; // stick-slip rasp
      const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.22, t + .25); g.gain.linearRampToValueAtTime(.0001, t + d);
      lfo.connect(lg).connect(g.gain); o.connect(bp).connect(g).connect(out); o.start(t); o.stop(t + d + .05); lfo.start(t); lfo.stop(t + d + .05);
    } else if (what === 'crack') {   // a dry branch snapping under its weight, then twigs
      burst(out, t, 'highpass', 1800, .7, .9, .0008, .02); burst(out, t + .002, 'bandpass', 900, 2, .5, .002, .09);
      for (let i = 0; i < 3; i++) burst(out, t + .04 + Math.random() * .2, 'highpass', 3000, .7, .2, .001, .01);
    } else if (what === 'swing') {   // a limb sweeping through the air
      burst(out, t, 'bandpass', 500, .8, .6, .18, .25, brown); burst(out, t + .1, 'bandpass', 1400, .6, .25, .1, .2);
    } else if (what === 'grip') {   // claws biting into bark, the trunk taking the weight
      burst(out, t, 'bandpass', 1600, 2, .5, .002, .06); burst(out, t + .03, 'bandpass', 2400, 3, .3, .002, .05); thump(out, t, 90, 50, .45, .15);
      burst(out, t + .05, 'bandpass', 500, 6, .18, .05, .5);
    } else if (what === 'land') {   // tons coming down on the forest floor
      thump(out, t, 48, 24, 1, .5); burst(out, t, 'lowpass', 220, .7, .8, .004, .4, brown);
      for (let i = 0; i < 6; i++) burst(out, t + Math.random() * .12, 'highpass', 2000 + Math.random() * 3000, .7, .25, .001, .01);
    } else if (what === 'hit') {   // a round into wet wood
      burst(out, t, 'bandpass', 900, 3, .6, .001, .05); thump(out, t, 140, 60, .4, .08); burst(out, t + .01, 'highpass', 3500, .7, .3, .001, .03);
    }
  };
  return A;
}
