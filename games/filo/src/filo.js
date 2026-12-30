// Filo's body and how it moves. Every joint is posed by code: feet are placed
// first and the knees solved from them, then the back, arms, neck and tail
// follow with their own weight and delay.
import { THREE, V, clamp, lerp, damp, dampAng, angDiff, smooth, rand, TAU } from './util.js';
import { mat, steel, glow, hot, mk, grp, rb, cy, sp, tor } from './models.js';
import { skin } from './surface.js';

const HIP = 0.63, THIGH = 0.29, SHIN = 0.29, ANK = 0.1, MID = 0.96, HEAD = 0.9;
export function makeFilo() {
  const root = grp(null), tilt = grp(root), pivot = grp(tilt, 0, MID, 0), rig = grp(pivot, 0, -MID, 0);
  const enamel = (c, rough, o) => skin(new THREE.MeshPhysicalMaterial({ color: c, roughness: rough, clearcoat: 0.8, clearcoatRoughness: 0.12, ...o }), 'toy'), cream = enamel('#dcc79f', 0.4), hide = (c, r) => skin(new THREE.MeshStandardMaterial({ color: c, roughness: r }), 'leather'), orange = hide('#dd5a16', 0.55), dark = hide('#23252b', 0.7), teal = enamel('#0f7f76', 0.34, { side: THREE.DoubleSide }), brass = steel('#d9a14a').clone(), trim = steel('#e0b160');
  const hips = grp(rig, 0, HIP, 0); mk(hips, sp(0.21, 22, 14), dark, 0, 0.02, 0).scale.set(1, 0.72, 0.9);
  const legs = [-1, 1].map((s) => {
    const hip = grp(hips, s * 0.135, -0.02, 0); mk(hip, sp(0.08, 14, 10), brass); mk(hip, cy(0.062, 0.05, THIGH, 12), cream, 0, -THIGH / 2, 0);
    const knee = grp(hip, 0, -THIGH, 0); mk(knee, sp(0.066, 14, 10), brass); mk(knee, cy(0.046, 0.058, SHIN, 12), cream, 0, -SHIN / 2, 0);
    const foot = grp(knee, 0, -SHIN, 0); mk(foot, cy(0.1, 0.115, 0.1, 16), orange, 0, 0.01, 0); mk(foot, sp(0.155, 20, 12), orange, 0, -0.02, 0.075).scale.set(0.95, 0.62, 1.5); mk(foot, rb(0.28, 0.055, 0.46, 0.027), dark, 0, -0.075, 0.07); mk(foot, rb(0.12, 0.05, 0.05, 0.02), brass, 0, 0.055, 0.17, 0.5);
    return { hip, knee, foot };
  });
  const spine = grp(hips, 0, 0.05, 0);
  mk(spine, cy(0.215, 0.275, 0.36, 28), cream, 0, 0.18, 0); mk(spine, sp(0.215, 24, 10), cream, 0, 0.355, 0).scale.y = 0.4; mk(spine, tor(0.27, 0.035), brass, 0, 0.03, 0, Math.PI / 2); mk(spine, tor(0.225, 0.02), orange, 0, 0.31, 0, Math.PI / 2);
  mk(spine, rb(0.15, 0.19, 0.06, 0.03), dark, 0, 0.18, 0.235, -0.16); const sw = mk(spine, rb(0.085, 0.085, 0.07, 0.03), glow('#ff5038'), 0, 0.205, 0.262, -0.16, 0, 0, false); mk(spine, rb(0.24, 0.24, 0.12, 0.05), orange, 0, 0.17, -0.255, 0.16); mk(spine, cy(0.05, 0.06, 0.09, 12), dark, 0, 0.07, -0.31, Math.PI / 2);
  // Neck: three springy rings, then the head
  const neck = grp(spine, 0, 0.39, 0), rings = [0, 1, 2].map((i) => mk(neck, tor(0.125 - i * 0.008, 0.032), brass, 0, 0.012 + i * 0.045, 0, Math.PI / 2)); mk(neck, cy(0.075, 0.09, 0.16, 14), dark, 0, 0.06, 0);
  const head = grp(neck, 0, 0.13, 0); head.scale.setScalar(HEAD); mk(head, cy(0.17, 0.14, 0.1, 22), brass, 0, 0.03, 0); mk(head, tor(0.17, 0.022), brass, 0, 0.075, 0, Math.PI / 2);
  // Frosted glass, brightest in the middle where the filament burns
  const bulbM = new THREE.MeshPhysicalMaterial({ color: '#f0b04a', emissive: '#ff8a1c', emissiveIntensity: 0.85, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03 }); bulbM.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat nv=clamp(dot(normalize(vViewPosition),normal),0.,1.);totalEmissiveRadiance=totalEmissiveRadiance*(.22+.8*pow(nv,1.6))+vec3(1.,.72,.34)*emissive.r*pow(nv,7.)*.42+vec3(1.,.42,.1)*pow(1.-nv,3.)*.5*emissive.r;'); };
  const bulb = mk(head, sp(0.37, 32, 24), bulbM, 0, 0.42, 0); bulb.scale.set(1.03, 1, 0.98);
  // Face: big eyes with lids and a small mouth
  const face = grp(head, 0, 0.4, 0), wet = (c, e = 0) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.5, clearcoat: 0.16, clearcoatRoughness: 0.12, envMapIntensity: 0.3, emissive: c, emissiveIntensity: e }), white = wet('#fffaf0', 0.62), iris = wet('#3a1d0c', 0.25), ink = wet('#080504'), lidM = enamel('#c97a22', 0.4);
  const eye = [-1, 1].map((s) => { const e = grp(face, s * 0.135, 0.06, 0.315); e.rotation.y = s * 0.36; const ball = mk(e, sp(0.105, 20, 14), white, 0, 0, 0, 0, 0, 0, false); ball.scale.set(0.86, 1.2, 0.42); const pupil = grp(e, 0, 0, 0.034); mk(pupil, sp(0.07, 20, 14), iris, 0, 0, -0.006, 0, 0, 0, false).scale.set(0.9, 1.2, 0.36); mk(pupil, sp(0.05, 16, 12), ink, 0, 0, 0.006, 0, 0, 0, false).scale.set(0.9, 1.2, 0.4); mk(pupil, sp(0.021, 10, 8), glow('#ffffff'), 0.024, 0.034, 0.022, 0, 0, 0, false); mk(pupil, sp(0.009, 8, 6), glow('#ffffff'), -0.02, -0.03, 0.022, 0, 0, 0, false); const lid = mk(e, new THREE.SphereGeometry(0.118, 20, 10, 0, TAU, 0, Math.PI / 2), lidM, 0, 0, 0, 0, 0, 0, false); lid.scale.set(0.9, 1.2, 0.48); return { e, ball, pupil, lid }; });
  const mouth = grp(face, 0, -0.115, 0.338), hole = mk(mouth, sp(0.062, 18, 12), mat('#7a2412', 0.6), 0, 0, 0, 0, 0, 0, false); hole.scale.set(1, 0.3, 0.3); const smile = mk(mouth, new THREE.TorusGeometry(0.075, 0.015, 8, 18, Math.PI), ink, 0, 0.035, 0.008, 0, 0, Math.PI, false);
  // Shade: hat, parachute and pull-chain
  const shade = grp(head, 0, 0.7, -0.05); shade.rotation.x = -0.22; mk(shade, new THREE.CylinderGeometry(0.19, 0.5, 0.31, 32, 1, true), teal); mk(shade, cy(0.19, 0.19, 0.03, 22), teal, 0, 0.155, 0); mk(shade, sp(0.07, 14, 10), brass, 0, 0.2, 0); mk(shade, tor(0.5, 0.026), trim, 0, -0.155, 0, Math.PI / 2); mk(shade, tor(0.36, 0.016), trim, 0, -0.01, 0, Math.PI / 2);
  const chain = grp(shade, 0.36, -0.15, 0.2); mk(chain, cy(0.009, 0.009, 0.17, 6), brass, 0, -0.085, 0); mk(chain, sp(0.035, 12, 8), glow('#ffe9b0'), 0, -0.19, 0, 0, 0, 0, false);
  const arms = [-1, 1].map((s) => {
    const sh = grp(spine, s * 0.25, 0.3, 0); mk(sh, sp(0.075, 14, 10), brass); mk(sh, cy(0.042, 0.05, 0.24, 10), cream, 0, -0.12, 0); const el = grp(sh, 0, -0.24, 0); mk(el, sp(0.052, 12, 8), brass); mk(el, cy(0.052, 0.04, 0.18, 10), cream, 0, -0.09, 0);
    const hand = grp(el, 0, -0.21, 0); mk(hand, cy(0.075, 0.06, 0.05, 14), dark, 0, 0.03, 0); mk(hand, sp(0.112, 18, 12), orange, 0, -0.05, 0).scale.set(0.82, 1, 1); mk(hand, sp(0.045, 10, 8), orange, -s * 0.03, -0.02, 0.1); for (let i = 0; i < 3; i++) mk(hand, sp(0.042, 10, 8), orange, 0, -0.135, (i - 1) * 0.062).scale.y = 1.3; return { sh, el, hand };
  });
  const light = new THREE.PointLight('#ffc46b', 9, 11, 1.7); light.position.set(0, 1.6, 0.2); root.add(light);
  return { root, tilt, pivot, rig, hips, legs, spine, neck, rings, head, bulb, bulbM, eye, mouth, hole, smile, shade, chain, arms, light, sw, mats: { cream, orange, teal, brass } };
}

