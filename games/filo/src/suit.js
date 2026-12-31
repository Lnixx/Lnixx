// Zeebaq's armour. The silver body is only the inside of the robot: on its feet
// it wears plates, a helmet, gloves and boots. When it turns to liquid the
// plates sink into the metal, and they snap back on one after another.
import { THREE, V, TAU, clamp, damp, lerp } from './util.js';
import { SHOP } from '../ideas/gametext.js';
import { grp, mk, rb, cy, sp, tor } from './models.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const H = Math.PI / 2, lathe = (p, s = 34) => new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), s);
/** One material for the whole suit: every corner knows which of four paints it wears. */
function paints(L) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), c = { value: L.map((q) => new THREE.Color(q[0])) }, k = { value: L.map((q) => new THREE.Vector2(q[1], q[2])) }; m.onBeforeCompile = (s) => {
    s.uniforms.uPc = c; s.uniforms.uPk = k; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float slot; varying float vSlot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSlot = slot;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uPc[4]; uniform vec2 uPk[4]; varying float vSlot;').replace('#include <color_fragment>', 'vec2 pk = uPk[0]; vec3 pc = uPc[0]; if (vSlot > 2.5) { pk = uPk[3]; pc = uPc[3]; } else if (vSlot > 1.5) { pk = uPk[2]; pc = uPc[2]; } else if (vSlot > .5) { pk = uPk[1]; pc = uPc[1]; } diffuseColor.rgb = pc;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = pk.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = pk.y;');
  }; return { m, c: c.value };
}
/** Joins the plates of one part into one mesh. */
function join(g, mat) {
  const L = [], walk = (o) => { for (const q of [...o.children]) if (q.isMesh) { if (q.userData.free) continue; q.updateWorldMatrix(true, false); L.push(q); } else walk(q); }; g.updateWorldMatrix(true, true); const inv = g.matrixWorld.clone().invert(); walk(g);
  const geo = mergeGeometries(L.map((o) => { const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const k of Object.keys(q.attributes)) if (!['position', 'normal'].includes(k)) q.deleteAttribute(k); q.applyMatrix4(o.matrixWorld.clone().premultiply(inv)); q.setAttribute('slot', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count).fill(o.material.slot), 1)); return q; })); for (const o of L) o.removeFromParent(); const me = new THREE.Mesh(geo, mat); me.castShadow = me.receiveShadow = true; g.add(me);
}
const PAINT = SHOP.find((q) => q.k === 'suit').p;
export const paintOf = (id) => SHOP.find((q) => q.id === id)?.p || PAINT;
/** Builds the suit on a skeleton from filo.js. Returns { update, tint, show }. */
export function makeSuit(m) {
  const [A, B, C, D] = [0, 1, 2, 3].map((slot) => ({ slot })), K = paints([['#f4ecdc', 0.3, 0.12], ['#147a80', 0.32, 0.3], ['#e08a2c', 0.26, 0.85], ['#262b36', 0.62, 0.35]]), core = new THREE.MeshBasicMaterial({ color: '#ffb648' }), P = [];
  const on = (bone, tag, d, x = 0, y = 0, z = 0) => { const g = grp(bone, x, y, z); P.push({ g, tag, d, k: 1, v: 0, bone, at: new THREE.Matrix4().makeTranslation(x, y, z) }); return g; };
  // ---- trunk: breastplate with the lamp core, a bellows waist, a belt and hips
  const ch = on(m.spine, 'chest', 0); mk(ch, lathe([[0.12, 0.11], [0.172, 0.13], [0.2, 0.22], [0.214, 0.32], [0.196, 0.4], [0.14, 0.445], [0.1, 0.45]]), A).scale.z = 0.86;
  mk(ch, tor(0.176, 0.02, TAU, 36), C, 0, 0.13, 0, H).scale.y = 0.86; mk(ch, tor(0.128, 0.026, TAU, 30), D, 0, 0.45, 0, H); mk(ch, rb(0.2, 0.13, 0.07, 0.03), B, 0, 0.335, 0.148, -0.12); mk(ch, rb(0.13, 0.05, 0.05, 0.02), B, 0, 0.215, 0.165, 0.12);
  const cr = grp(ch, 0, 0.315, 0.19); cr.rotation.x = -0.12; mk(cr, cy(0.062, 0.07, 0.04, 26), C, 0, 0, 0, H); const lamp = mk(cr, sp(0.047, 18, 12), core, 0, 0, 0.012, 0, 0, 0, false); lamp.scale.z = 0.55; lamp.userData.free = true;
  const bp = on(m.spine, 'pack', 0.05, 0, 0.29, -0.19); mk(bp, rb(0.24, 0.24, 0.09, 0.035), D); mk(bp, rb(0.12, 0.14, 0.04, 0.02), A, 0, 0.02, -0.05); for (const s of [-1, 1]) { mk(bp, cy(0.046, 0.046, 0.2, 18), B, s * 0.1, 0.0, -0.045); mk(bp, sp(0.046, 16, 10), C, s * 0.1, 0.1, -0.045); mk(bp, cy(0.036, 0.052, 0.07, 16), C, s * 0.1, -0.13, -0.045); }
  const be = on(m.spine, 'waist', 0.03); for (let i = 0; i < 4; i++) mk(be, tor(0.132 - (i === 1 || i === 2 ? 0.008 : 0), 0.024, TAU, 30), D, 0, -0.03 + i * 0.042, 0, H).scale.y = 0.9; mk(be, cy(0.125, 0.125, 0.16, 26), D, 0, 0.035, 0).scale.z = 0.9;
  const hp = on(m.hips, 'hips', 0.06); mk(hp, lathe([[0.0, -0.135], [0.07, -0.13], [0.135, -0.08], [0.168, -0.01], [0.17, 0.03], [0.14, 0.05]]), D).scale.z = 0.86; mk(hp, tor(0.168, 0.024, TAU, 36), C, 0, 0.026, 0, H).scale.y = 0.88; mk(hp, rb(0.1, 0.075, 0.05, 0.02), B, 0, 0.022, 0.15);
  mk(hp, rb(0.11, 0.13, 0.03, 0.014), A, 0, -0.06, 0.142, 0.22); mk(hp, rb(0.13, 0.12, 0.03, 0.014), A, 0, -0.05, -0.142, -0.2); for (const s of [-1, 1]) { mk(hp, rb(0.05, 0.15, 0.17, 0.02), A, s * 0.172, -0.055, 0, 0, 0, s * 0.16); mk(hp, rb(0.05, 0.075, 0.08, 0.02), B, s * 0.186, -0.005, 0.03, 0, 0, s * 0.16); }
  // ---- arms and legs
  for (const i of [0, 1]) {
    const s = i ? 1 : -1, a = m.arms[i], l = m.legs[i], d = 0.05 + i * 0.03;
    const sh = on(a.sh, 'shoulder', 0.04 + d, s * 0.012, 0.012, 0); mk(sh, new THREE.SphereGeometry(0.128, 24, 12, 0, TAU, 0, 1.75), A, 0, 0, 0, 0, 0, -s * 0.42).scale.set(1, 0.92, 1.06); mk(sh, tor(0.127, 0.017, TAU, 28), C, -s * 0.01, -0.02, 0, H, s * 0.42, 0); mk(sh, cy(0.034, 0.034, 0.03, 16), B, s * 0.105, 0.05, 0, 0, 0, H - s * 0.4);
    const ua = on(a.sh, 'arm', 0.1 + d); mk(ua, cy(0.066, 0.06, 0.13, 20), D, 0, -0.18, 0); for (const y of [-0.13, -0.18, -0.23]) mk(ua, tor(0.064, 0.012, TAU, 22), D, 0, y, 0, H); mk(ua, sp(0.066, 16, 12), C, 0, -0.29, 0);
    const fa = on(a.el, 'glove', 0.16 + d); mk(fa, lathe([[0.056, -0.05], [0.075, -0.07], [0.083, -0.15], [0.094, -0.225], [0.09, -0.25], [0.062, -0.255]], 26), A); mk(fa, tor(0.092, 0.016, TAU, 26), C, 0, -0.235, 0, H); mk(fa, rb(0.034, 0.13, 0.09, 0.014), B, s * 0.078, -0.155, 0);
    const ha = on(a.hand, 'hand', 0.2 + d); mk(ha, rb(0.105, 0.12, 0.12, 0.04, 3), D, 0, -0.065, 0.01); mk(ha, rb(0.034, 0.075, 0.105, 0.014), C, s * 0.046, -0.05, 0.01); for (let q = 0; q < 3; q++) mk(ha, rb(0.075, 0.07, 0.034, 0.015), D, -s * 0.012, -0.135, -0.026 + q * 0.038); mk(ha, rb(0.034, 0.075, 0.034, 0.015), D, -s * 0.02, -0.075, 0.082, -0.5);
    const th = on(l.hip, 'thigh', 0.1 + d); mk(th, lathe([[0.07, -0.06], [0.104, -0.09], [0.106, -0.17], [0.09, -0.3], [0.07, -0.32]], 26), D); mk(th, rb(0.1, 0.19, 0.04, 0.02), B, 0, -0.19, 0.085, -0.06); mk(th, tor(0.092, 0.014, TAU, 26), C, 0, -0.3, 0, H);
    const kn = on(l.knee, 'knee', 0.14 + d); mk(kn, sp(0.082, 18, 14), D); mk(kn, new THREE.SphereGeometry(0.09, 20, 10, 0, TAU, 0, 1.15), C, 0, 0, 0.012, H);
    const sn = on(l.knee, 'boot', 0.17 + d); mk(sn, lathe([[0.066, -0.075], [0.092, -0.09], [0.104, -0.17], [0.092, -0.28], [0.108, -0.385], [0.112, -0.415], [0.07, -0.42]], 28), A); mk(sn, rb(0.075, 0.2, 0.035, 0.016), B, 0, -0.21, 0.092, 0.03); mk(sn, tor(0.094, 0.014, TAU, 26), C, 0, -0.095, 0, H);
    const bt = on(l.foot, 'boot', 0.2 + d); mk(bt, rb(0.165, 0.125, 0.31, 0.05, 3), A, 0, -0.022, 0.05); mk(bt, rb(0.182, 0.045, 0.345, 0.018), D, 0, -0.07, 0.055); mk(bt, rb(0.172, 0.075, 0.1, 0.034, 3), B, 0, -0.035, 0.175); mk(bt, tor(0.088, 0.017, TAU, 24), C, 0, 0.045, -0.01, H); mk(bt, cy(0.036, 0.044, 0.05, 14), C, 0, -0.01, -0.12, H);
  }
  // ---- helmet: an open face, ear caps with small aerials and a ridge like a lamp
  const he = on(m.head, 'helmet', 0.02, 0, 0.385, 0.045), R = 0.405, gap = 1.02; mk(he, new THREE.SphereGeometry(R, 34, 20, H + gap, TAU - 2 * gap, 0, 2.25), A); mk(he, new THREE.SphereGeometry(R * 1.004, 34, 8, 0, TAU, 0, 0.92), A); mk(he, tor(R * 0.8, 0.034, Math.PI, 26), C, 0, R * 0.605, 0, H, 0, 0).scale.set(1, 1, 1);
  mk(he, rb(0.3, 0.075, 0.1, 0.034, 3), B, 0, R * 0.68, R * 0.72, 0.62); mk(he, tor(R * 0.8, 0.042, TAU, 30), D, 0, -R * 0.63, -0.02, H); for (const s of [-1, 1]) { mk(he, cy(0.118, 0.135, 0.09, 24), C, s * R * 0.99, -0.03, 0.02, 0, 0, H); mk(he, cy(0.078, 0.078, 0.1, 20), D, s * R * 1.01, -0.03, 0.02, 0, 0, H); mk(he, rb(0.05, 0.2, 0.16, 0.022), B, s * R * 0.89, -0.17, 0.15, 0.25, 0, s * 0.14); }
  mk(he, cy(0.02, 0.026, 0.26, 12), D, R * 1.03, 0.15, 0, 0, 0, -0.1); const tipL = mk(he, sp(0.044, 14, 10), core, R * 1.045, 0.29, 0, 0, 0, 0, false); tipL.userData.free = true;
  const ridge = on(m.head, 'ridge', 0.05, 0, 0.385, 0.045); mk(ridge, tor(R, 0.05, 1.75, 26), C, 0, 0, 0, 0, -H, 0).rotation.set(0, H, 0.75);
  for (const q of P) join(q.g, K.m);
  const T = K.c.map((c) => c.clone()), KEYS = ['A', 'B', 'C', 'D'];
  return {
    P, core, lamp,
    /** What each kind of plate should look like: 'silver' keeps the suit's own colours. */
    dress(e, p) { (p || PAINT).forEach((c, i) => T[i].set(c)); if (e && e.id !== 'silver' && e.a !== 'rainbow') { T[2].setRGB(...e.b).multiplyScalar(0.8); if (!p || p === PAINT) T[0].setRGB(...e.a).multiplyScalar(0.62); } },
    /** melt 0 = armour on, 1 = all liquid. hide = tags another body has its own parts for. */
    update(dt, melt, show, hide, hat, look) { const off = melt > 0.18; if (this.off0 && !off) this.snap = 1; this.off0 = off; if (this.snap && this.t > 0.1) { this.snap = 0; this.onSnap?.(); } this.t = off ? 0 : (this.t || 0) + dt; for (const q of P) { const goal = off || (hide && hide.includes(q.tag)) || (hat && q.tag === 'ridge') ? 0 : this.t > q.d * 0.9 ? 1 : 0; if (goal) { const h = Math.min(dt, 0.02); q.v += ((1 - q.k) * 620 - q.v * 26) * h; q.k += q.v * h; } else { q.k = damp(q.k, 0, 34, dt); q.v = 0; } q.g.visible = show && q.k > 0.06; if (q.g.visible) q.g.scale.setScalar(clamp(q.k, 0.06, 1.25)); } const e = 1 - Math.exp(-9 * dt); K.c.forEach((c, i) => c.lerp(look?.[KEYS[i]] || T[i], e)); },
    light(c, k) { core.color.set(c).multiplyScalar(lerp(0.35, 1.9, k)); lamp.scale.set(1, 1, 0.55).multiplyScalar(0.8 + 0.25 * k); },
    set(k) { for (const q of P) { q.k = k; q.v = 0; } },
  };
}

