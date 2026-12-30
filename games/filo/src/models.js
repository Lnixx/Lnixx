// The cast. Everyone is an appliance or a gadget; faces are LED displays.
import { THREE, V, TAU } from './util.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { gearGeo } from './build.js';
import { skin } from './surface.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const mc = new Map(), gcache = new Map();
export function mat(c, rough = 0.42, metal = 0, o) {
  const k = c + rough + metal + (o ? JSON.stringify(o) : ''); if (!mc.has(k)) mc.set(k, skin(new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, envMapIntensity: 1, ...o }))); return mc.get(k);
}
export const steel = (c = '#d9dde0') => mat(c, 0.28, 0.92);
export function glow(c) { const k = 'g' + c; if (!mc.has(k)) mc.set(k, new THREE.MeshBasicMaterial({ color: hot(c) })); return mc.get(k); }
/** A colour brighter than white paper, so the camera lets it glow. */
export const hot = (c, k = 1.45) => new THREE.Color(c).multiplyScalar(k);
export function glassMat(c = '#bfeaff', op = 0.35) { return mat(c, 0.06, 0.1, { transparent: true, opacity: op, depthWrite: false }); }
const G = (k, f) => { if (!gcache.has(k)) gcache.set(k, f()); return gcache.get(k); };
const rb = (w, h, d, r = 0.06, s = 2) => G(`rb${w},${h},${d},${r},${s}`, () => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01)));
const cy = (a, b, h, s = 20, open = false) => G(`cy${a},${b},${h},${s},${open}`, () => new THREE.CylinderGeometry(a, b, h, s, 1, open));
const sp = (r, w = 20, h = 14) => G(`sp${r},${w},${h}`, () => new THREE.SphereGeometry(r, w, h));
const tor = (r, t, a = TAU, s = 28) => G(`to${r},${t},${a},${s}`, () => new THREE.TorusGeometry(r, t, 10, s, a));

export function mk(parent, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, shadow = true) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = shadow; o.receiveShadow = shadow; parent.add(o); return o;
}
export const grp = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); if (p) p.add(g); return g; };

/** LED eyes on a dark visor. mood(): 'ok' cyan, 'bad' red, 'sleep' dim. */
export function eyes(parent, x, y, z, s = 1, o = {}) {
  const g = grp(parent, x, y, z); g.scale.setScalar(s);
  if (o.visor !== false) mk(g, rb(0.95, 0.46, 0.1, 0.12), mat('#12151c', 0.25, 0.2), 0, 0, -0.02);
  const m = new THREE.MeshBasicMaterial({ color: '#7ff5ff' }), L = mk(g, rb(0.17, 0.26, 0.05, 0.05), m, -0.22, 0, 0.045, 0, 0, 0, false), R = mk(g, rb(0.17, 0.26, 0.05, 0.05), m, 0.22, 0, 0.045, 0, 0, 0, false);
  const e = { g, m, L, R, t: Math.random() * 4, mood(k) { this.k = k; m.color.set(k === 'bad' ? '#ff4a3d' : k === 'sleep' ? '#35545c' : k === 'warm' ? '#ffd479' : '#7ff5ff').multiplyScalar(k === 'sleep' ? 1 : 2); L.rotation.z = k === 'bad' ? -0.42 : 0; R.rotation.z = k === 'bad' ? 0.42 : 0; },
    update(dt) { this.t -= dt; const b = this.t < 0.12 ? 0.12 : this.k === 'sleep' ? 0.18 : 1; L.scale.y = R.scale.y = b; if (this.t < 0) this.t = 2 + Math.random() * 4; } };
  e.mood(o.mood || 'ok'); return e;
}

