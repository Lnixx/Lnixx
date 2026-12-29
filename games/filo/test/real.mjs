// Checks the parts the robot player skips: real keys, real touches, sound and saving.
import { open } from './lib.mjs';
const out = [], T = (n, ok, more = '') => out.push([n, !!ok, more]);
const prep = (p) => p.evaluate(() => { const g = __game; g.ui.layer.innerHTML = ''; g.begin(); g.film?.end(); g.ui.queue = null; g.ui.dlg?.remove(); g.timers.length = 0; g.enter('hub', 'town'); g.run(0.5); });
const pos = (p) => p.evaluate(() => [...__game.player.pos.toArray(), __game.player.vel.y, __game.cam.yaw]);
const run = (p, s) => p.evaluate((s) => __game.run(s), s);
async function keys() {
  const { b, p, errors } = await open({ size: { width: 700, height: 420 } });
  await p.click('text=Play'); await run(p, 0.2); T('keys: Play button starts the game', await p.evaluate(() => __game.running)); await prep(p);
  const a = await pos(p); await p.keyboard.down('KeyW'); await run(p, 0.6); await p.keyboard.up('KeyW'); const c = await pos(p); T('keys: W walks', Math.hypot(c[0] - a[0], c[2] - a[2]) > 2);
  await run(p, 0.4); const d = await pos(p); await p.keyboard.down('ArrowLeft'); await run(p, 0.4); await p.keyboard.up('ArrowLeft'); const e = await pos(p); T('keys: arrows walk', Math.hypot(e[0] - d[0], e[2] - d[2]) > 1);
  await run(p, 0.4); const y0 = (await pos(p))[1]; await p.keyboard.down('Space'); await run(p, 0.25); const y1 = (await pos(p))[1]; await p.keyboard.up('Space'); await p.keyboard.down('Space'); await run(p, 0.25); const y2 = (await pos(p))[1]; T('keys: Space jumps, twice goes higher', y1 > y0 + 1 && y2 > y1 + 0.5, `${(y1 - y0).toFixed(1)} m then ${(y2 - y0).toFixed(1)} m`);
  await run(p, 0.8); const v = (await pos(p))[3]; T('keys: holding Space glides', v > -4, `falling at ${v.toFixed(1)} m/s`); await p.keyboard.up('Space'); await run(p, 1.5);
  const f = await pos(p); await p.keyboard.press('ShiftLeft', { delay: 30 }); await run(p, 0.25); const h = await pos(p); T('keys: Shift dashes', Math.hypot(h[0] - f[0], h[2] - f[2]) > 1.5);
  await p.keyboard.press('Escape'); await run(p, 0.1); T('keys: Esc pauses', await p.evaluate(() => !!document.querySelector('.panel'))); await p.keyboard.press('Escape'); await run(p, 0.1); T('keys: Esc resumes', await p.evaluate(() => !document.querySelector('.panel') && !__game.halted));
  await p.keyboard.down('KeyW'); await p.evaluate(() => window.dispatchEvent(new Event('blur'))); await run(p, 0.5); const i = await pos(p); await run(p, 0.5); const j = await pos(p); T('keys: leaving the window lets go of keys', Math.hypot(j[0] - i[0], j[2] - i[2]) < 0.3); await p.keyboard.up('KeyW');
  T('keys: no page errors', !errors.length, errors[0]); await b.close();
}
async function touch() {
  const { b, p, errors } = await open({ size: { width: 780, height: 360 }, touch: true }); await p.tap('text=Play'); await prep(p); await p.evaluate(() => { __game.save.tools = { magnet: 1, flasks: 1, coil: 1 }; __game.ui.refresh(); }); const cdp = await p.context().newCDPSession(p);
  const box = await p.evaluate(() => { const r = document.querySelector('#stick').getBoundingClientRect(), q = {}; for (const b of document.querySelectorAll('.tb')) { const s = b.getBoundingClientRect(); if (s.width) q[b.dataset.a] = [s.left + s.width / 2, s.top + s.height / 2, s.width]; } return { s: [r.left + r.width / 2, r.top + r.height / 2], q }; }).catch((e) => { T('touch: stick found', false, e.message); return null; }); if (!box) { await b.close(); return; }
  const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const a = await pos(p); await send('touchStart', [box.s]); await send('touchMove', [[box.s[0], box.s[1] - 45]]); await run(p, 0.6); const c = await pos(p); T('touch: stick walks', Math.hypot(c[0] - a[0], c[2] - a[2]) > 2);
  await send('touchStart', [[box.s[0], box.s[1] - 45], box.q.jump]); await run(p, 0.25); const d = await pos(p); T('touch: jump while walking, two fingers', d[1] > c[1] + 1 && Math.hypot(d[0] - c[0], d[2] - c[2]) > 0.8); await send('touchEnd', []); await run(p, 1.2);
  const y = (await pos(p))[4]; await send('touchStart', [[430, 90]]); for (let i = 1; i < 6; i++) await send('touchMove', [[430 + i * 18, 90]]); await run(p, 0.1); await send('touchEnd', []); T('touch: dragging turns the camera', Math.abs((await pos(p))[4] - y) > 0.2);
  T('touch: buttons are at least 44 px', Object.values(box.q).every((q) => q[2] >= 44), Object.values(box.q).map((q) => Math.round(q[2])).join(' ')); T('touch: no page errors', !errors.length, errors[0]); await b.close();
}
async function sound() {
  const { b, p, errors } = await open({ size: { width: 480, height: 300 } });
  await p.evaluate(() => { const o = AudioNode.prototype.connect; AudioNode.prototype.connect = function (d, ...r) { if (d instanceof AudioDestinationNode) { const an = window.__an = this.context.createAnalyser(); an.fftSize = 2048; o.call(this, an); } return o.call(this, d, ...r); }; });
  await p.click('text=Play'); await prep(p); await p.evaluate(() => setInterval(() => __game.sound.update(), 60)); await p.waitForTimeout(300);
  const meter = (ms) => p.evaluate(async (ms) => { const an = window.__an; if (!an) return null; const d = new Float32Array(2048); let pk = 0, s = 0, n = 0; const t = performance.now(); while (performance.now() - t < ms) { an.getFloatTimeDomainData(d); for (const x of d) { pk = Math.max(pk, Math.abs(x)); s += x * x; n++; } await new Promise((q) => setTimeout(q, 40)); } return [pk, Math.sqrt(s / n)]; }, ms);
  for (const n of ['town', 'ferro', 'litmus', 'gear', 'tower', 'boss', 'storm', 'finale']) { await p.evaluate((n) => __game.sound.play(n), n); await p.waitForTimeout(500); const m = await meter(1500); T(`sound: ${n} can be heard`, m && m[1] > 0.002 && m[0] <= 1, m ? `peak ${m[0].toFixed(2)}, level ${m[1].toFixed(3)}` : 'no sound'); }
  await p.evaluate(() => __game.sound.play(null)); await p.waitForTimeout(1200); await p.evaluate(() => ['jump', 'get', 'spin', 'slam', 'fix'].forEach((s, i) => setTimeout(() => __game.sound.sfx(s), i * 220))); const m = await meter(1500); T('sound: effects play without clipping', m && m[0] > 0.02 && m[0] <= 1, m && `peak ${m[0].toFixed(2)}`); T('sound: no page errors', !errors.length, errors[0]); await b.close();
}
async function save() {
  const { b, p, errors } = await open({ size: { width: 700, height: 420 } }); await prep(p);
  await p.evaluate(() => { const g = __game; g.save.bolts = 77; g.save.tools = { magnet: 1 }; g.save.fuses.ferro = [1, 0, 1]; g.enter('ferro'); g.store(); }); await p.reload(); await p.waitForFunction(() => window.__game?.world); T('save: title offers to continue', await p.evaluate(() => /continue/i.test(document.body.textContent)));
  await p.click('text=/continue/i'); await p.waitForTimeout(400); const s = await p.evaluate(() => ({ l: __game.level, b: __game.save.bolts, f: __game.save.fuses.ferro, t: !!__game.save.tools.magnet, card: document.querySelector('#card')?.textContent })); T('save: continues in the same land with everything kept', s.l === 'ferro' && s.b >= 77 && s.b < 90 && s.f[0] && !s.f[1] && s.t, JSON.stringify(s)); T('save: no page errors', !errors.length, errors[0]); await b.close();
}
const all = { keys, touch, sound, save }, want = process.argv.slice(2);
await Promise.all(Object.entries(all).filter(([n]) => !want.length || want.includes(n)).map(([n, f]) => f().catch((e) => T(n + ' crashed', false, e.message.split('\n')[0])))); const bad = out.filter((o) => !o[1]).length; for (const [n, ok, m] of out.sort((a, b) => (a[0] < b[0] ? -1 : 1))) console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${m ? ` (${m})` : ''}`); console.log(bad ? `${bad} checks failed` : 'everything passed'); process.exit(bad ? 1 : 0);
