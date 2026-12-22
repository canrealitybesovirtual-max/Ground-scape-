// Multiplayer backbone: host-authoritative co-op for 2-4 players over WebRTC (PeerJS).
// The host owns the clock and relays everyone's pose (star). One protocol for every device:
// only device-independent data travels (feet position, look, head height, hands when in VR).
// Bump NET_PROTO on ANY message or physics-constant change: a mismatch refuses the link.
export const NET_PROTO = 10;   // 2: noise events, 3: shots and hits, 5: the persistent world (containers, refills, bodies, events), 6: voice, 7: the creature, 8: its leaps and screams, 9: whom it screams at, 10: a flashlight on the ground in the pose, one peer id for every version, which way a dropped pile or a body lies
const PREFIX = 'groundscape-', MAX = 4, POSE_HZ = 20;

let PeerCls;
async function peerLib() { return PeerCls ??= (await import('https://esm.sh/peerjs@1.5.4')).Peer; }
function peerOpts() {   // ?broker=host:port uses a self-hosted PeerJS server instead of the public one
  const b = new URLSearchParams(location.search).get('broker'); if (!b) return {};
  const [host, port] = b.split(':'); return { host, port: +port || 9000, path: '/', secure: location.protocol === 'https:' && host !== 'localhost' && host !== '127.0.0.1' };
}
const okNum = v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e7;
const okNoise = d => Number.isInteger(d.k) && d.k >= 0 && d.k < 32 && okNum(d.x) && okNum(d.y) && okNum(d.z) && okNum(d.h);
const okShot = d => (d.w === 0 || d.w === 1) && (d.sup === 0 || d.sup === 1) && ['x', 'y', 'z', 'dx', 'dy', 'dz', 'h'].every(k => okNum(d[k]));
const okCre = d => ['x', 'z', 'h', 'yaw', 'spd'].every(k => okNum(d[k])) && Number.isInteger(d.p) && Number.isInteger(d.m) && Number.isInteger(d.a) && Number.isInteger(d.n);
const okHit = d => Number.isInteger(d.to) && d.to >= 0 && d.to < 4 && Number.isInteger(d.p) && d.p >= 0 && d.p < 7 && okNum(d.d) && d.d >= 0 && d.d < 500;

