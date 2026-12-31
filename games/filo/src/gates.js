// The ten great worlds, opened from inside the big game: same hero, same metal
// and hat, same bolts. A gate pours Zeebaq in, and the end of the run pours it out.
import { tint } from './words.js';
import { THREE } from './util.js';
import { setup, setPlay, World, cam, Z, glow, wake, SFX } from '../ideas/engine.js';
import { WORLDS } from '../ideas/worldtext.js';
import { PLAY, LINES } from '../ideas/questtext.js';
import { DEF } from '../ideas/questdef.js';
import { GUNS } from '../ideas/extra.js';
import { MERC, SAFE, GIANT, TIPS, WOW } from '../ideas/gametext.js';
import { wear } from './journal.js';
import { guns } from './gun.js';

const { min, max, abs, hypot, ceil } = Math, clamp = (v, a, b) => min(b, max(a, v));
export const two = ([a, b]) => `<t-x><t-e>${a}</t-e><t-a lang="ar" dir="rtl">${b}</t-a></t-x>`;
export const wName = (i) => [WORLDS[i].n, WORLDS[i].a];
const HTML = `<div class="hit"></div><div class="who"></div><div class="cnt"><i class="g"></i><span class="n">0</span><i class="r"></i><span class="k">0</span></div><div class="msg" aria-live="polite" hidden></div><div class="lens"></div><div class="dot"></div><div class="ammo"></div><div class="wow d" hidden></div>
<div class="stick"><div></div></div><button class="pad act"></button><button class="pad run">${two(['Sprint', 'أسرع'])}</button><button class="pad ham">${two(['Hammer', 'مطرقة'])}</button><div class="guns">${GUNS.map((g, i) => `<button data-g="${i}">${two(g.n)}</button>`).join('')}</div><button class="pad fire">${two(['Spark', 'أطلق'])}</button><button class="pad scope">${two(['Scope', 'منظار'])}</button><button class="pad out">${two(['Leave', 'اخرج'])}</button>
<div class="fin" hidden><div></div><nav><button class="btn home">${two(['Back to the land', 'ارجع إلى الأرض'])}</button><button class="btn b again">${two(['Again', 'مرة أخرى'])}</button></nav></div><div class="load"><div class="d"></div><p></p></div>`;
const blank = () => ({ sx: 0, sy: 0, tap: 0, hold: 0, dash: 0, ham: 0, ax: 0, ay: 0, fire: 0, scope: 0, shot: 0, pick: null });
const JUMP = ['Space', 'KeyK'], MOVE = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1] };

