// Audio, all synthesised (no clips): wind in the pines driven by the perception wind, footsteps by
// surface and gait, other players' footsteps placed with HRTF, dulled by distance, forest and walls.
import { WIND } from './perception.js';

export function makeAudio() {
  const A = { ctx: null, on: false };
  let white, brown, master, windLo, windLoG, windHi, windHiG;

  A.start = () => {   // must run inside a user gesture
    if (A.ctx) { A.ctx.resume(); return; }
    const ctx = A.ctx = new AudioContext(), sr = ctx.sampleRate;
    const buf = (sec, fill) => { const b = ctx.createBuffer(2, sr * sec, sr); for (let c = 0; c < 2; c++) fill(b.getChannelData(c)); return b; };
    white = buf(2, d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
    brown = buf(6, d => { let l = 0; for (let i = 0; i < d.length; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } });
    master = ctx.createGain(); master.gain.value = .9;
    const comp = ctx.createDynamicsCompressor(); master.connect(comp).connect(ctx.destination);
    // wind: a low roar through the trunks and a high hiss of air through needles, both swell with gusts
    const loop = (b) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.start(0, Math.random() * b.duration); return s; };
    windLo = ctx.createBiquadFilter(); windLo.type = 'lowpass'; windLo.frequency.value = 300;
    windLoG = ctx.createGain(); windLoG.gain.value = 0;
    loop(brown).connect(windLo).connect(windLoG).connect(master);
    windHi = ctx.createBiquadFilter(); windHi.type = 'bandpass'; windHi.frequency.value = 2800; windHi.Q.value = .4;
    windHiG = ctx.createGain(); windHiG.gain.value = 0;
    loop(white).connect(windHi).connect(windHiG).connect(master);
    A.on = true;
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
  function placed(pos, extraDb, life) {
    if (!pos) return master; const ctx = A.ctx;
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
  return A;
}
