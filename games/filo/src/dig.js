// Ground you can smash. Zeebaq punches through cliffs, digs pits, tears rocks out
// and finds what was buried. Everything a person built stands on hard ground,
// and the island slowly heals wherever nobody is looking.
import { THREE, V, clamp, lerp, damp, rand, smooth, seeded, dist2, TAU } from './util.js';
import { mat, steel, glow, grp, mk, rb, cy, sp, tor } from './models.js';
import { skin } from './surface.js';
import { CAPSULES } from './story.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const T1 = V(), T2 = V(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S1 = V(), C = new THREE.Color(), DEEP = 3.5, step01 = (a, b, x) => smooth((x - a) / (b - a));
let lump = null;
/** A rough stone: a ball pushed in and out by a few waves. */
export function lumpGeo() { if (lump) return lump; let g = new THREE.IcosahedronGeometry(1, 3); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-3); const p = g.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 0.86 + 0.13 * Math.sin(v.x * 5.1 + v.y * 2.3) + 0.11 * Math.sin(v.z * 6.3 - v.y * 4.1 + 2) + 0.06 * Math.sin(v.x * 11 + v.z * 9); p.setXYZ(i, v.x * k, v.y * k, v.z * k); } g.computeVertexNormals(); return (lump = g); }
const AMB = new THREE.MeshPhysicalMaterial({ color: '#ffa024', emissive: '#ff7a00', emissiveIntensity: 0.55, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
export function makeAmber(s = 1) { const r = grp(null), g = new THREE.Mesh(lumpGeo(), AMB); g.scale.set(0.34 * s, 0.44 * s, 0.3 * s); g.castShadow = true; r.add(g); mk(r, sp(0.12 * s, 12, 8), glow('#fff0b0'), 0.02, 0.05 * s, 0, 0, 0, 0, false).scale.set(1, 1.4, 1); mk(r, tor(0.4 * s, 0.03 * s), steel('#e8b04a'), 0, 0, 0, Math.PI / 2 - 0.3, 0, 0); return r; }
function makeCapsule() { const r = grp(null), b = grp(r, 0, 0.55, 0); mk(b, new THREE.CapsuleGeometry(0.42, 0.7, 8, 20), steel('#9fb0b8'), 0, 0, 0, 0, 0, Math.PI / 2); for (const s of [-1, 1]) mk(b, tor(0.43, 0.06), steel('#d9a14a'), s * 0.33, 0, 0, 0, Math.PI / 2); mk(b, rb(0.34, 0.3, 0.1, 0.05), mat('#b3262e'), 0, 0.04, 0.4); mk(b, cy(0.06, 0.06, 0.06, 12), glow('#7ff5ff'), 0, 0.04, 0.46, Math.PI / 2, 0, 0, false); return r; }

/** Turns a group of loose lumps into one mesh, so the whole cluster is drawn in one go. */
function cluster(r, shadow) { const L = [...r.children], m = new THREE.InstancedMesh(L[0].geometry, L[0].material, L.length); L.forEach((b, i) => { b.updateMatrix(); m.setMatrixAt(i, b.matrix); r.remove(b); }); m.castShadow = !!shadow; r.add(m); }
export class Dig {
  constructor(w) {
    const L = this.L = w.land, n = (L.N + 1) ** 2; this.w = w; this.g = w.g; this.base = L.H.slice(); this.K0 = L.K.slice(); this.hard = new Uint8Array(n); this.sites = []; this.cutGrass = []; this.items = []; this.tick = 0; this.idle = 0;
    this.soil = new THREE.Color(w.T.ground.soil || w.T.ground.road); this.cols = w.T.ground.cliff.map((c) => new THREE.Color(c)); this.protect(); this.rubble = new Rubble(w); this.plant();
  }
  at(i, j) { return j * (this.L.N + 1) + i; }
  // -------------------------------------------------------- hard ground
  box(x0, x1, z0, z1) { const { S, N } = this.L; for (let j = Math.max(0, Math.floor(z0 + S)); j <= Math.min(N, Math.ceil(z1 + S)); j++) for (let i = Math.max(0, Math.floor(x0 + S)); i <= Math.min(N, Math.ceil(x1 + S)); i++) this.hard[this.at(i, j)] = 1; }
  round(x, z, r, r0 = 0) { const { S, N } = this.L; for (let j = Math.max(0, Math.floor(z - r + S)); j <= Math.min(N, Math.ceil(z + r + S)); j++) for (let i = Math.max(0, Math.floor(x - r + S)); i <= Math.min(N, Math.ceil(x + r + S)); i++) { const d = Math.hypot(i - S - x, j - S - z); if (d <= r && d >= r0) this.hard[this.at(i, j)] = 1; } }
  protect() {
    const { w, L } = this, S = L.S, seen = new Set(), low = (x, z, a, b) => { if (Math.abs(x) > S || Math.abs(z) > S) return false; const h = L.h(x, z); return a < h + 2.4 && b > h - 1.2; };
    this.box(-S, S, -S, -S + 6); this.box(-S, S, S - 6, S); this.box(-S, -S + 6, -S, S); this.box(S - 6, S, -S, S);
    for (const list of [...w.phys.grid.values(), w.phys.dyn]) for (const c of list) { if (seen.has(c) || w.mags.some((m) => m.col === c)) continue; seen.add(c); if (low(c.c.x, c.c.z, c.c.y - c.ey, c.c.y + c.ey)) c.type === 'cyl' ? this.round(c.c.x, c.c.z, c.r + 1.2) : this.box(c.c.x - c.ex - 1, c.c.x + c.ex + 1, c.c.z - c.ez - 1, c.c.z + c.ez + 1); }
    const F = w.kit.foot; for (let i = 0; i < F.length; i += 6) if (F[i + 1] - F[i] < 9 && F[i + 5] - F[i + 4] < 9 && low((F[i] + F[i + 1]) / 2, (F[i + 4] + F[i + 5]) / 2, F[i + 2], F[i + 3])) this.box(F[i] - 0.5, F[i + 1] + 0.5, F[i + 4] - 0.5, F[i + 5] + 0.5); w.kit.foot = [];
    for (const e of w.ents) if (e.pos && !e.max && !w.mags.includes(e)) this.round(e.pos.x, e.pos.z, e.glim || e.title !== undefined || e.got !== undefined ? 3.2 : 1.9); for (const u of w.uses) this.round(u.pos.x, u.pos.z, 1.8); for (const d of w.drafts) this.round(d.x, d.z, 2.4); for (const [x, z, r] of w.fix) this.round(x, z, r); for (const h of L.hards) this.round(h.x, h.z, h.r1, h.r0);
    for (const k in w.spawns) this.round(w.spawns[k][0].x, w.spawns[k][0].z, 2);
  }
  isHard(x, z) { const { S, N } = this.L, i = clamp(Math.round(x + S), 0, N), j = clamp(Math.round(z + S), 0, N); return this.hard[this.at(i, j)] === 1; }

  // ----------------------------------------------------------- digging
  /** Takes earth away inside a circle. `want(d, h, base)` gives the new height. Returns how much moved. */
  carve(x, z, r, want) {
    const L = this.L, { S, N, H, K, cut } = L, i0 = Math.max(1, Math.floor(x - r + S)), i1 = Math.min(N - 1, Math.ceil(x + r + S)), j0 = Math.max(1, Math.floor(z - r + S)), j1 = Math.min(N - 1, Math.ceil(z + r + S)), sea = L.sea + 0.35; let sum = 0, stone = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(i - S - x, j - S - z); if (d >= r) continue; const k = this.at(i, j); if (this.hard[k]) { stone++; continue; } const h = H[k], q = Math.max(Math.min(h, want(d, h, this.base[k])), Math.min(h, sea)); if (h - q < 0.015) continue; sum += h - q; H[k] = q; cut[k] = Math.max(cut[k], 1 - 0.45 * d / r);
      const n = L.noise((i - S) * 0.9, (j - S) * 0.9), a = clamp((h - q) * 1.4, 0, 1); C.copy(this.soil).lerp(this.cols[(n * 7 | 0) % this.cols.length], 0.35 + 0.3 * n).multiplyScalar(0.82 + n * 0.5); for (const [o, v] of [[0, C.r], [1, C.g], [2, C.b]]) K[k * 3 + o] = lerp(K[k * 3 + o], v, a);
    }
    if (sum > 0) { L.redraw(i0, i1, j0, j1); this.mow(x, z, r); this.sites.push([i0, i1, j0, j1]); this.idle = 0; if (this.sites.length > 400) this.sites.shift(); } return { sum, stone };
  }
  /** Bites into a wall in front, down to the level Zeebaq stands on. */
  bore(x, z, r, floor, from) { const o = this.carve(x, z, r, (d, h) => (h > floor ? lerp(floor + rand(0.08), h, step01(r * 0.62, r, d)) : h)); if (o.sum > 0.4) this.crumble(x, z, floor + 0.5, r, o.sum, from); return o; }
  /** Scoops a bowl out of the floor. */
  scoop(x, z, r, depth) { const o = this.carve(x, z, r, (d, h, b) => Math.max(b - DEEP, h - depth * (1 - (d / r) ** 2) ** 1.3)); if (o.sum > 0.3) this.crumble(x, z, this.L.h(x, z) + 0.3, r, o.sum); return o; }
  crumble(x, z, y, r, sum, from) {
    const g = this.g, n = clamp(3 + sum * 0.5, 4, 16) | 0; g.sound.sfx('dig', clamp(sum / 20, 0.35, 1)); g.shake(clamp(0.1 + sum * 0.006, 0.1, 0.32)); for (let i = 0; i < n; i++) { const a = rand(TAU), k = rand(r); T1.set(x + Math.sin(a) * k, y + rand(0.2, 1.8), z + Math.cos(a) * k); const back = from ? rand(2, 5) : 0; T2.set(Math.sin(a) * rand(1.5, 4) + (from ? (from.x - x) * back * 0.4 : 0), rand(3.5, 8), Math.cos(a) * rand(1.5, 4) + (from ? (from.z - z) * back * 0.4 : 0)); this.rubble.add(T1, T2, rand(0.1, 0.1 + r * 0.13)); } g.fx.dust(x, y, z, clamp(n, 5, 12), this.w.dustC, 1.3 + r * 0.25); g.player.forms.gain(clamp(sum * 0.0016, 0.008, 0.05));
    if (Math.random() < 0.16) this.w.drop(T1.set(x, y + 0.4, z), 1); for (const b of [...this.w.breaks]) if (b.ore && Math.hypot(b.pos.x - x, b.pos.z - z) < r + 0.5) b.hit(); g.met('dig');
  }
  clank(p) { const g = this.g; if (g.time - (this.ct || 0) < 0.3) return; this.ct = g.time; g.sound.sfx('clank'); g.fx.burst(p, 7, ['#fff', '#ffe08a'], 5); if (!g.save.met.hard) { g.save.met.hard = 1; g.ui.toast('Too hard to dig: something is built here'); } }
  /** One blow of the plug. Finds rock in front of Zeebaq and bites into it. */
  punch(pl, k = 1, soft) {
    const L = this.L, p = pl.pos, sx = Math.sin(pl.yaw), sz = Math.cos(pl.yaw), y = pl.grounded ? p.y : Math.max(p.y - 0.2, L.h(p.x, p.z)); for (const d of [0.7, 1.1, 1.5, 1.9]) { const x = p.x + sx * d, z = p.z + sz * d, h = L.h(x, z); if (h < y + 0.75) continue; const r = [0, 1.75, 2.3, 3.2][k] * (1 + 0.16 * (this.g.save.skill?.dig || 0)), q = this.bore(x + sx * r * 0.42, z + sz * r * 0.42, r, y, p); if (q.sum > 0.4) { this.g.hitStop(0.035 + k * 0.012); return true; } if (q.stone && !soft) this.clank(T1.set(x, y + 1, z)); return false; } return false;
  }
  /** Tufts and pebbles go with the ground they stood on. */
  mow(x, z, r) {
    const L = this.L, R = (r + 0.25) ** 2, one = (im, n) => { const A = im.instanceMatrix.array; let hit = false; for (let i = 0; i < n; i++) { const o = i * 16, dx = A[o + 12] - x, dz = A[o + 14] - z; if (dx * dx + dz * dz > R || A[o + 5] === 0 && A[o] === 0 || A[o + 13] < L.h(A[o + 12], A[o + 14]) + 0.02) continue; this.cutGrass.push({ im, i, m: A.slice(o, o + 16), x: A[o + 12], z: A[o + 14] }); for (let q = 0; q < 12; q++) A[o + q] = 0; hit = true; } if (hit) im.instanceMatrix.needsUpdate = true; };
    if (this.w.grass) for (const im of this.w.grass.children) if (Math.abs(im.userData.x - x) < 12 + r && Math.abs(im.userData.z - z) < 12 + r) one(im, im.userData.full); if (this.w.stones) one(this.w.stones, this.w.stones.count);
  }
  /** Puts one old dig back as it was. */
  mend([i0, i1, j0, j1]) {
    const L = this.L, S = L.S; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = this.at(i, j); L.H[k] = this.base[k]; L.cut[k] = 0; for (let q = 0; q < 3; q++) L.K[k * 3 + q] = this.K0[k * 3 + q]; } L.redraw(i0, i1, j0, j1);
    this.cutGrass = this.cutGrass.filter((c) => { if (c.x < i0 - S - 0.3 || c.x > i1 - S + 0.3 || c.z < j0 - S - 0.3 || c.z > j1 - S + 0.3) return true; c.im.instanceMatrix.array.set(c.m, c.i * 16); c.im.instanceMatrix.needsUpdate = true; return false; });
  }

  // ---------------------------------------------------- buried treasure
  plant() {
    const { L, w, g } = this, id = w.id, R = seeded((w.T.seed || 1) * 77 + 5), put = [], S = L.S - 12, soft = (x, z, r) => { for (let a = 0; a < 8; a++) if (this.isHard(x + Math.sin(a * 0.785) * r, z + Math.cos(a * 0.785) * r)) return false; return !this.isHard(x, z); }, far = (x, z, d) => put.every((q) => Math.hypot(q[0] - x, q[1] - z) > d);
    const flat = (gap) => { for (let t = 0; t < 4000; t++) { const x = (R() * 2 - 1) * S, z = (R() * 2 - 1) * S, h = L.h(x, z); if (h < L.sea + 2.8 || L.n(x, z).y < 0.9 || !soft(x, z, 2) || !far(x, z, gap)) continue; put.push([x, z]); return [x, h, z]; } return null; };
    const wall = (gap) => { for (let t = 0; t < 9000; t++) { const x = (R() * 2 - 1) * S, z = (R() * 2 - 1) * S, h = L.h(x, z); if (h < L.sea + 6) continue; const a = R() * TAU, dx = Math.sin(a), dz = Math.cos(a), qx = x + dx * 4.6, qz = z + dz * 4.6, q = L.h(qx, qz); if (h - q < 4.2 || q < L.sea + 1 || L.n(qx, qz).y < 0.85 || !soft(x, z, 1.6) || this.isHard(x + dx * 2, z + dz * 2) || this.isHard(qx, qz) || !far(x, z, gap)) continue; let f = 4.6; while (f > 0.6 && L.h(x + dx * f, z + dz * f) < q + 1.1) f -= 0.1; if (f < 1.2) continue; put.push([x, z]); return [x, q, z, dx, dz, f]; } return null; };
    const A = w.T.amber ?? 6; this.total = A; for (let i = 0; i < A; i++) { const c = i >= A / 2 && wall(18), q = c || flat(20); if (!q) continue; this.bury('amber', i, q[0], c ? q[1] + 0.75 : q[1] - 1.5 - R() * 0.5, q[2], c ? { x: q[0] + q[3] * q[5], y: q[1] + 1.1, z: q[2] + q[4] * q[5] } : { x: q[0], y: q[1], z: q[2] }, R); }
    if (CAPSULES[id]) for (let i = 0; i < CAPSULES[id].length; i++) { const q = flat(16); if (q) this.bury('capsule', i, q[0], q[1] - 1.9, q[2], null, R); }
    for (let i = 0, n = w.T.ore ?? 16; i < n; i++) { const c = R() < 0.45 && wall(5), q = c || flat(6); if (!q) continue; c ? this.ore(q[0] + q[3] * q[5], q[1] + 0.9 + R(), q[2] + q[4] * q[5], R) : this.ore(q[0], q[1], q[2], R); } for (const [x, y, z] of w.T.veins || []) this.ore(x, y, z, R); void g;
  }
  bury(kind, i, x, y, z, hint, R) {
    const { w, g } = this, key = w.id + (kind === 'capsule' ? 'c' : '') + i, S = kind === 'capsule' ? (g.save.caps ||= {}) : (g.save.amber ||= {}); if (S[key]) return; const m = kind === 'capsule' ? makeCapsule() : makeAmber(1.15), root = grp(null, x, y, z); root.add(m); const it = { kind, key, i, x, y, z, hint, up: 0, out: false, got: false };
    let bits = null; if (hint) { bits = grp(w.root, hint.x, hint.y, hint.z); for (let q = 0; q < 5; q++) { const b = new THREE.Mesh(lumpGeo(), AMB), s = 0.05 + R() * 0.08; b.scale.set(s, s * 1.3, s); b.position.set((R() - 0.5) * 1.1, (R() - 0.3) * 0.5, (R() - 0.5) * 1.1); if (Math.abs(this.L.h(hint.x + b.position.x, hint.z + b.position.z) - hint.y) < 1.2 && hint.y === this.L.h(hint.x, hint.z)) b.position.y = this.L.h(hint.x + b.position.x, hint.z + b.position.z) - hint.y + 0.03; bits.add(b); } cluster(bits); }
    it.e = w.add({ root, update: (dt) => {
      const p = g.player.pos, h = this.L.h(x, z), open = h < y + 0.45; if (open !== it.out) { it.out = open; if (open) { g.sound.sfx('find'); g.fx.burst(T1.set(x, y + 0.8, z), 20, ['#ffb52e', '#fff3c4'], 6); if (bits) bits.visible = false; } else if (bits) bits.visible = true; }
      it.up = damp(it.up, open ? 0.75 : 0, 5, dt); m.position.y = it.up + (open ? Math.sin(g.time * 2.4) * 0.1 : 0); if (open) m.rotation.y += dt * 1.8; if (open && !g.frozen && Math.hypot(p.x - x, p.z - z) < 1.9 && Math.abs(p.y - y) < 2.4) { it.got = true; it.e.dead = true; if (bits) w.root.remove(bits); this.items.splice(this.items.indexOf(it), 1); kind === 'capsule' ? g.gotCapsule(key, V(x, y, z)) : g.gotAmber(key, V(x, y, z)); }
    } }); this.items.push(it);
  }
  /** Gold in the rock. Any blow breaks it into bolts. */
  ore(x, y, z, R) { const { w, g } = this, r = grp(null, x, y, z), m = steel('#f0b43c'); for (let i = 0; i < 7; i++) { const a = R() * TAU, k = R() * 0.55, s = 0.13 + R() * 0.17, b = new THREE.Mesh(lumpGeo(), m), bx = Math.sin(a) * k, bz = Math.cos(a) * k, h = this.L.h(x + bx, z + bz) - y; b.scale.set(s, s * 1.15, s); b.position.set(bx, Math.abs(h) < 0.9 ? h : (R() - 0.5) * 0.9, bz); r.add(b); } cluster(r, true); const e = w.add({ root: r, ore: true, pos: V(x, y - 0.4, z), hit: () => { if (e.dead) return; e.dead = true; w.breaks.splice(w.breaks.indexOf(e), 1); g.sound.sfx('ore'); g.fx.burst(T1.set(x, y + 0.4, z), 22, ['#ffcf4a', '#fff3c4', '#d98a1f'], 7); w.drop(T1.set(x, Math.max(y, this.L.h(x, z)), z), 6); } }); w.breaks.push(e); return e; }

  update(dt) {
    this.rubble.update(dt); const g = this.g, p = g.player.pos, L = this.L; let b = null, bd = 13; for (const it of this.items) { if (it.out) continue; const d = Math.hypot(it.x - p.x, it.z - p.z); if (d < bd) { bd = d; b = it; } } this.near = b; this.nearD = b ? bd : 99;
    // Buried amber makes the plug tingle, faster and faster
    if (b && g.running && !g.frozen && !g.fighting && !g.world.ride && !g.world.racing) { this.tick -= dt; if (this.tick < 0) { this.tick = lerp(0.13, 1.05, bd / 13); g.sound.sfx('detect', 1 - bd / 13); g.player.blip = 1; g.met('detect'); if (bd < 3) { const h = L.h(b.x, b.z); g.fx.ring(b.x, h + 0.1, b.z, 1.3, '#ffb52e', 0.5); } } if (bd < 6 && Math.random() < 0.12) g.fx.spawn(b.x + rand(-0.6, 0.6), L.h(b.x, b.z) + 0.1, b.z + rand(-0.6, 0.6), 0, 1.1, 0, 0.9, 0.13, '#ffb52e'); }
    // Old digs close again once Zeebaq is far away
    if (this.sites.length && (this.idle += dt) > 25) { const s = this.sites[0], x = (s[0] + s[1]) / 2 - L.S, z = (s[2] + s[3]) / 2 - L.S; const k = this.at(clamp(Math.round(p.x + L.S), 0, L.N), clamp(Math.round(p.z + L.S), 0, L.N)); if (Math.hypot(x - p.x, z - p.z) > 46 && p.y > this.base[k] - 0.6) { this.mend(s); this.sites.shift(); } else if (this.sites.length > 1) this.sites.push(this.sites.shift()); }
  }
  // ------------------------------------------------------ rocks to throw
  /** The nearest machine Zeebaq would throw at. */
  aim(pl) { const f = this.w.findFoe(pl, 22, this.g.cam.yaw + Math.PI, 0.9); return f ? { at: (o) => o.set(f.pos.x + f.vel.x * 0.25, f.pos.y + (f.fly ? 0 : f.h * 0.5), f.pos.z + f.vel.z * 0.25) } : null; }
  rip(pl) { const x = pl.pos.x + Math.sin(pl.yaw) * 1.1, z = pl.pos.z + Math.cos(pl.yaw) * 1.1; const o = this.scoop(x, z, 1.8, 1.15); if (o.sum < 0.3) { this.clank(T1.set(x, pl.pos.y + 0.2, z)); return null; } this.g.sound.sfx('rip'); return new Rock(this.w, V(x, pl.pos.y + 0.2, z), this.cols[0]); }
}

