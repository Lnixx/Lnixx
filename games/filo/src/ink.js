// The print shop: every land is drawn like one of the ten worlds behind the
// mirrors. Ink lines from the depth of the picture, flat steps of light, one
// three-colour ramp and one way of printing shadows for each land.
import { THREE } from './util.js';

// kind: 1 comic dots, 2 pencil lines, 3 cut paper, 4 light grid, 5 water light, 6 crystal
export const PRINT = {
  hub: { kind: 4, ink: '#0c1038', lo: '#1a1f7a', mid: '#2aa8d8', hi: '#ffe9f6', k: 0.2, steps: 0.6, pat: '#6ff4ff' },
  ferro: { kind: 1, ink: '#3a0d1c', lo: '#7a1440', mid: '#ff7a4a', hi: '#ffd890', k: 0.15, steps: 0.7, pat: '#5a0f2a' },
  litmus: { kind: 5, ink: '#06314a', lo: '#0a4a8a', mid: '#12b8b0', hi: '#ffe9a0', k: 0.17, steps: 0.65, pat: '#c8fff0' },
  gear: { kind: 2, ink: '#33204a', lo: '#6a4ab0', mid: '#9cc48c', hi: '#fffaf0', k: 0.14, steps: 0.65, pat: '#4a2f78' },
  vale: { kind: 6, ink: '#081a4a', lo: '#1a2a8a', mid: '#4ab8d0', hi: '#fff4d8', k: 0.2, steps: 0.55, pat: '#ff7ae0' },
  tower: { kind: 3, ink: '#180a30', lo: '#2a1a8a', mid: '#e0486a', hi: '#ffe0a0', k: 0.22, steps: 0.75, pat: '#ffb04a' },
};
const CAVE = { kind: 6, ink: '#070a24', lo: '#1a1a6a', mid: '#3aa0c0', hi: '#fff0d8', k: 0.22, steps: 0.4, pat: '#8af0ff' };
export const printOf = (id) => PRINT[id] || (id === 'cart' ? PRINT.ferro : CAVE);

export const inkUniforms = () => ({ iSoft: { value: 1 }, iK: { value: 1 }, iS: { value: 0.5 }, iG: { value: 0.3 }, iN: { value: 0 }, iW: { value: 1 }, iPx: { value: new THREE.Vector2() }, iNf: { value: new THREE.Vector2(0.1, 900) }, iInk: { value: new THREE.Color() }, iLo: { value: new THREE.Color() }, iMid: { value: new THREE.Color() }, iHi: { value: new THREE.Color() }, iPat: { value: new THREE.Color() } });
export function setInk(u, id, soft = 1) { const q = printOf(id); u.iK.value = soft; u.iS.value = q.steps; u.iG.value = q.k; u.iN.value = q.kind; u.iInk.value.set(q.ink); u.iLo.value.set(q.lo); u.iMid.value.set(q.mid); u.iHi.value.set(q.hi); u.iPat.value.set(q.pat); }

export const INK_HEAD = `uniform float iK,iS,iG,iN,iW,iSoft;uniform vec2 iPx,iNf;uniform vec3 iInk,iLo,iMid,iHi,iPat;
  float iv1(vec2 u){float r=texture2D(d,u).r;return mix(1./iNf.x,1./iNf.y,r);}
  float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}`;
