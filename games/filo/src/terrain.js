// The ground itself: one connected landscape per land, made of hills, cliffs,
// valleys, rivers and roads. A level script lists shapes, build() turns them
// into a height grid that is both drawn and walked on.
import { THREE, V, clamp, lerp, smooth, seeded } from './util.js';
import { U } from './look.js';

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
  mesh(mat) {
    const { N, S, H, K, road, sea } = this, W = N + 1, g = new THREE.Group(), CH = 46, at = (i, j) => H[clamp(j, 0, N) * W + clamp(i, 0, N)];
    for (let cj = 0; cj < N; cj += CH) for (let ci = 0; ci < N; ci += CH) {
      const w = Math.min(CH, N - ci) + 1, d = Math.min(CH, N - cj) + 1, pos = new Float32Array(w * d * 3), nor = new Float32Array(w * d * 3), col = new Float32Array(w * d * 3), rd = new Float32Array(w * d), idx = [];
      for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
        const k = j * w + i, gi = ci + i, gj = cj + j, q = gj * W + gi; pos.set([gi - S, H[q], gj - S], k * 3); const nx = at(gi - 1, gj) - at(gi + 1, gj), nz = at(gi, gj - 1) - at(gi, gj + 1), l = Math.hypot(nx, 2, nz); nor.set([nx / l, 2 / l, nz / l], k * 3); col.set([K[q * 3], K[q * 3 + 1], K[q * 3 + 2]], k * 3); rd[k] = road[q];
        if (i < w - 1 && j < d - 1 && Math.max(H[q], H[q + 1], H[q + W], H[q + W + 1]) > sea - 4.4) idx.push(k, k + w, k + 1, k + 1, k + w, k + w + 1);
      }
      if (!idx.length) continue; const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(pos, 3)); b.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); b.setAttribute('color', new THREE.BufferAttribute(col, 3)); b.setAttribute('road', new THREE.BufferAttribute(rd, 1)); b.setIndex(idx); const m = new THREE.Mesh(b, mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; g.add(m);
    }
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
  const G = T.ground, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, envMapIntensity: 0.5 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: U.time, uPower: U.power, tA: { value: tile[0] }, tE: { value: tile[1] }, cA: { value: new THREE.Color(G.cliff[0]) }, cB: { value: new THREE.Color(G.cliff[1]) }, cC: { value: new THREE.Color(G.cliff[2] || G.cliff[0]) }, cT: { value: new THREE.Color(T.trace) }, uSea: { value: T.sea0 } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float road;varying vec3 vWp,vWn;varying float vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=position;vWn=normal;vR=road;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp,vWn;varying float vR;uniform sampler2D tA,tE;uniform vec3 cA,cB,cC,cT;uniform float uTime,uPower,uSea;float gSteep;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 wn=normalize(vWn);vec2 uvT=vWp.xz*vec2(1.,-1.)/13.;float gr=vn(vWp.xz*1.7)*.5+vn(vWp.xz*5.3)*.5;
        gSteep=smoothstep(.80,.64,wn.y+(gr-.5)*.16);
        float ta=texture2D(tA,uvT).r,tb=texture2D(tA,uvT*.21+.37).r;
        vec3 tp=diffuseColor.rgb*mix(mix(1.,ta*1.42,${(G.pattern ?? 0.7).toFixed(2)}),.9+gr*.2,vR)*(.9+.24*tb);
        ${T.kind === 'blueprint' ? 'float cy=vWp.y/.8,cl=min(fract(cy),1.-fract(cy)),cw=fwidth(cy);tp=mix(tp,vec3(1.),(1.-smoothstep(cw*.7,cw*1.9,cl))*.5*smoothstep(.004,.03,1.-wn.y)*(1.-vR));' : ''}
        float wob=vn(vWp.xz*.14)*2.6+vn(vWp.xz*.75)*.5,by=(vWp.y+wob)/1.55,bi=floor(by),bf=fract(by);
        vec3 ck=mix(cA,cB,step(.5,vh(vec2(bi,3.))));ck=mix(ck,cC,step(.8,vh(vec2(bi,8.))));
        ck*=.78+.34*smoothstep(0.,.16,bf)-.16*smoothstep(.86,1.,bf)+(vn(vec2((vWp.x+vWp.z)*1.3,vWp.y*4.))-.5)*.2;
        float lip=smoothstep(.0,.5,gSteep)*(1.-smoothstep(.5,1.,gSteep));
        diffuseColor.rgb=mix(tp,ck*(.75+.5*dot(diffuseColor.rgb,vec3(.33))),gSteep)*(1.+lip*.22);
        diffuseColor.rgb*=mix(.62,1.,smoothstep(uSea-.5,uSea+.55,vWp.y));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float pw=pow(.5+.5*sin(length(vWp.xz)*.3-uTime*2.2),5.);totalEmissiveRadiance+=cT*texture2D(tE,uvT).r*uPower*(.3+1.7*pw)*(1.-gSteep)*(1.-vR)*${(G.traces ?? 1).toFixed(2)};`);
  };
  return m;
}

/** Tufts that sway in the wind and bend away from Filo. */
export function grass(land, G, quality) {
  const g = new THREE.Group(), pos = [], col = [], nor = [], B = G.blades || { n: 5, h: 0.62, w: 0.07, lean: 0.24 }; for (let i = 0; i < B.n; i++) { const a = i / B.n * Math.PI * 2 + 0.4, x = Math.sin(a), z = Math.cos(a), h = B.h * (0.7 + (i * 37 % 10) / 18), r = 0.07, sx = z * B.w, sz = -x * B.w; pos.push(x * r - sx, 0, z * r - sz, x * r + sx, 0, z * r + sz, x * (r + B.lean * h), h, z * (r + B.lean * h)); col.push(0.55, 0.55, 0.55, 0.55, 0.55, 0.55, 1.25, 1.25, 1.25); for (let k = 0; k < 3; k++) nor.push(0, 1, 0); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), who = g.who = { value: V(0, -99, 0) }; m.onBeforeCompile = (s) => { s.uniforms.uTime = U.time; s.uniforms.who = who; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;uniform vec3 who;').replace('#include <begin_vertex>', `vec3 transformed=position;vec3 at=vec3(instanceMatrix[3]);float bend=position.y*position.y;float wv=sin(uTime*1.9+at.x*.35+at.z*.28)+.5*sin(uTime*3.7+at.x*.9);vec3 aw=at-who;float dd=length(aw.xz);float ps=smoothstep(1.5,.2,dd)*step(abs(aw.y),1.6);mat3 bm=mat3(instanceMatrix);vec3 wd=vec3(wv*.16,0.,wv*.09)*bend*${(B.sway ?? 1).toFixed(2)}+vec3(aw.x,-.7,aw.z)/max(dd,.3)*ps*.55*position.y;transformed+=wd*bm/dot(bm[0],bm[0]);`); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);'); };
  const R = seeded(77), CH = 34, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V(), Sc = V(), up = V(0, 1, 0), cols = (G.grass || ['#5fc46a', '#3f9e5a']).map((c) => new THREE.Color(c)), per = Math.round(CH * CH * (G.thick ?? 0.55));
  for (let cx = -land.S; cx < land.S; cx += CH) for (let cz = -land.S; cz < land.S; cz += CH) { const list = []; for (let i = 0; i < per; i++) { const x = cx + R() * CH, z = cz + R() * CH, clump = land.fbm(x * 0.13 + 50, z * 0.13 + 50), s = 0.6 + R() * 0.8, c = R(); if (clump < 0.42 || Math.abs(x) > land.S - 2 || Math.abs(z) > land.S - 2) continue; const h = land.h(x, z); if (h < land.sea + 0.9 || land.onRoad(x, z) > 0.12 || land.n(x, z, P).y < 0.8 || land.keep.some((k) => k.bare && Math.hypot(k.x - x, k.z - z) < k.r)) continue; list.push([x, h - 0.03, z, s, c]); }
    if (!list.length) continue; const im = new THREE.InstancedMesh(geo, m, list.length); list.forEach(([x, y, z, s, c], i) => { im.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(up, c * 20), Sc.set(s, s, s))); im.setColorAt(i, C2.copy(cols[(c * cols.length) | 0]).multiplyScalar(0.85 + c * 0.3)); }); im.receiveShadow = true; im.computeBoundingSphere(); im.userData.full = list.length; im.count = Math.round(list.length * quality); g.add(im); }
  g.quality = (k) => g.children.forEach((c) => { c.count = Math.round(c.userData.full * k); }); return g;
}
