// Favours for the townsfolk. Every one plays differently: a photo album, a
// compass hunt, a sorting game, a race and a puzzle drawn in one line.
import { THREE, V, clamp, damp, dist2 } from './util.js';
import { mk, grp, mat, steel, glow, cy, rb, tor } from './models.js';
import { makeAmber } from './dig.js';
import * as S from './story.js';
import { el } from './ui.js';

export const PHOTO = { // where to stand, what to look at, how far back the lens goes
  hub: [0, 70, 0, 6, 0, 5.4], ferro: [10, 76, 0, 6, 0, 5.4], litmus: [40, -38, 0, 2, 0, 5.4], gear: [46, 42, 0, 6, -10, 5.4], tower: [-32, 56, 0, 30, -28, 5.4],
};
const POINTS = [['N', 0, -76, 'north', '#ff5a4d'], ['E', 72, 0, 'east', '#ffd257'], ['W', -70, 0, 'west', '#7ff5ff']];
export const LINE = [[2.4, 11.7], [9, 5.5], [18, 4.1], [27, 2.7], [35.8, 0.3], [44.8, -0.5], [53.9, -0.3], [63, 0.1], [67.3, 8], [62.8, 15.9], [53.8, 30], [48.2, 38.7], [41, 44.3], [33.4, 49.1], [25.7, 54], [18, 58.9], [9, 59.8], [5.4, 51.4], [1.5, 43.2], [2.8, 34.2]];

/** Adds the favour that belongs to this land. */
export function quest(w, g) {
  const id = w.id, q = () => (g.save.quest ||= {}); if (PHOTO[id]) photo(w, g, id); const Q = S.QUESTS[id]; if (!Q) return;
  const u = w.uses.find((e) => e.npc?.name === Q.who), old = u.use, state = () => q()[id] || 0; const M = ({ hub: album, ferro: compass, litmus: sort, gear: race, tower: stars })[id](w, g, Q, u.npc);
  const gem = makeAmber(0.55), top = u.npc.pos.y + (Q.top || 3); gem.position.set(u.npc.pos.x, top, u.npc.pos.z); w.add({ root: gem, update: (dt) => { gem.visible = state() < 2; gem.rotation.y += dt * 1.6; gem.position.y = top + Math.sin(g.time * 2.2) * 0.12; } });
  u.use = () => { const s = state(); if (s === 2) { old(); return; } if (s === 0) { const go = () => { q()[id] = 1; g.store(); M.start?.(); }; if (g.save.met['q' + id]) g.talk(Q.ask, go); else { g.save.met['q' + id] = 1; g.talk([...(Q.first || []), ...Q.ask], go); } return; } M.talk(); };
  M.finish = () => { q()[id] = 2; g.prize('q_' + id, Q.name, `<p style="font-size:20px"><b>${Q.wise}</b></p>`, u.npc.pos); };
  if (state() === 1) M.resume?.();
}

