// Materials, textures and sky. The whole world is made of circuit boards:
// each land uses a different real solder-mask colour.
import { THREE, seeded, TAU } from './util.js';
import { skin, noiseMaps } from './surface.js';

export const U = { time: { value: 0 }, power: { value: 0.35 }, me: { value: new THREE.Vector3(0, -99, 0) }, cloud: { value: 0.35 } };

function tex(cv, srgb = true) {
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
/** Draws one seamless circuit-board tile: base image and glowing copper. */
function pcbTile(seed) {
  const S = 1024, G = 32, R = seeded(seed);
  const a = document.createElement('canvas'), b = document.createElement('canvas');
  a.width = a.height = b.width = b.height = S;
  const x = a.getContext('2d'), y = b.getContext('2d');
  x.fillStyle = '#c2c2c2'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},${0.02 + R() * 0.035})`; const w = 40 + R() * 180; x.fillRect(R() * S, R() * S, w, w * R()); }
  y.fillStyle = '#000'; y.fillRect(0, 0, S, S);
  const wrap = (f) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { x.save(); y.save(); x.translate(ox, oy); y.translate(ox, oy); f(); x.restore(); y.restore(); } };
  const D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  for (let i = 0; i < 40; i++) {
    let px = ((R() * 32) | 0) * G + 16, py = ((R() * 32) | 0) * G + 16, d = (R() * 4 | 0) * 2;
    const pts = [[px, py]];
    const n = 3 + (R() * 4 | 0);
    for (let k = 0; k < n; k++) { const l = (1 + (R() * 5 | 0)) * G; px += D[d][0] * l; py += D[d][1] * l; pts.push([px, py]); d = (d + (R() < 0.5 ? 1 : 7)) % 8; }
    const w = R() < 0.25 ? 12 : 6, hot = R() < 0.42;
    wrap(() => {
      for (const [c, col, ww] of [[x, 'rgba(0,0,0,.22)', w + 6], [x, '#f4f4f4', w], [y, hot ? '#fff' : '#1c1c1c', w * 0.55]]) {
        c.strokeStyle = col; c.lineWidth = ww; c.lineJoin = c.lineCap = 'round'; c.beginPath();
        pts.forEach((p, j) => (j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke();
      }
      for (const p of [pts[0], pts[pts.length - 1]]) {
        x.fillStyle = '#fff'; x.beginPath(); x.arc(p[0], p[1], 13, 0, TAU); x.fill();
        x.fillStyle = '#4a4a4a'; x.beginPath(); x.arc(p[0], p[1], 5.5, 0, TAU); x.fill();
        y.strokeStyle = hot ? '#fff' : '#222'; y.lineWidth = 4; y.beginPath(); y.arc(p[0], p[1], 10, 0, TAU); y.stroke();
      }
    });
  }
  // Silkscreen outlines, like the labels on a real board
  x.font = '700 22px monospace'; x.textAlign = 'center';
  for (let i = 0; i < 12; i++) {
    const px = 80 + R() * (S - 160), py = 80 + R() * (S - 160), w = 50 + R() * 60, h = 30 + R() * 34, t = 'RCLDU'[R() * 5 | 0] + (1 + (R() * 98 | 0));
    x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 3; x.strokeRect(px - w / 2, py - h / 2, w, h);
    x.fillStyle = 'rgba(255,255,255,.55)'; x.fillText(t, px, py - h / 2 - 7);
  }
  return [tex(a), tex(b)];
}
function stripes(n, c1, c2) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = c1; x.fillRect(0, 0, 128, 128); x.fillStyle = c2;
  for (let i = 0; i < n; i++) x.fillRect(0, i * 128 / n, 128, 64 / n);
  return tex(c);
}

export function makeMaterials(theme, tile) {
  const S = (o, kind) => skin(new THREE.MeshStandardMaterial({ vertexColors: true, ...o }), kind);
  const pcb = S({ map: tile[0], emissiveMap: tile[1], emissive: new THREE.Color(theme.trace), emissiveIntensity: 1.5, roughness: 0.62, metalness: 0.05 }, 'rough'), base = pcb.onBeforeCompile;
  pcb.onBeforeCompile = function (s) {
    base.call(this, s); s.uniforms.uTime = U.time; s.uniforms.uPower = U.power;
    // Slow waves of current run outward through the copper
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime,uPower;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat pw=pow(.5+.5*sin(length(vOp.xz)*.32-uTime*2.2),5.);totalEmissiveRadiance*=uPower*(.45+1.7*pw);');
  }; pcb.customProgramCacheKey = () => 'skin-pcb';
  return {
    pcb,
    plastic: S({ roughness: 0.42, metalness: 0.02 }, 'paint'),
    matte: S({ roughness: 0.88, metalness: 0 }, 'matte'),
    metal: S({ roughness: 0.32, metalness: 0.92, envMapIntensity: 1.15 }, 'metal'),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.45, 1.45, 1.45) }),
    glass: S({ roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.34, depthWrite: false, envMapIntensity: 1.5 }, 'glass'),
  };
}
/** Iron sand: thousands of filings lined up along a real dipole field. */
function fieldTile() {
  const S = 1024, R = seeded(3), a = document.createElement('canvas'), b = document.createElement('canvas'); a.width = a.height = b.width = b.height = S;
  const x = a.getContext('2d'), y = b.getContext('2d'); x.fillStyle = '#cfcfcf'; x.fillRect(0, 0, S, S); y.fillStyle = '#000'; y.fillRect(0, 0, S, S);
  const poles = [[260, 300, 1], [430, 420, -1], [760, 700, 1], [600, 860, -1], [880, 180, 1], [980, 330, -1]];
  const field = (px, py) => { let fx = 0, fy = 0, mn = 1e9; for (const [qx, qy, q] of poles) for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { const dx = px - qx - ox, dy = py - qy - oy, d2 = dx * dx + dy * dy + 60, d = Math.sqrt(d2); fx += q * dx / (d2 * d) * 1e4; fy += q * dy / (d2 * d) * 1e4; mn = Math.min(mn, d); } return [fx, fy, mn]; };
  for (let i = 0; i < 9000; i++) {
    const px = R() * S, py = R() * S, [fx, fy, mn] = field(px, py), l = Math.hypot(fx, fy) || 1, k = 9 + R() * 12, ux = fx / l * k, uy = fy / l * k, dark = R();
    x.strokeStyle = dark < 0.6 ? `rgba(60,50,46,${0.1 + 0.32 * Math.exp(-mn / 170)})` : 'rgba(255,255,255,.22)'; x.lineWidth = 2 + R() * 2; x.beginPath(); x.moveTo(px - ux, py - uy); x.lineTo(px + ux, py + uy); x.stroke();
    if (mn < 150 && R() < 0.3) { y.strokeStyle = `rgba(255,255,255,${0.75 * (1 - mn / 150)})`; y.lineWidth = 2.5; y.beginPath(); y.moveTo(px - ux, py - uy); y.lineTo(px + ux, py + uy); y.stroke(); }
  }
  return [tex(a), tex(b)];
}
const ELEMENTS = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd'.split(' ');
/** Ceramic laboratory floor: the first 64 elements in order. */
function periodicTile() {
  const S = 1024, n = 8, w = S / n, R = seeded(5), a = document.createElement('canvas'), b = document.createElement('canvas'); a.width = a.height = b.width = b.height = S;
  const x = a.getContext('2d'), y = b.getContext('2d'); x.fillStyle = '#8b8b8b'; x.fillRect(0, 0, S, S); y.fillStyle = '#000'; y.fillRect(0, 0, S, S); x.textAlign = y.textAlign = 'center';
  ELEMENTS.forEach((e, i) => {
    const cx = (i % n) * w, cy = (i / n | 0) * w, g = 205 + (R() * 34 | 0), hot = R() < 0.3; x.fillStyle = `rgb(${g},${g},${g})`; x.beginPath(); x.roundRect(cx + 4, cy + 4, w - 8, w - 8, 12); x.fill(); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(cx + 14, cy + 9, w - 28, 4);
    x.fillStyle = 'rgba(20,24,40,.5)'; x.font = '800 54px sans-serif'; x.fillText(e, cx + w / 2, cy + w / 2 + 24); x.font = '700 20px sans-serif'; x.fillText(String(i + 1), cx + 26, cy + 34);
    if (hot) { y.fillStyle = '#fff'; y.font = '800 54px sans-serif'; y.fillText(e, cx + w / 2, cy + w / 2 + 24); y.strokeStyle = '#888'; y.lineWidth = 3; y.beginPath(); y.roundRect(cx + 7, cy + 7, w - 14, w - 14, 10); y.stroke(); }
  });
  return [tex(a), tex(b)];
}
/** Drafting paper: grid, circles, gears and dimension lines. */
function blueprintTile() {
  const S = 1024, R = seeded(9), a = document.createElement('canvas'), b = document.createElement('canvas'); a.width = a.height = b.width = b.height = S; const x = a.getContext('2d'), y = b.getContext('2d'); x.fillStyle = '#9d9d9d'; x.fillRect(0, 0, S, S); y.fillStyle = '#000'; y.fillRect(0, 0, S, S);
  for (let i = 0; i <= 32; i++) { const m = i % 4 === 0; x.strokeStyle = `rgba(255,255,255,${m ? 0.55 : 0.2})`; x.lineWidth = m ? 4 : 2; const u = i * 32; x.beginPath(); x.moveTo(u, 0); x.lineTo(u, S); x.moveTo(0, u); x.lineTo(S, u); x.stroke(); }
  const L = (f, w = 4, g = 0.8) => { for (const [c, k] of [[x, 1], [y, g]]) { c.strokeStyle = `rgba(255,255,255,${k})`; c.lineWidth = w; c.beginPath(); f(c); c.stroke(); } };
  for (const [cx, cy, r] of [[250, 270, 130], [720, 700, 170], [770, 230, 90], [250, 770, 100]]) { L((c) => c.arc(cx, cy, r, 0, TAU)); L((c) => c.arc(cx, cy, r * 0.35, 0, TAU), 3); const t = Math.round(r / 8); L((c) => { for (let i = 0; i < t; i++) { const q = i / t * TAU; c.moveTo(cx + Math.cos(q) * r, cy + Math.sin(q) * r); c.lineTo(cx + Math.cos(q) * (r + 14), cy + Math.sin(q) * (r + 14)); } }, 7); L((c) => { c.moveTo(cx - r - 30, cy); c.lineTo(cx + r + 30, cy); c.moveTo(cx, cy - r - 30); c.lineTo(cx, cy + r + 30); }, 2, 0.4); x.fillStyle = '#fff'; x.font = '700 26px monospace'; x.fillText('r = ' + r, cx + r * 0.45, cy - r * 0.75); }
  L((c) => { c.moveTo(430, 470); c.lineTo(600, 470); c.lineTo(515, 330); c.closePath(); }, 5); L((c) => { c.moveTo(60, 500); c.lineTo(330, 500); c.moveTo(60, 485); c.lineTo(60, 515); c.moveTo(330, 485); c.lineTo(330, 515); }, 3, 0.4); void R;
  return [tex(a), tex(b)];
}
const tiles = {};
export const groundTile = (k = 'pcb') => tiles[k] || (tiles[k] = k === 'field' ? fieldTile() : k === 'periodic' ? periodicTile() : k === 'blueprint' ? blueprintTile() : pcbTile(7));
export { stripes };

export function makeSky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, haze: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, sd: { value: new THREE.Vector3(0.4, 0.35, -0.8).normalize() }, stars: { value: 0 }, storm: { value: 0 }, aur: { value: 0 }, clear: { value: 0 }, uTime: U.time },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader: `varying vec3 d;uniform vec3 top,mid,low,haze,sun,sd;uniform float stars,storm,aur,uTime,clear;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){return n(p)*.5+n(p*2.1+3.)*.28+n(p*4.3+9.)*.15;}
      float cd(vec2 u){float a=fb(u*.8+uTime*.004),b=fb(u*3.1-uTime*.007);return smoothstep(.50,.84,a*.74+b*.32);}
      void main(){vec3 v=normalize(d);float y=v.y;
        vec3 c=mix(mid,top,pow(clamp(y*1.2,0.,1.),.55));c=mix(haze,c,smoothstep(-.03,.26,y));
        float s=max(dot(v,sd),0.);c+=sun*(pow(s,1400.)*26.+pow(s,60.)*.45+pow(s,6.)*.22)*smoothstep(-.03,.12,y);
        if(y>.005){vec2 u=v.xz/(y+.16);float k=cd(u)*(1.-clear);vec2 to=normalize(sd.xz-v.xz*.5+1e-4)*.16;float sh=clamp((cd(u+to)+cd(u+to*2.4)*.7)*.62,0.,1.);
          vec3 li=mix(vec3(1.),sun,.55)*(1.12+pow(s,8.)*1.5),dk=mix(mid,top,.45)*.62+haze*.16;vec3 cl=mix(li,dk,sh*.82);cl=mix(cl,low*.55,storm*.85);c=mix(c,cl,k*smoothstep(.0,.17,y)*(.86-.25*smoothstep(.5,1.,y)));
          vec2 sg=v.xz/(y+.35)*70.,g=floor(sg),sf=fract(sg)-.5-(vec2(h(g+3.),h(g+5.))-.5)*.5;float sr=length(sf),st=step(.9925,h(g))*(.45+.55*sin(uTime*(1.+h(g+9.)*2.)+h(g+7.)*40.))*(smoothstep(.13,.03,sr)*2.2+smoothstep(.3,.0,sr)*.35)*(.4+h(g+11.));c+=st*stars*2.*smoothstep(.05,.4,y)*(1.-k);
          if(aur>0.){vec2 q=v.xz/(y+.32);for(int i=0;i<2;i++){float fi=float(i),f=n(q*vec2(.75,.42)+vec2(uTime*.018+fi*7.,fi*3.))+.22*n(q*2.6+uTime*.03);float b=smoothstep(.13,.0,abs(f-.62));float st2=.45+.55*n(vec2(atan(v.x,v.z)*34.+f*9.,uTime*.22+fi*5.));c+=aur*b*st2*smoothstep(.06,.24,y)*smoothstep(.92,.35,y)*mix(vec3(.16,.95,.62),vec3(.62,.32,1.),smoothstep(.18,.6,y+fi*.12))*(1.-k*.85);}}
          c+=storm*step(.985,sin(uTime*1.7)*sin(uTime*.61+2.))*.5*k;}
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), m); s.frustumCulled = false; s.renderOrder = -10;
  return s;
}
/** The sea around each island. Reads the ground heights to draw foam and shallows. */
export function makeSea() {
  const m = new THREE.ShaderMaterial({
    fog: false, transparent: true, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, far: { value: new THREE.Color() }, sun: { value: new THREE.Color('#fff') }, sd: { value: new THREE.Vector3(0.4, 0.4, -0.7).normalize() }, liquid: { value: 0 }, uTime: U.time, hm: { value: null }, S: { value: 90 }, lev: { value: 0 }, top: { value: new THREE.Color() }, tNb: { value: noiseMaps()[1] }, tNa: { value: noiseMaps()[0] } },
    vertexShader: 'varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: `varying vec3 w;uniform vec3 a,b,far,sun,sd,top;uniform float uTime,liquid,S,lev;uniform sampler2D hm,tNa,tNb;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float gh(vec2 p){vec2 q=clamp(p+S,vec2(0.),vec2(S*2.-1.001)),i=floor(q),f=q-i;float W=S*2.+1.;
        #define T(o) texture2D(hm,(i+o+.5)/W).r
        return mix(mix(T(vec2(0,0)),T(vec2(1,0)),f.x),mix(T(vec2(0,1)),T(vec2(1,1)),f.x),f.y);}
      void main(){float t=uTime;vec2 p=w.xz;float edge=max(abs(p.x),abs(p.y));
        float dep=edge<S-1.?lev-gh(p):6.;dep=mix(dep,6.,smoothstep(S-16.,S-2.,edge));
        float k=n(p*.09+t*.1)*.55+n(p*.22-t*.13)*.3+n(p*.6+t*.2)*.15,d=length(p-cameraPosition.xz),fl=1./(1.+d*.02);
        // Ripples of three sizes, sliding over each other
        vec2 g=(texture2D(tNb,p*.012+t*vec2(.004,.0025)).ba-.5)*1.5+(texture2D(tNb,p*.037-t*vec2(.007,-.005)).ba-.5)*1.25+(texture2D(tNb,p*.085+t*vec2(-.012,.014)).rg-.5)*2.2*fl;g/=1.+d*.022;
        vec3 N=normalize(vec3(g.x*.62,1.,g.y*.62)),V=normalize(cameraPosition-w);
        vec3 deep=mix(a,b,smoothstep(.3,.8,k)*.4);vec3 c=mix(b,deep,smoothstep(.15,3.2,dep));
        float ca=texture2D(tNa,p*.06+g*.05+t*.006).a,cb=texture2D(tNa,p*.083-g*.05-t*.008).a;c+=(b*.8+.12)*smoothstep(.16,.0,min(ca,cb)+.03)*(.3+.5*liquid)*smoothstep(4.5,.3,dep);
        c*=.72+.5*smoothstep(-.35,.45,g.x+g.y);
        // Foam: a torn edge at the shore and thin lines rolling in
        float nz=texture2D(tNa,p*.11+t*.01).r,nf=texture2D(tNa,p*.34-t*.012).r,wv=fract(dep*.8-t*.16+(nz-.5)*.9);
        float foam=smoothstep(.34,.02,dep+(nz-.5)*.5)*smoothstep(.3,.62,nf+.18)+smoothstep(.0,.05,wv)*smoothstep(.17,.05,wv)*smoothstep(1.75,.5,dep)*smoothstep(.44,.62,nf)*.8;
        // The sky in the water, stronger at a low angle, and the path of the sun
        vec3 R=reflect(-V,N);float fr=.03+.97*pow(1.-max(dot(V,N),0.),4.5);vec3 sk=mix(far,top,clamp(R.y*1.5,0.,1.));c=mix(c,sk,clamp(fr*.92,0.,.82)*(1.-.4*liquid));
        float rs=max(dot(R,normalize(sd)),0.);c+=sun*(pow(rs,420.)*14.+pow(rs,48.)*.35)*(1.-clamp(foam,0.,1.));
        c=mix(c,vec3(.93,.98,1.)*(.55+.45*dot(far,vec3(.33))+.25),clamp(foam,0.,1.)*.82);
        c=mix(c,far,smoothstep(80.,250.,d));
        gl_FragColor=vec4(c,clamp(smoothstep(-.02,.95,dep)*.62+.3+foam*.5+fr*.4,0.,1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), m); s.rotation.x = -Math.PI / 2; s.renderOrder = 1; s.frustumCulled = false;
  return s;
}
