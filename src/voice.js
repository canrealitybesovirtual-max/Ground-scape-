// Proximity voice: every player's microphone goes peer to peer (PeerJS media, full mesh: the higher slot
// calls the lower) and plays from the speaker's head with HRTF. Loudness follows the same physics as
// every other sound (perception.js hearMargin: spreading, forest, walls, wind), so a voice behind a wall
// is dull, one 60 m into the pines a murmur, and past the threshold of hearing nothing. Talking is a
// noise event too (speech, or a shout when loud), so whatever listens in the forest hears you.
import { SOUND, KINDS, hearMargin } from './perception.js';

const SPEAK_DB = -42, SHOUT_DB = -14, EMIT_S = .5;   // mic level (dBFS) that counts as talking / shouting
export function makeVoice({ net, audio, avatars, P, walls, emit, msg }) {
  const V = { mic: null, on: true, calls: new Map(), level: -100, dbg: [] };
  let an = null, buf = null, emitT = 0;
  const silent = () => { const d = audio.ctx.createMediaStreamDestination(); return d.stream; };   // receive-only when no microphone

  let peers = [], ready = null;
  net.onCall = call => (ready || Promise.resolve()).then(() => answer(call));
  net.onPeers = list => { V.dbg.push('peers ' + JSON.stringify(list)); peers = list; if (ready) ready.then(dialAll); };
  const dialAll = () => { for (const [slot, id] of peers) if (slot < net.slot && !V.calls.has(slot)) dial(slot, id); };
  V.start = () => audio.ctx && (ready ??= mic().then(dialAll));   // in the host / join click (user gesture): ask for the microphone once
  async function mic() {
    try {
      V.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      an = audio.ctx.createAnalyser(); an.fftSize = 1024; buf = new Float32Array(an.fftSize);
      audio.ctx.createMediaStreamSource(V.mic).connect(an);
      msg('Voice on · V mutes your microphone', 5);
    } catch (e) { V.dbg.push('mic ' + e); V.mic = null; msg('No microphone: you can hear others but not speak', 6); }
  }
  V.toggle = () => { if (!V.mic) return; V.on = !V.on; for (const t of V.mic.getAudioTracks()) t.enabled = V.on; msg(V.on ? 'Microphone on' : 'Microphone muted', 2); };

  function dial(slot, id) { V.dbg.push('dial ' + slot); if (!net.peer) return; hook(slot, net.peer.call(id, V.mic || silent(), { metadata: { slot: net.slot } })); }
  function answer(call) { V.dbg.push('answer ' + JSON.stringify(call.metadata)); const s = call.metadata?.slot; if (!Number.isInteger(s) || s < 0 || s > 3 || s === net.slot) { call.close(); return; } call.answer(V.mic || silent()); hook(s, call); }
  function hook(slot, call) {
    V.calls.get(slot)?.close?.();
    const c = { call, close: () => { call.close(); drop(slot); } }; V.calls.set(slot, c);
    call.on('stream', s => { V.dbg.push('stream ' + slot);
      const ctx = audio.ctx;
      c.el = new Audio(); c.el.srcObject = s; c.el.muted = true; c.el.play().catch(() => {});   // Chrome only feeds WebRTC audio to WebAudio while an element plays it
      c.src = ctx.createMediaStreamSource(s);
      c.pan = ctx.createPanner(); Object.assign(c.pan, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 1, rolloffFactor: 1, maxDistance: 1e4 });
      c.lp = ctx.createBiquadFilter(); c.lp.type = 'lowpass'; c.lp.frequency.value = 9000;
      c.g = ctx.createGain(); c.g.gain.value = 0;
      c.src.connect(c.lp).connect(c.g).connect(c.pan).connect(audio.out);
    });
    call.on('close', () => drop(slot)); call.on('error', () => drop(slot));
  }
  function drop(slot) { const c = V.calls.get(slot); if (!c) return; V.calls.delete(slot); c.src?.disconnect(); c.pan?.disconnect(); if (c.el) c.el.srcObject = null; }
  V.leave = slot => V.calls.get(slot)?.close();

  V.update = dt => {
    if (!audio.on) return;
    const t = audio.ctx.currentTime;
    for (const [slot, c] of V.calls) {   // place each voice on its speaker's head; perception decides how much gets through
      const a = avatars.list.get(slot); if (!c.g) continue;
      if (!a || a.dead || !a.buf.length) { c.g.gain.setTargetAtTime(0, t, .05); continue; }
      const p = a.root.position, y = p.y + a.eye - .08, w = walls(p.x, y, p.z, P.x, P.y + 1.2, P.z), d = Math.max(1, Math.hypot(p.x - P.x, p.z - P.z));
      const m = hearMargin('speech', p.x, p.z, P.x, P.z, w), loss = Math.min(0, m - 20 * Math.log10(SOUND.speech / d));   // forest, walls, wind (spreading is the panner's)
      c.pan.positionX.setTargetAtTime(p.x, t, .03); c.pan.positionY.setTargetAtTime(y, t, .03); c.pan.positionZ.setTargetAtTime(p.z, t, .03);
      c.g.gain.setTargetAtTime(m < -6 ? 0 : Math.pow(10, loss / 20), t, .08);
      c.lp.frequency.setTargetAtTime(Math.max(400, 9000 * Math.pow(10, loss / 25)), t, .08);   // walls and needles take the highs first
    }
    if (!an || !V.on) return;   // own voice: a noise event while talking, a shout carries ten times as far
    an.getFloatTimeDomainData(buf); let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
    V.level = 10 * Math.log10(s / buf.length + 1e-12);
    if ((emitT -= dt) > 0 || V.level < SPEAK_DB) return; emitT = EMIT_S;
    const kind = V.level > SHOUT_DB ? 'scream' : 'speech', y = P.y + P.eye;
    emit(kind, P.x, y, P.z); net.noise(KINDS.indexOf(kind), P.x, y, P.z);
  };
  return V;
}
