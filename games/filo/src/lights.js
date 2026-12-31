// The one great treasure: sixty Lights, ten in every land. Whatever you do
// well (a boss, a race, a bridge that holds) lights one, and Zeebaq dances.
import { THREE, V, TAU, clamp } from './util.js';
import { mk, grp, glow, sp, tor } from './models.js';
import { TOYS, windowsLit } from './vale.js';
import { WORLDS } from '../ideas/worldtext.js';
import { WAYS } from './ways.js';
import { NAMES } from './levels.js';

export const two = ([a, b]) => `<t-x><t-e>${a}</t-e><t-a lang="ar" dir="rtl">${b}</t-a></t-x>`;
const n5 = (s, l) => [0, 1, 2, 3, 4].filter((i) => s.glims[l + i]).length;
const T = {
  core: ['Mend the great machine', 'أصلح الآلة الكبيرة'], pic: ['Finish the old picture', 'أكمل الصورة القديمة'], bench: ["Pass the engineer's test", 'انجح في اختبار المهندس'], cave: ['Finish the hidden cave', 'أكمل الكهف المخفي'],
  quest: ['Help a friend', 'ساعد صديقًا'], muster: ['Win the Great Clean-up', 'اربح التنظيف الكبير'], lamps: ['Find five lost lamps', 'اعثر على خمسة مصابيح'], race: ['Beat Swish in a race', 'اسبق سويش في السباق'],
  chips: ['Find three wisdom chips', 'اعثر على ثلاث رقائق حكمة'], marble: ['Ride the great marble', 'اركب الكرة الزجاجية'], slide: ['Ride the river slide', 'اركب زلاقة النهر'], show: ['Win the Light Show quiz', 'اربح مسابقة الأضواء'], friend: ['Repair twenty machines', 'أصلح عشرين آلة'],
  fly: ['Fly with a lantern', 'طر مع الفانوس'], sled: ['Sledge down the mountain', 'انزلق من الجبل'], snow: ['Build the snow robot', 'ابنِ روبوت الثلج'], skate: ['Skate a figure of eight', 'ارسم رقم ثمانية على الجليد'], prism: ['Bend the light', 'اثنِ الضوء'], flame: ['Carry the flame to five homes', 'احمل الشعلة إلى خمسة بيوت'], homes: ['Make all ten homes glow', 'أضئ البيوت العشرة'],
};
const eng = (s, l) => !!s.eng?.[l], cave = (s, l) => !!s.caves['x' + l], q = (s, l) => s.quest?.[l] === 2, race = (s, l) => !!s.rival?.[l];
const base = (l) => [['pic', (s) => !!s.pics?.[l]], ['bench', (s) => eng(s, l)], ['cave', (s) => cave(s, l)], ['quest', (s) => q(s, l)], ['muster', (s) => !!s.muster?.[l]], ['race', (s) => race(s, l)]];
const giants = (l) => (WAYS[l].g || []).map(([i]) => ['g' + i, (s) => s.z?.sparks?.[i] !== undefined, [`Wake the giant: ${WORLDS[i].n}`, `أيقظ العملاق: ${WORLDS[i].a}`]]);
let L_ = null;
/** land -> ten of [id, is it done, [English, Arabic]] */
export function lights() {
  return (L_ ||= (() => { const core = (l) => ['core', (s) => (l === 'tower' ? !!s.won : !!s.cores[l])], lamps = (l) => ['lamps', (s) => n5(s, l) === 5];
    const R = { hub: [...base('hub'), lamps('hub'), ['chips', (s) => [0, 1, 2].every((i) => s.chips['hub' + i])], ['marble', (s) => !!s.rides?.hub], ['show', (s) => !!s.show]], ferro: [core('ferro'), ...giants('ferro'), ...base('ferro'), lamps('ferro')], litmus: [core('litmus'), ...giants('litmus'), ...base('litmus'), ['slide', (s) => !!s.rides?.litmus]], gear: [core('gear'), ...giants('gear'), ...base('gear'), lamps('gear')], tower: [core('tower'), ...giants('tower'), ...base('tower'), lamps('tower')],
      vale: [...giants('vale'), ...TOYS.map((k) => [k, (s) => !!s.vale?.[k]]), ['flame', (s) => [0, 1, 2, 3, 4].every((i) => s.vale?.['w' + i])], ['homes', (s) => windowsLit(s) >= 10], ['race', (s) => race(s, 'vale')]] };
    for (const l in R) R[l] = R[l].map(([k, f, t]) => [k, f, t || T[k]]); return R; })());
}
export const LAND = ['hub', 'ferro', 'litmus', 'gear', 'tower', 'vale'];
export const litIn = (s, l) => (lights()[l] || []).filter((e) => e[1](s)).length;
export const litAll = (s) => LAND.reduce((a, l) => a + litIn(s, l), 0);

