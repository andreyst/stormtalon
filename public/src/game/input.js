// Keyboard and mouse, or thumbs on a phone. The mouse is captured (pointer lock) while playing.
import { TOUCH, store } from '../util.js';

const LOOK = 2.6;      // a thumb drag turns the view this much more than the same mouse movement
const STICK = 52;      // how far the thumb stick travels, in CSS pixels
const PAD = `<div class="stick"><i></i></div>
<div class="tb fire" data-k="fire"><span>FIRE</span></div>
<div class="tb alt" data-k="alt"><span>MORTAR</span><b></b></div>
<div class="tb msl" data-k="msl"><span>SEEKER</span><b></b></div>
<div class="tb jump" data-k="jump"><span>JUMP</span></div>
<div class="tb boost" data-k="boost"><span>SPRINT</span></div>
<div class="tb morph" data-k="morph"><span>FLY</span></div>
<div class="tb zoom" data-k="zoom"><span>ZOOM</span></div>
<div class="tb pause" data-k="pause"><span>II</span></div>`;

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set(); this.pressed = new Set();
    this.dx = 0; this.dy = 0; this.buttons = 0; this.wheel = 0;
    this.locked = false;
    this.sens = Number(store.get('st.sens')) || 1;
    this.invert = store.get('st.invert') === '1';
    this.onLockChange = null; this.onLockFail = null; this.onPause = null; this.lockPromise = false;
    // Thumb stick, each axis -1..1 (x: right, y: down).
    this.touch = TOUCH; this.stickX = 0; this.stickY = 0;
    addEventListener('keydown', (e) => {
      if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.buttons = 0; });
    addEventListener('mousemove', (e) => { if (this.locked) { this.dx += e.movementX; this.dy += e.movementY; } });
    addEventListener('mousedown', (e) => { if (this.locked) { this.buttons |= 1 << e.button; this.pressed.add('Mouse' + e.button); e.preventDefault(); } });
    addEventListener('mouseup', (e) => { if (this.locked) this.buttons &= ~(1 << e.button); });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (!this.locked) { this.buttons = 0; this.keys.clear(); }
      this.onLockChange && this.onLockChange(this.locked);
    });
    // Browsers whose request returns no promise report a refusal only through this event.
    document.addEventListener('pointerlockerror', () => { if (!this.lockPromise && !this.locked && this.onLockFail) this.onLockFail(); });
    if (this.touch) this.initTouch();
  }

  // On-screen controls: the left thumb moves a stick that appears where it lands, the right thumb
  // drags to aim, and a drag may start on a button, so you can hold FIRE and keep aiming.
  initTouch() {
    const pad = this.pad = document.createElement('div');
    pad.id = 'touch'; pad.innerHTML = PAD;
    document.body.appendChild(pad);
    const stick = pad.querySelector('.stick'), knob = stick.firstChild;
    const ptr = new Map(); let stickId = null, boostWas = false, boostAt = 0;
    const boostBtn = pad.querySelector('[data-k="boost"]');
    this.cancelBoost = () => { if (this.keys.delete('ShiftLeft')) boostBtn.classList.remove('on'); };
    const press = (k, on) => {
      if (k === 'fire') this.buttons = on ? this.buttons | 1 : this.buttons & ~1;
      else if (k === 'alt') { this.buttons = on ? this.buttons | 4 : this.buttons & ~4; if (on) this.pressed.add('Mouse2'); }
      else if (k === 'msl') { if (on) { this.keys.add('KeyF'); this.pressed.add('KeyF'); } else this.keys.delete('KeyF'); }
      else if (k === 'jump') { if (on) this.keys.add('Space'); else this.keys.delete('Space'); }
      else if (k === 'boost') {
        // A tap switches sprint (or the afterburner) on and a second tap switches it off, so the thumb is
        // free to aim and fire meanwhile; holding the button works too, and letting go then stops it.
        if (on) { boostWas = this.keys.has('ShiftLeft'); boostAt = performance.now(); this.keys.add('ShiftLeft'); }
        else if (boostWas || performance.now() - boostAt > 350) this.keys.delete('ShiftLeft');
      }
      else if (k === 'morph') { if (on) this.pressed.add('KeyE'); }
      else if (k === 'zoom') { if (on) this.pressed.add('KeyZ'); }
      else if (k === 'pause') { if (on && this.onPause) this.onPause(); }
    };
    const rest = () => { stickId = null; this.stickX = this.stickY = 0; stick.classList.remove('held'); stick.style.left = stick.style.top = ''; knob.style.transform = ''; };
    this.release = () => { for (const t of ptr.values()) if (t.k) { press(t.k, false); t.b.classList.remove('on'); } ptr.clear(); rest(); this.buttons = 0; this.cancelBoost(); };
    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const b = e.target.closest('[data-k]'), k = b ? b.dataset.k : null;
      const t = { x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, k, b, stick: !k && stickId === null && e.clientX < innerWidth * 0.42 };
      if (k) { press(k, true); b.classList.add('on'); }
      if (t.stick) { stickId = e.pointerId; stick.classList.add('held'); stick.style.left = t.ox + 'px'; stick.style.top = t.oy + 'px'; }
      ptr.set(e.pointerId, t);
    });
    addEventListener('pointermove', (e) => {
      const t = ptr.get(e.pointerId); if (!t) return;
      if (t.stick) {
        let x = (e.clientX - t.ox) / STICK, y = (e.clientY - t.oy) / STICK; const m = Math.hypot(x, y);
        if (m > 1) { x /= m; y /= m; }
        // A small dead zone, so a resting thumb does not creep.
        const d = Math.min(1, m), k = d < 0.14 ? 0 : (d - 0.14) / 0.86 / (d || 1);
        this.stickX = x * k; this.stickY = y * k;
        knob.style.transform = `translate(${x * STICK}px, ${y * STICK}px)`;
      } else { this.dx += (e.clientX - t.x) * LOOK; this.dy += (e.clientY - t.y) * LOOK; }
      t.x = e.clientX; t.y = e.clientY;
    });
    const up = (e) => {
      const t = ptr.get(e.pointerId); if (!t) return;
      ptr.delete(e.pointerId);
      if (t.k) { press(t.k, false); t.b.classList.toggle('on', t.k === 'boost' && this.keys.has('ShiftLeft')); }
      if (t.stick) rest();
    };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    // No pinch zoom, magnifier or text selection in the middle of a fight.
    for (const n of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(n, (e) => e.preventDefault());
    pad.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  }

  // Show the on-screen controls only while flying.
  show(on) { if (this.pad && on !== this.shown) { this.shown = on; this.pad.classList.toggle('show', on); if (!on) this.release(); } }
  // The words (and count) on a button.
  label(k, text, n) {
    if (!this.pad) return;
    const L = this.labels || (this.labels = {}), key = text + '|' + (n ?? '');
    if (L[k] === key) return;
    L[k] = key;
    const b = this.pad.querySelector(`[data-k="${k}"]`);
    b.firstChild.textContent = text; if (b.children[1]) b.children[1].textContent = n ?? '';
    b.classList.toggle('empty', n === 0);
  }

  // Ask the browser for the mouse. It may refuse: for about a second after Esc, and whenever the
  // request does not follow a click or a key (Esc itself does not count). onLockFail reports that.
  lock() {
    if (this.touch || this.locked) return;
    const fail = () => { if (!this.locked && this.onLockFail) this.onLockFail(); };
    let p;
    try { p = this.canvas.requestPointerLock({ unadjustedMovement: true }); } catch { fail(); return; }
    this.lockPromise = !!(p && p.catch);
    if (this.lockPromise) p.catch((e) => {
      if (!e || e.name !== 'NotSupportedError') { fail(); return; }
      const q = this.canvas.requestPointerLock();           // raw mouse input is not available here
      if (q && q.catch) q.catch(fail);
    });
  }
  unlock() { document.exitPointerLock?.(); }

  down(code) { return this.keys.has(code); }
  hit(code) { return this.pressed.has(code); }
  mouse(b) { return (this.buttons & (1 << b)) !== 0; }
  axis(neg, pos, neg2, pos2) {
    const k = (this.down(pos) || this.down(pos2) ? 1 : 0) - (this.down(neg) || this.down(neg2) ? 1 : 0);
    if (k || !this.touch) return k;
    return pos === 'KeyW' ? -this.stickY : pos === 'KeyA' ? -this.stickX : 0;
  }

  // Call once at the end of every frame.
  endFrame() { this.pressed.clear(); this.dx = 0; this.dy = 0; this.wheel = 0; }
}
