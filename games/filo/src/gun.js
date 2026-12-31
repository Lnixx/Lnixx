// The spark blasters: four friendly machines that wake other machines up.
// Zeebaq holds them in both hands and keeps running. Nothing here hurts anyone.
import { THREE, V, clamp } from './util.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** cd seconds between sparks, reach in metres, w waking power, auto: hold to fire, area: splash */
export const LAND_GUNS = [{ cd: 0.3, reach: 22, w: 1 }, { cd: 0.12, reach: 26, w: 0.5, auto: 1 }, { cd: 0.95, reach: 48, w: 4 }, { cd: 0.7, reach: 20, w: 1, area: 4.2 }];
export const GUN_FROM = [null, 'ferro', 'gear', 'litmus'], GUN_ORDER = [0, 1, 3, 2];
export const guns = (s) => GUN_ORDER.filter((i) => !GUN_FROM[i] || s.cores?.[GUN_FROM[i]]);
const MZ = [0.62, 1.02, 1.42, 0.86], FORE = [0.1, 0.42, 0.5, 0.36];
const std = (c, r = 0.35, m = 0.2) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, side: 2 }), lit = (c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.6) });
/** Built along +x, grip at the origin. userData.coil glows and turns. */
export function makeGun(k) {
  const g = new THREE.Group(), cr = std('#f4ead2', 0.4), dk = std('#2a2f42', 0.5), br = std('#e8a93a', 0.28, 0.6), or = std(['#ff6a3a', '#2f8fd8', '#7a4ad8', '#22a878'][k]), gl = lit('#5af0ff'), put = (geo, m, x, y, z = 0, rz = 0, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; g.add(o); return o; }, box = (x, y, z, r = 0.03) => new RoundedBoxGeometry(x, y, z, 3, r), tube = (a, b, l) => new THREE.CylinderGeometry(a, b, l, 18), X = Math.PI / 2;
  put(box(0.1, 0.24, 0.085, 0.035), dk, -0.02, -0.06, 0, -0.22); const coil = new THREE.Group(); g.add(coil); g.userData.coil = coil; const ring = (x, y, r) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.17, 8, 20), gl); o.position.set(x, y, 0); o.rotation.y = X; coil.add(o); };
  if (k === 0) { put(box(0.36, 0.17, 0.13, 0.055), or, 0.09, 0.11); put(tube(0.05, 0.065, 0.28), cr, 0.4, 0.13, 0, X); put(new THREE.SphereGeometry(0.095, 18, 12), gl, 0.06, 0.16).scale.z = 0.95; ring(0.34, 0.13, 0.085); ring(0.44, 0.13, 0.078); put(tube(0.085, 0.055, 0.09), br, 0.56, 0.13, 0, X); put(box(0.05, 0.06, 0.03, 0.01), br, -0.05, 0.22); }
  else if (k === 1) { put(box(0.62, 0.17, 0.13, 0.05), or, 0.16, 0.11); put(box(0.28, 0.13, 0.1, 0.045), cr, -0.27, 0.06, 0, 0.16); put(tube(0.045, 0.05, 0.5), cr, 0.66, 0.13, 0, X); put(box(0.11, 0.24, 0.09, 0.03), gl, 0.18, -0.08, 0, 0.12); put(box(0.2, 0.09, 0.11, 0.03), dk, 0.5, 0.05); for (const x of [0.58, 0.68, 0.78, 0.88]) ring(x, 0.13, 0.072); put(tube(0.08, 0.05, 0.1), br, 0.96, 0.13, 0, X); put(box(0.34, 0.03, 0.05, 0.01), br, 0.14, 0.215); }
  else if (k === 2) { put(box(0.6, 0.15, 0.12, 0.05), or, 0.14, 0.11); put(box(0.34, 0.14, 0.1, 0.05), cr, -0.3, 0.05, 0, 0.14); put(tube(0.034, 0.046, 0.95), cr, 0.88, 0.13, 0, X); put(tube(0.055, 0.055, 0.34), dk, 0.12, 0.27, 0, X); put(tube(0.07, 0.055, 0.07), br, 0.31, 0.27, 0, X); put(new THREE.CircleGeometry(0.062, 18), gl, 0.348, 0.27).rotation.y = X; for (const x of [0.02, 0.22]) put(box(0.03, 0.08, 0.04, 0.01), br, x, 0.21); for (const x of [0.62, 0.84, 1.06]) ring(x, 0.13, 0.06); put(tube(0.066, 0.045, 0.12), br, 1.36, 0.13, 0, X); }
  else { put(box(0.4, 0.2, 0.17, 0.07), or, 0.08, 0.11); put(new THREE.SphereGeometry(0.16, 20, 14), gl, 0.02, 0.26); put(new THREE.SphereGeometry(0.175, 20, 14, 0, 6.3, 0, 1.3), br, 0.02, 0.26); put(tube(0.1, 0.08, 0.42), cr, 0.48, 0.12, 0, X); ring(0.38, 0.12, 0.12); ring(0.52, 0.12, 0.125); put(new THREE.CylinderGeometry(0.19, 0.1, 0.18, 22, 1, true), br, 0.76, 0.12, 0, X * -1); put(box(0.26, 0.12, 0.1, 0.045), cr, -0.2, 0.06, 0, 0.14); }
  g.visible = false; return g;
}
const C = V(), R = V(), U = V(), G = V(), F = V(), E = V(), P = V(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = V(0, 1, 0);
/** Two bones from a shoulder to a hand; the elbow hangs down and out. */
function reach(S, up, low, hand, to, k, l1, l2, pole) { const A = S[up].a, d = P.copy(to).sub(A), L = clamp(d.length(), 0.08, (l1 + l2) * 0.995), a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)); d.normalize(); E.copy(pole).addScaledVector(d, -pole.dot(d)).normalize(); const X = A.x + d.x * a + E.x * h, Y = A.y + d.y * a + E.y * h, Z = A.z + d.z * a + E.z * h, hx = A.x + d.x * L, hy = A.y + d.y * L, hz = A.z + d.z * L, T = (v, x, y, z) => v.set(v.x + (x - v.x) * k, v.y + (y - v.y) * k, v.z + (z - v.z) * k); T(S[up].b, X, Y, Z); T(S[low].a, X, Y, Z); T(S[low].b, hx, hy, hz); T(S[hand].a, hx, hy, hz); T(S[hand].b, hx + d.x * 0.07, hy + d.y * 0.07, hz + d.z * 0.07); }
/** Puts the blaster in both hands. S: the pieces of the body, D: where it points,
 *  main: 1 = arm 1 holds the grip. Returns the muzzle. */
