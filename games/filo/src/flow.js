// Moving about like mercury: silver puddles that are one body of metal, the
// stars that only one kind of spark can reach, and lands that wake up again.
import { THREE, V, TAU, rand, clamp, damp } from './util.js';
import { mk, grp, glow, mat, steel, cy, tor, sp } from './models.js';
import { spot, miniMesh, WAYS } from './ways.js';
import { two } from './lights.js';

// ------------------------------------------------------------ silver puddles
const PUD = { hub: [[-6, 52], [7, 8], [-22, -16]], ferro: [[-6, 54], [24, 20], [-26, 2], [0, -14]], litmus: [[-6, 54], [26, 14], [-24, 8], [2, -12]], gear: [[-6, 54], [30, 16], [-20, 4], [2, -12]], tower: [[6, 38], [-24, 14], [24, 6]], vale: [[6, 34], [-34, 10], [40, 20]] };
const MF = 'varying vec2 u;uniform float t,k;void main(){vec2 q=u*2.-1.;float a=atan(q.y,q.x),r=length(q)/(1.+.07*sin(a*3.+t)+.05*sin(a*5.-t*1.4));if(r>1.)discard;float w=sin(r*13.-t*3.)*.5+.5;vec3 c=mix(vec3(.42,.5,.66),vec3(.96,.99,1.05),smoothstep(.1,.95,w*.6+.4*sin(q.x*3.+q.y*2.+t*.7)));c=mix(c,vec3(.35,.95,1.),pow(r,6.)*.8+k*.35);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}';
function puddles(w) {
  const g = w.g, L = (w.pools = []), seen = (g.save.pools ||= {}); for (const [ax, az] of PUD[w.id] || []) { const s = spot(w, ax, az, 2); if (!s) continue; const [x, y, z] = s, r = grp(null, x, y, z), n = L.length, id = w.id + n; const m = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: MF, uniforms: { t: { value: n * 2 }, k: { value: 0 } } }); const d = mk(r, new THREE.PlaneGeometry(3.6, 3.6), m, 0, 0.09, 0, -Math.PI / 2, 0, 0, false); w.lay(r, x, y, z); w.fix.push([x, z, 2.6]);
    const o = { x, y, z, id, n }; L.push(o); w.add({ root: r, pos: V(x, y, z), update: (dt) => { m.uniforms.t.value += dt; const near = Math.hypot(g.player.pos.x - x, g.player.pos.z - z) < 2.4; m.uniforms.k.value = damp(m.uniforms.k.value, near ? 1 : 0, 5, dt); if (near && !seen[id]) { seen[id] = 1; g.store(); g.sound.sfx('plop'); g.fx.burst(V(x, y + 0.4, z), 16, ['#e8ecf5', '#fff', '#7af4ff'], 5); const k = L.filter((q) => seen[q.id]).length; g.ui.tip(two(['Silver puddle', 'بركة فضية']), k > 1 ? two(['Dive in to flow to another puddle.', 'اغطس لتنساب إلى بركة أخرى.']) : two(['Find another one, then you can flow between them.', 'اعثر على بركة أخرى لتنساب بينهما.'])); } if (Math.random() < 0.05) g.fx.spawn(x + rand(-1, 1), y + 0.2, z + rand(-1, 1), 0, 1, 0, 0.8, 0.14, '#dff4ff'); void d; } });
    w.use(V(x, y + 0.4, z), 1.9, 'Flow to another puddle', () => { const K = L.filter((q) => seen[q.id]), to = K[(K.indexOf(o) + 1) % K.length]; flowTo(g, o, to); }, () => seen[id] && L.filter((q) => seen[q.id]).length > 1);
  }
}
/** Down through one mirror, up through the next. */
function flowTo(g, a, b) { if (g.busy) return; g.busy = 1; const p = g.player; g.sound.sfx('plop'); g.fx.burst(p.mid(V()), 30, ['#e8ecf5', '#fff', '#aeb8c8'], 7); g.ui.cover(true); setTimeout(() => { p.reset(V(b.x, b.y + 0.3, b.z), p.yaw); p.inv = 1; g.check.copy(p.pos); g.cam.snap = true; g.busy = 0; g.ui.cover(false); p.launch(9, null); g.sound.sfx('splash'); g.fx.burst(V(b.x, b.y + 0.5, b.z), 34, ['#e8ecf5', '#fff', '#7af4ff'], 8); g.fx.ring(b.x, b.y, b.z, 5, '#dff4ff', 0.6); }, 330); void a; }

