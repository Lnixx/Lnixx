// The ground itself: one connected landscape per land, made of hills, cliffs,
// valleys, rivers and roads. A level script lists shapes, build() turns them
// into a height grid that is both drawn and walked on.
import { THREE, V, clamp, lerp, smooth, seeded } from './util.js';
import { U } from './look.js';
import { noiseMaps, TRI, RIM, skin } from './surface.js';

const step01 = (a, b, x) => smooth((x - a) / (b - a));
const C1 = new THREE.Color(), C2 = new THREE.Color();

export class Land {
  constructor(seed, size, sea) {
    this.S = size; this.N = size * 2; this.sea = sea; this.ops = []; this.tints = []; this.keep = [];
    this.col = { land: true, dynamic: false, noMantle: false }; // stands in for a collider
    const R = seeded(seed), T = this.T = new Float32Array(4096); for (let i = 0; i < 4096; i++) T[i] = R();
  }
  // ------------------------------------------------------------- noise
  noise(x, z) {
    const xi = Math.floor(x), zi = Math.floor(z), fx = smooth(x - xi), fz = smooth(z - zi), T = this.T, at = (a, b) => T[((a & 63) << 6) | (b & 63)];
    return lerp(lerp(at(xi, zi), at(xi + 1, zi), fx), lerp(at(xi, zi + 1), at(xi + 1, zi + 1), fx), fz);
  }
  fbm(x, z) { return this.noise(x, z) * 0.55 + this.noise(x * 2.1 + 9, z * 2.1 + 5) * 0.29 + this.noise(x * 4.3 + 3, z * 4.3 + 17) * 0.16; }

