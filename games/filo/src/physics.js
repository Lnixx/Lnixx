import { THREE, V, clamp } from './util.js';

const _q = new THREE.Quaternion(), _e = new THREE.Euler();

/** A solid shape: an oriented box or an upright cylinder. */
export class Collider {
  constructor(type, x, y, z, o = {}) {
    this.type = type;
    this.c = V(x, y, z);
    this.yaw = o.yaw || 0; this.pitch = o.pitch || 0; this.roll = o.roll || 0;
    this.h = V((o.w || 1) / 2, (o.h || 1) / 2, (o.d || 1) / 2);
    this.r = o.r || 1;
    this.ux = V(1, 0, 0); this.uy = V(0, 1, 0); this.uz = V(0, 0, 1);
    this.grip = !!o.grip;           // ribbed wall that allows wall jumps
    this.dynamic = !!o.dynamic;
    this.solid = true;
    this.noCam = !!o.noCam; this.camOnly = !!o.camOnly; // camOnly: stops the camera, not Zeebaq
    this.owner = o.owner || null;
    this.onStand = null;
    this.delta = { x: 0, y: 0, z: 0, yaw: 0 };
    this.stamp = 0;
    this.orient();
  }
  orient() {
    if (this.type === 'box') {
      _q.setFromEuler(_e.set(this.pitch, this.yaw, this.roll, 'YXZ'));
      this.ux.set(1, 0, 0).applyQuaternion(_q);
      this.uy.set(0, 1, 0).applyQuaternion(_q);
      this.uz.set(0, 0, 1).applyQuaternion(_q);
      this.upright = this.uy.y > 0.9999;
      const h = this.h;
      this.ex = Math.abs(this.ux.x) * h.x + Math.abs(this.uy.x) * h.y + Math.abs(this.uz.x) * h.z;
      this.ey = Math.abs(this.ux.y) * h.x + Math.abs(this.uy.y) * h.y + Math.abs(this.uz.y) * h.z;
      this.ez = Math.abs(this.ux.z) * h.x + Math.abs(this.uy.z) * h.y + Math.abs(this.uz.z) * h.z;
    } else { this.upright = true; this.ex = this.ez = this.r; this.ey = this.h.y; }
  }
  /** Moves a dynamic collider and remembers the step so riders are carried. */
  pose(x, y, z, yaw = this.yaw) {
    const d = this.delta;
    d.x += x - this.c.x; d.y += y - this.c.y; d.z += z - this.c.z; d.yaw += yaw - this.yaw;
    this.c.set(x, y, z);
    if (yaw !== this.yaw) { this.yaw = yaw; this.orient(); }
  }
  teleport(x, y, z) { this.c.set(x, y, z); }
  get top() { return this.c.y + this.ey; }
}

export class Physics {
  constructor() { this.land = null; this.cell = 8; this.grid = new Map(); this.dyn = []; this.stamp = 1; this.count = 0; }
  add(c) {
    this.count++;
    if (c.dynamic) { this.dyn.push(c); return c; }
    const s = this.cell;
    for (let i = Math.floor((c.c.x - c.ex) / s); i <= Math.floor((c.c.x + c.ex) / s); i++)
      for (let j = Math.floor((c.c.z - c.ez) / s); j <= Math.floor((c.c.z + c.ez) / s); j++) {
        const k = i * 4096 + j;
        let a = this.grid.get(k);
        if (!a) this.grid.set(k, (a = []));
        a.push(c);
      }
    return c;
  }
  remove(c) {
    const i = this.dyn.indexOf(c);
    if (i >= 0) this.dyn.splice(i, 1);
    c.solid = false;
  }
  beginFrame() { for (const c of this.dyn) { const d = c.delta; d.x = d.y = d.z = d.yaw = 0; } }

  near(x, z, r, out) {
    out.length = 0;
    const s = this.cell, st = ++this.stamp;
    for (let i = Math.floor((x - r) / s); i <= Math.floor((x + r) / s); i++)
      for (let j = Math.floor((z - r) / s); j <= Math.floor((z + r) / s); j++) {
        const a = this.grid.get(i * 4096 + j);
        if (a) for (const c of a) if (c.stamp !== st && c.solid) { c.stamp = st; out.push(c); }
      }
    for (const c of this.dyn)
      if (c.solid && Math.abs(c.c.x - x) < c.ex + r && Math.abs(c.c.z - z) < c.ez + r) out.push(c);
    return out;
  }