const A3 = () => [0, 0, 0];
const T1 = V(), T2 = V(), QI = new THREE.Quaternion();
/** Two-bone leg: puts the ankle at (x, y, z) from the hip joint. */
function leg(L, x, y, z, pitch, body) {
  let d = Math.hypot(x, y, z); const m = THIGH + SHIN - 0.004; if (d > m) { const k = m / d; x *= k; y *= k; z *= k; d = m; } d = Math.max(d, 0.1);
  const sw = Math.atan2(z, -y), k = Math.acos(clamp((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d), -1, 1)), b = Math.PI - Math.acos(clamp((THIGH * THIGH + SHIN * SHIN - d * d) / (2 * THIGH * SHIN), -1, 1));
  L.hip.rotation.set(-sw - k, 0, Math.atan2(x, Math.hypot(y, z)), 'ZXY'); L.knee.rotation.x = b; L.foot.rotation.x = pitch + sw + k - b - body;
}
// One foot through the air, from push-off to touch-down: [time, forward, up, pitch].
const RUN = [[0, -0.46, 0.1, 0.9], [0.28, -0.42, 0.38, 1.55], [0.58, 0.1, 0.32, 0.85], [0.84, 0.42, 0.14, -0.15], [1, 0.3, 0, -0.22]];
const WALK = [[0, -0.21, 0.06, 0.6], [0.28, -0.14, 0.11, 0.7], [0.58, 0.06, 0.08, 0.1], [0.84, 0.21, 0.045, -0.28], [1, 0.18, 0, -0.26]];
function keyed(K, u, c) {
  let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], h = b[0] - a[0], t = clamp((u - a[0]) / h, 0, 1), z = K[i - 1] || a, y = K[i + 2] || b, m0 = (b[c] - z[c]) / (b[0] - z[0]) * h, m1 = (y[c] - a[c]) / (y[0] - a[0]) * h, q = t * t, w = q * t;
  return (2 * w - 3 * q + 1) * a[c] + (w - 2 * q + t) * m0 + (3 * q - 2 * w) * b[c] + (w - q) * m1;
}
const stance = (run) => lerp(0.6, 0.3, run), reachF = (run) => lerp(0.18, 0.3, run), reachB = (run) => lerp(0.21, 0.46, run);
/** Where one foot is during a stride. f is 0..1, touching down at 0. On the
 *  ground it moves back exactly as fast as the body moves on, so it never slides. */
function stride(f, run, k, o) {
  const st = stance(run);
  if (f < st) { const u = f / st, e = clamp((u - 0.5) / 0.5, 0, 1), q = e * e; o[0] = lerp(reachF(run), -reachB(run), u) * k; o[1] = q * lerp(0.06, 0.1, run); o[2] = u < 0.16 ? -0.24 * (1 - u / 0.16) : q * lerp(0.6, 0.9, run); }
  else { const u = (f - st) / (1 - st); for (let c = 0; c < 3; c++) o[c] = lerp(keyed(WALK, u, c + 1), keyed(RUN, u, c + 1), run) * (c < 2 ? k : 1); }
  return o;
}

