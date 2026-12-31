// English and Arabic, side by side. The game writes English; this file watches the
// interface and puts the Arabic line next to every English one. Which of the two is
// shown is only a class on the page, so switching is instant.
import { AR } from './ar.js';
import { tintPair, tint } from './words.js';

const norm = (s) => s.replace(/\s+/g, ' ').trim(), esc = (s) => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
const plain = new Map(), forms = [], cache = new Map();
for (const [k, v] of Object.entries(AR)) { if (!/\{\d\}/.test(k)) { plain.set(k, v); continue; } const ids = []; const re = new RegExp('^' + esc(k).replace(/\{(\d)\}/g, (_, n) => { ids.push(+n); return '(.*?)'; }) + '$'); forms.push({ re, ids, v, w: k.replace(/\{\d\}|<[^>]*>/g, '').length }); }
forms.sort((a, b) => b.w - a.w);
const sub = (c) => tr(c) ?? (c.includes('</kbd> <kbd>') ? c.split('</kbd> <kbd>').map((k) => tr(k) ?? k).join('</kbd> <kbd>') : c);
/** Arabic for an English line, or null when there is nothing to translate. */
export function tr(s, quiet) {
  s = norm(s); if (!/[A-Za-z]{2}/.test(s)) return null; const p = plain.get(s); if (p !== undefined) return p; if (cache.has(s)) return cache.get(s); let out = null; if (s.startsWith('· ')) { const r = tr(s.slice(2), quiet); return r && '· ' + r; } const b = /^<(b|kbd)>([^<]*)<\/\1>$/.exec(s);
  if (b) { const t = tr(b[2]); out = t && `<${b[1]}>${t}</${b[1]}>`; } else for (const f of forms) { const m = f.re.exec(s); if (!m) continue; const a = {}; f.ids.forEach((id, i) => { const c = m[i + 1]; a[id] = (/^\s/.test(c) ? ' ' : '') + sub(c.trim()) + (/\s$/.test(c) ? ' ' : ''); }); out = f.v.replace(/\{(\d)\}/g, (_, n) => a[n] ?? ''); break; }
  if (out === null && !quiet) for (const q of s.matchAll(/[.!?] (?=[A-Z])/g)) { const l = s.slice(0, q.index + 1), r = s.slice(q.index + 2), L = tr(l, 1) || tr(l.slice(0, -1), 1), R = L && tr(r, 1); if (R) { out = L.replace(/[.!؟]$/, '') + (l.endsWith('.') ? '. ' : l.slice(-1) + ' ') + R; break; } }
  if (quiet) return out;
  if (cache.size > 600) cache.clear(); cache.set(s, out); if (out === null && globalThis.__miss) globalThis.__miss.add(s); return out;
}
export let mode = 'both';
const fresh = new Set(); // things drawn on canvas, which must be told when the language changes
export const onLang = (f) => { fresh.add(f); return () => fresh.delete(f); };
export function setLang(m) { m = m === 'ar' || m === 'en' ? m : 'both'; const c = document.documentElement.classList, same = m === mode && c.contains('l-' + m); if (same) return; c.remove('l-both', 'l-ar', 'l-en'); c.add('l-' + m); mode = m; for (const f of fresh) f(); }
/** Lines for a painted sign: [text, isArabic]. */
export const signLines = (L) => L.flatMap((s) => { const a = tr(s); return !a || mode === 'en' ? [[s, false]] : mode === 'ar' ? [[a, true]] : [[s, false], [a, true]]; });

const INLINE = new Set(['B', 'EM', 'KBD', 'BR']), SKIP = '#dlg p,.mk,canvas,svg,[data-raw]';
const html = (L) => { const d = document.createElement('div'); for (const n of L) d.append(n.cloneNode(true)); return norm(d.innerHTML.replace(/&amp;/g, '&').replace(/<\/?t-w[^>]*>/g, '')); };
function pair(L) { // wrap a run of English in <t-x><t-e>…</t-e><t-a>…</t-a></t-x>
  while (L.length && L[0].nodeType === 3 && !L[0].data.trim()) L.shift(); while (L.length && L[L.length - 1].nodeType === 3 && !L[L.length - 1].data.trim()) L.pop(); if (!L.length) return; const done = (n) => n.nodeType === 1 && (n.tagName === 'T-X' || !!n.querySelector('t-x')); if (L.some(done)) { for (const n of L) if (!done(n)) pair([n]); return; } const a = tr(html(L), L.length > 1);
  if (a === null) { if (L.length > 1 || L[0].nodeType === 1) for (const n of L) { if (n.nodeType === 3) pair([n]); else if (n.tagName !== 'BR') pair([...n.childNodes]); } return; }
  const x = document.createElement('t-x'), e = document.createElement('t-e'), t = document.createElement('t-a'); t.lang = 'ar'; t.dir = 'rtl'; t.innerHTML = a; L[0].before(x); e.append(...L); x.append(e, t); tintPair(x);
}
function walk(el) {
  if (el.nodeType !== 1 || el.matches(SKIP)) return; let run = []; const flush = () => { if (run.length) pair(run); run = []; };
  for (const n of [...el.childNodes]) { if (n.nodeType === 3 || INLINE.has(n.tagName)) run.push(n); else { flush(); if (n.tagName === 'T-X') { if (!n.querySelector('t-w')) tintPair(n); } else if (n.nodeType === 1) walk(n); } } flush();
}
export { tint };
export function watch(root) {
  const todo = new Set(), O = new MutationObserver((M) => {
    for (const m of M) { let e = m.target.nodeType === 1 ? m.target : m.target.parentNode; if (!e || !root.contains(e) || e.closest('t-a')) continue; if (e.closest(SKIP)) continue; const x = e.closest('t-x'); if (x) { const E = x.querySelector('t-e'), L = E && [...E.childNodes]; if (!L) continue; const a = tr(html(L)); if (a === null) x.replaceWith(...L); else { x.lastChild.innerHTML = a; tintPair(x); } continue; } while (INLINE.has(e.tagName) && e.parentNode !== root) { e = e.parentNode; if (INLINE.has(e.tagName)) continue; break; } todo.add(e); }
    for (const e of todo) if (e.isConnected) walk(e); todo.clear(); O.takeRecords();
  }); walk(root); O.observe(root, { childList: true, characterData: true, subtree: true });
}
globalThis.document?.fonts && Promise.all(['800 20px Cairo', '800 20px Nunito'].map((f) => document.fonts.load(f, 'Aا'))).then(() => { for (const f of fresh) f(); }, () => {});