// ------------------------------------------------------------ sleeping stars
// need: which blaster wakes it. The best ones come from later bosses, so go back!
const GUNN = [['spark blaster', 'مسدس الشرارات'], ['spark rifle', 'بندقية الشرارات'], ['long scope', 'المنظار الطويل'], ['splash blaster', 'مسدس الرذاذ']], GC = ['#ff8a4a', '#4ab0ff', '#b07aff', '#3ae0a0'];
const STARS = { hub: [[-16, 22, 9, 0], [22, -20, 12, 1], [2, -30, 16, 2]], ferro: [[14, 26, 9, 1], [-30, -8, 14, 2]], litmus: [[-14, 24, 8, 2], [28, -6, 9, 3]], gear: [[14, 24, 10, 3], [-24, 14, 14, 1]], tower: [[-14, 22, 12, 2]], vale: [[14, 14, 9, 1], [-22, 0, 10, 3]] };
function stars(w) {
  const g = w.g, S = (g.save.stars ||= {}); w.stars = []; (STARS[w.id] || []).forEach(([x, z, h, need], i) => { const id = w.id + i, y = w.h(x, z) + h, r = grp(null, x, y, z), c = glow(GC[need]), b = grp(r); mk(b, new THREE.OctahedronGeometry(0.62), c, 0, 0, 0, 0, 0, 0, false); const rg = mk(b, tor(1.05, 0.09, TAU, 40), steel('#e8b04a'), 0, 0, 0), e = { pos: V(x, y - 0.9, z), r: 1, kind: 'star', state: S[id] ? 'friend' : 'star', star: 1, hit: () => { if (e.state === 'friend') return; const k = g.save.gun || 0; if (k !== need) { g.sound.sfx('nope'); g.ui.tip(two(['A sleeping star', 'نجمة نائمة']), two([`It only wakes for the ${GUNN[need][0]}.`, `لا توقظها إلا ${GUNN[need][1]}.`])); return; } e.state = 'friend'; S[id] = 1; g.save.bolts += 40; g.store(); g.ui.bolts(); g.sound.sfx('get'); g.sound.cheer?.(3, 1); g.fx.confetti(V(x, y, z), 60); g.ui.tip(two(['The star is awake!', 'استيقظت النجمة!']), two(['40 bolts, and a little more light in the sky.', '40 برغيًا، ومزيد من الضوء في السماء.'])); } };
    w.stars.push(e); w.add({ root: r, pos: V(x, y, z), update: (dt) => { const on = e.state === 'friend'; b.rotation.y += dt * (on ? 3 : 0.5); rg.rotation.x += dt * (on ? 2 : 0.3); r.position.y = y + Math.sin(g.time * 1.3 + i) * 0.3; b.scale.setScalar(on ? 1.25 + Math.sin(g.time * 5) * 0.08 : 0.85); if (on && Math.random() < 0.1) g.fx.spawn(x, y, z, rand(-1, 1), rand(-1, 1), rand(-1, 1), 1, 0.2, GC[need]); } }); });
}

