// Short films, played inside the real world with its real characters.
import { THREE, V, clamp, smooth } from './util.js';
import { makeSurge, mk, grp, sp, glow } from './models.js';
import { PROLOGUE, ENDING, ARRIVE } from './story.js';
import { teller } from './audio.js';
import { mode } from './lang.js';

// Weather and light for scenes that happen at another time
const NIGHT = { sky: { top: '#0a1540', mid: '#4a5b9c', low: '#141c3a', sun: '#dfe6ff', sd: [0.42, 0.34, -0.8], stars: 1.6, storm: 0 }, aur: 0.35, fog: ['#3a4a85', 50, 360], sea: ['#0c1a3e', '#3f66a4'], light: { sun: '#b4c6ff', si: 1.9, sky: '#8ea4ee', gr: '#3a2f4a', hi: 2.2, pos: [24, 30, -20], env: 1 }, power: 2 };
const STORM = { sky: { top: '#070a16', mid: '#2c3450', low: '#0a0d18', sun: '#8fa0c8', sd: [0.4, 0.4, -0.8], stars: 0, storm: 1 }, aur: 0, fog: ['#262e48', 25, 210], sea: ['#0a1222', '#2a3c58'], light: { sun: '#8fa6e0', si: 0.9, sky: '#6f82bc', gr: '#201a2c', hi: 1.6, pos: [24, 40, -20], env: 0.8 }, power: 0.5, rain: 1, rays: 0.12, mist: [0.02, 0.1] };
const DARK = { sky: { top: '#0c1226', mid: '#3a3a56', low: '#12142a', sun: '#d98a6a', sd: [0.5, 0.05, -0.8], stars: 0.5, storm: 0.2 }, aur: 0, fog: ['#2c2f4a', 30, 260], sea: ['#0c1424', '#2f3e58'], light: { sun: '#8a8fc0', si: 0.8, sky: '#7a84b8', gr: '#241d2c', hi: 1.5, pos: [24, 26, -20], env: 0.7 }, power: 0, lamps: 0.03 };

export class Film {
  constructor(g, shots, done, o = {}) {
    this.g = g; this.shots = shots; this.done = done; this.i = -1; this.t = 0; g.film = this; g.frozen = true; g.ui.hud(false); g.input.unlock?.(); g.sound.setDuck(1); this.fov0 = g.camera.fov;
    const e = this.el = document.createElement('div'); e.id = 'film'; e.innerHTML = '<i></i><p></p><i></i><button type="button">Skip</button>'; g.ui.root.append(e); this.p = e.querySelector('p'); e.querySelector('button').onclick = (q) => { q.stopPropagation(); this.end(); }; e.onclick = () => { if (this.t > 0.7) this.next(); }; void o; this.next();
  }
  next() {
    const s = this.shots[++this.i]; if (!s) { this.end(); return; } this.s = s; this.t = 0; s.on?.(this); const words = (s.text || '').split(' ').length; this.dur = (s.dur || Math.max(4.2, 1.6 + words * 0.36)) * (mode === 'both' ? 1.3 : 1); this.p.style.opacity = 0; setTimeout(() => { if (this.s === s) { this.p.textContent = s.text || ''; this.p.style.opacity = 1; } }, 260); if (this.g.save.set.read) this.talk = teller.say(s.text || '');
  }
  /** Moves the camera. Also waits for the storyteller to finish the sentence. */
  cam(dt) {
    const g = this.g, s = this.s, c = g.camera; this.t += dt; const k = smooth(clamp(this.t / (this.dur + 0.6), 0, 1)); c.position.lerpVectors(s.from, s.to || s.from, k); const L = V().lerpVectors(s.look, s.look2 || s.look, k); c.position.y = Math.max(c.position.y, g.world.h(c.position.x, c.position.z) + 0.6); c.lookAt(L); const f = (s.fov || 46) * (g.W < g.H ? 1.35 : 1); if (c.fov !== f) { c.fov = f; c.updateProjectionMatrix(); } g.lightAt(s.lit || L); s.tick?.(dt, this.t); if (this.t > this.dur && !(this.talk && globalThis.speechSynthesis?.speaking && this.t < this.dur + 9)) this.next();
  }
  end() { if (this.over) return; this.over = true; const g = this.g; teller.hush(); this.s?.off?.(); this.el.remove(); g.film = null; g.frozen = false; g.cam.snap = true; g.camera.fov = this.fov0; g.camera.updateProjectionMatrix(); this.done?.(); }
}