/* works on the finished, tone-mapped picture; wp is the point in the world, z the raw depth */
export const INK_BODY = `if(iK>0.){
  float c0=iv1(v),dist=1./c0;vec2 o=iPx*iW*clamp(24./dist,.72,1.25);
  float a1=iv1(v+vec2(o.x,0.)),a2=iv1(v-vec2(o.x,0.)),b1=iv1(v+vec2(0.,o.y)),b2=iv1(v-vec2(0.,o.y));
  // On any flat surface these cancel out, so only real edges are left
  float e=max(abs(a1+a2-2.*c0),abs(b1+b2-2.*c0))*dist;float mn=min(min(a1,a2),min(b1,b2)),gap=1./max(mn,1e-4)-dist;
  float line=smoothstep(.045,.13,e)*smoothstep(.35,.95,gap);line=max(line,smoothstep(.16,.4,e)*.55*smoothstep(.12,.3,gap));
  float fadeI=mix(1.,.35,smoothstep(45.,190.,dist));if(z>.99999)line=0.;
  vec3 g=gl_FragColor.rgb;float l0=lum(g),sky=step(.99999,z);
  // Flat steps of light, as if printed with a few inks
  float s=l0*5.,q=(floor(s)+smoothstep(.34,.66,fract(s)))/5.;float l1=mix(l0,q,iS*(1.-sky*.75)*(1.-iSoft*.35));
  vec3 ramp=l1<.42?mix(iLo,iMid,smoothstep(.03,.42,l1)):mix(iMid,iHi,smoothstep(.42,.92,l1));ramp*=(l1+.05)/(lum(ramp)+.05);
  g*=(l1+.02)/(l0+.02);float mx=max(g.r,max(g.g,g.b)),mi=min(g.r,min(g.g,g.b)),sat=mx-mi;g=mix(g,ramp,iG*mix(1.,.55,smoothstep(.25,.7,sat)));l0=lum(g);g=mix(vec3(l0),g,mix(1.3,.92,iSoft));float hot=smoothstep(.62,.98,l0)*(1.-sky);g*=1.-.2*hot;
  vec3 g0=g;float sh=1.-smoothstep(.1,.5,l0),nr=1.-smoothstep(30.,110.,dist);
  if(sky<.5){
    if(iN<1.5){vec2 h=mat2(.8,-.6,.6,.8)*gl_FragCoord.xy/(6.*iW);float dd=length(fract(h)-.5),r=.62*sh;g=mix(g,iPat,(1.-smoothstep(r-.1,r+.06,dd))*.42*step(.12,r));}
    else if(iN<2.5){float a=wp.x*.9+wp.y*1.1+wp.z*.7,f=4.6,w=fwidth(a*f),h=abs(fract(a*f)-.5);g=mix(g,iPat,smoothstep(.5-.32*sh-w,.5-.32*sh+w+.02,h)*sh*.6*(1.-smoothstep(.35,.8,w)));}
    else if(iN<3.5){float n=texture2D(tN,wp.xz*.09+wp.y*.07).r;g*=.93+.14*n;g=mix(g,iPat,smoothstep(.72,.8,l1)*.14);}
    else if(iN<4.5){vec3 f=abs(fract(wp*.25)-.5);float w=length(fwidth(wp))*.25,ln=smoothstep(.5-w*1.4-.008,.5,max(f.x,max(f.z,f.y)));g+=iPat*ln*.2*exp(-w*14.)*nr*(.45+.55*sh);}
    else if(iN<5.5){float q1=texture2D(tN,wp.xz*.045+wp.y*.03+(1.-iSoft)*time2*vec2(.011,.008)).r-texture2D(tN,wp.zx*.052+.4-(1.-iSoft)*time2*vec2(.009,.012)).r;g+=iPat*smoothstep(.05,.0,abs(q1))*.16*nr*(1.-sh*.6);}
    else{float n=texture2D(tN,floor(wp.xz*1.4+wp.y)*.137).r;g+=iPat*step(.86,n)*.05*nr;}
  }
  g=mix(g,g0,iSoft*.68);g=mix(g,mix(iInk,g0*.4,iSoft*.45),line*fadeI*mix(.88,.56,iSoft));
  // Gentle: the brightest colours calm down, the darkest open up, nothing glares
  float gm=max(g.r,max(g.g,g.b)),gn=min(g.r,min(g.g,g.b)),vv=smoothstep(.35,.85,gm-gn);vec3 soft=mix(g,vec3(lum(g)),vv*.27);float pale=smoothstep(.5,.92,lum(g))*(1.-smoothstep(.08,.4,gm-gn));soft*=mix(vec3(1.),vec3(1.05,.985,.86),pale);soft=soft*.88+vec3(.054,.05,.056);float sl=lum(soft);soft*=1.-.1*smoothstep(.62,.95,sl);g=mix(g,soft,iSoft);
gl_FragColor.rgb=mix(gl_FragColor.rgb,clamp(g,0.,1.),iK);}`;