/** A lump of ground in Zeebaq's hands. */
export class Rock {
  constructor(w, pos, col) { this.w = w; this.rock = true; this.kind = 'rock'; this.pos = pos; this.vel = V(); this.state = 'held'; this.t = 0; this.from = pos.clone(); this.root = grp(null); this.s = 0.72; const m = new THREE.Mesh(lumpGeo(), skin(new THREE.MeshStandardMaterial({ color: col, roughness: 0.92 }), 'rough')); m.scale.setScalar(this.s); m.castShadow = m.receiveShadow = true; this.root.add(m); this.root.position.copy(pos); w.add(this); }
  home() { this.dead = true; }
  carry(p, dt) { this.t += dt * 5; const k = Math.min(1, this.t); T1.set(p.pos.x, p.pos.y + 2.42 + Math.sin(this.w.g.time * 9) * 0.02 * Math.min(1, p.vel.length() / 5), p.pos.z); this.pos.lerpVectors(this.from, T1, smooth(k)); if (k >= 1) this.pos.copy(T1); this.root.position.copy(this.pos); this.root.rotation.y = p.yaw; }
  drop(p) { this.state = 'fly'; p.fwd(this.vel).multiplyScalar(2.5); this.vel.y = 1; }
  throwAt(p, t) { this.state = 'fly'; this.age = 0; const G = 24; if (t) { const q = t.at(T1), d = this.pos.distanceTo(q), k = clamp(d / 23, 0.22, 1); this.vel.set((q.x - this.pos.x) / k, (q.y - this.pos.y) / k + G * k / 2, (q.z - this.pos.z) / k); p.yaw = Math.atan2(q.x - p.pos.x, q.z - p.pos.z); } else { p.fwd(this.vel).multiplyScalar(17); this.vel.y = 3.5; } }
  update(dt) {
    if (this.state !== 'fly') return; const w = this.w, g = w.g, v = this.vel, n = Math.ceil(v.length() * dt / 0.4) || 1, h = dt / n; v.y -= 24 * dt; for (let i = 0; i < n && !this.dead; i++) { this.pos.addScaledVector(v, h); const p = this.pos;
      for (const e of [...w.enemies]) if (!e.ko && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < e.r + 0.7 && Math.abs(e.pos.y + (e.fly ? 0 : e.h * 0.5) - p.y) < e.h * 0.5 + 0.8) { e.hit(3, T2.set(p.x - v.x, p.y, p.z - v.z), 'smash'); this.smash(); break; }
      if (this.dead) break; for (const b of [...w.breaks]) if (dist2(b.pos, p) < 1.5 && Math.abs(b.pos.y - p.y) < 1.8) { b.hit(); this.smash(); break; } if (this.dead) break; const y = w.h(p.x, p.z); if (p.y - 0.4 < y || w.phys.ground(p.x, p.z, p.y + 0.4, p.y - 0.5)) this.smash(); } this.root.position.copy(this.pos); this.root.rotation.x += dt * 9; if (this.pos.y < w.killY) this.dead = true; if (w.land && this.pos.y < w.land.sea - 0.5) { this.dead = true; g.sound.sfx('splash'); }
  }
  smash() { if (this.dead) return; this.dead = true; const big = this.w.g.save.skill?.rock || 0, w = this.w, g = w.g, p = this.pos, v = this.vel, D = w.dig, l = Math.hypot(v.x, v.z) || 1; g.sound.sfx('crunch'); g.shake(0.28); g.fx.flash(p, 1.6); if (D) { const y = w.h(p.x - v.x / l * 1.6, p.z - v.z / l * 1.6); if (w.h(p.x + v.x / l, p.z + v.z / l) > y + 1.5) D.bore(p.x + v.x / l * 0.8, p.z + v.z / l * 0.8, 2.2, y); else if (p.y - w.h(p.x, p.z) < 1.2) D.scoop(p.x, p.z, 1.8 + big * 0.5, 0.7 + big * 0.2); for (let i = 0; i < 9; i++) D.rubble.add(p, T2.set(rand(-5, 5), rand(3, 8), rand(-5, 5)), rand(0.12, 0.3)); } for (const e of [...w.enemies]) if (!e.ko && dist2(e.pos, p) < 2.6 + big * 0.9 && Math.abs(e.pos.y - p.y) < 2) e.hit(1 + big, p, 'bowl'); }
}