export function grip(S, D, k, gun, o) {
  const s = o.size || 1, kick = o.kick || 0, main = o.main ?? 1, A = main ? [5, 6, 8] : [3, 4, 7], B = main ? [3, 4, 7] : [5, 6, 8]; C.copy(S[3].a).add(S[5].a).multiplyScalar(0.5); R.crossVectors(UP, D).normalize().multiplyScalar(main ? 1 : -1); U.crossVectors(D, R).normalize(); if (U.y < 0) U.negate(); const long = o.gun > 0;
  G.copy(C).addScaledVector(D, (long ? 0.3 : 0.4) * s - kick * 0.09).addScaledVector(R, ((long ? 0.15 : 0.1) + (o.out2 || 0)) * s).addScaledVector(UP, (long ? -0.05 : 0.0) * s + kick * 0.03); F.copy(G).addScaledVector(D, FORE[o.gun] * s).addScaledVector(R, -0.05 * s).addScaledVector(U, -0.05 * s);
  const pole = E.clone().copy(UP).multiplyScalar(-1).addScaledVector(R, 0.6); reach(S, ...A, G, k, 0.29 * s, 0.27 * s, pole); reach(S, ...B, F, k, 0.29 * s, 0.27 * s, pole.copy(UP).multiplyScalar(-1).addScaledVector(R, -0.7));
  if (gun) { gun.visible = k > 0.4; gun.position.copy(G); M4.makeBasis(D, U, P.crossVectors(D, U)); gun.quaternion.setFromRotationMatrix(M4); if (o.spin) gun.quaternion.multiply(Q.setFromAxisAngle(P.set(0, 0, 1), o.spin)); gun.scale.setScalar(s * (0.6 + 0.4 * k)); gun.userData.coil.children.forEach((c, i) => c.scale.setScalar(1 + 0.18 * Math.sin((o.t || 0) * 9 - i * 1.3) + kick * 0.25)); }
  return (o.out || V()).copy(G).addScaledVector(D, MZ[o.gun] * s).addScaledVector(U, 0.13 * s);
}
/** Legs keep going where they are going; chest and head turn to the target. */
export function twist(m, anim, yaw, D, k) {
  let r = Math.atan2(D.x, D.z) - yaw; r = Math.atan2(Math.sin(r), Math.cos(r)); const away = Math.abs(r) > 1.85; anim.back = away && k > 0.3 ? 1 : 0; if (anim.back) { m.root.rotation.y = yaw + Math.PI; r = Math.atan2(Math.sin(r - Math.PI), Math.cos(r - Math.PI)); }
  m.hips.rotation.y += r * 0.28 * k; m.spine.rotation.y += r * 0.72 * k; m.spine.rotation.x *= 1 - 0.6 * k; m.spine.rotation.z *= 1 - 0.7 * k; m.neck.rotation.set(m.neck.rotation.x * (1 - k) - Math.asin(clamp(D.y, -1, 1)) * 0.6 * k, m.neck.rotation.y * (1 - k), m.neck.rotation.z * (1 - k * 0.7)); m.spine.rotation.x -= Math.asin(clamp(D.y, -1, 1)) * 0.35 * k;
}
