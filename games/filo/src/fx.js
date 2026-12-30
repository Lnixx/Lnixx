// Particles, shock rings, ropes and lightning.
import { THREE, V, rand, TAU, clamp } from './util.js';

const N = 900, CM = new THREE.Matrix4(), CQ = new THREE.Quaternion(), CS = V(), CZ = V(0, 0, 1);
export class FX {
  constructor(scene) {
    this.scene = scene; this.i = 0; this.p = [];
    for (let i = 0; i < N; i++) this.p.push({ l: 0, m: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, s: 0, s2: 0, d: 0, r: 1, gg: 1, b: 1, a: 1 });
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('col', new THREE.BufferAttribute(new Float32Array(N * 4), 4)); g.setAttribute('siz', new THREE.BufferAttribute(new Float32Array(N), 1));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: 600 } },
      vertexShader: 'attribute vec4 col;attribute float siz;varying vec4 c;uniform float px;void main(){c=col;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(siz*px/-m.z,180.);}',
      fragmentShader: 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float a=c.a*smoothstep(1.,.55,d);gl_FragColor=vec4(c.rgb*(1.+.35*smoothstep(.6,0.,d)),a);\n#include <colorspace_fragment>\n}' });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = 5; scene.add(this.pts);
    this.rings = []; for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.visible = false; m.userData = { t: 1, d: 1, r: 1 }; scene.add(m); this.rings.push(m); }
    /* comic stars where a hit lands */ this.stars = []; const sh = new THREE.Shape(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, q = i % 2 ? 0.42 : i % 4 ? 0.8 : 1; sh[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q); } const sg = new THREE.ShapeGeometry(sh); for (let i = 0; i < 8; i++) { const m = new THREE.Group(), a = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: '#ff9a2b', transparent: true, depthTest: false })), b = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: '#fff6d8', transparent: true, depthTest: false })); b.scale.setScalar(0.62); b.position.z = 0.02; a.renderOrder = 6; b.renderOrder = 7; m.add(a, b); m.visible = false; m.userData = { t: 1, s: 1, r: 0 }; scene.add(m); this.stars.push(m); } this.si = 0;
    this.ri = 0; this.tmp = new THREE.Color(); this.curlInit(scene); this.bolts = []; const pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { o: { value: 0 } }, vertexShader: 'varying float y;varying vec3 n,v;void main(){y=uv.y;n=normalMatrix*normal;vec4 q=modelViewMatrix*vec4(position,1.);v=-q.xyz;gl_Position=projectionMatrix*q;}', fragmentShader: 'varying float y;varying vec3 n,v;uniform float o;void main(){float f=pow(abs(dot(normalize(n),normalize(v))),1.7);gl_FragColor=vec4(1.4,1.15,.65,f*o*pow(1.-y,.7));\n#include <colorspace_fragment>\n}' }), pil = this.pil = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 14, 28, 1, true), pm); pil.visible = false; scene.add(pil);
  }
  spawn(x, y, z, vx, vy, vz, life, size, color, o = {}) {
    const p = this.p[this.i = (this.i + 1) % N]; this.tmp.set(color);
    p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.l = p.m = life; p.s = size; p.s2 = o.end ?? 0; p.g = o.g ?? 0; p.d = o.drag ?? 0; p.r = this.tmp.r; p.gg = this.tmp.g; p.b = this.tmp.b; p.a = o.a ?? 1;
  }
  burst(pos, n, cols, sp = 6, o = {}) { for (let i = 0; i < n; i++) { const a = rand(TAU), u = rand(-0.3, 1), k = Math.sqrt(1 - u * u) * sp * rand(0.4, 1); this.spawn(pos.x, pos.y, pos.z, Math.cos(a) * k, u * sp * rand(0.5, 1.1) + (o.up || 0), Math.sin(a) * k, rand(0.4, 0.9) * (o.life || 1), rand(0.12, 0.3) * (o.size || 1), Array.isArray(cols) ? cols[i % cols.length] : cols, { g: o.g ?? 14, drag: o.drag ?? 1, a: o.a }); } }
  dust(x, y, z, n = 5, c = '#ffffff', s = 1) { if (n >= 5) this.curls(x, y + 0.15, z, Math.min(6, Math.round(n / 2.4)), 3 * s, 0.42 * Math.sqrt(s), c); for (let i = 0; i < n; i++) { const a = rand(TAU); this.spawn(x + Math.cos(a) * 0.2, y + 0.1, z + Math.sin(a) * 0.2, Math.cos(a) * 2.2 * s, rand(0.3, 1.4), Math.sin(a) * 2.2 * s, rand(0.3, 0.55), 0.22 * s, c, { end: 0.5 * s, drag: 4, a: 0.42 }); } }
  steam(x, y, z, n = 1, c = '#ffffff', up = 3, r = 0.3) { for (let i = 0; i < n; i++) this.spawn(x + rand(-r, r), y, z + rand(-r, r), rand(-0.4, 0.4), up * rand(0.7, 1.2), rand(-0.4, 0.4), rand(0.7, 1.4), 0.35, c, { end: 1.3, drag: 0.6, a: 0.35 }); }
  ring(x, y, z, r, c = '#ffffff', d = 0.4) { const m = this.rings[this.ri = (this.ri + 1) % this.rings.length]; m.position.set(x, y + 0.08, z); m.material.color.set(c); m.userData = { t: 0, d, r }; m.visible = true; }
  /** Swirling puffs: round clouds with a curl drawn inside, all in one draw call. */
  curlInit(scene) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'); q.translate(64, 64); const blob = (k, f) => { q.fillStyle = f; q.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU, r = (44 + 9 * Math.abs(Math.sin(a * 2.5 + 0.4))) * k; q.lineTo(Math.cos(a) * r, Math.sin(a) * r); } q.fill(); }; blob(1.08, '#8d8aa6'); blob(0.98, '#ffffff'); q.save(); q.translate(-5, -7); blob(0.7, '#ffffff'); q.restore(); q.strokeStyle = '#a9a6c0'; q.lineWidth = 6.5; q.lineCap = 'round'; q.beginPath(); for (let i = 0; i < 90; i++) { const a = i / 90 * 11.5, r = 3 + a * 2.75; q.lineTo(Math.cos(a) * r + 2, Math.sin(a) * r + 2); } q.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = this.cm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, fog: true }), 48); m.frustumCulled = false; m.count = 0; m.renderOrder = 4; this.cl = Array.from({ length: 48 }, () => ({ t: 1, p: V(), v: V(), s: 1, r: 0, w: 1, d: 1 })); for (let i = 0; i < 48; i++) m.setColorAt(i, this.tmp.set('#fff')); this.ci = 0; scene.add(m);
  }
  curls(x, y, z, n = 4, sp = 2.5, s = 1, c = '#ffffff') { for (let i = 0; i < n; i++) { const o = this.cl[this.ci = (this.ci + 1) % 48], a = i / n * TAU + rand(1); o.t = 0; o.d = rand(0.42, 0.72); o.p.set(x + Math.sin(a) * 0.2, y + rand(0, 0.3), z + Math.cos(a) * 0.2); o.v.set(Math.sin(a) * sp * rand(0.6, 1.1), rand(0.5, 1.8), Math.cos(a) * sp * rand(0.6, 1.1)); o.s = s * rand(0.7, 1.15); o.r = rand(TAU); o.w = Math.random() < 0.5 ? -1 : 1; this.cm.setColorAt(this.ci, this.tmp.set(c)); this.cm.instanceColor.needsUpdate = true; } }
  /** A crack of lightning between two points. */
  bolt(a, b, amp = 0.8) { let r = this.bolts.find((q) => q.t <= 0); if (!r) { if (this.bolts.length > 7) return; r = { r: new Rope(12, 0.055, new THREE.MeshBasicMaterial({ color: new THREE.Color('#9ff3ff').multiplyScalar(2) })), t: 0 }; this.scene.add(r.r.mesh); this.bolts.push(r); } r.t = 0.2; r.a = a; r.b = b; r.amp = amp; r.r.mesh.visible = true; zigzag(r.r, a, b, amp); for (let i = 0; i < 6; i++) this.spawn(b.x, b.y, b.z, rand(-5, 5), rand(1, 6), rand(-5, 5), 0.4, 0.2, '#bff7ff', { g: 10 }); }
  pillar(x, y, z) { this.pil.position.set(x, y + 6.8, z); this.pil.visible = true; this.pt = 1; }
  /** A quick cartoon star at a point of impact. */
  flash(p, s = 1) { const m = this.stars[this.si = (this.si + 1) % this.stars.length]; m.position.copy(p); m.userData = { t: 0, s, r: rand(TAU) }; m.visible = true; }
  confetti(pos, n = 26) { this.burst(pos, n, ['#ffd257', '#7ff5ff', '#ff7a59', '#9dff8a', '#ffffff'], 7, { up: 4, life: 1.6, g: 12, drag: 1.5 }); }
  update(dt, cam) {
    { const m = this.cm, L = this.cl; let top = 0; CS.setScalar(0); for (let i = 0; i < 48; i++) { const o = L[i]; if (o.t >= 1) { m.setMatrixAt(i, CM.compose(o.p, CQ, CS.setScalar(0))); continue; } o.t += dt / o.d; o.p.addScaledVector(o.v, dt); o.v.multiplyScalar(Math.exp(-3.4 * dt)); o.v.y += dt * 1.2; o.r += o.w * dt * 3.2; const u = Math.min(1, o.t), k = u < 0.28 ? 1 - (1 - u / 0.28) ** 2 : 1 - ((u - 0.28) / 0.72) ** 1.7; CQ.setFromAxisAngle(CZ, o.r); if (cam) CQ.premultiply(cam.quaternion); m.setMatrixAt(i, CM.compose(o.p, CQ, CS.setScalar(Math.max(0, o.s * 1.5 * k)))); top = i + 1; } m.count = top; m.instanceMatrix.needsUpdate = true; }
    for (const b of this.bolts) if (b.t > 0) { b.t -= dt; if (b.t <= 0) b.r.mesh.visible = false; else zigzag(b.r, b.a, b.b, b.amp); } if (this.pt > 0) { this.pt -= dt * 0.9; this.pil.material.uniforms.o.value = Math.max(0, this.pt) * 0.7; this.pil.scale.set(1.4 - this.pt * 0.6, 1, 1.4 - this.pt * 0.6); if (this.pt <= 0) this.pil.visible = false; }
    for (const m of this.stars) if (m.visible) { const u = m.userData; u.t += dt / 0.16; if (u.t >= 1) { m.visible = false; continue; } if (cam) m.quaternion.copy(cam.quaternion); m.rotateZ(u.r); m.scale.setScalar(u.s * (0.45 + 0.75 * Math.sqrt(u.t))); m.children[0].material.opacity = m.children[1].material.opacity = u.t < 0.55 ? 1 : (1 - u.t) / 0.45; }
    const P = this.geo.attributes.position.array, C = this.geo.attributes.col.array, S = this.geo.attributes.siz.array;
    for (let i = 0; i < N; i++) { const p = this.p[i]; if (p.l <= 0) { S[i] = 0; C[i * 4 + 3] = 0; continue; } p.l -= dt; const k = Math.exp(-p.d * dt); p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const t = clamp(p.l / p.m, 0, 1); P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z; C[i * 4] = p.r; C[i * 4 + 1] = p.gg; C[i * 4 + 2] = p.b; C[i * 4 + 3] = p.a * Math.min(1, t * 2); S[i] = p.s2 + (p.s - p.s2) * t; }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.col.needsUpdate = this.geo.attributes.siz.needsUpdate = true;
    for (const m of this.rings) if (m.visible) { const u = m.userData; u.t += dt / u.d; if (u.t >= 1) { m.visible = false; continue; } m.scale.setScalar(0.2 + u.r * (1 - (1 - u.t) ** 2)); m.material.opacity = (1 - u.t) * 0.85; }
  }
}
/** A tube whose spine can change every frame: plug-tail, chains, lightning. */
export class Rope {
  constructor(n, r, mat, sides = 6) {
    this.n = n; this.r = r; this.s = sides; const g = this.geo = new THREE.BufferGeometry(), idx = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * sides * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * sides * 3), 3));
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides; idx.push(a, a + sides, b, b, a + sides, b + sides); } g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.a = V(); this.b = V(); this.t = V();
  }
  set(pts) {
    const P = this.geo.attributes.position.array, M = this.geo.attributes.normal.array, { a, b, t } = this;
    for (let i = 0; i < this.n; i++) {
      const p = pts[i], q = pts[Math.min(i + 1, this.n - 1)], o = pts[Math.max(i - 1, 0)]; t.subVectors(q, o); if (t.lengthSq() < 1e-8) t.set(0, 1, 0); t.normalize(); a.set(0, 1, 0); if (Math.abs(t.y) > 0.95) a.set(1, 0, 0); a.cross(t).normalize(); b.crossVectors(t, a);
      for (let j = 0; j < this.s; j++) { const w = j / this.s * TAU, c = Math.cos(w), s = Math.sin(w), k = (i * this.s + j) * 3, nx = a.x * c + b.x * s, ny = a.y * c + b.y * s, nz = a.z * c + b.z * s; P[k] = p.x + nx * this.r; P[k + 1] = p.y + ny * this.r; P[k + 2] = p.z + nz * this.r; M[k] = nx; M[k + 1] = ny; M[k + 2] = nz; }
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
}
export function zigzag(rope, from, to, amp = 0.5) { const n = rope.n, pts = rope.pts || (rope.pts = Array.from({ length: n }, () => V())); for (let i = 0; i < n; i++) { const t = i / (n - 1), k = Math.sin(t * Math.PI) * amp; pts[i].lerpVectors(from, to, t); pts[i].x += rand(-k, k); pts[i].y += rand(-k, k); pts[i].z += rand(-k, k); } rope.set(pts); }