export function makeNet({ onStatus, onPose, onLeave, onNoise, onShot, onHit, onRaid, onPeer, onCreature, onFail }) {
  const N = { role: 'off', slot: 0, code: '', peer: null, conns: new Map(), host: null, offset: 0, bestRtt: 1e9, poseT: 0, seq: 0 };
  const now = () => performance.now();
  N.hostTime = () => N.role === 'join' ? now() + N.offset : now();
  const status = s => { N.status = s; onStatus?.(s); };

  // ---- host
  let run = 0;   // the latest HOST / JOIN press: an older one still loading the library gives up
  const NOLIB = 'could not load the network library';
  N.host = async () => {
    const me = ++run; if (N.peer || N.role === 'join') N.leave();
    let Peer; try { Peer = await peerLib(); } catch { if (me === run) status(NOLIB); return; }
    if (me !== run) return;
    N.code = String(1000 + Math.floor(Math.random() * 9000)); N.role = 'host'; N.slot = 0;
    status('starting host…');
    const peer = N.peer = new Peer(PREFIX + N.code, peerOpts());
    N.peer.on('open', () => { if (!N.conns.size) status(`hosting · code ${N.code}`); });
    N.peer.on('call', c => N.onCall ? N.onCall(c) : c.close());   // voice (src/voice.js)
    N.peer.on('disconnected', () => setTimeout(() => N.peer === peer && !peer.destroyed && peer.reconnect(), 2000));   // lost the broker (not the players): get it back for new joiners and calls
    N.peer.on('error', e => status(e.type === 'unavailable-id' ? 'code taken, host again' : 'network error: ' + e.type));
    N.peer.on('connection', c => {
      const m = c.metadata || {};
      if (m.kind === 'fast') { const p = [...N.conns.values()].find(p => p.peerId === c.peer); if (p) { p.fast = c; c.on('data', d => hostRx(p, d)); } return; }
      if (m.proto !== NET_PROTO) { c.on('open', () => { c.send({ t: 'ver', proto: NET_PROTO }); setTimeout(() => c.close(), 300); }); return; }
      const used = new Set([0, ...[...N.conns.values()].map(p => p.slot)]);
      let slot = 1; while (used.has(slot)) slot++;
      if (slot >= MAX) { c.on('open', () => { c.send({ t: 'full' }); setTimeout(() => c.close(), 300); }); return; }
      const p = { slot, rel: c, fast: null, peerId: c.peer, device: m.device === 'vr' ? 'vr' : 'pc' };
      N.conns.set(slot, p);
      c.on('open', () => { c.send({ t: 'welcome', slot, proto: NET_PROTO, h: now() }); status(`hosting · code ${N.code} · ${N.conns.size + 1} players`); onPeer?.(slot);
        broadcast({ t: 'vp', l: [[0, N.peer.id], ...[...N.conns.values()].map(q => [q.slot, q.peerId])] }); });   // voice: who to call
      c.on('data', d => hostRx(p, d));
      c.on('close', () => { N.conns.delete(slot); onLeave(slot); if (N.role !== 'host') return; broadcast({ t: 'left', s: slot }); status(`hosting · code ${N.code} · ${N.conns.size + 1} players`); });
    });
  };
  function hostRx(p, d) {
    if (!d || typeof d !== 'object') return;
    if (d.t === 'ping') p.rel.send({ t: 'pong', c: d.c, h: now() });
    else if (d.t === 'n' && okNoise(d)) { d.s = p.slot; onNoise?.(d); for (const q of N.conns.values()) if (q !== p && q.rel.open) q.rel.send(d); }
    else if (d.t === 'r' && d.m && typeof d.m === 'object') onRaid?.(d.m, p.slot);
    else if (d.t === 's' && okShot(d)) { d.s = p.slot; onShot?.(d); for (const q of N.conns.values()) if (q !== p && q.rel.open) q.rel.send(d); }
    else if (d.t === 'h' && okHit(d)) { d.s = p.slot; if (d.to === 0) onHit?.(d); else N.conns.get(d.to)?.rel.open && N.conns.get(d.to).rel.send(d); }
    else if (Array.isArray(d) && d.length >= 9 && d.every(okNum)) {   // pose from a joiner: stamp their slot, relay
      d[0] = p.slot; onPose(d);
      for (const q of N.conns.values()) if (q !== p && q.fast?.open) q.fast.send(d);
    }
  }
  function broadcast(msg) { for (const q of N.conns.values()) if (q.rel.open) q.rel.send(msg); }

  // ---- join
  N.join = async (code, device) => {
    const me = ++run; if (N.peer) N.leave();
    let joined = false, peer = null;
    const fail = s => { if (me !== run) return; N.leave(); status(s); onFail?.(true); };   // back to 'off': ENTER, HOST or JOIN work again
    N.role = 'join'; N.code = code; status('connecting…');
    let Peer; try { Peer = await peerLib(); } catch { fail(NOLIB); return; }
    if (me !== run) return;
    peer = N.peer = new Peer(undefined, peerOpts());
    N.peer.on('error', e => {   // once in, the game outlives the broker: only a failed join ends here
      if (!joined) fail(e.type === 'peer-unavailable' ? 'no game with that code' : 'network error: ' + e.type);
      else if (N.peer === peer && e.type !== 'peer-unavailable') status('network error: ' + e.type);
    });
    N.peer.on('call', c => N.onCall ? N.onCall(c) : c.close());
    N.peer.on('disconnected', () => setTimeout(() => N.peer === peer && !peer.destroyed && peer.reconnect(), 2000));
    N.peer.on('open', () => {
      if (N.rel?.open) return;   // a broker reconnect, not a new join
      const rel = N.peer.connect(PREFIX + code, { reliable: true, metadata: { proto: NET_PROTO, device } });
      N.rel = rel;
      rel.on('error', () => { if (!joined) fail('could not reach the host'); });
      rel.on('data', d => {
        if (N.peer !== peer) return;
        if (d.t === 'ver') fail(`other version (host ${d.proto}, you ${NET_PROTO}): both reload`);
        else if (d.t === 'full') fail('game full (4 players)');
        else if (d.t === 'welcome') {
          joined = true; N.slot = d.slot; N.offset = d.h - now(); status(`joined · code ${code} · you are player ${d.slot + 1}`);
          N.fast = N.peer.connect(PREFIX + code, { reliable: false, serialization: 'json', metadata: { kind: 'fast' } });
          N.fast.on('data', p => { if (Array.isArray(p) && p.length >= 9 && p.every(okNum)) onPose(p); else if (p?.t === 'c' && okCre(p)) onCreature?.(p); });
          N.pingTimer = setInterval(() => rel.open && rel.send({ t: 'ping', c: now() }), 1000);
        } else if (d.t === 'pong') {   // clock: keep the offset from the fastest round trip
          const rtt = now() - d.c; if (rtt < N.bestRtt * 1.2) { N.bestRtt = Math.min(N.bestRtt, rtt); N.offset = d.h + rtt / 2 - now(); }
          N.rtt = rtt;
        } else if (d.t === 'left') onLeave(d.s);
        else if (d.t === 'vp' && Array.isArray(d.l)) N.onPeers?.(d.l.filter(e => Array.isArray(e) && Number.isInteger(e[0]) && e[0] >= 0 && e[0] < MAX && typeof e[1] === 'string'));
        else if (d.t === 'n' && okNoise(d) && Number.isInteger(d.s)) onNoise?.(d);
        else if (d.t === 'r' && d.m && typeof d.m === 'object') onRaid?.(d.m, -1);
        else if (d.t === 's' && okShot(d) && Number.isInteger(d.s)) onShot?.(d);
        else if (d.t === 'h' && okHit(d) && d.to === N.slot) onHit?.(d);
      });
      rel.on('close', () => {   // our own leave() closes it too: that one says nothing
        if (N.peer !== peer) return; if (!joined) { fail('could not reach the host'); return; }
        N.leave(); status('host left'); onFail?.(); });
    });
  };
  N.leave = () => {   // 'off' before destroy(): it closes the links at once, and their handlers must see we left
    const p = N.peer; clearInterval(N.pingTimer); N.peer = N.rel = N.fast = null; N.role = 'off'; N.bestRtt = 1e9;
    p?.destroy(); N.conns.clear(); for (let s = 0; s < MAX; s++) onLeave(s);   // nobody of that game stays standing in yours
  };

  // ---- send own pose (20 Hz): [slot, hostTime, x, y, z, yaw, pitch, eye, flags, speed, (VR) lhx,lhy,lhz, rhx,rhy,rhz]
  // feet in world metres; eye = head height over the feet; hands relative to the feet. flags: 1 VR, 2 flashlight,
  // 512 the flashlight lies on the ground, lit: its place and heading are the last four numbers (x, y, z, yaw).
  N.tick = (dt, pose) => {
    if (N.role === 'off' || !pose) return;
    if ((N.poseT += dt) < 1 / POSE_HZ) return; N.poseT = 0;
    const a = [N.slot, N.hostTime(), ...pose];
    if (N.role === 'host') for (const q of N.conns.values()) { if (q.fast?.open) q.fast.send(a); }
    else if (N.fast?.open) N.fast.send(a);
  };
  // ---- discrete sounds others must hear (switch clicks, later shots, metal, voice): {t:'n', k: kind index, x, y, z, h: host time}
  N.noise = (k, x, y, z) => {
    if (N.role === 'off') return;
    const d = { t: 'n', k, x, y, z, h: N.hostTime(), s: N.slot };
    if (N.role === 'host') { for (const q of N.conns.values()) if (q.rel.open) q.rel.send(d); }
    else if (N.rel?.open) N.rel.send(d);
  };
  // ---- a shot: muzzle and direction, every client flies the same round (holes, cracks); hits are the shooter's call
  const send = d => { if (N.role === 'host') { for (const q of N.conns.values()) if (q.rel.open) q.rel.send(d); } else if (N.rel?.open) N.rel.send(d); };
  // raid state (src/raid.js): joiners send to the host; the host sends to one player, or everyone but one
  N.rsend = (m, to = -1, except = -1) => {
    if (N.role === 'join') { if (N.rel?.open) N.rel.send({ t: 'r', m }); return; }
    if (N.role !== 'host') return;
    for (const q of N.conns.values()) if ((to < 0 || q.slot === to) && q.slot !== except && q.rel.open) q.rel.send({ t: 'r', m });
  };
  // ---- the creature (host-owned): position and what it does, 10 Hz on the fast channel
  N.creature = d => { if (N.role !== 'host') return; d.t = 'c'; for (const q of N.conns.values()) if (q.fast?.open) q.fast.send(d); };
  N.shot = d => { if (N.role !== 'off') send({ t: 's', ...d, h: N.hostTime(), s: N.slot }); };
  N.hit = (to, p, dmg) => {   // tell the player who was hit (through the host)
    if (N.role === 'off') return; const d = { t: 'h', to, p, d: dmg, s: N.slot };
    if (N.role === 'host') { const q = N.conns.get(to); if (q?.rel.open) q.rel.send(d); } else if (N.rel?.open) N.rel.send(d);
  };
  return N;
}