// ------------------------------------------------------------ Click: five pictures
function photo(w, g, id) {
  const [x, z, tx, ty, tz, back] = PHOTO[id], y = w.h(x, z), r = grp(null, x, y, z), P = () => (g.save.photos ||= {}), c = mat('#5a4632', 0.6); w.lay?.(r, x, y, z);
  mk(r, tor(1.25, 0.05), glow('#fff6cf'), 0, 0.08, 0, Math.PI / 2, 0, 0, false); const s = grp(r); // two footprints and a little sign with a camera on it
  for (const q of [-1, 1]) mk(s, rb(0.26, 0.03, 0.5, 0.02), glow('#fff6cf'), q * 0.24, 0.06, 0, 0, 0, 0, false); const b = grp(r, 1.75, 0, 0.6); mk(b, cy(0.06, 0.08, 1.5, 10), c, 0, 0.75, 0); mk(b, rb(0.9, 0.6, 0.18, 0.08), c, 0, 1.6, 0); mk(b, cy(0.17, 0.17, 0.12, 20), mat('#23262d', 0.25), 0, 1.58, 0.1, Math.PI / 2); mk(b, tor(0.18, 0.03), steel(), 0, 1.58, 0.16); const f = glow('#fff6cf'); mk(b, rb(0.2, 0.12, 0.06, 0.02), f, 0.3, 1.82, 0.09, 0, 0, 0, false);
  const pos = V(x, y, z), yaw = Math.atan2(x - tx, z - tz); s.rotation.y = yaw; b.rotation.y = 0; w.add({ root: r, pos });
  w.use(pos, 2.2, 'Take a photo', () => {
    const p = g.player; p.pos.set(x, y + 0.02, z); p.vel.set(0, 0, 0); p.yaw = yaw; p.pose = 2.3; let t = 0, done = false; g.ui.hud(false); r.visible = false; g.sound.sfx('tick'); const dx = Math.sin(yaw), dz = Math.cos(yaw), from = g.camera.position.clone(), to = V(x + dx * back - dz * 1.5, y + 1.75, z + dz * back + dx * 1.5), look = V(), aim = V(x - dx * 6 - dz * 0.9, y + 1.6 + clamp((ty - y) * 0.09, -0.8, 1.6), z - dz * 6 + dx * 0.9);
    w.cam = (cam, dt) => { t += dt; const k = clamp(t / 1.1, 0, 1), e = k * k * (3 - 2 * k); cam.position.lerpVectors(from, to, e); cam.position.y = Math.max(cam.position.y, w.h(cam.position.x, cam.position.z) + 0.7); cam.lookAt(look.copy(aim)); if (t > 1.75 && !done) { done = true; g.snap = shoot; } if (t > 2.6) { w.cam = null; r.visible = true; g.cam.snap = true; g.ui.hud(true); show(); } };
    const shoot = () => { const c = document.createElement('canvas'), W = c.width = 400, H = c.height = 250, a = g.canvas, k = Math.min(a.width / W, a.height / H); c.getContext('2d').drawImage(a, (a.width - W * k) / 2, (a.height - H * k) / 2, W * k, H * k, 0, 0, W, H); P()[id] = c.toDataURL('image/jpeg', 0.74); g.store(); g.sound.sfx('snap'); g.ui.flash(); };
    const show = () => { const n = Object.keys(P()).length; g.ui.got('Click!', `<img class="photo" src="${P()[id]}" alt="Your photo"><p style="font-size:18px">${S.ALBUM[id]}</p><p style="font-size:16px">${n < 5 ? `${n} of 5 pictures. Every land has one golden circle with a camera sign.` : g.save.quest?.hub === 2 ? 'It is in your journal.' : 'All five! Show them to Click in Socket Town.'}</p>`); };
  });
}
function album(w, g, Q) { const M = { talk() { const n = Object.keys(g.save.photos || {}).length; if (n < 5) g.talk([['Click', `${n ? `${n} of 5 so far. Lovely!` : 'No pictures yet?'} Look for a golden circle with a camera sign. There is one in every land.`]]); else g.talk(Q.end, () => M.finish()); } }; return M; }

