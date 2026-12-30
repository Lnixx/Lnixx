// Stray Bits: tiny glitched cubes that come in crowds. All of them are drawn in
// two calls, so a phone can show a whole field of them.
import { THREE, V, TAU, clamp, damp, dampAng, rand, dist2, angDiff } from './util.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = V(), S = V(), C = new THREE.Color(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
let body, eyes;
function geos() {
  if (body) return; const part = (g, x, y, z, c, leg = 0) => { g = g.index ? g.toNonIndexed() : g; g.translate(x, y, z); g.deleteAttribute('uv'); const n = g.attributes.position.count, col = new Float32Array(n * 3), l = new Float32Array(n); C.set(c); for (let i = 0; i < n; i++) { col.set([C.r, C.g, C.b], i * 3); l[i] = leg; } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('leg', new THREE.BufferAttribute(l, 1)); return g; };
  const L = []; for (const s of [-1, 1]) for (const z of [-0.18, 0.18]) { L.push(part(new THREE.BoxGeometry(0.09, 0.26, 0.09), s * 0.24, 0.13, z, '#d9dde0', s * (z > 0 ? 1 : -1))); L.push(part(new THREE.BoxGeometry(0.14, 0.07, 0.2), s * 0.26, 0.04, z + 0.03, '#8f98a3', s * (z > 0 ? 1 : -1))); }
  body = mergeGeometries([part(new RoundedBoxGeometry(0.74, 0.66, 0.66, 2, 0.11), 0, 0.57, 0, '#ffffff'), part(new RoundedBoxGeometry(0.62, 0.1, 0.56, 1, 0.04), 0, 0.92, 0, '#c9ced6'), part(new THREE.BoxGeometry(0.58, 0.3, 0.06), 0, 0.6, 0.325, '#14161f'), part(new THREE.CylinderGeometry(0.025, 0.025, 0.28, 6), 0.16, 1.08, 0, '#d9dde0'), part(new THREE.SphereGeometry(0.075, 8, 6), 0.16, 1.24, 0, '#ffcf5a'), part(new THREE.BoxGeometry(0.06, 0.34, 0.34), 0.38, 0.56, 0, '#aeb6c2'), part(new THREE.BoxGeometry(0.06, 0.34, 0.34), -0.38, 0.56, 0, '#aeb6c2'), ...L]);
  const ey = (x) => { const g = new THREE.BoxGeometry(0.11, 0.17, 0.04).toNonIndexed(); g.rotateZ(x < 0 ? -0.4 : 0.4); g.translate(x, 0.6, 0.365); g.deleteAttribute('uv'); return g; }; eyes = mergeGeometries([ey(-0.14), ey(0.14)]);
}
const COLS = ['#4d3a86', '#2f6f86', '#8a3a56', '#3f7f55', '#a06a2c'];

/** One stray Bit. It understands the same hits as the big machines. */
class Bit {
  constructor(sw, i) { this.sw = sw; this.i = i; this.pos = V(0, -99, 0); this.vel = V(); this.r = 0.45; this.h = 1; this.kind = 'bit'; this.live = false; this.state = 'off'; }
  hit(n, from, how) {
    const sw = this.sw, g = sw.w.g; if (!this.live || this.ko || this.hurtT > 0) return; let dx = this.pos.x - from.x, dz = this.pos.z - from.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; this.hp -= n; this.hurtT = 0.12; this.stun = 0.6; this.sq = 0.55; this.state = 'run';
    const [kb, up] = { launch: [2, 14], smash: [15, 9], sweep: [10, 7], zap: [5, 8], spike: [8, -14], air: [4, 6.5], drill: [8, 6], roll: [15, 7], slam: [8, 10], whirl: [6, 6] }[how] || [7, 5]; const k = rand(0.8, 1.35); this.vel.set(dx * kb * k + rand(-2, 2), up * rand(0.85, 1.2), dz * kb * k + rand(-2, 2)); this.air = true; this.spin = rand(-14, 14);
    if (this.hp <= 0) { this.ko = true; this.koT = 0; this.life = rand(0.4, 0.75); }
    if (sw.said < 2) { sw.said++; g.fx.flash(P.set(this.pos.x, this.pos.y + 0.6, this.pos.z), 0.9); g.sound.sfx(how === 'smash' || how === 'slam' ? 'hitC' : sw.said === 1 ? 'hitA' : 'hitB'); g.hitStop(how === 'smash' ? 0.06 : 0.025); g.shake(how === 'smash' ? 0.25 : 0.08); } g.fx.burst(P.set(this.pos.x, this.pos.y + 0.6, this.pos.z), 4, ['#ffd257', '#7ff5ff'], 5); g.comboHit(this, how);
  }
  fix() { const sw = this.sw, g = sw.w.g; this.live = false; this.state = 'off'; sw.n--; sw.fixed++; g.stats.repaired++; g.stats.bits = (g.stats.bits || 0) + 1; g.fx.curls(this.pos.x, this.pos.y + 0.4, this.pos.z, 2, 1.4, 0.75, '#fff3d6'); g.fx.burst(P.copy(this.pos).setY(this.pos.y + 0.6), 6, ['#7ff5ff', '#9dff8a', '#fff'], 4, { up: 3 }); if (Math.random() < 0.22) sw.w.drop(this.pos, 1); if (sw.said < 3) { sw.said++; g.sound.sfx('fix'); } g.xp(1); g.night.onFix(1); sw.onFix?.(this); if (g.cells < g.player.maxCells && Math.random() < (g.save.easy ? 0.03 : 0.015)) sw.w.cellDrop(this.pos); if (!g.save.met.bits) { g.save.met.bits = 1; g.ui.tip('Stray Bits!', 'Each one is a lost piece of data. Eight bits make one byte'); } }
}

