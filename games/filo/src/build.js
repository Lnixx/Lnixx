// Level construction kit: every piece adds its picture and its collision.
import { THREE, V, TAU, seeded } from './util.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Collider } from './physics.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = V(), S = V(1, 1, 1), C = new THREE.Color();
const CH = 56;

export class Kit {
  constructor(phys, mats, seed = 1) { this.phys = phys; this.mats = mats; this.buckets = new Map(); this.R = seeded(seed); this.group = new THREE.Group(); this.foot = []; }

  /** Queues a shape for the merged static mesh. */
  geo(mat, g, x, y, z, color, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    if (g.index) g = g.toNonIndexed(); else g = g.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz)));
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    C.set(color); for (let i = 0; i < n; i++) { col[i * 3] = C.r; col[i * 3 + 1] = C.g; col[i * 3 + 2] = C.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (mat === 'pcb') { // board texture is laid out in world space
      const p = g.attributes.position, nn = g.attributes.normal, uv = g.attributes.uv, k = 1 / 13;
      for (let i = 0; i < n; i += 3) {
        const ax = Math.abs(nn.getX(i) + nn.getX(i + 1) + nn.getX(i + 2)), ay = Math.abs(nn.getY(i) + nn.getY(i + 1) + nn.getY(i + 2)), az = Math.abs(nn.getZ(i) + nn.getZ(i + 1) + nn.getZ(i + 2));
        for (let j = i; j < i + 3; j++) {
          if (ay >= ax && ay >= az) uv.setXY(j, p.getX(j) * k, -p.getZ(j) * k);
          else if (ax > az) uv.setXY(j, p.getZ(j) * k, p.getY(j) * k); else uv.setXY(j, p.getX(j) * k, p.getY(j) * k);
        }
      }
    }
    if (this.land) { g.computeBoundingBox(); const a = g.boundingBox.min, b = g.boundingBox.max; this.foot.push(a.x, b.x, a.y, b.y, a.z, b.z); }
    const key = mat + '|' + Math.floor(x / CH) + '|' + Math.floor(z / CH);
    if (!this.buckets.has(key)) this.buckets.set(key, []);
    this.buckets.get(key).push(g);
  }
  finish(shadow = true) {
    for (const [key, list] of this.buckets) {
      const mat = key.split('|')[0], m = new THREE.Mesh(mergeGeometries(list), this.mats[mat]);
      m.castShadow = shadow && mat !== 'glow' && mat !== 'glass'; m.receiveShadow = mat !== 'glow' && mat !== 'glass';
      if (mat === 'glass') m.renderOrder = 3;
      m.matrixAutoUpdate = false; this.group.add(m); list.forEach((g) => g.dispose());
    }
    this.buckets.clear();
    return this.group;
  }
  rbox(mat, x, y, z, w, h, d, color, r = 0.12, ry = 0, rx = 0, rz = 0) {
    this.geo(mat, new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), x, y, z, color, rx, ry, rz);
  }
  cyl(mat, x, y, z, r, h, color, seg = 24, r2 = r, rx = 0, ry = 0, rz = 0) { this.geo(mat, new THREE.CylinderGeometry(r2, r, h, seg), x, y, z, color, rx, ry, rz); }
  solidBox(x, y, z, w, h, d, o = {}) { return this.phys.add(new Collider('box', x, y, z, { w, h, d, ...o })); }
  solidCyl(x, y, z, r, h, o = {}) { return this.phys.add(new Collider('cyl', x, y, z, { r, h, ...o })); }

  /** A board you can stand on. `y` is the height of its top surface. */
  plat(x, y, z, w, d, o = {}) {
    const h = o.h || 1.4, yaw = o.yaw || 0, c = o.color || this.T.board;
    const skirt = Math.min(h, 0.5);
    this.rbox('pcb', x, y - skirt / 2, z, w, skirt, d, c, 0.14, yaw);
    if (h > 0.6) {
      this.rbox('matte', x, y - skirt - 0.12, z, w - 0.25, 0.3, d - 0.25, this.T.layer, 0.05, yaw);
      this.rbox('matte', x, y - skirt - 0.2 - (h - skirt) / 2, z, w - 0.5, h - skirt, d - 0.5, o.under || this.T.under, 0.16, yaw);
    }
    if (!o.bare) this.hang(x, y - h, z, w, d, yaw);
    return this.solidBox(x, y - h / 2, z, w, h, d, { yaw, noCam: o.noCam });
  }
  /** Round board. */
  disc(x, y, z, r, o = {}) { (this.floors ||= []).push({ x, y, z, r: r + 0.25 });
    const h = o.h || 1.4, seg = o.seg || 48;
    this.cyl('pcb', x, y - 0.25, z, r, 0.5, o.color || this.T.board, seg);
    this.cyl('matte', x, y - 0.62, z, r - 0.12, 0.3, this.T.layer, seg);
    this.cyl('matte', x, y - 0.7 - (h - 0.5) / 2, z, (r - 0.4) * 0.92, h - 0.5, o.under || this.T.under, seg, r - 0.3);
    if (!o.bare) this.hang(x, y - h, z, r * 1.2, r * 1.2, 0);
    return this.solidCyl(x, y - h / 2, z, r, h);
  }
  /** Parts hanging under a floating board, so it looks soldered from both sides. */
  hang(x, y, z, w, d, yaw) {
    const n = Math.min(9, Math.ceil(w * d / 26)), R = this.R, c = Math.cos(yaw), s = Math.sin(yaw);
    for (let i = 0; i < n; i++) {
      const a = (R() - 0.5) * w * 0.7, b = (R() - 0.5) * d * 0.7, px = x + a * c + b * s, pz = z - a * s + b * c, k = 0.5 + R() * 1.3, l = 1 + R() * 3.4;
      if (R() < 0.55) this.cyl('plastic', px, y - l / 2 + 0.2, pz, k * 0.75, l, this.T.parts[R() * this.T.parts.length | 0], 12);
      else this.rbox('matte', px, y - l * 0.3 + 0.2, pz, k * 2.4, l * 0.7, k * 1.8, this.T.under, 0.1, yaw);
    }
  }
  /** Sloped ribbon cable between two edge points. */
  ramp(x1, y1, z1, x2, y2, z2, width = 4, o = {}) {
    const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1, flat = Math.hypot(dx, dz), len = Math.hypot(flat, dy), yaw = Math.atan2(dx, dz), pitch = -Math.atan2(dy, flat), t = 0.4;
    const nx = -Math.sin(yaw) * Math.sin(-pitch), ny = Math.cos(pitch), nz = -Math.cos(yaw) * Math.sin(-pitch);
    const cx = (x1 + x2) / 2 - nx * t / 2, cy = (y1 + y2) / 2 - ny * t / 2, cz = (z1 + z2) / 2 - nz * t / 2;
    const n = Math.round(width / 0.5), pal = o.pal || this.T.ribbon;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n * width - width / 2;
      this.geo('plastic', new THREE.CylinderGeometry(0.28, 0.28, len + 0.3, 6), cx + Math.cos(yaw) * u, cy + 0.0, cz - Math.sin(yaw) * u, pal[i % pal.length], pitch + Math.PI / 2, yaw, 0, 1, 1, 0.75);
    }
    return this.solidBox(cx, cy, cz, width, t, len + 0.3, { yaw, pitch });
  }
  wall(x, y, z, w, h, d, o = {}) { // y = base
    const mat = o.mat || 'matte';
    if (o.grip) { // copper fins: the only walls you can wall-jump on
      this.rbox('metal', x, y + h / 2, z, w * 0.86, h, d * 0.86, '#7a3d1c', 0.08, o.yaw || 0);
      const n = Math.round(h / 0.6);
      for (let i = 0; i <= n; i++) this.rbox('metal', x, y + 0.15 + i * (h - 0.3) / n, z, w, 0.2, d, '#e08a45', 0.06, o.yaw || 0);
    } else this.rbox(mat, x, y + h / 2, z, w, h, d, o.color || this.T.under, o.r ?? 0.2, o.yaw || 0);
    return this.solidBox(x, y + h / 2, z, w, h, d, { yaw: o.yaw || 0, grip: o.grip });
  }

  // ---- scenery: every "plant" and "rock" here is an electronic part ----
  capTree(x, y, z, s = 1, col) { // capacitor tree
    const R = this.R, c = col || this.T.leaf[R() * this.T.leaf.length | 0];
    this.cyl('metal', x, y + 1.1 * s, z, 0.13 * s, 2.2 * s, '#b9b4a6', 8);
    const tiers = 2 + (R() * 2 | 0);
    for (let i = 0; i < tiers; i++) {
      const r = (1.35 - i * 0.33) * s, yy = y + (2.2 + i * 1.05) * s;
      this.cyl('plastic', x, yy + 0.4 * s, z, r, 0.85 * s, c, 18, r * 0.94);
      this.cyl('metal', x, yy + 0.84 * s, z, r * 0.8, 0.07 * s, '#dfe3e6', 18);
      this.cyl('plastic', x, yy + 0.12 * s, z, r * 1.03, 0.14 * s, '#f4efe1', 18);
    }
    this.solidCyl(x, y + 1.1 * s, z, 0.35 * s, 2.2 * s, { noCam: true });
  }
  led(x, y, z, c, s = 1) {
    this.cyl('metal', x - 0.06 * s, y + 0.3 * s, z, 0.022 * s, 0.6 * s, '#cfd3d6', 4); this.cyl('metal', x + 0.06 * s, y + 0.3 * s, z, 0.022 * s, 0.6 * s, '#cfd3d6', 4);
    this.geo('glow', new THREE.SphereGeometry(0.17 * s, 10, 6, 0, TAU, 0, Math.PI / 2), x, y + 0.74 * s, z, c);
    this.cyl('glow', x, y + 0.66 * s, z, 0.17 * s, 0.18 * s, c, 10);
  }
  ledBed(x, y, z, r, n = 9) { const R = this.R; for (let i = 0; i < n; i++) { const a = R() * TAU, k = Math.sqrt(R()) * r; this.led(x + Math.cos(a) * k, y, z + Math.sin(a) * k, this.T.leds[R() * this.T.leds.length | 0], 0.7 + R() * 0.8); } }
  resistor(x, y, z, s = 1, yaw = 0, bands = ['#c0392b', '#2b2b2b', '#e0a526']) {
    const c = Math.cos(yaw), k = Math.sin(yaw);
    this.geo('plastic', new THREE.CapsuleGeometry(0.42 * s, 1.5 * s, 5, 12), x, y + 0.6 * s, z, '#e3c9a0', 0, yaw, Math.PI / 2);
    bands.forEach((b, i) => { const u = (-0.5 + i * 0.45) * s; this.cyl('plastic', x + u * c, y + 0.6 * s, z - u * k, 0.44 * s, 0.2 * s, b, 12, 0.44 * s, 0, yaw, Math.PI / 2); });
    for (const q of [-1, 1]) this.cyl('metal', x + q * 1.45 * s * c, y + 0.3 * s, z - q * 1.45 * s * k, 0.06 * s, 0.7 * s, '#cfd3d6', 6);
    this.solidBox(x, y + 0.55 * s, z, 2.3 * s, 1.05 * s, 0.8 * s, { yaw, noCam: true });
  }
  chip(x, y, z, w, h, d, yaw = 0, o = {}) { // microchip block with legs
    const c = Math.cos(yaw), s = Math.sin(yaw);
    this.rbox('matte', x, y + h / 2 + 0.1, z, w, h, d, o.color || '#23262d', 0.1, yaw);
    this.cyl('matte', x - (w * 0.32) * c + 0 * s, y + h + 0.11, z + (w * 0.32) * s, 0.2, 0.03, '#4a4f5a', 14);
    const n = Math.max(2, Math.round(w / 0.9));
    for (let i = 0; i < n; i++) for (const q of [-1, 1]) {
      const u = (i + 0.5) / n * w - w / 2, v = q * (d / 2 + 0.16);
      this.rbox('metal', x + u * c + v * s, y + h * 0.28, z - u * s + v * c, 0.26, h * 0.56, 0.34, '#d6dadd', 0.03, yaw);
    }
    return this.solidBox(x, y + (h + 0.1) / 2, z, w, h + 0.1, d, { yaw });
  }
  battery(x, y, z, r, h, c1 = '#f2a93b', c2 = '#23262d') {
    this.cyl('plastic', x, y + h * 0.36, z, r, h * 0.72, c2, 22); this.cyl('plastic', x, y + h * 0.86, z, r, h * 0.28, c1, 22);
    this.cyl('metal', x, y + h + 0.03, z, r * 0.95, 0.08, '#e4e7e9', 22); this.cyl('metal', x, y + h + r * 0.13, z, r * 0.36, r * 0.25, '#e4e7e9', 14);
    return this.solidCyl(x, y + h / 2, z, r, h);
  }
  heatsink(x, y, z, w, h, d, yaw = 0, c = '#8f98a3') {
    this.rbox('metal', x, y + 0.4, z, w, 0.8, d, c, 0.06, yaw);
    const n = Math.round(w / 0.8), cc = Math.cos(yaw), s = Math.sin(yaw);
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * w - w / 2; this.rbox('metal', x + u * cc, y + h / 2, z - u * s, 0.3, h, d, c, 0.05, yaw); }
    return this.solidBox(x, y + h / 2, z, w, h, d, { yaw });
  }
  antenna(x, y, z, h, c = '#ff5a4d') {
    for (let i = 0; i < 4; i++) this.cyl('metal', x, y + h * (0.125 + i * 0.25), z, 0.2 - i * 0.045, h * 0.25, '#c9ced2', 8);
    this.geo('glow', new THREE.SphereGeometry(0.24, 12, 8), x, y + h + 0.15, z, c);
  }
  speaker(x, y, z, s, yaw = 0, col = '#3a3f4b', cone = '#e9b44c') {
    this.rbox('plastic', x, y + 1.6 * s, z, 2.1 * s, 3.2 * s, 1.7 * s, col, 0.18 * s, yaw);
    const f = 0.86 * s, fx = Math.sin(yaw) * f, fz = Math.cos(yaw) * f;
    for (const [yy, r] of [[1.05, 0.78], [2.45, 0.45]]) {
      this.cyl('metal', x + fx, y + yy * s, z + fz, r * s, 0.1 * s, '#c9ced2', 22, r * s, Math.PI / 2, yaw);
      this.cyl('matte', x + fx * 1.06, y + yy * s, z + fz * 1.06, r * 0.84 * s, 0.1 * s, cone, 22, r * 0.84 * s, Math.PI / 2, yaw);
      this.geo('matte', new THREE.SphereGeometry(r * 0.32 * s, 12, 8), x + fx * 1.08, y + yy * s, z + fz * 1.08, '#23262d');
    }
    return this.solidBox(x, y + 1.6 * s, z, 2.1 * s, 3.2 * s, 1.7 * s, { yaw });
  }
  house(x, y, z, w, h, d, yaw, c, roof) { // a chip-package home with lit windows
    this.rbox('plastic', x, y + h / 2, z, w, h, d, c, 0.2, yaw); this.rbox('plastic', x, y + h + 0.25, z, w + 0.7, 0.5, d + 0.7, roof, 0.18, yaw);
    this.rbox('metal', x, y + h + 0.75, z, w * 0.5, 0.5, d * 0.5, '#d6dadd', 0.1, yaw);
    this.rbox('plastic', x, y + 0.35, z, w + 0.12, 0.7, d + 0.12, roof, 0.1, yaw);
    const cc = Math.cos(yaw), s = Math.sin(yaw), at = (u, v) => [x + u * cc + v * s, z - u * s + v * cc];
    let q = at(0, d / 2 + 0.03); this.rbox('plastic', q[0], y + 1.1, q[1], 1.7, 2.3, 0.18, '#fff6e0', 0.09, yaw); this.rbox('matte', q[0], y + 1, q[1], 1.3, 2, 0.26, '#2b3040', 0.07, yaw);
    for (const u of [-w * 0.33, w * 0.33]) { q = at(u, d / 2 + 0.03); this.rbox('glow', q[0], y + h * 0.6, q[1], 0.9, 0.9, 0.12, '#ffe2a0', 0.06, yaw); }
    return this.solidBox(x, y + (h + 1) / 2, z, w, h + 1, d, { yaw });
  }
  tv(x, y, z, s, yaw, screen = '#7fe3e0') { // giant TV used as distant scenery
    const f = 0.55 * s * 2;
    this.rbox('plastic', x, y, z, 5 * s, 4 * s, 3.4 * s, '#b06a3b', 0.4 * s, yaw);
    this.rbox('glow', x + Math.sin(yaw) * 1.68 * s, y + 0.1 * s, z + Math.cos(yaw) * 1.68 * s, 3.5 * s, 2.7 * s, 0.2 * s, screen, 0.3 * s, yaw);
    for (const q of [-1, 1]) this.cyl('metal', x + q * 0.8 * s * Math.cos(yaw), y + 3 * s, z - q * 0.8 * s * Math.sin(yaw), 0.06 * s, 2.6 * s, '#d6dadd', 6, 0.06 * s, 0, yaw, -q * 0.5);
    void f;
  }
  cable(pts, r = 0.12, color = '#23262d', mat = 'plastic', seg = 0) {
    const cu = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)));
    this.geo(mat, new THREE.TubeGeometry(cu, seg || pts.length * 8, r, 6), 0, 0, 0, color);
    return cu;
  }
  gear(x, y, z, r, t, color = '#d9a441', rx = 0, ry = 0, rz = 0) { this.geo('metal', gearGeo(r, t), x, y, z, color, rx, ry, rz); }
  // ---- Ferro Canyon: magnets, compasses, iron rock ----
  horseshoe(x, y, z, r, yaw = 0, up = true) { // arch-sized magnet
    const c = Math.cos(yaw), s = Math.sin(yaw), t = r * 0.3; this.geo('plastic', new THREE.TorusGeometry(r, t, 12, 26, Math.PI), x, y + (up ? r * 0.9 : 0), z, '#d8332c', 0, yaw, 0);
    for (const q of [-1, 1]) { this.cyl('plastic', x + q * r * c, y + r * 0.62, z - q * r * s, t, r * 0.56, '#d8332c', 18); this.cyl('metal', x + q * r * c, y + r * 0.17, z - q * r * s, t * 1.03, r * 0.34, '#eceff1', 18); this.solidCyl(x + q * r * c, y + r * 0.5, z - q * r * s, t, r); }
  }
  mesa(x, y, z, r, h, c = this.T.under) { // layered iron rock
    const R = this.R; let yy = y; const n = 4 + (R() * 3 | 0); for (let i = 0; i < n; i++) { const hh = h / n, k = r * (1 - i * 0.07 + (R() - 0.5) * 0.1); this.cyl('matte', x, yy + hh / 2, z, k, hh + 0.05, i % 2 ? c : this.T.layer, 9, k * 0.95, 0, R() * 3); yy += hh; } this.solidCyl(x, y + h / 2, z, r * 0.95, h);
  }
  ironRock(x, y, z, s) { const R = this.R; for (let i = 0; i < 3; i++) this.geo('matte', new THREE.DodecahedronGeometry(s * (0.9 - i * 0.22)), x + (R() - 0.5) * s, y + s * 0.35, z + (R() - 0.5) * s, i ? this.T.layer : this.T.under, R() * 3, R() * 3); this.solidCyl(x, y + s * 0.5, z, s * 0.8, s, { noCam: true }); }
  filings(x, y, z, r, n = 14) { const R = this.R; for (let i = 0; i < n; i++) { const a = R() * TAU, k = Math.sqrt(R()) * r, h = 0.35 + R() * 0.8; this.geo('metal', new THREE.ConeGeometry(0.06, h, 5), x + Math.cos(a) * k, y + h / 2, z + Math.sin(a) * k, '#4a4442', Math.sin(a) * k / r * 0.5, 0, -Math.cos(a) * k / r * 0.5); } }
  // ---- Litmus Lagoon: glassware and molecules ----
  boltCactus(x, y, z, s = 1) { // a cactus of threaded rod, with hexagon nuts for flowers
    const R = this.R, c = ['#5f8f6a', '#4f7f78', '#7a9a58'][R() * 3 | 0], H = 2.6 * s, r = 0.3 * s; const rod = (px, py, pz, h, k) => { this.cyl('metal', px, py + h / 2, pz, k, h, c, 14); for (let i = 1; i * 0.24 * s < h; i++) this.cyl('metal', px, py + i * 0.24 * s, pz, k * 1.16, 0.07 * s, '#8fb58f', 14); this.cyl('metal', px, py + h + 0.09 * s, pz, k * 1.5, 0.2 * s, '#e8b04a', 6); };
    rod(x, y - 0.2, z, H, r); const a = R() * TAU; for (const [q, hy, h] of [[1, 0.9, 1], [-1, 1.35, 0.7]]) { const dx = Math.sin(a) * q, dz = Math.cos(a) * q, L = 0.72 * s; this.geo('metal', new THREE.CylinderGeometry(r * 0.62, r * 0.62, L, 12), x + dx * L * 0.5, y + hy * s, z + dz * L * 0.5, c, 0, a + Math.PI / 2, Math.PI / 2); rod(x + dx * L, y + hy * s - r * 0.6, z + dz * L, h * s, r * 0.62); } this.solidCyl(x, y + H / 2, z, r * 1.1, H, { noCam: true });
  }
  crystals(x, y, z, s = 1, cols = ['#ff9ac8', '#9fe3ff', '#c9b0ff', '#a8f0c0']) { // salt crystals: a cluster of leaning prisms
    const R = this.R; for (let i = 0; i < 5; i++) { const a = i ? i / 4 * TAU + R() : 0, k = i ? 0.55 * s : 0, h = (i ? 0.8 + R() * 0.8 : 2) * s, t = i ? 0.45 : 0.08, g = new THREE.CylinderGeometry(0.2 * s, 0.26 * s, h, 6); g.translate(0, h / 2, 0); this.geo('plastic', g, x + Math.sin(a) * k * 0.6, y - 0.1, z + Math.cos(a) * k * 0.6, cols[(i + (R() * 9 | 0)) % cols.length], Math.cos(a) * t, 0, -Math.sin(a) * t); const c = new THREE.ConeGeometry(0.2 * s, 0.3 * s, 6); c.translate(0, h + 0.15 * s, 0); this.geo('plastic', c, x + Math.sin(a) * k * 0.6, y - 0.1, z + Math.cos(a) * k * 0.6, '#ffffff', Math.cos(a) * t, 0, -Math.sin(a) * t); } this.solidCyl(x, y + 0.7 * s, z, 0.5 * s, 1.5 * s, { noCam: true });
  }
  paperTree(x, y, z, s = 1) { // folded paper cones on a pencil trunk
    const R = this.R, c = this.T.parts[R() * this.T.parts.length | 0], pale = R() < 0.35, col = new THREE.Color(pale ? '#fff6e0' : c), a = R() * 3; this.cyl('matte', x, y + 0.7 * s, z, 0.17 * s, 1.6 * s, '#f2b632', 6); for (let i = 0; i < 3; i++) { const r = (1.35 - i * 0.33) * s, h = 1.35 * s; this.geo('matte', new THREE.ConeGeometry(r, h, 7, 1), x, y + (1.7 + i * 0.78) * s, z, '#' + col.clone().offsetHSL(0, 0, i * 0.045 - 0.04).getHexString(), 0, a + i * 0.45, 0); } this.solidCyl(x, y + 1.4 * s, z, 0.4 * s, 2.8 * s, { noCam: true });
  }
  beakerTree(x, y, z, s = 1, c) {
    const R = this.R; c = c || this.T.leds[R() * this.T.leds.length | 0]; const k = R();
    if (k < 0.5) { this.geo('glass', new THREE.SphereGeometry(1.15 * s, 20, 14), x, y + 1.1 * s, z, '#dff6ff'); this.geo('plastic', new THREE.SphereGeometry(1.05 * s, 20, 10, 0, TAU, Math.PI * 0.5, Math.PI * 0.5), x, y + 1.1 * s, z, c); this.cyl('plastic', x, y + 1.1 * s, z, 1.05 * s, 0.03, c, 20); this.cyl('glass', x, y + 2.9 * s, z, 0.34 * s, 1.7 * s, '#dff6ff', 14); this.cyl('matte', x, y + 3.85 * s, z, 0.38 * s, 0.4 * s, '#b88952', 12); }
    else { this.cyl('glass', x, y + 1.3 * s, z, 1.25 * s, 2.6 * s, '#dff6ff', 22, 0.3 * s); this.cyl('plastic', x, y + 0.7 * s, z, 1.18 * s, 1.3 * s, c, 22, 0.74 * s); this.cyl('glass', x, y + 3.1 * s, z, 0.3 * s, 1.1 * s, '#dff6ff', 14); this.geo('glow', new THREE.SphereGeometry(0.16 * s, 8, 6), x + 0.3 * s, y + 1.7 * s, z, '#ffffff'); }
    this.solidCyl(x, y + 1.2 * s, z, 0.95 * s, 2.4 * s, { noCam: true });
  }
  testTube(x, y, z, r, h, c) { this.cyl('glass', x, y + h / 2, z, r, h, '#dff6ff', 20); this.cyl('plastic', x, y + h * 0.32, z, r * 0.9, h * 0.64, c, 20); this.cyl('glow', x, y + h * 0.645, z, r * 0.9, 0.05, '#ffffff', 20); this.solidCyl(x, y + h / 2, z, r, h); }
  /** Ball-and-stick model with true bond angles. */
  molecule(x, y, z, s, kind = 'water') {
    const A = { O: ['#e5383b', 0.62], H: ['#f8f9fa', 0.4], C: ['#343a40', 0.62] }, d = kind === 'water' ? [['O', 0, 0], ['H', 0.79, 0.61], ['H', -0.79, 0.61]] : kind === 'co2' ? [['C', 0, 0], ['O', 1.15, 0], ['O', -1.15, 0]] : [['C', 0, 0], ['H', 0, 1.05], ['H', 0.99, -0.35], ['H', -0.5, -0.45], ['H', -0.6, -0.1]];
    d.forEach(([e, px, py], i) => { const zz = kind === 'methane' && i > 2 ? (i === 3 ? 0.85 : -0.85) : 0; this.geo('plastic', new THREE.SphereGeometry(A[e][1] * s, 18, 14), x + px * s * 1.35, y + py * s * 1.35, z + zz * s, A[e][0]); if (i) { const a = V(px * 1.35, py * 1.35, zz).multiplyScalar(s), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), a.clone().normalize()), eu = new THREE.Euler().setFromQuaternion(q, 'YXZ'); this.geo('metal', new THREE.CylinderGeometry(0.12 * s, 0.12 * s, a.length(), 8), x + a.x / 2, y + a.y / 2, z + a.z / 2, '#ced4da', eu.x, eu.y, eu.z); } });
  }
  // ---- Blueprint Heights: stationery, wood and paper ----
  pencil(x, y, z, h, c, rx = 0, rz = 0) { const r = h * 0.075, up = V(0, 1, 0).applyEuler(new THREE.Euler(rx, 0, rz, 'YXZ')), at = (t) => [x + up.x * t * h, y + up.y * t * h, z + up.z * t * h]; const put = (m, g, t, col) => { const p = at(t); this.geo(m, g, p[0], p[1], p[2], col, rx, 0, rz); };
    put('plastic', new THREE.CylinderGeometry(r, r, h * 0.72, 6), 0.46, c); put('matte', new THREE.CylinderGeometry(r * 0.3, r, h * 0.12, 6), 0.88, '#e8c99a'); put('matte', new THREE.CylinderGeometry(0.01, r * 0.3, h * 0.05, 6), 0.965, '#2b2f3a'); put('metal', new THREE.CylinderGeometry(r * 1.05, r * 1.05, h * 0.05, 14), 0.075, '#d6dadd'); put('matte', new THREE.CylinderGeometry(r, r, h * 0.05, 14), 0.025, '#f28aa0'); if (!rx && !rz) this.solidCyl(x, y + h / 2, z, r, h, { noCam: true }); }
  block(x, y, z, s, c, yaw = 0) { this.rbox('matte', x, y + s / 2, z, s, s, s, '#e3bd86', 0.12 * s, yaw); for (const [rx, ry] of [[0, 0], [0, 1.571], [0, 3.1416], [0, 4.712]]) { const a = yaw + ry; this.rbox('plastic', x + Math.sin(a) * s * 0.5, y + s / 2, z + Math.cos(a) * s * 0.5, s * 0.62, s * 0.62, 0.06, c, 0.03, a, rx); } return this.solidBox(x, y + s / 2, z, s, s, s, { yaw }); }
  bookStack(x, y, z, n, s, yaw = 0) { const cols = ['#c8553d', '#2a6f97', '#e9b44c', '#588157', '#7b4b94']; let yy = y; for (let i = 0; i < n; i++) { const h = (0.5 + this.R() * 0.35) * s, w = (3 + this.R()) * s, d = (2.2 + this.R() * 0.6) * s, a = yaw + (this.R() - 0.5) * 0.5; this.rbox('plastic', x, yy + h / 2, z, w, h, d, cols[(i + n) % 5], 0.08, a); this.rbox('matte', x + Math.sin(a) * 0.1, yy + h / 2, z + Math.cos(a) * 0.1, w * 0.95, h * 0.72, d, '#fbf3df', 0.03, a); this.solidBox(x, yy + h / 2, z, w, h, d, { yaw: a }); yy += h; } return yy; }
  ruler(x, y, z, w, d, yaw = 0) { this.rbox('plastic', x, y - 0.15, z, w, 0.3, d, '#f4c95d', 0.06, yaw); const n = Math.floor(d / 0.5), c = Math.cos(yaw), s = Math.sin(yaw); for (let i = 1; i < n; i++) { const v = i * 0.5 - d / 2, l = i % 10 === 0 ? 0.42 : i % 5 === 0 ? 0.3 : 0.17, u = -w / 2 + w * l / 2; this.rbox('matte', x + u * c + v * s, y + 0.008, z - u * s + v * c, w * l, 0.02, 0.06, '#3b2f1d', 0.005, yaw); } return this.solidBox(x, y - 0.15, z, w, 0.3, d, { yaw }); }
  /** Big silhouettes in the mist. */
  skyline(cx, cz, r0, r1, n, base) {
    const R = this.R;
    for (let i = 0; i < n; i++) {
      const a = (i + R() * 0.7) / n * TAU, r = r0 + R() * (r1 - r0), x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r, k = R(), s = 3 + R() * 4, yaw = a + Math.PI + (R() - 0.5) * 0.5;
      if (this.T.kind === 'field') { if (k < 0.7) this.mesa(x, base, z, s * 2.2, s * (3 + R() * 4)); else this.horseshoe(x, base + s * 2, z, s * 1.8, yaw); }
      else if (this.T.kind === 'periodic') { if (k < 0.55) this.testTube(x, base, z, s * 1.2, s * (4 + R() * 4), this.T.leds[i % this.T.leds.length]); else if (k < 0.8) this.molecule(x, base + s * 4, z, s, ['water', 'co2', 'methane'][i % 3]); else this.beakerTree(x, base, z, s * 2.2); }
      else if (this.T.kind === 'blueprint') { if (k < 0.45) this.pencil(x, base, z, s * (6 + R() * 5), this.T.parts[i % this.T.parts.length]); else if (k < 0.7) this.bookStack(x, base, z, 8, s * 0.9, yaw); else if (k < 0.88) this.gear(x, base + s * 3, z, s * 2.2, s * 0.6, '#d9a441', Math.PI / 2, yaw); else this.block(x, base + s, z, s * 2.6, this.T.parts[i % this.T.parts.length], yaw); }
      else if (k < 0.22) this.tv(x, base + 10 + R() * 12, z, s * 0.75, yaw, this.T.leds[i % this.T.leds.length]);
      else if (k < 0.45) { this.cyl('plastic', x, base + s * 3, z, s * 1.1, s * 7, this.T.parts[i % this.T.parts.length], 18); this.cyl('metal', x, base + s * 6.6, z, s, 0.6, '#d6dadd', 18); }
      else if (k < 0.62) this.speaker(x, base, z, s * 1.5, yaw, this.T.under, this.T.parts[i % this.T.parts.length]);
      else if (k < 0.82) { this.rbox('matte', x, base + s * 2.4, z, s * 3, s * 5.5, s * 2.4, this.T.under, 0.3, yaw); for (let j = 0; j < 7; j++) { const u = (R() - 0.5) * s * 2.3; this.rbox('glow', x + Math.sin(yaw) * s * 1.22 + Math.cos(yaw) * u, base + s * (1 + R() * 3.7), z + Math.cos(yaw) * s * 1.22 - Math.sin(yaw) * u, 0.55, 0.55, 0.2, this.T.leds[j % this.T.leds.length], 0.05, yaw); } }
      else this.antenna(x, base, z, s * 7, this.T.leds[i % this.T.leds.length]);
    }
  }
}

const gc = new Map();
/** Involute-looking spur gear lying flat (axis = Y). */
export function gearGeo(r, t, hole = 0.22) {
  const k = r + '|' + t + '|' + hole; if (gc.has(k)) return gc.get(k);
  const teeth = Math.max(8, Math.round(r * 5)), sh = new THREE.Shape(), a = TAU / teeth, ri = r * 0.95 - 0.12, ro = r + 0.16;
  for (let i = 0; i < teeth; i++) { const b = i * a; for (const [f, q] of [[0, ri], [0.28, ri], [0.4, ro], [0.72, ro], [0.84, ri]]) { const px = Math.cos(b + f * a) * q, py = Math.sin(b + f * a) * q; i || f ? sh.lineTo(px, py) : sh.moveTo(px, py); } }
  if (hole) {
    const h = new THREE.Path(); h.absarc(0, 0, r * hole * 0.6, 0, TAU, true); sh.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1, curveSegments: 16 });
  g.translate(0, 0, -t / 2); g.rotateX(-Math.PI / 2); gc.set(k, g); return g;
}