// ---------------------------------------------------------------- friends
const NPC = {
  dial(r) { // Dial, the old rotary telephone
    const red = mat('#b3262e', 0.3); mk(r, cy(0.75, 0.95, 0.5, 28), mat('#6b4226'), 0, 0.25, 0); mk(r, cy(0.7, 0.7, 0.06, 28), steel('#e8b04a'), 0, 0.52, 0);
    const b = grp(r, 0, 0.55, 0); const c = mk(b, cy(0.42, 0.82, 0.85, 4), red, 0, 0.42, 0, 0, Math.PI / 4); c.scale.z = 0.8;
    const f = grp(b, 0, 0.47, 0.44); f.rotation.x = -0.36; mk(f, cy(0.42, 0.42, 0.08, 28), mat('#fff1d6'), 0, 0, 0, Math.PI / 2); const d = grp(f, 0, 0, 0.05); mk(d, tor(0.3, 0.06), steel(), 0, 0, 0);
    for (let i = 0; i < 9; i++) mk(d, cy(0.045, 0.045, 0.05, 8), mat('#23262d'), Math.cos(i * 0.6 + 0.5) * 0.3, Math.sin(i * 0.6 + 0.5) * 0.3, 0.05, Math.PI / 2, 0, 0, false);
    const e = eyes(f, 0, 0, 0.07, 0.42); const h = grp(b, 0, 1.0, 0); mk(h, rb(1.3, 0.16, 0.24, 0.08), red, 0, 0.14, 0); for (const s of [-1, 1]) mk(h, cy(0.2, 0.17, 0.22, 16), red, s * 0.55, 0, 0);
    return { eyes: e, bob: h, spin: d, top: 2 };
  },
  toasty(r) { // Toasty, the nervous toaster
    for (const s of [-1, 1]) mk(r, rb(0.3, 0.16, 0.6, 0.06), mat('#23262d'), s * 0.4, 0.08, 0.05);
    const b = grp(r, 0, 0.18, 0); mk(b, rb(1.4, 0.95, 0.85, 0.24, 3), steel('#f0d9c8'), 0, 0.5, 0); mk(b, rb(1.46, 0.14, 0.9, 0.06), mat('#ff8a5c'), 0, 0.1, 0);
    const t = grp(b, 0, 0.95, 0); for (const z of [-0.18, 0.18]) { mk(b, rb(0.9, 0.05, 0.16, 0.02), mat('#23262d'), 0, 0.97, z); mk(t, rb(0.7, 0.5, 0.11, 0.08), mat('#d79a52', 0.9), 0, 0, z); }
    const e = eyes(b, 0, 0.55, 0.42, 0.9); mk(b, rb(0.12, 0.1, 0.2, 0.04), mat('#ff8a5c'), 0.74, 0.6, 0); return { eyes: e, bob: t, top: 1.7 };
  },
  brrr(r) { // Brrr, the calm fridge
    const c = mat('#a8e3d8', 0.35); mk(r, rb(1.35, 2.5, 1.1, 0.2, 3), c, 0, 1.32, 0); mk(r, rb(1.2, 0.12, 0.95, 0.04), mat('#23262d'), 0, 0.06, 0); mk(r, rb(1.37, 0.05, 1.05, 0.02), mat('#4f8f86'), 0, 1.5, 0.05);
    const e = eyes(r, 0, 2.0, 0.55, 1); mk(r, rb(0.08, 0.5, 0.12, 0.03), steel(), -0.52, 1.1, 0.6); mk(r, rb(0.08, 0.35, 0.12, 0.03), steel(), -0.52, 1.72, 0.6);
    for (const [x, y, k] of [[0.2, 1.1, '#ff7a59'], [0.42, 0.85, '#ffd257'], [0.05, 0.75, '#5f7bff']]) mk(r, rb(0.16, 0.16, 0.05, 0.04), mat(k), x, y, 0.57); const h = grp(r, 0, 2.6, 0); mk(h, rb(0.9, 0.12, 0.7, 0.05), mat('#f2fbff'), 0, 0, 0); return { eyes: e, bob: h, top: 2.8 };
  },
  squint(r) { // Squint, the telescope who is good at far away
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; mk(r, cy(0.05, 0.07, 1.5, 8), mat('#6b4226', 0.6), Math.sin(a) * 0.4, 0.68, Math.cos(a) * 0.4, Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5); } mk(r, sp(0.2, 18, 12), steel('#e8b04a'), 0, 1.36, 0);
    const b = grp(r, 0, 1.75, 0), t = grp(b); t.rotation.x = -0.42; mk(t, cy(0.42, 0.36, 1.5, 28), mat('#4b3f8f', 0.35), 0, 0, 0, Math.PI / 2); mk(t, cy(0.5, 0.46, 0.34, 28), steel('#e8b04a'), 0, 0, 0.78, Math.PI / 2); mk(t, tor(0.4, 0.05), steel('#e8b04a'), 0, 0, 0.05); mk(t, cy(0.2, 0.28, 0.5, 22), steel('#e8b04a'), 0, 0, -0.95, Math.PI / 2); mk(t, cy(0.4, 0.4, 0.05, 28), mat('#171a2b', 0.15), 0, 0, 0.94, Math.PI / 2);
    for (let i = 0; i < 7; i++) mk(t, sp(0.03 + (i % 3) * 0.012, 8, 6), glow('#fff6cf'), Math.sin(i * 2.1) * 0.42, Math.cos(i * 2.1) * 0.4, -0.5 + i * 0.15, 0, 0, 0, false); const e = eyes(t, 0, 0, 0.99, 0.62, { visor: false }); return { eyes: e, bob: b, top: 2.6 };
  },
  whirl(r) { // Whirl, the washing machine
    mk(r, rb(1.5, 1.75, 1.3, 0.16, 3), mat('#f4f6fb', 0.35), 0, 0.95, 0); mk(r, rb(1.52, 0.4, 1.32, 0.1), mat('#5b7cfa'), 0, 1.66, 0); const e = eyes(r, 0, 1.66, 0.67, 0.72);
    mk(r, tor(0.46, 0.08), steel(), 0, 0.8, 0.68); mk(r, cy(0.44, 0.44, 0.08, 26), mat('#1d3557', 0.2), 0, 0.8, 0.64, Math.PI / 2); const s = grp(r, 0, 0.8, 0.72);
    for (let i = 0; i < 6; i++) mk(s, sp(0.1 + (i % 3) * 0.03, 10, 8), mat(['#ffffff', '#ffc45a', '#8fd3ff'][i % 3]), Math.cos(i) * 0.24, Math.sin(i) * 0.24, 0, 0, 0, 0, false).scale.z = 0.4; for (const x of [-0.5, 0.5]) mk(r, cy(0.12, 0.12, 0.12, 10), mat('#23262d'), x, 0.05, 0); return { eyes: e, spin: s, top: 2 };
  },
  tally(r) { // Tally, the exact calculator
    const b = grp(r, 0, 0.1, 0); b.rotation.x = -0.1; mk(b, rb(1.3, 2, 0.4, 0.14, 3), mat('#40476b'), 0, 1, 0); const e = eyes(b, 0, 1.62, 0.21, 1); mk(b, rb(1.08, 0.12, 0.1, 0.03), mat('#6b2f2f', 0.2), 0, 1.3, 0.2);
    for (let i = 0; i < 16; i++) mk(b, rb(0.2, 0.17, 0.12, 0.05), mat(i % 4 === 3 ? '#ff9d3c' : '#eef0f7'), -0.39 + (i % 4) * 0.26, 1.08 - (i / 4 | 0) * 0.25, 0.22); for (const s of [-1, 1]) mk(r, rb(0.3, 0.2, 0.5, 0.08), mat('#23262d'), s * 0.35, 0.1, 0.1); return { eyes: e, top: 2.2 };
  },
  beep(r) { // Beep, the impatient microwave
    for (const s of [-1, 1]) mk(r, cy(0.09, 0.09, 0.5, 10), steel(), s * 0.5, 0.25, 0); const b = grp(r, 0, 0.5, 0); mk(b, rb(1.8, 1.05, 1, 0.12, 3), mat('#ff5f6d', 0.35), 0, 0.55, 0); mk(b, rb(1.12, 0.78, 0.08, 0.08), mat('#171a22', 0.15), -0.25, 0.55, 0.5);
    const e = eyes(b, -0.25, 0.56, 0.55, 0.95, { visor: false }); e.mood('warm'); for (let i = 0; i < 6; i++) mk(b, rb(0.14, 0.11, 0.07, 0.03), mat('#fff1d6'), 0.52 + (i % 2) * 0.2, 0.62 - (i / 2 | 0) * 0.17, 0.51); mk(b, rb(0.4, 0.16, 0.05, 0.03), glow('#7dffb0'), 0.62, 0.86, 0.51, 0, 0, 0, false); return { eyes: e, bob: b, top: 1.8 };
  },
  click(r) { // Click, the camera that remembers
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; mk(r, cy(0.05, 0.05, 1.1, 8), mat('#23262d'), Math.sin(a) * 0.3, 0.5, Math.cos(a) * 0.3, Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5); }
    const b = grp(r, 0, 1.05, 0); mk(b, rb(1.35, 0.85, 0.55, 0.12, 3), mat('#5a4632', 0.6), 0, 0.42, 0); mk(b, rb(1.37, 0.24, 0.57, 0.08), steel(), 0, 0.78, 0); mk(b, cy(0.36, 0.4, 0.34, 26), mat('#23262d'), 0, 0.36, 0.4, Math.PI / 2); mk(b, tor(0.34, 0.04), steel('#e8b04a'), 0, 0.36, 0.57); mk(b, cy(0.28, 0.28, 0.03, 24), mat('#24466b', 0.08, 0.3), 0, 0.36, 0.575, Math.PI / 2);
    const e = eyes(b, 0, 0.36, 0.6, 0.5, { visor: false }); mk(b, rb(0.36, 0.26, 0.2, 0.05), glow('#fff6cf'), 0.42, 1.0, 0.08, 0, 0, 0, false); mk(b, cy(0.09, 0.09, 0.12, 12), mat('#ff5038'), -0.45, 0.95, 0); return { eyes: e, bob: b, top: 2.3 };
  },
  needle(r) { // Needle, the compass that cannot lie
    mk(r, cy(0.55, 0.7, 0.3, 24), mat('#6b4226'), 0, 0.15, 0); const b = grp(r, 0, 1.15, 0); b.rotation.x = -0.12; mk(b, cy(0.85, 0.85, 0.3, 36), steel('#e8b04a'), 0, 0, 0, Math.PI / 2); mk(b, cy(0.74, 0.74, 0.04, 36), mat('#fff6e0'), 0, 0, 0.15, Math.PI / 2); mk(b, tor(0.18, 0.05), steel('#e8b04a'), 0, 1, 0);
    const n = grp(b, 0, 0, 0.21); for (const s of [1, -1]) mk(n, G('nd', () => new THREE.ConeGeometry(0.09, 0.62, 4)), mat(s > 0 ? '#e3342f' : '#2f6fe3'), 0, s * 0.31, 0, 0, 0, s > 0 ? 0 : Math.PI); for (let i = 0; i < 8; i++) mk(b, rb(0.05, i % 2 ? 0.08 : 0.16, 0.03, 0.01), mat('#2b2f3a'), Math.sin(i * TAU / 8) * 0.64, Math.cos(i * TAU / 8) * 0.64, 0.18, 0, 0, -i * TAU / 8); return { eyes: eyes(b, 0, 0.3, 0.27, 0.62), spin: n, wobble: true, top: 2.3 };
  },
  fizz(r) { // Fizz, the bubbly flask
    const b = grp(r, 0, 0, 0); mk(b, cy(0.3, 0.95, 1.4, 28), glassMat('#e6fbff', 0.4), 0, 0.72, 0); mk(b, cy(0.62, 0.88, 0.75, 28), mat('#35c26b', 0.15, 0, { emissive: '#14a34a', emissiveIntensity: 0.25 }), 0, 0.42, 0); mk(b, cy(0.26, 0.26, 0.5, 18), glassMat('#e6fbff', 0.4), 0, 1.62, 0); mk(b, tor(0.28, 0.05), glassMat('#ffffff', 0.7), 0, 1.86, 0, Math.PI / 2); const c = grp(b, 0, 2.0, 0); mk(c, cy(0.3, 0.24, 0.3, 14), mat('#b88952', 0.9), 0, 0, 0);
    for (let i = 0; i < 6; i++) mk(b, sp(0.05 + (i % 3) * 0.03, 10, 8), glow('#ffd6e7'), Math.sin(i * 2) * 0.4, 0.95 + (i % 3) * 0.13, Math.cos(i * 2) * 0.35, 0, 0, 0, false); return { eyes: eyes(b, 0, 0.62, 0.76, 0.85), bob: c, top: 2.4 };
  },
  stub(r) { // Stub, the pencil that shrinks when it helps
    const b = grp(r, 0, 0.1, 0); mk(b, cy(0.36, 0.36, 0.2, 18), mat('#c23b2e', 0.8), 0, 0.1, 0); mk(b, cy(0.38, 0.38, 0.22, 18), steel(), 0, 0.3, 0); mk(b, cy(0.36, 0.36, 1.05, 6), mat('#f2b632'), 0, 0.93, 0); mk(b, cy(0.12, 0.36, 0.42, 6), mat('#e8c99a', 0.8), 0, 1.66, 0); mk(b, cy(0.01, 0.12, 0.2, 6), mat('#2b2f3a'), 0, 1.97, 0); for (const s of [-1, 1]) { mk(r, rb(0.24, 0.12, 0.36, 0.05), mat('#2b2f3a'), s * 0.2, 0.06, 0.08); } return { eyes: eyes(b, 0, 1.12, 0.33, 0.75), bob: b, top: 2.3 };
  },
  wick(r) { // Wick, the storm lantern who looks after the others
    const br = steel('#c98a3a'), b = grp(r, 0, 0.12, 0); for (const s of [-1, 1]) mk(r, rb(0.34, 0.16, 0.5, 0.06), mat('#4a3020'), s * 0.3, 0.08, 0.06); mk(b, cy(0.62, 0.72, 0.42, 26), br, 0, 0.24, 0); mk(b, cy(0.5, 0.5, 1.0, 26), glassMat('#ffe9c4', 0.3), 0, 0.95, 0); const f = mk(b, sp(0.22, 16, 12), glow('#ffb84a'), 0, 0.82, 0, 0, 0, 0, false); f.scale.y = 1.7; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.78; mk(b, cy(0.035, 0.035, 1.06, 8), br, Math.sin(a) * 0.55, 0.95, Math.cos(a) * 0.55); } const h = grp(b, 0, 1.5, 0); mk(h, cy(0.3, 0.68, 0.34, 26), br, 0, 0.1, 0); mk(h, cy(0.2, 0.2, 0.2, 18), br, 0, 0.34, 0); mk(h, tor(0.34, 0.04, Math.PI), steel(), 0, 0.4, 0); return { eyes: eyes(b, 0, 0.3, 0.68, 0.72), bob: h, top: 2.6 };
  },
  radiator(r) { // Rumble, the radiator who keeps the square warm
    const m = mat('#a8503f', 0.5), b = grp(r, 0, 0.25, 0); for (let i = 0; i < 6; i++) mk(b, rb(0.24, 1.35, 0.42, 0.11, 3), m, -0.68 + i * 0.272, 0.72, 0); for (const y of [0.2, 1.24]) mk(b, cy(0.09, 0.09, 1.7, 14), m, 0, y, 0, 0, 0, Math.PI / 2); for (const s of [-1, 1]) { mk(r, rb(0.22, 0.3, 0.5, 0.06), mat('#5a2a22'), s * 0.6, 0.15, 0); } const v = grp(b, 0.98, 1.24, 0); mk(v, cy(0.17, 0.17, 0.14, 8), steel('#e8b04a'), 0, 0, 0, 0, 0, Math.PI / 2); mk(b, rb(1.7, 0.1, 0.5, 0.04), mat('#d8973a', 0.9), 0, 1.43, 0); return { eyes: eyes(b, 0, 0.84, 0.24, 1.05), bob: v, top: 2.1 };
  },
  shovel(r) { // Skid, the snow shovel who would rather slide
    const b = grp(r, 0, 0.05, 0); mk(b, rb(1.15, 1.05, 0.12, 0.1, 3), mat('#3f7fc0', 0.35), 0, 0.55, 0).rotation.x = -0.1; mk(b, rb(1.2, 0.1, 0.16, 0.04), steel(), 0, 0.06, 0.05); for (const s of [-1, 1]) mk(b, rb(0.07, 0.95, 0.2, 0.03), mat('#2f5f96', 0.4), s * 0.56, 0.58, 0.05); mk(b, cy(0.06, 0.06, 1.3, 10), mat('#a86b3a', 0.7), 0, 1.65, -0.1, -0.1); const h = grp(b, 0, 2.3, -0.17); mk(h, tor(0.2, 0.055, TAU, 20), mat('#b8321c', 0.6), 0, 0.12, 0); mk(b, rb(0.9, 0.16, 0.26, 0.07), mat('#eef4ff', 0.95), 0, 1.1, 0); return { eyes: eyes(b, 0, 0.62, 0.1, 0.95), bob: h, top: 2.7 };
  },
  flatiron(r) { // Glider, the flat iron who learned to skate
    const sh = new THREE.Shape(); sh.moveTo(0, 1.0); sh.quadraticCurveTo(0.68, 0.35, 0.62, -0.7); sh.lineTo(-0.62, -0.7); sh.quadraticCurveTo(-0.68, 0.35, 0, 1.0); const ex = (d) => { const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI); return g; }; mk(r, ex(0.1), steel(), 0, 0.1, 0); const b = grp(r, 0, 0.28, 0); mk(b, ex(0.5), mat('#4b6a8a', 0.35), 0, 0, -0.03).scale.set(0.9, 1, 0.9); const h = grp(b, 0, 0.62, 0); for (const z of [-0.45, 0.3]) mk(h, cy(0.06, 0.07, 0.42, 10), steel('#d9a14a'), 0, 0.16, z); mk(h, cy(0.11, 0.11, 1.0, 14), mat('#2b2f3a'), 0, 0.4, -0.08, Math.PI / 2); const e = grp(b, 0, 0.3, -0.72); void e; return { eyes: eyes(b, 0, 0.36, 0.62, 0.75), bob: h, top: 1.9 };
  },
  magnifier(r) { // Facet, the magnifying glass who looks twice
    const br = steel('#d9a14a'); mk(r, cy(0.42, 0.58, 0.24, 24), mat('#5b4030'), 0, 0.12, 0); mk(r, cy(0.09, 0.12, 0.95, 14), mat('#5b4030', 0.6), 0, 0.68, 0); mk(r, tor(0.12, 0.04), br, 0, 1.1, 0, Math.PI / 2); const b = grp(r, 0, 1.78, 0); mk(b, tor(0.68, 0.09, TAU, 40), br); mk(b, cy(0.64, 0.64, 0.07, 36), glassMat('#cfeaff', 0.35), 0, 0, 0, Math.PI / 2); return { eyes: eyes(b, 0, 0.03, 0.1, 1.05), bob: grp(r), top: 2.7 };
  },
  phone(r) { // roadside phone: Dial calling from town
    mk(r, cy(0.5, 0.6, 0.2, 20), mat('#2b2f3a'), 0, 0.1, 0); mk(r, cy(0.09, 0.09, 1.3, 10), steel('#e8b04a'), 0, 0.8, 0); const b = grp(r, 0, 1.45, 0); mk(b, rb(0.62, 0.8, 0.32, 0.1, 3), mat('#b3262e', 0.3), 0, 0.2, 0); const h = grp(b, 0, 0.62, 0.1); mk(h, rb(0.72, 0.13, 0.18, 0.06), mat('#b3262e', 0.3), 0, 0.07, 0); for (const s of [-1, 1]) mk(h, cy(0.12, 0.1, 0.16, 12), mat('#b3262e', 0.3), s * 0.3, 0, 0);
    mk(b, cy(0.2, 0.2, 0.05, 20), mat('#fff1d6'), 0, 0.2, 0.17, Math.PI / 2); mk(b, tor(0.14, 0.03), steel(), 0, 0.2, 0.2); return { bob: h, top: 2.2, ring: true };
  },
};
const BIG = { ferro: () => makeGrabbus(), litmus: () => makeBoilover(), gear: () => makeOverwind(), tower: () => makeSurge() };
export function makeNPC(kind) { if (BIG[kind]) { const m = BIG[kind](); m.eyes.mood(kind === 'tower' ? 'warm' : 'ok'); return { root: m.root, eyes: m.eyes, big: m }; } const root = grp(null); return { root, ...NPC[kind](root) }; }

