// The crowd: five creatures for each land, twenty-five in all. Each has its own
// outline and its own face, so a field of them never looks like one thing copied.
import { THREE, V, TAU } from './util.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const C = new THREE.Color(), UP = V(0, 1, 0), INK = '#171923', WH = '#fff8ea', H = Math.PI / 2;
const BRASS = '#e8b04a', STEEL = '#c3cad2', IRON = '#5c6478';
/** How the drawing code turns a part: legs walk, `SPIN` goes round, `ROLL` rolls like a wheel. */
const SPIN = 10, ROLL = -10;

function kit(lo) {
  const body = [], glow = [];
  const put = (list, g, c, x, y, z, o = {}) => {
    g = g.index ? g.toNonIndexed() : g; if (o.s) g.scale(...o.s); if (o.dir) g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, o.dir)); if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); if (o.ry) g.rotateY(o.ry); g.translate(x, y, z); g.deleteAttribute('uv');
    const n = g.attributes.position.count, col = new Float32Array(n * 3), leg = new Float32Array(n).fill(o.leg || 0), keep = new Float32Array(n).fill(c ? 1 : 0); C.set(c || '#ffffff'); for (let i = 0; i < n; i++) col.set([C.r, C.g, C.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('leg', new THREE.BufferAttribute(leg, 1)); g.setAttribute('keep', new THREE.BufferAttribute(keep, 1)); list.push(g);
  };
  const k = {
    lo, body, glow,
    // colour null means "the colour of this one"; anything else stays as it is
    ball: (r, c, x, y, z, o) => put(body, new THREE.SphereGeometry(r, lo ? 7 : 16, lo ? 5 : 11), c, x, y, z, o),
    cone: (r, h, c, x, y, z, o, n = 12) => put(body, new THREE.ConeGeometry(r, h, lo ? Math.min(n, 5) : n), c, x, y, z, o),
    rod: (a, b, h, c, x, y, z, o, n = 12) => put(body, new THREE.CylinderGeometry(a, b, h, lo ? Math.min(n, 6) : n), c, x, y, z, o),
    ring: (r, t, c, x, y, z, o, arc = TAU) => put(body, new THREE.TorusGeometry(r, t, lo ? 3 : 7, lo ? 9 : 24, arc), c, x, y, z, o),
    turn: (p, c, x = 0, y = 0, z = 0, o) => { let q = p.map(([a, b]) => new THREE.Vector2(a, b)); if (o?.soft && !lo) q = new THREE.SplineCurve(q).getPoints(18).map((v) => v.setX(Math.max(0, v.x))); put(body, new THREE.LatheGeometry(q, lo ? 7 : o?.soft ? 26 : 22), c, x, y, z, o); },
    gem: (r, c, x, y, z, o) => put(body, new THREE.OctahedronGeometry(r, 0), c, x, y, z, o),
    fine: (f) => { if (!lo) f(); },
    /** A round eye with a dark pupil. `sy` squashes it, `up` is where it looks. */
    eye: (x, y, z, r, o = {}) => { const g = new THREE.SphereGeometry(r, lo ? 6 : 14, lo ? 4 : 10), s = [o.sx || 1, o.sy || 1, 0.6]; if (lo) put(body, g, WH, x, y, z, { s }); else { g.scale(...s); const q = g.toNonIndexed(); q.translate(x, y, z); q.deleteAttribute('uv'); glow.push(q); } put(body, new THREE.SphereGeometry(r * (o.p || 0.5), lo ? 5 : 10, lo ? 3 : 7), INK, x + (o.lx || 0) * r, y + (o.ly || 0) * r, z + r * 0.46, { s: [1, o.py || 1.15, 0.5] }); },
    /** A heavy eyelid gives each one its own mood. */
    lid: (x, y, z, r, c, tilt = 0) => { if (!lo) put(body, new THREE.SphereGeometry(r * 1.1, 14, 6, 0, TAU, 0, H * 0.86), c, x, y, z, { s: [1, 1, 0.68], rx: 0.18, rz: tilt }); },
    feet: (w, c, y = 0.24) => { for (const s of [-1, 1]) { put(body, new THREE.CylinderGeometry(0.05, 0.05, y, 6), STEEL, s * w, y * 0.66, 0, { leg: s }); put(body, new THREE.SphereGeometry(0.13, lo ? 5 : 10, lo ? 3 : 7), c, s * w, 0.07, 0.05, { s: [1, 0.6, 1.4], leg: s }); } },
    grin: (x, y, z, r, c = INK, up) => { if (!lo) put(body, new THREE.TorusGeometry(r, r * 0.17, 5, 14, Math.PI), c, x, y, z, { rz: up ? 0 : Math.PI, s: [1, 0.7, 1] }); },
  };
  return k;
}
const round = (n, f) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; f(Math.sin(a), Math.cos(a), a, i); } };
const cog = (k, r, y, c, n, leg, z = 0, up = true, w = 0.16) => { if (up) k.rod(r, r, w, c, 0, y, z, { leg }, 20); else k.rod(r, r, w, c, 0, y, z, { rz: H, leg }, 20); round(k.lo ? Math.min(n, 6) : n, (s, q) => { if (up) k.rod(0.075, 0.095, 0.17, c, s * (r + 0.05), y, z + q * (r + 0.05), { dir: V(s, 0, q), leg }, 4); else k.rod(0.09, 0.12, 0.2, c, 0, y + s * (r + 0.06), z + q * (r + 0.06), { dir: V(0, s, q), leg }, 4); }); };