/** Loose stones that fly, bounce and shrink away. */
class Rubble {
  constructor(w) { const n = this.n = 110; this.w = w; this.i = 0; this.live = 0; this.p = Array.from({ length: n }, () => ({ l: 0, x: V(), v: V(), s: 0, r: rand(TAU), w: rand(-9, 9) })); const m = this.m = new THREE.InstancedMesh(lumpGeo(), skin(new THREE.MeshStandardMaterial({ roughness: 0.92 }), 'rough'), n); m.castShadow = true; m.frustumCulled = false; const c = w.T.ground.cliff; for (let i = 0; i < n; i++) { m.setMatrixAt(i, M4.makeScale(0, 0, 0)); m.setColorAt(i, C.set(i % 4 === 3 ? w.T.ground.soil || c[0] : c[i % c.length])); } w.root.add(m); }
  add(x, v, s) { const q = this.p[this.i = (this.i + 1) % this.n]; q.l = rand(1.1, 2.1); q.x.copy(x); q.v.copy(v); q.s = s; this.live = 2.4; }
  update(dt) { if (this.live <= 0) return; this.live -= dt; const L = this.w.land; for (let i = 0; i < this.n; i++) { const q = this.p[i]; if (q.l <= 0) { M4.makeScale(0, 0, 0); this.m.setMatrixAt(i, M4); continue; } q.l -= dt; q.v.y -= 22 * dt; q.x.addScaledVector(q.v, dt); const y = L.h(q.x.x, q.x.z) + q.s * 0.6; if (q.x.y < y) { q.x.y = y; q.v.y *= -0.35; q.v.x *= 0.6; q.v.z *= 0.6; q.w *= 0.6; } q.r += q.w * dt; const k = q.s * Math.min(1, q.l * 3); this.m.setMatrixAt(i, M4.compose(q.x, Q.setFromEuler(E.set(q.r, q.r * 0.7, i)), S1.set(k, k * 0.8, k))); } this.m.instanceMatrix.needsUpdate = true; }
}
