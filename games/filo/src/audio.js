// Everything you hear is a synthesised human-style voice: a small choir that
// sings vowels, plus mouth sounds for effects. There are no instruments.
import { clamp, rand, pick } from './util.js';

const VOW = { a: [[800, 1], [1150, 0.6], [2900, 0.22]], o: [[450, 1], [800, 0.5], [2830, 0.1]], u: [[325, 1], [700, 0.3], [2530, 0.06]], e: [[400, 1], [1700, 0.4], [2600, 0.22]], i: [[290, 1], [2100, 0.35], [2900, 0.22]], m: [[250, 1], [1100, 0.08], [2200, 0.03]] };
// Songs: chords are scale degrees per bar; melody is [degree, eighths] with null for a breath.
const SONGS = {
  town: { root: 57, scale: [0, 2, 4, 5, 7, 9, 11], bpm: 92, chords: [0, 3, 4, 0, 5, 3, 1, 4], vow: 'o', mel: [[4, 2], [5, 1], [4, 1], [2, 3], [null, 1], [3, 2], [5, 2], [4, 3], [null, 1], [4, 2], [5, 1], [7, 1], [6, 2], [4, 2], [2, 6], [null, 2], [5, 2], [7, 2], [8, 3], [7, 1], [5, 2], [3, 2], [4, 3], [null, 1], [3, 2], [2, 1], [1, 1], [3, 2], [2, 2], [1, 6], [null, 2]] },
  ferro: { root: 50, scale: [0, 1, 4, 5, 7, 8, 10], bpm: 96, chords: [0, 0, 1, 0, 3, 1, 6, 0], vow: 'a', mel: [[4, 3], [5, 1], [4, 2], [2, 2], [1, 2], [2, 1], [1, 1], [0, 4], [1, 2], [2, 2], [3, 1], [2, 1], [1, 2], [0, 6], [null, 2], [7, 3], [8, 1], [7, 2], [5, 2], [4, 3], [5, 1], [4, 2], [2, 2], [3, 2], [2, 1], [1, 1], [2, 2], [1, 2], [0, 6], [null, 2]] },
  litmus: { root: 60, scale: [0, 2, 4, 6, 7, 9, 11], bpm: 80, chords: [0, 1, 0, 4, 5, 1, 2, 0], vow: 'u', mel: [[7, 4], [6, 2], [4, 2], [5, 6], [null, 2], [4, 2], [6, 2], [7, 2], [9, 2], [8, 6], [null, 2], [9, 3], [8, 1], [7, 4], [5, 4], [3, 2], [5, 2], [6, 4], [4, 4], [4, 6], [null, 2]] },
  gear: { root: 55, scale: [0, 2, 4, 5, 7, 9, 10], bpm: 116, chords: [0, 6, 3, 0, 0, 6, 3, 4], vow: 'a', mel: [[0, 1], [2, 1], [4, 2], [4, 1], [5, 1], [4, 2], [6, 2], [5, 1], [4, 1], [3, 3], [null, 1], [5, 1], [5, 1], [4, 1], [3, 1], [2, 2], [3, 2], [4, 6], [null, 2], [0, 1], [2, 1], [4, 2], [7, 2], [6, 2], [6, 1], [5, 1], [4, 1], [3, 1], [5, 3], [null, 1], [5, 2], [4, 1], [3, 1], [2, 2], [1, 2], [0, 6], [null, 2]] },
  tower: { root: 52, scale: [0, 2, 3, 5, 7, 8, 10], bpm: 84, chords: [0, 5, 3, 4, 0, 2, 5, 4], vow: 'o', mel: [[7, 4], [6, 1], [5, 1], [4, 2], [5, 6], [null, 2], [3, 2], [5, 2], [7, 2], [5, 2], [4, 6], [null, 2], [7, 3], [8, 1], [9, 4], [8, 2], [7, 2], [6, 4], [5, 2], [6, 2], [7, 2], [5, 2], [4, 6], [null, 2]] },
  boss: { root: 48, scale: [0, 2, 3, 5, 7, 8, 11], bpm: 138, chords: [0, 0, 5, 4, 0, 3, 5, 4], vow: 'a', drive: true, mel: [[7, 2], [null, 1], [7, 1], [8, 2], [7, 2], [4, 4], [null, 4], [5, 2], [null, 1], [5, 1], [7, 2], [5, 2], [4, 6], [null, 2], [7, 2], [null, 1], [7, 1], [9, 2], [8, 2], [7, 4], [5, 4], [5, 2], [7, 2], [8, 2], [9, 2], [8, 6], [null, 2]] },
  finale: { root: 57, scale: [0, 2, 4, 5, 7, 9, 11], bpm: 76, chords: [0, 4, 5, 3, 0, 4, 3, 0], vow: 'a', mel: [[7, 4], [8, 2], [9, 2], [8, 4], [6, 4], [7, 4], [5, 2], [4, 2], [5, 6], [null, 2], [7, 4], [9, 2], [11, 2], [10, 4], [8, 4], [9, 2], [8, 2], [7, 2], [8, 2], [7, 8]] },
};
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

