// Proves that nobody can be trapped: from every place in a land where Filo could
// possibly stand or swim, easy moves alone must lead back to the arrival point.
import { open, here } from './lib.mjs';
import { readFileSync } from 'node:fs'; import path from 'node:path';
const ids = process.argv[2] ? process.argv.slice(2) : ['hub', 'ferro', 'litmus', 'gear', 'tower', 'vale']; let bad = 0;
const job = async (id) => {
  const { b, p, errors } = await open({ size: { width: 200, height: 120 } }); await p.evaluate(() => { const g = __game; g.ui.layer.innerHTML = ''; g.begin(); g.film?.end(); g.ui.queue = null; g.ui.dlg?.remove(); g.timers.length = 0; }); await p.addScriptTag({ content: readFileSync(path.join(here, 'nav.js'), 'utf8') });
  const r = await p.evaluate((id) => { const g = __game; g.enter(id); const w = g.world, s = w.spawns.start[0]; g.frozen = true; w.gate?.go?.(false); w.towerDoor?.go?.(false); g.run(2.5); const t0 = performance.now(), n = nav.build(), lost = nav.toward([nav.at(s.x, s.y, s.z)]); const cl = []; for (const e of lost) { let c = cl.find((q) => Math.hypot(q.x - e.x, q.z - e.z) < 7 && Math.abs(q.y - e.y) < 5); if (!c) cl.push(c = { x: e.x, y: +e.y.toFixed(1), z: e.z, n: 0, steep: 0, swim: 0 }); c.n++; if (e.steep) c.steep++; if (e.swim) c.swim++; } return { n, lost: lost.length, ms: performance.now() - t0 | 0, cl: cl.sort((a, b) => b.n - a.n).slice(0, 24) }; }, id);
  console.log(`${id}: ${r.n} places checked, ${r.lost} with no easy way back (${r.ms} ms)`); for (const c of r.cl) console.log('   ', JSON.stringify(c)); if (r.lost || errors.length) bad++; if (errors.length) console.log(errors.join('\n').slice(0, 600)); await b.close();
};
const q = [...ids]; await Promise.all([0, 1, 2].map(async () => { while (q.length) await job(q.shift()); })); process.exit(bad ? 1 : 0);
