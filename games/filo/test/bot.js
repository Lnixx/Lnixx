// A robot player. It only presses the buttons a person has: stick, jump, plug,
// tool, swap, dash and slam. Runs inside the page.
(() => {
  const g = window.__game, I = g.input, D = 1 / 60; I.bot = { x: 0, y: 0 }; const log = [];
  const P = () => g.player, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const B = window.bot = { log, note: (s) => log.push(s),
    step() { if (g.ui.queue) { g.ui.queue.n = 1e4; g.ui.queue.t = 1; I.press('act'); I.release('act'); } if (g.ui.panel) g.ui.panel.querySelector('[data-x]')?.click(); g.step(D); g.cam.shake = 0; },
    aim(x, z) { const p = P().pos; g.cam.yaw = Math.atan2(p.x - x, p.z - z); },
    tap(k) { I.press(k); B.step(); I.release(k); },
    idle(s) { I.bot.x = I.bot.y = 0; I.bot.glide = false; for (let i = 0; i < s * 60; i++) B.step(); },
    settle() { let n = 0; I.bot.x = I.bot.y = 0; I.bot.glide = false; ['jump', 'slam', 'tool', 'act'].forEach((k) => I.release(k)); while ((g.ui.queue || g.ui.panel || g.halted || g.timers.length || g.cam.focus || !P().grounded) && n++ < 900) B.step(); },
    face(x, z) { B.aim(x, z); I.bot.y = 0.2; for (let i = 0; i < 5; i++) { B.aim(x, z); B.step(); } I.bot.y = 0; B.step(); },
    /** Walks, jumps, double-jumps and glides towards a point. */
    go(to, o = {}) {
      const [x, y, z] = to, r = o.r || 1.1, T = o.t || 14; let t = 0, base = g.stats.falls, stuck = 0, lx = 0, lz = 0;
      while (t < T) { const p = P(), q = p.pos, dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz); if (g.level !== (B.lv || g.level)) return true; if (d < r && Math.abs(q.y - y) < 1.3 && (p.grounded || o.air)) { I.bot.y = 0; I.bot.glide = false; I.release('jump'); return true; }
        if (g.stats.falls > base) { if (o.once) return false; base = g.stats.falls; B.note(`fell near ${q.x.toFixed(0)},${q.y.toFixed(0)},${q.z.toFixed(0)} going to ${to}`); if (++B.falls > 14) return false; }
        B.aim(x, z); I.bot.y = p.grounded ? Math.min(1, Math.max(0.35, d / 1.6)) : d < 0.35 ? 0 : Math.min(1, d / 2.2); const ux = dx / (d || 1), uz = dz / (d || 1), W = g.world.phys;
        if (p.grounded) { I.bot.glide = false; const ah = W.ground(q.x + ux * 0.95, q.z + uz * 0.95, q.y + 0.6, q.y - 1.2), up = y > q.y + 0.6 && d < (o.near || 4.2); stuck = Math.hypot(q.x - lx, q.z - lz) < 0.02 ? stuck + 1 : 0; if ((!ah && d > r) || (up && !o.walk) || stuck > 14) { I.press('jump'); stuck = 0; } }
        else { const v = p.vel.y, below = W.ground(q.x + ux * 0.6, q.z + uz * 0.6, q.y + 0.4, q.y - 2.2); if (p.airJumps > 0 && v < (y > q.y - 0.5 ? 1.5 : -2) && !(below && below.y > y - 1) && !p.swing && (d > 1.6 || y > q.y + 0.4)) { I.release('jump'); I.press('jump'); } if (p.airJumps === 0 && v < 0 && d > 1) I.bot.glide = true; if (d < 0.8) I.bot.glide = false; }
        lx = q.x; lz = q.z; B.step(); if (p.vel.y < 0) I.release('jump'); t += D; }
      I.bot.y = 0; const q = P().pos; B.note(`did not reach ${to}; at ${q.x.toFixed(1)},${q.y.toFixed(1)},${q.z.toFixed(1)}`); return false; },
    path(pts, o) { for (const p of pts) if (!B.go(p, o)) return false; return true; },
    /** Presses the tool button at something. */
    use(kind, x, z) { let n = 0; while (g.save.tool !== kind && n++ < 4) B.tap('cycle'); B.face(x, z); B.tap('tool'); },
    swing(list, land) { // chain of sockets, then a landing point
      let k = 0, t = 0; const s = list.map(([x, z]) => g.world.sockets.find((q) => Math.hypot(q.pos.x - x, q.pos.z - z) < 1)); const goal = () => (k < s.length ? s[k].pos : { x: land[0], z: land[2] });
      I.press('jump'); while (t < 40) { const p = P(), n = goal(), q = p.pos; B.aim(n.x, n.z); I.bot.y = 1; if (p.swing) { const i = s.indexOf(p.swing.s); if (i >= 0 && i >= k) k = i + 1; const m = goal(), dx = m.x - p.swing.s.pos.x, dz = m.z - p.swing.s.pos.z, l = Math.hypot(dx, dz), off = ((q.x - p.swing.s.pos.x) * dx + (q.z - p.swing.s.pos.z) * dz) / l, vf = (p.vel.x * dx + p.vel.z * dz) / l; I.bot.y = vf > 0 ? 1 : -1; if (off > 2.2 && vf > 2.5 && p.vel.y > -1) { I.release('jump'); I.press('jump'); } } else { if (k < s.length && p.target === s[k] && !p.grounded) I.press('act'); if (p.vel.y < 0 && p.airJumps > 0 && k < s.length && q.y < s[k].pos.y - 6) I.press('jump'); if (k >= s.length) { I.release('jump'); return B.go(land); } if (p.grounded && t > 1) I.press('jump'); }
        B.step(); I.release('act'); if (p.vel.y < 0) I.release('jump'); t += D; } B.note('swing timed out at socket ' + k); return false; },
    async until(fn, ms = 4000) { const t = Date.now(); while (!fn() && Date.now() - t < ms) { for (let i = 0; i < 4; i++) B.step(); await wait(10); } return !!fn(); },
    /** Fight loop: keeps moving, jumps rings and bars, and lets `atk` choose attacks. */
    async fight(atk, T = 300) {
      let t = 0; const b = () => g.boss; while (!b() && t < 20) { B.step(); t += D; } if (!b()) return 'boss never started'; t = 0; B.naps = g.stats.naps; const boss = b(); while (t < T && boss.state !== 'done') { const w = g.world, p = P(), q = p.pos, c = boss.c; if (g.stats.naps > B.naps) return `out of power with boss at ${boss.hp}`;
        I.bot.x = I.bot.y = 0; atk(boss, t); if (p.grounded) { let danger = false; for (const e of w.ents) if (e.root?.geometry?.type === 'TorusGeometry' && e.root.material.transparent) { const R = e.root.scale.x, d = Math.hypot(q.x - e.root.position.x, q.z - e.root.position.z); if (d - R > 0 && d - R < 2.4) danger = true; } const bar = (a, L) => { const d = Math.hypot(q.x - c.x, q.z - c.z), da = Math.atan2(Math.sin(a - Math.atan2(q.x - c.x, q.z - c.z)), Math.cos(a - Math.atan2(q.x - c.x, q.z - c.z))); return d < L + 1 && Math.abs(da) * d < 2.1; }; if (boss.H && Math.abs(boss.vs) > 0.2) for (const h of boss.H) if (bar(h.a, h.l)) danger = true; if (boss.beams?.visible) for (let i = 0; i < 3; i++) if (bar(boss.ba + i * Math.PI * 2 / 3, 18)) danger = true; if (boss.ph === 'jet' && bar(boss.ja, 16)) danger = true; if (danger) { I.press('jump'); } } else if (p.vel.y < 0) I.release('jump');
        B.step(); t += D; if ((t * 60 | 0) % 600 === 0) await wait(0); } return boss.state === 'done' ? `won in ${t.toFixed(0)} s, ${g.cells} cells left` : `time ran out with boss at ${boss.hp}`; },
    /** Runs around the arena, away from marked circles. */
    dodge(boss, r = 10.5, dir = 1) { const q = P().pos, c = boss.c, a = Math.atan2(q.x - c.x, q.z - c.z) + 0.35 * dir, x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r; B.aim(x, z); I.bot.y = 1; },
    seek(x, z) { B.aim(x, z); I.bot.y = Math.min(1, Math.hypot(x - P().pos.x, z - P().pos.z) / 1.5); },
    enter(id, tools = {}) { g.save.tools = tools; g.enter(id); B.lv = id; g.ui.root.querySelector('#card')?.remove(); B.idle(0.3); }, falls: 0 };
  g.ui.layer.innerHTML = ''; g.begin(); g.ui.queue = null; g.ui.dlg?.remove(); g.timers.length = 0;
})();