export class Sound {
  constructor() { this.vVoice = 0.75; this.vFx = 0.8; this.song = null; this.want = null; this.duck = 1; }
  /** Must run inside a click or key press. */
  start() {
    if (this.ctx) { this.ctx.resume?.().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      const c = this.ctx = new AC(), n = (this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate)).getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.connect(c.destination);
      const ir = c.createBuffer(2, c.sampleRate * 2.4, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / d.length; lp += (Math.random() * 2 - 1 - lp) * (0.5 - t * 0.4); d[i] = lp * (1 - t) ** 3.2; } }
      const rv = c.createConvolver(); rv.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.55; rv.connect(rg).connect(comp);
      this.bus = c.createGain(); this.bus.connect(comp); const s1 = c.createGain(); s1.gain.value = 0.6; this.bus.connect(s1).connect(rv);
      this.fx = c.createGain(); this.fx.connect(comp); const s2 = c.createGain(); s2.gain.value = 0.16; this.fx.connect(s2).connect(rv);
      this.volumes(); this.next = c.currentTime + 0.15; c.resume?.().catch(() => {}); if (this.want) this.play(this.want);
    } catch { this.ctx = null; }
  }
  volumes() { if (!this.ctx) return; const t = this.ctx.currentTime; this.bus.gain.setTargetAtTime(this.vVoice * 1.15 * this.duck, t, 0.15); this.fx.gain.setTargetAtTime(this.vFx * 1, t, 0.05); }
  setDuck(d) { if (d !== this.duck) { this.duck = d; this.volumes(); } }
  play(name) { this.want = name; if (!this.ctx || this.song === name) return; this.song = name; const s = SONGS[name]; if (!s) return; this.beat = 0; this.next = Math.max(this.next, this.ctx.currentTime + 0.25); this.seq = []; let t = 0; for (const [d, l] of s.mel) { this.seq.push([t, d, l]); t += l; } this.len = s.chords.length * 8; this.pass = 0; }
  update() {
    const c = this.ctx; if (!c || !this.song || c.state !== 'running') return; const s = SONGS[this.song], e = 30 / s.bpm; if (this.next < c.currentTime - 0.3) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.35) {
      const b = this.beat % this.len, bar = b / 8 | 0, in8 = b % 8, t = this.next, ch = s.chords[bar], deg = (d) => s.root + s.scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
      if (in8 === 0) { const l = e * 8 * 0.97; this.sing(hz(deg(ch + 2)), t, l, this.pass % 2 ? 'o' : 'u', 0.13, -0.5); this.sing(hz(deg(ch + 4)), t + 0.02, l, this.pass % 2 ? 'a' : 'u', 0.11, 0.5); }
      if (s.drive ? in8 % 2 === 0 || in8 === 7 : in8 === 0 || in8 === 3 || in8 === 6) this.dum(hz(deg(in8 === 6 && !s.drive ? ch + 4 : ch) - 12), t, e * 1.5, s.drive ? 0.42 : 0.36);
      if (s.drive || this.pass % 4 !== 3) for (const [q, d, l] of this.seq) if (q === b && d !== null) { this.sing(hz(deg(d) + (s.root < 54 ? 12 : 0)), t + rand(0.012), e * l * 0.96, l > 3 ? s.vow : pick([s.vow, 'a', 'o']), 0.2, 0.05, true); if (this.pass % 2) this.sing(hz(deg(d - 2) + (s.root < 54 ? 12 : 0)), t + 0.015, e * l * 0.95, s.vow, 0.09, -0.25); }
      this.beat++; this.next += e; if (this.beat % this.len === 0) this.pass++;
    }
  }
  chain(vow, dest, t, glideTo, dur) { // vowel filter bank
    const c = this.ctx, i = c.createGain(); VOW[vow].forEach(([f, g], k) => { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); if (glideTo) b.frequency.linearRampToValueAtTime(VOW[glideTo][k][0], t + dur); b.Q.value = 5 + k * 3; const a = c.createGain(); a.gain.value = g * (k ? 2.2 : 2.6); i.connect(b).connect(a).connect(dest); }); return i;
  }
  sing(f, t, dur, vow, vol, pan = 0, lead = false) {
    const c = this.ctx, g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (p.pan) p.pan.value = pan; g.connect(p).connect(this.bus);
    const a = Math.min(0.09, dur * 0.3), r = Math.min(0.22, dur * 0.4); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setValueAtTime(vol * 0.92, t + Math.max(a, dur - r)); g.gain.linearRampToValueAtTime(0, t + dur + 0.05);
    const f0 = this.chain(vow, g, t); const vib = c.createOscillator(), vg = c.createGain(); vib.frequency.value = rand(4.8, 5.8); vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * (lead ? 0.011 : 0.007), t + Math.min(0.5, dur)); vib.connect(vg); vib.start(t); vib.stop(t + dur + 0.1);
    for (const d of lead ? [-4, 5] : [-9, 0, 8]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * (lead ? 0.965 : 1), t); o.frequency.exponentialRampToValueAtTime(f, t + 0.07); o.detune.value = d; vg.connect(o.frequency); const og = c.createGain(); og.gain.value = 0.34; o.connect(og).connect(f0); o.start(t); o.stop(t + dur + 0.1); }
    const n = c.createBufferSource(); n.buffer = this.noise; n.loop = true; const ng = c.createGain(); ng.gain.value = 0.02; n.connect(ng).connect(f0); n.start(t, Math.random()); n.stop(t + dur + 0.05); // breath
  }
  dum(f, t, dur, vol) { const c = this.ctx, g = c.createGain(); g.connect(this.bus); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.025); g.gain.exponentialRampToValueAtTime(vol * 0.35, t + dur * 0.6); g.gain.linearRampToValueAtTime(0, t + dur); const f0 = this.chain('u', g, t, 'm', dur * 0.5); for (const d of [-5, 4]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.94, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05); o.detune.value = d; const og = c.createGain(); og.gain.value = 0.5; o.connect(og).connect(f0); o.start(t); o.stop(t + dur + 0.05); } }
  /** One spoken syllable sliding between two pitches and two vowels. */
  syl(f1, f2, dur, v1 = 'u', v2 = 'a', vol = 0.4, at = 0, noise = 0) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime + at, g = c.createGain(); g.connect(this.fx); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.018, dur * 0.2)); g.gain.linearRampToValueAtTime(vol * 0.6, t + dur * 0.6); g.gain.linearRampToValueAtTime(0, t + dur);
    const f0 = this.chain(v1, g, t, v2, dur); const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); const og = c.createGain(); og.gain.value = 0.7; o.connect(og).connect(f0); o.start(t); o.stop(t + dur + 0.02); if (noise) this.breath(noise, dur, 1800, 3000, vol, at);
  }
  /** "Shh", "fff" and "tss" made with breath noise. */
  breath(amt, dur, f1, f2, vol = 0.3, at = 0, q = 1.2) { const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime + at, n = c.createBufferSource(); n.buffer = this.noise; n.loop = true; const b = c.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f1, t); b.frequency.exponentialRampToValueAtTime(f2, t + dur); const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * amt, t + dur * 0.25); g.gain.linearRampToValueAtTime(0, t + dur); n.connect(b).connect(g).connect(this.fx); n.start(t, Math.random()); n.stop(t + dur + 0.02); }
  babble(pitch = 200, k = 1) { this.syl(pitch * rand(0.88, 1.2), pitch * rand(0.85, 1.15), rand(0.07, 0.12), pick(['a', 'o', 'e', 'u']), pick(['a', 'i', 'o', 'm']), 0.26 * k); }
  sfx(n, p = 1) {
    if (!this.ctx) return; const s = this;
    ({
      jump: () => s.syl(230, 430, 0.14, 'u', 'a', 0.3), jump2: () => { s.syl(330, 620, 0.17, 'u', 'i', 0.3); }, land: () => s.syl(130, 85, 0.09, 'u', 'm', 0.28), step: () => s.breath(0.25, 0.05, 700, 400, 0.3),
      spin: () => { s.breath(0.9, 0.2, 700 * p, 2800 * p, 0.42); s.syl(260 * p, 390 * p, 0.13, 'u', 'e', 0.2); }, spin3: () => { s.breath(1, 0.34, 500, 3400, 0.5); s.syl(220, 560, 0.26, 'o', 'a', 0.34); }, whirl: () => { for (let i = 0; i < 4; i++) { s.breath(0.8, 0.2, 700, 2600, 0.36, i * 0.15); s.syl(260 + i * 50, 360 + i * 60, 0.13, 'u', 'i', 0.18, i * 0.15); } }, skid: () => s.breath(0.8, 0.2, 3000, 1300, 0.3, 0, 2.2), grab: () => { s.syl(170, 300, 0.1, 'm', 'o', 0.34); s.breath(0.5, 0.04, 2500, 1200, 0.3); }, glim: () => s.syl(740, 990, 0.3, 'u', 'i', 0.07 * p), huh: () => s.syl(240, 420, 0.16, 'm', 'a', 0.3), crunch: () => { s.breath(1, 0.09, 1900, 500, 0.6, 0, 2); s.syl(190, 70, 0.16, 'a', 'u', 0.6, 0, 0.6); }, crack: () => { s.breath(1, 0.05, 3600, 1800, 0.55, 0, 3); s.breath(0.9, 0.08, 1500, 700, 0.45, 0.05, 2); s.syl(300, 160, 0.08, 'e', 'a', 0.25); }, dash: () => s.breath(1, 0.26, 2600, 600, 0.4), slam: () => { s.syl(210, 60, 0.3, 'o', 'u', 0.6, 0, 0.4); }, glide: () => s.breath(0.7, 0.4, 500, 1100, 0.35),
      bolt: () => s.syl(560 * p, 800 * p, 0.09, 'i', 'i', 0.2), hurt: () => s.syl(420, 200, 0.26, 'a', 'o', 0.42), pop: () => s.syl(160, 520, 0.07, 'o', 'u', 0.4), fix: () => [0, 4, 7].forEach((k, i) => s.syl(330 * 2 ** (k / 12), 345 * 2 ** (k / 12), 0.15, 'u', 'a', 0.26, i * 0.08)),
      get: () => [0, 4, 7, 12, 16].forEach((k, i) => { s.syl(262 * 2 ** (k / 12), 262 * 2 ** (k / 12), i === 4 ? 0.7 : 0.17, 'o', 'a', 0.26, i * 0.11); s.syl(131 * 2 ** (k / 12), 131 * 2 ** (k / 12), i === 4 ? 0.7 : 0.17, 'u', 'o', 0.2, i * 0.11); }), plug: () => { s.breath(0.8, 0.04, 3500, 2500, 0.5); s.syl(200, 320, 0.12, 'i', 'u', 0.3, 0.03); },
      spring: () => s.syl(150, 720, 0.34, 'o', 'i', 0.36), charge: () => s.syl(110 + p * 160, 130 + p * 200, 0.12, 'm', 'u', 0.2), zap: () => { s.breath(1, 0.16, 3800, 1800, 0.45, 0, 4); s.syl(700, 180, 0.16, 'i', 'e', 0.22); }, throw: () => { s.breath(0.7, 0.16, 900, 2200, 0.35); s.syl(260, 360, 0.1, 'u', 'a', 0.2); },
      fizz: () => { for (let i = 0; i < 6; i++) s.breath(0.7, 0.13, 4200, 6000, 0.25, i * 0.06, 2); s.syl(200, 320, 0.3, 'u', 'i', 0.12); }, splash: () => s.breath(1, 0.3, 1400, 500, 0.45), magnet: () => s.syl(150, 260, 0.26, 'm', 'u', 0.3), clank: () => { s.syl(480, 210, 0.12, 'e', 'a', 0.4, 0, 0.5); }, nope: () => { s.syl(200, 185, 0.11, 'a', 'a', 0.3); s.syl(150, 140, 0.18, 'a', 'o', 0.3, 0.13); },
      door: () => [0, 1, 2].forEach((i) => s.syl(100 + i * 18, 112 + i * 20, 0.24, 'o', 'u', 0.4, i * 0.2)), boom: () => { s.syl(140, 38, 0.6, 'o', 'u', 0.75, 0, 0.7); }, warn: () => { s.syl(300, 330, 0.09, 'e', 'e', 0.28); s.syl(300, 330, 0.09, 'e', 'e', 0.28, 0.14); }, dodge: () => { s.syl(520, 880, 0.26, 'u', 'i', 0.3); s.syl(390, 660, 0.26, 'u', 'i', 0.2); }, click: () => s.syl(420, 480, 0.05, 'i', 'i', 0.2),
      nap: () => [7, 5, 4, 0].forEach((k, i) => s.syl(196 * 2 ** (k / 12), 190 * 2 ** (k / 12), 0.26, 'o', 'u', 0.3, i * 0.2)), roar: () => { s.syl(95 * p, 150 * p, 0.35, 'o', 'a', 0.6, 0, 0.3); s.syl(150 * p, 70 * p, 0.45, 'a', 'o', 0.6, 0.33, 0.3); }, tick: () => s.breath(1, 0.03, 3000, 2600, 0.35, 0, 5), go: () => s.syl(660, 700, 0.18, 'i', 'a', 0.4), steam: () => s.breath(1, 0.7, 2500, 5000, 0.35),
    }[n] || (() => {}))();
  }
}
void clamp;