// ------------------------------------------------- glitched gadgets
/** A turned shape from [radius, height] pairs. */
const turn = (p, n = 30) => new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), n);
const ENEMY = {
  popper(r) { // a fat chrome toaster egg on big wheels
    const b = grp(r, 0, 0.32, 0); mk(b, turn([[0, 0], [0.5, 0], [0.72, 0.18], [0.76, 0.42], [0.62, 0.74], [0.42, 0.9], [0, 0.92]]), steel('#c9cfd6')); mk(b, tor(0.74, 0.07, TAU, 36), mat('#d63a2f'), 0, 0.3, 0, Math.PI / 2); mk(b, tor(0.42, 0.06, TAU, 28), steel('#e8b04a'), 0, 0.9, 0, Math.PI / 2); mk(b, cy(0.36, 0.36, 0.04, 24), mat('#23262d'), 0, 0.9, 0); const t = grp(b, 0, 0.72, 0); mk(t, cy(0.32, 0.32, 0.13, 22), mat('#6b3f20', 0.9), 0, 0.12, 0, Math.PI / 2); mk(t, cy(0.25, 0.25, 0.15, 22), mat('#d99a4a', 0.9), 0, 0.12, 0, Math.PI / 2);
    for (const q of [-1, 1]) mk(b, turn([[0, 0], [0.14, 0], [0.2, 0.2], [0.06, 0.5], [0, 0.52]], 14), mat('#d63a2f'), q * 0.68, 0.42, -0.06, 0, 0, -q * 0.75); const w = [-1, 1].map((q) => { const o = mk(r, tor(0.26, 0.1, TAU, 24), mat('#23262d'), q * 0.74, 0.34, 0, 0, Math.PI / 2, 0); return o; }); return { eyes: eyes(b, 0, 0.46, 0.7, 0.95, { mood: 'bad' }), body: b, toast: t, wheels: w, r: 0.75, h: 1.3 };
  },
  buzzer(r) { // fan drone
    const b = grp(r, 0, 0, 0); mk(b, sp(0.42, 20, 14), mat('#5b3fa8', 0.35), 0, 0, 0).scale.y = 0.72; mk(b, tor(0.43, 0.06), steel(), 0, 0, 0, Math.PI / 2); const f = [];
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + Math.PI / 4, x = Math.sin(a) * 0.72, z = Math.cos(a) * 0.72; mk(b, tor(0.3, 0.035), mat('#ffb52e'), x, 0.18, z, Math.PI / 2); mk(b, cy(0.035, 0.035, 0.5, 6), steel(), x * 0.65, 0.1, z * 0.65, Math.cos(a) * 1.4, 0, -Math.sin(a) * 1.4); const p = mk(b, rb(0.52, 0.02, 0.09, 0.01), mat('#eef0f7'), x, 0.18, z); f.push(p); }
    const gun = mk(b, cy(0.1, 0.13, 0.26, 12), mat('#23262d'), 0, -0.24, 0.24, 1.1); return { eyes: eyes(b, 0, 0.04, 0.37, 0.72, { mood: 'bad' }), body: b, fans: f, gun, r: 0.85, h: 0.8, fly: true };
  },
  rammer(r) { // robot vacuum with a bumper
    const b = grp(r, 0, 0.1, 0); mk(b, cy(0.8, 0.88, 0.42, 28), mat('#2f6b4f', 0.4), 0, 0.28, 0); mk(b, cy(0.55, 0.78, 0.16, 28), mat('#e9f2ea'), 0, 0.56, 0); mk(b, cy(0.2, 0.2, 0.08, 16), glow('#ff5038'), 0, 0.67, 0, 0, 0, 0, false); mk(b, rb(1.6, 0.4, 0.2, 0.09), steel('#ffcf3d'), 0, 0.27, 0.82); return { eyes: eyes(b, 0, 0.55, 0.62, 0.7, { mood: 'bad' }), body: b, r: 0.95, h: 0.9 };
  },
  leako(r) { // leaking battery
    const b = grp(r, 0, 0.12, 0); mk(b, cy(0.42, 0.42, 0.85, 22), mat('#23262d'), 0, 0.45, 0); mk(b, cy(0.43, 0.43, 0.3, 22), mat('#e0483b'), 0, 0.95, 0); mk(b, cy(0.15, 0.15, 0.14, 14), steel(), 0, 1.16, 0); for (const s of [-1, 1]) mk(r, rb(0.22, 0.14, 0.34, 0.05), mat('#e0483b'), s * 0.22, 0.07, 0.05); mk(b, sp(0.13, 10, 8), mat('#ff7f6b', 0.1), 0.3, 1.02, 0.25); return { eyes: eyes(b, 0, 0.55, 0.4, 0.75, { mood: 'bad' }), body: b, r: 0.6, h: 1.3 };
  },
  nutty(r) { // a loose hex nut: they always come in a crowd
    const b = grp(r, 0, 0.44, 0), w = grp(b); mk(w, G('nut', () => { const s = new THREE.Shape(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; i ? s.lineTo(Math.cos(a) * 0.46, Math.sin(a) * 0.46) : s.moveTo(0.46, 0); } const h = new THREE.Path(); h.absarc(0, 0, 0.2, 0, TAU, true); s.holes.push(h); const g = new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 }); g.translate(0, 0, -0.17); g.rotateY(Math.PI / 2); return g; }), steel('#d98a3a')); mk(b, cy(0.17, 0.17, 0.5, 16), mat('#23262d'), 0, 0, 0, 0, 0, Math.PI / 2);
    const e = eyes(b, 0, 0.14, 0.44, 0.52, { mood: 'bad' }); return { eyes: e, body: b, roll: w, r: 0.48, h: 0.9 };
  },
  stomper(r) { // an iron bell on one giant spring
    const b = grp(r, 0, 0, 0), red = mat('#7b3fd0', 0.32), g = steel('#e8b04a'); mk(b, turn([[0, 0], [0.8, 0], [0.86, 0.1], [0.7, 0.24], [0.3, 0.32], [0, 0.32]]), mat('#2b2f3a', 0.5)); const P = []; for (let i = 0; i <= 80; i++) { const a = i / 80 * TAU * 4; P.push(V(Math.sin(a) * 0.36, 0.28 + i / 80 * 0.95, Math.cos(a) * 0.36)); } mk(b, G('bigspring', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 110, 0.07, 8)), g);
    const j = grp(b, 0, 1.1, -0.6); mk(j, turn([[0, 0], [0.98, 0], [1.02, 0.1], [0.86, 0.3], [0.74, 0.72], [0.5, 1.02], [0.2, 1.14], [0, 1.15]], 34), red, 0, 0, 0.6); mk(j, tor(0.98, 0.09, TAU, 40), g, 0, 0.06, 0.6, Math.PI / 2); mk(j, sp(0.17, 16, 12), g, 0, 1.24, 0.6); for (let i = 0; i < 10; i++) mk(j, new THREE.ConeGeometry(0.1, 0.26, 8), steel(), Math.sin(i / 10 * TAU) * 0.84, -0.1, 0.6 + Math.cos(i / 10 * TAU) * 0.84, Math.PI, 0, 0, false); return { eyes: eyes(j, 0, 0.5, 1.42, 1.15, { mood: 'bad' }), body: b, jaw: j, r: 0.95, h: 2.1 };
  },
  brute(r) { // a furnace as round as a boulder, with fists like anchors
    const b = grp(r, 0, 0.3, 0), w = steel('#5c6478'), red = mat('#c8402f', 0.4), dk = mat('#23262d', 0.5), g = steel('#e8b04a'); mk(b, turn([[0, 0.05], [0.7, 0.08], [1.25, 0.45], [1.5, 1.1], [1.42, 1.75], [1.0, 2.25], [0.55, 2.4], [0, 2.42]], 40), w, 0, 0, 0, 0, 0, 0).scale.z = 0.92; mk(b, tor(1.5, 0.1, TAU, 48), g, 0, 1.12, 0, Math.PI / 2).scale.y = 0.92; for (const q of [-1, 1]) { mk(b, cy(0.17, 0.2, 0.9, 16), dk, q * 0.55, 2.7, -0.5, -0.25, 0, -q * 0.2); mk(b, tor(0.18, 0.05, TAU, 20), g, q * 0.64, 3.1, -0.62, Math.PI / 2); }
    mk(b, tor(0.66, 0.13, TAU, 36), g, 0, 0.92, 1.32, -0.12); mk(b, cy(0.64, 0.64, 0.1, 30), glow('#ff6a2a'), 0, 0.92, 1.27, Math.PI / 2 - 0.12, 0, 0, false); const d = grp(b, 0, 0.92, 1.38); d.rotation.x = -0.12; for (let i = 0; i < 6; i++) mk(d, cy(0.045, 0.045, 0.62, 8), dk, Math.sin(i / 6 * TAU) * 0.31, Math.cos(i / 6 * TAU) * 0.31, 0, 0, 0, -i / 6 * TAU, false);
    for (const q of [-1, 1]) { mk(b, sp(0.46, 20, 14), red, q * 1.42, 1.72, 0); mk(b, tor(0.62, 0.17, Math.PI * 0.95, 20), dk, q * 1.62, 1.15, 0.1, 0, Math.PI / 2, q * 0.35); mk(b, sp(0.56, 22, 16), red, q * 1.75, 0.62, 0.62); mk(b, tor(0.5, 0.08, TAU, 28), g, q * 1.75, 0.86, 0.54, Math.PI / 2 - 0.4); for (let i = 0; i < 3; i++) mk(b, new THREE.ConeGeometry(0.11, 0.26, 10), steel(), q * 1.75 + (i - 1) * 0.28, 0.6, 1.16, Math.PI / 2, 0, 0, false); mk(b, turn([[0, -0.32], [0.4, -0.32], [0.42, -0.2], [0.24, 0.1], [0, 0.2]], 18), dk, q * 0.66, 0, 0.1); }
    fuse(b, g, Array.from({ length: 16 }, (_, i) => [sp(0.055, 8, 6), Math.sin(i / 16 * TAU) * 1.3, 1.92, Math.cos(i / 16 * TAU) * 1.2])); const e = eyes(b, 0, 1.92, 1.14, 1.6, { mood: 'bad' }); e.g.rotation.x = -0.3; return { eyes: e, body: b, drum: d, r: 1.45, h: 3 };
  },
};
/** Small metal parts joined into one mesh, so detail costs one draw: [geometry, x, y, z, rx, ry, rz]. */
export function fuse(parent, m, list) { const L = list.map(([g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0]) => { const q = g.index ? g.toNonIndexed() : g.clone(); q.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1))); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; }); const o = new THREE.Mesh(mergeGeometries(L), m); o.castShadow = false; o.receiveShadow = true; parent.add(o); return o; }
const SCREW = () => cy(0.035, 0.04, 0.03, 6), H = Math.PI / 2;
/** Screws, seams, vents and cables that make each machine look built, not drawn. */
const DETAIL = {
  rammer: (b) => { fuse(b, steel('#6d7580'), [...Array.from({ length: 10 }, (_, i) => [SCREW(), Math.sin(i / 10 * TAU) * 0.72, 0.62, Math.cos(i / 10 * TAU) * 0.72, 0.2]), ...[-1, 1].map((s) => [cy(0.05, 0.05, 0.3, 10), s * 0.45, 0.27, 0.72, H]), ...[-1, 1].map((s) => [cy(0.03, 0.03, 0.24, 8), s * 0.45, 0.27, 0.62, H]), [tor(0.86, 0.025, TAU, 40), 0, 0.42, 0, H]]); fuse(b, mat('#17191f', 0.9), [-0.5, -0.25, 0, 0.25, 0.5].map((x) => [rb(0.14, 0.14, 0.1, 0.03), x, 0.1, 0.84])); },
  leako: (b) => { fuse(b, steel('#8f98a3'), [[tor(0.43, 0.022, TAU, 34), 0, 0.8, 0, H], [tor(0.43, 0.022, TAU, 34), 0, 0.12, 0, H], ...[0, 1, 2, 3].map((i) => [rb(0.02, 0.5, 0.02, 0.008), Math.sin(i * 1.571 + 2) * 0.425, 0.45, Math.cos(i * 1.571 + 2) * 0.425])]); },
};
export function makeEnemy(kind) { const root = grp(null), e = { root, ...ENEMY[kind](root) }; DETAIL[kind]?.(e.body); return e; }

