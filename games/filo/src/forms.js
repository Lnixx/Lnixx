// The three bright forms. Each big machine Filo repairs teaches it a new way to
// be itself: heavy and strong, light and high, or wound up and fast.
import { THREE, V, clamp, lerp, damp, rand, TAU, dist2 } from './util.js';
import { mat, steel, glow, grp, mk, rb, cy, sp, tor } from './models.js';

export const FORMS = {
  iron: { from: 'ferro', name: 'Iron Filo', short: 'Iron', color: '#ff7a3c', by: 'Grabbus', how: 'Run straight through cliffs. Every punch smashes, bolts fly to you, and hits only cost a little time.', fact: 'Heavy things are hard to stop. Force is <b>mass × acceleration</b>: twice the mass, twice the punch.' },
  steam: { from: 'litmus', name: 'Steam Filo', short: 'Steam', color: '#8fe3ff', by: 'Boilover', how: 'Hold jump to rise into the sky. Hit in the air for a burst of steam.', fact: 'Warm steam is <b>lighter than the air</b> around it, so it rises. That is how a hot air balloon flies.' },
  turbo: { from: 'gear', name: 'Turbo Filo', short: 'Turbo', color: '#ffe14a', by: 'Overwind', how: 'Run twice as fast, over water and up steep hills. Run into machines to bowl them over.', fact: 'A wound spring <b>stores energy</b>. Let it go slowly and a clock runs for a week. Let it go at once and you fly!' },
};
const T1 = V(), C1 = new THREE.Color();
const LOOK = { // body colours: cream enamel, orange rubber, teal shade, brass
  iron: { cream: ['#59626f', 0.9, 0.34], orange: ['#8f2a18', 0.3, 0.5], teal: ['#39414c', 0.9, 0.36], brass: ['#aab4c0', 1, 0.3], size: 1.34, bulb: '#ff6a1c' },
  steam: { cream: ['#e9f7ff', 0, 0.3], orange: ['#ff9ac0', 0, 0.55], teal: ['#7fd4ec', 0, 0.3], brass: ['#d9834a', 1, 0.3], size: 1.06, bulb: '#7fdcff' },
  turbo: { cream: ['#2446d8', 0.15, 0.26], orange: ['#ffc21a', 0, 0.5], teal: ['#ffc21a', 0, 0.28], brass: ['#e8eef4', 1, 0.2], size: 1.0, bulb: '#ffd23a', light: '#fff4d8' },
};
const magnetArc = (r, w, a = '#e3342f') => { const g = grp(null); mk(g, new THREE.TorusGeometry(r, w, 12, 28, Math.PI), mat(a, 0.35)); for (const s of [-1, 1]) { mk(g, cy(w, w, r * 0.55, 16), mat(a, 0.35), s * r, -r * 0.27, 0); mk(g, cy(w * 1.03, w * 1.03, r * 0.42, 16), steel('#dfe6ec'), s * r, -r * 0.74, 0); } return g; };

