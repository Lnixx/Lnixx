// The language of the fight: which hit follows which, how much style it has,
// what each level gives, and the big Burst when the filament overflows.
import { THREE, V, TAU, clamp, rand, dist2, angDiff } from './util.js';
import { hot } from './models.js';

/** Each attack: [length, hits from, hits to, next press allowed]. */
export const ATK = [null, [0.34, 0.05, 0.2, 0.17], [0.32, 0.05, 0.2, 0.17], [0.52, 0.15, 0.3, 0.4], [0.34, 0, 0.28, 0.2], [0.38, 0.07, 0.2, 0.2], [0.44, 0.07, 0.22, 0.26], [0.52, 0.06, 0.38, 0.4], [0.62, 0.2, 0.32, 0.46], [0.34, 0, 0.28, 0.2], [0.46, 0.12, 0.3, 0.38], [0.44, 0, 0.36, 0.34], [0.52, 0.03, 0.42, 0.36], [0.54, 0.16, 0.36, 0.38], [0.9, 0.34, 0.5, 0.8], [1.02, 0.56, 0.7, 0.9]];
/** Seven hits on the ground, three in the air. Stop any time: every one is a good hit. */
export const STRING = [1, 2, 5, 3, 12, 13, 14], AIR = [4, 9, 10];
/** Slam after one, two, three or four hits ends the string another way. */
export const ENDER = { 1: 6, 2: 7, 5: 8, 3: 15, 12: 15, 13: 15 };
export const isEnd = (n) => n === 3 || n === 6 || n === 7 || n === 8 || n === 10 || n === 11 || n === 14 || n === 15;
/** The string goes on after these, even if they feel like an ending. */
export const goesOn = (n) => !isEnd(n) || n === 3;
export const HOW = { 1: 'spin', 2: 'spin', 3: 'smash', 4: 'air', 5: 'thrust', 6: 'launch', 7: 'sweep', 8: 'zap', 9: 'air', 10: 'spike', 11: 'drill', 12: 'whirl', 13: 'smash', 14: 'slam', 15: 'launch' };
export const MOVE_NAME = { 6: 'Sky launcher', 7: 'Storm sweep', 8: 'Thunder line', 10: 'Falling star', 11: 'Spark drill', 14: 'Giant hammer', 15: 'Magnet storm' };
export const RANKS = [[0, '', '#fff1d6'], [50, 'Warm', '#ffe08a'], [130, 'Bright', '#ffd257'], [240, 'Blazing', '#ff9a3c'], [380, 'Brilliant', '#7ff5ff'], [560, 'Dazzling', '#ffffff']];

/** Style: changing moves is worth far more than repeating one. */
export class Style {
  constructor(g) { this.g = g; this.v = 0; this.last = []; this.r = 0; this.best = 0; }
  add(how, k = 1) { const same = this.last.filter((q) => q === how).length; if (this.last[0] !== how) { this.last.unshift(how); this.last.length = Math.min(6, this.last.length); } this.v = Math.min(700, this.v + k * (same ? 7 / same : 26)); this.rank(); }
  rank() { let r = 0; while (r < RANKS.length - 1 && this.v >= RANKS[r + 1][0]) r++; if (r > this.r) { this.g.sound.sfx('full'); this.g.ui.rank(RANKS[r]); } this.r = r; this.best = Math.max(this.best, r); }
  update(dt) { if (!this.v) return; this.v = Math.max(0, this.v - dt * (this.g.chain ? 14 : 90)); const o = this.r; this.rank(); if (o !== this.r) this.g.ui.rank(RANKS[this.r]); if (!this.v) { this.last.length = 0; this.best = 0; } }
}