// ------------------------------------------------------------ Needle: the missing points
function compass(w, g, Q) {
  const got = () => (g.save.pins ||= {}), on = () => (g.save.quest.ferro || 0) === 1; const M = { talk() { const n = Object.keys(got()).length; if (n === 3) g.talk(Q.end, () => M.finish()); else g.talk([['Needle', n ? `${n} of 3. ${left()}` : 'Look for a tall beam of light. My red end always points north, and west is on your left when you face north.']]); } };
  const left = () => 'Still missing: ' + POINTS.filter((q) => !got()[q[0]]).map((q) => q[3]).join(' and ') + '.';
  for (const [k, x, z, name, col] of POINTS) { const y = w.h(x, z), r = grp(null, x, y, z), b = grp(r, 0, 1.3, 0); mk(b, cy(0.62, 0.62, 0.16, 28), steel('#e8b04a'), 0, 0, 0, Math.PI / 2); mk(b, tor(0.62, 0.07), glow(col), 0, 0, 0, 0, 0, 0, false); letter(b, k);
    const bm = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }); mk(r, new THREE.CylinderGeometry(0.5, 0.9, 60, 16, 1, true), bm, 0, 30, 0, 0, 0, 0, false);
    const e = w.add({ root: r, pos: V(x, y, z), update: (dt) => { r.visible = on() && !got()[k]; if (!r.visible) return; b.rotation.y += dt * 1.5; b.position.y = 1.3 + Math.sin(g.time * 2) * 0.12; bm.opacity = 0.16 + Math.sin(g.time * 3) * 0.05; if (dist2(g.player.pos, e.pos) < 1.9 && Math.abs(g.player.pos.y - y) < 3) { got()[k] = 1; g.store(); g.sound.sfx('get'); g.fx.confetti(V(x, y + 1.5, z), 30); const n = Object.keys(got()).length; g.ui.tip(`${name[0].toUpperCase() + name.slice(1)}!`, n === 3 ? 'All three points. Take them back to Needle.' : left()); } } }); }
  return M;
}
function letter(b, k) { const m = mat('#2a1f33', 0.4), L = (x, y, w, h, r = 0) => { for (const s of [-1, 1]) { const q = mk(b, rb(w, h, 0.05, 0.02), m, x * s, y, s * 0.09); q.rotation.z = r * s; } }; if (k === 'N') { L(-0.2, 0, 0.11, 0.62); L(0.2, 0, 0.11, 0.62); L(0, 0, 0.11, 0.68, 0.56); } if (k === 'E') { L(-0.17, 0, 0.11, 0.62); for (const y of [-0.25, 0, 0.25]) L(0.05, y, 0.36, 0.1); } if (k === 'W') { L(-0.27, 0, 0.1, 0.62, 0.16); L(-0.09, -0.06, 0.1, 0.46, -0.2); L(0.09, -0.06, 0.1, 0.46, 0.2); L(0.27, 0, 0.1, 0.62, -0.16); } }

// ------------------------------------------------------------ Fizz: acid or base?
function sort(w, g, Q) { const M = { start: () => play(), talk: () => play() }; const play = () => {
  const T = g.save.easy ? 7 : 4.5, L = [...S.SORT].sort(() => Math.random() - 0.5).slice(0, 10); let i = -1, ok = 0, left = 0, st = 'ready', tm = 0, h = 0;
  const p = g.ui.open(`<h2>Acid or base?</h2><p id="sq">Sour things are usually acids. Soapy, slippery things are usually bases. Get 8 of 10 right.</p><div id="sbar"><u></u></div><div id="sit">Ready?</div><div class="row two"><button class="btn acid" data-s="a">Acid</button><button class="btn base" data-s="b">Base</button></div><p id="sf">Press a button to begin.</p><button class="btn b s" data-x>Leave</button>`, () => { clearInterval(h); g.resume(); if (ok >= 8 && i >= L.length) M.finish(); }); g.halt(); const $ = (q) => p.querySelector(q);
  const next = () => { i++; if (i >= L.length) { st = 'end'; $('#sbar u').style.width = 0; $('#sit').className = ''; $('#sit').textContent = `${ok} of 10`; $('#sf').textContent = ok >= 8 ? 'Fizz is bubbling with joy! Press Leave to collect your prize.' : 'So close. Press a button to try again.'; if (ok >= 8) { g.sound.sfx('get'); p.querySelectorAll('[data-s]').forEach((b) => { b.disabled = true; }); $('[data-x]').textContent = 'Collect the prize'; } return; } st = 'ask'; left = T; $('#sit').className = ''; $('#sit').textContent = L[i][0]; $('#sf').textContent = `${i + 1} of 10`; };
  const say = (a) => { if (st === 'ready' || (st === 'end' && ok < 8)) { i = -1; ok = 0; next(); return; } if (st !== 'ask') return; const good = a === L[i][1]; if (good) ok++; st = 'show'; tm = good ? 1.1 : 2.4; g.sound.sfx(good ? 'pop' : 'nope'); $('#sit').className = L[i][1] === 'a' ? 'acid' : 'base'; $('#sf').textContent = `${good ? 'Right!' : a ? 'Not quite.' : 'Too slow.'} ${L[i][0]}: ${L[i][1] === 'a' ? 'acid' : 'base'}. ${L[i][2]}`; };
  let t0 = performance.now(); h = setInterval(() => { const t = performance.now(), dt = Math.min(0.2, (t - t0) / 1000); t0 = t; if (st === 'ask') { left -= dt; $('#sbar u').style.width = Math.max(0, left / T * 100) + '%'; if (left <= 0) say(null); } else if (st === 'show' && (tm -= dt) < 0) next(); }, 50);
  p.addEventListener('click', (e) => { if (e.target.closest('[data-x]')) return g.ui.close(); const b = e.target.closest('[data-s]'); if (b && !b.disabled) say(b.dataset.s); }); p.addEventListener('keydown', (e) => { if (e.repeat) return; const k = { ArrowLeft: 'a', KeyA: 'a', ArrowRight: 'b', KeyD: 'b' }[e.code]; if (k) { e.preventDefault(); say(k); } });
}; return M; }