  // ------------------------------------------------------------ shapes
  /** The island outline: `y` inland, sloping to the sea bed with a wobbly shore. */
  island(rx, rz, y, bed = this.sea - 5, cx = 0, cz = 0) { this.ops.push({ f: (x, z) => { const a = Math.atan2(x - cx, z - cz), d = Math.hypot((x - cx) / rx, (z - cz) / rz) + (this.fbm(Math.sin(a) * 2.4 + 20, Math.cos(a) * 2.4 + 20) - 0.5) * 0.34; return lerp(bed, y, step01(1.04, 0.8, d)); } }); return this; }
  /** Smooth hill or, with a negative height, a dip. */
  hill(x, z, r, h, rz = r) { this.ops.push({ x, z, r: Math.max(r, rz), f: (px, pz, y) => { const d = Math.hypot((px - x) / r, (pz - z) / rz); return d >= 1 ? y : y + h * (1 - d * d) ** 2; } }); return this; }
  /** Flat-topped rock with cliffs. Never lowers the ground. `m` is how wide the cliff is. */
  mesa(x, z, r, h, m = 2.4, wob = 0.16) { this.ops.push({ x, z, r: r * 1.3 + m, f: (px, pz, y) => { const a = Math.atan2(px - x, pz - z), rr = r * (1 + (this.fbm(Math.sin(a) * 1.8 + x, Math.cos(a) * 1.8 + z) - 0.5) * 2 * wob), d = Math.hypot(px - x, pz - z); if (d > rr + m || y >= h) return y; return Math.max(y, lerp(y, h, step01(rr + m, rr, d))); } }); return this; }
  /** Levels the ground to exactly `y`. `r` is a radius or [width, depth]. */
  pad(x, z, r, y, m = 2.6) {
    const box = Array.isArray(r), w = box ? r[0] / 2 : r, d = box ? r[1] / 2 : r;
    this.ops.push({ x, z, r: Math.max(w, d) * (box ? 1.45 : 1) + m, f: (px, pz, h) => { const q = box ? Math.hypot(Math.max(0, Math.abs(px - x) - w), Math.max(0, Math.abs(pz - z) - d)) : Math.hypot(px - x, pz - z) - r; return q >= m ? h : q <= 0 ? y : lerp(h, y, step01(m, 0, q)); } });
    this.keep.push({ x, z, r: Math.max(w, d) + 1 }); return this;
  }
  /** A road between points [x, z, y]. Smooth, gentle and painted. */
  path(pts, w = 4, m = 3, o = {}) {
    const S = sample(pts, 0.7), hw = w / 2, box = bounds(S, hw + m);
    this.ops.push({ ...box, road: o.bare ? 0 : 1, f: (px, pz, h, out) => {
      let b = 1e9, k = 0; for (let i = 0; i < S.length; i++) { const d = (S[i][0] - px) ** 2 + (S[i][1] - pz) ** 2; if (d < b) { b = d; k = i; } }
      let d = Math.sqrt(b), y = S[k][2]; const n = S[k + 1] && (!S[k - 1] || (S[k + 1][0] - px) ** 2 + (S[k + 1][1] - pz) ** 2 < (S[k - 1][0] - px) ** 2 + (S[k - 1][1] - pz) ** 2) ? S[k + 1] : S[k - 1];
      if (n) { const ax = n[0] - S[k][0], az = n[1] - S[k][1], l = ax * ax + az * az || 1, t = clamp(((px - S[k][0]) * ax + (pz - S[k][1]) * az) / l, 0, 1); d = Math.hypot(S[k][0] + ax * t - px, S[k][1] + az * t - pz); y = lerp(S[k][2], n[2], t); }
      if (d >= hw + m) return h; if (!o.bare) out.road = Math.max(out.road, step01(hw + 0.5, hw - 0.9, d + (this.noise(px * 0.8, pz * 0.8) - 0.5) * 0.9)); return d <= hw ? y : lerp(h, y, step01(hw + m, hw, d));
    } }); return this;
  }
  /** Carves a river bed or gorge down to `y` along points [x, z]. */
  river(pts, w, y, m = 5) { const S = sample(pts.map((p) => [p[0], p[1], p[2] ?? y]), 1.2), hw = w / 2; this.ops.push({ ...bounds(S, hw + m), f: (px, pz, h) => { let b = 1e9, k = 0; for (let i = 0; i < S.length; i++) { const d = (S[i][0] - px) ** 2 + (S[i][1] - pz) ** 2; if (d < b) { b = d; k = i; } } const d = Math.sqrt(b) + (this.fbm(px * 0.12, pz * 0.12) - 0.5) * 3; return d >= hw + m ? h : Math.min(h, lerp(S[k][2], h, step01(hw, hw + m, d))); } }); return this; }
  /** Long ridge or wall along points [x, z, top]. */
  ridge(pts, w, m = 4) { const S = sample(pts, 1.2), hw = w / 2; this.ops.push({ ...bounds(S, hw + m), f: (px, pz, h) => { let b = 1e9, k = 0; for (let i = 0; i < S.length; i++) { const d = (S[i][0] - px) ** 2 + (S[i][1] - pz) ** 2; if (d < b) { b = d; k = i; } } const d = Math.sqrt(b) + (this.fbm(px * 0.16, pz * 0.16) - 0.5) * 2; return d >= hw + m ? h : Math.max(h, lerp(h, S[k][2], step01(hw + m, hw, d))); } }); return this; }
  /** Ring-shaped rim with a gap, used around boss arenas and craters. */
  rim(x, z, r, w, top, m = 3, gap = 0, gapA = 0) { this.ops.push({ x, z, r: r + w + m * 2, f: (px, pz, h) => { const dx = px - x, dz = pz - z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz); let g = 1; if (gap) { const q = Math.abs(Math.atan2(Math.sin(a - gapA), Math.cos(a - gapA))) * d; g = step01(gap, gap + 1.6, q); } const k = step01(r - m, r, d) * step01(r + w + m, r + w, d) * g, t = top * (0.82 + 0.36 * this.fbm(px * 0.13, pz * 0.13)); return k <= 0 ? h : Math.max(h, lerp(h, t, k)); } }); return this; }
  crater(x, z, r, depth, lip = 0.35) { this.ops.push({ x, z, r: r * 1.6, f: (px, pz, h) => { const d = Math.hypot(px - x, pz - z) / r; if (d >= 1.6) return h; const bowl = d < 1 ? -depth * (1 - d * d) : 0, rim = lip * depth * Math.exp(-(((d - 1.06) / 0.22) ** 2)); return h + bowl + rim; } }); return this; }
  rough(amp, f = 0.09, from = -1e9) { this.ops.push({ f: (x, z, h) => h + (this.fbm(x * f + 31, z * f + 7) - 0.5) * 2 * amp * step01(from, from + 3, h) }); return this; }
  /** Wind-made waves of sand. */
  dunes(amp, len, dir = 0.5) { const c = Math.cos(dir), s = Math.sin(dir); this.ops.push({ f: (x, z, h) => { const u = (x * c + z * s) / len + this.fbm(x * 0.04, z * 0.04) * 2.4, w = u - Math.floor(u), k = w < 0.72 ? w / 0.72 : (1 - w) / 0.28; return h + amp * smooth(k) * step01(this.sea + 0.5, this.sea + 4, h); } }); return this; }
  /** Turns slopes into steps, like a paper contour model. */
  terrace(st, k = 0.8, from = this.sea + 1) { this.ops.push({ f: (x, z, h) => { if (h < from) return h; const u = h / st, i = Math.floor(u), w = u - i; return lerp(h, (i + step01(0.62, 0.98, w)) * st, k); } }); return this; }
  /** Colours an area. */
  tint(x, z, r, c, k = 1) { this.tints.push({ x, z, r, c: new THREE.Color(c), k }); return this; }

  // ------------------------------------------------------------- build
  build(G) {
    const { N, S } = this, W = N + 1, H = this.H = new Float32Array(W * W), P = this.road = new Float32Array(W * W), out = { road: 0 };
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const x = i - S, z = j - S; let h = 0; out.road = 0; for (const o of this.ops) { if (o.r !== undefined && (Math.abs(x - o.x) > o.r || Math.abs(z - o.z) > (o.rz ?? o.r))) continue; const was = h; h = o.f(x, z, h, out); if (!o.road && out.road > 0 && Math.abs(h - was) > 0.4) out.road *= 0.2; } H[j * W + i] = h; P[j * W + i] = out.road; }
    this.colours(G); return this;
  }
  colours(G) {
    const { N, S, H, sea } = this, W = N + 1, K = this.K = new Float32Array(W * W * 3), at = (i, j) => H[clamp(j, 0, N) * W + clamp(i, 0, N)]; const top = new THREE.Color(G.top), alt = new THREE.Color(G.alt), road = new THREE.Color(G.road), beach = new THREE.Color(G.beach), high = new THREE.Color(G.high || G.top), bed = new THREE.Color(G.bed || G.beach);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const x = i - S, z = j - S, h = at(i, j), n = this.fbm(x * 0.06, z * 0.06); C1.copy(top).lerp(alt, step01(0.36, 0.66, n)); C1.lerp(high, step01(G.hi0 ?? 12, G.hi1 ?? 22, h));
      for (const t of this.tints) { const d = Math.hypot(x - t.x, z - t.z) + (n - 0.5) * t.r * 0.7; if (d < t.r) C1.lerp(t.c, step01(t.r, t.r * 0.55, d) * t.k); }
      C1.lerp(beach, step01(sea + 2.3 + n, sea + 0.9 + n, h)); C1.lerp(bed, step01(sea, sea - 2.5, h)); C1.lerp(road, this.road[j * W + i] * 0.92);
      const wide = (at(i - 4, j) + at(i + 4, j) + at(i, j - 4) + at(i, j + 4)) / 4 - h, near = (at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1)) / 4 - h; const k = clamp(1 - wide * 0.085 - near * 0.12, 0.62, 1.18); C1.multiplyScalar(k); K.set([C1.r, C1.g, C1.b], (j * W + i) * 3);
    }
  }
  // ---------------------------------------------------------- questions
  /** Height of the ground, matching the drawn triangles exactly. */
  h(x, z) {
    const { N, S, H } = this, W = N + 1, gx = clamp(x + S, 0, N - 0.001), gz = clamp(z + S, 0, N - 0.001), i = gx | 0, j = gz | 0, u = gx - i, v = gz - j, k = j * W + i, a = H[k], b = H[k + 1], c = H[k + W], d = H[k + W + 1];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  n(x, z, o = V()) { const e = 0.45; return o.set(this.h(x - e, z) - this.h(x + e, z), 2 * e, this.h(x, z - e) - this.h(x, z + e)).normalize(); }
  onRoad(x, z) { const i = clamp(Math.round(x + this.S), 0, this.N), j = clamp(Math.round(z + this.S), 0, this.N); return this.road[j * (this.N + 1) + i]; }
  /** Distance along a ray to the ground, for the camera. */
  ray(o, d, max) { let p = 0; for (let t = 0.6; t <= max; t += 0.45) { const y = o.y + d.y * t; if (this.h(o.x + d.x * t, o.z + d.z * t) > y - 0.25) { let a = p, b = t; for (let i = 0; i < 4; i++) { const m = (a + b) / 2; if (this.h(o.x + d.x * m, o.z + d.z * m) > o.y + d.y * m - 0.25) b = m; else a = m; } return a; } p = t; } return max; }

  // ------------------------------------------------------------ drawing
  /** Breaks smooth cliffs into ledges and lumps. Drawing only: the walkable ground stays the same. */
  crag(q) {
    const { N, S, H, K, road, sea } = this, W = N + 1, st = new Float32Array(N * N), wt = this.wt = new Float32Array(W * W), D = q, D3 = D + 3, L = (i) => this.T[(i * 131 + 77) & 4095];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * W + i, b = [H[a], H[a + 1], H[a + W], H[a + W + 1]], m = Math.max(...b); st[j * N + i] = m < sea - 1 ? 0 : step01(0.85, 1.7, m - Math.min(...b)); }
    for (let j = 1; j < N; j++) for (let i = 1; i < N; i++) wt[j * W + i] = Math.min(st[j * N + i], st[j * N + i - 1], st[(j - 1) * N + i], st[(j - 1) * N + i - 1]);
    let pos, nor, col, rd, idx; const out = [], CH = 24, B = new Float32Array(D3 * D3 * 3), Wg = new Float32Array(D3 * D3), hv = (i, j) => H[clamp(j, 0, N) * W + clamp(i, 0, N)]; this.fine = new Uint8Array(N * N);
    const P = (gx, gz, k) => { const i = clamp(Math.floor(gx), 0, N - 1), j = clamp(Math.floor(gz), 0, N - 1), u = gx - i, v = gz - j, c = j * W + i, a = H[c], b = H[c + 1], e = H[c + W], d = H[c + W + 1], y = u + v <= 1 ? a + (b - a) * u + (e - a) * v : d + (e - d) * (1 - u) + (b - d) * (1 - v), w = lerp(lerp(wt[c], wt[c + 1], u), lerp(wt[c + W], wt[c + W + 1], u), v), x = gx - S, z = gz - S; let o = 0, nx = 0, nz = 0; if (w > 0.001) { nx = hv(i - 1, j) + hv(i, j) - hv(i + 1, j) - hv(i + 2, j) + hv(i - 1, j + 1) + hv(i, j + 1) - hv(i + 1, j + 1) - hv(i + 2, j + 1); nz = hv(i, j - 1) + hv(i, j) - hv(i, j + 1) - hv(i, j + 2) + hv(i + 1, j - 1) + hv(i + 1, j) - hv(i + 1, j + 1) - hv(i + 1, j + 2); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const sy = y + (this.noise(x * 0.12 + 3, z * 0.12) - 0.5) * 3, f = sy / 2.1, n = Math.floor(f), t = f - n, led = (t < 0.78 ? t / 0.78 : (1 - t) / 0.22) - 0.45; o = w * (led * (0.22 + 0.42 * L(n)) + (this.noise((x + z) * 0.55 + 7, y * 0.5 + (x - z) * 0.2) - 0.5) * 0.62 + (this.noise(x * 1.7 + y, z * 1.7 - y) - 0.5) * 0.2); } B[k * 3] = x + nx * o; B[k * 3 + 1] = y; B[k * 3 + 2] = z + nz * o; Wg[k] = w; };
    for (let cj = 0; cj < N; cj += CH) for (let ci = 0; ci < N; ci += CH) { pos = []; nor = []; col = []; rd = []; idx = [];
    for (let j = Math.max(1, cj); j < Math.min(N - 1, cj + CH); j++) for (let i = Math.max(1, ci); i < Math.min(N - 1, ci + CH); i++) {
      const c = j * W + i; if (wt[c] + wt[c + 1] + wt[c + W] + wt[c + W + 1] <= 0.01) continue; this.fine[j * N + i] = 1; for (let b = 0; b < D3; b++) for (let a = 0; a < D3; a++) P(i + (a - 1) / D, j + (b - 1) / D, b * D3 + a);
      const base = pos.length / 3; for (let b = 1; b <= D + 1; b++) for (let a = 1; a <= D + 1; a++) {
        const k = b * D3 + a, l = (k - 1) * 3, r = (k + 1) * 3, u = (k - D3) * 3, d = (k + D3) * 3, ax = B[r] - B[l], ay = B[r + 1] - B[l + 1], az = B[r + 2] - B[l + 2], bx = B[d] - B[u], by = B[d + 1] - B[u + 1], bz = B[d + 2] - B[u + 2]; let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax; let m = Math.hypot(nx, ny, nz) || 1; const u1 = (a - 1) / D, v1 = (b - 1) / D, bl = (A, o, n = 1) => lerp(lerp(A[c * n + o], A[(c + 1) * n + o], u1), lerp(A[(c + W) * n + o], A[(c + W + 1) * n + o], u1), v1), cn = (p, q) => { const X = hv(p - 1, q) - hv(p + 1, q), Z = hv(p, q - 1) - hv(p, q + 1), e = Math.hypot(X, 2, Z); return [X / e, 2 / e, Z / e]; };
        const s = step01(0, 0.4, Wg[k]); let ox = 0, oy = 0, oz = 0; if (s < 1) { const A = cn(i, j), C = cn(i + 1, j), E = cn(i, j + 1), F = cn(i + 1, j + 1), f = (o) => lerp(lerp(A[o], C[o], u1), lerp(E[o], F[o], u1), v1); ox = f(0); oy = f(1); oz = f(2); }
        nx = lerp(ox, nx / m, s); ny = lerp(oy, ny / m, s); nz = lerp(oz, nz / m, s); m = Math.hypot(nx, ny, nz) || 1; pos.push(B[k * 3], B[k * 3 + 1], B[k * 3 + 2]); nor.push(nx / m, ny / m, nz / m); col.push(bl(K, 0, 3), bl(K, 1, 3), bl(K, 2, 3)); rd.push(bl(road, 0)); if (a <= D && b <= D) { const q0 = base + (b - 1) * (D + 1) + a - 1; idx.push(q0, q0 + D + 1, q0 + 1, q0 + 1, q0 + D + 1, q0 + D + 2); }
      }
    }
    if (!idx.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('road', new THREE.Float32BufferAttribute(rd, 1)); g.setIndex(idx); out.push(g); }
    return out;
  }
  mesh(mat, detail = 0) {
    const { N, S, H, K, road, sea } = this, rock = detail ? this.crag(detail) : null, W = N + 1, g = new THREE.Group(), CH = 46, at = (i, j) => H[clamp(j, 0, N) * W + clamp(i, 0, N)];
    for (let cj = 0; cj < N; cj += CH) for (let ci = 0; ci < N; ci += CH) {
      const w = Math.min(CH, N - ci) + 1, d = Math.min(CH, N - cj) + 1, pos = new Float32Array(w * d * 3), nor = new Float32Array(w * d * 3), col = new Float32Array(w * d * 3), rd = new Float32Array(w * d), idx = [];
      for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
        const k = j * w + i, gi = ci + i, gj = cj + j, q = gj * W + gi; pos.set([gi - S, H[q], gj - S], k * 3); const nx = at(gi - 1, gj) - at(gi + 1, gj), nz = at(gi, gj - 1) - at(gi, gj + 1), l = Math.hypot(nx, 2, nz); nor.set([nx / l, 2 / l, nz / l], k * 3); col.set([K[q * 3], K[q * 3 + 1], K[q * 3 + 2]], k * 3); rd[k] = road[q];
        if (i < w - 1 && j < d - 1 && !(rock && this.fine[gj * N + gi]) && Math.max(H[q], H[q + 1], H[q + W], H[q + W + 1]) > sea - 4.4) idx.push(k, k + w, k + 1, k + 1, k + w, k + w + 1);
      }
      if (!idx.length) continue; const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(pos, 3)); b.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); b.setAttribute('color', new THREE.BufferAttribute(col, 3)); b.setAttribute('road', new THREE.BufferAttribute(rd, 1)); b.setIndex(idx); const m = new THREE.Mesh(b, mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; g.add(m);
    }
    for (const r of rock || []) { const m = new THREE.Mesh(r, mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; g.add(m); }
    return g;
  }
  /** Heights as a texture, so the sea can draw foam along the shore. */
  texture() { const W = this.N + 1, D = new Float32Array(this.H); const t = new THREE.DataTexture(D, W, W, THREE.RedFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; }
  /** True where scenery may grow: gentle, dry, off the road and off the pads. */
  free(x, z, gap = 0) { const h = this.h(x, z); if (h < this.sea + 1 || this.n(x, z).y < 0.86 || this.onRoad(x, z) > 0.05) return false; return !this.keep.some((k) => Math.hypot(k.x - x, k.z - z) < k.r + gap); }
}
function sample(pts, st) { const c = new THREE.CatmullRomCurve3(pts.map((p) => V(p[0], p[2] ?? 0, p[1])), false, 'centripetal'), n = Math.max(2, Math.ceil(c.getLength() / st)); return c.getSpacedPoints(n).map((p) => [p.x, p.z, p.y]); }
function bounds(S, m) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const p of S) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); } return { x: (a + b) / 2, z: (c + d) / 2, r: (b - a) / 2 + m, rz: (d - c) / 2 + m }; }

