// Filo: running, flips, gliding, plug swings, slams and coil jumps.
import { THREE, V, clamp, lerp, damp, dampAng, TAU, dist2, rand, smooth } from './util.js';
import { makeFilo, mat, steel, mk, rb, cy, makeFlask } from './models.js';
import { Rope } from './fx.js';

export const R = 0.42, H = 1.6, GRAV = 26;
const up = V(0, 1, 0), t1 = V(), t2 = V();

export class Player {
  constructor(g) {
    this.g = g; const m = this.m = makeFilo(); g.scene.add(m.root); this.pos = V(); this.vel = V(); this.yaw = 0;
    this.tail = Array.from({ length: 12 }, () => ({ p: V(), o: V() })); this.rope = new Rope(12, 0.045, mat('#2b2f3a', 0.6)); g.scene.add(this.rope.mesh);
    const plug = this.plug = new THREE.Group(); mk(plug, rb(0.2, 0.2, 0.24, 0.05), mat('#ff7a2b', 0.45)); for (const s of [-1, 1]) mk(plug, rb(0.035, 0.09, 0.16, 0.01), steel(), s * 0.05, 0, 0.19); g.scene.add(plug);
    const blob = this.blob = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), new THREE.MeshBasicMaterial({ color: '#0a0f1a', transparent: true, opacity: 0.4, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.renderOrder = 2; g.scene.add(blob);
    const aim = this.aim = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 32), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, toneMapped: false })); aim.visible = false; aim.renderOrder = 9; g.scene.add(aim);
    this.hand = makeFlask('#ff5a4d'); this.hand.visible = false; m.arms[1].add(this.hand); this.hand.position.set(0, -0.55, 0); this.reset(V(), 0);
  }
  get maxCells() { return 5 + (this.g.save.up.cell || 0); }
  get cord() { return 8 + (this.g.save.up.cord ? 3 : 0); }
  get spinR() { return 2.1 + (this.g.save.up.spin ? 0.9 : 0); }
  reset(p, yaw = 0) {
    this.pos.copy(p); this.vel.set(0, 0, 0); this.yaw = yaw; this.grounded = false; this.ground = null; this.coyote = 0; this.buffer = 0; this.airJumps = 1; this.flip = 0; this.spin = 0; this.spinCd = 0; this.dash = 0; this.dashCd = 0; this.airDash = true; this.slam = 0; this.charge = 0; this.inv = 0; this.swing = null; this.rail = null; this.gliding = false; this.wall = null; this.held = null; this.squash = 1; this.phase = 0; this.lock = 0; this.jumpHeld = false; this.safe = p.clone(); this.safeT = 0; this.napping = false; this.landT = 0; this.throwT = 0; this.lift = 0; this.railCd = 0; this.slamT = 9; this.mantle = 0; this.idle = 0;
    this.tail.forEach((n, i) => { n.p.set(p.x, p.y + 0.6 - i * 0.02, p.z - 0.3 - i * 0.1); n.o.copy(n.p); });
  }
  hurt(n = 1, from = null, force = 7) {
    if (this.inv > 0 || this.g.frozen || this.napping) return false;
    if (this.dash > 0) { if (!this.dodged) { this.dodged = true; this.g.perfectDodge(); } return false; }
    if (this.g.save.easy) n = Math.min(n, 1); this.g.cells = Math.max(0, this.g.cells - n); this.inv = this.g.save.easy ? 2.2 : 1.4; this.g.sound.sfx('hurt'); this.g.shake(0.35); this.g.fx.burst(this.mid(t1), 12, ['#ffd257', '#ff7a2b', '#fff'], 6); this.g.stats.hits++;
    if (from) { const dx = this.pos.x - from.x, dz = this.pos.z - from.z, d = Math.hypot(dx, dz) || 1; this.vel.x = dx / d * force; this.vel.z = dz / d * force; this.vel.y = Math.max(this.vel.y, 6); this.grounded = false; this.lock = 0.22; }
    this.swing = this.rail = null; this.charge = 0; this.slam = 0; this.g.ui.cells(); if (this.g.cells <= 0) this.g.nap(); return true;
  }
  mid(o = t2) { return o.set(this.pos.x, this.pos.y + 0.9, this.pos.z); }
  fwd(o = V()) { return o.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  launch(v, sound = 'spring') { this.vel.y = v; this.short = false; this.grounded = false; this.coyote = 0; this.airJumps = 1; this.airDash = true; this.slam = 0; this.gliding = false; this.lift = 0.25; this.flip = 0.001; if (sound) this.g.sound.sfx(sound); this.squash = 1.35; }

  update(dt) {
    const g = this.g, I = g.input, w = g.world, ph = w.phys, p = this.pos, v = this.vel, ctl = !g.frozen && !this.napping;
    this.inv -= dt; this.spinCd -= dt; this.dashCd -= dt; this.lock -= dt; this.landT -= dt; this.throwT -= dt; this.lift -= dt; this.railCd -= dt; this.slamT += dt; this.mantle -= dt; this.buffer -= dt; this.coyote -= dt;
    // Ride moving ground
    if (this.grounded && this.ground?.dynamic) { const c = this.ground, d = c.delta; if (d.yaw) { const s = Math.sin(d.yaw), k = Math.cos(d.yaw), x = p.x - c.c.x + d.x, z = p.z - c.c.z + d.z; p.x = c.c.x + x * k + z * s; p.z = c.c.z - x * s + z * k; this.yaw += d.yaw; } else { p.x += d.x; p.z += d.z; } p.y += d.y; }
    let ix = 0, iz = 0, mag = 0;
    if (ctl) { const cy1 = Math.sin(g.cam.yaw), cz = Math.cos(g.cam.yaw); ix = I.mx * -cz - I.my * cy1; iz = I.mx * cy1 - I.my * cz; ix = -(-ix); mag = Math.min(1, Math.hypot(ix, iz)); }
    // Camera sits at +yaw direction behind Filo, so "forward" is away from it.
    if (ctl) { const s = Math.sin(g.cam.yaw), c = Math.cos(g.cam.yaw); ix = -s * I.my + c * I.mx; iz = -c * I.my - s * I.mx; mag = Math.min(1, Math.hypot(ix, iz)); }
    this.moving = mag > 0.1; this.idle = this.moving ? 0 : this.idle + dt;
    if (ctl && I.take('jump')) this.buffer = 0.15; const held = ctl && (I.down.jump || I.bot?.glide);
    if (this.swing) this.doSwing(dt, ix, iz, held); else if (this.rail) this.doRail(dt); else this.doMove(dt, ix, iz, mag, held, ctl, ph);
    if (ctl) this.actions(dt, ix, iz, mag);
    if (p.y < w.killY) this.fall();
    this.animate(dt, mag);
  }
  jump(v0, flip) { this.vel.y = v0; this.short = true; this.grounded = false; this.coyote = 0; this.buffer = 0; this.slam = 0; this.squash = 1.25; this.liftedBy = null; if (flip) { this.flip = 0.001; this.g.sound.sfx('jump2'); this.g.fx.dust(this.pos.x, this.pos.y, this.pos.z, 6, '#fff1c2'); } else { this.g.sound.sfx('jump'); this.g.fx.dust(this.pos.x, this.pos.y, this.pos.z, 4); } }
  doMove(dt, ix, iz, mag, held, ctl, ph) {
    const g = this.g, w = g.world, p = this.pos, v = this.vel, grav = GRAV * (w.gravity?.(p) ?? 1);
    // --- horizontal
    if (this.dash > 0) { this.dash -= dt; const k = 17; v.x = this.dashX * k; v.z = this.dashZ * k; if (!this.grounded) v.y = Math.max(v.y, -1); if (this.dash <= 0) { v.x *= 0.62; v.z *= 0.62; } }
    else if (this.lock <= 0) {
      const top = this.charge > 0 ? 1.5 : this.held ? 6.6 : 8.3, tx = ix * top, tz = iz * top, sp = Math.hypot(v.x, v.z);
      const acc = this.grounded ? (mag > 0.05 ? 62 : 48) : sp > top + 0.5 && mag > 0.3 ? 9 : mag > 0.05 ? 34 : 10, dx = tx - v.x, dz = tz - v.z, d = Math.hypot(dx, dz), s = Math.min(d, acc * dt); if (d > 1e-4) { v.x += dx / d * s; v.z += dz / d * s; }
      if (mag > 0.1) this.yaw = dampAng(this.yaw, Math.atan2(ix, iz), this.grounded ? 14 : 9, dt);
    }
    // --- jumps
    if (this.buffer > 0) {
      if (this.grounded || this.coyote > 0) { const boost = this.slamT < 0.32; this.jump(boost ? 14 : 11, boost); if (this.dash > 0) { this.dash = 0; v.x = this.dashX * 14; v.z = this.dashZ * 14; } }
      else if (this.wall?.grip) { v.x = this.wall.x * 8.5; v.z = this.wall.z * 8.5; this.yaw = Math.atan2(v.x, v.z); this.jump(11.6, true); this.lock = 0.2; this.airJumps = 1; this.airDash = true; this.wall = null; }
      else if (this.airJumps > 0 && this.slam === 0) { this.airJumps--; this.jump(10, true); }
    }
    // --- vertical
    this.gliding = !this.grounded && held && v.y < 0.5 && this.airJumps === 0 && this.slam === 0 && this.flip === 0 || (!this.grounded && this.gliding && held && this.slam === 0);
    if (this.gliding && !this.wasGl) g.sound.sfx('glide'); this.wasGl = this.gliding;
    const lift0 = w.updraft?.(p);
    if (this.slam > 0) { this.slam += dt; if (this.slam < 0.16) { v.x *= 0.8; v.z *= 0.8; v.y = 1.5; } else v.y = -32; }
    else if (lift0) { v.y = damp(v.y, lift0, 6, dt); this.grounded = false; this.gliding = false; this.airJumps = 1; this.airDash = true; }
    else if (this.grounded) v.y = 0;
    else { let k = grav; if (v.y > 0 && !held && this.short && v.y < 12) k *= 1.7; v.y -= k * dt; if (this.gliding) v.y = damp(v.y, -2.1, 14, dt); v.y = Math.max(v.y, -26); }
    // --- sweep in small steps so thin walls hold
    const n = Math.ceil(Math.max(Math.hypot(v.x, v.z), Math.abs(v.y)) * dt / 0.3) || 1, h = dt / n; let touch = null, was = this.grounded, hitG = null;
    for (let i = 0; i < n; i++) {
      p.x += v.x * h; p.z += v.z * h; const t = ph.walls(p, R, p.y + (this.grounded ? 0.55 : 0.32), p.y + H, this.held?.col); if (t) touch = t;
      const y0 = p.y; p.y += v.y * h;
      if (v.y > 0) { const c = ph.ceiling(p.x, p.z, y0 + H * 0.6, p.y + H); if (c !== null) { p.y = Math.min(p.y, c - H); v.y = Math.min(v.y, 0); } }
      else { hitG = this.probe(ph, y0 + 0.5, p.y - (this.grounded ? 0.45 : 0)); if (hitG) { p.y = hitG.y; break; } }
    }
    if (touch) { const d = v.x * touch.x + v.z * touch.z; if (d < 0) { v.x -= touch.x * d; v.z -= touch.z * d; } }
    this.wall = null;
    if (touch && !hitG && v.y < 4) {
      if (touch.grip) { this.wall = { x: touch.x, z: touch.z, grip: true }; if (v.y < -2.4 && this.slam === 0) { v.y = -2.4; if (Math.random() < 0.3) g.fx.dust(p.x - touch.x * 0.4, p.y + 0.8, p.z - touch.z * 0.4, 1, '#ffb070', 0.5); } }
      else if (ix * -touch.x + iz * -touch.z > 0.45 && this.mantle <= 0 && this.slam === 0) { // gentle help over a ledge
        const q = ph.ground(p.x - touch.x * 0.75, p.z - touch.z * 0.75, p.y + 1.35, p.y + 0.25); if (q && q.n.y > 0.8 && !q.c.noMantle && ph.ceiling(p.x - touch.x * 0.75, p.z - touch.z * 0.75, q.y + 0.1, q.y + H) === null) { v.y = Math.sqrt(2 * GRAV * (q.y - p.y + 0.22)); this.mantle = 0.4; this.squash = 1.2; }
      }
    }
    if (hitG) {
      const c = hitG.c; if (!was) { const f = -v.y; this.squash = f > 14 ? 0.6 : 0.78; this.landT = 0.12; if (f > 5) { g.sound.sfx('land'); g.fx.dust(p.x, p.y, p.z, Math.min(9, f * 0.5 | 0)); } if (this.slam > 0.16) this.slamLand(c); this.flip = 0; }
      this.grounded = true; this.ground = c; this.coyote = 0.12; this.airJumps = 1; this.airDash = true; this.gliding = false; this.slam = 0; v.y = 0; c.onStand?.(this, dt); if (hitG.n.y < 0.6) { v.x += hitG.n.x * 14 * dt; v.z += hitG.n.z * 14 * dt; }
      if (!c.dynamic && !c.unsafe && hitG.n.y > 0.95 && hitG.all) { this.safeT += dt; if (this.safeT > 0.12) this.safe.copy(p); } else this.safeT = 0;
    } else { if (was && v.y <= 0) { this.coyote = 0.12; } this.grounded = false; this.ground = null; }
    if (!this.grounded && this.railCd <= 0 && v.y < 2) for (const r of w.rails) { const q = r.near(p); if (q && q.d < 1.1) { this.rail = { r, s: q.s, dir: (r.oneWay ? 1 : (v.x * q.t.x + v.z * q.t.z) >= 0 ? 1 : -1) }; g.sound.sfx('plug'); break; } }
  }
  probe(ph, y0, y1) {
    const p = this.pos; let b = null, n = 0; for (const [x, z] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) { const q = ph.ground(p.x + x, p.z + z, y0, y1, this.held?.col); if (q && q.n.y > 0.45) { n++; if (!b || q.y > b.y + 0.02) b = q; } }
    if (b) b.all = n === 5; return b;
  }
  slamLand(c) { const g = this.g, p = this.pos; this.slamT = 0; g.sound.sfx('slam'); g.shake(0.4); g.fx.ring(p.x, p.y, p.z, 3.4, '#ffd257'); g.fx.burst(p, 14, ['#ffd257', '#fff'], 6, { g: 10 }); this.squash = 0.5; g.world.slamAt(p, 3.2, c); }
  doSwing(dt, ix, iz, held) {
    const g = this.g, s = this.swing, p = this.pos, v = this.vel, a = s.s.pos; s.t += dt; s.L = damp(s.L, s.goal, 3, dt);
    v.y -= GRAV * dt; const sp = Math.hypot(v.x, v.z); const k = 11; v.x += ix * k * dt; v.z += iz * k * dt; if (!this.moving && sp < 1) { v.x *= 0.98; v.z *= 0.98; } v.multiplyScalar(1 - 0.12 * dt);
    p.addScaledVector(v, dt); const c = t1.set(p.x - a.x, p.y + 1.2 - a.y, p.z - a.z), d = c.length() || 1; c.divideScalar(d);
    if (d > s.L) { p.x = a.x + c.x * s.L; p.y = a.y + c.y * s.L - 1.2; p.z = a.z + c.z * s.L; const r = v.dot(c); if (r > 0) v.addScaledVector(c, -r); }
    const t = g.world.phys.walls(p, R, p.y + 0.4, p.y + H); if (t) { const q = v.x * t.x + v.z * t.z; if (q < 0) { v.x -= t.x * q * 1.4; v.z -= t.z * q * 1.4; } }
    const gr = this.probe(g.world.phys, p.y + 0.9, p.y); if (gr && gr.y > p.y) { p.y = gr.y; v.y = Math.max(0, v.y); if (s.t > 0.6) this.endSwing(false); }
    const m = Math.hypot(v.x, v.z); if (m > 1) this.yaw = dampAng(this.yaw, Math.atan2(v.x, v.z), 6, dt);
    if (this.buffer > 0) { this.buffer = 0; this.endSwing(true); }
  }
  endSwing(jump) { if (!this.swing) return; this.swing = null; this.airJumps = 1; this.airDash = true; this.grounded = false; if (jump) { const v = this.vel, m = Math.hypot(v.x, v.z), k = m > 0.5 ? Math.min(14, m * 1.12 + 1.5) / m : 1; v.x *= k; v.z *= k; v.y = Math.max(v.y, 0) * 0.6 + 9; this.flip = 0.001; this.squash = 1.25; this.g.sound.sfx('jump2'); } }
  doRail(dt) {
    const r = this.rail, v = this.vel; r.v = damp(r.v ?? 7, 13, 3, dt); r.s += r.dir * r.v * dt; const q = r.r.at(r.s); this.pos.set(q.p.x, q.p.y - 1.9, q.p.z); v.set(q.t.x * r.dir * r.v, q.t.y * r.dir * r.v, q.t.z * r.dir * r.v); this.yaw = dampAng(this.yaw, Math.atan2(v.x, v.z), 12, dt); this.airJumps = 1; this.airDash = true; if (Math.random() < 0.5) this.g.fx.spawn(q.p.x, q.p.y, q.p.z, rand(-1, 1), rand(0, 2), rand(-1, 1), 0.4, 0.16, '#ffe08a', { g: 8 });
    const end = r.s <= 0 || r.s >= r.r.len; if (this.buffer > 0 || end) { this.rail = null; this.railCd = 0.5; this.buffer = 0; v.x *= 0.85; v.z *= 0.85; v.y = end ? 7 : 10; this.flip = 0.001; this.g.sound.sfx('jump2'); }
  }
  actions(dt, ix, iz, mag) {
    const g = this.g, I = g.input, w = g.world, free = !this.rail;
    // Act: talk or use, else plug into a socket, else spin
    const near = this.swing ? null : g.nearUse(); g.ui.prompt(near); this.target = w.findSocket(this, this.cord);
    if (I.take('act') && free) {
      if (this.swing) this.endSwing(true); else if (near && this.grounded) { near.use(this); return; } else if (this.target && !this.grounded) this.plugIn(this.target); else if (this.target && this.target.ground !== false && this.target.pos.y - this.pos.y > 2.5 && !w.enemyNear(this.pos, 3)) { this.vel.y = 8; this.grounded = false; this.plugIn(this.target); }
      else if (this.spinCd <= 0 && this.slam === 0) { this.spin = 0.42; this.spinCd = 0.46; this.spinHit = new Set(); g.sound.sfx('spin'); if (!this.grounded && this.vel.y < 3) this.vel.y = Math.max(this.vel.y, 2.4); }
    }
    if (this.spin > 0) { this.spin -= dt; w.spinAt(this.pos, this.spinR, this.spinHit); if (this.spin < 0) this.spin = 0; }
    if (I.take('dash') && free && !this.swing && this.dashCd <= 0 && (this.grounded || this.airDash) && this.slam === 0) { const l = Math.hypot(ix, iz); if (l > 0.2) { this.dashX = ix / l; this.dashZ = iz / l; } else { this.dashX = Math.sin(this.yaw); this.dashZ = Math.cos(this.yaw); } if (!this.grounded) this.airDash = false; this.dash = 0.24; this.dashCd = 0.5; this.dodged = false; this.yaw = Math.atan2(this.dashX, this.dashZ); this.roll = this.grounded; this.rollT = 0; this.gliding = false; g.sound.sfx('dash'); g.fx.dust(this.pos.x, this.pos.y, this.pos.z, 6); }
    // Slam in the air, coil on the ground
    if (I.take('slam') && free && !this.swing) { if (this.held) { this.held.drop(this); this.held = null; } else if (!this.grounded && this.slam === 0) { this.slam = 0.001; this.flip = 0; this.gliding = false; } else if (this.grounded && g.save.tools.coil) this.charge = 0.001; else if (this.grounded) { this.jump(9, false); this.slamNext = 0.28; } }
    if (this.slamNext > 0) { this.slamNext -= dt; if (this.slamNext <= 0 && !this.grounded) this.slam = 0.001; }
    if (this.charge > 0) { if (I.down.slam && this.grounded) { const o = this.charge; this.charge = Math.min(1, this.charge + dt / 0.75); if ((o * 5 | 0) !== (this.charge * 5 | 0)) g.sound.sfx('charge', this.charge); } else { if (this.grounded) { const k = this.charge; this.launch(lerp(12.5, 19, k)); g.fx.ring(this.pos.x, this.pos.y, this.pos.z, 1.5 + k * 2, '#7ff5ff'); } this.charge = 0; } }
    // Tools
    const list = g.tools(); if (I.take('cycle') && list.length > 1) { g.save.tool = list[(list.indexOf(g.save.tool) + 1) % list.length]; g.sound.sfx('click'); g.ui.tool(); }
    const T = g.save.tool; this.aimAt = list.length && !this.swing ? (T === 'magnet' ? (this.held ? w.findTarget(this, 'ball', 24) : w.findMag(this, 10)) : w.findTarget(this, T, 22)) : null;
    if (this.aimAt) { const q = this.aimAt.at(t1); this.aim.visible = true; this.aim.position.copy(q); this.aim.quaternion.copy(g.camera.quaternion); this.aim.scale.setScalar(1 + Math.sin(g.time * 8) * 0.08); this.aim.material.color.set(T === 'magnet' ? '#ffe08a' : T === 'acid' ? '#ff8f7a' : '#a99bff'); } else this.aim.visible = false;
    if (I.take('tool') && list.length && free && !this.swing) {
      if (T === 'magnet') { if (this.held) { this.held.throwAt(this, this.aimAt); this.held = null; this.throwT = 0.3; g.sound.sfx('throw'); } else if (this.aimAt) { this.held = this.aimAt; this.held.grab(this); g.sound.sfx('magnet'); } else { g.sound.sfx('nope'); g.fx.ring(this.pos.x, this.pos.y + 0.8, this.pos.z, 4, '#ffe08a'); } }
      else if (this.throwT <= 0) { this.throwT = 0.38; g.sound.sfx('throw'); w.throwFlask(this, T, this.aimAt); if (this.aimAt) { const q = this.aimAt.at(t1); this.yaw = Math.atan2(q.x - this.pos.x, q.z - this.pos.z); } }
    }
  }
  plugIn(s) { const d = t1.copy(s.pos).sub(this.pos); d.y -= 1.2; this.swing = { s, L: Math.max(3, d.length()), goal: clamp(d.length(), 3.2, s.L || 4.8), t: 0 }; this.gliding = false; this.flip = 0; this.slam = 0; this.dash = 0; this.spin = 0; this.g.sound.sfx('plug'); this.g.fx.burst(s.pos, 8, ['#7ff5ff', '#fff'], 4); s.onPlug?.(); }
  fall() { const g = this.g; if (this.napping) return; if (this.held) { this.held.home(); this.held = null; } this.swing = this.rail = null; g.stats.falls++; g.sound.sfx('splash'); if (!g.save.easy || g.cells > 1) g.cells = Math.max(0, g.cells - 1); g.ui.cells(); if (g.cells <= 0) { g.nap(); return; } const s = this.safe.clone(); this.reset(s, this.yaw); this.pos.y += 0.6; this.inv = 1.6; g.ui.wipe(); g.cam.snap = true; }

  animate(dt, mag) {
    const { m, pos, vel, g } = this, sp = Math.hypot(vel.x, vel.z), air = !this.grounded; m.root.position.copy(pos); m.root.rotation.y = this.yaw; this.squash = damp(this.squash, 1, 12, dt); const q = this.charge > 0 ? lerp(1, 0.55, this.charge) : this.squash; m.rig.scale.set(1 / Math.sqrt(q), q, 1 / Math.sqrt(q));
    if (this.flip > 0) { this.flip += dt / 0.46; if (this.flip >= 1) this.flip = 0; } let rx = smooth(this.flip) * TAU, ry = 0, rz = 0;
    if (this.dash > 0 && this.roll) { this.rollT += dt; rx = this.rollT / 0.24 * TAU; } if (this.spin > 0) ry = (1 - this.spin / 0.42) * TAU * 2; if (this.slam > 0) rx = this.slam < 0.16 ? this.slam / 0.16 * TAU : 0; if (this.dash > 0 && !this.roll) rx = 1.1; if (this.napping) { rz = damp(m.pivot.rotation.z, 1.45, 4, dt); }
    m.pivot.rotation.set(rx, ry, rz); m.pivot.position.y = 0.8 - (this.napping ? 0.35 : 0);
    const run = clamp(sp / 8, 0, 1.4), old = this.phase; this.phase += dt * (5 + sp * 1.35); const s = Math.sin(this.phase), L = m.legs; if (this.grounded && run > 0.2 && Math.floor(old / Math.PI) !== Math.floor(this.phase / Math.PI)) { g.sound.sfx('step'); if (sp > 7) g.fx.dust(pos.x, pos.y, pos.z, 1, '#fff', 0.6); }
    const hip = (i, x, y = 0) => { L[i].hip.rotation.x = damp(L[i].hip.rotation.x, x, 18, dt); L[i].hip.position.y = 0.52 + y; };
    if (this.swing || this.rail) { hip(0, 0.5); hip(1, 0.2); } else if (air) { hip(0, this.gliding ? 0.25 : -0.9); hip(1, this.gliding ? 0.1 : 0.5); } else { hip(0, s * run * 0.95, Math.max(0, -Math.cos(this.phase)) * run * 0.09); hip(1, -s * run * 0.95, Math.max(0, Math.cos(this.phase)) * run * 0.09); }
    m.torso.position.y = 0.5 + (this.grounded ? Math.abs(Math.cos(this.phase)) * run * 0.06 + (run < 0.1 ? Math.sin(g.time * 2.4) * 0.012 : 0) : 0); m.torso.rotation.x = damp(m.torso.rotation.x, air ? clamp(-vel.y * 0.015, -0.15, 0.2) : run * 0.2, 10, dt); m.torso.rotation.z = this.grounded ? s * run * 0.05 : 0;
    const A = m.arms, arm = (i, x, z) => { A[i].rotation.x = damp(A[i].rotation.x, x, 16, dt); A[i].rotation.z = damp(A[i].rotation.z, z, 16, dt); };
    if (this.held) { arm(0, -2.9, -0.15); arm(1, -2.9, 0.15); } else if (this.throwT > 0.15) { arm(0, 0.4, -0.3); arm(1, -2.4, 0.1); } else if (this.gliding || this.swing || this.rail) { arm(0, -3.0, -0.35); arm(1, -3.0, 0.35); } else if (this.spin > 0) { arm(0, 0, -1.5); arm(1, 0, 1.5); } else if (air) { arm(0, -0.8, -1.0); arm(1, -0.8, 1.0); } else { arm(0, -s * run * 0.9, -0.22); arm(1, s * run * 0.9, 0.22); }
    const open = this.gliding ? 1 : 0; this.op = damp(this.op || 0, open, 14, dt); m.shade.scale.set(1 + this.op * 1.25, 1 - this.op * 0.25, 1 + this.op * 1.25); m.shade.position.y = 0.72 + this.op * 0.3; m.shade.rotation.x = -0.2 + this.op * 0.2 + (air ? clamp(vel.y * 0.012, -0.1, 0.25) : 0); m.head.rotation.z = Math.sin(g.time * 1.7) * 0.03; m.head.rotation.x = this.idle > 4 ? Math.sin(g.time * 0.9) * 0.12 : 0; m.head.rotation.y = this.idle > 3 ? Math.sin(g.time * 0.7) * 0.5 : damp(m.head.rotation.y, 0, 8, dt);
    const f = clamp(g.cells / this.maxCells, 0, 1), low = g.cells <= 1 ? 0.5 + 0.5 * Math.sin(g.time * 9) : 1; m.bulbM.emissiveIntensity = this.napping ? 0.05 : (0.25 + f * 0.75) * (0.55 + 0.45 * low); m.light.intensity = this.napping ? 0.4 : (4 + f * 9) * low * (g.world.dark ?? 1); m.root.visible = !(this.inv > 0 && this.inv < 5 && Math.sin(g.time * 34) > 0.35 && !g.frozen); const bl = (g.time % 3.7) < 0.11 || this.napping; for (const e of m.eye) e.scale.y = bl ? 0.12 : 1.35;
    // Plug-tail: a real little rope, simulated with springs of fixed length
    const T = this.tail, seg = 0.135; m.torso.updateWorldMatrix(true, false); const root = t1.set(0, 0.1, -0.3).applyMatrix4(m.torso.matrixWorld);
    if (this.swing) { const a = this.swing.s.pos, b = t2.set(pos.x, pos.y + 1.75, pos.z); for (let i = 0; i < T.length; i++) { T[i].p.lerpVectors(b, a, i / (T.length - 1)); T[i].o.copy(T[i].p); } }
    else if (this.spin > 0) { const a0 = this.yaw + (1 - this.spin / 0.42) * TAU * 2 + Math.PI, r = this.spinR; for (let i = 0; i < T.length; i++) { const u = i / (T.length - 1), a = a0 - u * 1.1; T[i].p.set(pos.x + Math.sin(a) * (0.3 + u * (r - 0.5)), pos.y + 0.75, pos.z + Math.cos(a) * (0.3 + u * (r - 0.5))); T[i].o.copy(T[i].p); } const e = T[11].p; g.fx.spawn(e.x, e.y, e.z, 0, 0.5, 0, 0.25, 0.3, '#ffe08a'); }
    else { T[0].p.copy(root); const fl = this.grounded ? pos.y + 0.06 : -1e9; for (let i = 1; i < T.length; i++) { const n = T[i], vx = (n.p.x - n.o.x) * 0.9, vy = (n.p.y - n.o.y) * 0.9, vz = (n.p.z - n.o.z) * 0.9; n.o.copy(n.p); n.p.x += vx; n.p.y += vy - 22 * dt * dt; n.p.z += vz; } for (let k = 0; k < 5; k++) for (let i = 1; i < T.length; i++) { const a = T[i - 1].p, b = T[i].p, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1e-4, e = (d - seg) / d; if (i === 1) { b.x -= dx * e; b.y -= dy * e; b.z -= dz * e; } else { a.x += dx * e * 0.5; a.y += dy * e * 0.5; a.z += dz * e * 0.5; b.x -= dx * e * 0.5; b.y -= dy * e * 0.5; b.z -= dz * e * 0.5; } if (b.y < fl) b.y = fl; } if (T[11].p.distanceToSquared(root) > 16) T.forEach((n, i) => { n.p.copy(root); n.p.y -= i * 0.05; n.o.copy(n.p); }); }
    this.rope.set(T.map((n) => n.p)); this.plug.position.copy(T[11].p); t2.subVectors(T[11].p, T[10].p); if (t2.lengthSq() > 1e-6) { t2.add(T[11].p); this.plug.lookAt(t2); } this.rope.mesh.visible = this.plug.visible = true;
    const gr = this.grounded ? { y: pos.y } : g.world.phys.ground(pos.x, pos.z, pos.y + 0.3, pos.y - 22); this.blob.visible = !!gr; if (gr) { const d = pos.y - gr.y; this.blob.position.set(pos.x, gr.y + 0.04, pos.z); this.blob.scale.setScalar(clamp(1.1 - d * 0.03, 0.5, 1.1)); this.blob.material.opacity = air ? 0.55 : 0.3; }
    if (this.held) this.held.carry(this, dt); this.hand.visible = false;
  }
}
void up; void dist2; void cy;