  /** Highest surface under (x,z) between y0 (start) and y1 (end). */
  ground(x, z, y0, y1, skip) {
    let best = null, by = y1;
    for (const c of this.near(x, z, 0.01, this._g || (this._g = []))) { if (c.camOnly) continue;
      if (c === skip || c.c.y - c.ey > y0 || c.c.y + c.ey < by) continue;
      if (c.type === 'cyl') {
        const dx = x - c.c.x, dz = z - c.c.z, top = c.c.y + c.h.y;
        if (dx * dx + dz * dz <= c.r * c.r && top <= y0 && top >= by) { by = top; best = { y: top, n: UP, c }; }
      } else {
        const hit = rayBox(c, x, y0, z, 0, -1, 0, y0 - by + 0.001);
        if (hit && hit.t >= 0) { by = y0 - hit.t; best = { y: by, n: hit.n.clone(), c }; }
      }
    }
    if (this.land) { const y = this.land.h(x, z); if (y <= y0 && y >= by) best = { y, n: this.land.n(x, z), c: this.land.col }; }
    return best;
  }
  /** Lowest underside above (x,z) between y0 and y1, or null. */
  ceiling(x, z, y0, y1) {
    let by = null;
    for (const c of this.near(x, z, 0.01, this._c || (this._c = []))) { if (c.camOnly) continue;
      if (c.c.y - c.ey > y1 || c.c.y + c.ey < y0) continue;
      if (c.type === 'cyl') {
        const dx = x - c.c.x, dz = z - c.c.z, bot = c.c.y - c.h.y;
        if (dx * dx + dz * dz <= c.r * c.r && bot >= y0 && bot <= y1 && (by === null || bot < by)) by = bot;
      } else {
        const hit = rayBox(c, x, y0, z, 0, 1, 0, y1 - y0);
        if (hit && hit.t >= 0 && (by === null || y0 + hit.t < by)) by = y0 + hit.t;
      }
    }
    return by;
  }
  /** Pushes an upright body out of walls. Returns the last wall touched. */
  walls(p, r, y0, y1, skip) {
    let touch = null;
    for (let it = 0; it < 2; it++) {
      let any = false;
      for (const c of this.near(p.x, p.z, r + 0.05, this._w || (this._w = []))) { if (c.camOnly) continue;
        if (c === skip || c.c.y + c.ey <= y0 || c.c.y - c.ey >= y1) continue;
        let nx = 0, nz = 0, pen = 0;
        if (c.type === 'cyl') {
          const dx = p.x - c.c.x, dz = p.z - c.c.z, d = Math.hypot(dx, dz) || 1e-4;
          pen = c.r + r - d; if (pen <= 0) continue;
          nx = dx / d; nz = dz / d;
        } else if (c.upright) {
          const dx = p.x - c.c.x, dz = p.z - c.c.z;
          const lx = dx * c.ux.x + dz * c.ux.z, lz = dx * c.uz.x + dz * c.uz.z;
          const qx = clamp(lx, -c.h.x, c.h.x), qz = clamp(lz, -c.h.z, c.h.z);
          let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez);
          if (d > r) continue;
          if (d < 1e-5) { // centre is inside: leave by the nearest side
            const px = c.h.x - Math.abs(lx), pz = c.h.z - Math.abs(lz);
            if (px < pz) { ex = Math.sign(lx) || 1; ez = 0; pen = px + r; } else { ex = 0; ez = Math.sign(lz) || 1; pen = pz + r; }
          } else { pen = r - d; ex /= d; ez /= d; }
          nx = ex * c.ux.x + ez * c.uz.x; nz = ex * c.ux.z + ez * c.uz.z;
        } else {
          let hit = false;
          for (const sy of [y0 + r, y1 - r]) {
            const dx = p.x - c.c.x, dy = sy - c.c.y, dz = p.z - c.c.z;
            const lx = dx * c.ux.x + dy * c.ux.y + dz * c.ux.z, ly = dx * c.uy.x + dy * c.uy.y + dz * c.uy.z, lz = dx * c.uz.x + dy * c.uz.y + dz * c.uz.z;
            const qx = lx - clamp(lx, -c.h.x, c.h.x), qy = ly - clamp(ly, -c.h.y, c.h.y), qz = lz - clamp(lz, -c.h.z, c.h.z);
            const d = Math.hypot(qx, qy, qz);
            if (d > r || d < 1e-5) continue;
            const wx = (qx * c.ux.x + qy * c.uy.x + qz * c.uz.x) / d, wy = (qx * c.ux.y + qy * c.uy.y + qz * c.uz.y) / d, wz = (qx * c.ux.z + qy * c.uy.z + qz * c.uz.z) / d;
            if (wy > 0.55 || wy < -0.8) continue;
            const hl = Math.hypot(wx, wz) || 1; nx = wx / hl; nz = wz / hl; pen = r - d; hit = true; break;
          }
          if (!hit) continue;
        }
        p.x += nx * (pen + 0.001); p.z += nz * (pen + 0.001);
        touch = touch || { x: 0, z: 0, c, grip: null }; touch.x = nx; touch.z = nz; touch.c = c; if (c.grip) touch.grip = c;
        any = true;
      }
      if (!any) break;
    }
    const l = this.land && this.landWall(p, r, y0); return touch?.grip ? touch : l || touch;
  }
  /** Ground too steep to walk on acts as a wall. */
  landWall(p, r, y0) {
    const L = this.land; let t = null;
    for (let it = 0; it < 3; it++) {
      let q = 0, gx = 0, gz = 0;
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, dx = Math.sin(a), dz = Math.cos(a), over = L.h(p.x + dx * r, p.z + dz * r) - y0; if (over > 0) { q++; gx -= dx * over; gz -= dz * over; } }
      if (!q) break; let l = Math.hypot(gx, gz); if (l < 1e-4) { const n = L.n(p.x, p.z); gx = n.x; gz = n.z; l = Math.hypot(gx, gz) || 1; } gx /= l; gz /= l;
      let k = 0.05; while (k < 1.4 && L.h(p.x + gx * (k - r), p.z + gz * (k - r)) > y0) k += 0.05;
      p.x += gx * k; p.z += gz * k; t = { x: gx, z: gz, c: L.col, grip: null };
    }
    return t;
  }
  /** Nearest hit distance along a ray, used by the camera. */
  ray(o, d, max) {
    let t = this.land ? this.land.ray(o, d, max) : max;
    const mx = o.x + d.x * max / 2, mz = o.z + d.z * max / 2;
    for (const c of this.near(mx, mz, max / 2 + 1, this._r || (this._r = []))) {
      if (c.noCam) continue;
      if (c.type === 'cyl') {
        const ox = o.x - c.c.x, oz = o.z - c.c.z, a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, k = ox * ox + oz * oz - c.r * c.r;
        const disc = b * b - a * k;
        if (a > 1e-6 && disc > 0) { const s = (-b - Math.sqrt(disc)) / a, y = o.y + d.y * s; if (s > 0 && s < t && Math.abs(y - c.c.y) < c.h.y) t = s; }
        if (Math.abs(d.y) > 1e-6) { const s = (c.c.y + Math.sign(-d.y) * c.h.y - o.y) / d.y; if (s > 0 && s < t && Math.hypot(ox + d.x * s, oz + d.z * s) < c.r) t = s; }
      } else { const h = rayBox(c, o.x, o.y, o.z, d.x, d.y, d.z, t); if (h && h.t > 0 && h.t < t) t = h.t; }
    }
    return t;
  }
}
const UP = V(0, 1, 0), _n = V();
const _hit = { t: 0, n: _n };
function rayBox(c, ox, oy, oz, dx, dy, dz, max) {
  const px = ox - c.c.x, py = oy - c.c.y, pz = oz - c.c.z;
  let t0 = -1e9, t1 = 1e9, ax = null, sg = 1;
  for (let i = 0; i < 3; i++) {
    const u = i === 0 ? c.ux : i === 1 ? c.uy : c.uz, h = i === 0 ? c.h.x : i === 1 ? c.h.y : c.h.z;
    const o = px * u.x + py * u.y + pz * u.z, d = dx * u.x + dy * u.y + dz * u.z;
    if (Math.abs(d) < 1e-7) { if (Math.abs(o) > h) return null; continue; }
    let a = (-h - o) / d, b = (h - o) / d, s = -1;
    if (a > b) { const q = a; a = b; b = q; s = 1; }
    if (a > t0) { t0 = a; ax = u; sg = s; }
    if (b < t1) t1 = b;
    if (t0 > t1) return null;
  }
  if (t0 > max || t1 < 0 || !ax) return null;
  _hit.t = t0; _n.copy(ax).multiplyScalar(sg);
  return _hit;
}
