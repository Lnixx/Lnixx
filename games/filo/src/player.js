// Zeebaq's moves: running, rolling, jumping, climbing, swimming, swinging and
// repairing glitched machines with the plug-tail. Poses live in filo.js.
import { THREE, V, clamp, lerp, damp, dampAng, angDiff, TAU, dist2, rand } from './util.js';
import { mat, steel, mk, rb } from './models.js';
import { makeFilo, FiloAnim, Swoosh } from './filo.js';
import { Merc } from './merc.js';
import { spark, sparkAim, gunHold } from './ways.js';
import { Scarf } from './toys.js';
import { Rope } from './fx.js';
import { Forms } from './forms.js';
import { ATK, STRING, AIR, ENDER, HOW, MOVE_NAME, isEnd, goesOn, grand, thunder } from './combat.js';

export const R = 0.42, H = 1.6, GRAV = 27;
const WATER = { c: V(), unsafe: true, noMantle: true, water: true };
const t1 = V(), t2 = V(), t3 = V(), TOP = 9.4, STEEP = 0.63;
const mag0 = Math.hypot;
const toward = (a, b, d) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d));
/** Length of each attack, and when it connects: [length, from, to, next press allowed]. */

export class Player {
  constructor(g) {
    this.g = g; const m = this.m = makeFilo(); g.scene.add(m.root); this.pos = V(); this.vel = V(); this.n = V(0, 1, 0); this.yaw = 0;
    this.tail = Array.from({ length: 14 }, () => ({ p: V(), o: V() })); this.rope = new Rope(14, 0.034, steel('#cfd6e2')); g.scene.add(this.rope.mesh);
    const plug = this.plug = new THREE.Group(); mk(plug, rb(0.24, 0.24, 0.28, 0.07), mat('#ff6f1f', 0.42)); mk(plug, rb(0.27, 0.27, 0.06, 0.03), steel('#f0b84e'), 0, 0, 0.12); for (const s of [-1, 1]) mk(plug, rb(0.045, 0.1, 0.18, 0.015), steel(), s * 0.06, 0, 0.23); g.scene.add(plug);
    const blob = this.blob = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), new THREE.MeshBasicMaterial({ color: '#0a0f1a', transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); blob.renderOrder = 2; g.scene.add(blob);
    const aim = this.aim = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 32), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthTest: false, depthWrite: false })); aim.visible = false; aim.renderOrder = 9; g.scene.add(aim);
    this.scarf = new Scarf(g.scene, m); this.trail = new Swoosh(g.scene); this.form = null; this.stam = 1; this.puff = 0; this.forms = new Forms(this); this.anim = new FiloAnim(this); this.merc = new Merc(this); this.reset(V(), 0);
  }
  /** A present from one of the ten giants. */
  gift(i) { return !!this.g.save.z?.gift?.[i]; }
  get maxCells() { const s = this.g.save; return 5 + (s.up.cell || 0) + (s.skill?.cell || 0) + (s.lv >= 4 ? 1 : 0) + (s.lv >= 9 ? 1 : 0) + (s.z?.gift?.[6] ? 1 : 0); }
  get cord() { return 8 + (this.g.save.up.cord ? 3 : 0); }
  get spinR() { return 2.3 + (this.g.save.up.spin ? 0.9 : 0) + (this.g.save.lv >= 3 ? 0.35 : 0) + (this.form === 'iron' ? 0.7 : 0); }
  get land() { return this.g.world?.land; }
  /** True while a hit from Zeebaq is on its way, so touching a machine does not hurt. */
  get armed() { return !!this.atk || this.scoot > 0 || this.whirl > 0 || !!this.zip || this.rolling || this.slam > 0; }
  reset(p, yaw = 0) {
    this.forms?.end(true); this.toy?.stop(this, true); this.toy = null; this.curio = null; this.pushing = 0; this.lampT = 0;
    this.pos.copy(p); this.vel.set(0, 0, 0); this.n.set(0, 1, 0); this.yaw = yaw;
    Object.assign(this, { stam: 1, puff: 0, rest: 0, sprint: false, scoot: 0, wallRun: null, wallT: 0, pose: 0, grounded: false, ground: null, coyote: 0, buffer: 0, airJumps: 1, airDash: true, flip: 0, flipK: 0, flipD: 0.46, atk: null, atkQ: 0, comboN: 0, comboT: 0, whole: 0, whirl: 0, whirlCd: 0, zip: null, dash: 0, dashCd: 0, rolling: false, rollT: 0, slam: 0, slamT: 9, slamNext: 0, charge: 0, inv: 0, hurtT: 0, swing: null, rail: null, railCd: 0, hang: null, hangCd: 0, cannon: null, shotT: null, gliding: false, wall: null, held: null, squash: 1, lock: 0, safeT: 0, napping: false, ripT: 0, blip: 0, landT: 0, landK: 0, throwT: 0, lift: 0, idle: 0, skid: 0, sliding: false, swim: false, long: false, chainN: 0, chainT: 0, accel: 0, foe: null, short: false, wasGl: false });
    this.safe = p.clone(); this.tail.forEach((n, i) => { n.p.set(p.x, p.y + 0.6 - i * 0.02, p.z - 0.3 - i * 0.1); n.o.copy(n.p); }); this.trail.clear(); this.m.root.visible = true;
  }
  hurt(n = 1, from = null, force = 7) {
    if (this.toy) return false;
    const g = this.g; if (this.inv > 0 || g.frozen || this.napping || this.cannon || this.shotT) return false;
    if (this.dash > 0) { if (!this.dodged) { this.dodged = true; g.perfectDodge(); } return false; } if (this.zip) return false; if (this.form === 'iron') { this.forms.shrug(); return false; }
    if (g.save.easy) n = Math.min(n, 1); g.cells = Math.max(0, g.cells - n); this.inv = g.save.easy ? 2.2 : 1.4; this.hurtT = 0.32; g.sound.sfx('hurt'); g.shake(0.4); g.hitStop(0.06); g.fx.burst(this.mid(t1), 14, ['#ffd257', '#ff7a2b', '#fff'], 7); g.stats.hits++; g.dropCombo();
    if (from) { const dx = this.pos.x - from.x, dz = this.pos.z - from.z, d = Math.hypot(dx, dz) || 1; this.vel.x = dx / d * force; this.vel.z = dz / d * force; this.vel.y = Math.max(this.vel.y, 6); this.grounded = false; this.lock = 0.24; this.yaw = Math.atan2(-dx, -dz); }
    this.swing = this.rail = this.atk = this.hang = null; this.rolling = false; this.whirl = 0; this.charge = 0; this.whole = 0; this.slam = 0; g.ui.cells(); if (g.cells <= 0) g.nap(); return true;
  }
  mid(o = t2) { return o.set(this.pos.x, this.pos.y + 0.9, this.pos.z); }
  fwd(o = V()) { return o.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  refresh() { this.airJumps = 1; this.airDash = true; this.airD2 = this.g.save.lv >= 15; this.airN = 0; this.airK = 0; if (this.forms) this.forms.fuel = 1.9; }
  launch(v, sound = 'spring') { this.vel.y = v; this.short = false; this.grounded = false; this.coyote = 0; this.refresh(); this.slam = 0; this.gliding = false; this.rolling = false; this.zip = null; this.atk = null; this.lift = 0.25; this.somersault(0, 0.5); if (sound) this.g.sound.sfx(sound); this.squash = 1.35; }
  somersault(kind = 0, d = 0.44) { this.flip = 0.001; this.flipK = kind; this.flipD = d; }

  update(dt) {
    const g = this.g, I = g.input, w = g.world, p = this.pos, ctl = !g.frozen && !this.napping;
    for (const k of ['inv', 'hurtT', 'dashCd', 'lock', 'landT', 'throwT', 'lift', 'railCd', 'hangCd', 'buffer', 'coyote', 'comboT', 'atkQ', 'chainT', 'whirlCd', 'skid']) this[k] -= dt; this.slamT += dt;
    if (this.grounded && this.ground?.dynamic) { const c = this.ground, d = c.delta; if (d.yaw) { const s = Math.sin(d.yaw), k = Math.cos(d.yaw), x = p.x - c.c.x + d.x, z = p.z - c.c.z + d.z; p.x = c.c.x + x * k + z * s; p.z = c.c.z - x * s + z * k; this.yaw += d.yaw; } else { p.x += d.x; p.z += d.z; } p.y += d.y; }
    let ix = 0, iz = 0, mag = 0; if (ctl) { const s = Math.sin(g.cam.yaw), c = Math.cos(g.cam.yaw); ix = -s * I.my + c * I.mx; iz = -c * I.my - s * I.mx; mag = Math.min(1, Math.hypot(ix, iz)); }
    this.moving = mag > 0.1; this.idle = this.moving || !this.grounded ? 0 : this.idle + dt; if (ctl && I.take('jump')) this.buffer = 0.16; const held = ctl && (I.down.jump || I.bot?.glide);
    this.stamina(dt, mag, ctl);
    if (this.pose > 0) { this.pose -= dt; this.vel.set(0, 0, 0); this.animate(dt, 0); return; }
    if (this.toy) { this.toy.drive(this, dt, { ix, iz, mag, held, ctl }); if (w === g.world) this.animate(dt, mag); return; }
    if (w.ride) { w.ride.drive(this, dt); if (w === g.world) this.animate(dt, 0); return; }
    if (g.burst.t > 0) { for (const k of ['act', 'dash', 'slam', 'tool', 'jump', 'burst']) I.take(k); g.burst.update(dt); } if (ctl) { if (I.take('burst')) g.burst.press(); if (I.take('form')) this.forms.press(); for (const [k, f] of [['form1', 'iron'], ['form2', 'steam'], ['form3', 'turbo']]) if (I.take(k)) this.forms.press(f); } this.puffing = false; this.forms.update(dt); if (this.forms.mt > 0) { this.vel.set(0, 0, 0); this.atk = null; for (const k of ['act', 'dash', 'slam', 'tool']) I.take(k); this.whole = -9; this.animate(dt, 0); return; }
    this.foe = w.findFoe(this, 9, this.moving ? Math.atan2(ix, iz) : this.yaw, 1.9);
    if (this.cannon) { this.inCannon(dt); I.take('act'); I.take('dash'); I.take('slam'); I.take('tool'); }
    else if (this.shotT) this.flight(dt);
    else {
      if (this.hang) this.climb(dt); else if (this.zip) this.zipping(dt); else if (this.swing) this.doSwing(dt, ix, iz); else if (this.rail) this.doRail(dt); else this.doMove(dt, ix, iz, mag, held, ctl, w.phys);
      if (ctl && !this.hang) this.actions(dt, ix, iz, mag);
    }
    if (p.y < w.killY) this.fall(); this.animate(dt, mag);
  }

  // ---------------------------------------------------- sprint and stamina
  /** How long a full lamp core lasts at a sprint, in seconds. */
  get wind() { return (this.g.save.easy ? 7 : 5) + (this.g.save.skill?.wind || 0) * 2 + (this.g.save.lv >= 5 ? 1 : 0); }
  stamina(dt, mag, ctl) {
    const g = this.g, I = g.input, busy = this.toy || this.swing || this.rail || this.swim || this.held || this.charge > 0 || this.sliding || this.gliding || this.whirl > 0 || this.napping || g.world.ride || this.cannon;
    const want = ctl && mag > 0.5 && (I.down.dash || I.far || I.bot?.sprint) && !busy, was = this.sprint; this.puff = Math.max(0, this.puff - dt);
    if (this.rolling && this.grounded && this.rollT > 0.3 && want && !I.bot?.roll && this.n.x * this.vel.x + this.n.z * this.vel.z < 1.2) { this.rolling = false; this.dash = 0; }
    this.sprint = want && this.stam > 0 && this.puff <= 0 && !this.rolling && (this.grounded || was || !!this.wallRun) && this.skid <= 0;
    if (this.sprint && !was) { g.sound.sfx('dash', 1.25); this.rammed = new Set(); g.met('sprint'); }
    const use = this.form === 'turbo' ? 0 : this.wallRun ? 1.7 : this.sprint && this.grounded ? 1 : 0;
    if (use) { this.stam -= dt / this.wind * use; this.rest = 0.4; if (this.stam <= 0) { this.stam = 0; this.puff = 1.5; this.sprint = false; this.wallRun = null; g.sound.sfx('puff'); g.fx.steam(this.pos.x, this.pos.y + 1.3, this.pos.z, 12, '#ffffff', 2.4, 0.3); g.met('puff'); } }
    else if ((this.rest -= dt) < 0) this.stam = Math.min(1, this.stam + dt * (mag < 0.1 ? 0.85 : 0.5));
    if (this.sprint && this.grounded) { const b = Math.sin(this.yaw), c = Math.cos(this.yaw); this.jet = !this.jet; const s = this.jet ? 0.1 : -0.1; g.fx.spawn(this.pos.x - b * 0.3 + c * s, this.pos.y + 0.98, this.pos.z - c * 0.3 - b * s, this.vel.x * 0.72, rand(-1.4, -0.6), this.vel.z * 0.72, 0.14, 0.11, this.jet ? '#ffb648' : '#7ff5ff'); if (this.vel.x ** 2 + this.vel.z ** 2 > 150 && Math.random() < 0.18) g.fx.dust(this.pos.x, this.pos.y, this.pos.z, 1, this.dustC || '#fff', 0.45); }
    g.ui?.stam?.(this);
  }
  // ------------------------------------------------------------ jumping
  jump(v0, flip) { this.vel.y = v0 * (this.gift(8) ? 1.1 : 1); this.short = true; this.grounded = false; this.coyote = 0; this.buffer = 0; this.slam = 0; this.sliding = false; this.squash = 1.25; this.long = false; this.air1 = !this.air1; const f = this.g.fx, p = this.pos; if (flip !== undefined && flip !== false) { this.somersault(flip === true ? 0 : flip); this.g.sound.sfx('jump2'); f.dust(p.x, p.y, p.z, 7, '#fff1c2'); } else { this.g.sound.sfx('jump'); f.dust(p.x, p.y, p.z, 5); } }
  /** Picks the right jump for what Zeebaq is doing on the ground. */
  groundJump(ix, iz) {
    const v = this.vel, sp = Math.hypot(v.x, v.z), g = this.g;
    if (this.charge > 0) { this.charge = 0; this.jump(14.6, 2); this.flipD = 0.62; v.x = -Math.sin(this.yaw) * 4.5; v.z = -Math.cos(this.yaw) * 4.5; this.lock = 0.15; g.met('backflip'); return; }
    if (this.rolling || this.dash > 0 || this.scoot > 0) { this.scoot = 0; const k = Math.max(sp, 14.5) / (sp || 1); this.rolling = false; this.dash = 0; this.jump(9.8, false); v.x = sp > 0.5 ? v.x * k : Math.sin(this.yaw) * 14.5; v.z = sp > 0.5 ? v.z * k : Math.cos(this.yaw) * 14.5; this.long = true; g.sound.sfx('jump2'); g.met('longjump'); return; }
    if (this.skid > 0) { this.skid = 0; const a = Math.hypot(ix, iz) > 0.2 ? Math.atan2(ix, iz) : this.yaw + Math.PI; this.yaw = a; v.x = Math.sin(a) * 5.5; v.z = Math.cos(a) * 5.5; this.jump(14.4, 1); this.flipD = 0.55; return; }
    if (this.slamT < 0.34) { this.jump(14.8, 3); this.flipD = 0.6; return; }
    this.chainN = this.chainT > 0 && sp > 5.5 ? this.chainN + 1 : 1; if (this.chainN === 2) this.jump(12.9, false); else if (this.chainN >= 3) { this.jump(15.2, 0); this.flipD = 0.62; this.chainN = 0; g.fx.ring(this.pos.x, this.pos.y, this.pos.z, 2.4, '#ffd257'); g.met('triple'); } else this.jump(11.3 + Math.min(0.7, sp * 0.07), false);
  }
  // ------------------------------------------------------------- moving
  doMove(dt, ix, iz, mag, held, ctl, ph) {
    const g = this.g, w = g.world, p = this.pos, v = this.vel, grav = GRAV * (w.gravity?.(p) ?? 1), L = this.land, sea = L ? L.sea : -1e9; const sp0 = Math.hypot(v.x, v.z);
    // Water: a bulb is mostly empty space, so Zeebaq floats
    const gh = L ? L.h(p.x, p.z) : -1e9, deep = gh < sea - 0.95, was0 = this.swim; this.swim = deep && p.y < sea - 0.62 && v.y < 5 && !(this.grounded && this.ground && !this.ground.land && p.y > sea - 1.3);
    if (this.swim) {
      if (!was0) { g.sound.sfx('splash'); g.fx.ring(p.x, sea, p.z, 2.6, '#ffffff', 0.6); g.fx.burst(t1.set(p.x, sea, p.z), 18, ['#ffffff', '#bfefff'], 6, { up: 3 }); this.slam = 0; this.rolling = false; this.gliding = false; this.atk = null; v.y *= 0.3; g.met('swim'); } this.grounded = false; this.refresh(); this.coyote = 0.1; this.sliding = false;
      const top = this.dash > 0 ? 13 : this.form === 'turbo' ? 10 : 6.4; const out = Math.max(Math.abs(p.x), Math.abs(p.z)) - (L.S - 7); let tx = ix * top, tz = iz * top; if (out > 0) { tx = -p.x / L.S * 7; tz = -p.z / L.S * 7; } if (this.dash > 0) { this.dash -= dt; tx = this.dashX * 13; tz = this.dashZ * 13; } v.x = damp(v.x, tx, 3.4, dt); v.z = damp(v.z, tz, 3.4, dt); v.y = damp(v.y, (sea - 0.82 + Math.sin(g.time * 2.4) * 0.05 - p.y) * 9, 9, dt); if (mag > 0.1) this.yaw = dampAng(this.yaw, Math.atan2(ix, iz), 7, dt);
      if (sp0 > 1.5 && Math.random() < sp0 * 0.05) g.fx.spawn(p.x + rand(-0.4, 0.4), sea + 0.05, p.z + rand(-0.4, 0.4), 0, 0.4, 0, 0.6, 0.3, '#ffffff', { end: 0.9, a: 0.55 }); if (Math.random() < 0.02) g.fx.ring(p.x, sea, p.z, 1.6, '#ffffff', 1);
      if (this.buffer > 0) { this.jump(12.2, false); g.sound.sfx('splash'); g.fx.burst(t1.set(p.x, sea, p.z), 12, ['#ffffff', '#bfefff'], 5, { up: 3 }); this.swim = false; }
    } else {
      this.ground1(dt, ix, iz, mag, sp0);
      if (this.buffer > 0) {
        if (this.grounded && this.sliding) { v.x += this.n.x * 7; v.z += this.n.z * 7; this.jump(9.5, false); } else if (this.grounded || this.coyote > 0) this.groundJump(ix, iz);
        else if (this.wallRun) { const W = this.wallRun; v.x = W.x * 7.5 + W.tx * 9.5; v.z = W.z * 7.5 + W.tz * 9.5; this.yaw = Math.atan2(v.x, v.z); this.jump(12.4, 0); this.lock = 0.16; this.wallRun = null; this.wallT = 0; this.airJumps = 1; this.airDash = true; }
        else if (this.wall?.grip) { v.x = this.wall.x * 8.6; v.z = this.wall.z * 8.6; this.yaw = Math.atan2(v.x, v.z); this.jump(12, 0); this.lock = 0.2; this.refresh(); this.wall = null; }
        else if (this.airJumps > 0 && this.slam === 0) { this.airJumps--; this.rolling = false; this.atk = null; this.jump(10.4, [0, 1, 3][Math.random() * 3 | 0]); }
      }
      this.gliding = !this.grounded && !this.wallRun && held && this.slam === 0 && !this.atk && !this.rolling && (this.gliding || (v.y < 0.5 && (this.form === 'steam' ? this.forms.fuel <= 0 : this.airJumps === 0 && this.flip === 0))); if (this.gliding && !this.wasGl) g.sound.sfx('glide'); this.wasGl = this.gliding;
      const lift0 = w.updraft?.(p);
      if (this.slam > 0) { this.slam += dt; if (this.slam < 0.16) { v.x *= 0.8; v.z *= 0.8; v.y = 1.5; } else v.y = -34; }
      else if (lift0) { v.y = damp(v.y, lift0, 6, dt); this.grounded = false; this.gliding = false; this.rolling = false; this.refresh(); }
      else if (this.grounded) v.y = 0;
      else if (this.wallRun) { const W = this.wallRun; v.y = lerp(4.6, -2.2, clamp(this.wallT / 1.15, 0, 1)); v.x = W.tx * W.sp - W.x * 2; v.z = W.tz * W.sp - W.z * 2; this.yaw = dampAng(this.yaw, Math.atan2(W.tx, W.tz), 18, dt); }
      else if (this.dash > 0) v.y = Math.max(v.y - grav * 0.2 * dt, -1);
      else if (this.form === 'steam' && held && this.forms.fuel > 0 && !this.atk && (v.y < 7 || this.forms.fuel < 1.9)) { this.forms.fuel -= dt; this.puffing = true; v.y = damp(v.y, 6.8, 5, dt); this.flip = 0; if (Math.random() < 0.12) g.sound.sfx('puff'); }
      else { let k = v.y > 0 ? grav : grav * 1.18; if (v.y > 0 && !held && this.short && v.y < 13) k *= 1.75; if (this.atk && v.y < 0) k *= 0.45; v.y -= k * dt; if (this.gliding) v.y = damp(v.y, (this.form === 'steam' || g.save.skill?.glide ? -0.55 : -1) + (this.gift(4) ? 1 : 0), 14, dt); v.y = Math.max(v.y, -28); }
    }
    this.sweep(dt, ix, iz, ph, L); const turbo = this.form === 'turbo', out1 = L ? Math.max(Math.abs(p.x), Math.abs(p.z)) - (L.S - 9) : 0; if (turbo && out1 > 0) { v.x -= p.x / L.S * 60 * dt; v.z -= p.z / L.S * 60 * dt; }
    if (turbo && L && v.y <= 0 && !this.swim && p.y < sea + 0.06 && L.h(p.x, p.z) < sea - 0.12 && Math.hypot(v.x, v.z) > 7) { /* fast enough to run on water */ p.y = sea; const w0 = this.wr; this.wr = true; this.landOn({ y: sea, n: t3.set(0, 1, 0), c: WATER }, w0, dt); if (Math.random() < 0.8) g.fx.burst(t1.set(p.x, sea, p.z), 2, ['#ffffff', '#bfefff'], 4, { up: 3, life: 0.6 }); g.met('water'); } else this.wr = false;
    if (L && !this.swim && this.grounded && p.y < sea - 0.05 && sp0 > 2 && Math.random() < 0.5) g.fx.burst(t1.set(p.x, sea, p.z), 2, ['#ffffff'], 3, { up: 2, life: 0.6 });
    if (!this.grounded && !this.swim && this.railCd <= 0 && v.y < 3 && !this.rolling) for (const r of w.rails) { const q = r.near(p); if (q && q.d < 1.25) { this.rail = { r, s: q.s, dir: (r.oneWay ? 1 : (v.x * q.t.x + v.z * q.t.z) >= 0 ? 1 : -1), v: clamp(sp0, 7, 16) }; this.atk = null; this.slam = 0; g.sound.sfx('plug'); break; } }
  }
  /** Horizontal speed: running builds up, turning carves, rolling follows the hill. */
  ground1(dt, ix, iz, mag, sp0) {
    const g = this.g, v = this.vel, n = this.n, I = g.input;
    if (this.dash > 0 && !this.rolling) { this.dash -= dt; v.x = this.dashX * 17.5; v.z = this.dashZ * 17.5; if (this.dash <= 0) { v.x *= 0.62; v.z *= 0.62; } return; }
    if (this.rolling) {
      this.rollT += dt; this.dash -= dt; let sp = sp0, a = Math.atan2(v.x, v.z); if (this.grounded) { v.x += n.x * GRAV * 0.92 * dt; v.z += n.z * GRAV * 0.92 * dt; sp = Math.hypot(v.x, v.z); a = Math.atan2(v.x, v.z); }
      if (mag > 0.1) { const d = angDiff(a, Math.atan2(ix, iz)); a += clamp(d, -2.9 * dt, 2.9 * dt); if (Math.abs(d) > 2.4) sp -= 26 * dt; }
      const hold = I.down.dash || I.bot?.roll; if (this.grounded) { if (sp > 13) sp -= (sp - 13) * 0.55 * dt; if (this.rollT > 0.34) sp -= (hold ? 3.2 : 14) * dt; } sp = clamp(sp, 0, 25); v.x = Math.sin(a) * sp; v.z = Math.cos(a) * sp; if (sp > 1) this.yaw = a;
      if (this.grounded && Math.random() < sp * 0.04) g.fx.dust(this.pos.x, this.pos.y, this.pos.z, 1, this.dustC || '#fff', 0.8); if (sp > 15.5 && Math.random() < 0.5) g.fx.spawn(this.pos.x + rand(-0.5, 0.5), this.pos.y + rand(0.2, 1), this.pos.z + rand(-0.5, 0.5), 0, 0, 0, 0.35, 0.22, '#ffe08a');
      if (sp < 4.5 || (!hold && this.rollT > 0.36 && this.grounded) || (this.rollT > 0.5 && !this.grounded && !hold)) this.rolling = false; this.g.world.ramAt(this, 1.15); return;
    }
    if (this.lock > 0) return;
    if (this.scoot > 0) { // feet first along the ground, under and through everybody
      this.scoot -= dt; const a = Math.atan2(v.x, v.z) + clamp(mag > 0.1 ? angDiff(Math.atan2(v.x, v.z), Math.atan2(ix, iz)) : 0, -1.6 * dt, 1.6 * dt); let sp = Math.max(7, sp0 - 11 * dt); if (this.grounded) sp += (n.x * Math.sin(a) + n.z * Math.cos(a)) * 22 * dt; v.x = Math.sin(a) * sp; v.z = Math.cos(a) * sp; this.yaw = a; if (this.grounded) g.fx.dust(this.pos.x, this.pos.y, this.pos.z, 1, this.dustC || '#fff', 1); if (Math.random() < 0.6) g.fx.spawn(this.pos.x + rand(-0.3, 0.3), this.pos.y + 0.1, this.pos.z + rand(-0.3, 0.3), 0, rand(1, 3), 0, 0.3, 0.16, '#ffd257'); g.world.ramAt(this, 1.35, 2); return;
    }
    if (this.sliding && this.grounded) { v.x += n.x * 24 * dt + ix * 5 * dt; v.z += n.z * 24 * dt + iz * 5 * dt; const s = Math.hypot(v.x, v.z); if (s > 15) { v.x *= 15 / s; v.z *= 15 / s; } if (s > 1) this.yaw = dampAng(this.yaw, Math.atan2(v.x, v.z), 9, dt); if (Math.random() < 0.6) g.fx.dust(this.pos.x, this.pos.y, this.pos.z, 1, this.dustC || '#fff', 0.8); return; }
    const turbo = this.form === 'turbo'; let top = this.charge > 0 ? 1.4 : this.held ? 7.2 : this.whirl > 0 ? 7.6 : turbo ? (this.sprint ? 21.5 : 18.5) : TOP * (this.gift(7) ? 1.12 : 1) * (this.sprint ? 1.58 : this.puff > 0 && this.grounded ? 0.62 : 1);
    if (this.atk) { const a = this.atk; if (a.n === 11) { const k = a.t < 0.32 ? 18 : 6; v.x = Math.sin(this.yaw) * k; v.z = Math.cos(this.yaw) * k; return; } if (a.n === 12) top = 9; else if (![4, 9, 10].includes(a.n)) { const k = a.t < 0.16 ? a.lunge : 0; if (this.grounded) { v.x = damp(v.x, Math.sin(this.yaw) * k, 26, dt); v.z = damp(v.z, Math.cos(this.yaw) * k, 26, dt); } return; } else top = 7.5; }
    if (this.grounded) {
      const slope = ix * n.x + iz * n.z; top *= clamp(1 + slope * 0.6, 0.72, 1.4); let sp = sp0; const old = sp0;
      if (mag > 0.05) {
        const want = Math.atan2(ix, iz), cur = sp > 0.6 ? Math.atan2(v.x, v.z) : want, d = angDiff(cur, want);
        if (Math.abs(d) > 2.1 && sp > 6 && this.skid <= 0) { this.skid = 0.26; g.sound.sfx('skid'); }
        if (this.skid > 0) { sp = Math.max(0, sp - 44 * dt); v.x = Math.sin(cur) * sp; v.z = Math.cos(cur) * sp; this.yaw = dampAng(this.yaw, want, 7, dt); if (Math.random() < 0.7) g.fx.dust(this.pos.x + Math.sin(cur) * 0.3, this.pos.y, this.pos.z + Math.cos(cur) * 0.3, 1, this.dustC || '#fff', 0.9); if (sp < 0.8) this.skid = 0; }
        else { const rate = sp < 3 ? 30 : lerp(17, 8.5, clamp((sp - 3) / 6, 0, 1)), a = cur + clamp(d, -rate * dt, rate * dt), goal = top * mag * (1 - clamp(Math.abs(d) - 0.7, 0, 1) * 0.45); sp = toward(sp, goal, (sp < goal ? (sp < 5.6 ? 44 : turbo ? 30 : this.sprint ? 19 : 13) : sp > TOP * 1.45 ? 9 : 26) * dt); v.x = Math.sin(a) * sp; v.z = Math.cos(a) * sp; this.yaw = dampAng(this.yaw, want, sp < 3 ? 20 : 15, dt); if (old < 1 && sp > 1) g.fx.dust(this.pos.x, this.pos.y, this.pos.z, 3, this.dustC || '#fff', 0.7); }
      } else { sp = toward(sp, 0, (sp > 5 ? 32 : 40) * dt); const k = sp0 > 0.01 ? sp / sp0 : 0; v.x *= k; v.z *= k; }
      this.accel = damp(this.accel, (sp - old) / Math.max(dt, 1e-3), 10, dt);
    } else {
      const tx = ix * top, tz = iz * top, dx = tx - v.x, dz = tz - v.z, d = Math.hypot(dx, dz), acc = sp0 > top + 0.5 && mag > 0.3 ? (ix * v.x + iz * v.z > 0 ? 7 : 26) : mag > 0.05 ? 32 : this.long ? 3 : 10, s = Math.min(d, acc * dt); if (d > 1e-4) { v.x += dx / d * s; v.z += dz / d * s; } if (mag > 0.1 && !this.long) this.yaw = dampAng(this.yaw, Math.atan2(ix, iz), 9, dt);
    }
  }
  /** Moves in small steps, pushing out of walls and landing on whatever is below. */
  sweep(dt, ix, iz, ph, L) {
    const g = this.g, w = g.world, p = this.pos, v = this.vel, n = Math.ceil(Math.max(Math.hypot(v.x, v.z), Math.abs(v.y)) * dt / 0.28) || 1, h = dt / n; let touch = null, hitG = null; const was = this.grounded;
    for (let i = 0; i < n; i++) {
      p.x += v.x * h; p.z += v.z * h; const t = ph.walls(p, R, p.y + (this.grounded ? 0.58 : 0.45), p.y + H, this.held?.col); if (t) touch = t;
      const y0 = p.y; p.y += v.y * h;
      if (v.y > 0 && !this.grounded) { const c = ph.ceiling(p.x, p.z, y0 + H * 0.6, p.y + H); if (c !== null) { p.y = Math.min(p.y, c - H); v.y = Math.min(v.y, 0); } if (L && v.y < 3) { const y = L.h(p.x, p.z); if (y > p.y) p.y = y; } }
      else if (!this.swim) { hitG = this.probe(ph, y0 + 0.58, p.y - (was ? 0.5 : 0)); if (hitG) { p.y = hitG.y; if (!was || i === n - 1) break; } }
      if (L) { const y = L.h(p.x, p.z); if (p.y < y - 0.5) { p.y = y; v.y = Math.max(0, v.y); } }
    }
    if (touch) { const d = v.x * touch.x + v.z * touch.z; if (d < 0) { if (this.rolling && d < -9 && !touch.c?.land) { this.rolling = false; v.x = touch.x * 5; v.z = touch.z * 5; v.y = 6; this.grounded = false; hitG = null; this.squash = 0.7; this.lock = 0.25; g.sound.sfx('clank'); g.shake(0.25); g.fx.burst(this.mid(t1), 8, ['#fff', '#ffe08a'], 5); } else { v.x -= touch.x * d; v.z -= touch.z * d; } } }
    this.wall = null; const run0 = this.wallRun; this.wallRun = null; if (hitG) this.wallT = 0;
    if (touch && !hitG && !this.swim && this.slam === 0 && !this.atk && !this.zip && (this.sprint || run0) && this.stam > 0 && this.wallT < 1.15 && mag0(ix, iz) > 0.4 && Math.abs(touch.y || 0) < 0.4) { // run along the wall
      let tx = -touch.z, tz = touch.x; const l = Math.hypot(tx, tz) || 1, along = (v.x * tx + v.z * tz) / l; if (Math.abs(along) > 5.5) { const s = Math.sign(along) / l; tx *= s; tz *= s; this.wallT += dt; this.wallRun = { x: touch.x, z: touch.z, tx, tz, sp: Math.max(run0?.sp || 0, clamp(Math.abs(along), 11, 15)) }; this.flip = 0; this.gliding = false; if (!run0) { g.sound.sfx('dash', 1.4); g.met('wallrun'); } if (Math.random() < 0.5) g.fx.dust(p.x - touch.x * 0.35, p.y + 0.1, p.z - touch.z * 0.35, 1, '#ffffff', 0.6); return this.afterAir(was); }
    }
    if (touch && !hitG && v.y < 5 && !this.swim && this.slam === 0) {
      if (touch.grip) { this.wall = { x: touch.x, z: touch.z, grip: true }; this.yaw = dampAng(this.yaw, Math.atan2(-touch.x, -touch.z), 20, dt); if (v.y < -2.4) { v.y = -2.4; if (Math.random() < 0.3) g.fx.dust(p.x - touch.x * 0.4, p.y + 0.8, p.z - touch.z * 0.4, 1, '#ffb070', 0.5); } }
    }
    if (touch && !this.grounded && this.hangCd <= 0 && this.slam === 0 && v.y < 6 && !this.rolling && !(touch.grip) && ix * -touch.x + iz * -touch.z > 0.4) { // grab a ledge and pull up
      for (const far of [0.62, 0.95]) { const qx = p.x - touch.x * far, qz = p.z - touch.z * far, q = ph.ground(qx, qz, p.y + 1.75, p.y + 0.4); if (q && q.n.y > 0.75 && !q.c.noMantle && ph.ceiling(qx, qz, q.y + 0.1, q.y + H) === null) { this.hang = { t: 0, x: p.x, z: p.z, y0: p.y, y: q.y, nx: touch.x, nz: touch.z, tx: qx - touch.x * 0.25, tz: qz - touch.z * 0.25, c: q.c }; v.set(0, 0, 0); this.gliding = false; this.atk = null; this.flip = 0; this.yaw = Math.atan2(-touch.x, -touch.z); g.sound.sfx('grab'); return; } }
    }
    if (hitG) this.landOn(hitG, was, dt); else { if (was && v.y <= 0) this.coyote = 0.12; this.grounded = false; this.ground = null; this.sliding = false; this.n.set(0, 1, 0); }
    void w;
  }
  afterAir(was) { void was; this.grounded = false; this.ground = null; this.sliding = false; this.n.set(0, 1, 0); }
  /** What Zeebaq is standing on, for the sound of its steps. */
  surface() { const L = this.g.world.land, c = this.ground, p = this.pos; if (this.g.world.T.snow && c?.land) return this.g.world.ice?.on(this) ? 'ice' : 'snow'; if (L && p.y < L.sea + 0.12) return 'water'; if (!c?.land) return 'metal'; return L.onRoad(p.x, p.z) > 0.35 || (this.g.world.T.ground.thick ?? 1) < 0.7 ? 'dirt' : 'grass'; }
  landOn(q, was, dt) {
    const g = this.g, p = this.pos, v = this.vel, c = q.c; if (q.n.y > 0.2) { if (was) this.n.lerp(q.n, 1 - Math.exp(-18 * dt)).normalize(); else this.n.copy(q.n); }
    if (!was) { const f = -v.y, k = clamp(f / 16, 0.2, 1); this.squash = lerp(0.84, 0.5, k); this.landT = 0.2; this.landK = k; this.chainT = 0.2; if (f > 5) { g.sound.sfx('land'); g.fx.dust(p.x, p.y, p.z, Math.min(10, f * 0.6 | 0), this.dustC || '#fff'); g.cam.dip = Math.max(g.cam.dip || 0, k * 0.35); } if (this.slam > 0.16) this.slamLand(c); this.flip = 0; this.long = false; if ([4, 9, 10].includes(this.atk?.n)) this.atk = null; const into = v.y * q.n.y; if (q.n.y < 0.93 && f > 4) { v.x += -into * q.n.x * 0.55; v.z += -into * q.n.z * 0.55; } }
    this.grounded = true; this.ground = c; this.coyote = 0.12; this.refresh(); this.gliding = false; this.slam = 0; v.y = 0; c.onStand?.(this, dt);
    this.sliding = q.n.y < STEEP && !!c.land && !this.rolling && this.form !== 'turbo'; const L = this.land; if (!c.dynamic && !c.unsafe && q.n.y > 0.9 && q.all && (!L || p.y > L.sea - 0.5)) { this.safeT += dt; if (this.safeT > 0.12) this.safe.copy(p); } else this.safeT = 0;
  }
  probe(ph, y0, y1) {
    const p = this.pos, sk = this.held?.col; let b = null, n = 0; const c = ph.ground(p.x, p.z, y0, y1, sk); if (c && c.n.y > 0.4) { b = c; n++; }
    for (const [x, z] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) { const q = ph.ground(p.x + x, p.z + z, y0, y1, sk); if (q && q.n.y > 0.45) { n++; if (q.c.land) continue; if (!b || q.y > b.y + 0.02) b = q; } } if (b) b.all = n === 5; return b;
  }
  slamLand(c) { const g = this.g, p = this.pos; this.slamT = 0; g.sound.sfx('slam'); g.shake(0.5); g.fx.ring(p.x, p.y, p.z, 3.8, '#ffd257'); g.fx.burst(p, 18, ['#ffd257', '#fff'], 8, { g: 12 }); g.fx.dust(p.x, p.y, p.z, 12, this.dustC || '#fff', 1.6); this.squash = 0.45; const big = this.form === 'iron'; g.world.slamAt(p, big ? 6.5 : 3.4, c); if (big) { g.fx.ring(p.x, p.y, p.z, 8, '#ff7a3c', 0.6); g.sound.sfx('boom'); g.shake(0.8); } if (c?.land && !g.fighting) g.world.dig?.scoop(p.x, p.z, big ? 4.2 : 2.4, big ? 2.3 : 1.4); }
  climb(dt) { const h = this.hang, p = this.pos; h.t += dt; this.vel.set(0, 0, 0); const u = clamp((h.t - 0.12) / 0.3, 0, 1), y = clamp(u / 0.62, 0, 1), f = clamp((u - 0.45) / 0.55, 0, 1); p.y = lerp(damp(p.y, h.y - 1.42, 24, dt), h.y + 0.05, y * y * (3 - 2 * y)); if (u <= 0) return; p.x = lerp(h.x, h.tx, f); p.z = lerp(h.z, h.tz, f); if (u >= 1) { p.y = h.y; this.hang = null; this.hangCd = 0.15; this.grounded = true; this.ground = h.c; this.refresh(); this.squash = 0.86; } }

  // ------------------------------------------------- swings, rails, cannons
  doSwing(dt, ix, iz) {
    const g = this.g, s = this.swing, p = this.pos, v = this.vel, a = s.s.pos; s.t += dt; s.L = damp(s.L, s.goal, 3, dt);
    v.y -= 26 * dt; const sp = Math.hypot(v.x, v.z); const k = 11; v.x += ix * k * dt; v.z += iz * k * dt; if (!this.moving && sp < 1) { v.x *= 0.98; v.z *= 0.98; } v.multiplyScalar(1 - 0.12 * dt);
    p.addScaledVector(v, dt); const c = t1.set(p.x - a.x, p.y + 1.2 - a.y, p.z - a.z), d = c.length() || 1; c.divideScalar(d); if (d > s.L) { p.x = a.x + c.x * s.L; p.y = a.y + c.y * s.L - 1.2; p.z = a.z + c.z * s.L; const r = v.dot(c); if (r > 0) v.addScaledVector(c, -r); }
    const t = g.world.phys.walls(p, R, p.y + 0.4, p.y + H); if (t) { const q = v.x * t.x + v.z * t.z; if (q < 0) { v.x -= t.x * q * 1.4; v.z -= t.z * q * 1.4; } } const gr = this.probe(g.world.phys, p.y + 0.9, p.y); if (gr && gr.y > p.y) { p.y = gr.y; v.y = Math.max(0, v.y); if (s.t > 0.6) this.endSwing(false); }
    const m = Math.hypot(v.x, v.z); if (m > 1) this.yaw = dampAng(this.yaw, Math.atan2(v.x, v.z), 6, dt); if (this.buffer > 0) { this.buffer = 0; this.endSwing(true); }
  }
  endSwing(jump) { if (!this.swing) return; this.swing = null; this.refresh(); this.grounded = false; if (jump) { const v = this.vel, m = Math.hypot(v.x, v.z), k = m > 0.5 ? Math.min(14, m * 1.12 + 1.5) / m : 1; v.x *= k; v.z *= k; v.y = Math.max(v.y, 0) * 0.6 + 9.4; this.somersault(0, 0.5); this.squash = 1.25; this.g.sound.sfx('jump2'); } }
  doRail(dt) {
    const r = this.rail, v = this.vel, g = this.g, q = r.r.at(r.s), dy = q.t.y * r.dir; r.v = clamp(damp(r.v, 13, 0.9, dt) - dy * 16 * dt, 7, 22); r.s += r.dir * r.v * dt; this.pos.set(q.p.x, q.p.y - 1.95, q.p.z); v.set(q.t.x * r.dir * r.v, q.t.y * r.dir * r.v, q.t.z * r.dir * r.v); this.yaw = dampAng(this.yaw, Math.atan2(v.x, v.z), 12, dt); this.refresh(); if (Math.random() < 0.7) g.fx.spawn(q.p.x, q.p.y, q.p.z, rand(-1.5, 1.5), rand(0, 2.5), rand(-1.5, 1.5), 0.45, 0.18, '#ffe08a', { g: 9 });
    const end = r.s <= 0 || r.s >= r.r.len; if (this.buffer > 0 || end) { this.rail = null; this.railCd = 0.5; this.buffer = 0; v.x *= 0.9; v.z *= 0.9; v.y = end ? 7.5 : 10.5; this.somersault(0, 0.5); g.sound.sfx('jump2'); }
  }
  board(e) { if (this.cannon || this.shotT || this.napping) return; if (this.held) { this.held.drop(this); this.held = null; } this.cannon = { e, t: 0 }; this.vel.set(0, 0, 0); Object.assign(this, { slam: 0, atk: null, rolling: false, dash: 0, gliding: false, swing: null, rail: null, zip: null, whirl: 0, charge: 0, hang: null, grounded: false, long: false, whole: 0 }); this.g.sound.sfx('plug'); }
  inCannon(dt) { const c = this.cannon, e = c.e; c.t += dt; this.pos.set(e.pos.x, e.pos.y + 0.1, e.pos.z); this.vel.set(0, 0, 0); const d = e.aim(); if (d) this.yaw = Math.atan2(d.x - e.pos.x, d.z - e.pos.z); if ((this.buffer > 0 && c.t > 0.12) || (e.auto && c.t > e.auto)) { this.buffer = 0; this.cannon = null; e.fire(this); } }
  /** Thrown along a real ballistic arc: gravity bends the path, nothing else. */
  shoot(from, to, T, k = 24) { this.shotT = { t: 0, T, p: from.clone(), v: V((to.x - from.x) / T, (to.y - from.y) / T + k * T / 2, (to.z - from.z) / T), k, pitch: 0 }; this.pos.copy(from); this.yaw = Math.atan2(to.x - from.x, to.z - from.z); this.refresh(); this.squash = 1.5; }
  flight(dt) { const s = this.shotT, p = this.pos, v = this.vel, g = this.g; s.t += dt; const t = s.t; p.set(s.p.x + s.v.x * t, s.p.y + s.v.y * t - s.k * t * t / 2, s.p.z + s.v.z * t); v.set(s.v.x, s.v.y - s.k * t, s.v.z); s.pitch = Math.atan2(Math.hypot(v.x, v.z), v.y) * 0.95; if (Math.random() < 0.8) g.fx.spawn(p.x, p.y + 0.6, p.z, rand(-0.4, 0.4), rand(-0.4, 0.4), rand(-0.4, 0.4), 0.5, 0.3, Math.random() < 0.5 ? '#ffe08a' : '#ffffff', { end: 0.7, a: 0.6 }); const gr = v.y < 0 && g.world.phys.ground(p.x, p.z, p.y + 0.9, p.y - 0.1); if (gr || t >= s.T || (this.buffer > 0 && t > s.T * 0.5)) { this.shotT = null; if (gr) p.y = gr.y + 0.02; v.x *= 0.45; v.z *= 0.45; v.y = gr ? v.y : Math.min(v.y, 0) * 0.3; this.short = false; if (this.buffer > 0) this.buffer = 0; this.somersault(0, 0.4); this.lock = 0.1; } }

  // ------------------------------------------------------------ fighting
  /** Dash at a machine in the air, plug first. */
  zipTo(e) { this.zip = { e, t: 0 }; this.atk = null; this.gliding = false; this.flip = 0; this.g.sound.sfx('dash'); this.trail.clear(); }
  zipping(dt) { const z = this.zip, e = z.e, p = this.pos, v = this.vel, g = this.g; z.t += dt; t1.set(e.pos.x - p.x, e.pos.y + (e.kind === 'buzzer' ? -0.5 : e.h * 0.4) - p.y, e.pos.z - p.z); const d = t1.length(); if (e.state === 'friend' || z.t > 0.5) { this.zip = null; v.multiplyScalar(0.3); v.y = 5; return; } v.copy(t1).multiplyScalar(27 / (d || 1)); const k = Math.min(1, 27 * dt / (d || 1)); p.addScaledVector(t1, k); this.yaw = Math.atan2(v.x, v.z); if (d < e.r + 0.75) { this.zip = null; e.hit(1, p, 'zip'); v.x *= 0.12; v.z *= 0.12; v.y = 11.2; this.short = false; this.grounded = false; this.refresh(); this.somersault(2, 0.42); g.sound.sfx('jump2'); g.met('zip'); } }
  /** Picks the next hit. `end` finishes the string with a special move instead. */
  strike(end = 0) {
    const g = this.g, w = g.world, air = !this.grounded && this.coyote <= 0, drill = !end && !air && (this.dash > 0 || this.rolling || this.sprint); let n = end || (drill ? 11 : air ? AIR[this.airN % 3] : STRING[this.comboT > 0 ? this.comboN % STRING.length : 0]); if (air && !end) this.airN++; this.comboN = air || end || drill ? 0 : STRING.indexOf(n) + 1; this.rolling = false; const e = w.findFoe(this, n === 8 ? 9 : 5.4, this.yaw, 2.2); let lunge = n === 3 ? 7 : n === 7 || n === 8 || n >= 14 ? 1 : 6;
    if (e && !air) { this.yaw = Math.atan2(e.pos.x - this.pos.x, e.pos.z - this.pos.z); if (n !== 7 && n !== 8 && n !== 15) lunge = clamp((dist2(e.pos, this.pos) - e.r - 0.9) / 0.14, 0, 19); } if (n === 11) this.dash = 0; this.atk = { n, t: 0, seen: new Set(), lunge, done: false }; this.whole = 0; this.varQ = 0; g.sound.sfx(isEnd(n) ? 'spin3' : 'spin', 1 + Math.min(n, 5) * 0.08); if (air && (this.airK++ < 3 || this.airOk)) { this.vel.y = Math.max(this.vel.y, n === 10 ? 5 : 3.6); this.airOk = false; } if (MOVE_NAME[n]) { g.met('m' + n); }
  }
  /** How strong a hit is, with form and level counted in. */
  might(n) { const s = this.g.save; return (this.form === 'iron' ? 2 : 0) + (isEnd(n) ? 2 : 1) + (isEnd(n) && s.lv >= 6 ? 1 : 0) + (s.lv >= 10 ? 1 : 0); }
  fight(dt) {
    const g = this.g, w = g.world, I = g.input, a = this.atk;
    if (a) { const T = ATK[a.n], iron = this.form === 'iron'; a.t += dt; if (a.n >= 14) grand(this, a, dt); else if (a.t >= T[1] && a.t <= T[2]) { if (a.n === 3) { if (!a.done) { a.done = true; const x = this.pos.x + Math.sin(this.yaw) * 1.5, z = this.pos.z + Math.cos(this.yaw) * 1.5, y = this.pos.y; g.sound.sfx('slam'); g.shake(0.3); g.fx.ring(x, y, z, 3, '#ffd257', 0.35); g.fx.burst(t1.set(x, y + 0.2, z), 14, ['#ffd257', '#fff'], 7); g.fx.dust(x, y, z, 7, this.dustC || '#fff', 1.2); if (w.dig && !w.dig.punch(this, iron ? 3 : 2) && this.ground?.land && !g.fighting) w.dig.scoop(x, z, 1.7, 0.5); w.strikeAt(t1.set(x, y, z), this.spinR + 0.7, this.might(3), 'smash', a.seen, this.pos); g.fx.curls(x, y + 0.2, z, 5, 4, 1, this.dustC || '#fff'); } }
      else if (a.n === 8) { if (!a.done) { a.done = true; thunder(this, a.seen, this.might(8)); w.strikeAt(this.pos, this.spinR, 1, 'zap', a.seen, this.pos, this.yaw); } } else { if (!a.dug && a.t > 0.08) { a.dug = true; w.dig?.punch(this, iron ? 3 : 1); if (this.form === 'steam' && a.n === 4) { g.sound.sfx('fizz'); for (let i = 0; i < 26; i++) { const q = i / 26 * TAU; g.fx.spawn(this.pos.x, this.pos.y + 0.8, this.pos.z, Math.sin(q) * 11, rand(-1, 2), Math.cos(q) * 11, 0.6, 0.35, '#ffffff', { end: 1.2, a: 0.6, drag: 3 }); } } } const had = a.seen.size, all = a.n === 12 || a.n === 4 || a.n === 7 || a.n === 9 || a.n === 10; if ((a.n === 11 || a.n === 12) && a.t - (a.lt || 0) > (a.n === 11 ? 0.12 : 0.15)) { a.lt = a.t; a.seen.clear(); } w.strikeAt(this.pos, this.spinR + (a.n === 4 ? (this.form === 'steam' ? 2.6 : 0) : a.n === 7 ? 1.3 : a.n === 12 ? 0.8 : a.n === 13 ? 0.9 : 0.35), a.n === 11 || a.n === 12 ? 1 : this.might(a.n), iron && a.n < 4 ? 'smash' : HOW[a.n], a.seen, this.pos, all ? null : this.yaw); if (a.seen.size > had) { a.hit = true; this.airOk = true; if (a.n === 6 && !a.up) { a.up = true; this.vel.y = 13; this.vel.x *= 0.2; this.vel.z *= 0.2; this.grounded = false; this.coyote = 0; this.short = false; this.squash = 1.35; } } if (a.n === 7 && !a.done) { a.done = true; g.fx.ring(this.pos.x, this.pos.y, this.pos.z, this.spinR + 2, '#ffd257', 0.4); g.fx.curls(this.pos.x, this.pos.y + 0.2, this.pos.z, 7, 6, 0.9, this.dustC || '#fff'); } } }
      if (this.varQ && a.t >= (a.n === 3 ? 0.32 : Math.min(T[3], 0.17))) { this.strike(this.varQ); return; } if (this.atkQ > 0 && a.t >= T[3] && a.n !== 10) { this.atkQ = 0; this.comboT = 1; this.strike(); return; } if (a.t >= T[0]) { this.atk = null; this.comboT = goesOn(a.n) ? 0.46 : 0; } }
    // Hold the button to wind up, let go to whirl
    if (I.down.act && !a && !(this.whirl > 0) && this.whirlCd <= 0 && this.whole >= 0 && !this.swing && !this.held && this.slam === 0) { const o = this.whole; this.whole += dt; if (this.whole > 0.24 && (o * 6 | 0) !== (this.whole * 6 | 0)) g.sound.sfx('charge', Math.min(1, this.whole)); if (this.whole > 0.24) { const q = Math.min(1, this.whole / 0.5); if (Math.random() < 0.6) { const an = rand(TAU); g.fx.spawn(this.pos.x + Math.sin(an) * 1.6, this.pos.y + rand(0.2, 1.4), this.pos.z + Math.cos(an) * 1.6, -Math.sin(an) * 4, 0, -Math.cos(an) * 4, 0.3, 0.2 + q * 0.12, q >= 1 ? '#7ff5ff' : '#ffe08a'); } if (o < 0.5 && this.whole >= 0.5) { g.fx.ring(this.pos.x, this.pos.y + 0.7, this.pos.z, 2.2, '#7ff5ff'); g.sound.sfx('go'); } } }
    else if (!I.down.act) { if (this.whole >= 0.5) { this.whirl = 1; this.whirlCd = 1.3; this.seen = new Map(); g.sound.sfx('whirl'); g.met('whirl'); } this.whole = 0; } if (a) this.whole = 0;
    if (this.whirl > 0) { this.whirl -= dt / 1.1; if ((this.whirl * 5 | 0) !== ((this.whirl + dt / 1.1) * 5 | 0)) g.sound.sfx('spin', 0.8); for (const [e, t] of this.seen) if (g.time - t > 0.26) this.seen.delete(e); const s = { has: (e) => this.seen.has(e), add: (e) => this.seen.set(e, g.time) }; w.strikeAt(this.pos, this.spinR + 0.7, 1, 'whirl', s, this.pos); if (g.save.lv >= 7) for (const e of w.foes()) { const q = dist2(e.pos, this.pos); if (q < 8 && q > 1.8 && e.kind !== 'brute') { e.pos.x += (this.pos.x - e.pos.x) / q * dt * 6; e.pos.z += (this.pos.z - e.pos.z) / q * dt * 6; } } if (this.whirl < 0) this.whirl = 0; }
  }
  actions(dt, ix, iz) {
    const g = this.g, I = g.input, w = g.world, free = !this.rail && !this.zip; const use = this.swing ? null : g.nearUse();
    // In the middle of a fight the Hit button only hits: it never opens a mirror, a picture or a bench.
    this.calmT = Math.max(0, (this.calmT || 0) - dt); const chat = use?.label === 'Talk' && !this.calmT && (!this.foe || dist2(this.foe.pos, this.pos) > 1.8); if (!chat && this.foe && dist2(this.foe.pos, this.pos) < 5 && (I.hit.act || this.swing)) this.calmT = 1.3;
    const near = use && (this.calmT > 0 || (this.foe && dist2(this.foe.pos, this.pos) < (use.label === 'Talk' ? 1.8 : Math.min(5, dist2(use.pos, this.pos) + 1.2)))) ? null : use; g.ui.prompt(near); this.target = w.findSocket(this, this.cord); this.fight(dt);
    let toss = false;
    if (this.ripT > 0) { const o = this.ripT; this.ripT -= dt; this.vel.x *= 0.8; this.vel.z *= 0.8; if (o > 0.24 && this.ripT <= 0.24) { const r = w.dig?.rip(this); if (r) { this.held = r; this.squash = 1.2; g.met('rip'); } } }
    if (I.take('act') && free && this.ripT <= 0) {
      if (this.held && !(near && this.grounded)) toss = true; else if (this.charge > 0 && this.grounded && !this.form && w.dig && this.ground?.land && !this.held) { this.ripT = 0.4; this.charge = 0; this.whole = -9; }
      else if (this.swing) this.endSwing(true); else if (near && this.grounded) { this.whole = -9; near.use(this); return; } else if (this.target && !this.grounded) this.plugIn(this.target); else if (this.target && this.target.pos.y - this.pos.y > 2.5 && !w.enemyNear(this.pos, 4)) { this.vel.y = 8; this.grounded = false; this.plugIn(this.target); }
      else if (this.slam === 0 && !this.swim && !this.held) { const f = !this.grounded && this.foe && dist2(this.foe.pos, this.pos) < 8.5 && this.foe.pos.y < this.pos.y + 2.4 && this.foe.pos.y > this.pos.y - 6 ? this.foe : null; if (this.atk) this.atkQ = 0.46; else if (f && (dist2(f.pos, this.pos) > 1.8 + f.r || this.pos.y - f.pos.y > 2.6)) this.zipTo(f); else if (!this.atk && !(this.whirl > 0)) this.strike(); }
    }
    if (I.take('dash') && free && !this.swing && this.dashCd <= 0 && (this.grounded || this.airDash || this.airD2 || this.swim) && this.slam === 0) {
      const l = Math.hypot(ix, iz); if (l > 0.2) { this.dashX = ix / l; this.dashZ = iz / l; } else { this.dashX = Math.sin(this.yaw); this.dashZ = Math.cos(this.yaw); } this.yaw = Math.atan2(this.dashX, this.dashZ); this.atk = null; this.whirl = 0; this.charge = 0; this.dodged = false; this.gliding = false; this.flip = 0; this.sliding = false; this.skid = 0; this.long = false; g.sound.sfx('dash'); g.fx.dust(this.pos.x, this.pos.y, this.pos.z, 7, this.dustC || '#fff');
      if (this.grounded && !this.held) { const k = Math.max(15.2, Math.hypot(this.vel.x, this.vel.z)); this.rolling = true; this.rollT = 0; this.dash = 0.28; this.dashCd = 0.42; this.vel.x = this.dashX * k; this.vel.z = this.dashZ * k; this.rammed = new Set(); } else { if (!this.grounded && !this.swim) { if (this.airDash) this.airDash = false; else this.airD2 = false; } this.dash = 0.22; this.dashCd = 0.5; }
    }
    // In the air: slam down. On the ground: crouch, then jump or let go
    if (I.take('slam') && free && !this.swing && !this.swim) { if (this.held) { this.held.drop(this); this.held = null; } else if (!this.grounded && this.slam === 0) { this.slam = 0.001; this.flip = 0; this.gliding = false; this.atk = null; this.rolling = false; this.dash = 0; } else if (this.grounded && this.sprint && !this.atk) { this.scoot = 0.62; this.sprint = false; this.stam = Math.max(0.02, this.stam - 0.12); this.rest = 0.5; this.rammed = new Set(); const k = Math.max(17, Math.hypot(this.vel.x, this.vel.z)) / (Math.hypot(this.vel.x, this.vel.z) || 1); this.vel.x *= k; this.vel.z *= k; g.sound.sfx('skid'); g.met('scoot'); }
      else if (this.grounded) { const o = this.atk ? this.atk.n : this.comboT > 0 ? STRING[this.comboN - 1] : 0; if (ENDER[o]) { if (this.atk) this.varQ = ENDER[o]; else this.strike(ENDER[o]); } else { this.charge = 0.001; this.atk = null; this.rolling = false; } } }
    if (this.charge > 0) { const coil = g.save.tools.coil; if (I.down.slam && this.grounded) { const o = this.charge; this.charge = Math.min(1, this.charge + dt / 0.75); if (coil && (o * 5 | 0) !== (this.charge * 5 | 0)) g.sound.sfx('charge', this.charge); } else { if (this.grounded && coil && this.charge > 0.12) { const k = this.charge; this.launch(lerp(12.5, 19.4, k)); g.fx.ring(this.pos.x, this.pos.y, this.pos.z, 1.5 + k * 2, '#7ff5ff'); } this.charge = 0; } }
    const list = g.tools(); if (I.take('cycle') && list.length > 1) { g.save.tool = list[(list.indexOf(g.save.tool) + 1) % list.length]; if (g.save.tool.startsWith('gun')) g.save.gun = +g.save.tool[3]; g.sound.sfx('click'); g.ui.tool(); }
    const T = g.save.tool, gun = T.startsWith?.('gun') && !this.held; gunHold(this, dt); this.sparkA = gun && !this.swing ? sparkAim(this) : null; this.aimAt = gun ? this.sparkA : this.held?.rock ? w.dig?.aim(this) : list.length && !this.swing ? (T === 'magnet' ? (this.held ? w.findTarget(this, 'ball', 24) : w.findMag(this, 10)) : w.findTarget(this, T, 22)) : null;
    if (this.aimAt) { const q = this.aimAt.at(t1); this.aim.visible = true; this.aim.position.copy(q); this.aim.quaternion.copy(g.camera.quaternion); this.aim.scale.setScalar(1 + Math.sin(g.time * 8) * 0.08); this.aim.material.color.set(gun ? '#7ff5ff' : T === 'magnet' ? '#ffe08a' : T === 'acid' ? '#ff8f7a' : '#a99bff'); } else this.aim.visible = false;
    if (gun && !toss && I.down.tool && free && !this.swing && !this.swim && !this.toy) { const one = I.take('tool'), M = one && !this.sparkA && g.save.tools.magnet && w.findMag(this, 5); if (M) { this.held = M; this.rolling = false; this.atk = null; M.grab(this); g.sound.sfx('magnet'); } else if (one || g.save.gun === 1) spark(this, this.sparkA); }
    else if ((I.take('tool') || toss) && (list.length || this.held) && free && !this.swing) {
      if (T === 'magnet' || this.held) { if (this.held) { this.held.throwAt(this, this.aimAt); this.held = null; this.throwT = 0.38; g.sound.sfx('throw'); } else if (this.aimAt) { this.held = this.aimAt; this.rolling = false; this.atk = null; this.held.grab(this); g.sound.sfx('magnet'); } else { g.sound.sfx('nope'); g.fx.ring(this.pos.x, this.pos.y + 0.8, this.pos.z, 4, '#ffe08a'); } }
      else if (this.throwT <= 0) { this.throwT = 0.38; g.sound.sfx('throw'); w.throwFlask(this, T, this.aimAt); if (this.aimAt) { const q = this.aimAt.at(t1); this.yaw = Math.atan2(q.x - this.pos.x, q.z - this.pos.z); } }
    }
  }
  plugIn(s) { const d = t1.copy(s.pos).sub(this.pos); d.y -= 1.2; this.swing = { s, L: Math.max(3, d.length()), goal: clamp(d.length(), 3.2, s.L || 4.8), t: 0 }; Object.assign(this, { gliding: false, flip: 0, slam: 0, dash: 0, atk: null, rolling: false, whirl: 0, charge: 0, long: false }); this.g.sound.sfx('plug'); this.g.fx.burst(s.pos, 8, ['#7ff5ff', '#fff'], 4); s.onPlug?.(); }
  /** Safety net only: every land has ground or water below, so this is rare and costs nothing. */
  fall() { const g = this.g; if (this.napping) return; if (this.held) { this.held.home(); this.held = null; } g.stats.falls++; const s = this.safe.clone(); this.reset(s, this.yaw); this.pos.y += 0.6; this.inv = 1.2; g.ui.wipe(); g.cam.snap = true; }

  /** Zeebaq cannot walk past something interesting without looking at it. */
  notice(dt) {
    if ((this.nt = (this.nt || 0) - dt) > 0) return; this.nt = 0.3; const w = this.g.world, p = this.pos; let b = null, bs = 11; const see = (q, k) => { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d < 0.3 || d > 10 || Math.abs(q.y - p.y) > 7) return; const a = Math.abs(angDiff(this.yaw, Math.atan2(dx, dz))); if (a > 1.95) return; const s = d * k + a * 1.6; if (s < bs) { bs = s; b = q; } };
    if (!this.g.fighting && !this.toy) { for (const u of w.uses) if (!u.on || u.on()) see(u.pos, u.npc ? 0.9 : 1); for (const q of w.marvels || []) see(q, 0.75); } this.curio = b;
  }

  // -------------------------------------------------------- body and tail
  animate(dt, mag) {
    const { m, pos, g } = this; this.dustC = g.world.dustC; this.notice(dt); this.pushing = Math.max(0, this.pushing - dt); this.anim.update(dt, mag);
    const f = clamp(g.cells / this.maxCells, 0, 1), low = g.cells <= 1 ? 0.5 + 0.5 * Math.sin(g.time * 9) : 1, hot = this.whole > 0.5 || this.whirl > 0 || g.fever > 0 ? 0.7 : 0; m.bulbM.emissiveIntensity = this.napping ? 0.05 : (0.25 + f * 0.75) * (0.55 + 0.45 * low) + hot; m.light.intensity = this.napping ? 0.4 : (4 + f * 9) * low * (g.world.dark ?? 1) + hot * 14; m.root.visible = !this.cannon && !(this.inv > 0 && this.inv < 5 && this.hurtT <= 0 && Math.sin(g.time * 34) > 0.35 && !g.frozen);
    // Plug-tail: a rope of springs, or a whip during attacks
    const T = this.tail, n = T.length - 1, seg = 0.115; m.spine.updateWorldMatrix(true, false); const root = t1.set(0, 0.02, -0.14).applyMatrix4(m.spine.matrixWorld), a = this.atk; let whip = false; const r = this.spinR + 0.25;
    if (this.swing || this.rail) { const e = this.swing ? this.swing.s.pos : t3.set(pos.x, pos.y + 1.95, pos.z), b = t2.set(pos.x, pos.y + 1.72, pos.z); for (let i = 0; i <= n; i++) { T[i].p.lerpVectors(b, e, i / n); T[i].o.copy(T[i].p); } }
    else if (a || this.whirl > 0 || this.zip) {
      whip = true; m.arms[1].hand.updateWorldMatrix(true, false); const hnd = t2.set(0, -0.06, 0).applyMatrix4(m.arms[1].hand.matrixWorld), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      const at = (u, i) => { let an = 0, up = 0, l = (r - 0.4) * u; if (this.zip) { T[i].p.set(hnd.x + sy * l * 0.7, hnd.y, hnd.z + cy * l * 0.7); return; } if (this.whirl > 0) { an = this.yaw + (1 - this.whirl) * TAU * 3.2 - u * 1.0; T[i].p.set(pos.x + Math.sin(an) * (0.35 + u * (r + 0.1)), pos.y + 0.85 + Math.sin(an * 2) * 0.12, pos.z + Math.cos(an) * (0.35 + u * (r + 0.1))); return; } const q = clamp((a.t - 0.03) / 0.19, 0, 1), k = clamp(q * 1.25 - u * 0.28, 0, 1), e = k * k * (3 - 2 * k); if (a.n === 4) { an = this.yaw + a.t / 0.34 * TAU * 1.1 - u * 0.9; T[i].p.set(pos.x + Math.sin(an) * (0.3 + l), pos.y + 0.8 - u * 0.3, pos.z + Math.cos(an) * (0.3 + l)); return; } if (a.n === 3) { const w = clamp((a.t - 0.08) / 0.12 - u * 0.25, 0, 1), e3 = w * w; up = lerp(2.4, -0.42, e3); T[i].p.set(hnd.x + sy * Math.cos(up) * l, Math.max(pos.y + 0.06, hnd.y + Math.sin(up) * l), hnd.z + cy * Math.cos(up) * l); return; } an = this.yaw + (a.n === 1 ? lerp(2.2, -1.9, e) : lerp(-2.2, 1.9, e)) * -1; T[i].p.set(hnd.x + Math.sin(an) * l, hnd.y - u * 0.12, hnd.z + Math.cos(an) * l); };
      for (let i = 0; i <= n; i++) { at(i / n, i); T[i].o.copy(T[i].p); }
    } else {
      T[0].p.copy(root); const L = this.land, floor = this.grounded && !this.ground?.land ? pos.y + 0.06 : -1e9; for (let i = 1; i <= n; i++) { const q = T[i], vx = (q.p.x - q.o.x) * 0.9, vy = (q.p.y - q.o.y) * 0.9, vz = (q.p.z - q.o.z) * 0.9; q.o.copy(q.p); q.p.x += vx; q.p.y += vy - 20 * dt * dt; q.p.z += vz; } const fl = T.map((q) => Math.max(floor, L ? L.h(q.p.x, q.p.z) + 0.05 : -1e9));
      for (let k = 0; k < 5; k++) for (let i = 1; i <= n; i++) { const c = T[i - 1].p, b = T[i].p, dx = b.x - c.x, dy = b.y - c.y, dz = b.z - c.z, d = Math.hypot(dx, dy, dz) || 1e-4, e = (d - seg) / d; if (i === 1) { b.x -= dx * e; b.y -= dy * e; b.z -= dz * e; } else { c.x += dx * e * 0.5; c.y += dy * e * 0.5; c.z += dz * e * 0.5; b.x -= dx * e * 0.5; b.y -= dy * e * 0.5; b.z -= dz * e * 0.5; } if (b.y < fl[i]) b.y = fl[i]; } if (T[n].p.distanceToSquared(root) > 16) T.forEach((q, i) => { q.p.copy(root); q.p.y -= i * 0.05; q.o.copy(q.p); });
    }
    this.merc.update(dt); this.scarf.update(dt, this, m.root.visible && !this.cannon && this.merc.melt < 0.45); this.rope.set(T.map((q) => q.p)); this.plug.position.copy(T[n].p); t2.subVectors(T[n].p, T[n - 1].p); if (t2.lengthSq() > 1e-6) { t2.add(T[n].p); this.plug.lookAt(t2); } this.rope.mesh.visible = this.plug.visible = !this.cannon && !this.cart && (whip || !!this.swing || !!this.rail); this.plug.scale.setScalar(whip ? 1.45 : 1); const fast = this.form === 'turbo' && Math.hypot(this.vel.x, this.vel.z) > 11; if (fast) { t3.set(pos.x, pos.y + 1.05, pos.z); t2.set(pos.x, pos.y + 0.15, pos.z); this.trail.update(dt, t3, t2, true, this.form === 'turbo' ? '#7ff5ff' : '#ffb04a'); } else this.trail.update(dt, T[n].p, T[n * 0.45 | 0].p, whip && !(a && a.t < 0.04), g.fever > 0 || this.whirl > 0 || a?.n === 8 ? '#7ff5ff' : a && isEnd(a.n) ? '#ff9a3c' : '#ffd257');
    const gr = this.cannon ? null : this.grounded ? { y: pos.y, n: this.n } : g.world.phys.ground(pos.x, pos.z, pos.y + 0.3, pos.y - 26); this.blob.visible = !!gr && !this.swim && !this.cart; if (gr) { const d = pos.y - gr.y; this.blob.position.set(pos.x, gr.y, pos.z).addScaledVector(gr.n, 0.05); this.blob.quaternion.setFromUnitVectors(t3.set(0, 0, 1), gr.n); this.blob.scale.setScalar(clamp(1.1 - d * 0.03, 0.5, 1.1)); this.blob.material.opacity = this.grounded ? 0.3 : 0.6; } if (this.held) this.held.carry(this, dt);
  }
}