// ------------------------------------------------------------ the land wakes up
const LIFE = { ferro: ['#ff5a8a', '#ffd04a', '#5ad8d0'], litmus: ['#ff8ac0', '#fff08a', '#7af0ff'], gear: ['#ff6a5a', '#ffd23a', '#7a6af0'], tower: ['#ffb04a', '#ff6aa0', '#6ab0ff'], hub: ['#7af4ff', '#ff8ad8', '#ffe25a'] };
export const awake = (s, id) => (id === 'tower' ? !!s.won : id === 'hub' ? Object.keys(s.placed || {}).filter((k) => s.placed[k]).length >= 2 : !!s.cores[id]);
/** Rain and sun together: seven colours, always in the same order, red outside. */
function rainbow(w) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0.42 } }, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;uniform float k;void main(){float r=(length(p)-88.)/14.;vec3 c=clamp(abs(fract(vec3(.0,.667,.333)+(1.-r)*.78)*6.-3.)-1.,0.,1.);float a=smoothstep(0.,.15,r)*smoothstep(1.,.85,r)*smoothstep(-2.,22.,p.y);gl_FragColor=vec4(c*a*k,a);}' });
  const o = new THREE.Mesh(new THREE.RingGeometry(87, 103, 90, 1, 0, Math.PI), m), sd = w.T.sky.sd, a = Math.atan2(-sd[0], -sd[2]); o.position.set(Math.sin(a) * 130, -12, Math.cos(a) * 130); o.rotation.y = a + Math.PI; o.frustumCulled = false; w.root.add(o);
}
function wake(w) {
  const C = LIFE[w.id], g = w.g; if (!C || !awake(g.save, w.id)) return; rainbow(w); const low = g.q === 'low', petals = 6, G = new THREE.SphereGeometry(0.2, 7, 5), M = new THREE.MeshStandardMaterial({ roughness: 0.5, emissive: '#443322' }), N = [], S = [], col = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  w.scatter(low ? 60 : 130, 990, (x, y, z, R) => { const h = 0.5 + R() * 0.7, c = C[R() * C.length | 0], s = 0.8 + R() * 0.7; S.push([x, y, z, h]); for (let i = 0; i < petals; i++) { const a = i / petals * TAU; N.push([x + Math.cos(a) * 0.24 * s, y + h, z + Math.sin(a) * 0.24 * s, s, c]); } N.push([x, y + h + 0.04, z, s * 0.9, '#fff2b0']); }, { gap: 1.6, clear: 0.5 });
  const I = new THREE.InstancedMesh(G, M, N.length), st = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.045, 1, 5), mat('#2f8a5a', 0.7), S.length); N.forEach(([x, y, z, s, c], i) => { I.setMatrixAt(i, m4.compose(V(x, y, z), q, V(s, s * 0.55, s))); I.setColorAt(i, col.set(c)); }); S.forEach(([x, y, z, h], i) => st.setMatrixAt(i, m4.compose(V(x, y + h / 2, z), q, V(1, h, 1)))); I.castShadow = st.castShadow = false; I.frustumCulled = st.frustumCulled = false; w.root.add(I, st);
  // everyone who was asleep here has moved back in
  const F = []; w.scatter(low ? 5 : 10, 441, (x, y, z, R) => { const m = miniMesh(((WAYS[w.id].g?.[0]?.[0] ?? 7) + (R() * 2 | 0)) % 10, 0.75 + R() * 0.3); m.position.set(x, y, z); m.rotation.y = R() * TAU; w.root.add(m); F.push({ m, x, y, z, t: R() * 9 }); }, { gap: 9, clear: 1.2 }); const p = g.player.pos;
  w.add({ pos: V(0, -60, 0), update: (dt) => { for (const f of F) { f.t += dt; const d = Math.hypot(p.x - f.x, p.z - f.z); if (d > 40) continue; const near = d < 7; if (near) { let e = Math.atan2(p.x - f.x, p.z - f.z) - f.m.rotation.y; f.m.rotation.y += Math.atan2(Math.sin(e), Math.cos(e)) * Math.min(1, dt * 6); } f.m.position.y = f.y + Math.abs(Math.sin(f.t * (near ? 7 : 2.2))) * (near ? 0.5 : 0.08); f.m.rotation.z = near ? Math.sin(f.t * 7) * 0.15 : 0; } } });
}
export function flow(w) { puddles(w); stars(w); wake(w); }
void cy; void sp; void clamp;