/** Extra parts, fixed to Filo's own bones so they move with every pose. */
function parts(m) {
  const P = { iron: [], steam: [], turbo: [] }, on = (k, bone, x, y, z) => { const g = grp(bone, x, y, z); P[k].push(g); return g; }, dark = steel('#4b535f'), plate = steel('#6d7886'), riv = steel('#d9a14a');
  for (const i of [0, 1]) { // Iron: great fists, shoulder plates, boots and magnet horns
    const s = i ? 1 : -1, f = on('iron', m.arms[i].hand, 0, -0.1, 0); mk(f, rb(0.36, 0.34, 0.42, 0.09), dark, 0, -0.05, 0); mk(f, rb(0.38, 0.1, 0.44, 0.04), riv, 0, 0.11, 0); for (let q = 0; q < 3; q++) mk(f, sp(0.055, 12, 8), plate, 0, -0.22, (q - 1) * 0.13); const mg = magnetArc(0.11, 0.045); mg.position.set(s * 0.2, -0.05, 0); mg.rotation.set(0, Math.PI / 2, 0); f.add(mg);
    const sh = on('iron', m.arms[i].sh, s * 0.05, 0.03, 0); mk(sh, new THREE.SphereGeometry(0.19, 22, 12, 0, TAU, 0, Math.PI / 2), dark, 0, -0.02, 0); mk(sh, tor(0.185, 0.022), riv, 0, -0.02, 0, Math.PI / 2); mk(sh, new THREE.ConeGeometry(0.05, 0.14, 12), plate, 0, 0.2, 0);
    const b = on('iron', m.legs[i].foot, 0, 0, 0.05); mk(b, rb(0.3, 0.18, 0.46, 0.06), dark, 0, -0.01, 0.02); mk(b, rb(0.32, 0.07, 0.12, 0.03), riv, 0, 0.03, 0.2);
  }
  const chest = on('iron', m.spine, 0, 0.2, 0); mk(chest, cy(0.29, 0.31, 0.28, 28), dark); for (let i = 0; i < 8; i++) mk(chest, sp(0.022, 8, 6), riv, Math.sin(i / 8 * TAU) * 0.3, 0.09, Math.cos(i / 8 * TAU) * 0.3); const horn = on('iron', m.shade, 0, 0.42, 0); const h = magnetArc(0.27, 0.075); h.rotation.z = Math.PI; horn.add(h);
  // Steam: a copper boiler, two nozzles, a life ring and a little propeller
  const boil = on('steam', m.spine, 0, 0.2, -0.36), cop = steel('#c8744a'); mk(boil, new THREE.CapsuleGeometry(0.17, 0.2, 8, 22), cop); for (const y of [-0.09, 0.09]) mk(boil, tor(0.175, 0.018), riv, 0, y, 0, Math.PI / 2); mk(boil, cy(0.075, 0.075, 0.03, 20), mat('#fff6e0'), 0, 0.02, -0.18, Math.PI / 2); mk(boil, rb(0.012, 0.055, 0.012, 0.004), mat('#d8332c'), 0.01, 0.035, -0.2, 0, 0, -0.6); for (const s of [-1, 1]) { mk(boil, cy(0.04, 0.075, 0.2, 14), steel('#8f98a3'), s * 0.17, -0.2, 0, 0, 0, s * 0.3); mk(boil, cy(0.03, 0.03, 0.24, 10), cop, s * 0.12, 0.26, 0.02, 0, 0, -s * 0.35); }
  const ring = on('steam', m.spine, 0, 0.06, 0); mk(ring, new THREE.TorusGeometry(0.34, 0.085, 14, 36), mat('#ffffff', 0.5), 0, 0, 0, Math.PI / 2); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.78, t = mk(ring, new THREE.TorusGeometry(0.34, 0.09, 14, 10, 0.5), mat('#ff6fa8', 0.5), 0, 0, 0, Math.PI / 2, 0, a); void t; }
  const prop = on('steam', m.shade, 0, 0.3, 0), blades = grp(prop); mk(prop, cy(0.025, 0.025, 0.14, 8), steel(), 0, -0.04, 0); for (let i = 0; i < 3; i++) { const b = grp(blades); b.rotation.y = i / 3 * TAU; mk(b, rb(0.5, 0.02, 0.13, 0.01), mat('#fff6e0', 0.4), 0.27, 0.02, 0, 0.35); } mk(blades, sp(0.05, 12, 8), glow('#ff9ac0'), 0, 0.04, 0);
  // Turbo: a wind-up key, goggles, a spinning ring and wheels on the heels
  const key = on('turbo', m.spine, 0, 0.2, -0.32), kk = grp(key); mk(key, cy(0.045, 0.045, 0.16, 14), steel('#8f98a3'), 0, 0, 0.02, Math.PI / 2); for (const s of [-1, 1]) mk(kk, tor(0.12, 0.036), steel('#ffd98a'), s * 0.15, 0, -0.09); mk(kk, sp(0.05, 12, 8), steel('#ffd98a'), 0, 0, -0.09);
  const gog = on('turbo', m.head, 0, 0.62, 0); mk(gog, tor(0.33, 0.035), mat('#2b2f3a', 0.7), 0, 0, 0, Math.PI / 2 - 0.12); for (const s of [-1, 1]) { mk(gog, tor(0.095, 0.03), steel('#ffd98a'), s * 0.12, -0.0, 0.31, 0, s * 0.3, 0); mk(gog, cy(0.09, 0.09, 0.03, 20), glow('#4fd8ff'), s * 0.12, 0, 0.31, Math.PI / 2, 0, -s * 0.3, false); }
  const gyro = on('turbo', m.spine, 0, 0.1, 0), gy = grp(gyro); mk(gy, tor(0.4, 0.022), glow('#ffe14a'), 0, 0, 0, Math.PI / 2, 0, 0, false); for (let i = 0; i < 6; i++) mk(gy, new THREE.ConeGeometry(0.03, 0.1, 5), glow('#ffffff'), Math.sin(i / 6 * TAU) * 0.4, 0, Math.cos(i / 6 * TAU) * 0.4, Math.PI / 2, 0, -i / 6 * TAU, false);
  for (const i of [0, 1]) { const w = on('turbo', m.legs[i].foot, 0, -0.03, -0.14); mk(w, cy(0.085, 0.085, 0.09, 18), mat('#1c3fc4', 0.4), 0, 0, 0, 0, 0, Math.PI / 2); mk(w, cy(0.04, 0.04, 0.1, 12), steel('#ffd98a'), 0, 0, 0, 0, 0, Math.PI / 2); }
  for (const k in P) P[k].forEach((g) => { g.scale.setScalar(0.001); g.visible = false; }); return { P, blades, kk, gy };
}

