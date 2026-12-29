// Real surfaces on cartoon shapes. One small set of tiling textures gives every
// object scratches, dust, chips and tiny bumps, projected from three sides so
// no model needs its own artwork.
import { THREE, seeded, TAU } from './util.js';

const N = 512;
let maps = null;
/** Two tiles. A: soft cloud, scratches, grain, distance to cracks. B: slopes of the fine and coarse bumps. */
export function noiseMaps() {
  if (maps) return maps;
  const lattice = (p, seed) => { const R = seeded(seed), v = new Float32Array(p * p); for (let i = 0; i < v.length; i++) v[i] = R(); return v; };
  const layer = (out, p, seed, amp) => { const v = lattice(p, seed), k = p / N; for (let y = 0; y < N; y++) { const fy = y * k, j = fy | 0, ty = fy - j, wy = ty * ty * (3 - 2 * ty), j1 = (j + 1) % p; for (let x = 0; x < N; x++) { const fx = x * k, i = fx | 0, tx = fx - i, wx = tx * tx * (3 - 2 * tx), i1 = (i + 1) % p, a = v[j * p + i], b = v[j * p + i1], c = v[j1 * p + i], d = v[j1 * p + i1]; out[y * N + x] += amp * (a + (b - a) * wx + (c - a) * wy + (a - b - c + d) * wx * wy); } } return out; };
  const mk = () => new Float32Array(N * N), soft = mk(), fine = mk(); [[4, .42], [8, .26], [16, .16], [32, .1], [64, .06]].forEach(([p, a], i) => layer(soft, p, 11 + i, a)); [[64, .3], [128, .4], [256, .3]].forEach(([p, a], i) => layer(fine, p, 31 + i, a));
  // Cracks: where the two nearest of many random points are equally far
  const crack = mk(), G = 9, R = seeded(77), pts = Array.from({ length: G * G }, () => [R(), R()]), s = G / N;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = y * N + x, wx = x * s + (soft[q] - .5) * 1.1, wy = y * s + (fine[q] - .5) * .25 + (soft[(q + 9000) % (N * N)] - .5) * 1.1, i = Math.floor(wx), j = Math.floor(wy); let a = 9, b = 9; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const p = pts[((j + v + G) % G) * G + (i + u + G) % G], dx = i + u + p[0] - wx, dy = j + v + p[1] - wy, d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; } crack[q] = Math.min(1, (b - a) * 1.7); }
  // Scratches, drawn as real strokes
  const cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d', { willReadFrequently: true }); c.fillStyle = '#000'; c.fillRect(0, 0, N, N); c.lineCap = 'round'; for (let i = 0; i < 420; i++) { const x = R() * N, y = R() * N, a = (R() < .7 ? .25 : R() * TAU) + (R() - .5) * .7, l = 8 + R() * R() * 130; c.strokeStyle = `rgba(255,255,255,${.15 + R() * .7})`; c.lineWidth = .5 + R() * 1.1; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { if (x + ox < -150 || x + ox > N + 150 || y + oy < -150 || y + oy > N + 150) continue; c.beginPath(); c.moveTo(x + ox, y + oy); c.quadraticCurveTo(x + ox + Math.cos(a) * l * .5 + 3, y + oy + Math.sin(a) * l * .5, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); c.stroke(); } } const sc = c.getImageData(0, 0, N, N).data;
  const A = new Uint8Array(N * N * 4), B = new Uint8Array(N * N * 4), b8 = (v) => Math.max(0, Math.min(255, v * 255)) | 0, fh = (q) => fine[q] * .8, ch = (q) => soft[q] * 1.6 + Math.min(.35, crack[q]) * 1.1 + fine[q] * .16;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = y * N + x, k = q * 4, l = y * N + (x + N - 1) % N, r = y * N + (x + 1) % N, u = ((y + N - 1) % N) * N + x, d = ((y + 1) % N) * N + x; A[k] = b8((soft[q] - .5) * 1.9 + .5); A[k + 1] = sc[k]; A[k + 2] = b8((fine[q] - .5) * 1.7 + .5); A[k + 3] = b8(crack[q]); B[k] = b8(.5 + (fh(r) - fh(l)) * 1.5); B[k + 1] = b8(.5 + (fh(d) - fh(u)) * 1.5); B[k + 2] = b8(.5 + (ch(r) - ch(l)) * 3); B[k + 3] = b8(.5 + (ch(d) - ch(u)) * 3); }
  const T = (d) => { const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
  return (maps = [T(A), T(B)]);
}
export const TRI = `uniform sampler2D tNa,tNb;
  vec3 triW(vec3 n){vec3 w=pow(abs(n)+1e-3,vec3(5.));return w/(w.x+w.y+w.z);}
  vec4 triA(vec3 p,vec3 w){return texture2D(tNa,p.zy)*w.x+texture2D(tNa,p.xz)*w.y+texture2D(tNa,p.xy)*w.z;}
  void triB(vec3 p,vec3 w,out vec3 f,out vec3 c){vec4 a=texture2D(tNb,p.zy)*2.-1.,b=texture2D(tNb,p.xz)*2.-1.,d=texture2D(tNb,p.xy)*2.-1.;
    f=vec3(0.,a.g,a.r)*w.x+vec3(b.r,0.,b.g)*w.y+vec3(d.r,d.g,0.)*w.z;c=vec3(0.,a.a,a.b)*w.x+vec3(b.b,0.,b.a)*w.y+vec3(d.b,d.a,0.)*w.z;}`;
