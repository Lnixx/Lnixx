// Runaway sparks. Touch one and it shoots off across the land. A run is too slow
// to catch it: sprint, slide and leap, and pick up its crumbs to keep going.
import { THREE, V, TAU, clamp, rand } from './util.js';
import { mk, grp, glow, sp, tor } from './models.js';
import { spot } from './ways.js';
import { findWay } from './rival.js';
import { two } from './lights.js';

const AT = { hub: [[-16, 22], [30, 20], [-18, -8]], ferro: [[14, 34], [-30, 18], [28, -14]], litmus: [[-18, 34], [30, 18], [-26, -12]], gear: [[-20, 34], [28, 24], [-28, -8]], tower: [[18, 34], [-28, 26], [8, 48]], vale: [[-18, 20], [24, 24], [4, 34]] };
const FACT = [
  [['Light is the fastest thing we know. It could circle the Earth more than seven times in one second.', 'الضوء أسرع شيء نعرفه. يمكنه أن يدور حول الأرض أكثر من سبع مرات في ثانية واحدة.'], ['Save your strength for the moment that needs it.', 'وفّر قوتك للحظة التي تحتاج إليها.']],
  [['A battery stores energy. Use it fast and it empties fast, just like the lamp on your chest.', 'البطارية تخزّن الطاقة. إن استعملتها بسرعة فرغت بسرعة، مثل المصباح على صدرك.'], ['Rest is part of the race.', 'الراحة جزء من السباق.']],
  [['Lightning is a giant spark. You see it first and hear it later, because light is faster than sound.', 'البرق شرارة ضخمة. تراه أولًا ثم تسمعه، لأن الضوء أسرع من الصوت.'], ['Look ahead and cut the corner.', 'انظر إلى الأمام واختصر الطريق.']],
];
export const CHASES = 18;
export function chases(w) {
  const A = AT[w.id]; if (!A) return; const g = w.g, got = () => (g.save.chase ||= {});
  A.forEach(([ax, az], n) => {
    const s = spot(w, ax, az, 1.6); if (!s) return; const [x, y, z] = s, id = w.id + n; w.fix.push([x, z, 1.8]); const root = grp(null), ball = grp(root), core = mk(ball, sp(0.34, 20, 14), glow('#fff2b0'), 0, 0, 0, 0, 0, 0, false), r1 = mk(ball, tor(0.56, 0.05, TAU, 30), glow('#ffb648'), 0, 0, 0, 0, 0, 0, false), r2 = mk(ball, tor(0.56, 0.05, TAU, 30), glow('#7ff5ff'), 0, 0, 0, 0, 0, 0, false); for (const k of [-1, 1]) mk(ball, sp(0.06, 10, 8), glow('#2a2140'), k * 0.12, 0.06, 0.3, 0, 0, 0, false);
    const pos = V(x, y + 1.1, z), geo = new THREE.OctahedronGeometry(0.2), gm = glow('#ffe25a'), crumbs = []; let way, st = 'wait', d = 0, t = 0, drop = 0, v = 0, cool = 0, tags = 0;
    const build = () => { if (way !== undefined) return way; way = null; const R = [[0, 0], [8, 6], [-8, -6], [12, -10], [-12, 10]], goals = A.filter((_, i) => i !== n); let P = null; for (const q of [...goals, [0, 30], [0, 0], [-x * 0.6, -z * 0.4]]) for (const o of R) { const c = findWay(w, P ? P[P.length - 1] : [x, z], [q[0] + o[0], q[1] + o[1]], 0.8); if (c && c.length > 8) { P = P ? [...P, ...c.slice(1)] : c; break; } if (P && P.length > 95) break; } if (!P) return null; const C = new THREE.CatmullRomCurve3(P.filter((_, k) => k % 3 === 0 || k === P.length - 1).map((q) => V(q[0], 0, q[1])), false, 'centripetal'), len = Math.min(C.getLength(), 230), N = Math.ceil(C.getLength()), S = C.getSpacedPoints(N); return (way = { len, at(u) { return S[clamp(u | 0, 0, N)]; } }); };
    const clear = () => { for (const c of crumbs) c.m.removeFromParent(); crumbs.length = 0; };
    const home = (k) => { st = 'wait'; cool = k; clear(); d = 0; w.chasing = null; };
    const win = () => { const first = !got()[id], p = g.player; got()[id] = 1; g.save.bolts += first ? 20 : 6; g.xp(first ? 15 : 4); g.ui.bolts(); g.store(); g.sound.cheer(5, 1); g.fx.confetti(V(p.pos.x, p.pos.y + 1.6, p.pos.z), 50); g.fx.ring(p.pos.x, p.pos.y, p.pos.z, 4, '#ffd257', 0.6); p.stam = 1; p.puff = 0; home(9); if (first) { const [f, q] = FACT[Object.keys(got()).length % 3]; g.after(0.7, () => g.ui.card(two(['Caught it!', 'أمسكت بها!']), two(Object.keys(got()).length % 2 ? f : q), 6.5)); } else g.ui.toast('Caught it again!'); };
    w.add({ root, pos, chase: id, update: (dt) => {
      const p = g.player.pos, D = Math.hypot(p.x - pos.x, p.z - pos.z), hi = Math.abs(p.y + 0.9 - pos.y); t += dt; cool -= dt; r1.rotation.set(t * 3, t * 2, 0); r2.rotation.set(t * -2, t * 3.4, 1); core.scale.setScalar(1 + 0.12 * Math.sin(t * 9)); ball.visible = cool <= 0;
      if (st === 'wait') { pos.set(x, y + 1.15 + Math.sin(t * 2) * 0.12, z); ball.rotation.y = Math.atan2(p.x - x, p.z - z); if (cool <= 0 && D < 1.9 && hi < 2 && !g.frozen && !g.player.toy && !w.racing && !w.chasing && !w.ride) { if (!build()) { cool = 60; return; } st = 'go'; tags = 0; d = Math.min(9, way.len * 0.2); v = 17; drop = d + 5; w.chasing = id; g.sound.sfx('go'); g.fx.burst(pos, 24, ['#ffe25a', '#ffffff', '#7ff5ff'], 7); g.met('chase'); } }
      else { const near = clamp((16 - D) / 16, 0, 1); v += ((D > 26 ? 6 : 10.4 + near * 0.9 + tags * 0.6) - v) * Math.min(1, dt * (v > 15 ? 1.5 : 2.2)); d += v * dt; const a = way.at(d), b = way.at(d + 2); pos.set(a.x, w.h(a.x, a.z) + 1 + Math.abs(Math.sin(t * 7)) * 0.35, a.z); ball.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); if (Math.random() < 0.8) g.fx.spawn(pos.x, pos.y, pos.z, rand(-1, 1), rand(0, 1.5), rand(-1, 1), 0.5, 0.24, Math.random() < 0.5 ? '#ffe25a' : '#7ff5ff');
        if (d > drop && d < way.len - 6) { drop += 4.5; const m = mk(w.root, geo, gm, pos.x, w.h(pos.x, pos.z) + 0.85, pos.z, 0, 0, 0, false); crumbs.push({ m, t: 0 }); }
        if (Math.hypot(p.x - pos.x, p.z - pos.z) < 1.75 && Math.abs(p.y + 0.9 - pos.y) < 2.6 && v < 15) { if (++tags >= 3) return win(); v = 21; g.sound.sfx('bolt', 1.3); g.sound.sfx('go'); g.fx.burst(pos, 18, ['#ffe25a', '#fff', '#7ff5ff'], 7); g.fx.ring(pos.x, pos.y - 0.8, pos.z, 2.6, '#7ff5ff', 0.5); g.player.stam = Math.min(1, g.player.stam + 0.25); g.ui.toast(tags === 1 ? 'Got it once! Two more.' : 'Twice! One more.'); } if (d > way.len || D > 60 || w.ride || g.player.toy) { g.sound.sfx('nope'); g.fx.burst(pos, 16, ['#ffe25a', '#fff'], 6); home(3); g.ui.toast('It got away! Sprint, rest, sprint again.'); } }
      for (const c of [...crumbs]) { c.t += dt; c.m.rotation.y += dt * 5; const q = c.m.position; if (Math.hypot(q.x - p.x, q.z - p.z) < 1.5 && Math.abs(q.y - p.y - 0.8) < 2) { g.player.stam = Math.min(1, g.player.stam + 0.16); g.save.bolts++; g.ui.bolts(); g.sound.sfx('bolt'); g.fx.burst(q, 6, ['#ffe25a', '#fff'], 4); } else if (c.t < 7) { c.m.scale.setScalar(c.t > 5.5 ? (7 - c.t) / 1.5 : 1); continue; } c.m.removeFromParent(); crumbs.splice(crumbs.indexOf(c), 1); }
    } }); w.chaseT ||= {}; w.chaseT[id] = { build, get st() { return st; }, pos, x, z };
  });
}