// ------------------------------------------------------------ Stub: one long line
function race(w, g, Q) {
  const T = g.save.easy ? 58 : 38, R = LINE.map(([x, z], i) => { const a = LINE[Math.min(i + 1, LINE.length - 1)], b = LINE[Math.max(0, i - 1)], r = grp(w.root, x, w.h(x, z) + 1.5, z); r.rotation.y = Math.atan2(a[0] - b[0], a[1] - b[1]); const m = new THREE.MeshBasicMaterial({ color: '#ffd257', transparent: true, opacity: 0 }); mk(r, tor(1.75, 0.1), m, 0, 0, 0, 0, 0, 0, false); mk(r, tor(1.45, 0.03), m, 0, 0, 0, 0, 0, 0, false); r.visible = false; return { r, m, x, z }; });
  let i = -1, t = 0; const stop = (won) => { i = -1; R.forEach((q) => { q.r.visible = false; }); g.ui.race(null); if (won) { const b = T - t, B = g.save.best ||= {}; B.line = Math.min(B.line || 99, b); g.store(); if ((g.save.quest.gear || 0) < 2) M.finish(); else g.ui.tip('Line finished!', `${b.toFixed(1)} seconds. Your best is ${B.line.toFixed(1)}.`); } };
  w.add({ racing: () => i, update: (dt) => { if (i < 0 || g.frozen) return; t -= dt; const p = g.player.pos; R.forEach((q, k) => { const on = k >= i && k < i + 3; q.r.visible = on; if (on) { q.m.opacity = damp(q.m.opacity, k === i ? 1 : 0.35, 8, dt); q.m.color.set(k === i ? '#ffd257' : '#8fd3ff'); q.r.scale.setScalar(k === i ? 1 + Math.sin(g.time * 7) * 0.05 : 0.9); } }); g.ui.race(`Ring ${i + 1} of ${R.length}`, t, T); const q = R[i]; if (Math.hypot(p.x - q.x, p.z - q.z) < 2.5 && Math.abs(p.y + 0.9 - q.r.position.y) < 4) { g.sound.sfx('pop'); g.fx.burst(q.r.position, 14, ['#ffd257', '#fff'], 6); t += 0.3; if (++i >= R.length) { g.sound.sfx('get'); g.sound.cheer(5, 1); stop(true); return; } } if (t <= 0) { g.sound.sfx('nope'); stop(false); g.ui.tip('The ink ran dry', 'Rolling is faster than running. Talk to Stub to try again.'); } } });
  const go = () => { i = 0; t = T; g.sound.sfx('go'); g.ui.tip('Go!', 'Run through every ring before the ink runs dry'); }; const M = { start: go, talk: () => g.talk(Q.again, go) }; w.race = go; return M;
}

