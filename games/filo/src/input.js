// Keyboard, mouse, touch and gamepad, all reduced to the same few actions.
const KEYS = {
  Space: 'jump', KeyJ: 'act', KeyK: 'tool', KeyE: 'tool', KeyQ: 'cycle', ShiftLeft: 'dash', ShiftRight: 'dash', KeyC: 'slam', ControlLeft: 'slam', KeyL: 'slam',
  Escape: 'pause', KeyP: 'pause', Tab: 'journal', KeyF: 'act', KeyG: 'form', KeyV: 'form', KeyB: 'burst', KeyH: 'burst', Digit1: 'form1', Digit2: 'form2', Digit3: 'form3', Enter: 'act', KeyR: 'recenter',
};
const DIRS = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };

export class Input {
  constructor(canvas) {
    this.canvas = canvas; this.down = {}; this.hit = {}; this.keys = new Set(); this.lookX = this.lookY = 0; this.mx = this.my = 0; this.sens = 1; this.invert = false;
    this.enabled = false; this.touch = { x: 0, y: 0, on: false }; this.isTouch = false; this.device = 'keys'; this.bot = null; this.lastLook = 0; this.locked = false;
    addEventListener('keydown', (e) => {
      if (!e.isTrusted && !this.allowSynthetic) return;
      const a = KEYS[e.code]; this.device = 'keys';
      if (a || DIRS[e.code]) { if (this.enabled || e.code === 'Tab') e.preventDefault(); }
      if (e.repeat) return; this.keys.add(e.code); if (a) this.press(a);
    });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); const a = KEYS[e.code]; if (a && ![...this.keys].some((k) => KEYS[k] === a)) this.release(a); });
    addEventListener('blur', () => this.clear());
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    let drag = null;
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
      this.device = 'keys';
      if (!this.enabled) return;
      if (!this.locked) { this.lock(); drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; if (this.noLock) this.press(e.button === 2 ? 'tool' : 'act'); return; }
      this.press(e.button === 2 ? 'tool' : e.button === 1 ? 'cycle' : 'act');
    });
    addEventListener('pointerup', (e) => { if (drag && drag.id === e.pointerId) drag = null; if (e.pointerType !== 'touch') { this.release('act'); this.release('tool'); } });
    addEventListener('pointercancel', () => { drag = null; });
    addEventListener('pointermove', (e) => {
      if (this.locked) { this.look(e.movementX * 0.0024, e.movementY * 0.0022); return; }
      if (drag && drag.id === e.pointerId) { const k = e.pointerType === 'touch' ? 0.0062 : 0.0045; this.look((e.clientX - drag.x) * k, (e.clientY - drag.y) * k); drag.x = e.clientX; drag.y = e.clientY; }
    });
    canvas.addEventListener('wheel', (e) => { if (this.enabled) { this.zoom = (this.zoom || 0) + Math.sign(e.deltaY) * 0.6; e.preventDefault(); } }, { passive: false });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === canvas; const own = this.own; if (!this.locked) this.own = false; if (was && !this.locked && !own && this.enabled && this.onUnlock) this.onUnlock(); });
    document.addEventListener('pointerlockerror', () => { this.noLock = true; });
  }
  lock() { if (this.isTouch || this.noLock || !this.canvas.requestPointerLock) return; try { const p = this.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => { this.noLock = true; }); } catch { this.noLock = true; } }
  unlock() { try { if (document.pointerLockElement) { this.own = true; /* the game let go, not the player */ document.exitPointerLock(); } } catch { /* not allowed here */ } }
  look(x, y) { this.lookX += x * this.sens; this.lookY += y * this.sens * (this.invert ? -1 : 1); this.lastLook = 0; }
  press(a) { this.down[a] = true; this.hit[a] = true; }
  release(a) { this.down[a] = false; }
  clear() { this.keys.clear(); this.down = {}; this.hit = {}; this.touch.x = this.touch.y = 0; this.far = false; }
  /** Reads devices once per frame. */
  poll(dt) {
    this.lastLook += dt; let x = 0, y = 0;
    for (const k of this.keys) if (DIRS[k]) { x += DIRS[k][0]; y += DIRS[k][1]; }
    if (this.keys.has('KeyZ')) this.look(-1.9 * dt, 0); if (this.keys.has('KeyX')) this.look(1.9 * dt, 0);
    if (this.touch.on) { x += this.touch.x; y += this.touch.y; }
    let pads = []; try { pads = navigator.getGamepads ? navigator.getGamepads() : []; } catch { /* blocked */ }
    const p = [...pads].find((q) => q && q.connected && q.mapping === 'standard');
    if (p) {
      const dz = (v) => (Math.abs(v) < 0.18 ? 0 : v); const gx = dz(p.axes[0]), gy = dz(p.axes[1]); x += gx; y -= gy; const rx = dz(p.axes[2]), ry = dz(p.axes[3]); if (rx || ry) this.look(rx * 2.7 * dt, ry * 1.9 * dt);
      const map = { 0: 'jump', 2: 'act', 3: 'tool', 1: 'dash', 4: 'cycle', 5: 'burst', 6: 'slam', 7: 'form', 9: 'pause', 8: 'journal', 11: 'recenter' }, st = {}; for (const i in map) if (p.buttons[i]?.pressed) st[map[i]] = true;
      this.pad = this.pad || {}; for (const a of new Set(Object.values(map))) { if (st[a] && !this.pad[a]) { this.press(a); this.device = 'pad'; } else if (!st[a] && this.pad[a]) this.release(a); this.pad[a] = !!st[a]; } if (gx || gy) this.device = 'pad';
    }
    if (this.bot) { x = this.bot.x || 0; y = this.bot.y || 0; }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.mx = x; this.my = y;
  }
  take(a) { const h = this.hit[a]; this.hit[a] = false; return !!h; }
  endFrame() { this.hit = {}; this.lookX = this.lookY = 0; this.zoom = 0; }
  key(a) { // label to show in hints
    const K = { jump: 'Space', act: 'J', tool: 'E', cycle: 'Q', dash: 'Shift', slam: 'C', form: 'G', burst: 'B', journal: 'Tab', pause: 'Esc' }, P = { jump: 'A', act: 'X', tool: 'Y', cycle: 'LB', dash: 'B', slam: 'LT', form: 'RT', burst: 'RB', journal: 'View', pause: 'Menu' }, N = { jump: 'Jump', act: 'Hit', tool: 'Tool', cycle: 'Swap', dash: 'Sprint', slam: 'Slam', form: 'Form', burst: 'Burst', journal: 'Journal', pause: 'Pause' };
    return this.isTouch ? N[a] : this.device === 'pad' ? P[a] : K[a];
  }
}