const X = V(), Y = V(), Z = V(), F4 = new THREE.Matrix4(), S4 = new THREE.Matrix4();
/** A bone's place worked out from two points of liquid, for poses without bones. */
function frame(a, b, fwd, len) { Y.copy(a).sub(b); const l = Y.length() || 1; Y.divideScalar(l); Z.copy(fwd).addScaledVector(Y, -fwd.dot(Y)); if (Z.lengthSq() < 0.01) Z.set(0, 1, 0).addScaledVector(Y, -Y.y); Z.normalize(); X.crossVectors(Y, Z); return new THREE.Matrix4().makeBasis(X, Y, Z).scale(V(1, l / len, 1)).setPosition(a); }
/** Dresses the liquid hero of the mirror worlds. B = blobs, ids as in merc.js. */
export function wearOn(suit, m, B, rigged, hq, group) {
  let f = null; if (!rigged) { const fw = V(1, 0, 0).applyQuaternion(hq), up = B[0].b.clone().sub(B[0].a).normalize(), side = V().crossVectors(up, fw).normalize(), fr = V().crossVectors(side, up).normalize(), trunk = (o) => new THREE.Matrix4().makeBasis(side, up, fr).setPosition(o); f = new Map(); const mid = B[0].a.clone().lerp(B[0].b, 0.5); f.set(m.spine, trunk(mid.clone().addScaledVector(up, -0.24))); f.set(m.hips, trunk(mid.clone().addScaledVector(up, -0.3)));
    const hd = new THREE.Matrix4().makeRotationFromQuaternion(hq).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).scale(V(1, 1, 1).multiplyScalar(B[1].ra / 0.176 * 0.56)); hd.setPosition(B[1].a.clone().add(V(0, -0.385, -0.045).applyMatrix4(hd))); f.set(m.head, hd);
    for (const i of [0, 1]) { const a1 = B[i ? 5 : 3], a2 = B[i ? 6 : 4], l1 = B[i ? 11 : 9], l2 = B[i ? 12 : 10], ft = B[i ? 14 : 13]; f.set(m.arms[i].sh, frame(a1.a, a1.b, fr, 0.29)); f.set(m.arms[i].el, frame(a2.a, a2.b, fr, 0.27)); f.set(m.arms[i].hand, frame(a2.b, a2.b.clone().add(a2.b).sub(a2.a), fr, a2.a.distanceTo(a2.b))); f.set(m.legs[i].hip, frame(l1.a, l1.b, fr, 0.42)); f.set(m.legs[i].knee, frame(l2.a, l2.b, fr, 0.42)); const q = ft.b.clone().sub(ft.a).normalize(), u = l2.a.clone().sub(l2.b).normalize(); u.addScaledVector(q, -u.dot(q)).normalize(); f.set(m.legs[i].foot, new THREE.Matrix4().makeBasis(V().crossVectors(u, q), u, q).setPosition(ft.a.clone().lerp(ft.b, 0.3))); } }
  for (const q of suit.P) { if (q.g.parent !== group) { group.add(q.g); q.g.matrixAutoUpdate = false; } if (!q.g.visible) continue; const k = clamp(q.k, 0.06, 1.25); q.g.matrix.copy(f ? f.get(q.bone) : q.bone.matrixWorld).multiply(q.at).multiply(S4.makeScale(k, k, k)); q.g.matrixWorldNeedsUpdate = true; } void F4;
}