const MAKE = {
  // ---- Socket Town: little lights, knobs and loudspeakers
  hub: (k) => { // a light bulb out for a walk
    k.turn([[0, 0.3], [0.18, 0.3], [0.22, 0.52], [0.24, 0.6], [0.45, 0.88], [0.47, 1.1], [0.36, 1.34], [0.16, 1.45], [0, 1.47]], null, 0, 0, 0, { soft: true }); for (const y of [0.34, 0.42, 0.5]) k.ring(0.21, 0.035, STEEL, 0, y, 0, { rx: H + 0.1 }); k.feet(0.13, IRON, 0.28); k.eye(0, 1.06, 0.4, 0.21); k.grin(0, 0.8, 0.41, 0.08);
  },
  hubpuff: (k) => { // a hot-air balloon with a sleepy face
    k.turn([[0, 0.92], [0.13, 0.95], [0.4, 1.25], [0.54, 1.6], [0.46, 1.95], [0.25, 2.14], [0, 2.18]], null, 0, 0, 0, { soft: true }); round(6, (s, q, a) => k.ring(0.545, 0.03, '#ffe6a8', 0, 1.6, 0, { ry: a / 2 }, k.lo ? 0.01 : TAU)); k.fine(() => round(4, (s, q) => k.rod(0.012, 0.012, 0.5, STEEL, s * 0.18, 0.7, q * 0.18, {}, 4))); k.turn([[0, 0.16], [0.2, 0.18], [0.27, 0.42], [0.22, 0.44], [0, 0.4]], '#b9793f'); for (const s of [-1, 1]) { k.eye(s * 0.17, 1.62, 0.5, 0.13, { ly: -0.2 }); k.lid(s * 0.17, 1.64, 0.5, 0.13, null); }
  },
  hubbob: (k) => { // a big red button on a spring
    k.turn([[0, 0], [0.36, 0], [0.42, 0.1], [0.3, 0.2], [0, 0.22]], IRON); for (let i = 0; i < (k.lo ? 3 : 6); i++) k.ring(0.18, 0.035, STEEL, 0, 0.27 + i * (k.lo ? 0.18 : 0.09), 0, { rx: H + 0.14 }); k.turn([[0, 0.8], [0.36, 0.8], [0.4, 0.92], [0.5, 0.94], [0.52, 1.04], [0.4, 1.26], [0.2, 1.36], [0, 1.38]], null); k.ring(0.45, 0.05, BRASS, 0, 0.93, 0, { rx: H }); for (const s of [-1, 1]) k.eye(s * 0.13, 1.17, 0.4, 0.12, { sy: 1.4 });
  },
  hubtot: (k) => { // three knobs in a pile, each looking somewhere else
    [[0.46, 0.42, null], [0.36, 0.86, '#ffd98a'], [0.27, 1.24, '#7fcfd8']].forEach(([r, y, c], i) => { k.rod(r * 0.92, r, 0.34, c, 0, y, 0, {}, 22); k.fine(() => round(12, (s, q) => k.rod(0.025, 0.025, 0.3, INK, s * r, y, q * r, {}, 5))); k.eye([0.1, -0.08, 0][i], y, r * 0.92, [0.15, 0.13, 0.12][i], { lx: [0.35, -0.35, 0][i] }); }); k.rod(0.03, 0.03, 0.2, STEEL, 0, 1.5, 0); k.ball(0.08, '#ff7a59', 0, 1.62, 0); k.feet(0.2, IRON, 0.26);
  },
  hubroly: (k) => { // a round loudspeaker with a huge open mouth
    k.ball(0.62, null, 0, 0.64, 0, { s: [1, 1, 0.86] }); k.ring(0.42, 0.07, BRASS, 0, 0.52, 0.42, {}); k.turn([[0, 0], [0.12, 0.02], [0.38, 0.16], [0.4, 0.18]], INK, 0, 0.52, 0.32, { rx: H }); k.ball(0.13, '#ffcf6a', 0, 0.52, 0.42); for (const s of [-1, 1]) { k.eye(s * 0.2, 1.1, 0.3, 0.14); k.rod(0.1, 0.13, 0.16, IRON, s * 0.3, 0.08, 0, { leg: s }, 10); k.cone(0.16, 0.24, BRASS, s * 0.68, 0.72, 0, { rz: s * H }); }
  },
  // ---- Ferro Canyon: iron and stone
  ferro: (k) => { // a rolling burr with one eye that never rolls
    k.ball(0.42, null, 0, 0.56, 0, { leg: ROLL }); const n = k.lo ? 9 : 20; for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 2, r = Math.sqrt(1 - y * y), a = i * 2.4, d = V(Math.cos(a) * r, y, Math.sin(a) * r); k.cone(0.1, 0.34, i % 3 ? '#e8ecf2' : BRASS, d.x * 0.52, 0.56 + d.y * 0.52, d.z * 0.52, { dir: d, leg: ROLL }, 5); } k.eye(0, 0.62, 0.52, 0.2, { p: 0.42 }); k.lid(0, 0.64, 0.52, 0.2, IRON, 0.2);
  },
  ferropuff: (k) => { // a hovering magnet carrying its own little rocks
    k.ring(0.38, 0.17, '#d8433a', 0, 1.2, 0, {}, Math.PI); for (const s of [-1, 1]) { k.rod(0.17, 0.17, 0.3, '#d8433a', s * 0.38, 1.06, 0, {}, 14); k.rod(0.175, 0.175, 0.2, '#eef0f2', s * 0.38, 0.82, 0, {}, 14); k.eye(s * 0.38, 1.16, 0.15, 0.13, { lx: -s * 0.4 }); } round(4, (s, q, a, i) => k.gem(0.13 + (i % 2) * 0.05, null, s * 0.36, 0.42 + (i % 2) * 0.16, q * 0.36, { leg: SPIN }));
  },
  ferrobob: (k) => { // a drill that hops on its point
    k.cone(0.34, 0.8, STEEL, 0, 0.4, 0, { rx: Math.PI, leg: SPIN }, 14); k.fine(() => { for (let i = 0; i < 5; i++) k.ring(0.08 + i * 0.062, 0.035, BRASS, 0, 0.16 + i * 0.14, 0, { rx: H + 0.25, leg: SPIN }); }); k.turn([[0, 0.8], [0.4, 0.8], [0.46, 0.9], [0.42, 1.14], [0.26, 1.34], [0, 1.4]], null); k.ring(0.43, 0.05, IRON, 0, 0.86, 0, { rx: H }); k.eye(-0.14, 1.08, 0.37, 0.15); k.eye(0.16, 1.05, 0.37, 0.1); k.grin(0.02, 0.93, 0.43, 0.08);
  },
  ferrotot: (k) => { // balanced stones, like the ones in the canyon
    k.ball(0.48, null, 0, 0.42, 0, { s: [1.1, 0.72, 0.95] }); k.ball(0.36, '#d9a071', 0.08, 0.96, 0, { s: [1.15, 0.7, 1] }); k.ball(0.26, '#8d6a62', -0.05, 1.36, 0, { s: [1, 0.8, 1] }); for (const s of [-1, 1]) { k.eye(0.08 + s * 0.14, 0.98, 0.33, 0.1, { sy: 0.8 }); k.lid(0.08 + s * 0.14, 1, 0.33, 0.1, '#b98257', -s * 0.35); } k.fine(() => k.grin(0, 0.36, 0.46, 0.16, INK, true)); k.cone(0.07, 0.24, '#7fae5a', -0.05, 1.64, 0, { rz: 0.3 }, 5); k.cone(0.07, 0.2, '#7fae5a', 0.03, 1.62, 0, { rz: -0.4 }, 5);
  },
  ferroroly: (k) => { // an enormous kettlebell
    k.ball(0.6, null, 0, 0.6, 0, { s: [1, 0.95, 1] }); k.ring(0.3, 0.095, IRON, 0, 1.12, 0, { s: [1, 0.9, 1] }, Math.PI); for (const s of [-1, 1]) k.rod(0.09, 0.12, 0.16, IRON, s * 0.3, 1.08, 0, {}, 10); k.ring(0.6, 0.05, BRASS, 0, 0.5, 0, { rx: H }); k.eye(0, 0.82, 0.5, 0.19, { sy: 0.8 }); k.lid(0, 0.84, 0.5, 0.2, IRON); k.fine(() => { for (let i = -2; i < 3; i++) k.cone(0.05, 0.12, WH, i * 0.1, 0.5 - Math.abs(i) * 0.012, 0.6, { rx: Math.PI }, 4); });
  },
  // ---- Litmus Lagoon: glass and bubbles
  litmus: (k) => { // a round flask that wobbles when it walks
    k.turn([[0, 0.12], [0.3, 0.16], [0.46, 0.38], [0.42, 0.64], [0.2, 0.84], [0.13, 0.97], [0.13, 1.16], [0.2, 1.2], [0, 1.2]], null); k.ring(0.17, 0.035, '#ffe08a', 0, 0.94, 0, { rx: H }); k.turn([[0, 0], [0.1, 0], [0.14, 0.16], [0, 0.18]], '#b9793f', 0, 1.18, 0); k.eye(-0.15, 0.55, 0.38, 0.16); k.eye(0.17, 0.5, 0.39, 0.11); k.ball(0.09, '#eafffa', 0.24, 0.72, 0.18); k.feet(0.17, '#3b7f8c');
  },
  litmuspuff: (k) => { // a raft of soap bubbles
    k.ball(0.48, null, 0, 1.4, 0); k.ball(0.27, '#f6c9e4', 0.46, 1.12, 0.06); k.ball(0.2, '#c9f0ff', -0.48, 1.2, 0.05); k.ball(0.15, '#fff0b0', -0.3, 0.88, 0.1); k.ball(0.1, '#d8ffd0', 0.2, 0.78, 0); k.ball(0.08, WH, -0.2, 1.66, 0.34); k.eye(0, 1.38, 0.42, 0.18, { ly: 0.1 }); k.grin(0, 1.16, 0.43, 0.07);
  },
  litmusbob: (k) => { // a dropper that squeezes itself to jump
    k.turn([[0, 0], [0.05, 0.02], [0.08, 0.24], [0.17, 0.4], [0.17, 0.92], [0, 0.94]], '#dff4f2'); k.turn([[0, 0], [0.13, 0.01], [0.13, 0.42], [0, 0.44]], null, 0, 0.36, 0); k.ring(0.24, 0.06, IRON, 0, 0.94, 0, { rx: H }); k.turn([[0, 0.96], [0.22, 0.98], [0.34, 1.18], [0.32, 1.42], [0.16, 1.6], [0, 1.62]], null, 0, 0, 0, { soft: true }); for (const s of [-1, 1]) k.eye(s * 0.13, 1.28, 0.28, 0.11, { sy: 1.35 }); k.ball(0.08, '#aef4ff', 0, -0.02, 0, { s: [1, 1.4, 1] });
  },
  litmustot: (k) => { // a molecule holding hands with itself
    k.ball(0.36, null, 0, 0.62, 0); k.rod(0.07, 0.07, 0.5, STEEL, -0.22, 1.0, 0, { rz: 0.5 }); k.rod(0.07, 0.07, 0.5, STEEL, 0.3, 0.9, 0, { rz: -0.9 }); k.ball(0.26, '#fff3e2', -0.38, 1.3, 0); k.ball(0.22, '#f0a3b8', 0.56, 1.1, 0); k.eye(0, 0.66, 0.32, 0.15); k.eye(-0.38, 1.32, 0.22, 0.11, { lx: 0.3 }); k.eye(0.56, 1.12, 0.18, 0.09, { lx: -0.3 }); k.feet(0.16, IRON);
  },
  litmusroly: (k) => { // a fat bubbling pot
    k.turn([[0, 0.05], [0.36, 0.08], [0.62, 0.34], [0.64, 0.62], [0.5, 0.88], [0.56, 0.98], [0.48, 1], [0, 0.94]], null, 0, 0, 0, { soft: true }); k.ring(0.54, 0.06, BRASS, 0, 0.98, 0, { rx: H }); round(5, (s, q, a, i) => k.ball(0.16 + (i % 2) * 0.06, ['#c6f7a8', '#eaffc9'][i % 2], s * 0.26, 1.04, q * 0.26)); k.ball(0.12, '#eaffc9', 0.1, 1.34, 0); for (const s of [-1, 1]) { k.ring(0.13, 0.04, BRASS, s * 0.68, 0.66, 0, { ry: H }); k.eye(s * 0.22, 0.66, 0.53, 0.15); k.lid(s * 0.22, 0.68, 0.53, 0.15, null, -s * 0.3); k.cone(0.1, 0.18, IRON, s * 0.3, 0.05, 0.1, { rx: Math.PI, leg: s }, 8); } k.grin(0, 0.38, 0.55, 0.16);
  },
  // ---- Blueprint Heights: toys and drawing tools
  gear: (k) => { // a spinning top, its head stays still
    k.turn([[0, 0], [0.06, 0.08], [0.18, 0.26], [0.54, 0.46], [0.54, 0.56], [0.24, 0.66], [0, 0.67]], null, 0, 0, 0, { leg: SPIN }); k.fine(() => round(8, (s, q, a, i) => k.gem(0.1, i % 2 ? WH : BRASS, s * 0.54, 0.51, q * 0.54, { leg: SPIN }))); k.ball(0.25, '#fff0d0', 0, 0.84, 0); k.rod(0.03, 0.04, 0.26, BRASS, 0, 1.18, 0); k.ball(0.07, BRASS, 0, 1.33, 0); for (const s of [-1, 1]) k.eye(s * 0.1, 0.87, 0.2, 0.095);
  },
  gearpuff: (k) => { // a seed-shaped flyer with two propellers
    k.turn([[0, 0.6], [0.1, 0.66], [0.32, 1.0], [0.36, 1.24], [0.22, 1.5], [0, 1.56]], null, 0, 0, 0, { soft: true }); k.rod(0.03, 0.03, 0.4, STEEL, 0, 1.72, 0); round(3, (s, q, a) => k.ball(0.34, BRASS, s * 0.36, 1.86, q * 0.36, { s: [1, 0.08, 0.3], ry: a - H, leg: SPIN })); k.fine(() => k.ring(0.38, 0.03, IRON, 0, 1.12, 0, { rx: H })); k.eye(0, 1.24, 0.32, 0.2, { lx: 0.2 }); round(3, (s, q) => k.cone(0.09, 0.3, '#7fb7e0', s * 0.16, 0.66, q * 0.16, { rx: Math.PI }, 4));
  },
  gearbob: (k) => { // a pencil that hops on its tip
    k.cone(0.09, 0.2, INK, 0, 0.1, 0, { rx: Math.PI }, 6); k.turn([[0.06, 0.12], [0.27, 0.52], [0, 0.52]], '#f0cfa0'); k.rod(0.27, 0.27, 0.86, null, 0, 0.94, 0, {}, 6); k.rod(0.28, 0.28, 0.16, STEEL, 0, 1.44, 0, {}, 16); k.turn([[0, 0], [0.26, 0], [0.26, 0.14], [0.16, 0.25], [0, 0.27]], '#e58a7a', 0, 1.52, 0); for (const s of [-1, 1]) { k.eye(s * 0.12, 1.12, 0.24, 0.11, { sy: 1.2 }); k.rod(0.03, 0.03, 0.34, IRON, s * 0.36, 0.86, 0, { rz: s * 0.9 }, 6); k.ball(0.07, WH, s * 0.5, 0.76, 0); }
  },
  geartot: (k) => { // three gears stacked by size
    cog(k, 0.44, 0.42, null, 10, SPIN); k.rod(0.1, 0.1, 0.9, STEEL, 0, 0.8, 0); cog(k, 0.32, 0.84, BRASS, 8, SPIN); cog(k, 0.22, 1.2, '#7fb7e0', 6, SPIN); k.ball(0.2, WH, 0, 1.44, 0); k.eye(0, 1.48, 0.15, 0.13); k.feet(0.16, IRON, 0.28);
  },
  gearroly: (k) => { // a great cogwheel that rolls, with a calm face in the middle
    cog(k, 0.56, 0.62, null, 12, ROLL, 0, false, 0.34); for (const s of [-1, 1]) { k.ball(0.3, BRASS, s * 0.2, 0.62, 0, { s: [0.5, 1, 1] }); k.eye(s * 0.32, 0.8, 0.52, 0.17, { lx: -s * 0.2 }); k.rod(0.03, 0.03, 0.5, STEEL, s * 0.32, 0.7, 0.26, { rx: 1.2 }, 6); k.lid(s * 0.32, 0.82, 0.52, 0.17, IRON, -s * 0.25); }
  },
  // ---- Star Tower: things that fell from the sky
  tower: (k) => { // a five-pointed star doing cartwheels in the air
    const pts = []; round(5, (s, q) => pts.push([s, q])); for (const [s, q] of pts) k.cone(0.24, 0.56, null, s * 0.42, 0.72 + q * 0.42, 0, { dir: V(s, q, 0) }, 8); k.ball(0.34, null, 0, 0.72, 0, { s: [1, 1, 0.75] }); for (const [s, q] of pts) k.ball(0.07, '#fff3b0', s * 0.7, 0.72 + q * 0.7, 0); for (const s of [-1, 1]) k.eye(s * 0.11, 0.76, 0.24, 0.1, { sy: 1.4 }); k.grin(0, 0.6, 0.27, 0.07);
  },
  towerpuff: (k) => { // a small planet with a ring and a moon
    k.ball(0.42, null, 0, 1.4, 0); k.ring(0.66, 0.06, '#ffe0a0', 0, 1.4, 0, { rx: H - 0.35, s: [1, 1, 0.6] }); k.ring(0.54, 0.035, '#f2a7b8', 0, 1.4, 0, { rx: H - 0.35, s: [1, 1, 0.6] }); k.ball(0.11, WH, 0.72, 1.78, 0, { leg: SPIN }); k.eye(0, 1.52, 0.35, 0.17, { ly: -0.15 }); k.lid(0, 1.54, 0.35, 0.17, null);
  },
  towerbob: (k) => { // a toy rocket that never quite leaves
    k.turn([[0, 0.22], [0.2, 0.24], [0.32, 0.6], [0.3, 1.0], [0.16, 1.36], [0, 1.56]], WH); k.turn([[0.175, 1.32], [0.1, 1.46], [0, 1.6]], '#e8695a'); round(3, (s, q, a) => k.ball(0.26, null, s * 0.32, 0.34, q * 0.32, { s: [0.22, 1.1, 0.9], ry: a })); k.cone(0.16, 0.36, '#ffb04a', 0, 0.04, 0, { rx: Math.PI }, 8); k.ring(0.19, 0.045, BRASS, 0, 0.94, 0.27, {}); k.eye(0, 0.94, 0.27, 0.17); k.ring(0.315, 0.035, null, 0, 0.62, 0, { rx: H });
  },
  towertot: (k) => { // crystals that float on top of each other
    k.gem(0.42, null, 0, 0.46, 0); k.gem(0.31, '#f4b6d8', 0, 1.08, 0, { ry: 0.7 }); k.gem(0.21, '#fff0b0', 0, 1.54, 0); round(3, (s, q) => k.gem(0.09, '#bff4ff', s * 0.55, 0.9, q * 0.55, { leg: SPIN })); for (const s of [-1, 1]) { k.eye(s * 0.12, 0.5, 0.26, 0.095, { sy: 1.5 }); } k.eye(0, 1.1, 0.2, 0.09);
  },
  towerroly: (k) => { // a flying saucer with its pilot light on
    k.turn([[0, 0.16], [0.26, 0.18], [0.78, 0.42], [0.82, 0.5], [0.76, 0.56], [0.36, 0.7], [0, 0.72]], null); k.turn([[0.38, 0.66], [0.36, 0.9], [0.22, 1.1], [0, 1.16]], '#c8f2ff'); round(8, (s, q, a, i) => k.ball(0.07, i % 2 ? '#ffd257' : '#ff9a8a', s * 0.72, 0.58, q * 0.72, { leg: SPIN })); k.eye(-0.14, 0.88, 0.28, 0.14); k.eye(0.16, 0.9, 0.27, 0.1); round(3, (s, q) => k.rod(0.04, 0.07, 0.26, STEEL, s * 0.34, 0.1, q * 0.34, {}, 6)); k.rod(0.02, 0.02, 0.24, STEEL, 0, 1.26, 0); k.ball(0.07, '#ff9a8a', 0, 1.4, 0);
  },
};
const DONE = {};
/** [near body, its eyes, far body] for a land and a kind ('' is the land's own walker). */
export function bitShape(land, kind) { const id = land + (kind === 'own' || kind === 'gold' ? '' : kind); if (DONE[id]) return DONE[id]; const a = kit(false), b = kit(true); MAKE[id](a); MAKE[id](b); return (DONE[id] = [mergeGeometries(a.body), mergeGeometries(a.glow), mergeGeometries(b.body)]); }