const STAR = 'M12 1.500l2.600 6.600 7 .400-5.400 4.500 1.800 6.900L12 16l-6 3.900 1.800-6.900L2.400 8.500l7-.400z';
export const LIGHT = `<svg viewBox="0 0 24 24"><path d="${STAR}" fill="#ffe25a" stroke="#1c1636" stroke-width="1.700" stroke-linejoin="round"/><path d="M12 5l1.200 3.800" stroke="#fff" stroke-width="1.600" stroke-linecap="round"/></svg>`;
export function lightsTab(g) {
  const s = g.save, here = LAND.includes(g.level) ? g.level : null, o = here ? [here, ...LAND.filter((l) => l !== here)] : LAND;
  return `<div class="pc"><b>${litAll(s)}</b><span>${two(['of 60 Lights', 'من 60 ضوءًا'])}</span></div>${o.map((l) => `<h3><span>${NAMES[l][0]}</span> <span>${litIn(s, l)}/10</span></h3><div class="lts">${lights()[l].map(([, f, t]) => { const d = f(s); return `<div class="${d ? 'on' : ''}">${LIGHT}<span>${two(t)}</span></div>`; }).join('')}</div>`).join('')}`;
}

// ------------------------------------------------------------ the dance
// t is 0..1 through the dance; every land has its own joke
const DANCE = {
  hub: (p, t, y) => { p.yaw = y + Math.sin(t * TAU * 1.5) * 0.5 + (t > 0.55 ? (t - 0.55) / 0.45 * TAU * 2 : 0); return Math.abs(Math.sin(t * TAU * 2)) * 0.35; },
  ferro: (p, t, y, g, d) => { p.yaw = y + (Math.floor(t * 4) % 2 ? 0.5 : -0.5) * (t < 0.98 ? 1 : 0); const h = Math.abs(Math.sin(t * Math.PI * 4)); if (d.last > 0.2 && h <= 0.2) { g.shake(0.22); g.sound.sfx('land'); g.fx.dust(p.pos.x, p.pos.y, p.pos.z, 8); } d.last = h; return h * 0.7; },
  litmus: (p, t, y, g, d) => { p.yaw = y + t * TAU; if (!d.a && t > 0.25) { d.a = 1; p.somersault(0, 0.6); g.sound.sfx('plop'); } if (!d.b && t > 0.6) { d.b = 1; p.somersault(1, 0.6); g.sound.sfx('plop'); } return Math.max(0, Math.sin(t * Math.PI * 2)) * 1.1; },
  gear: (p, t, y, g, d) => { const k = Math.floor(t * 8); if (k !== d.k) { d.k = k; g.sound.sfx('tick'); } p.yaw = y + k * TAU / 8; return (k % 2) * 0.12; },
  tower: (p, t, y) => { p.yaw = y + t * TAU * 1.5; return Math.sin(t * Math.PI) * 1.7; },
  vale: (p, t, y, g) => { p.yaw = y + t * t * TAU * 4; if (Math.random() < 0.5) g.fx.spawn(p.pos.x, p.pos.y + 0.2, p.pos.z, Math.sin(p.yaw) * 3, 1.5, Math.cos(p.yaw) * 3, 0.7, 0.16, '#ffffff'); return Math.sin(t * Math.PI) * 0.2; },
};
function starMesh() { const r = grp(null), s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, q = i % 2 ? 0.26 : 0.6; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); const G = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }); G.translate(0, 0, -0.08); mk(r, G, glow('#ffe25a'), 0, 0, 0, 0, 0, 0, false); mk(r, tor(0.85, 0.025, TAU, 40), glow('#fff6d0'), 0, 0, 0, Math.PI / 2, 0, 0, false); return r; }