const HILL = [-34, -46]; // where Surge stands to count the windows
export function prologue(g, done) {
  const w = g.world, T = Object.fromEntries(PROLOGUE), y = w.h(...HILL), s = makeSurge(), root = s.root; root.position.set(HILL[0], y, HILL[1]); root.rotation.y = Math.atan2(-HILL[0], 30 - HILL[1]); root.scale.setScalar(0.85); s.eyes.mood('warm'); w.root.add(root); const p = g.player, show = (v) => { for (const o of [p.m.root, p.rope.mesh, p.plug, p.blob]) o.visible = v; }; show(false);
  const lights = grp(w.root); const motes = []; for (let i = 0; i < 26; i++) { const m = mk(lights, sp(0.16, 10, 8), glow('#ffd98a'), 0, -50, 0, 0, 0, 0, false); motes.push({ m, d: i * 0.17, to: V(Math.sin(i * 2.4) * (10 + i % 7 * 2.4), 3 + i % 3, Math.cos(i * 2.4) * (10 + i % 7 * 2.4)) }); } const from = V(HILL[0], y + 5, HILL[1]);
  const fly = (dt, t) => { s.eyes.update?.(dt); for (const q of motes) { const k = clamp((t - 0.6 - q.d) / 2.6, 0, 1); q.m.position.lerpVectors(from, q.to, smooth(k)); q.m.position.y += Math.sin(k * Math.PI) * 9; if (k <= 0 || k >= 1) q.m.position.y = -50; } }; let st = 0;
  const wake = () => { g.weather(null); show(true); };
  new Film(g, [
    { text: T.town, dur: 6.5, from: V(10, 30, 66), to: V(4, 17, 44), look: V(0, 4, 0), look2: V(0, 3, -4), on: () => { g.weather(NIGHT); g.sound.play('finale'); } },
    { text: T.surge, dur: 7, from: V(HILL[0] + 13, y + 3, HILL[1] + 16), to: V(HILL[0] + 8, y + 4.4, HILL[1] + 12), look: V(HILL[0], y + 4, HILL[1]), tick: fly, fov: 50 },
    { text: T.windows, dur: 10.5, from: V(-22, 5, 18), to: V(20, 6.5, 20), look: V(-13, 2.4, -4), look2: V(13, 2.2, -3), tick: fly, off: () => { lights.visible = false; } },
    { text: T.storm, dur: 6, from: V(16, 5, 27), to: V(12, 4.4, 24), look: V(0, 9, -10), look2: V(4, 12, -20), fov: 56, on: () => { lights.visible = false; g.weather(STORM); g.sound.play('storm'); g.flash = 1; g.sound.thunder(1); }, tick: (dt) => { if ((st -= dt) < 0) { st = 1.1 + Math.random() * 1.3; g.flash = 1; g.sound.thunder(0.9); } } },
    { text: T.dark, dur: 9, from: V(-14, 13, 40), to: V(-20, 17, 52), look: V(0, 2, 0), look2: V(6, 6, -14), on: () => { root.visible = false; g.weather(DARK); g.sound.play('hush'); } },
    { text: T.filo, dur: 7.5, from: V(2.6, 12.6, 65), to: V(0.9, 11.7, 70.4), look: V(-1, 11.4, 74), look2: V(0, 11.35, 74), fov: 42, on: () => { show(true); p.reset(V(0, 10.3, 74), Math.PI); } },
  ], () => { w.root.remove(root, lights); wake(); g.sound.play(w.place); done(); });
}

export function epilogue(g, done) {
  const w = g.world, T = Object.fromEntries(ENDING), H = w.homes || {}, near = (id, a, d, h, ty = 2) => { const q = H[id]?.pos || V(0, 0, 0); return [V(q.x + Math.sin(a) * d, q.y + h, q.z + Math.cos(a) * d), V(q.x, q.y + ty, q.z)]; }, S = near('tower', 0.55, 15, 4.6, 3.6), G = near('ferro', 0.9, 11, 3.4), B = near('litmus', -1.25, 9.5, 3.4), O = near('gear', 0.4, 12, 3.4, 2.4), p = g.player, show = (v) => { for (const o of [p.m.root, p.rope.mesh, p.plug, p.blob]) o.visible = v; };
  const roll = ([a, l], o) => ({ from: a, to: a.clone().lerp(l, 0.16).add(V(1.6, 0.2, 0)), look: l, ...o });
  new Film(g, [
    { text: T.cores, from: V(9, 7.5, 17), to: V(-7, 6, 15), look: V(0, 3, 0), on: () => { g.weather(null); show(false); } },
    roll(G, { text: T.grabbus }), roll(B, { text: T.boilover }), roll(O, { text: T.overwind }),
    roll(S, { text: T.surge, dur: 11, on: () => { g.weather(NIGHT); g.sound.play('finale'); } }),
    { text: T.filo, dur: 9, from: V(4.6, 13, 62), to: V(1.2, 12, 69), look: V(-1.4, 11.3, 74), look2: V(-0.8, 11.4, 74), fov: 40, on: () => { show(true); p.reset(V(-1, 10.3, 74), Math.PI); } },
  ], () => { show(true); g.weather(null); done(); });
}

/** First visit: fly over the land from the boss ring back to Zeebaq. */
export function arrive(g, id, done) {
  const w = g.world, s = w.spawns.start[0], c = w.arena || V(0, 6, -40), [a, b] = ARRIVE[id], k = id === 'litmus' ? -1 : 1;
  new Film(g, [
    { text: a, dur: 5.6, from: V(c.x + 34 * k, c.y + 27, c.z + 62), to: V(c.x + 14 * k, c.y + 21, c.z + 58), look: V(c.x, c.y + 5, c.z), fov: 54 },
    { text: b, dur: 7, from: V(s.x - 24, s.y + 17, s.z - 12), to: V(s.x + 4.5, s.y + 4.4, s.z + 9), look: V(s.x, s.y + 3, s.z - 20), look2: V(s.x, s.y + 1.4, s.z - 3), fov: 54 },
  ], done);
}
void THREE;
