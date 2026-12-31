// Shared helpers: opens the built game in Chromium and drives it frame by frame.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
export const here = path.dirname(fileURLToPath(import.meta.url));
export async function open(o = {}) {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await b.newContext({ viewport: o.size || { width: 1280, height: 720 }, deviceScaleFactor: o.dpr || 1, hasTouch: !!o.touch, isMobile: !!o.touch }); const p = await c.newPage(); const errors = [];
  p.on('pageerror', (e) => errors.push(e.stack || e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  if (!o.live) await p.addInitScript(() => { window.__still = true; }); // draw only when a picture is asked for
  await p.addInitScript(() => { window.__miss = new Set(); }); // lines that have no Arabic yet
  await p.goto('file://' + (process.env.GAME || path.join(here, '../dist/index.html'))); await p.waitForTimeout(300); if (errors.length) throw new Error(errors[0]); await p.waitForFunction(() => window.__game?.world, null, { timeout: 40000 }).catch((e) => { console.log(errors.join('\n')); throw e; });
  await p.evaluate(() => { const g = window.__game; g.manual = true; g.run = (sec, fn) => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { fn?.(i / 60); g.step(1 / 60); } }; });
  return { b, p, errors };
}
export const shot = async (p, name) => { await p.evaluate(() => window.__game.draw()); await p.screenshot({ path: path.join(here, 'shots', name + '.png'), timeout: 120000 }); };