/** Watches the save. Anything newly done becomes a Light, and a dance when there is time for one. */
export class Lights {
  constructor(g) { this.g = g; this.t = 0; this.wait = []; this.hold = 0; if (!g.save.lit) this.sync(); }
  key(l, k) { return l + '.' + k; }
  sync() { const s = this.g.save, m = (s.lit = {}); for (const l of LAND) for (const [k, f] of lights()[l]) if (f(s)) m[this.key(l, k)] = 1; }
  update(dt) {
    const g = this.g, s = g.save, p = g.player; if (!s.lit) this.sync();
    if (this.dance) { this.step(dt); return; }
    if ((this.t -= dt) < 0) { this.t = 0.4; for (const l of LAND) for (const e of lights()[l]) { const k = this.key(l, e[0]); if (!s.lit[k] && e[1](s)) { s.lit[k] = 1; this.wait.push([l, e]); g.store(); g.ui.lights(); } } }
    if (!this.wait.length) { this.hold = 0; return; }
    const free = !g.busy && !g.frozen && !g.film && !g.ui.queue && !g.boss && g.running && !g.world.ride && !p.toy; if (!free) return; this.hold += dt;
    const calm = p.grounded && !g.fighting && Math.hypot(p.vel.x, p.vel.z) < 0.6 && !p.swim && p.idle > 0.25; if (calm) this.begin(); else if (this.hold > 6) { this.say(this.wait.shift()); this.hold = 0; }
  }
  say([l, e], more = 0) { const g = this.g; g.sound.sfx('get'); g.ui.lights(true); g.ui.tip(two(['A new Light!', 'ضوء جديد!']), `${two(e[2])}<br>${litIn(g.save, l)}/10${more ? ` · +${more}` : ''}`); }
  begin() {
    const g = this.g, p = g.player, one = this.wait.shift(), more = this.wait.length; this.wait.length = 0; this.hold = 0; const root = starMesh(); g.world.root.add(root);
    this.dance = { t: 0, D: 2.7, y: p.yaw, y0: p.pos.y, x: p.pos.x, z: p.pos.z, root, f: DANCE[g.level] || DANCE.hub, w: g.world, d: {}, cam: g.cam.yaw }; this.say(one, more); g.sound.cheer?.(3, 1); g.fx.confetti(V(p.pos.x, p.pos.y + 2, p.pos.z), 40); g.save.bolts += 10 * (more + 1); g.ui.bolts();
  }
  /** Runs before the hero moves: any button ends the dance with both feet on the ground. */
  pre() { const D = this.dance, g = this.g, I = g.input, p = g.player; if (!D || D.w !== g.world) return; if (Math.hypot(I.mx, I.my) > 0.2 || ['jump', 'act', 'dash', 'slam', 'tool', 'form', 'burst'].some((k) => I.down[k] || I.hit[k])) { p.pos.y = D.y0; p.grounded = true; p.flip = 0; p.merc.party = 0; D.root.removeFromParent(); this.dance = null; } }
  step(dt) {
    const g = this.g, D = this.dance, p = g.player, I = g.input; const end = () => { D.root.removeFromParent(); this.dance = null; p.merc.party = 0; };
    if (D.w !== g.world || g.frozen || g.film || p.held || p.toy || Math.hypot(I.mx, I.my) > 0.2 || I.down.jump || I.down.act || I.down.dash || I.down.slam || I.down.tool || Math.hypot(p.pos.x - D.x, p.pos.z - D.z) > 0.6 || g.boss) { end(); return; }
    D.t += dt; const t = clamp(D.t / D.D, 0, 1), up = D.f(p, t, D.y, g, D.d); p.merc.party = up; p.pos.y = D.y0 + up; p.vel.set(0, 0, 0); p.idle = 0.3; const s = t < 0.12 ? t / 0.12 : t > 0.88 ? (1 - t) / 0.12 : 1; D.root.position.set(D.x, D.y0 + 2.7 + Math.sin(D.t * 4) * 0.1 + up * 0.4, D.z); D.root.rotation.y += dt * 4; D.root.scale.setScalar(Math.max(0.01, s * 1.15)); g.cam.pitch += (0.16 - g.cam.pitch) * Math.min(1, dt * 3); g.cam.yaw += Math.atan2(Math.sin(D.y - g.cam.yaw), Math.cos(D.y - g.cam.yaw)) * Math.min(1, dt * 3); if (Math.random() < 0.4) g.fx.spawn(D.x + (Math.random() - 0.5) * 2, D.y0 + 2.6, D.z + (Math.random() - 0.5) * 2, 0, 1.2, 0, 0.9, 0.18, '#ffe25a');
    if (t >= 1) { p.pos.y = D.y0; end(); }
  }
}
void sp;