export class Forms {
  constructor(p) { this.p = p; this.g = p.g; this.id = null; this.t = 0; this.mt = 0; this.k = { iron: 0, steam: 0, turbo: 0 }; Object.assign(this, parts(p.m)); this.base = {}; for (const q in p.m.mats) { const M = p.m.mats[q]; this.base[q] = [M.color.clone(), M.metalness, M.roughness]; } this.bulb = p.m.bulbM.emissive.clone(); this.lit = p.m.light.color.clone(); this.size = 1; this.fuel = 0; this.step = 0; this.off = 0; }
  list() { const c = this.g.save.cores; return Object.keys(FORMS).filter((k) => c[FORMS[k].from]); }
  get long() { return 14 + 4 * (this.g.save.skill?.form || 0); }
  /** Light gathers in the filament from everything good Filo does. */
  gain(n) { const s = this.g.save; if (this.id || !this.list().length) return; const o = s.power || 0; s.power = Math.min(1, o + n * (1 + (s.skill?.fill || 0) * 0.35)); if (o < 1 && s.power >= 1) { this.g.sound.sfx('full'); this.g.fx.ring(this.p.pos.x, this.p.pos.y, this.p.pos.z, 3, '#ffd257', 0.6); this.g.ui.tip('Your filament is full!', `Press ${this.g.input.key('form')} to change form`); } }
  press(pick) {
    const { g, p } = this, L = this.list(); if (!L.length || p.napping || g.frozen || this.mt > 0) return; if (pick && !L.includes(pick)) return; if (p.cannon || p.shotT || p.hang || p.rail || p.swing || p.zip) return;
    if (this.id) { const n = pick || L[(L.indexOf(this.id) + 1) % L.length]; if (n !== this.id) this.start(n, true); return; } if ((g.save.power || 0) < 1) { g.sound.sfx('nope'); g.ui.toast('Your filament is not full yet. Collect bolts, dig and repair machines'); return; } this.start(pick || (L.includes(g.save.form) ? g.save.form : L[L.length - 1]), false);
  }
  start(id, swap) {
    const { g, p } = this, F = FORMS[id]; if (p.held) { p.held.drop(p); p.held = null; } this.id = p.form = id; g.save.form = id; if (!swap) { this.t = this.long; g.save.power = 0; } this.mt = swap ? 0.42 : 0.8; this.m0 = this.mt; this.fuel = 1.9; Object.assign(p, { atk: null, whirl: 0, charge: 0, rolling: false, dash: 0, slam: 0, gliding: false, flip: 0, whole: -9, skid: 0 }); p.vel.set(0, 0, 0); p.inv = Math.max(p.inv, 5.2); g.sound.sfx('morph', id === 'iron' ? 0.7 : id === 'steam' ? 1.1 : 1.35); g.shake(0.3); g.cam.zoom = 5.4; const q = p.mid(T1); g.fx.burst(q, 34, [F.color, '#ffffff', '#ffe9b0'], 9, { g: 2 }); g.fx.ring(p.pos.x, p.pos.y, p.pos.z, 6, F.color, 0.8); for (const e of g.world.enemies) if (dist2(e.pos, p.pos) < 6 && !e.ko) e.hit(1, p.pos, 'bowl'); g.met('f_' + id); g.ui.power(true);
  }
  end(quiet) { const { g, p } = this; if (!this.id) return; this.id = p.form = null; this.t = 0; this.mt = 0; g.cam.zoom = 0; if (!quiet) { p.inv = Math.max(p.inv > 5 ? 0 : p.inv, 0.8); g.sound.sfx('unmorph'); g.fx.steam?.(p.pos.x, p.pos.y + 0.8, p.pos.z, 14, '#ffffff', 2, 1.2); p.squash = 1.3; } g.ui?.power(true); }
  /** A hit in iron form costs time instead of light. */
  shrug() { const { g, p } = this; if (g.time - (this.sh || 0) < 0.5) return; this.sh = g.time; this.t -= 1.6; g.sound.sfx('clank'); g.shake(0.25); g.fx.burst(p.mid(T1), 12, ['#ffffff', '#ffb066'], 7); }
  update(dt) {
    const { g, p } = this, m = p.m, id = this.id; g.time; if (id && this.mt <= 0 && !g.frozen) { this.t -= dt; if (this.t <= 0) this.end(); }
    if (this.mt > 0) { this.mt -= dt; const u = 1 - this.mt / this.m0, F = FORMS[id], a = u * 22; for (let i = 0; i < 2; i++) { const an = a + i * Math.PI, r = lerp(2.4, 0.4, u); g.fx.spawn(p.pos.x + Math.sin(an) * r, p.pos.y + 0.2 + u * 1.8, p.pos.z + Math.cos(an) * r, 0, 1.5, 0, 0.5, 0.26, i ? '#ffffff' : F.color); } if (this.mt <= 0) { this.mt = 0; g.cam.zoom = 0; p.inv = 0.6; const q = p.mid(T1); g.fx.burst(q, 26, [F.color, '#ffffff'], 11, { g: 4 }); g.fx.ring(p.pos.x, p.pos.y, p.pos.z, 7, '#ffffff', 0.5); g.shake(0.35); g.hitStop(0.05); g.sound.sfx('morphed', id === 'iron' ? 0.6 : id === 'steam' ? 1 : 1.4); if (id === 'iron') g.sound.sfx('slam'); } }
    // Parts pop on with a little bounce, colours follow
    let any = false; for (const k in this.k) { const goal = k === id && (this.mt <= 0 || this.mt < this.m0 * 0.55) ? 1 : 0, o = this.k[k]; this.k[k] = goal ? Math.min(1, o + dt * 3.4) : Math.max(0, o - dt * 5); if (o !== this.k[k] || !this.done) { const q = this.k[k], s = q === 0 ? 0.001 : goal ? 1 + Math.sin(q * Math.PI * 1.5) * (1 - q) * 0.9 * q - (1 - q) ** 3 : q; this.P[k].forEach((b) => { b.scale.setScalar(Math.max(0.001, s)); b.visible = q > 0; }); any = true; } } this.done = true;
    const Lk = id && LOOK[id], goalS = Lk ? Lk.size : 1; this.size = damp(this.size, goalS, 9, dt); m.tilt.scale.setScalar(this.size); if (any || this.tint > 0.002 || id) { const k = 1 - Math.exp(-9 * dt); let left = 0; for (const q in m.mats) { const M = m.mats[q], B = this.base[q], to = Lk?.[q]; C1.copy(B[0]); if (to) C1.set(to[0]); M.color.lerp(C1, k); M.metalness = lerp(M.metalness, to ? to[1] : B[1], k); M.roughness = lerp(M.roughness, to ? to[2] : B[2], k); left += Math.abs(M.color.r - C1.r) + Math.abs(M.color.g - C1.g) + Math.abs(M.color.b - C1.b); } C1.copy(this.bulb); if (Lk) C1.set(Lk.bulb); m.bulbM.emissive.lerp(C1, k); C1.copy(this.lit); if (Lk) C1.set(Lk.light || Lk.bulb); m.light.color.lerp(C1, k); this.tint = left; }
    if (!id || this.mt > 0) return; const v = p.vel, sp0 = Math.hypot(v.x, v.z);
    if (this.t < 3 && (this.t * 2 | 0) !== ((this.t + dt) * 2 | 0)) g.sound.sfx('detect', 0.4);
    if (id === 'iron') { if (p.grounded && p.moving && g.world.dig && (this.step -= dt) < 0 && !p.atk) { this.step = 0.16; if (g.world.dig.punch(p, 3, true)) { v.x += Math.sin(p.yaw) * 2; v.z += Math.cos(p.yaw) * 2; } } if (sp0 > 6) g.world.ramAt(p, 1.5); }
    else if (id === 'steam') { if (p.grounded || p.swim) this.fuel = 1.9; this.blades.rotation.y += dt * (p.grounded ? 9 : 34); if (Math.random() < (p.puffing ? 0.9 : 0.22)) { const s = Math.random() < 0.5 ? -1 : 1, sy = Math.sin(p.yaw), cyw = Math.cos(p.yaw); g.fx.spawn(p.pos.x - sy * 0.4 + cyw * s * 0.2, p.pos.y + (p.puffing ? 0.35 : 0.9), p.pos.z - cyw * 0.4 - sy * s * 0.2, rand(-0.6, 0.6), p.puffing ? -5 : 1.2, rand(-0.6, 0.6), 0.8, 0.22, '#ffffff', { end: 0.9, a: 0.6, drag: 1.5 }); } }
    else { this.kk.rotation.z -= dt * (4 + sp0); this.gy.rotation.y += dt * (6 + sp0 * 1.6); this.gy.rotation.x = Math.sin(g.time * 7) * 0.22; if (sp0 > 11) { if (Math.random() < 0.8) g.fx.spawn(p.pos.x + rand(-0.4, 0.4), p.pos.y + rand(0.1, 1.5), p.pos.z + rand(-0.4, 0.4), -v.x * 0.1, rand(-0.5, 0.5), -v.z * 0.1, 0.35, 0.2, Math.random() < 0.5 ? '#7ff5ff' : '#ffe14a'); if ((this.step -= dt) < 0) { this.step = 0.6; p.rammed = new Set(); } g.world.ramAt(p, 1.4, 2); } }
  }
}
