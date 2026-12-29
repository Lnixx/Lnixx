// Everything you hear is a sound of the world: wind, water, footsteps, knocks,
// creaks, thunder, and machines chattering. There is no music, no singing and
// no instrument anywhere in the game, and rewards never play a tune.
import { clamp, rand, pick } from './util.js';

const VOW = { a: [[800, 1], [1150, 0.6], [2900, 0.22]], o: [[450, 1], [800, 0.5], [2830, 0.1]], u: [[325, 1], [700, 0.3], [2530, 0.06]], e: [[400, 1], [1700, 0.4], [2600, 0.22]], i: [[290, 1], [2100, 0.35], [2900, 0.22]], m: [[250, 1], [1100, 0.08], [2200, 0.03]] };
// How each place sounds. Beds always run; events happen by chance, so many a minute.
const PLACE = {
  town: { wind: 0.5, tone: 380, grass: 0.55, sea: 0.5, ev: { chat: 9, crackle: 10, creak: 3, gust: 4 } },
  ferro: { wind: 0.85, tone: 560, grass: 0.12, sand: 0.5, sea: 0.2, ev: { pebbles: 7, iron: 5, gust: 7 } },
  litmus: { wind: 0.3, tone: 300, grass: 0.35, sea: 0.7, fizz: 0.5, ev: { bubble: 34, drip: 16, gust: 2 } },
  gear: { wind: 0.4, tone: 450, grass: 0.3, sea: 0.25, ev: { paper: 9, clock: 7, creak: 5, ratchet: 4 } },
  tower: { wind: 1.1, tone: 700, grass: 0.1, sea: 0.4, rumble: 0.5, ev: { thunder: 4, crackle: 14, iron: 3, gust: 8 } },
  boss: { wind: 0.7, tone: 260, rumble: 1, ev: { thunder: 3, iron: 8, crackle: 8 } },
  storm: { wind: 1.6, tone: 620, grass: 0.3, rain: 1, rumble: 0.9, ev: { thunder: 16, gust: 14 } },
  finale: { wind: 0.35, tone: 340, grass: 0.5, sea: 0.6, ev: { chat: 16, crackle: 8, gust: 3 } },
  ride: { wind: 1.35, tone: 620, rumble: 1.1, ev: { pebbles: 9, creak: 9, iron: 5 } },
  cave: { wind: 0.22, tone: 170, rumble: 0.3, ev: { drip: 22, pebbles: 4, creak: 2 } },
  hush: { wind: 0.18, tone: 300, ev: {} },
};