// ------------------------------------------------------------ Squint: stars in one line
export const FIGURES = [
  { name: 'The Kite', n: [[150, 24], [66, 100], [234, 100], [150, 206]], e: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 3]] },
  { name: 'The House', n: [[150, 18], [74, 84], [226, 84], [74, 200], [226, 200]], e: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [1, 4], [2, 3]] },
  { name: 'The Lantern', n: [[150, 14], [92, 66], [208, 66], [58, 142], [242, 142], [150, 206], [150, 104]], e: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [3, 5], [4, 5], [3, 6], [4, 6], [1, 6], [2, 6]] },
];
function stars(w, g, Q) { const M = { start: () => play(), talk: () => play() }; const play = () => {
  let f = 0, cur = null, used = new Set(), win = false; const p = g.ui.open('<h2>One line, no lifting</h2><p id="ph"></p><div id="sky"></div><div class="row"><button class="btn b s" data-r>Start again</button><button class="btn b s" data-x>Leave</button></div>', () => { g.resume(); if (win) M.finish(); }); g.halt(); p.querySelector('.card').style.width = 'min(560px,100%)'; const sky = p.querySelector('#sky'), hint = p.querySelector('#ph');
  const draw = () => { const F = FIGURES[f]; sky.innerHTML = `<svg viewBox="0 0 300 220">${F.e.map(([a, b], i) => `<line x1="${F.n[a][0]}" y1="${F.n[a][1]}" x2="${F.n[b][0]}" y2="${F.n[b][1]}" class="${used.has(i) ? 'on' : ''}"/>`).join('')}</svg>` + F.n.map(([x, y], i) => `<button data-n="${i}" class="${cur === i ? 'cur' : ''}" style="left:${x / 3}%;top:${y / 2.2}%" aria-label="Star ${i + 1}"></button>`).join(''); };
  const fresh = (m) => { cur = null; used = new Set(); hint.textContent = m || `${f + 1} of 3: ${FIGURES[f].name}. Press the stars one after another. Go along every line once, and only once.`; draw(); }; fresh();
  const hit = (n) => { const F = FIGURES[f]; if (win) return; if (cur === null) { cur = n; g.sound.sfx('pop'); draw(); return; } const k = F.e.findIndex(([a, b], i) => !used.has(i) && ((a === cur && b === n) || (b === cur && a === n))); if (k < 0) { if (n !== cur) { g.sound.sfx('nope'); hint.textContent = 'No unused line goes there. Try another star.'; } return; } used.add(k); cur = n; g.sound.sfx('pop'); draw(); if (used.size === F.e.length) { g.sound.sfx('get'); if (++f === FIGURES.length) { f--; win = true; hint.innerHTML = 'All three! <b>Press Leave to collect your prize.</b>'; p.querySelector('[data-x]').textContent = 'Collect the prize'; return; } setTimeout(() => fresh(), 700); } else if (!F.e.some(([a, b], i) => !used.has(i) && (a === cur || b === cur))) { g.sound.sfx('nope'); hint.innerHTML = 'Stuck! Press <b>Start again</b>. Hint: begin at a star with an <b>odd</b> number of lines.'; } };
  p.addEventListener('click', (e) => { if (e.target.closest('[data-x]')) return g.ui.close(); if (e.target.closest('[data-r]')) return win ? 0 : fresh(); const b = e.target.closest('[data-n]'); if (b) { const n = +b.dataset.n; hit(n); sky.querySelector(`[data-n="${n}"]`)?.focus({ preventScroll: true }); } });
}; return M; }
void el;