/** Light that skims past edges, like the sky wrapping round a small model. */
export const RIM = { value: new THREE.Color('#8fb0ff') };
const nm = () => { const m = noiseMaps(); return [{ value: m[0] }, { value: m[1] }]; };

function compile(s) {
  const [a, b] = nm(); s.uniforms.tNa = a; s.uniforms.tNb = b; s.uniforms.uRim = RIM; s.uniforms.uK = { value: this.userData.k }; s.uniforms.uJ = { value: this.userData.j };
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOp,vOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp=position;vOn=normal;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vOp,vOn;uniform vec4 uK,uJ;uniform vec3 uRim;uniform mat3 normalMatrix;vec3 sW;vec4 sL,sF;${TRI}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      sW=triW(normalize(vOn));sL=triA(vOp*.31+.13,sW);sF=triA(vOp*1.15,sW);
      float wear=sL.r*.65+sF.r*.35;diffuseColor.rgb*=mix(1.,.72+.5*wear,uK.w);
      float gr=smoothstep(.52,.2,wear)*uJ.x;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.52,.43,.36),gr);
      float ch=smoothstep(.735,.755,sF.r*.72+sL.b*.3)*uJ.y,eg=smoothstep(.70,.735,sF.r*.72+sL.b*.3)*uJ.y;diffuseColor.rgb*=1.-(eg-ch)*.35;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.33,.31),ch*.85);`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+(sF.r-.45)*uJ.z+sF.g*uK.z*.5+gr*.25,.04,1.);`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {vec3 gf,gc,on=normalize(vOn);triB(vOp*1.15,sW,gf,gc);vec3 g=gf*uK.x+gc*uK.y;g-=on*dot(g,on);normal=normalize(normal-normalMatrix*g);}`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);totalEmissiveRadiance+=uRim*(diffuseColor.rgb*.7+.05)*fr*uJ.w;}`);
}
/** kinds: paint (enamel on metal), metal (bare), cloth/wood/paper (matte), clean (screens, ceramic). */
const KIND = { toy: [.07, .012, .22, .34, .2, .0, .14, .5], leather: [.1, .012, .05, .5, .3, 0, .2, .5], paint: [.09, .025, .3, .42, .24, .4, .2, .45], metal: [.06, .02, .9, .45, .35, 0, .34, .4], matte: [.32, .1, .1, .62, .4, 0, .15, .5], clean: [.05, 0, .1, .15, .1, 0, .08, .5], glass: [0, 0, .2, 0, 0, 0, .05, .8], rough: [.5, .4, 0, .8, .45, 0, .1, .45] };
export function skin(m, kind) {
  kind ||= m.transparent ? 'glass' : m.metalness > .5 ? 'metal' : m.roughness < .58 ? 'paint' : 'matte'; const k = KIND[kind]; m.userData.k = new THREE.Vector4(k[0], k[1], k[2], k[3]); m.userData.j = new THREE.Vector4(k[4], k[5], k[6], k[7]); m.onBeforeCompile = compile; m.customProgramCacheKey = () => 'skin'; return m;
}