/** What each level gives. Every other level brings a handful of bolts. */
export const LEVELS = { 2: ['Quick spark', 'Your Burst fills faster.'], 3: ['Longer reach', 'Your plug swings a little wider.'], 4: ['New battery cell', 'One more cell of light.'], 5: ['Chain lightning', 'Thunder line jumps on to three more machines.'], 6: ['Heavy endings', 'The last hit of every combo is stronger.'], 7: ['Pulling whirl', 'Your whirl draws machines in.'], 8: ['Wide Burst', 'Your Burst reaches much further.'], 9: ['New battery cell', 'One more cell of light.'], 10: ['Strong current', 'Every hit is stronger.'], 12: ['Long Burst', 'Your Burst lasts longer.'], 15: ['Second air dash', 'Dash twice before you land.'], 20: ['As bright as a star', 'Every combo starts one style rank higher.'] };
export const need = (lv) => 18 + lv * 14;
/** Old saves begin at a level that fits what has already been done. */
export function startLevel(s) { if (s.lv) return; const n = (o) => Object.keys(o || {}).length; s.lv = 1; s.xp = n(s.cores) * 70 + n(s.chips) * 10 + n(s.glims) * 6 + n(s.amber) * 8 + n(s.caves) * 30 + (s.won ? 120 : 0) + n(s.vale) * 6; while (s.xp >= need(s.lv)) { s.xp -= need(s.lv); s.lv++; } }
export function gainXp(g, n) {
  const s = g.save; startLevel(s); s.xp += Math.round(n); let up = 0; while (s.xp >= need(s.lv)) { s.xp -= need(s.lv); s.lv++; up = s.lv; const L = LEVELS[s.lv]; if (!L) s.bolts += 20; }
  g.ui.level(); if (!up) return; const p = g.player.pos, L = LEVELS[up]; g.cells = g.player.maxCells; g.ui.cells(); g.ui.bolts(); g.sound.sfx('morph'); g.slow(0.35, 0.5); g.fx.pillar(p.x, p.y, p.z); g.fx.ring(p.x, p.y, p.z, 7, '#ffd257', 0.8); g.fx.confetti(V(p.x, p.y + 1.6, p.z), 40); g.ui.tip(`Level ${up}!`, L ? `${L[0]}. ${L[1]}` : 'Fully charged, and 20 bolts.'); g.store();
}

/** The Burst: rise, spin, and light up everything around. */
export class Burst {
  constructor(g) { this.g = g; this.v = 0; this.t = 0; }
  gain(n) { const o = this.v; if (this.t > 0) return; this.v = Math.min(1, this.v + n * (this.g.save.lv >= 2 ? 1.25 : 1)); if (o < 1 && this.v >= 1) { this.g.sound.sfx('full'); if (!this.g.save.met.burst) { this.g.save.met.burst = 1; this.g.ui.tip('Burst is ready!', `Press ${this.g.input.key('burst')} to light up everything around you`); } } }
  press() { const g = this.g, p = g.player; if (this.v < 1 || this.t > 0 || p.swing || p.rail || p.held || p.toy || p.cannon || p.shotT || p.swim || p.napping || p.cart) { if (this.v < 1) g.sound.sfx('nope'); return; } this.v = 0; this.T = this.t = g.save.lv >= 12 ? 3 : 2.2; this.k = 0; p.vel.set(0, 7, 0); p.grounded = false; p.atk = null; p.rolling = false; p.slam = 0; p.whirl = 0; p.zip = null; p.gliding = false; p.inv = this.T + 0.7; g.slow(0.25, 0.45); g.sound.sfx('morph'); g.sound.sfx('charge', 1); }
  update(dt) {
    if (this.t <= 0) return; const g = this.g, p = g.player, w = g.world, r = g.save.lv >= 8 ? 11 : 7.5; this.t -= dt; p.inv = Math.max(p.inv, 0.5); p.vel.x *= 0.9; p.vel.z *= 0.9; const f = w.phys.ground(p.pos.x, p.pos.z, p.pos.y + 0.5, p.pos.y - 8); p.vel.y = clamp(((f ? f.y : p.pos.y) + 1.5 - p.pos.y) * 6, -8, 8);
    for (let i = 0; i < 4; i++) { const a = rand(TAU), q = rand(1, r); g.fx.spawn(p.pos.x + Math.sin(a) * q, p.pos.y + rand(-1, 3), p.pos.z + Math.cos(a) * q, Math.cos(a) * 9, 2, -Math.sin(a) * 9, 0.4, 0.24, Math.random() < 0.5 ? '#ffe08a' : '#7ff5ff'); }
    this.k -= dt; if (this.k <= 0 && this.t > 0.3) { this.k = 0.3; g.sound.sfx('hitC'); g.shake(0.3); const y = f ? f.y : p.pos.y; g.fx.ring(p.pos.x, y, p.pos.z, r, '#ffd257', 0.45); g.fx.ring(p.pos.x, y, p.pos.z, r * 0.6, '#7ff5ff', 0.35); w.strikeAt(p.pos, r, 1, 'whirl', new Set(), p.pos); }
    if (this.t <= 0) { this.t = 0; g.sound.sfx('boom'); g.shake(0.7); g.hitStop(0.08); w.strikeAt(p.pos, r + 1, 4, 'smash', new Set(), p.pos); g.fx.ring(p.pos.x, p.pos.y - 1, p.pos.z, r + 3, '#ffffff', 0.7); g.fx.curls(p.pos.x, p.pos.y - 1, p.pos.z, 10, 5, 1.6, '#fff6dc'); }
  }
}