// ---------------------------------------------------------------- bosses
export function makeGrabbus() { // the hoarding crane
  const root = grp(null), yel = mat('#f2a81d', 0.45), dk = mat('#2b2f3a', 0.5);
  mk(root, cy(3.1, 3.5, 0.9, 32), dk, 0, 0.45, 0); mk(root, tor(3.2, 0.22), steel('#8f98a3'), 0, 0.85, 0, Math.PI / 2);
  const top = grp(root, 0, 0.9, 0); mk(top, cy(2.3, 2.7, 0.5, 28), yel, 0, 0.25, 0); mk(top, rb(3.4, 2.8, 3, 0.35, 3), yel, 0, 1.9, -0.2); mk(top, rb(2.9, 1.3, 0.2, 0.2), mat('#12151c', 0.2, 0.2), 0, 2.35, 1.3); const e = eyes(top, 0, 2.35, 1.42, 2.3, { visor: false, mood: 'bad' });
  for (let i = 0; i < 6; i++) mk(top, rb(0.5, 0.35, 0.1, 0.05), dk, -1.25 + i * 0.5, 0.85, 1.32, 0, 0, 0.5);
  const hop = grp(top, 0, 1.8, -2.4); mk(hop, rb(3.6, 1.8, 1.8, 0.2), mat('#a5472a', 0.7), 0, 0, 0); const junk = grp(hop, 0, 1, 0); const cols = ['#ffd257', '#7fe3e0', '#ff7a59', '#d6dadd', '#8f6bff'];
  for (let i = 0; i < 16; i++) mk(junk, i % 3 ? rb(0.6, 0.6, 0.6, 0.1) : sp(0.36, 12, 10), i % 4 ? mat(cols[i % 5]) : steel(), (i % 4 - 1.5) * 0.8, (i / 8 | 0) * 0.5 + (i % 3) * 0.1, ((i >> 2) % 2 - 0.5) * 0.9, i, i * 2, i);
  const boom = grp(top, 0, 3.2, 0.4); const beam = grp(boom); mk(beam, rb(0.5, 0.5, 10, 0.1), yel, 0, 0, 5); for (let i = 0; i < 9; i++) mk(beam, rb(0.08, 0.7, 0.08, 0.02), dk, 0, 0.36, 0.8 + i * 1.05, i % 2 ? 0.7 : -0.7); mk(beam, cy(0.4, 0.4, 0.6, 16), steel(), 0, 0, 10, 0, 0, Math.PI / 2);
  const magnet = grp(null); const mm = new THREE.MeshStandardMaterial({ color: '#e3342f', roughness: 0.35, emissive: '#e3342f', emissiveIntensity: 0.35 }); mk(magnet, G('gm', () => new THREE.TorusGeometry(1.15, 0.45, 14, 26, Math.PI)), mm, 0, 1.2, 0); for (const s of [-1, 1]) { mk(magnet, cy(0.45, 0.45, 0.9, 20), mm, s * 1.15, 0.78, 0); mk(magnet, cy(0.47, 0.47, 0.42, 20), steel('#eef0f2'), s * 1.15, 0.2, 0); } mk(magnet, cy(0.16, 0.16, 0.7, 10), steel(), 0, 2.5, 0);
  return { root, top, boom, beam, magnet, magMat: mm, eyes: e, junk };
}
export function makeBoilover() { // the raging kettle
  const root = grp(null), cop = steel('#d3622e'), dk = mat('#2b2f3a', 0.5); const b = grp(root, 0, 0.7, 0);
  mk(b, sp(2.3, 32, 22), cop, 0, 1.9, 0).scale.y = 0.86; mk(b, cy(1.9, 2.1, 0.5, 30), dk, 0, 0.25, 0); mk(b, tor(2.27, 0.12), steel('#e8b04a'), 0, 1.9, 0, Math.PI / 2);
  const sp1 = grp(b, 0, 2.0, 1.9); mk(sp1, cy(0.36, 0.7, 1.9, 18), cop, 0, 0.55, 0.6, 0.85); mk(sp1, tor(0.38, 0.09), steel('#e8b04a'), 0, 1.18, 1.3, 0.85 + Math.PI / 2); mk(b, G('kh', () => new THREE.TorusGeometry(2.1, 0.2, 10, 30, Math.PI)), dk, 0, 3.2, 0, 0, Math.PI / 2);
  const e = eyes(b, 0, 2.75, 1.72, 2, { mood: 'bad' }); e.g.rotation.x = -0.5; const lid = grp(b, 0, 3.75, 0); mk(lid, cy(0.9, 1.25, 0.3, 28), cop, 0, 0, 0); mk(lid, sp(0.32, 16, 12), dk, 0, 0.38, 0);
  const lm = new THREE.MeshStandardMaterial({ color: '#ff5a3c', emissive: '#ff5a3c', emissiveIntensity: 1.1, roughness: 0.15 }); const liquid = mk(b, cy(1.12, 1.12, 0.14, 28), lm, 0, 3.7, 0); const fl = grp(root, 0, 0.35, 0); const fm = glow('#ff8b2b'), f2 = glow('#58b6ff'); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; mk(fl, G('fl', () => new THREE.ConeGeometry(0.28, 1.1, 8)), i % 2 ? fm : f2, Math.sin(a) * 1.9, 0, Math.cos(a) * 1.9, 0, 0, 0, false); }
  for (const a of [0.8, 2.4, 3.9, 5.5]) mk(root, cy(0.2, 0.28, 0.9, 10), dk, Math.sin(a) * 1.7, 0.45, Math.cos(a) * 1.7); return { root, body: b, lid, liquid, liqMat: lm, eyes: e, flames: fl };
}
export function makeOverwind() { // the proud clock
  const root = grp(null), blue = mat('#2453c9', 0.32), br = steel('#edb743'); const b = grp(root, 0, 1, 0); mk(b, cy(2.5, 2.5, 1.5, 40), blue, 0, 2.5, 0, Math.PI / 2); mk(b, tor(2.5, 0.2, TAU, 44), br, 0, 2.5, 0.75); mk(b, cy(2.3, 2.3, 0.08, 40), mat('#fff6e0', 0.5), 0, 2.5, 0.76, Math.PI / 2);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; mk(b, rb(i % 3 ? 0.1 : 0.2, i % 3 ? 0.28 : 0.45, 0.08, 0.03), mat('#23262d'), Math.sin(a) * 1.98, 2.5 + Math.cos(a) * 1.98, 0.82, 0, 0, -a, false); }
  const e = eyes(b, 0, 2.95, 0.86, 1.9, { mood: 'bad' }), h1 = grp(b, 0, 2.5, 0.95), h2 = grp(b, 0, 2.5, 1.0); mk(h1, rb(0.16, 1.2, 0.06, 0.05), mat('#23262d'), 0, 0.55, 0); mk(h2, rb(0.1, 1.8, 0.06, 0.04), mat('#e3342f'), 0, 0.8, 0); mk(b, cy(0.16, 0.16, 0.2, 14), br, 0, 2.5, 1.0, Math.PI / 2);
  const bells = [-1, 1].map((s) => { const g = grp(b, s * 1.35, 5.0, 0); g.rotation.z = -s * 0.45; mk(g, G('bell', () => new THREE.SphereGeometry(0.85, 24, 12, 0, TAU, 0, Math.PI / 2)), br, 0, 0, 0); mk(g, sp(0.14, 10, 8), br, 0, 0.9, 0); return g; }); for (const s of [-1, 1]) { mk(b, cy(0.18, 0.18, 1.3, 12), br, s * 1.3, 0.1, 0, 0, 0, s * 0.35); mk(b, sp(0.34, 14, 10), br, s * 1.55, -0.62, 0); }
  const crown = grp(b, 0, 5.0, 0); mk(crown, cy(0.34, 0.34, 0.6, 16), br, 0, 0.2, 0); const cm = new THREE.MeshStandardMaterial({ color: '#ff4a3d', emissive: '#ff4a3d', emissiveIntensity: 0.5, roughness: 0.4 }); mk(crown, cy(0.75, 0.85, 0.35, 24), cm, 0, 0.62, 0); const key = grp(b, 0, 2.5, -0.9); mk(key, cy(0.12, 0.12, 0.8, 10), br, 0, 0, -0.3, Math.PI / 2); mk(key, tor(0.5, 0.14), br, -0.5, 0, -0.75); mk(key, tor(0.5, 0.14), br, 0.5, 0, -0.75); return { root, body: b, eyes: e, h1, h2, bells, crown, crownMat: cm, key };
}
export function makeSurge() { // the overloaded transformer
  const root = grp(null), dk = mat('#1f2433', 0.4), wh = mat('#e9edf5', 0.3), cop = steel('#e07b3a'); const b = grp(root, 0, 0.6, 0); mk(b, cy(1.9, 2.4, 1.1, 8), dk, 0, 0.55, 0); for (let i = 0; i < 5; i++) mk(b, cy(1.5 - i * 0.1, 1.55 - i * 0.1, 0.28, 30), i % 2 ? cop : wh, 0, 1.3 + i * 0.36, 0); mk(b, cy(1.0, 1.1, 2, 24), cop, 0, 2.2, 0); for (let i = 0; i < 10; i++) mk(b, tor(1.12, 0.06), mat('#a4431b', 0.4), 0, 3 + i * 0.12, 0, Math.PI / 2);
  const head = grp(b, 0, 4.9, 0); mk(head, tor(1.55, 0.62, TAU, 40), steel('#dfe6ee'), 0, 0, 0, Math.PI / 2); const cm = new THREE.MeshBasicMaterial({ color: '#9fe8ff' }); const core = mk(head, sp(0.85, 24, 16), cm, 0, 0.1, 0, 0, 0, 0, false); const e = eyes(head, 0, 0.05, 2.05, 2.1, { mood: 'bad' });
  const arms = [-1, 1].map((s) => { const a = grp(b, s * 2.2, 3.1, 0); mk(a, sp(0.55, 16, 12), dk, 0, 0, 0); mk(a, cy(0.24, 0.24, 1.5, 12), cop, s * 0.6, -0.5, 0.2, 0, 0, s * 0.85); const c = grp(a, s * 1.25, -1.05, 0.3); mk(c, rb(0.9, 0.7, 0.9, 0.2), dk, 0, 0, 0); for (const q of [-1, 1]) mk(c, rb(0.14, 0.75, 0.14, 0.04), steel('#edb743'), q * 0.24, -0.6, 0); return a; }); return { root, body: b, head, core, coreMat: cm, eyes: e, arms };
}
// ------------------------------------------------------------------ items
export const boltGeo = () => G('bolt', () => { const s = new THREE.Shape(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; i ? s.lineTo(Math.cos(a) * 0.3, Math.sin(a) * 0.3) : s.moveTo(0.3, 0); } const h = new THREE.Path(); h.absarc(0, 0, 0.14, 0, TAU, true); s.holes.push(h); const g = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }); g.translate(0, 0, -0.07); return g; });
export function makeFuse(c = '#ffcf3d') { const g = grp(null); mk(g, cy(0.36, 0.36, 0.95, 24), glassMat('#fff3c4', 0.45)); mk(g, cy(0.1, 0.1, 0.9, 10), glow(c), 0, 0, 0, 0, 0, 0, false); for (const s of [-1, 1]) mk(g, cy(0.42, 0.42, 0.3, 24), steel('#edb743'), 0, s * 0.55, 0); g.rotation.z = 0.35; const o = grp(null); o.add(g); return o; }
export function makeCore(c) { const g = grp(null); const s = mk(g, sp(0.6, 24, 18), glow(c), 0, 0, 0, 0, 0, 0, false); for (let i = 0; i < 3; i++) mk(g, tor(0.95, 0.07), steel('#edb743'), 0, 0, 0, i * 1.05, i * 0.7, 0); g.userData.s = s; return g; }
export function makeWisdomChip() { const g = grp(null); mk(g, rb(0.8, 0.8, 0.16, 0.06), mat('#1d2a4a', 0.3)); mk(g, rb(0.42, 0.42, 0.2, 0.04), glow('#8fd8ff'), 0, 0, 0, 0, 0, 0, false); for (let i = 0; i < 12; i++) { const a = (i % 3 - 1) * 0.22, s = i / 3 | 0; mk(g, rb(0.07, 0.16, 0.06, 0.02), steel('#edb743'), s < 2 ? a : (s === 2 ? -0.46 : 0.46), s < 2 ? (s ? 0.46 : -0.46) : a, 0, 0, 0, s < 2 ? 0 : Math.PI / 2); } return g; }
export function makeCrate(kind = 'steel') { // magnetic weight, 10 kg
  const g = grp(null), c = kind === 'red' ? '#e3342f' : kind === 'blue' ? '#2f6fe3' : null; if (c) { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, emissive: c, emissiveIntensity: 0.3 }); mk(g, sp(0.62, 24, 18), m); mk(g, tor(0.63, 0.07), steel(), 0, 0, 0, Math.PI / 2); mk(g, tor(0.63, 0.07), steel(), 0, 0, 0); }
  else { mk(g, rb(1.1, 1.1, 1.1, 0.1), steel('#aab4bf')); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mk(g, rb(0.2, 1.16, 0.2, 0.05), mat('#e8772e'), x * 0.48, 0, z * 0.48); mk(g, rb(0.6, 0.5, 1.14, 0.05), mat('#2b2f3a')); mk(g, rb(1.14, 0.5, 0.6, 0.05), mat('#2b2f3a')); } return g;
}
export function makeFlask(c) { const g = grp(null); mk(g, sp(0.2, 14, 10), mat(c, 0.1, 0, { emissive: c, emissiveIntensity: 0.6 })); mk(g, cy(0.07, 0.09, 0.2, 10), glassMat('#ffffff', 0.6), 0, 0.24, 0); mk(g, cy(0.08, 0.08, 0.08, 10), mat('#b88952'), 0, 0.36, 0); return g; }
export { gearGeo, rb, cy, sp, tor };
void V;
