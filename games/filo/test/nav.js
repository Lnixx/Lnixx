// Maps every spot in a land where Filo can stand or swim, and works out which of
// them lead back to a goal using only easy moves (a small jump, a short gap, a drop).
window.nav = (() => {
  const g = window.__game, O_ = { rise: 2.3, gap: 3.2 }; let N = [], col = null, n = 0, S = 0;
  const cell = (x, z) => (Math.round(z) + S) * n + Math.round(x) + S;
  /** All standing places, one grid square per metre. */
  function build() {
    const w = g.world, L = w.land, ph = w.phys; S = L.S; n = S * 2 + 1; N = []; col = new Array(n * n); const near = [];
    for (let z = -S; z <= S; z++) for (let x = -S; x <= S; x++) {
      const list = []; ph.near(x, z, 0.01, near); const st = near.map((c) => { if (c.dynamic || c.camOnly) return null; let top = null; if (c.type === 'cyl') { if (Math.hypot(x - c.c.x, z - c.c.z) > c.r + 0.3) return null; top = c.c.y + c.h.y; } else { const q = c.yaw || 0, dx = x - c.c.x, dz = z - c.c.z, lx = dx * Math.cos(q) - dz * Math.sin(q), lz = dx * Math.sin(q) + dz * Math.cos(q); if (Math.abs(lx) > c.h.x + 0.3 || Math.abs(lz) > c.h.z + 0.3) return null; } return { b: c.c.y - c.ey, t: top ?? c.c.y + c.ey, cyl: c.type === 'cyl', c }; }).filter(Boolean);
      let y0 = 80; const lh = L.h(x, z); for (let k = 0; k < 12; k++) { const q = ph.ground(x, z, y0, lh - 0.01); if (!q) break; y0 = q.y - 0.12;
        const land = !!q.c.land, blocked = st.some((s) => s.c !== q.c && s.b < q.y + 1.45 && s.t > q.y + 0.35); if (!blocked && !(land && lh < L.sea - 0.95)) { const e = { x, y: q.y, z, steep: land && q.n.y < 0.63, land, next: null, d: Infinity }; list.push(e); N.push(e); } if (land) break; }
      if (lh < L.sea - 0.95) { const e = { x, y: L.sea - 0.8, z, swim: true, next: null, d: Infinity }; list.push(e); N.push(e); }
      col[cell(x, z)] = list; }
    return N.length;
  }
  const at = (x, y, z, r = 1.6) => { let b = null, bd = 1e9; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { if (Math.abs(x + i) > S || Math.abs(z + j) > S) continue; for (const e of col[cell(x + i, z + j)] || []) { const d = Math.hypot(e.x - x, e.z - z) + Math.abs(e.y - y) * 1.5; if (d < bd && Math.abs(e.y - y) < r) { bd = d; b = e; } } } return b; };
  const O = { x: 0, y: 0, z: 0 }, D = { x: 0, y: 0, z: 0 };
  /** Nothing solid between two spots, going over the higher one. */
  const clear = (a, b) => { const top = Math.max(a.y, b.y), w = g.world, L = w.land; for (const u of [0.25, 0.5, 0.75]) if (L.h(a.x + (b.x - a.x) * u, a.z + (b.z - a.z) * u) > top + 1.9) return false; for (const h of [0.9, 1.9]) { O.x = a.x; O.y = top + h; O.z = a.z; const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz); D.x = dx / l; D.y = 0; D.z = dz / l; if (w.phys.ray(O, D, l) >= l - 0.05) return true; } return false; };
  const can = (a, b, d) => { const up = b.y - a.y; if (a.steep) return d < 1.6 && (up < -0.1 || (!b.steep && up < 0.4)); if (a.swim) return d < 2.9 && up < 2.0 && (b.swim || clear(a, b)); if (b.steep && up > -0.5 && !(d < 1.6 && up < 0.35)) return false; if (up > O_.rise || (up > 1.4 && d > O_.gap * 0.72)) return false; return clear(a, b); };
  /** Spreads out backwards from the goal; every node learns its next step. */
  function toward(goals) {
    for (const e of N) { e.d = Infinity; e.next = null; e.trip = null; } const q = [], trips = (g.world.trips || []).filter((t) => !t.on || t.on()).map((t) => ({ ...t })); const cost = (a, b, d) => d + Math.max(0, b.y - a.y) * 1.5 + (a.y - b.y > 3 ? 1 : 0) + (a.swim ? d : 0); const push = (e) => { const k = Math.min(3999, e.d * 4 | 0); (q[k] ||= []).push(e); };
    for (const e of goals) if (e) { e.d = 0; push(e); }
    for (let k = 0; k < 4000; k++) { const b = q[k]; if (!b) continue; for (let i = 0; i < b.length; i++) { const t = b[i]; if ((Math.min(3999, t.d * 4 | 0)) !== k) continue;
        const M = Math.ceil(O_.gap); for (let dz = -M; dz <= M; dz++) for (let dx = -M; dx <= M; dx++) { const l = Math.hypot(dx, dz); if (!l || l > O_.gap) continue; const x = t.x + dx, z = t.z + dz; if (Math.abs(x) > S || Math.abs(z) > S) continue; for (const a of col[cell(x, z)] || []) { const c = t.d + cost(a, t, l); if (c >= a.d - 0.01) continue; if (can(a, t, l)) { a.d = c; a.next = t; a.trip = null; push(a); } } }
        for (const tr of trips) if (!tr.done && Math.hypot(tr.to[0] - t.x, tr.to[2] - t.z) < (tr.r || 1.8) && Math.abs(tr.to[1] - t.y) < (tr.up || 1.8)) { const a = at(tr.from[0], tr.from[1], tr.from[2], 2.2); if (a && t.d + 6 < a.d) { tr.done = 1; a.d = t.d + 6; a.next = t; a.trip = tr; push(a); } } } }
    return N.filter((e) => e.d === Infinity);
  }
  return { opt: O_, build, toward, at, get nodes() { return N; } };
})();