export class FiloAnim {
  constructor(p) {
    this.p = p; this.m = p.m; this.ph = 0; this.fid = 0; this.fidT = 3; this.lastYaw = 0; this.turn = 0; this.lean = 0; this.k = 20; this.state = ''; this.stT = 0; this.o1 = A3(); this.o2 = A3(); this.sprX = { x: 0, v: 0 }; this.sprZ = { x: 0, v: 0 }; this.sprY = { x: 0, v: 0 }; this.lv = V(); this.look = [0, 0]; this.lookT = 0; this.tn = V(0, 1, 0); this.mo = 0; this.blink = 2;
    this.vel = {}; this.ld = 0; this.ldK = 0; this.leadR = false; this.wasAir = false; const pose = () => ({ hy: 0, hz: 0, hr: A3(), sp: A3(), nk: A3(), al: [0, 0, 0, 0], ar: [0, 0, 0, 0], fl: [0, 0, 0, 0], fr: [0, 0, 0, 0], pv: A3() }); this.T = pose(); this.C = pose(); this.ry = 0;
  }
  zero() { const T = this.T; T.hy = T.hz = 0; for (const k of ['hr', 'sp', 'nk', 'al', 'ar', 'fl', 'fr']) T[k].fill(0); T.al[3] = T.ar[3] = 0.35; T.al[2] = -0.22; T.ar[2] = 0.22; }
  update(dt, mag) {
    const p = this.p, g = p.g, m = this.m, T = this.T, C = this.C, v = p.vel, sp = Math.hypot(v.x, v.z), air = !p.grounded, run = clamp(sp / 9.4, 0, 1.25); this.zero();
    const yr = angDiff(this.lastYaw, p.yaw) / Math.max(dt, 1e-3); this.lastYaw = p.yaw; this.turn = damp(this.turn, clamp(yr, -9, 9), 10, dt); let st = 'idle', kk = 16, mouth = 0, wide = 1; m.tilt.rotation.order = 'YXZ';
    const L = (i, x, y, z, r) => { const f = i ? T.fr : T.fl; f[0] = x; f[1] = y; f[2] = z; f[3] = r; }, arm = (i, a, b, c, e) => { const q = i ? T.ar : T.al; q[0] = a; q[1] = b; q[2] = c; q[3] = e; };
    if (p.grounded && this.wasAir && p.landT > 0) { this.ld = 1; this.ldK = p.landK; } this.ld = Math.max(0, this.ld - dt / (0.2 + 0.32 * this.ldK)); if (!p.grounded && !this.wasAir) this.leadR = this.ph < 0.5; this.wasAir = !p.grounded;
    // ---------------------------------------------------- choose a pose
    if (p.napping) { st = 'nap'; T.hy = -0.32; L(0, 0, 0, 0.34, 0.2); L(1, 0, 0, 0.36, 0.2); T.sp[0] = 0.35; T.nk[0] = 0.75; arm(0, 0.3, 0, -0.35, 0.2); arm(1, 0.3, 0, 0.35, 0.2); kk = 5; }
    else if (p.pose > 0) { st = 'pose'; const w = Math.sin(g.time * 9); T.hy = 0.02; T.sp[2] = 0.1; T.nk[2] = -0.2; T.nk[0] = -0.05; L(0, 0, 0, 0.05, 0); L(1, 0.05, 0, -0.25, 0.1); arm(0, 0.1, 0.2, -0.75, 1.5); arm(1, -2.7, 0, 0.55 + w * 0.28, 0.35); mouth = 1; wide = 1; kk = 16; }
    else if (p.toy?.name === 'lantern') {
      const q = p.toy, t = q.t; if (q.st === 'take') { // sees it, leans in, bends for the string, comes up with it
        st = 'take'; const a = smooth(t / 0.4), b = smooth((t - 0.42) / 0.42), c = smooth((t - 1.0) / 0.6), d = b * (1 - c); T.hy = -0.03 - 0.27 * d; T.hz = -0.1 * d; T.hr[0] = 0.32 * d; T.sp[0] = 0.12 * a * (1 - b) + 0.72 * d - 0.14 * c; T.sp[1] = -0.35 * d; T.nk[0] = -0.55 * a * (1 - b) - 0.35 * d - 0.62 * c; T.nk[2] = 0.3 * a * (1 - b); L(0, -0.04, 0, 0.12 * b, 0); L(1, 0.05, 0.03 * d, -0.1 - 0.14 * d, 0.45 * d); arm(1, lerp(lerp(0.08, -1.05, b), -3.05, c), 0, lerp(0.26, 0.04, b), lerp(0.4, 0.1, b)); arm(0, 0.08 + 0.75 * d, 0, -0.26 - 0.5 * d, 0.5); kk = 13; mouth = a * 0.35 + c * 0.35; wide = 1 + 0.12 * a; }
      else { st = 'float'; const u = Math.sin(t * 1.9), w = Math.sin(t * 1.25 + 1), up = clamp(v.y / 4, -0.6, 1), f = clamp(sp / 6, 0, 1), kick = Math.max(0, 1 - t / 0.9); arm(1, -3.08, 0, 0.03, 0.05); arm(0, -0.35 - f * 0.5 + u * 0.16, 0, -0.62 - w * 0.18, 0.45); T.hr[0] = 0.12 + f * 0.42; T.hr[2] = -0.12 + w * 0.07; T.hr[1] = u * 0.1; T.sp[0] = -0.1 + f * 0.05; T.sp[2] = 0.16; T.nk[0] = lerp(0.36, -0.5, clamp(up + kick, 0, 1)); T.nk[1] = Math.sin(t * 0.55) * 0.55; L(0, 0, 0.07 + u * 0.03, -0.06 - f * 0.22 + u * 0.09 + kick * 0.16 * Math.sin(t * 13), 0.75); L(1, 0, 0.02 - u * 0.03, -0.14 - f * 0.26 - w * 0.09 - kick * 0.16 * Math.sin(t * 13), 0.9); mouth = 0.45 + 0.4 * kick; wide = 1.08; kk = 8; } }
    else if (p.toy?.name === 'sled') { st = 'sled'; const q = p.toy, tr = q.turn || 0, f = clamp(sp / 24, 0, 1), j = Math.sin(g.time * 23) * 0.012 * f * (air ? 0 : 1); T.hy = -0.3 + j; T.hz = -0.16; T.hr[0] = -0.28 + f * 0.1; T.sp[0] = 0.3 - f * 0.32 + (air ? 0.12 : 0); T.sp[2] = -tr * 0.24; T.hr[2] = -tr * 0.07; T.nk[0] = -0.1 + f * 0.16; T.nk[2] = tr * 0.1; T.nk[1] = tr * 0.22; L(0, -0.03, 0.22, 0.42, -0.5); L(1, 0.03, 0.22, 0.4, -0.5); arm(0, -1.2 + tr * 0.2, 0, -0.1, 0.25); arm(1, -1.2 - tr * 0.2, 0, 0.1, 0.25); if (air) { const w = Math.sin(g.time * 15) * 0.2; arm(0, -2.8 + w, 0, -0.5, 0.15); arm(1, -2.8 - w, 0, 0.5, 0.15); T.hy = -0.22; } else if (sp < 5 && mag > 0.3) { const w = Math.sin(g.time * 8); L(1, 0.3, Math.max(0, w) * 0.12, -0.05 + w * 0.2, 0.2); T.sp[0] = 0.4 + w * 0.08; } mouth = air ? 1 : 0.2 + f * 0.6; wide = 1 + f * 0.1; kk = 17; }
    else if (p.toy?.name === 'skate' && p.grounded) { const q = p.toy, f = q.ph, s = Math.sin(f * TAU), c = Math.cos(f * TAU), k = clamp(sp / 9, 0, 1), z = clamp((q.sp - 4) / 10, 0, 1); if (q.sp > 2) { st = 'twirl'; T.hy = -0.04 + z * 0.03; T.nk[0] = -0.1; T.nk[1] = 0.25; L(0, 0.07, 0, 0, 0.12); L(1, lerp(0.12, -0.06, z), lerp(0.24, 0.13, z), lerp(-0.22, 0.05, z), 0.8); arm(0, lerp(-1.45, -1.25, z), lerp(0, 0.6, z), lerp(-1.25, -0.05, z), lerp(0.1, 1.95, z)); arm(1, lerp(-1.45, -1.25, z), lerp(0, -0.6, z), lerp(1.25, 0.05, z), lerp(0.1, 1.95, z)); mouth = 0.8; kk = 12; } else { st = 'skate'; const push = clamp(mag * 1.2, 0, 1) * k, A = Math.max(0, s), B = Math.max(0, -s); T.hy = lerp(-0.05, -0.15 + Math.abs(s) * 0.05, k); T.hz = 0.02; T.hr[0] = 0.1 + 0.2 * k; T.hr[2] = s * 0.13 * push; T.sp[0] = 0.1 + 0.24 * k; T.sp[1] = -s * 0.42 * push; T.sp[2] = -s * 0.1 * push; T.nk[0] = -0.32 * k; T.nk[1] = s * 0.26 * push; L(0, -B * 0.2 * push + A * 0.05, B * 0.13 * push, lerp(0.06, -0.38, B * push) + A * 0.06, B * 0.85 * push); L(1, A * 0.2 * push - B * 0.05, A * 0.13 * push, lerp(-0.03, -0.38, A * push) + B * 0.06, A * 0.85 * push); arm(0, 0.15 - s * 1.15 * push, 0, -0.35 - 0.35 * k, 0.35); arm(1, 0.15 + s * 1.15 * push, 0, 0.35 + 0.35 * k, 0.35); void c; mouth = 0.2 + k * 0.35; kk = 13; } }
    else if (p.pushing > 0 && p.grounded) { st = 'push'; this.running(dt, Math.max(sp, 1), Math.min(run, 0.3), L, arm); const s = Math.sin(this.ph * TAU); T.hr[0] = 0.34; T.sp[0] = 0.32; T.hy -= 0.07; T.hz = -0.06; T.nk[0] = -0.42; arm(0, -1.62 + s * 0.1, 0, 0.12, 0.35 - s * 0.12); arm(1, -1.62 - s * 0.1, 0, -0.12, 0.35 + s * 0.12); mouth = 0.4; kk = 26; }
    else if (p.cart) { st = 'cart'; const q = p.cart, d = q.duck, w = Math.sin(g.time * 17) * 0.02, f = clamp(q.v / 24, 0, 1); T.hy = -0.1 - d * 0.36 + w * 0.5; T.sp[0] = 0.16 + f * 0.12 + d * 0.62; T.sp[2] = -q.lean * 0.9; T.nk[0] = -0.12 - f * 0.1 - d * 0.35; T.nk[2] = -q.lean * 0.5; L(0, -0.05, 0, 0.12, 0); L(1, 0.05, 0, -0.1, 0); arm(0, -1.15 + w - d * 0.2, 0.2, -0.34, 0.35); arm(1, -1.15 - w - d * 0.2, -0.2, 0.34, 0.35); if (q.air) { arm(0, -2.8 + w * 5, 0, -0.5, 0.15); arm(1, -2.8 - w * 5, 0, 0.5, 0.15); T.sp[0] = -0.1; T.nk[0] = -0.2; mouth = 1; } if (q.sw > 0) { const u = 1 - q.sw / 0.4; T.sp[1] = lerp(-0.9, 0.9, smooth(u)); arm(1, -1.5, 0, lerp(1.1, -0.7, smooth(u)), 0.05); mouth = 0.9; } if (mouth < 0.3) mouth = 0.3 + f * 0.4; kk = 24; }
    else if (p.shotT) { st = 'shot'; const u = p.shotT.t; T.sp[0] = 0.15; T.nk[0] = -0.5; arm(0, -3, 0, -0.12, 0.1); arm(1, -3, 0, 0.12, 0.1); L(0, 0, 0.02, -0.16, 1.1); L(1, 0, 0.04, -0.2, 1.1); void u; mouth = 1; }
    else if (p.hang) { st = 'hang'; const u = clamp((p.hang.t - 0.12) / 0.3, 0, 1); T.sp[0] = lerp(0.05, 0.55, Math.sin(u * Math.PI)); arm(0, lerp(-3.05, -0.4, u), 0, -0.18, 0.15 + u * 0.7); arm(1, lerp(-3.05, -0.4, u), 0, 0.18, 0.15 + u * 0.7); L(0, 0, 0.1 + u * 0.24, 0.12, 0.4); L(1, 0, 0.03 + Math.sin(u * 3.1) * 0.3, 0.02, 0.5); T.nk[0] = -0.4; kk = 26; mouth = 0.4; }
    else if (p.swing || p.rail) { st = 'swing'; const u = Math.sin(g.time * 3.2) * 0.1, f = clamp((v.x * Math.sin(p.yaw) + v.z * Math.cos(p.yaw)) * 0.05, -0.5, 0.6); arm(0, -3.0, 0, -0.1, 0.12); arm(1, -3.0, 0, 0.1, 0.12); T.sp[0] = -0.12 + f * 0.3; T.hr[0] = -f * 0.6; L(0, 0, 0.12, f * 0.3 + 0.1 + u, 0.5); L(1, 0, 0.05, f * 0.3 - 0.06 - u, 0.6); T.nk[0] = 0.05; mouth = 0.7; }
    else if (p.swim) { st = 'swim'; const f = g.time * (4 + run * 7); T.sp[0] = 0.35 + run * 0.5; T.nk[0] = -0.4 - run * 0.4; const c = Math.sin(f), d = Math.cos(f); arm(0, -1.5 + c * 1.1, 0, -0.5 - d * 0.35, 0.4); arm(1, -1.5 - c * 1.1, 0, 0.5 - d * 0.35, 0.4); L(0, 0, 0.14, c * 0.17 - 0.1, 0.8); L(1, 0, 0.14, -c * 0.17 - 0.1, 0.8); T.hy = -0.02; kk = 22; }
    else if (p.ripT > 0) { st = 'rip'; const u = 1 - p.ripT / 0.4, d = u < 0.4 ? smooth(u / 0.4) : 1 - smooth((u - 0.4) / 0.6); T.hy = -0.3 * d; T.sp[0] = 0.95 * d - 0.15; T.nk[0] = -0.4 * d; L(0, -0.09, 0, 0.1, 0); L(1, 0.09, 0, 0.06, 0); arm(0, lerp(-2.6, -1.0, d), 0, 0.1, 0.15); arm(1, lerp(-2.6, -1.0, d), 0, -0.1, 0.15); kk = 34; mouth = 0.9; }
    else if (p.whirl > 0) { st = 'whirl'; T.hy = -0.1; arm(0, -0.1, 0, -1.5, 0.05); arm(1, -0.1, 0, 1.5, 0.05); L(0, -0.05, 0, 0.05, 0); L(1, 0.05, 0.12, -0.12, 0.6); T.nk[0] = -0.1; kk = 26; mouth = 1; wide = 1.15; }
    else if (p.atk) { st = 'atk' + p.atk.n + (air ? 'a' : ''); this.attack(p.atk, L, arm, air); kk = 38; mouth = p.atk.t < 0.2 ? 0.9 : 0.4; wide = 0.92; }
    else if (p.slam > 0) { st = 'slam'; if (p.slam < 0.16) { T.sp[0] = 0.7; L(0, 0, 0.26, 0.14, 0.4); L(1, 0, 0.26, 0.14, 0.4); arm(0, -0.6, 0, -0.5, 1.5); arm(1, -0.6, 0, 0.5, 1.5); } else { T.sp[0] = 0.12; L(0, 0, 0, 0.03, 0); L(1, 0, 0, 0.03, 0); arm(0, -2.8, 0, -0.45, 0.4); arm(1, -2.8, 0, 0.45, 0.4); T.nk[0] = 0.3; } kk = 30; mouth = 0.8; }
    else if (p.rolling || (p.dash > 0 && air)) { st = p.rolling ? 'roll' : 'dash'; if (p.rolling) { T.sp[0] = 0.95; T.nk[0] = 0.75; T.hr[0] = 0.2; T.hy = -0.1; L(0, 0, 0.26, 0.16, 0.5); L(1, 0, 0.26, 0.16, 0.5); arm(0, -0.8, 0.2, -0.25, 1.9); arm(1, -0.8, -0.2, 0.25, 1.9); } else { T.sp[0] = 0.55; T.nk[0] = -0.75; arm(0, 0.9, 0, -0.35, 0.1); arm(1, -2.7, 0, 0.15, 0.1); L(0, 0, 0.08, -0.26, 1.2); L(1, 0, 0.14, -0.2, 1.2); } kk = 30; }
    else if (air) {
      st = p.gliding ? 'glide' : p.wall?.grip ? 'wall' : p.long ? 'long' : v.y > 2 ? 'rise' : 'fall'; const w = Math.sin(g.time * 13) * clamp(-v.y * 0.05, 0, 0.6);
      if (st === 'glide') { const u = Math.sin(g.time * 3.4); arm(0, -2.9, 0, -0.12, 0.12); arm(1, -2.9, 0, 0.12, 0.12); T.sp[0] = 0.08 + run * 0.18; L(0, 0, 0.05, -0.1 + u * 0.08, 0.6); L(1, 0, 0.09, 0.02 - u * 0.08, 0.5); T.nk[0] = -0.05; mouth = 0.5; }
      else if (st === 'wall') { arm(0, -2.2, 0, -0.5, 0.5); arm(1, -2.2, 0, 0.5, 0.5); L(0, 0, 0.18, 0.18, 0); L(1, 0, 0.05, 0.2, 0); T.sp[0] = -0.15; }
      else if (st === 'long') { const u = clamp(-v.y * 0.06, -0.4, 0.8); T.sp[0] = 0.5 - u * 0.4; T.nk[0] = -0.45; arm(0, -2.5 + u, 0, -0.5, 0.2); arm(1, -2.5 + u, 0, 0.5, 0.2); L(0, 0, 0.1, 0.3 + u * 0.05, 0); L(1, 0, 0.14, -0.3 + u * 0.4, 0.9); mouth = 0.8; }
      else if (p.flip > 0 && p.flip < 0.8 && p.flipK !== 1) { st = 'tuck'; T.sp[0] = 0.75; T.nk[0] = 0.5; L(0, 0.02, 0.4, 0.17, 0.5); L(1, -0.02, 0.4, 0.17, 0.5); arm(0, -1.0, 0.2, -0.12, 1.55); arm(1, -1.0, -0.2, 0.12, 1.55); kk = 30; mouth = 0.9; }
      else if (p.flip > 0 && p.flip < 0.85) { st = 'spin'; T.sp[0] = -0.08; T.nk[0] = -0.2; L(0, 0.07, 0.03, 0.02, 1.0); L(1, -0.03, 0.16, 0.08, 0.9); arm(0, -1.25, 0.5, -0.1, 1.9); arm(1, -1.25, -0.5, 0.1, 1.9); kk = 28; mouth = 0.8; }
      else {
        // Push off, float, then reach for the ground: three poses mixed by speed
        const up = smooth(clamp((v.y - 1.5) / 6, 0, 1)), dn = smooth(clamp((-v.y - 2) / 7, 0, 1)), mid = 1 - up - dn, far = clamp((sp - 4) / 5, 0, 1), R = this.leadR !== !!p.air1, a = R ? 1 : 0, b = 1 - a, S = (i) => (i ? 1 : -1), fl = Math.sin(g.time * 15) * dn, gap = p.land ? p.pos.y - p.land.h(p.pos.x, p.pos.z) : 9, near = dn * clamp(1.6 - gap, 0, 1);
        const mx = (u, m, d) => u * up + m * mid + d * dn;
        T.sp[0] = mx(-0.12 + far * 0.2, 0.22, 0.1 + near * 0.2); T.sp[1] = mx(R ? 0.4 : -0.4, R ? 0.15 : -0.15, 0); T.hr[1] = -T.sp[1] * 0.5; T.nk[0] = mx(-0.3, 0.02, 0.32); T.nk[1] = -T.sp[1] * 0.6;
        L(a, 0, mx(0.36, 0.3, 0.1 + fl * 0.05 - near * 0.06), mx(0.24, 0.2 + far * 0.08, 0.12 + fl * 0.12 + near * 0.08), mx(0.25, 0.35, -0.12));
        L(b, 0, mx(-0.02, 0.24, 0.17 - fl * 0.05 - near * 0.12), mx(-0.2 - far * 0.12, -0.12 - far * 0.14, -0.12 - fl * 0.12 + near * 0.14), mx(1.25, 1.05, 0.55 - near * 0.6));
        arm(b, mx(-2.75, -1.35, -2.2 + fl * 0.5), 0, S(b) * mx(0.2, 0.85, 0.85), mx(0.25, 0.75, 0.45)); arm(a, mx(0.75, -0.55, -2.2 - fl * 0.5), 0, S(a) * mx(0.35, 1.0, 0.85), mx(0.85, 0.7, 0.45));
        kk = up > 0.5 ? 26 : 15; mouth = mx(0.65, 0.35, clamp(-v.y * 0.05, 0, 1)); wide = 1 + dn * 0.13;
      }
    }
    else if (p.sliding) { st = 'slide'; T.hy = -0.2; T.hr[0] = -0.35; T.sp[0] = 0.1; L(0, -0.04, 0.05, 0.3, -0.3); L(1, 0.05, 0.02, 0.2, -0.2); arm(0, 0.7, 0, -0.9, 0.3); arm(1, 0.7, 0, 0.9, 0.3); mouth = 0.7; }
    else if (p.charge > 0) { st = 'crouch'; const q = p.charge, s = Math.sin(g.time * 40) * 0.012 * q; T.hy = -0.16 - q * 0.13; T.sp[0] = 0.55; T.nk[0] = -0.35; L(0, -0.06 + s, 0, 0.04, 0); L(1, 0.06 - s, 0, 0.04, 0); arm(0, 0.75, 0, -0.4, 0.5); arm(1, 0.75, 0, 0.4, 0.5); wide = 0.85; }
    else if (p.skid > 0) { st = 'skid'; T.hy = -0.24; T.hz = 0.08; T.hr[0] = 0.3; T.sp[0] = 0.35; T.sp[1] = -0.35; L(0, 0, 0, -0.42, 0.35); L(1, 0.05, 0, 0.2, 0); arm(0, -0.35, 0, -0.35, 0.1); arm(1, 1.0, 0, 1.0, 0.7); T.nk[0] = -0.6; mouth = 0.7; kk = 30; }
    else if (mag < 0.05 && sp > 1.6 && p.accel < -12) { st = 'brake'; T.hy = -0.13; T.hz = -0.1; T.hr[0] = -0.22; T.sp[0] = -0.1; const a = this.ph > 0.5 ? 1 : 0; L(a, 0, 0, 0.36, -0.3); L(1 - a, 0, 0, 0.06, 0); arm(0, -0.9, 0, -0.75, 0.5); arm(1, -0.9, 0, 0.75, 0.5); T.nk[0] = 0.3; mouth = 0.4; kk = 26; }
    else if (sp > 0.6) { st = 'run'; this.running(dt, sp, run, L, arm); kk = this.state === 'run' && this.stT > 0.16 ? 60 : 22; mouth = run > 0.9 ? 0.25 : 0; if (this.ld > 0) { const q = this.ld * this.ldK; T.hy -= 0.15 * q; T.sp[0] += 0.2 * q; } }
    else {
      this.idling(dt, L, arm);
      if (this.ld > 0) { const q = smooth(this.ld) * this.ldK, hard = this.ldK > 0.72; T.hy -= 0.3 * q; T.sp[0] += 0.55 * q; T.nk[0] -= 0.5 * q; kk = 26; if (hard) { L(0, -0.05 * q, 0, 0.03 + 0.22 * q, 0); L(1, 0.05 * q, 0.03 * q, -0.02 - 0.28 * q, 0.7 * q); arm(1, lerp(0.08, -0.75, q), 0, 0.26, lerp(0.4, 0.05, q)); arm(0, lerp(0.08, 1.0, q), 0, -0.26 - 0.9 * q, 0.4); } else { arm(0, 0.7 * q, 0, -0.3 - 0.6 * q, 0.4); arm(1, 0.7 * q, 0, 0.3 + 0.6 * q, 0.4); } }
    }
    if (p.held && !p.napping) { const s = Math.sin(this.ph * TAU) * 0.08 * run; arm(0, -2.95 + s, 0, -0.16, 0.18); arm(1, -2.95 - s, 0, 0.16, 0.18); T.nk[0] -= 0.15; }
    if (p.throwT > 0 && !p.held) { const u = 1 - p.throwT / 0.38; if (u < 0.35) { arm(1, -3.1, 0, 0.3, 1.2); T.sp[1] = -0.5; } else { arm(1, -0.7, 0, -0.1, 0.1); arm(0, 0.6, 0, -0.5, 0.5); T.sp[1] = 0.55; T.sp[0] += 0.25; } kk = Math.max(kk, 34); mouth = 0.6; }
    if (p.whole > 0.05 && !p.atk && !(p.whirl > 0) && p.grounded) { const q = Math.min(1, p.whole / 0.5), s = Math.sin(g.time * 38) * 0.05 * q; arm(1, 0.9, 0, 0.5 + s, 1.3); T.sp[1] = -0.55 * q; T.hy -= 0.06 * q; }
    if (p.hurtT > 0) { T.sp[0] = -0.5; T.nk[0] = -0.35; arm(0, -1.6, 0, -1.3, 0.3); arm(1, -1.6, 0, 1.3, 0.3); kk = 34; mouth = 1; wide = 1.25; }
    if (p.form === 'iron' && (st === 'idle' || st === 'run' || st === 'walk')) { T.sp[0] += 0.2; T.nk[0] -= 0.2; T.hy -= 0.03; T.al[2] -= 0.42; T.ar[2] += 0.42; T.al[3] += 0.25; T.ar[3] += 0.25; }
    if (p.puffing) { arm(0, -0.2, 0, -1.25, 0.2); arm(1, -0.2, 0, 1.25, 0.2); T.sp[0] = 0.05; T.nk[0] = -0.3; const u = Math.sin(g.time * 5) * 0.06; L(0, 0, 0.05, -0.1 + u, 0.8); L(1, 0, 0.1, 0.02 - u, 0.6); mouth = 0.7; }
    if (p.forms?.mt > 0) { const u = 1 - p.forms.mt / p.forms.m0; st = 'morph'; if (u < 0.5) { T.sp[0] = 0.7; T.nk[0] = 0.5; T.hy = 0.25; L(0, 0.02, 0.3, 0.14, 0.4); L(1, -0.02, 0.3, 0.14, 0.4); arm(0, -0.9, 0.3, 0.1, 1.9); arm(1, -0.9, -0.3, -0.1, 1.9); mouth = 0.2; } else { T.sp[0] = -0.35; T.nk[0] = -0.45; T.hy = 0.3; L(0, -0.12, 0.1, 0.05, 0.6); L(1, 0.12, 0.1, 0.05, 0.6); arm(0, -0.4, 0, -1.7, 0.1); arm(1, -0.4, 0, 1.7, 0.1); mouth = 1; wide = 1.2; } kk = 30; }
    if (p.lampT > 0 && p.grounded && (st === 'idle' || st === 'run')) { arm(1, -1.35, 0, 0.1, 0.45); T.nk[1] += 0.12; if (st === 'run') { arm(0, -1.2, 0, 0.35, 0.95); T.sp[0] += 0.05; } } // shields a small flame
    this.cu = damp(this.cu || 0, p.curio && p.grounded && !p.held && !p.pushing && (st === 'idle' || st === 'run') ? 1 : 0, 5, dt); if (p.curio) (this.cp ||= V()).copy(p.curio);
    if (this.cu > 0.02 && this.cp) { const q = this.cp, d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z), a = clamp(angDiff(p.yaw, Math.atan2(q.x - p.pos.x, q.z - p.pos.z)), -1.5, 1.5), k = this.cu * (st === 'idle' ? 1 : 0.6); T.nk[1] = lerp(T.nk[1], a * 0.72, k); T.nk[0] += clamp(-Math.atan2(q.y + 0.9 - p.pos.y - 1.2, Math.max(d, 0.8)), -0.6, 0.45) * k * 0.75; if (st === 'idle') { const near = clamp((4.2 - d) / 2, 0, 1) * k, b = Math.sin(g.time * 1.4); T.sp[1] += a * 0.28 * k; T.sp[0] += near * (0.24 + b * 0.05); T.hr[0] += near * 0.08; T.nk[2] += near * 0.26 * Math.sin(g.time * 0.75); T.hy -= near * 0.04; wide = Math.max(wide, 1 + near * 0.1); } }
    // ------------------------------------------------ blend and apply
    if (st !== this.state) { this.state = st; this.stT = 0; } this.stT += dt; // Legs go straight to their mark. Everything above follows on springs, so
    // it starts late, swings past and settles
    const e = 1 - Math.exp(-kk * dt); for (const q of ['fl', 'fr']) for (let i = 0; i < 4; i++) C[q][i] += (T[q][i] - C[q][i]) * e;
    const n = Math.max(1, Math.ceil(dt * 125)), h = dt / n, W = this.vel, go = (q, i, z) => { const id = q + i, one = i === '', t = one ? T[q] : T[q][i], w = Math.min(kk, 48) * z[1]; let x = one ? C[q] : C[q][i], y = W[id] || 0; for (let j = 0; j < n; j++) { y += ((t - x) * w * w - 2 * z[0] * w * y) * h; x += y * h; } W[id] = y; if (one) C[q] = x; else C[q][i] = x; };
    go('hy', '', [0.62, 1]); go('hz', '', [0.7, 1]); for (let i = 0; i < 3; i++) { go('hr', i, [0.75, 1]); go('sp', i, [0.6, 0.95]); go('nk', i, [0.5, 0.8]); } for (let i = 0; i < 4; i++) { go('al', i, [0.52, 0.9]); go('ar', i, [0.52, 0.9]); }
    // Secondary motion: the head and shade lag behind the body
    const ax = clamp((v.x - this.lv.x) / Math.max(dt, 1e-3), -90, 90), ay = clamp((v.y - this.lv.y) / Math.max(dt, 1e-3), -160, 160), az = clamp((v.z - this.lv.z) / Math.max(dt, 1e-3), -90, 90), sy = Math.sin(p.yaw), cyw = Math.cos(p.yaw); this.lv.copy(v); const spr = (s, f, k, d) => { const h = Math.min(dt, 0.02); s.v += (-s.x * k - s.v * d + f) * h; s.x = clamp(s.x + s.v * h, -0.5, 0.5); };
    spr(this.sprX, -(ax * sy + az * cyw) * 0.45, 190, 13); spr(this.sprZ, (ax * cyw - az * sy) * 0.4, 190, 13); spr(this.sprY, -ay * 0.16 + (st === 'run' ? Math.sin(this.ph * TAU * 2) * 9 * run : 0), 330, 13);
    m.hips.position.set(0, HIP + C.hy, C.hz); m.hips.rotation.set(C.hr[0], C.hr[1], C.hr[2]); m.spine.rotation.set(C.sp[0], C.sp[1], C.sp[2]); m.spine.scale.y = 1 + this.sprY.x * 0.22; m.neck.rotation.set(C.nk[0] + this.sprX.x * 0.6, C.nk[1], C.nk[2] + this.sprZ.x * 0.6); m.neck.scale.y = clamp(1 + this.sprY.x * 0.9, 0.6, 1.6); m.head.scale.y = HEAD / Math.sqrt(m.neck.scale.y);
    for (const [i, q] of [[0, C.al], [1, C.ar]]) { const a = m.arms[i]; a.sh.rotation.set(q[0], q[1], q[2], 'ZXY'); a.el.rotation.x = -q[3]; }
    const plant = p.grounded && (st === 'idle' || st === 'crouch' || st === 'skid' || st === 'brake') ? 1 : 0;
    for (const [i, q] of [[0, C.fl], [1, C.fr]]) { const s = i ? 1 : -1; let gy = 0; if (plant && p.land) { const fx = p.pos.x + cyw * s * 0.14 + sy * q[2], fz = p.pos.z - sy * s * 0.14 + cyw * q[2]; gy = clamp(p.land.h(fx, fz) - p.pos.y, -0.14, 0.2); } T1.set(s * 0.135 + q[0], ANK + q[1] + gy, q[2]).sub(m.hips.position).applyQuaternion(QI.copy(m.hips.quaternion).invert()); T1.x -= s * 0.135; T1.y += 0.02; leg(m.legs[i], T1.x, T1.y, T1.z, q[3], C.hr[0]); }
    // Lean into turns, tilt with the slope
    const ln = p.grounded ? clamp(-this.turn * sp * 0.011, -0.42, 0.42) : 0; this.lean = damp(this.lean, ln, 9, dt); T1.copy(p.grounded || p.rolling ? p.n : T2.set(0, 1, 0)); this.tn.lerp(T1, 1 - Math.exp(-10 * dt)); const fwdS = Math.atan2(this.tn.x * sy + this.tn.z * cyw, this.tn.y), sideS = Math.atan2(this.tn.x * cyw - this.tn.z * sy, this.tn.y), tk = p.sliding || st === 'sled' ? 1 : 0.45; m.root.position.copy(p.pos); m.root.rotation.y = p.yaw; this.wd2 = damp(this.wd2 || 0, st === 'run' || st === 'push' ? this.wad || 0 : 0, 16, dt); m.tilt.rotation.set(fwdS * tk, 0, -sideS * tk * 0.8 + this.lean - this.wd2 * 0.075); m.root.position.addScaledVector(T1.set(cyw, 0, -sy), this.wd2 * 0.03);
    // Whole-body turns: flips, rolls, whirls
    let rx = 0, ry = 0, rz = 0; if (p.flip > 0) { p.flip += dt / p.flipD; if (p.flip >= 1) p.flip = 0; const f = smooth(p.flip); if (p.flipK === 1) { ry = f * TAU; rx = Math.sin(f * Math.PI) * 0.4; } else if (p.flipK === 2) rx = -f * TAU; else if (p.flipK === 3) { rx = f * TAU; ry = f * TAU; } else rx = f * TAU; }
    if (p.rolling) { this.rr = (this.rr || 0) + dt * sp * 1.05; rx = this.rr; } else this.rr = 0; if (p.whirl > 0) ry = (1 - p.whirl) * TAU * 3.2; if (p.forms?.mt > 0) { const u = 1 - p.forms.mt / p.forms.m0; ry = (1 - (1 - u) ** 2) * TAU * 2; } if (p.slam > 0) rx = p.slam < 0.16 ? p.slam / 0.16 * TAU : 0; if (p.dash > 0 && air && !p.rolling) rx = 0.75; if (p.napping) rz = damp(m.pivot.rotation.z, 1.35, 4, dt); if (p.zip) { rx = 1.0; ry = 0; } if (p.toy?.name === 'skate') { ry += p.toy.a; if (!p.flip) rz = p.toy.lean || 0; } if (p.shotT) rx = p.shotT.pitch; if (p.atk?.n === 4) ry = p.atk.t / 0.34 * TAU;
    m.pivot.rotation.order = 'YXZ'; m.pivot.rotation.set(rx, ry, rz); m.pivot.position.y = MID - (p.napping ? 0.4 : p.rolling ? 0.4 : 0) + (p.atk?.n === 3 && p.grounded ? Math.sin(clamp(p.atk.t / 0.2, 0, 1) * Math.PI) * 0.42 : 0); p.squash = damp(p.squash, 1, 13, dt); const q = p.squash; m.rig.scale.set(1 / Math.sqrt(q), q, 1 / Math.sqrt(q));
    this.face(dt, mouth, wide, st); const op = this.op = damp(this.op || 0, p.gliding ? 1 : 0, 15, dt); m.shade.scale.set(1 + op * 1.35, 1 - op * 0.3, 1 + op * 1.35); m.shade.position.y = 0.7 + op * 0.34 + clamp(-this.sprY.x * 0.35, -0.05, 0.22) + (air && !p.gliding && v.y < -4 ? clamp(-v.y * 0.006, 0, 0.14) : 0); m.shade.rotation.set(-0.22 + op * 0.22 + this.sprX.x * 0.8 + (this.hat || 0), op * Math.sin(g.time * 2) * 0.1, this.sprZ.x * 0.8); m.chain.rotation.set(-this.sprX.x * 3, 0, -this.sprZ.x * 3 + Math.sin(g.time * 2.3) * 0.08);
  }
  running(dt, sp, run, L, arm) {
    const p = this.p, T = this.T, R = clamp((run - 0.3) / 0.6, 0, 1), k = clamp(sp / 2.6, 0.45, 1), old = this.ph; this.ph = (this.ph + dt * sp * stance(R) / ((reachF(R) + reachB(R)) * k)) % 1;
    const f = this.ph, a = stride(f, R, k, this.o1), b = stride((f + 0.5) % 1, R, k, this.o2), s = Math.sin(f * TAU), c = Math.cos((f - 0.04) * TAU), mid = stance(R) / 2;
    // A walk vaults over the planted leg; a run sinks onto it and then flies
    const bob = Math.cos((f - mid) * TAU * 2); T.hy = lerp(-0.045 + bob * 0.02 * k, -0.065 - bob * 0.075, R); const nar = 0.055 * R; L(0, nar, a[1], a[0], a[2]); L(1, -nar, b[1], b[0], b[2]);
    const push = clamp(p.accel * 0.009, -0.2, 0.3); T.hz = 0.03 * R; T.hr[0] = lerp(0.03, 0.2, R) + push; T.hr[1] = -c * lerp(0.1, 0.28, R); T.hr[2] = Math.cos((f - mid) * TAU) * lerp(0.13, 0.09, R); this.wad = Math.cos((f - mid) * TAU) * (1 - R) * k; T.sp[0] = lerp(0.03, 0.2, R) + push * 0.6 - bob * 0.05 * R; T.sp[1] = c * lerp(0.2, 0.66, R); T.sp[2] = -T.hr[2] * 1.2; T.nk[0] = -(T.hr[0] + T.sp[0]) * 0.72 + bob * 0.07 * R; T.nk[1] = -c * lerp(0.1, 0.36, R) - clamp(this.turn * 0.05, -0.4, 0.4); T.nk[2] = -T.sp[2] * 0.5;
    const w = lerp(0.42 * k, 1.2, R), e = lerp(0.35, 1.6, R); arm(0, -c * w + 0.05 * R, 0, -lerp(0.2, 0.3, R) + c * 0.14 * R, e + c * 0.35 * R); arm(1, c * w + 0.05 * R, 0, lerp(0.2, 0.3, R) + c * 0.14 * R, e - c * 0.35 * R);
    if ((old < 0.02 && f >= 0.02) || f < old || (old < 0.5 && f >= 0.5)) { const g = p.g, right = f >= 0.5; g.sound.foot(p.surface(), sp > 5 ? 1 : 0.6); g.world.step?.(p, right); if (p.form === 'iron' && sp > 2) { g.sound.thud(150, 0.22, 0.55); g.shake(0.13); } if (sp > 5) g.fx.dust(p.pos.x + Math.cos(p.yaw) * (right ? 0.14 : -0.14), p.pos.y, p.pos.z - Math.sin(p.yaw) * (right ? 0.14 : -0.14), sp > 9 ? 2 : 1, p.dustC || '#ffffff', sp > 9 ? 0.75 : 0.5); }
  }
  /** Standing still is never quite still. After a while Filo gets bored. */
  idling(dt, L, arm) {
    const p = this.p, g = p.g, T = this.T, t = g.time, b = Math.sin(t * 2.3), w = Math.sin(t * 0.8); T.hy = -0.03 + b * 0.012; T.hr[2] = w * 0.04; T.hr[1] = w * 0.05; T.sp[0] = 0.03 + b * 0.02; T.sp[2] = -w * 0.05; T.nk[0] = -0.04 - b * 0.02; L(0, -0.03, 0, 0.03, 0); L(1, 0.03, 0, -0.02, 0); arm(0, 0.08 + b * 0.04, 0, -0.26, 0.4); arm(1, 0.08 - b * 0.04, 0, 0.26, 0.4);
    if (g.fighting && p.foe && !g.frozen && Math.hypot(p.foe.pos.x - p.pos.x, p.foe.pos.z - p.pos.z) < 9) { const q = Math.abs(Math.sin(t * 5.2)); T.hy = -0.13 + q * 0.035; T.hr[1] = -0.35; T.sp[0] = 0.24; T.sp[1] = 0.1; T.nk[0] = -0.2; T.nk[1] = 0.22; L(0, -0.05, 0, 0.2, 0); L(1, 0.06, 0.02, -0.2, 0.35); arm(0, -1.1, 0, -0.2, 1.3 + q * 0.1); arm(1, -0.5, 0, 0.45, 1.35 - q * 0.1); }
    if (g.frozen || p.idle < 4 || g.fighting) { this.fid = 0; this.fidT = 1; return; } this.fidT -= dt; if (this.fidT < 0) { this.fid = this.fid ? 0 : 1 + (Math.random() * 4 | 0); this.fidT = this.fid ? 2.6 : rand(1.4, 3); this.f0 = 0; } this.f0 = (this.f0 || 0) + dt; const u = this.f0;
    if (this.fid === 1) { arm(1, -2.5 + Math.sin(u * 14) * 0.25, 0, 0.1, 1.2); T.nk[2] = -0.22; T.nk[0] = 0.12; } // polishes its bulb
    else if (this.fid === 2) { L(1, 0.05, Math.max(0, Math.sin(u * 12)) * 0.05, 0.1, -Math.max(0, Math.sin(u * 12)) * 0.5); arm(0, 0.3, 0, -0.75, 1.5); arm(1, 0.3, 0, 0.75, 1.5); T.nk[1] = 0.35; } // taps a foot
    else if (this.fid === 3) { const j = Math.abs(Math.sin(u * 6)); T.hy = -0.08 + j * 0.1; arm(0, -2.6 - j * 0.3, 0, -0.5, 0.3); arm(1, -2.6 - j * 0.3, 0, 0.5, 0.3); T.sp[2] = Math.sin(u * 6) * 0.16; } // stretches and bounces
    else if (this.fid === 4) { T.nk[1] = Math.sin(u * 2.4) * 0.95; T.nk[0] = -0.12; arm(0, -2.0, 0, -0.1, 1.5); T.sp[1] = Math.sin(u * 2.4) * 0.3; } // scans the horizon
  }
  attack(a, L, arm, air) {
    const T = this.T, t = a.t; T.hy = air ? 0 : -0.1;
    if (a.n === 1 || a.n === 2) { // slash one way, then back the other
      const s = a.n === 1 ? 1 : -1, w = smooth(clamp((t - 0.045) / 0.11, 0, 1)), late = clamp((t - 0.17) / 0.14, 0, 1); T.hz = lerp(-0.12, 0.17, w); T.hy = air ? 0 : lerp(-0.08, -0.2, w) + late * 0.08; T.hr[1] = lerp(-0.6, 0.65, w) * s; T.sp[1] = lerp(-1.15, 1.2, w) * s; T.sp[0] = lerp(0.05, 0.34, w); T.sp[2] = lerp(0.18, -0.16, w) * s; T.nk[1] = -(T.sp[1] + T.hr[1]) * 0.7; T.nk[0] = -0.15;
      arm(1, lerp(-1.75, -1.35, w), 0, s > 0 ? lerp(1.75, -0.55, w) : lerp(-0.55, 1.75, w), lerp(0.7, 0.05, w)); arm(0, lerp(-0.9, 0.95, w), 0, -0.75, 1.1);
      if (!air) { const st = Math.sin(w * Math.PI) * 0.1, F = s > 0 ? 0 : 1; L(F, F ? 0.05 : -0.05, st, lerp(0.02, 0.38, w), 0); L(1 - F, F ? -0.05 : 0.05, 0, lerp(-0.12, -0.3, w), 0.55 * w); } }
    else if (a.n === 3) { // hop up, arch the back, and bring it down with everything
      const w = clamp((t - 0.12) / 0.08, 0, 1), q = w * w, out = clamp((t - 0.32) / 0.2, 0, 1);
      if (t < 0.12) { T.hr[0] = -0.25; T.sp[0] = -0.7; T.nk[0] = 0.25; T.hy = 0; arm(0, -3.3, 0, 0.12, 0.8); arm(1, -3.3, 0, -0.12, 0.8); L(0, 0, 0.26, 0.22, 0.4); L(1, 0, 0.2, -0.2, 1.1); }
      else { T.hr[0] = 0.35 * q; T.hz = 0.1 * q; T.sp[0] = lerp(-0.4, 0.85, q); T.hy = -0.3 * q + out * 0.12; arm(0, lerp(-3.1, -0.6, q), 0, 0.1, 0.05); arm(1, lerp(-3.1, -0.6, q), 0, -0.1, 0.05); L(0, -0.06, 0.12 * (1 - q), 0.36, 0); L(1, 0.06, 0, -0.3, 0.7); T.nk[0] = -0.75 * q; } }
    else { arm(0, -0.2, 0, -1.4, 0.1); arm(1, -0.2, 0, 1.4, 0.1); L(0, -0.04, 0.2, 0.08, 0.4); L(1, 0.04, 0.12, -0.08, 0.6); T.sp[0] = 0.15; }
  }
  face(dt, mouth, wide, st) {
    const p = this.p, g = p.g, m = this.m; this.blink -= dt; if (this.blink < 0) this.blink = rand(1.6, 4.4); const shut = p.napping || this.blink < 0.11 ? 1 : 0; this.lid = damp(this.lid || 0, shut ? 1 : st === 'crouch' || (p.atk && p.atk.t < 0.25) ? 0.42 : p.hurtT > 0 ? 0 : 0.16, shut ? 50 : 22, dt);
    this.lookT -= dt; let lx = this.look[0], ly = this.look[1]; const f = p.foe && g.fighting ? p.foe.pos : null; const cq = !f && p.grounded ? p.curio : null; if (cq) { const a = angDiff(p.yaw, Math.atan2(cq.x - p.pos.x, cq.z - p.pos.z)); lx = clamp((a - m.neck.rotation.y) * 1.3, -1, 1); ly = clamp((cq.y + 0.9 - p.pos.y - 1.2) * 0.3, -0.8, 0.8); this.lookT = 0.4; } else if (f) { const a = angDiff(p.yaw, Math.atan2(f.x - p.pos.x, f.z - p.pos.z)); lx = clamp(a * 0.6, -1, 1); ly = 0; } else if (this.turn > 1 || this.turn < -1) { lx = clamp(this.turn * 0.25, -1, 1); ly = 0; } else if (this.lookT < 0) { this.lookT = rand(0.7, 2.4); lx = rand(-1, 1) * 0.8; ly = rand(-0.6, 0.6); } this.look[0] = lx; this.look[1] = ly; this.ex = damp(this.ex || 0, lx, 16, dt); this.ey = damp(this.ey || 0, p.vel.y < -6 ? -0.8 : p.vel.y > 6 ? 0.8 : ly, 16, dt); this.wd = damp(this.wd || 1, wide, 18, dt);
    for (const e of m.eye) { e.pupil.position.set(this.ex * 0.036, this.ey * 0.045, 0.034); e.ball.scale.set(0.86 * this.wd, 1.2 * this.wd, 0.42); e.pupil.scale.setScalar(this.wd > 1.08 ? 0.82 : 1); e.lid.rotation.x = lerp(-1.25, 0.95, this.lid); }
    this.mo = damp(this.mo, g.ui.speaker === 'Filo' ? 0.5 + 0.5 * Math.sin(g.time * 18) : mouth, 20, dt); m.hole.scale.set(0.8 + this.mo * 0.45, 0.12 + this.mo * 0.95, 0.3); m.hole.visible = this.mo > 0.12; m.smile.visible = !m.hole.visible;
  }
}
/** Ribbon of light left by the plug. */
export class Swoosh {
  constructor(scene, n = 16) { this.n = n; this.P = Array.from({ length: n }, () => [V(), V(), 0]); const g = this.g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('al', new THREE.BufferAttribute(new Float32Array(n * 2), 1)); for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx); this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color('#ffd257') } }, vertexShader: 'attribute float al;varying float a;varying float e;void main(){a=al;e=mod(float(gl_VertexID),2.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float a;varying float e;uniform vec3 c;void main(){float k=a*a*(.25+.75*e*e);gl_FragColor=vec4(mix(c,vec3(1.),e*a*.7)*k,k);\n#include <colorspace_fragment>\n}' }); this.m = new THREE.Mesh(g, this.mat); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m); }
  clear() { for (const p of this.P) p[2] = 0; }
  update(dt, tip, mid, on, col) {
    for (const p of this.P) p[2] = Math.max(0, p[2] - dt / 0.2); if (on) { const l = this.P.pop(); if (this.P[0][2] <= 0) for (const q of this.P) { q[0].copy(tip); q[1].copy(mid); } l[0].copy(tip); l[1].copy(mid); l[2] = 1; this.P.unshift(l); this.mat.uniforms.c.value.set(col); }
    const A = this.g.attributes.position.array, B = this.g.attributes.al.array; this.P.forEach((p, i) => { A.set([p[1].x, p[1].y, p[1].z, p[0].x, p[0].y, p[0].z], i * 6); B[i * 2] = B[i * 2 + 1] = p[2]; }); this.g.attributes.position.needsUpdate = this.g.attributes.al.needsUpdate = true; this.m.visible = this.P[0][2] > 0;
  }
}
void dampAng; void steel;