export class Gates {
  constructor(g) {
    this.g = g; this.on = false; this.inp = blank(); this.held = new Set(); this.st = { x: 0, y: 0, id: null }; const e = this.el = document.createElement('div'); e.id = 'tw'; e.hidden = true; e.innerHTML = HTML; document.body.append(e); this.$ = (s) => e.querySelector(s); this.quick = 0; this.wire();
  }
  ready() {
    if (this.set) return; this.set = 1; const g = this.g, z = {}; Object.defineProperty(z, 'bank', { get: () => g.save.bolts, set: (v) => { g.save.bolts = v; } }); Object.defineProperty(z, 'guns', { get: () => guns(g.save) }); for (const k of ['own', 'metal', 'hat', 'on', 'cave', 'sparks', 'wake', 'gift']) Object.defineProperty(z, k, { get: () => g.save.z[k], set: (v) => { g.save.z[k] = v; } });
    setup({ R: g.r, save: z, keep: () => g.store(), finUp: () => !this.$('.fin').hidden && this.$('.fin'), vol: () => g.save.set.fx * 1.2 });
  }
  /** Steps through a gate. done(finished) runs when the hero is back. */
  open(i, done) {
    const g = this.g; if (this.on) return; this.on = true; this.i = i; this.done = done; this.w = null; this.live = false; g.input.unlock(); g.input.clear(); document.body.classList.add('in-tw'); this.el.hidden = false; this.$('.fin').hidden = true; this.$('.load').hidden = false; this.$('.load .d').innerHTML = two(wName(i)); this.$('.load p').innerHTML = two(PLAY[i].d); this.$('.msg').hidden = true; g.sound.setDuck(0); wake();
    setTimeout(() => { if (!this.on) return; this.ready(); const R = g.r; this.was = [R.toneMappingExposure, R.toneMapping]; Z.dress(g.save.z.metal, g.save.z.suit); Z.hat(g.save.z.hat); Z.big = g.save.z.on.hammer ? 1.5 : 1; this.w = new World(i); Z.gun = g.save.gun || 0; this.hero = Z; const mine = guns(g.save); [...this.$('.guns').children].forEach((b, k) => { b.hidden = !mine.includes(k); }); this.$('.guns').hidden = mine.length < 2; this.start(); this.frame(1 / 60); this.live = true; this.$('.load').hidden = true; }, 60);
  }
  start() { const w = this.w; setPlay(true); w.reset(); w.paid = 0; w.enter(); this.inp = blank(); this.held.clear(); this.stickOff(); this.pk = ''; this.mk = null; this.wo = -1; this.gk = ''; this.$('.fin').hidden = true; this.$('.who').innerHTML = two(wName(this.i)); }
  pay() { const g = this.g, z = g.save.z, w = this.w, i = this.i; if (!w || w.paid) return; w.paid = 1; g.save.bolts += w.n + w.woke; if (w.done) { this.won = true; z.sparks[i] = max(z.sparks[i] || 0, w.n); z.wake[i] = max(z.wake[i] || 0, w.woke); } g.store(); }
  close() {
    const g = this.g, w = this.w; if (!this.on || !w) return; this.pay(); setPlay(false); this.on = this.live = false; this.w = null; const won = this.won; this.won = false; w.scene.remove(Z.mesh, ...Z.shade); for (const s of [w.scene, w.cv?.scene]) s?.traverse((o) => { o.geometry?.dispose?.(); if (o !== Z.mesh) for (const m of [].concat(o.material || [])) m.dispose?.(); }); w.cube?.dispose?.(); for (const k of ['a', 'b', 'c']) glow[k]?.dispose?.(); g.r.setRenderTarget(null); [g.r.toneMappingExposure, g.r.toneMapping] = this.was; g.r.shadowMap.needsUpdate = true; cam.clearViewOffset(); this.el.hidden = true; document.body.classList.remove('in-tw', 'tw-ar', 'tw-sc'); g.input.clear(); g.sound.setDuck(1); g.lt = 0; wear(g); this.done?.(won);
  }
  frame(dt) {
    if (!this.w) return; const n = max(1, ceil(dt / 0.0175)); for (let k = 0; k < n; k++) this.step(dt / n); if (globalThis.__still) return; this.draw(dt);
  }
  draw(dt = 0) { const g = this.g; glow.on = g.q !== 'low'; if (this.w.fr0 = ((this.w.fr0 || 0) + 1) % 6) { /* the mirror on the silver is redrawn now and then */ } else this.w.mirror(); this.w.draw(g.W, g.H, dt); }
  step(dt) {
    const w = this.w, I = this.inp, h = [0, 0]; for (const k of this.held) { h[0] += MOVE[k][0]; h[1] += MOVE[k][1]; } I.sx = clamp(this.st.x + h[0], -1, 1); I.sy = clamp(this.st.y + h[1], -1, 1); let a = I; if (w.ar) { const ar = [0, 0]; for (const k of this.held) if (k.startsWith('Arrow')) { ar[0] += MOVE[k][0]; ar[1] += MOVE[k][1]; } I.sx = clamp(I.sx - ar[0], -1, 1); I.sy = clamp(I.sy - ar[1], -1, 1); I.ax += ar[0] * dt * 1.5; I.ay += ar[1] * dt * 1.1; I.tap = I.ham = 0; if (I.shot) this.quick = 0.25; } else I.scope = 0; this.quick = max(0, this.quick - dt); if (this.quick && !I.fire && !w.ar?.held) { a = { ...I, fire: 1 }; this.quick = 0; } if (this.auto) { a = w.bot(); a.bot = 1; }
    w.step(dt, a); I.tap = I.ham = I.ax = I.ay = I.scope = I.shot = 0; I.pick = null; this.hud();
  }
  hud() {
    const w = this.w, c = this.i, T = WORLDS[c], $ = this.$; let m = '', t = null; const cv = w.inCave && w.cv, wave = w.ar ? w.ar.wave : -1;
    if (cv) { if (cv.done) { m = 'cf' + (cv.done > 3.4 ? 1 : 0); t = cv.done > 3.4 ? SAFE : MERC[c]; } else if (cv.got >= 6) { m = 'cp'; t = TIPS.plate; } else if (cv.t < 5) { m = 'cb'; t = TIPS.beads; } }
    else if (w.done > 1.2) m = 'end';
    else if (w.say && w.t - w.say.t < 3.4) { m = 'g' + w.say.k; t = GIANT[c][w.say.k]; }
    else if (w.ar) { if (w.ar.tipT && w.t - w.ar.tipT < 3) { m = 'h' + Z.gun; t = GUNS[Z.gun].h; } else if (wave === 3 && w.t - w.ar.new < 4) { m = 'boss'; t = TIPS.boss; } else if (wave === 0 && w.t - w.ar.new < 3) { m = 'sw'; t = TIPS.swarm; } else if (wave === 1 && w.t - w.ar.new < 3) { m = 'h2' + Z.gun; t = GUNS[Z.gun].h; } }
    else if (w.q3 && !w.done) { m = 'q' + w.shut + (w.nudge || 0); t = w.shut || w.nudge ? ['Good try! Take the other door.', 'محاولة جيدة! خذ الباب الآخر.'] : T.q; }
    else if (c === 9 && w.sent !== null && !w.open) { const n = w.sent, s = w.said && w.said[0] === n ? w.said[1] : 0, L = LINES[n]; m = `s${n}.${s}`; t = s > 1 ? [`${L[0][0]} ${L[s][0]}? Ha! Try again.`, `${L[0][1]} ${L[s][1]}؟ هههه! حاول مرة أخرى.`] : s ? [`${L[0][0]} ${L[1][0]}.`, `${L[0][1]} ${L[1][1]}.`] : [`${L[0][0]} …`, `${L[0][1]} …`]; }
    else if (w.tip === 'cave' && w.t - w.tipT < 3 && !w.caveOk) { m = 'cave'; t = TIPS.cave; }
    else if (w.intro <= 0 && w.time < 9) { m = w.time < 4.5 ? 'hint' : 'h9'; t = w.time < 4.5 ? PLAY[c].h : DEF[c].cam ? TIPS.side : TIPS.run; }
    if (m !== this.mk) { this.mk = m; $('.msg').hidden = !t; if (t) { $('.msg').innerHTML = two(t); tint($('.msg')); } const end = m === 'end'; $('.fin').hidden = !end; if (end) { this.pay(); $('.fin div').innerHTML = `<p>${two(T.f)}</p><p class="wise">${two(T.w)}</p><p class="sum">${two([`${w.n} sparks and ${w.woke} robots woken`, `${w.n} شرارة و${w.woke} روبوتًا مستيقظًا`])}</p>`; tint($('.fin div')); $('.home').focus({ preventScroll: true }); } }
    const wo = w.wow && w.t - w.wow.t < 1.3 && !m ? w.wow.w : -1; if (wo !== this.wo) { this.wo = wo; $('.wow').hidden = wo < 0; if (wo >= 0) $('.wow').innerHTML = two(WOW[wo]); }
    $('.n').textContent = cv ? `${cv.got} / 6` : w.n; $('.k').textContent = w.woke; const ar = !!w.ar && !w.ar.end, B = document.body.classList; B.toggle('tw-ar', ar); B.toggle('tw-sc', ar && !!w.aim.on);
    if (ar) { $('.dot').classList.toggle('lock', !!w.lock); $('.dot').classList.toggle('calm', w.aim.still > 0.85); const a = `${Z.gun}.${w.ar.ammo[Z.gun]}.${w.ar.rl > 0}`; if (a !== this.gk) { this.gk = a; $('.ammo').textContent = w.ar.rl > 0 ? '…' : `${w.ar.ammo[Z.gun]} / ${GUNS[Z.gun].mag}`; [...$('.guns').children].forEach((b, i) => { b.classList.toggle('on', i === Z.gun); b.setAttribute('aria-pressed', i === Z.gun); }); } }
    const k = '' + (w.inCave || w.open); if (k !== this.pk) { this.pk = k; $('.act').innerHTML = two(w.inCave || w.open ? ['Jump', 'اقفز'] : PLAY[c].b); }
  }
  stickOff() { const s = this.st; s.id = null; s.x = s.y = 0; const e = this.$('.stick'); e.style.left = e.style.top = ''; e.firstChild.style.transform = ''; }
  wire() {
    const $ = this.$, I = () => this.inp, press = (el, dn, up) => { el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); try { el.setPointerCapture(e.pointerId); } catch { /* fine */ } el.classList.add('down'); dn(e); }); for (const k of ['pointerup', 'pointercancel']) el.addEventListener(k, () => { el.classList.remove('down'); up?.(); }); el.addEventListener('contextmenu', (e) => e.preventDefault()); };
    press($('.act'), () => { I().tap = I().hold = 1; }, () => { I().hold = 0; }); press($('.run'), () => { I().dash = 1; }, () => { I().dash = 0; }); press($('.ham'), () => { I().ham = 1; }); press($('.scope'), () => { I().scope = 1; }); for (const b of $('.guns').children) press(b, () => { I().pick = +b.dataset.g; });
    const turn = (x, y, k) => { I().ax += x * k; I().ay -= y * k; }; { const f = $('.fire'); let x = 0, y = 0, on = 0; press(f, (e) => { I().fire = I().shot = 1; x = e.clientX; y = e.clientY; on = 1; }, () => { I().fire = 0; on = 0; }); f.addEventListener('pointermove', (e) => { if (!on) return; turn(e.clientX - x, e.clientY - y, 0.0048); x = e.clientX; y = e.clientY; }); }
    $('.out').onclick = () => this.close(); $('.home').onclick = () => { SFX.pop?.(); this.close(); }; $('.again').onclick = () => { this.start(); $('.hit').focus?.(); };
    const A = $('.hit'), S = this.st; let drag = null, hp = null; const stick = (e) => { S.id = e.pointerId; S.ox = e.clientX; S.oy = e.clientY; $('.stick').style.left = e.clientX - 62 + 'px'; $('.stick').style.top = e.clientY - 62 + 'px'; };
    A.addEventListener('pointerdown', (e) => { const w = this.w; if (!w) return; try { A.setPointerCapture(e.pointerId); } catch { /* fine */ } if (w.ar) { if (e.pointerType === 'mouse') { if (e.button === 2) I().scope = 1; else I().fire = I().shot = 1; } else if (e.clientX < innerWidth * 0.42 && S.id === null) stick(e); else drag = [e.pointerId, e.clientX, e.clientY]; return; } if (e.clientX < innerWidth * 0.55 && S.id === null && e.pointerType !== 'mouse') stick(e); else { I().tap = I().hold = 1; hp = e.pointerId; } });
    A.addEventListener('pointermove', (e) => { const w = this.w; if (!w) return; if (w.ar && e.pointerId !== S.id) { if (e.pointerType === 'mouse') turn(e.movementX, e.movementY, 0.0026); else if (drag && drag[0] === e.pointerId) { turn(e.clientX - drag[1], e.clientY - drag[2], 0.0052); drag[1] = e.clientX; drag[2] = e.clientY; } return; } if (e.pointerId === S.id) { let x = e.clientX - S.ox, y = e.clientY - S.oy; const l = hypot(x, y); if (l > 46) { x *= 46 / l; y *= 46 / l; } $('.stick').firstChild.style.transform = `translate(${x}px,${y}px)`; const f = (v) => (abs(v) < 0.12 ? 0 : v); S.x = f(x / 46); S.y = f(-y / 46); } });
    for (const k of ['pointerup', 'pointercancel']) A.addEventListener(k, (e) => { if (e.pointerId === S.id) this.stickOff(); if (e.pointerId === hp) I().hold = 0; if (drag && drag[0] === e.pointerId) drag = null; if (e.pointerType === 'mouse') I().fire = I().hold = 0; }); A.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => { if (!this.on || !this.w) return; if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); return this.close(); } if (!$('.fin').hidden) return; const k = e.code, w = this.w, q = I(); if (MOVE[k]) this.held.add(k); else if (JUMP.includes(k)) { if (!e.repeat) q.tap = q.shot = 1; q.hold = 1; if (w.ar) q.fire = 1; } else if (k.startsWith('Shift')) { if (!e.repeat) { q.dash = 1; if (w.ar) q.scope = 1; } } else if (k === 'KeyJ' || k === 'KeyX' || k === 'KeyC') { if (!e.repeat) { q.ham = 1; if (w.ar) q.shot = q.fire = 1; } } else if (k === 'KeyF' || k === 'KeyE') { if (!e.repeat) q.scope = 1; } else if (/^Digit[1-4]$/.test(k)) q.pick = +k[5] - 1; else return; e.preventDefault(); }, true);
    addEventListener('keyup', (e) => { if (!this.on) return; this.held.delete(e.code); if (JUMP.includes(e.code) || e.code === 'KeyJ') I().hold = I().fire = 0; if (e.code.startsWith('Shift')) I().dash = 0; }); addEventListener('blur', () => { this.held.clear(); I().hold = I().fire = I().dash = 0; });
  }
}
void THREE;