/** The two biggest endings: a hammer as big as a car, and a pull that ends in a fountain. */
export function grand(p, a, dt) {
  const g = p.g, w = g.world, hub = a.n === 15, x = p.pos.x + (hub ? 0 : Math.sin(p.yaw) * 1.8), z = p.pos.z + (hub ? 0 : Math.cos(p.yaw) * 1.8), y = p.pos.y;
  if (hub && a.t < 0.56) { for (const e of w.foes()) { const q = dist2(e.pos, p.pos); if (q < 13 && q > 1.6 && e.kind !== 'brute' && !e.boss && Math.abs(e.pos.y - y) < 4) { const k = Math.min(0.9, dt * 15 / q); e.pos.x += (p.pos.x - e.pos.x) * k; e.pos.z += (p.pos.z - e.pos.z) * k; if (typeof e.stun === 'number') e.stun = Math.max(e.stun, 0.3); } } for (let i = 0; i < 3; i++) { const q = rand(TAU), r = rand(5, 11); g.fx.spawn(p.pos.x + Math.sin(q) * r, y + rand(0.3, 2), p.pos.z + Math.cos(q) * r, -Math.sin(q) * r * 2, 0, -Math.cos(q) * r * 2, 0.45, 0.22, i ? '#8fd8ff' : '#ffe08a'); } if (!a.hum) { a.hum = 1; g.sound.sfx('charge', 1); g.fx.ring(p.pos.x, y, p.pos.z, 12, '#8fd8ff', 0.5); } }
  if (a.t < ATK[a.n][1] || a.done) return; a.done = true; const r = hub ? 7 : 8.5; g.sound.sfx('slam'); g.sound.sfx('boom'); g.shake(0.5); g.fx.ring(x, y, z, r, '#ffe08a', 0.5); g.fx.ring(x, y, z, r * 0.6, '#ffffff', 0.38); g.fx.dust(x, y, z, 10, p.dustC || '#fff', 1.6); g.fx.curls(x, y + 0.3, z, 9, 7, 1.4, p.dustC || '#fff'); g.fx.confetti(V(x, y + 1, z), 22); w.dig?.punch(p, 3); w.strikeAt(t0.set(x, y, z), r, p.might(a.n) + (hub ? 0 : 1), HOW[a.n], a.seen, hub ? t0.clone() : p.pos.clone()); a.hit = a.seen.size > 0;
  if (hub) for (let i = 0; i < 3; i++) { const q = rand(TAU); g.fx.bolt(V(x, y + 6, z), V(x + Math.sin(q) * 3, y + 0.4, z + Math.cos(q) * 3), 0.8); }
}
const t0 = V();

