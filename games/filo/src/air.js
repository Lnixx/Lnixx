// The air of each land: things that drift past, far mountains and falling water.
import { THREE, V, clamp, lerp, smooth, seeded, TAU } from './util.js';
import { U } from './look.js';
import { noiseMaps } from './surface.js';

const N = 900;
// kind: 0 soft mote, 1 bubble, 2 scrap of paper, 3 rain, 4 spark with a bright heart
const AIR = {
  hub: { kind: 4, n: 330, a: '#ffd98a', b: '#fff3cf', vel: [0.3, 0.1, 0.16], sw: 0.7, size: 0.075, glow: 2.4, op: 0.15, al: 0.9 },
  ferro: { kind: 0, n: 620, a: '#ffcf9a', b: '#d98f5c', vel: [2.7, 0.12, 0.9], sw: 0.35, size: 0.06, glow: 1, op: 0.8, al: 0.55 },
  litmus: { kind: 1, n: 260, a: '#e8fcff', b: '#ffc9ea', vel: [0.12, 0.6, 0.08], sw: 0.35, size: 0.2, glow: 1.3, op: 0.1, al: 0.8 },
  gear: { kind: 2, n: 170, a: '#fff8e6', b: '#ffdf8f', vel: [0.95, -0.4, 0.35], sw: 0.6, size: 0.17, glow: 1, op: 1, al: 0.95 },
  tower: { kind: 4, n: 640, a: '#9fe8ff', b: '#cdb0ff', vel: [0.12, 0.34, 0.06], sw: 0.5, size: 0.085, glow: 3.2, op: 0.1, al: 1 },
  vale: { kind: 0, n: 760, a: '#ffffff', b: '#c4d6ff', vel: [0.45, -1.15, 0.25], sw: 0.75, size: 0.075, glow: 1.25, op: 0.75, al: 0.85 },
  cave: { kind: 0, n: 420, a: '#ffffff', b: '#bcd0ff', vel: [0.05, -0.04, 0.03], sw: 0.5, size: 0.05, glow: 1.1, op: 0.3, al: 0.4 },
  rain: { kind: 3, n: 900, a: '#b9cdf2', b: '#8fa8d8', vel: [-3.4, -27, 1.6], sw: 0, size: 1.5, glow: 1, op: 0.3, al: 0.5 },
};
// Far ranges: how tall, and what the rock is like
const RANGE = {
  hub: { h: 74, c: ['#5f7f56', '#8c7f78', '#f4f1ea'], snow: 0.66, f: 0.017 }, ferro: { h: 62, c: ['#8f4a30', '#c07a4e', '#e0a272'], step: 15, f: 0.013 }, litmus: { h: 58, c: ['#7f6a9c', '#c98aa8', '#ffe4ee'], round: 1, f: 0.015 },
  vale: { h: 88, c: ['#5f7bb8', '#8fa9dc', '#eaf2ff'], snow: 0.36, f: 0.019 },
  gear: { h: 66, c: ['#9fb0c4', '#d8c9a4', '#fff6e0'], flat: 1, f: 0.02 }, tower: { h: 92, c: ['#1d2348', '#39417a', '#8fdcff'], spike: 1, f: 0.024 },
};