export class Swarm {
  constructor(w, max) {
    geos(); this.w = w; this.max = max; this.n = 0; this.fixed = 0; this.said = 0; this.f = 0; this.bits = Array.from({ length: max }, (_, i) => new Bit(this, i)); const ph = this.ph = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); ph.setUsage(THREE.DynamicDrawUsage); const g = body.clone(); g.setAttribute('ph', ph);
    const m = this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.45 }); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float leg,ph;').replace('#include <begin_vertex>', '#include <begin_vertex>\nif(leg!=0.){float a=sin(ph)*leg;transformed.z+=a*.15*(1.-position.y*2.);transformed.y+=max(0.,cos(ph)*leg)*.09;}'); };
    this.mesh = new THREE.InstancedMesh(g, m, max); this.eyes = new THREE.InstancedMesh(eyes, new THREE.MeshBasicMaterial({ toneMapped: true }), max); for (const q of [this.mesh, this.eyes]) { q.frustumCulled = false; q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < max; i++) q.setMatrixAt(i, HIDE); q.count = 0; w.root.add(q); } this.mesh.castShadow = w.g.q === 'high'; for (let i = 0; i < max; i++) { this.mesh.setColorAt(i, C.set(COLS[i % COLS.length])); this.eyes.setColorAt(i, C.set('#ff4a3d').multiplyScalar(2)); }
  }
  spawn(x, z, o = {}) {
    if (this.n >= this.max) return null; const b = this.bits.find((q) => !q.live); if (!b) return null; const y = o.y ?? this.w.phys.ground(x, z, 200, -50)?.y ?? this.w.h(x, z); if (this.w.land && y < this.w.land.sea + 0.1 && !o.from) return null;
    Object.assign(b, { live: true, ko: false, hp: o.hp || 1, hurtT: 0, stun: 0, state: 'run', t: rand(0.4, 1.6), air: true, sq: 0.4, spin: 0, roll: 0, yaw: rand(TAU), gy: y, side: Math.random() < 0.5 ? -1 : 1, step: rand(9), born: 0, own: o.own, far: 0 }); if (o.from) { b.pos.copy(o.from); b.vel.set((x - o.from.x) * 1.2, 9, (z - o.from.z) * 1.2); } else { b.pos.set(x, y - 0.4, z); b.vel.set(0, 8, 0); this.w.g.fx.curls(x, y + 0.2, z, 1, 0.6, 0.8, '#7a5bd0'); } this.n++; return b;
  }
  clear() { for (const b of this.bits) if (b.live) { b.live = false; b.state = 'off'; this.w.g.fx.curls(b.pos.x, b.pos.y + 0.4, b.pos.z, 1, 1, 0.7, '#fff3d6'); } this.n = 0; }
  get alive() { return this.n; }
  update(dt) {
    this.said = 0; if (!this.n) { this.mesh.count = this.eyes.count = 0; return; } this.f++; const w = this.w, g = w.g, p = g.player, L = w.land, ez = g.save.easy, B = this.bits, still = g.frozen || p.napping || p.cannon; let busy = 0, top = 0; for (const b of B) if (b.live && (b.state === 'aim' || b.state === 'hop')) busy++; const cell = new Map(); for (const b of B) if (b.live) { const k = (b.pos.x >> 1) * 4096 + (b.pos.z >> 1); const l = cell.get(k); if (l) l.push(b); else cell.set(k, [b]); }
    for (const b of B) {
      if (!b.live) { this.mesh.setMatrixAt(b.i, HIDE); this.eyes.setMatrixAt(b.i, HIDE); continue; } top = b.i + 1; b.hurtT -= dt; b.stun -= dt; b.t -= dt; b.born += dt; b.sq += (1 - b.sq) * Math.min(1, dt * 11); const dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z, d = Math.hypot(dx, dz) || 0.01, ux = dx / d, uz = dz / d, near = Math.abs(p.pos.y - b.pos.y) < 6; let mx = 0, mz = 0;
      if (b.ko) { b.koT += dt; if (b.koT > b.life && (!b.air || b.koT > 1.2)) { b.fix(); this.mesh.setMatrixAt(b.i, HIDE); this.eyes.setMatrixAt(b.i, HIDE); continue; } if (Math.hypot(b.vel.x, b.vel.z) > 6) for (const q of cell.get((b.pos.x >> 1) * 4096 + (b.pos.z >> 1)) || []) if (q !== b && !q.ko && q.hurtT <= 0 && dist2(q.pos, b.pos) < 1.1 && Math.abs(q.pos.y - b.pos.y) < 1.2) { q.hit(1, b.pos, 'bowl'); break; } }
      else if (b.stun > 0 || still) { /* dizzy, or waiting politely */ }
      else {
        const yw = Math.atan2(ux, uz); b.yaw = dampAng(b.yaw, yw, 8, dt); if (d > 60) { b.far += dt; if (b.far > 4) { b.live = false; this.n--; continue; } } else b.far = 0;
        const lit = w.safeAt?.(b.pos.x, b.pos.z, 1.2), safe = w.safeAt?.(p.pos.x, p.pos.z, 0); if (lit) { mx = (b.pos.x - lit.x); mz = (b.pos.z - lit.z); const l = Math.hypot(mx, mz) || 1; mx = mx / l * 6; mz = mz / l * 6; b.state = 'run'; }
        else if (b.state === 'aim') { if (b.t < 0) { b.state = 'hop'; b.t = 0.5; b.vel.set(ux * 8, 6, uz * 8); b.air = true; } }
        else if (b.state === 'hop') { if (!b.air) { b.state = 'run'; b.t = rand(1.2, 3) * (ez ? 1.6 : 1); } }
        else { const ring = 2.3 + (b.i % 5) * 1.1, sp = 5.6 - (b.i % 3) * 0.7, k = d > ring + 0.6 ? 1 : d < ring - 0.5 ? -0.6 : 0, sw = Math.sin(g.time * 1.7 + b.i) * 0.5; mx = ux * sp * k + uz * sp * (0.35 * b.side + sw * 0.4); mz = uz * sp * k - ux * sp * (0.35 * b.side + sw * 0.4); if (d < 3.4 && near && b.t < 0 && busy < (ez ? 1 : 3) && !safe && p.inv <= 0) { busy++; b.state = 'aim'; b.t = ez ? 0.6 : 0.42; if (this.said < 1) { this.said++; g.sound.sfx('tick'); } } else if (!b.air && Math.random() < dt * 0.35) { b.vel.y = 4.5; b.air = true; b.sq = 1.3; } }
        for (const k of [0, 1, -1, 4096, -4096]) for (const q of cell.get((b.pos.x >> 1) * 4096 + (b.pos.z >> 1) + k) || []) { if (q === b) continue; const ax = b.pos.x - q.pos.x, az = b.pos.z - q.pos.z, l = Math.hypot(ax, az) || 0.01; if (l < 1.05) { mx += ax / l * (1.05 - l) * 9; mz += az / l * (1.05 - l) * 9; } }
      }
      if (b.state !== 'hop' && !b.air && !b.ko) { const k = b.stun > 0 ? 4 : 9; b.vel.x = damp(b.vel.x, mx, k, dt); b.vel.z = damp(b.vel.z, mz, k, dt); } else if (b.ko || b.stun > 0) { b.vel.x *= Math.exp(-0.9 * dt); b.vel.z *= Math.exp(-0.9 * dt); }
      const ox = b.pos.x, oz = b.pos.z; b.pos.x += b.vel.x * dt; b.pos.z += b.vel.z * dt; if ((this.f + b.i) % 5 === 0 || Math.hypot(b.vel.x, b.vel.z) > 9) { const q = w.phys.ground(b.pos.x, b.pos.z, b.pos.y + 0.9, b.pos.y - 9); const y = q ? q.y : L ? L.h(b.pos.x, b.pos.z) : b.gy; b.solid = q && !q.c.land; b.gy = y; if (!b.air && (y > b.pos.y + 0.85 || (L && y < L.sea - 0.2))) { b.pos.x = ox; b.pos.z = oz; b.gy = b.pos.y; b.side *= -1; b.vel.x *= -0.4; b.vel.z *= -0.4; } } else if (!b.solid && L) b.gy = L.h(b.pos.x, b.pos.z);
      if (b.air) { b.vel.y -= (b.stun > 0 || b.ko ? 20 : 26) * dt; b.pos.y += b.vel.y * dt; b.roll += b.spin * dt; if (b.pos.y <= b.gy && b.vel.y < 0) { if (b.vel.y < -11) { b.vel.y *= -0.35; b.sq = 0.5; } else { b.air = false; b.vel.y = 0; b.sq = 0.7; if (!b.ko) { b.roll = 0; b.spin = 0; } } b.pos.y = b.gy; } if (L && b.pos.y < L.sea - 0.5) { b.pos.y = L.sea; b.ko = true; b.fix(); this.mesh.setMatrixAt(b.i, HIDE); this.eyes.setMatrixAt(b.i, HIDE); continue; } } else { b.pos.y = damp(b.pos.y, b.gy, 20, dt); if (b.pos.y - b.gy > 0.7) b.air = true; }
      if (b.state === 'hop' && !still && d < 0.95 && Math.abs(p.pos.y + 0.6 - b.pos.y) < 1.3 && !p.armed) { if (p.hurt(1, b.pos)) { b.vel.x *= -0.5; b.vel.z *= -0.5; } b.state = 'run'; b.t = 2; } else if (!b.ko && !still && p.vel.y < -1.5 && !p.grounded && p.slam < 0.16 && d < 0.95 && p.pos.y > b.pos.y + 0.5 && p.pos.y < b.pos.y + 1.4) { p.launch(11, 'pop'); b.hit(1, p.pos, 'slam'); }
      const sp = Math.hypot(b.vel.x, b.vel.z); b.step += dt * (4 + sp * 3.2); this.ph.array[b.i] = b.air ? 1.5 : b.step; const q = b.sq * (b.state === 'aim' ? 0.72 + Math.sin(b.t * 60) * 0.05 : 1) * (b.air && !b.ko ? 1.12 : 1), k = Math.min(1, b.born * 5) / Math.sqrt(q); E.set(b.roll + (b.air ? 0 : clamp(sp * 0.03, 0, 0.25)), b.yaw, b.air ? b.roll * 0.4 : Math.sin(b.step) * 0.09); M.compose(P.set(b.pos.x, b.pos.y + (b.air ? 0 : Math.abs(Math.sin(b.step)) * 0.06), b.pos.z), Q.setFromEuler(E), S.set(k, q * Math.min(1, b.born * 5), k)); this.mesh.setMatrixAt(b.i, M); this.eyes.setMatrixAt(b.i, M); this.eyes.setColorAt(b.i, b.ko ? C.set('#7ff5ff').multiplyScalar(1.6) : b.state === 'aim' ? C.set('#ffffff').multiplyScalar(2.4) : C.set('#ff4a3d').multiplyScalar(2));
    }
    this.mesh.count = this.eyes.count = top; this.mesh.instanceMatrix.needsUpdate = this.eyes.instanceMatrix.needsUpdate = this.eyes.instanceColor.needsUpdate = this.ph.needsUpdate = true;
  }
}
void angDiff;