/** How many machines wake in one go. The words get sillier as the number grows. */
const WOW = [[5, 'Nice!', 'رائع!', 0], [12, 'Super combo!', 'كومبو خارق!', 2], [25, 'WOMBO COMBO!', 'كومبو مومبو!', 5], [45, 'Everybody up!', 'الجميع استيقظ!', 9], [80, 'Robot rainbow!', 'قوس مطر الروبوتات!', 15], [140, 'Unbelievable!', 'لا يُصدَّق!', 25]];
export class Wombo {
  constructor(g) { this.g = g; this.n = this.t = 0; this.i = -1; this.sil = 0; this.sx = new Map(); }
  add(n = 1) { if (this.t <= 0) { this.n = 0; this.i = -1; } this.n += n; this.t = 1.5; }
  /** Silver friends: at 30 hits in a row three drops of mercury break off and help. */
  friends() { if (this.sil <= 0) this.g.ui.tip('Silver friends!', 'Three drops of you help for a while'); this.sil = 9; this.g.sound.sfx('morph'); if (!this.S) { const m = new THREE.MeshStandardMaterial({ color: '#dfe6ee', metalness: 1, roughness: 0.12 }); this.S = [0, 1, 2].map(() => { const q = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 14), m); q.castShadow = true; this.g.scene.add(q); return q; }); } }
  update(dt) {
    const g = this.g, p = g.player; if (this.t > 0) { let i = -1; while (i < WOW.length - 1 && this.n >= WOW[i + 1][0]) i++; if (i > this.i) { this.i = i; const q = WOW[i]; g.ui.wow(q[1], q[2], this.n, i); if (i > 0) g.sound.cheer(Math.min(8, 3 + i), 0.9); if (q[3]) { g.save.bolts += q[3]; g.ui.bolts(); g.fx.confetti(V(p.pos.x, p.pos.y + 2.2, p.pos.z), 12 + i * 8); } } this.t -= dt; }
    if (!this.S) return; const on = this.sil > 0 && !p.toy && g.world; this.sil -= dt; for (const [e, t] of this.sx) if (g.time - t > 0.45) this.sx.delete(e); this.S.forEach((q, i) => { q.visible = !!on; if (!on) return; const a = g.time * 5.2 + i * TAU / 3, r = 3 + Math.sin(g.time * 2.2 + i) * 0.7; q.position.set(p.pos.x + Math.sin(a) * r, p.pos.y + 0.75 + Math.sin(g.time * 8 + i * 2) * 0.25, p.pos.z + Math.cos(a) * r); q.scale.set(0.85, 1.1 + Math.sin(g.time * 9 + i) * 0.15, 1.2).multiplyScalar(Math.min(1, this.sil * 2)); q.rotation.y = a + 1.57; if (Math.random() < 0.4) g.fx.spawn(q.position.x, q.position.y, q.position.z, 0, 0.4, 0, 0.35, 0.16, '#eaf2fa'); g.world.strikeAt(t0.set(q.position.x, p.pos.y, q.position.z), 0.8, 1, 'whirl', { has: (e) => this.sx.has(e), add: (e) => this.sx.set(e, g.time) }, p.pos); });
  }
}

/** Lightning along the ground in front of Zeebaq. */
export function thunder(p, seen, dmg) {
  const g = p.g, w = g.world, sx = Math.sin(p.yaw), sz = Math.cos(p.yaw), L = 9.5, c = new THREE.Color(); void c; let far = null;
  const all = w.foes(); for (const e of all) { const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, a = dx * sx + dz * sz, o = Math.abs(dx * sz - dz * sx); if (a > -0.5 && a < L && o < 1.7 + e.r && Math.abs(e.pos.y - p.pos.y) < 2.6 && !seen.has(e)) { seen.add(e); e.hit(dmg, p.pos, 'zap'); far = e; } }
  g.fx.bolt(V(p.pos.x + sx, p.pos.y + 1, p.pos.z + sz), V(p.pos.x + sx * L, p.pos.y + 0.7, p.pos.z + sz * L), 0.9); g.fx.bolt(V(p.pos.x + sx, p.pos.y + 0.6, p.pos.z + sz), V(p.pos.x + sx * L * 0.8, p.pos.y + 0.4, p.pos.z + sz * L * 0.8), 1.3);
  if (far && g.save.lv >= 5) { let from = far; for (let i = 0; i < 3; i++) { const q = all.filter((e) => !seen.has(e) && !e.ko && dist2(e.pos, from.pos) < 7).sort((a, b) => dist2(a.pos, from.pos) - dist2(b.pos, from.pos))[0]; if (!q) break; seen.add(q); g.fx.bolt(V(from.pos.x, from.pos.y + 0.7, from.pos.z), V(q.pos.x, q.pos.y + 0.7, q.pos.z), 0.5); q.hit(dmg, from.pos, 'zap'); from = q; } }
  g.sound.sfx('zap'); g.sound.sfx('crackle'); g.shake(0.3); g.fx.ring(p.pos.x + sx * 2, p.pos.y, p.pos.z + sz * 2, 3, '#7ff5ff', 0.3);
}
void hot; void angDiff;