const NOISE = 'float vh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(vh(i),vh(i+vec2(1,0)),f.x),mix(vh(i+vec2(0,1)),vh(i+vec2(1,1)),f.x),f.y);}';
/** Ground material: patterned tops, banded cliffs, worn roads and glowing traces. */
export function landMaterial(T, tile) {
  const G = T.ground, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, envMapIntensity: 0.9 }), C = (c) => ({ value: new THREE.Color(c) }), F = (v) => v.toFixed(2);
  m.onBeforeCompile = (s) => {
    const nm = noiseMaps(); Object.assign(s.uniforms, { uMe: U.me, uCloud: U.cloud, uTime: U.time, uPower: U.power, tA: { value: tile[0] }, tE: { value: tile[1] }, tNa: { value: nm[0] }, tNb: { value: nm[1] }, uRim: RIM, cA: C(G.cliff[0]), cB: C(G.cliff[1]), cC: C(G.cliff[2] || G.cliff[0]), cS: C(G.soil || G.road), cT: C(T.trace), uSea: { value: T.sea0 } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float road;varying vec3 vWp,vWn;varying float vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=position;vWn=normal;vR=road;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp,vWn;varying float vR;uniform sampler2D tA,tE;uniform vec3 cA,cB,cC,cT,cS,uRim;uniform float uTime,uPower,uSea,uCloud;uniform vec3 uMe;uniform mat3 normalMatrix;float gSteep,gWet,gBare,sY;vec3 wN,wW;vec4 n1,n2,n3,r1,r2;${TRI}
        float st1(float y){return texture2D(tNa,vec2(y*.052,.31)).r;}float st2(float y){return texture2D(tNa,vec2(y*.17,.73)).r;}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        wN=normalize(vWn);wW=triW(wN);vec2 q=vWp.xz;n1=texture2D(tNa,q*.021);n2=texture2D(tNa,q*.13+.4);n3=texture2D(tNa,q*.62);
        gSteep=smoothstep(.80,.67,wN.y+(n2.r-.5)*.26+(n3.r-.5)*.12);
        // living ground: turf or moss with bare soil showing through
        vec3 base=diffuseColor.rgb;float lum=dot(base,vec3(.3,.6,.1));vec3 turf=base*mix(.66,1.34,n2.r*.6+n3.r*.4)*mix(.86,1.12,n3.b);turf=mix(turf,vec3(lum)*vec3(1.35,1.12,.55),smoothstep(.45,.8,n1.r)*${F(G.dry ?? 0.45)});
        float bare=smoothstep(.60,.70,n1.r*.45+n2.r*.55+(n3.r-.5)*.25)*${F(G.bare ?? 0.8)};vec3 soil=cS*mix(.55,1.2,n3.r)*mix(.62,1.,smoothstep(.02,.2,n3.a));
        vec3 rd=base*mix(.66,1.18,n2.r*.4+n3.r*.6)*mix(.8,1.04,smoothstep(.02,.13,texture2D(tNa,q*.8).a));gBare=max(bare,vR);
        float rut=smoothstep(.35,.95,vR);vec3 tp=mix(mix(turf,soil,bare*(1.-vR)),rd,rut);
        vec2 uvT=q*vec2(1.,-1.)/13.;float ta=texture2D(tA,uvT).r;tp*=mix(1.,ta*1.35,${F(G.pattern ?? 0.2)}*(1.-rut));
        // layered rock: beds of uneven thickness, cracks, dust on the ledges
        r1=triA(vWp*vec3(.055,.09,.055),wW);r2=triA(vWp*.34+.2,wW);sY=vWp.y+(r1.r-.5)*1.5+(r2.r-.5)*.22;float a1=st1(sY),a2=st2(sY);
        vec3 ck=mix(cA,cB,smoothstep(.34,.66,a1));ck=mix(ck,cC,smoothstep(.6,.72,a2)*.75);ck*=mix(.66,1.26,r2.r*.4+a2*.6)*mix(.5,1.,smoothstep(.0,.07,r1.a))*mix(.88,1.,smoothstep(.0,.1,r2.a));
        ck=mix(ck,tp*.9,smoothstep(.5,.74,wN.y+(n2.r-.5)*.3)*.6);
        float occ=.72+.28*clamp(lum/max(.02,dot(base,vec3(.3,.6,.1))),0.,1.);
        diffuseColor.rgb=mix(tp,ck*occ,gSteep);
        gWet=1.-smoothstep(uSea+.05,uSea+.9+n2.r*.5,vWp.y);diffuseColor.rgb*=mix(1.,.45,gWet);
        diffuseColor.rgb*=1.-uCloud*smoothstep(.44,.66,texture2D(tNa,vWp.xz*.0042+uTime*vec2(.0016,.0009)).r);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(.98,.86,max(gBare,gSteep))-n3.g*.12,.28,gWet);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {vec3 f1,c1,f2,c2;triB(vWp*.62,wW,f1,c1);triB(vWp*.19+.3,wW,f2,c2);float e=.06,dg=(st1(sY+e*2.)-st1(sY-e*2.))*1.6+(st2(sY+e)-st2(sY-e))*1.8;
          vec3 g=f1*mix(.7,.35,gSteep)+c1*mix(.3+.25*gBare,.4,gSteep)+c2*mix(.3,.85,gSteep);g.y-=dg*gSteep*gSteep*1.9;g-=wN*dot(g,wN);normal=normalize(normal-normalMatrix*g);}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float pw=pow(.5+.5*sin(length(vWp.xz)*.3-uTime*2.2),5.);totalEmissiveRadiance+=cT*texture2D(tE,uvT).r*uPower*(.25+2.4*pw)*(1.-gSteep)*(1.-vR)*${F(G.traces ?? 1)};
        {float md=distance(vWp,uMe),nr=smoothstep(7.5,.8,md+(n2.r-.5)*2.);totalEmissiveRadiance+=cT*texture2D(tE,uvT).r*nr*1.5*(1.-gSteep)*(1.-vR*.7)+vec3(1.,.66,.28)*diffuseColor.rgb*smoothstep(5.,.4,md)*.32;}
        {float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),4.);totalEmissiveRadiance+=uRim*diffuseColor.rgb*fr*.35;}`);
  };
  return m;
}

/** Loose stones, gathered where rock meets ground and along the roads. */
export function stones(land, T, floors = []) {
  const G = T.ground, g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 0.74 + 0.5 * land.fbm(v.x * 1.3 + 40, v.y * 1.3 + v.z * 1.7 + 40); p.setXYZ(i, v.x * k, v.y * k * 0.72, v.z * k * 0.86); } g.computeVertexNormals();
  const m = skin(new THREE.MeshStandardMaterial({ roughness: 0.9 }), 'rough'), R = seeded(123), L = [], n = V(); for (let i = 0; i < 9000 && L.length < 620; i++) { const x = (R() * 2 - 1) * (land.S - 6), z = (R() * 2 - 1) * (land.S - 6), h = land.h(x, z); if (h < land.sea - 0.6) continue; const ny = land.n(x, z, n).y; let foot = 0; for (let a = 0; a < 6; a++) foot = Math.max(foot, land.h(x + Math.sin(a) * 2.4, z + Math.cos(a) * 2.4) - h); const rd = land.onRoad(x, z); if (ny < 0.72 || rd > 0.5) continue; if (foot < 1.7 && !(rd > 0.02 && R() < 0.4) && R() > 0.05) continue; if (land.keep.some((k) => Math.hypot(k.x - x, k.z - z) < k.r * 0.8) || floors.some((k) => Math.hypot(k.x - x, k.z - z) < k.r)) continue; L.push([x, h, z, (0.07 + R() * R() * 0.3) * (foot > 2 ? 1.25 : 1), R()]); }
  const im = new THREE.InstancedMesh(g, m, L.length || 1), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), cols = G.cliff.map((c) => new THREE.Color(c)); L.forEach(([x, h, z, s, c], i) => { im.setMatrixAt(i, M.compose(V(x, h + s * 0.2, z), Q.setFromEuler(E.set(c * 3, c * 40, c * 5)), V(s * (0.8 + c * 0.6), s, s))); im.setColorAt(i, C2.copy(cols[i % cols.length]).multiplyScalar(0.7 + c * 0.5)); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; return im;
}

/** Tufts that sway in the wind and bend away from Filo. */
export function grass(land, G, quality, floors = [], glow = '#ffcf5a') {
  const g = new THREE.Group(), pos = [], col = [], nor = [], B = { n: 9, h: 0.44, w: 0.032, lean: 0.5, ...G.blades };
  for (let i = 0; i < B.n; i++) { const a = i * 2.4 + 0.3, x = Math.sin(a), z = Math.cos(a), h = B.h * (0.55 + (i * 37 % 10) / 14), r = 0.03 + (i % 5) * 0.075, sx = z * B.w, sz = -x * B.w, P = (t, s) => { const o = r + B.lean * h * t * t, k = 1 - t * 0.55; return [x * o + sx * s * k, h * t * (1 - 0.12 * t), z * o + sz * s * k]; }, c = (t) => { const v = 0.34 + 0.95 * t; col.push(v, v, v * 0.92); };
    for (const [u, v, w, tu, tv, tw] of [[P(0, -1), P(0, 1), P(0.55, 1), 0, 0, 0.55], [P(0, -1), P(0.55, 1), P(0.55, -1), 0, 0.55, 0.55], [P(0.55, -1), P(0.55, 1), P(1, 0), 0.55, 0.55, 1]]) { pos.push(...u, ...v, ...w); c(tu); c(tv); c(tw); for (let k = 0; k < 3; k++) nor.push(x * 0.35, 1, z * 0.35); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), who = g.who = { value: V(0, -99, 0) }; m.onBeforeCompile = (s) => { s.uniforms.uTime = U.time; s.uniforms.who = who; Object.assign(s.uniforms, { uPower: U.power, uCloud: U.cloud, tNa: { value: noiseMaps()[0] }, cT: { value: new THREE.Color(glow) } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime,uPower,uCloud;uniform vec3 who;uniform sampler2D tNa;varying float vG,vC;').replace('#include <begin_vertex>', `vec3 at=vec3(instanceMatrix[3]);float far=distance(at.xz,cameraPosition.xz);vec3 transformed=position*vec3(1.+smoothstep(12.,45.,far)*.9,smoothstep(62.,38.,far),1.+smoothstep(12.,45.,far)*.9);float bend=position.y*position.y;float wv=sin(uTime*1.9+at.x*.35+at.z*.28)+.5*sin(uTime*3.7+at.x*.9);vec3 aw=at-who;float dd=length(aw.xz);float ps=smoothstep(1.5,.2,dd)*step(abs(aw.y),1.6);mat3 bm=mat3(instanceMatrix);vec3 wd=vec3(wv*.16,0.,wv*.09)*bend*${(B.sway ?? 1).toFixed(2)}+vec3(aw.x,-.7,aw.z)/max(dd,.3)*ps*.55*position.y;transformed+=wd*bm/dot(bm[0],bm[0]);float tip=smoothstep(.1,.42,position.y);vG=tip*(smoothstep(4.6,.5,distance(at,who))*.42+pow(.5+.5*sin(length(at.xz)*.3-uTime*2.2),9.)*uPower*.3);vC=1.-uCloud*smoothstep(.44,.66,texture2D(tNa,at.xz*.0042+uTime*vec2(.0016,.0009)).r);`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vG,vC;uniform vec3 cT;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vC;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=mix(diffuseColor.rgb*2.,cT,.45)*vG;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);'); };
  const R = seeded(77), CH = 24, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V(), Sc = V(), up = V(0, 1, 0), cols = (G.grass || ['#5fc46a', '#3f9e5a']).map((c) => new THREE.Color(c)), per = Math.round(CH * CH * (G.thick ?? 0.55));
  for (let cx = -land.S; cx < land.S; cx += CH) for (let cz = -land.S; cz < land.S; cz += CH) { const list = []; for (let i = 0; i < per; i++) { const x = cx + R() * CH, z = cz + R() * CH, clump = land.fbm(x * 0.13 + 50, z * 0.13 + 50), s = (0.55 + R() * 0.75) * step01(0.26, 0.5, clump + 0.08), c = R(); if (clump < 0.3 || Math.abs(x) > land.S - 2 || Math.abs(z) > land.S - 2) continue; const h = land.h(x, z); if (h < land.sea + 0.9 || land.onRoad(x, z) > 0.2 || land.n(x, z, P).y < 0.8 || floors.some((k) => Math.abs(k.y - h) < 1.5 && Math.hypot(k.x - x, k.z - z) < k.r)) continue; list.push([x, h - 0.03, z, s, c]); }
    if (!list.length) continue; const im = new THREE.InstancedMesh(geo, m, list.length); list.forEach(([x, y, z, s, c], i) => { im.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(up, c * 20), Sc.set(s, s, s))); im.setColorAt(i, C2.copy(cols[(c * cols.length) | 0]).multiplyScalar(0.7 + (c * 7 % 1) * 0.5)); }); im.receiveShadow = true; im.computeBoundingSphere(); im.userData.full = list.length; im.userData.x = cx + CH / 2; im.userData.z = cz + CH / 2; g.add(im); }
  // Far patches use fewer, wider tufts; past 62 m there are none
  g.k = quality; g.near = (p) => { for (const c of g.children) { const d = Math.hypot(Math.max(0, Math.abs(c.userData.x - p.x) - 12), Math.max(0, Math.abs(c.userData.z - p.z) - 12)); c.visible = d < 60; c.count = Math.round(c.userData.full * g.k * (d < 14 ? 1 : d < 32 ? 0.62 : 0.34)); } };
  g.quality = (k) => { g.k = k; }; return g;
}
