// Phone / tablet controls: a floating move stick (left half; push to the rim to run), drag on the right half to
// look, and buttons that send the same key codes as the keyboard (one input path). Fire and aim call the same
// handlers as the mouse buttons. Shown only on touch screens (or ?touch=1), after ENTER.
export const TOUCH = { x: 0, y: 0, run: false, on: matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).get('touch') === '1' };

// hints and messages name the keys: on a phone they name the buttons
const WORDS = [[/\bhold E\b/g, 'hold USE'], [/\bpress E\b/g, 'press USE'], [/\bE (?=·|on )/g, 'USE '], [/\bX (pick up|take down)/g, 'REMOVE: $1'], [/\bclick (?=place|build)/g, 'PLACE: '], [/\bR turn\b/g, 'TURN'], [/ · Esc cancel\b/g, ' · AIM cancels']];
export const onPhone = s => TOUCH.on ? WORDS.reduce((t, [a, b]) => t.replace(a, b), s) : s;

// aiming(), gun(), building() ('build', 'place' a thing in hand, 'thing' one in reach, ''): what the game is really doing, so the buttons never count for themselves
export function makeTouch({ look, fire, aim, aiming, gun, building }) {
  if (!TOUCH.on) return { show() {}, sync() {} };
  const css = document.createElement('style');
  css.textContent = `#tc{position:fixed;inset:0;z-index:3;display:none;touch-action:none;user-select:none;-webkit-user-select:none}
#tc .b{position:absolute;width:54px;height:54px;border-radius:50%;background:rgba(20,24,34,.42);border:1px solid rgba(160,168,196,.35);color:#c9ccdb;
font:600 10px system-ui,sans-serif;letter-spacing:.05em;display:grid;place-items:center;-webkit-tap-highlight-color:transparent}
#tc .b.on{background:rgba(160,168,196,.35)}#tc .fire{width:72px;height:72px;font-size:13px}
#tc .st{position:absolute;width:120px;height:120px;margin:-60px 0 0 -60px;border-radius:50%;border:1px solid rgba(160,168,196,.3);display:none;pointer-events:none}
#tc .nb{position:absolute;left:50%;top:50%;width:52px;height:52px;margin:-26px 0 0 -26px;border-radius:50%;background:rgba(160,168,196,.3)}`;
  document.head.appendChild(css);
  const root = document.createElement('div'); root.id = 'tc'; document.body.appendChild(root);
  const stick = document.createElement('div'); stick.className = 'st'; stick.innerHTML = '<div class="nb"></div>'; root.appendChild(stick);
  const knob = stick.firstChild, R = 60;
  const key = (code, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }));
  const tap = code => { key(code, true); key(code, false); };
  // [label, right px, bottom px, press, release?, class]
  const B = [
    ['FIRE', 14, 14, () => fire(true), () => fire(false), 'fire'],
    ['USE', 22, 100, () => key('KeyE', true), () => key('KeyE', false)],   // held as long as the finger: the yard generator wants 4 s
    ['LIGHT', 22, 160, () => tap('KeyF')],
    ['BAG', 22, 220, () => tap('Tab')],
    ['AIM', 96, 14, () => aim(!aiming())],
    ['RELOAD', 96, 74, () => tap('KeyR')],
    ['GUN', 96, 134, () => tap(building() === 'build' ? 'KeyQ' : { pistol: 'Digit2', rifle: 'Digit3' }[gun()] || 'Digit1')],   // pistol, rifle, away; building: the next piece
    ['MAP', 96, 194, () => tap('KeyM')],
    ['CROUCH', 156, 14, () => tap('KeyC')],
    ['BUILD', 156, 74, () => tap('KeyH')],
    ['MODE', 156, 134, () => tap(/build|thing/.test(building()) ? 'KeyX' : 'KeyL')],   // the light's mode; building or at a placed thing: take it down
  ];
  const NAMES = { build: { FIRE: 'PLACE', GUN: 'PIECE', RELOAD: 'TURN', MODE: 'REMOVE', BUILD: 'DONE' }, place: { FIRE: 'PLACE', RELOAD: 'TURN', AIM: 'CANCEL' }, thing: { MODE: 'REMOVE' }, '': {} }, btn = {};   // what the buttons say while building
  const held = new Map();   // touch id -> release fn
  for (const [label, r, bt, down, up, cls] of B) {
    const b = document.createElement('div'); b.className = 'b' + (cls ? ' ' + cls : ''); b.textContent = label;
    b.style.right = `calc(${r}px + env(safe-area-inset-right, 0px))`; b.style.bottom = `calc(${bt}px + env(safe-area-inset-bottom, 0px))`; btn[label] = b; root.appendChild(b);
    b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); down(b); if (up) for (const t of e.changedTouches) held.set(t.identifier, up); if (label === 'AIM') return; b.classList.add('on'); if (!up) setTimeout(() => b.classList.remove('on'), 120); }, { passive: false });
  }
  let sId = null, sx = 0, sy = 0, lId = null, lx = 0, ly = 0;
  root.addEventListener('touchstart', e => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.clientX < innerWidth * .45 && sId === null) { sId = t.identifier; sx = t.clientX; sy = t.clientY; stick.style.left = sx + 'px'; stick.style.top = sy + 'px'; stick.style.display = 'block'; }
      else if (lId === null) { lId = t.identifier; lx = t.clientX; ly = t.clientY; }
    }
  }, { passive: false });
  root.addEventListener('touchmove', e => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === sId) {
        let dx = t.clientX - sx, dy = t.clientY - sy; const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; }
        knob.style.transform = `translate(${dx}px,${dy}px)`;
        const k = Math.min(1, d / R), s = k < .15 ? 0 : (k - .15) / .85;   // dead zone, then 0..1
        const n = Math.hypot(dx, dy) || 1; TOUCH.x = dx / n * s; TOUCH.y = -dy / n * s; TOUCH.run = d > R * .92 && dy < 0;
      } else if (t.identifier === lId) { look(t.clientX - lx, t.clientY - ly); lx = t.clientX; ly = t.clientY; }
    }
  }, { passive: false });
  const end = e => {
    for (const t of e.changedTouches) {
      if (t.identifier === sId) { sId = null; TOUCH.x = TOUCH.y = 0; TOUCH.run = false; stick.style.display = 'none'; knob.style.transform = ''; }
      if (t.identifier === lId) lId = null;
      const up = held.get(t.identifier); if (up) { up(); held.delete(t.identifier); }
    }
    for (const b of root.querySelectorAll('.b.on')) if (b !== btn.AIM && ![...held.values()].length) b.classList.remove('on');
  };
  root.addEventListener('touchend', end); root.addEventListener('touchcancel', end);
  let wasAim = false, wasBuild = '';
  function sync() {   // once a frame: AIM lit while the gun is really aimed, the building names while building
    const a = !!aiming(), bd = building();
    if (a !== wasAim) { wasAim = a; btn.AIM.classList.toggle('on', a); }
    if (bd !== wasBuild) { wasBuild = bd; for (const k in btn) btn[k].textContent = NAMES[bd][k] || k; }
  }
  return { show() { root.style.display = 'block'; }, sync };
}