export class Sound {
  constructor() { this.vVoice = 0.75; this.vFx = 0.8; this.place = null; this.want = null; this.duck = 1; this.water = 0; this.high = 0; this.life = 1; this.ear = { x: 0, y: 0, z: 0, yaw: 0 }; this.spots = []; }
  /** Must run inside a click or key press. */
  start() {
    if (this.ctx) { this.ctx.resume?.().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      const c = this.ctx = new AC(), sr = c.sampleRate, buf = (sec, f) => { const b = c.createBuffer(1, sr * sec | 0, sr), d = b.getChannelData(0); f(d); let dc = 0, e = 0; for (const x of d) dc += x; dc /= d.length; let hp = 0; for (let i = 0; i < d.length; i++) { hp += (d[i] - dc - hp) * 0.008; d[i] -= dc + hp; e += d[i] * d[i]; } e = 0.25 / Math.sqrt(e / d.length); for (let i = 0; i < d.length; i++) d[i] *= e; const m = Math.min(4000, d.length >> 2); for (let i = 0; i < m; i++) { const k = i / m; d[i] = d[i] * Math.sqrt(k) + d[d.length - m + i] * Math.sqrt(1 - k); } return b; };
      this.noise = buf(1.5, (d) => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
      this.pink = buf(5, (d) => { let a = 0, b = 0, e = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; a = 0.99765 * a + w * 0.099; b = 0.963 * b + w * 0.2965; e = 0.57 * e + w * 1.0527; d[i] = (a + b + e + w * 0.1848) * 0.16; } });
      this.brown = buf(6, (d) => { let a = 0; for (let i = 0; i < d.length; i++) { a = (a + (Math.random() * 2 - 1) * 0.03) / 1.003; d[i] = a * 2.6; } });
      const comp = this.master = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; const lim = c.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.12; const trim = c.createGain(); trim.gain.value = 0.62; comp.connect(lim).connect(trim).connect(c.destination); this.out = trim;
      const ir = c.createBuffer(2, sr * 2 | 0, sr); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; lp += (Math.random() * 2 - 1 - lp) * (0.1 + 0.5 * Math.exp(-t * 3)); d[i] = lp * Math.exp(-t * 3.4) * Math.min(1, (2 - t) * 4); } }
      const rv = this.rv = c.createConvolver(); rv.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.5; rv.connect(rg).connect(comp); const send = (n, k) => { const g = c.createGain(); g.gain.value = k; n.connect(g).connect(rv); };
      this.bus = c.createGain(); this.bus.gain.value = 0; this.bus.connect(comp); send(this.bus, 0.22); this.fx = c.createGain(); this.fx.connect(comp); send(this.fx, 0.13);
      // Beds that never stop, only swell and fade
      const bed = (b, o = {}) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; if (o.rate) s.playbackRate.value = o.rate; let n = s; const F = []; for (const [type, f, q] of o.f || []) { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q || 0.7; n.connect(x); n = x; F.push(x); } const g = c.createGain(); g.gain.value = 0; let e = n; if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = o.pan; n.connect(p); e = p; } e.connect(g).connect(this.bus); s.start(0, Math.random() * b.duration); return { g: g.gain, F }; };
      this.beds = { windL: bed(this.pink, { f: [['bandpass', 400, 0.9], ['lowpass', 1500]], pan: -0.7 }), windR: bed(this.pink, { f: [['bandpass', 460, 0.9], ['lowpass', 1500]], pan: 0.7, rate: 0.93 }), low: bed(this.brown, { f: [['lowpass', 260]] }), grass: bed(this.noise, { f: [['highpass', 2600], ['lowpass', 7500]], rate: 0.8 }), sea: bed(this.brown, { f: [['lowpass', 900]], rate: 1.3 }), foam: bed(this.pink, { f: [['bandpass', 2400, 0.4]] }), brook: bed(this.pink, { f: [['bandpass', 1300, 0.8]], rate: 1.6 }), sand: bed(this.noise, { f: [['bandpass', 5200, 0.8]], rate: 0.6 }), fizz: bed(this.noise, { f: [['highpass', 6000]], rate: 1.2 }), rain: bed(this.noise, { f: [['highpass', 1400], ['lowpass', 8000]] }), rumble: bed(this.brown, { f: [['lowpass', 75]], rate: 0.7 }) };
      this.t = 0; this.gust = 0.5; this.gT = 0.5; this.wave = 0; this.volumes(); c.resume?.().catch(() => {}); if (this.want) this.play(this.want);
    } catch { this.ctx = null; }
  }
  volumes() { if (!this.ctx) return; const t = this.ctx.currentTime; this.bus.gain.setTargetAtTime(this.vVoice * 1.25 * this.duck, t, 0.25); this.fx.gain.setTargetAtTime(this.vFx, t, 0.05); }
  setDuck(d) { d = Math.max(d, 0.55); if (d !== this.duck) { this.duck = d; this.volumes(); } }
  /** Changes the place you hear. */
  play(name) { this.want = name; this.place = name; }

  /** Called every frame: moves the air, the water and the small things that happen. */
  update(dt = 1 / 60) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const P = PLACE[this.place] || PLACE.hush; this.t += dt;
    for (const k in P.ev) if (Math.random() < P.ev[k] / 60 * dt * (k === 'chat' ? this.life : 1)) this.event(k);
    for (const s of this.spots) { s.t = (s.t ?? Math.random() * s.every) - dt; if (s.t < 0) { s.t = s.every * rand(0.8, 1.25); const d = Math.hypot(s.pos.x - this.ear.x, s.pos.y - this.ear.y, s.pos.z - this.ear.z); if (d < s.r) this.event(s.kind, s.pos, (1 - d / s.r) ** 1.5); } }
    this.k = (this.k || 0) - dt; if (this.k > 0) return; this.k = 0.1; const t = c.currentTime, B = this.beds, set = (p, v, s = 0.35) => p.setTargetAtTime(v, t, s);
    // gusts wander between calm and strong; waves roll in and drag back
    if (Math.random() < 0.02) this.gT = Math.random(); this.gust += (this.gT - this.gust) * 0.045; const w = (P.wind || 0) * (0.45 + this.gust * 0.9) * (1 + this.high * 0.6), f = (P.tone || 400) * (0.7 + this.gust * 0.8); this.wave += 0.1 / 8.5; const wv = Math.max(0, Math.sin(this.wave * Math.PI * 2)) ** 1.6, sea = P.sea || 0, wt = this.water;
    set(B.windL.g, w * 0.55); set(B.windR.g, w * 0.55 * (0.7 + 0.5 * Math.sin(this.t * 0.31))); set(B.windL.F[0].frequency, f, 0.8); set(B.windR.F[0].frequency, f * (1.1 + 0.2 * Math.sin(this.t * 0.23)), 0.8); set(B.low.g, w * 0.16); set(B.grass.g, (P.grass || 0) * (0.02 + this.gust ** 2 * 0.13)); set(B.sand.g, (P.sand || 0) * this.gust ** 2 * 0.2); set(B.sea.g, sea * (0.05 + 0.24 * wv) * (0.3 + wt)); set(B.foam.g, sea * (0.02 + 0.22 * wv * wv) * (0.25 + wt)); set(B.brook.g, wt * 0.3 * (0.8 + Math.random() * 0.4), 0.12); set(B.brook.F[0].frequency, 900 + Math.random() * 900, 0.12); set(B.fizz.g, (P.fizz || 0) * 0.03 * (0.5 + Math.random())); set(B.rain.g, (P.rain || 0) * 0.26); set(B.rumble.g, (P.rumble || 0) * (0.3 + 0.16 * Math.sin(this.t * 0.7)));
    if (wt > 0.25 && Math.random() < wt * 0.25) this.drop(rand(500, 1300), 0.03 + wt * 0.05, rand(-0.6, 0.6));
  }
  /** Something happening nearby, or at a spot in the world. */
  event(k, pos, g = rand(0.35, 0.9)) {
    let pan = rand(-0.8, 0.8); if (pos) { const a = Math.atan2(pos.x - this.ear.x, pos.z - this.ear.z) - this.ear.yaw; pan = clamp(-Math.sin(a) * 0.8, -0.8, 0.8); } const o = { pan, out: this.bus };
    ({
      gust: () => { this.gT = 1; }, chat: () => { const p = rand(150, 420), n = 2 + Math.random() * 4 | 0; for (let i = 0; i < n; i++) this.syl(p * rand(0.85, 1.2), p * rand(0.8, 1.15), rand(0.08, 0.14), pick(['a', 'o', 'e']), pick(['a', 'i', 'o', 'm']), 0.05 * g, i * rand(0.12, 0.17), 0, o); },
      crackle: () => { for (let i = 0; i < 5; i++) this.puff(1, 0.012, 5200, 3200, 0.1 * g, Math.random() * 0.25, 3, o); }, creak: () => this.creak(rand(34, 52), rand(0.4, 0.9), 0.16 * g, [520, 1130, 1900], o), iron: () => { this.creak(rand(24, 38), rand(0.7, 1.3), 0.12 * g, [340, 870, 2150], o); this.knock([410, 1090, 2330], 22, 0.14 * g, 0.5, o); },
      pebbles: () => { let t = 0; for (let i = 0; i < 7; i++) { this.knock([rand(1200, 2600), rand(2800, 4200)], 7, 0.22 * g * (1 - i / 9), t, o); t += rand(0.04, 0.16) * (1 + i * 0.12); } }, bubble: () => { const n = 1 + Math.random() * 4 | 0; for (let i = 0; i < n; i++) this.drop(rand(300, 760), 0.12 * g, pan, i * rand(0.07, 0.13), this.bus); }, drip: () => this.drop(rand(900, 1700), 0.13 * g, pan, 0, this.bus),
      paper: () => { let t = 0; for (let i = 0; i < 6; i++) { this.puff(1, rand(0.03, 0.09), rand(2500, 4500), rand(2000, 5500), 0.13 * g, t, 1.4, o); t += rand(0.04, 0.11); } }, clock: () => { for (let i = 0; i < 6; i++) this.knock([rand(2300, 2700), 3900], 9, 0.1 * g, i * 0.5 + rand(0.02), o); }, ratchet: () => { for (let i = 0; i < 8; i++) this.knock([1700, 3100], 6, 0.1 * g, i * rand(0.045, 0.055), o); },
      thunder: () => { this.onStrike?.(g); setTimeout(() => this.thunder(g, pan), 200 + (1 - g) * 1800); }, mill: () => this.puff(1, 0.7, 260, 520, 0.16 * g, 0, 0.8, o), hiss: () => this.puff(1, 0.8, 3200, 4200, 0.08 * g, 0, 0.7, o), cog: () => this.knock([rand(620, 700), 1480, 2600], 8, 0.16 * g, 0, o),
    }[k] || (() => {}))();
  }

  // --------------------------------------------------------- small makers
  to(out, pan) { const c = this.ctx, g = c.createGain(); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(out || this.fx); } else g.connect(out || this.fx); return g; }
  /** Two hard things touching. `F` are the pitches the object rattles at, never in tune. */
  knock(F, q, vol, at = 0, o = {}) { const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime + at, out = this.to(o.out, o.pan), n = c.createBufferSource(), e = c.createGain(); n.buffer = this.noise; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(1, t + 0.0012); e.gain.exponentialRampToValueAtTime(0.001, t + 0.016); n.connect(e); F.forEach((f, i) => { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f * rand(0.95, 1.06); b.Q.value = q; const g = c.createGain(); g.gain.value = vol * Math.sqrt(q) * (i ? 0.75 : 1); e.connect(b).connect(g).connect(out); }); n.start(t, Math.random()); n.stop(t + 0.5); }
  /** Air: "shh", "fff", whoosh, cloth and sand. */
  puff(amt, dur, f1, f2, vol = 0.3, at = 0, q = 1.2, o = {}) { const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime + at, n = c.createBufferSource(); n.buffer = this.noise; n.loop = true; const b = c.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f1, t); b.frequency.exponentialRampToValueAtTime(f2, t + dur); const g = this.to(o.out, o.pan); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * amt, t + dur * 0.25); g.gain.linearRampToValueAtTime(0, t + dur); n.connect(b).connect(g); n.start(t, Math.random()); n.stop(t + dur + 0.02); }
  /** A falling drop or a bubble: a tiny pocket of air closing up. */
  drop(f, vol, pan = 0, at = 0, out) { const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime + at, o = c.createOscillator(), g = this.to(out || this.bus, pan); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * rand(1.5, 2.3), t + 0.055); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.07); o.connect(g); o.start(t); o.stop(t + 0.09); }
  /** Wood or iron under strain: it sticks and slips many times a second. */
  creak(f, dur, vol, F, o = {}) { const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime, s = c.createOscillator(), g = this.to(o.out, o.pan); s.type = 'sawtooth'; s.frequency.setValueAtTime(f, t); for (let i = 1; i < 7; i++) s.frequency.linearRampToValueAtTime(f * rand(0.7, 1.7), t + dur * i / 6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.3); g.gain.linearRampToValueAtTime(0, t + dur); for (const q of F) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = q; b.Q.value = 9; s.connect(b).connect(g); } s.start(t); s.stop(t + dur + 0.02); }
  /** Low weight: a stone door, a slam, a far-off strike of lightning. */
  thud(f, dur, vol, at = 0, o = {}) { const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime + at, n = c.createBufferSource(), b = c.createBiquadFilter(), g = this.to(o.out, o.pan); n.buffer = this.brown; b.type = 'lowpass'; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(40, f * 0.3), t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 1.6, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + dur); n.connect(b).connect(g); n.start(t, Math.random() * 4); n.stop(t + dur + 0.02); }
  thunder(g = 1, pan = 0) { const o = { out: this.bus, pan }; if (g > 0.6) this.puff(1, 0.18, 2600, 700, 0.3 * g, 0, 0.6, o); let t = rand(0.05, 0.3); for (let i = 0; i < 5; i++) { this.thud(rand(140, 420), rand(0.9, 2.2), g * rand(0.35, 0.8) * (1 - i * 0.13), t, o); t += rand(0.12, 0.6); } }

  chain(vow, dest, t, glideTo, dur) { // the shape of a mouth
    const c = this.ctx, i = c.createGain(); VOW[vow].forEach(([f, g], k) => { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); if (glideTo) b.frequency.linearRampToValueAtTime(VOW[glideTo][k][0], t + dur); b.Q.value = 5 + k * 3; const a = c.createGain(); a.gain.value = g * (k ? 2.2 : 2.6); i.connect(b).connect(a).connect(dest); }); return i;
  }
  /** One spoken syllable sliding between two pitches and two vowels. */
  syl(f1, f2, dur, v1 = 'u', v2 = 'a', vol = 0.4, at = 0, noise = 0, o = {}) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime + at, g = this.to(o.out, o.pan); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.018, dur * 0.2)); g.gain.linearRampToValueAtTime(vol * 0.6, t + dur * 0.6); g.gain.linearRampToValueAtTime(0, t + dur);
    const f0 = this.chain(v1, g, t, v2, dur); const s = c.createOscillator(); s.type = 'sawtooth'; s.frequency.setValueAtTime(f1, t); s.frequency.exponentialRampToValueAtTime(f2, t + dur); const og = c.createGain(); og.gain.value = 0.7; s.connect(og).connect(f0); s.start(t); s.stop(t + dur + 0.02); if (noise) this.puff(noise, dur, 1800, 3000, vol, at);
  }
  babble(pitch = 200, k = 1) { this.syl(pitch * rand(0.88, 1.2), pitch * rand(0.85, 1.15), rand(0.07, 0.12), pick(['a', 'o', 'e', 'u']), pick(['a', 'i', 'o', 'm']), 0.26 * k); }
  /** A few happy machines calling out at once, each in its own voice. */
  cheer(n = 6, k = 1) { for (let i = 0; i < n; i++) { const p = rand(170, 460); this.syl(p, p * rand(1.15, 1.5), rand(0.16, 0.34), pick(['e', 'a', 'o']), pick(['a', 'i']), 0.13 * k, rand(0.02, 0.4), 0, { pan: rand(-0.7, 0.7) }); } }

  /** What is under Filo's feet: grass, dirt, metal or water. */
  foot(on, k = 1) { if (!this.ctx) return; const v = rand(0.75, 1.15) * k; ({ grass: () => { this.puff(1, 0.075, rand(2400, 3400), 1500, 0.11 * v, 0, 0.8); this.thud(230, 0.07, 0.2 * v); }, dirt: () => { this.puff(1, 0.05, rand(1100, 1600), 650, 0.17 * v, 0, 0.8); this.thud(260, 0.08, 0.3 * v); this.knock([rand(1900, 3100)], 5, 0.07 * v, rand(0.01, 0.03)); }, metal: () => { this.knock([rand(340, 400), 930, 2150], 11, 0.16 * v); this.thud(300, 0.06, 0.18 * v); }, water: () => { this.puff(1, 0.16, 1300, 600, 0.22 * v, 0, 0.8); this.drop(rand(500, 900), 0.12 * v, 0, 0.04, this.fx); } }[on] || (() => {}))(); }

  sfx(n, p = 1) {
    if (!this.ctx) return; const s = this, m = (q) => q.forEach(([F, k, v, t]) => s.knock(F, k, v, t));
    ({
      clack: () => { m([[[430, 980, 1700], 5, 0.16 * p, 0], [[380, 900], 5, 0.12 * p, 0.045]]); s.thud(170, 0.07, 0.22 * p); },
      snap: () => { m([[[2600, 4100, 6200], 9, 0.3 * p, 0], [[1900, 3300], 9, 0.24 * p, 0.07]]); s.puff(0.12, 0.2, 5200, 2400, 0.2, 0, 1.5); },
      jump: () => { s.syl(210, 400, 0.13, 'u', 'a', 0.22); s.puff(0.6, 0.12, 700, 1500, 0.2); }, jump2: () => { s.syl(300, 560, 0.15, 'u', 'i', 0.2); s.puff(0.8, 0.2, 900, 2400, 0.26); }, land: () => { s.thud(330, 0.13, 0.55); s.puff(0.6, 0.09, 1400, 600, 0.2); }, step: () => s.foot('dirt'),
      spin: () => { s.puff(0.9, 0.2, 700 * p, 2800 * p, 0.42); s.syl(240 * p, 350 * p, 0.11, 'u', 'e', 0.14); }, spin3: () => { s.puff(1, 0.34, 500, 3400, 0.5); s.syl(200, 480, 0.24, 'o', 'a', 0.26); }, whirl: () => { for (let i = 0; i < 4; i++) s.puff(0.9, 0.22, 600, 2600, 0.4, i * 0.15); s.syl(230, 420, 0.4, 'o', 'e', 0.2); }, skid: () => s.puff(0.8, 0.24, 3000, 1300, 0.3, 0, 2.2), grab: () => { m([[[900, 2100], 6, 0.3, 0]]); s.syl(170, 280, 0.1, 'm', 'o', 0.24); },
      glim: () => { for (let i = 0; i < 3; i++) s.puff(1, 0.02, 5600, 4200, 0.12 * p, i * 0.09, 4); s.syl(520, 640, 0.12, 'u', 'i', 0.05 * p); }, huh: () => s.syl(240, 420, 0.16, 'm', 'a', 0.3), crunch: () => { s.puff(1, 0.09, 1900, 500, 0.5, 0, 2); m([[[480, 1270, 2900], 9, 0.5, 0], [[760, 1900], 7, 0.3, 0.05]]); s.thud(420, 0.2, 0.7); }, crack: () => { m([[[700, 1600, 3100], 5, 0.5, 0], [[520, 1250], 5, 0.35, 0.06]]); s.puff(0.9, 0.09, 1500, 700, 0.4, 0.05, 2); }, dash: () => s.puff(1, 0.28, 2600, 600, 0.42), slam: () => { s.thud(520, 0.45, 1); s.puff(0.8, 0.25, 900, 300, 0.4, 0, 0.7); }, glide: () => s.puff(0.7, 0.4, 500, 1100, 0.35),
      bolt: () => m([[[rand(3300, 4300), rand(5200, 6600), 7900], 26, 0.13, 0], [[rand(2600, 3400), 6100], 18, 0.06, 0.055]]), hurt: () => { s.syl(400, 200, 0.24, 'a', 'o', 0.34); s.knock([620, 1450], 8, 0.35); }, pop: () => { s.drop(420, 0.4, 0, 0, s.fx); s.puff(1, 0.03, 1500, 900, 0.3); }, fix: () => { m([[[1500, 3300], 9, 0.25, 0], [[1300, 2900], 9, 0.22, 0.09]]); for (let i = 0; i < 4; i++) s.puff(1, 0.014, 5400, 3600, 0.2, 0.16 + i * 0.035, 3); s.syl(260, 390, 0.18, 'o', 'a', 0.22, 0.2); },
      get: () => { s.puff(1, 0.5, 400, 3800, 0.3, 0, 0.8); for (let i = 0; i < 9; i++) s.puff(1, 0.014, rand(3500, 6500), 3600, 0.22, 0.25 + Math.random() * 0.5, 3); s.thud(300, 0.4, 0.5, 0.3); s.cheer(6); }, plug: () => { s.puff(0.8, 0.04, 3500, 2500, 0.4, 0, 3); m([[[820, 2050], 9, 0.45, 0.02]]); },
      spring: () => { s.creak(70, 0.22, 0.5, [600, 1500, 2700]); s.puff(0.9, 0.35, 500, 2200, 0.35); }, charge: () => s.creak(28 + p * 40, 0.14, 0.24, [420 + p * 300, 1300 + p * 700]), zap: () => { for (let i = 0; i < 7; i++) s.puff(1, 0.02, rand(2500, 5500), 1800, 0.4, i * 0.022, 3); s.thud(700, 0.12, 0.4); }, throw: () => s.puff(0.8, 0.2, 800, 2300, 0.4),
      fizz: () => { for (let i = 0; i < 8; i++) { s.puff(0.7, 0.13, 4200, 6000, 0.2, i * 0.06, 2); s.drop(rand(500, 1200), 0.09, rand(-0.4, 0.4), i * 0.07, s.fx); } }, splash: () => { s.puff(1, 0.35, 1400, 500, 0.5, 0, 0.7); for (let i = 0; i < 6; i++) s.drop(rand(400, 1100), 0.14, rand(-0.4, 0.4), 0.08 + i * 0.05, s.fx); }, magnet: () => { s.creak(46, 0.3, 0.3, [300, 760]); s.knock([700, 1900], 10, 0.3, 0.12); }, clank: () => m([[[430, 1170, 2510, 4100], 16, 0.42, 0]]), nope: () => { m([[[260, 610], 6, 0.5, 0], [[230, 560], 6, 0.45, 0.13]]); },
      door: () => { s.creak(26, 1.1, 0.5, [190, 430, 900]); s.thud(200, 1.1, 0.8); s.knock([240, 700, 1500], 9, 0.6, 1.0); }, boom: () => { s.thud(600, 0.9, 1.3); s.puff(1, 0.4, 1200, 200, 0.5, 0, 0.6); }, warn: () => { m([[[1150, 2600], 8, 0.35, 0], [[1150, 2600], 8, 0.35, 0.12]]); }, dodge: () => { s.puff(1, 0.32, 3600, 700, 0.42, 0, 1); s.syl(420, 640, 0.2, 'u', 'i', 0.18); }, click: () => m([[[2100, 4300], 7, 0.16, 0]]),
      dig: () => { s.thud(rand(260, 420), 0.32, 0.75 * p); s.puff(1, 0.24, 1500, 380, 0.42 * p, 0, 0.7); for (let i = 0; i < 6; i++) s.knock([rand(700, 1700), rand(1900, 3200)], 6, 0.2 * p, 0.05 + Math.random() * 0.34); }, rip: () => { s.creak(44, 0.24, 0.4, [240, 620, 1300]); s.thud(330, 0.4, 0.8, 0.14); s.puff(1, 0.3, 700, 1700, 0.4, 0.14, 0.7); s.syl(170, 300, 0.26, 'u', 'a', 0.3); }, ore: () => { for (let i = 0; i < 7; i++) s.knock([rand(2400, 4200), rand(5200, 7600)], 30, 0.14, i * 0.035); s.thud(420, 0.2, 0.5); }, find: () => { s.puff(1, 0.4, 900, 4200, 0.25, 0, 0.8); s.syl(260, 520, 0.24, 'o', 'a', 0.3); }, detect: () => { s.knock([2300, 3700], 14, 0.05 + 0.1 * p, 0); s.puff(1, 0.01, 5200, 4200, 0.06 + 0.1 * p, 0.012, 3); },
      full: () => { s.puff(1, 0.5, 500, 3600, 0.24, 0, 0.8); s.syl(220, 470, 0.3, 'o', 'a', 0.26); }, morph: () => { s.syl(120 * p, 420 * p, 0.62, 'o', 'a', 0.5, 0, 0.2); s.puff(1, 0.7, 250, 4200, 0.45, 0, 0.7); s.thud(300, 0.7, 0.8); for (let i = 0; i < 10; i++) s.knock([rand(900, 3800), rand(2600, 6200)], 9, 0.12, i * 0.055); }, morphed: () => { s.thud(420, 0.6, 1.1); s.puff(1, 0.3, 3800, 500, 0.4, 0, 0.6); s.syl(300 * p, 180 * p, 0.3, 'a', 'o', 0.42, 0, 0.15); }, unmorph: () => { s.puff(1, 0.5, 2600, 400, 0.3, 0, 0.7); s.syl(380, 200, 0.34, 'a', 'u', 0.26); }, puff: () => s.puff(0.9, 0.22, 900, 1900, 0.16, 0, 0.7),
      nap: () => { s.syl(200, 120, 0.7, 'a', 'm', 0.3); s.puff(0.6, 0.9, 900, 300, 0.2, 0.2); }, roar: () => { s.syl(95 * p, 140 * p, 0.4, 'o', 'a', 0.55, 0, 0.3); s.syl(135 * p, 62 * p, 0.6, 'a', 'o', 0.55, 0.36, 0.3); s.thud(300, 1, 0.9); s.creak(30, 0.9, 0.3, [260, 640, 1300]); }, tick: () => m([[[2500, 4100], 10, 0.3, 0]]), go: () => { s.syl(380, 440, 0.18, 'o', 'a', 0.35); s.puff(1, 0.2, 1200, 3000, 0.3); }, steam: () => s.puff(1, 0.7, 2500, 5000, 0.35),
    }[n] || (() => {}))();
  }
}

/** Reads the story aloud with a deep voice already on the device, if there is one. */
export const teller = {
  pick() { const v = globalThis.speechSynthesis?.getVoices?.() || [], en = v.filter((x) => /^en/i.test(x.lang) && !/female|woman/i.test(x.name)); return en.find((x) => /\b(male|daniel|david|george|james|alex|fred|mark|guy|ryan|thomas|arthur|oliver|aaron|rishi|gordon|brian|matthew|liam|william|christopher|eric|roger|steffan)\b/i.test(x.name)) || null; },
  say(text, o = {}) { const v = this.pick(); if (!v) return false; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.replace(/<[^>]+>/g, '').replace(/[()]/g, '')); u.voice = v; u.lang = v.lang; u.pitch = o.pitch ?? 0.8; u.rate = o.rate ?? 0.94; u.volume = o.volume ?? 1; speechSynthesis.speak(u); return true; } catch { return false; } },
  hush() { try { speechSynthesis.cancel(); } catch { /* not on this device */ } },
};