export class Air {
  constructor(scene) {
    const R = seeded(5), p = new Float32Array(N * 3), s = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) { p[i] = R(); s[i] = R(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 3)); this.geo = g;
    const c = (v) => ({ value: v }); this.u = { uTime: U.time, c: c(V()), box: c(V(44, 20, 44)), vel: c(V()), ca: c(new THREE.Color()), cb: c(new THREE.Color()), size: c(0.1), sw: c(0), kind: c(0), px: c(800), glow: c(1), op: c(0), al: c(1) };
    const m = this.mat = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec3 s;uniform float uTime,size,sw,px,kind;uniform vec3 c,box,vel;varying float vA,vM,vT;
        void main(){vec3 q=position*box+vel*uTime*(.65+s.x*.7)+sw*vec3(sin(uTime*.7+s.y*40.),sin(uTime*.9+s.x*50.)*.6,cos(uTime*.6+s.z*30.));
          vec3 w=mod(q-c+box*.5,box)-box*.5+c;vec4 v=viewMatrix*vec4(w,1.);float d=-v.z;gl_Position=projectionMatrix*v;
          vA=smoothstep(box.x*.5,box.x*.27,distance(w,c))*smoothstep(.7,3.2,d)*(kind>3.5?.35+.65*pow(.5+.5*sin(uTime*(1.+s.x*2.)+s.y*60.),2.):1.);vM=s.z;vT=uTime*(1.5+s.x*3.)+s.y*20.;
          gl_PointSize=clamp(size*(.55+s.x*.9)*px/max(d,.1),1.,90.);}`,
      fragmentShader: `uniform vec3 ca,cb;uniform float kind,glow,op,al;varying float vA,vM,vT;
        void main(){vec2 p=gl_PointCoord*2.-1.;float a,l=1.;float r=length(p);
          if(kind<.5)a=smoothstep(1.,.1,r);
          else if(kind<1.5){a=smoothstep(1.,.93,r)*(.12+.88*smoothstep(.6,.96,r));a+=smoothstep(.26,.1,length(p-vec2(-.36,-.4)))*.9;}
          else if(kind<2.5){float c=cos(vT*.5),s=sin(vT*.5);p=mat2(c,-s,s,c)*p;float f=.18+.82*abs(cos(vT));a=step(abs(p.x),.72)*step(abs(p.y),.95*f*.8);l=.62+.45*f-step(.8,fract(p.y*2.6/f))*.12;}
          else if(kind<3.5){a=smoothstep(.028,.0,abs(p.x+p.y*.12))*smoothstep(1.,.2,abs(p.y))*.6;}
          else a=pow(max(0.,1.-r),2.4)*.5+smoothstep(.3,.08,r);
          a*=vA*al;if(a<.004)discard;vec3 c=mix(ca,cb,vM)*glow*l;gl_FragColor=vec4(c*a,a*op);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const P = this.pts = new THREE.Points(g, m); P.frustumCulled = false; P.renderOrder = 5; scene.add(P);
    this.far = new THREE.Group(); scene.add(this.far); this.ru = { haze: c(new THREE.Color()), sun: c(new THREE.Color()), sky: c(new THREE.Color()), sd: c(V(0, 1, 0)), ca: c(new THREE.Color()), cb: c(new THREE.Color()), cc: c(new THREE.Color()), snow: c(9), glow: c(0), uTime: U.time, y0: c(0), tNa: c(noiseMaps()[0]) };
    this.rm = new THREE.ShaderMaterial({ uniforms: this.ru, fog: false,
      vertexShader: 'varying vec3 w,nn;void main(){w=position;nn=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform vec3 haze,sun,sky,sd,ca,cb,cc;uniform float snow,glow,uTime,y0;uniform sampler2D tNa;varying vec3 w,nn;
        void main(){vec3 n=normalize(nn);float up=n.y,h=w.y-y0;vec3 c=mix(cb,ca,smoothstep(.45,.8,up));c=mix(c,cc,smoothstep(snow-.08,snow+.06,h/70.+(up-.6)*.25));
          vec3 v=normalize(w-cameraPosition);float nl=max(dot(n,sd),0.);c*=sky*.62+sun*nl*.85;float vk=texture2D(tNa,vec2(atan(w.x,w.z)*3.2,h*.011)).a;c+=cc*glow*smoothstep(.035,.0,vk)*(.35+.65*pow(.5+.5*sin(h*.09-uTime*.8),4.))*smoothstep(4.,16.,h);
          float d=length(w-cameraPosition),k=clamp(mix(.97,.42,smoothstep(0.,58.,h))+smoothstep(260.,420.,d)*.16,0.,.97);vec3 hz=haze+sun*pow(max(dot(v,sd),0.),6.)*.16;
          gl_FragColor=vec4(mix(c,hz,k),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` }); this.made = {};
  }
  /** A real mountain range around each land, seen through the haze. */
  range(id) {
    if (this.made[id]) return this.made[id]; const o = RANGE[id], A = o.flat ? 120 : 260, B = o.flat ? 9 : 18, r0 = 205, r1 = 352, T = seeded(id.length * 31 + 7), L = new Float32Array(4096); for (let i = 0; i < 4096; i++) L[i] = T();
    const ns = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = smooth(x - i), v = smooth(z - j), q = (a, b) => L[((a & 63) << 6) | (b & 63)]; return lerp(lerp(q(i, j), q(i + 1, j), u), lerp(q(i, j + 1), q(i + 1, j + 1), u), v); };
    const H = (x, z, v, a) => { let h = 0, amp = 0.55, f = o.f, w = 1; for (let k = 0; k < (o.flat ? 2 : o.round ? 3 : 5); k++) { let n = ns(x * f + 9 * k, z * f + 5 * k); n = o.round ? Math.sqrt(Math.max(0, 1 - (2 * n - 1) ** 2)) : 1 - Math.abs(2 * n - 1); if (o.spike) n = n ** 2.6 * 1.3; else if (!o.round) n *= n; h += n * amp * w; w = clamp(n * 1.6, 0, 1); amp *= 0.5; f *= 2.15; } const gap = 0.35 + 0.65 * smooth(clamp((ns(Math.sin(a) * 2.2 + 30, Math.cos(a) * 2.2 + 30) - 0.22) / 0.4, 0, 1)); h *= o.h * gap * 1.25 * Math.sin(clamp(v * 1.06, 0, 1) * Math.PI) ** 0.6; if (o.step) { const u = h / o.step, i = Math.floor(u); h = lerp(h, (i + smooth(clamp((u - i - 0.55) / 0.3, 0, 1))) * o.step, 0.86); } return h; };
    const pos = [], idx = [], W = B + 1; for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) { const a = i / A * TAU, v = j / B, r = lerp(r0, r1, v), x = Math.sin(a) * r, z = Math.cos(a) * r; pos.push(x, H(x, z, v, a) - 4, z); if (i < A && j < B) { const k = i * W + j; idx.push(k, k + W, k + 1, k + 1, k + W, k + W + 1); } }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); if (o.flat) g = g.toNonIndexed(); g.computeVertexNormals(); const nr = g.attributes.normal; let dn = 0; for (let i = 0; i < nr.count; i++) dn += nr.getY(i); if (dn < 0) for (let i = 0; i < nr.count * 3; i++) nr.array[i] *= -1; const m = new THREE.Mesh(g, this.rm); this.rm.side = THREE.DoubleSide; m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = -5; return (this.made[id] = m);
  }
  set(id, force, q) {
    const A = force?.rain ? AIR.rain : AIR[id] || AIR.cave, u = this.u; u.kind.value = A.kind; u.ca.value.set(A.a); u.cb.value.set(A.b); u.vel.value.set(...A.vel); u.sw.value = A.sw; u.size.value = A.size; u.glow.value = A.glow; u.op.value = A.op; u.al.value = A.al; if (A.kind === 3) u.box.value.set(34, 24, 34); else u.box.value.set(44, 20, 44); this.geo.setDrawRange(0, Math.round(A.n * (q === 'low' ? 0.35 : q === 'mid' ? 0.65 : 1)));
    const o = RANGE[id], r = this.ru; this.far.clear(); if (!o) return; this.far.add(this.range(id)); r.ca.value.set(o.c[0]); r.cb.value.set(o.c[1]); r.cc.value.set(o.c[2]); r.snow.value = o.snow ?? (o.round ? 0.62 : 9); r.glow.value = o.spike ? 0.8 : 0;
  }
  /** Takes the light of the moment, so the mountains turn with the sky. */
  light(haze, sun, si, sky, hi, sd, y0) { const r = this.ru; r.haze.value.copy(haze); r.sun.value.copy(sun).multiplyScalar(Math.min(si, 4) * 0.34); r.sky.value.copy(sky).multiplyScalar(0.55 + hi * 0.7); r.sd.value.copy(sd); r.y0.value = y0; }
  near(p, h) { this.u.c.value.copy(p); this.u.px.value = h; }
}

/** Water pouring over a cliff into the sea. */
export function waterfall(root, T, land, x, z, yaw) {
  const y = land.h(x, z), sea = land.sea, w = 2.6, S = 18, pos = [], uv = [], idx = [], dx = Math.sin(yaw), dz = Math.cos(yaw), H = y - sea, out = 1.3 + H * 0.17;
  for (let i = 0; i <= S; i++) { const t = i / S, back = Math.max(0, 0.16 - t) * 9, u = clamp((t - 0.16) / 0.84, 0, 1), px = x + dx * (u * out + 0.7 - back), pz = z + dz * (u * out + 0.7 - back), py = u > 0 ? Math.max(y + 0.12 - H * u * u - 0.2 * u, land.h(px, pz) + 0.35 * u) : Math.max(y + 0.1, land.h(px, pz) + 0.09); for (let j = 0; j <= 6; j++) { const s = j / 6 * 2 - 1, k = w * (0.42 + 0.14 * u); pos.push(px + dz * s * k + dx * (1 - s * s) * 0.22 * u, py, pz - dx * s * k + dz * (1 - s * s) * 0.22 * u); uv.push(s, t * (H + 3)); if (i < S && j < 6) { const q = i * 7 + j; idx.push(q, q + 7, q + 1, q + 1, q + 7, q + 8); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const u = { uTime: U.time, tNa: { value: noiseMaps()[0] }, a: { value: new THREE.Color(T.falls || '#cfeef5') }, glow: { value: T.fallsGlow || 0 } }, sh = { uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, vertexShader: 'varying vec2 v;varying float d;void main(){v=uv;vec4 q=modelViewMatrix*vec4(position,1.);d=-q.z;gl_Position=projectionMatrix*q;}' }, end = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
  const fall = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...sh, fragmentShader: `uniform sampler2D tNa;uniform vec3 a;uniform float uTime,glow;varying vec2 v;varying float d;void main(){float t=uTime;float s=texture2D(tNa,vec2(v.x*.32,v.y*.035-t*.42)).r*.6+texture2D(tNa,vec2(v.x*.9+.3,v.y*.06-t*.61)).r*.5;float e=smoothstep(1.,.62,abs(v.x)+(s-.55)*.5);float k=smoothstep(.42,.75,s);vec3 c=mix(a*.62,vec3(1.),k)*(.8+glow*1.6);gl_FragColor=vec4(c,e*(.5+.45*k)*smoothstep(.0,1.2,v.y));${end}` })); fall.renderOrder = 3;
  const px = x + dx * (out + 0.8), pz = z + dz * (out + 0.8), pool = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({ ...sh, fragmentShader: `uniform sampler2D tNa;uniform vec3 a;uniform float uTime,glow;varying vec2 v;varying float d;void main(){vec2 p=v*2.-1.;float r=length(p);if(r>1.)discard;vec2 q=normalize(p+1e-4);float s=texture2D(tNa,q*.35+r*.4-uTime*.12).r;float f=smoothstep(.55,.0,r+(s-.5)*.7)+smoothstep(.1,.0,abs(fract(r*2.4-uTime*.55+s*.5)-.5)-.12)*.45*(1.-r);gl_FragColor=vec4(mix(a,vec3(1.),.7)*(.85+glow),clamp(f,0.,1.)*smoothstep(1.,.6,r)*.9);${end}` })); pool.rotation.x = -Math.PI / 2; pool.position.set(px, sea + 0.05, pz); pool.renderOrder = 4; root.add(fall, pool);
  return { x: px, z: pz, y: sea, h: H, a: yaw };
}
/** Finds good cliffs above the water, well away from anything that matters. */
export function findFalls(L, n, min = 7) {
  const c = []; for (let x = -L.S + 14; x < L.S - 14; x += 2) for (let z = -L.S + 14; z < L.S - 14; z += 2) { const y = L.h(x, z); if (y < L.sea + min || y > L.sea + 26 || L.onRoad(x, z) > 0) continue; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, s = Math.sin(a), k = Math.cos(a), f = L.h(x + s * 4.2, z + k * 4.2), f2 = L.h(x + s * 6.5, z + k * 6.5), back = L.h(x - s * 2.6, z - k * 2.6); if (f > L.sea - 0.25 || f2 > L.sea - 0.6 || Math.abs(back - y) > 1.6 || L.h(x + s * 1.3, z + k * 1.3) > y - 0.6) continue; if (L.keep.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 1.5)) continue; c.push({ x, z, a, y, s: y - L.sea - Math.hypot(x, z) * 0.05 }); } }
  c.sort((a, b) => b.s - a.s); const o = []; for (const q of c) if (o.length < n && !o.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < 34)) o.push(q); return o;
}
