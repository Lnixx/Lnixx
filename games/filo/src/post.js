// The camera: contact shadows, glow around bright things and film colours.
import { THREE } from './util.js';
import { noiseMaps } from './surface.js';
import { INK_HEAD, INK_BODY, inkUniforms, setInk } from './ink.js';

const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (fragmentShader, uniforms, o) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...o });
const T = () => ({ value: null });
export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad); this.on = false;
    // Contact shadow: how much of the space around each point is blocked
    this.ao = pass(`varying vec2 v;uniform sampler2D d;uniform mat4 ip;uniform vec2 px;uniform float sc;
      vec3 P(vec2 u){vec4 q=ip*vec4(vec3(u,texture2D(d,u).r)*2.-1.,1.);return q.xyz/q.w;}
      void main(){vec3 p=P(v);float z=-p.z;if(z>95.){gl_FragColor=vec4(1.);return;}
        vec3 l=p-P(v-vec2(px.x,0.)),r=P(v+vec2(px.x,0.))-p,b=p-P(v-vec2(0.,px.y)),t=P(v+vec2(0.,px.y))-p;
        vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t));
        float a0=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))),s=0.;
        for(int i=0;i<SAMPLES;i++){float f=(float(i)+.5)/float(SAMPLES),a=a0+f*15.1,R=mix(.25,1.5,f);vec2 o=vec2(cos(a),sin(a))*vec2(px.x/px.y,1.)*min(R*sc/z,.16);
          vec3 q=P(v+o)-p;float k=dot(q,q);s+=max(0.,dot(q,n)/sqrt(k+1e-4)-.1)*smoothstep(R*R*2.6,0.,k);}
        gl_FragColor=vec4(vec3(mix(clamp(1.-s*2.1/float(SAMPLES),0.,1.),1.,smoothstep(45.,95.,z))),1.);}`, { d: T(), ip: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, sc: { value: 1 } }, { defines: { SAMPLES: 12 } });
    this.blur = pass(`varying vec2 v;uniform sampler2D t,d;uniform vec2 px;uniform vec2 nf;float L(vec2 u){float z=texture2D(d,u).r;return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}
      void main(){float z=L(v),s=0.,w=0.;for(int i=-1;i<=2;i++)for(int j=-1;j<=2;j++){vec2 u=v+(vec2(i,j)-.5)*px;float k=1./(1.+abs(L(u)-z)*6./(1.+z*.08));s+=texture2D(t,u).r*k;w+=k;}gl_FragColor=vec4(vec3(s/w),1.);}`, { t: T(), d: T(), px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2() } });
    // Glow: shrink the picture step by step, then add it back up softly
    this.down = pass(`varying vec2 v;uniform sampler2D t;uniform vec2 px;uniform float first;vec3 S(vec2 o){vec3 c=min(texture2D(t,v+o*px).rgb,vec3(24.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.9,1.7,l);c/=1.+l*.12;}return c;}
      void main(){gl_FragColor=vec4((S(vec2(-1.,-1.))+S(vec2(1.,-1.))+S(vec2(-1.,1.))+S(vec2(1.,1.)))*.25,1.);}`, { t: T(), px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = pass(`varying vec2 v;uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture2D(t,v).rgb*4.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){if(i==0&&j==0)continue;c+=texture2D(t,v+vec2(i,j)*px).rgb*(i==0||j==0?2.:1.);}gl_FragColor=vec4(c/16.,1.);}`, { t: T(), px: { value: new THREE.Vector2() } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
    // Rays: bright sky near the sun, smeared outwards from it
    this.ray = pass(`varying vec2 v;uniform sampler2D t,d;uniform vec2 sun;uniform float as;void main(){vec2 s=(sun-v)*.92/24.;float j=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));vec2 u=v+s*j;float a=0.,w=1.;for(int i=0;i<24;i++){if(u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.){float k=step(.99999,texture2D(d,u).r);vec3 c=min(texture2D(t,u).rgb,vec3(3.));vec2 o=(u-sun)*vec2(as,1.);a+=k*dot(c,vec3(.33))*exp(-dot(o,o)*7.)*w;}u+=s;w*=.955;}gl_FragColor=vec4(vec3(a/15.),1.);}`, { t: T(), d: T(), sun: { value: new THREE.Vector2() }, as: { value: 1 } });
    this.out = pass(`varying vec2 v;uniform sampler2D t,a,b;uniform float glow,useAo,as,time,rayK,flash,y0;uniform vec2 mist;uniform vec3 shade,fogC,sunC,sd,cp;uniform sampler2D d,rt,tN;uniform mat4 iv;uniform float time2;
      ${INK_HEAD}
      void main(){vec3 c=texture2D(t,v).rgb;float o=mix(1.,texture2D(a,v).r,useAo);c*=mix(shade,vec3(1.),o);
        // Mist that lies in the low places and drifts
        float z=texture2D(d,v).r;vec4 q4=iv*vec4(vec3(v,z)*2.-1.,1.);vec3 wp=q4.xyz/q4.w,rd=wp-cp;float L=length(rd);rd/=L;float far=step(.99999,z);L=min(L,mix(900.,230.,far));float dy=rd.y*L,k0=exp(-mist.y*max(cp.y-y0,-2.)),I=abs(dy*mist.y)<.01?1.:(1.-exp(-mist.y*dy))/(mist.y*dy);
        vec3 e=cp+rd*min(L,60.);float nz=texture2D(tN,e.xz*.006+time2*vec2(.004,.0025)).r*.65+texture2D(tN,e.xz*.021-time2*vec2(.006,-.003)).r*.35;
        float m=1.-exp(-mist.x*k0*clamp(I,0.,30.)*max(0.,L-9.)*mix(.25,1.9,smoothstep(.3,.68,nz)));float sg=pow(max(dot(rd,sd),0.),5.);c=mix(c,fogC*1.04+sunC*sg*.4,min(m,.72)*(1.-far*.35));
        {vec2 h=.9/vec2(textureSize(rt,0));c+=sunC*rayK*.2*(texture2D(rt,v).r+texture2D(rt,v+h).r+texture2D(rt,v-h).r+texture2D(rt,v+vec2(h.x,-h.y)).r+texture2D(rt,v+vec2(-h.x,h.y)).r);}c+=vec3(.35,.45,.75)*flash*.35*(.4+c);c+=texture2D(b,v).rgb*glow;
        float l=dot(c,vec3(.2126,.7152,.0722));c=max(vec3(0.),mix(vec3(l),c,1.08));c*=mix(vec3(.96,.985,1.05),vec3(1.03,1.,.95),smoothstep(.02,.7,l));
        vec2 q=(v-.5)*vec2(min(as,1.5),1.);c*=mix(1.,.62,smoothstep(.35,1.05,length(q)));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        ${INK_BODY}
        gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2))+time)*43758.5)-.5)*.012;}`, { t: T(), a: T(), b: T(), glow: { value: 0.1 }, useAo: { value: 1 }, as: { value: 1 }, time: { value: 0 }, time2: { value: 0 }, d: T(), rt: T(), tN: { value: noiseMaps()[0] }, iv: { value: new THREE.Matrix4() }, cp: { value: new THREE.Vector3() }, sd: { value: new THREE.Vector3(0, 1, 0) }, fogC: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, mist: { value: new THREE.Vector2() }, y0: { value: 0 }, rayK: { value: 0 }, flash: { value: 0 }, shade: { value: new THREE.Color('#1c1526') }, ...inkUniforms() }, { toneMapped: true });
  }
  /** The air of the land: colour, how thick it lies and how strong the sun rays are. */
  air(fog, sun, sd, y0, mist, rays) { const u = this.out.uniforms; u.fogC.value.copy(fog); u.sunC.value.copy(sun); u.sd.value.copy(sd); u.y0.value = y0; u.mist.value.set(...mist); this.rays = rays; }
  /** Which land's printing to use. */
  print(id, soft) { setInk(this.out.uniforms, id, soft); }
  size(w, h, q, bare) {
    this.free(); this.on = !bare; if (!this.on) return; this.lite = q === 'low'; const H = THREE.HalfFloatType, o = { type: H, depthBuffer: false, generateMipmaps: false }; w = Math.max(2, w | 0); h = Math.max(2, h | 0); this.hdr = new THREE.WebGLRenderTarget(w, h, { type: H, samples: q === 'high' ? 4 : q === 'low' ? 0 : 2 }); this.hdr.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    const aw = Math.max(1, w >> 1), ah = Math.max(1, h >> 1); this.G = new THREE.WebGLRenderTarget(Math.max(1, w >> 2), Math.max(1, h >> 2), o); this.A = [0, 1].map(() => new THREE.WebGLRenderTarget(aw, ah, { depthBuffer: false })); this.B = []; for (let i = 1; i < 7; i++) { const x = w >> i, y = h >> i; if (Math.min(x, y) < 6) break; this.B.push(new THREE.WebGLRenderTarget(x, y, o)); } this.w = w; this.h = h; this.q = q; const n = q === 'high' ? 12 : 7; if (this.ao.defines.SAMPLES !== n) { this.ao.defines.SAMPLES = n; this.ao.needsUpdate = true; }
  }
  free() { for (const t of [this.hdr, this.G, ...(this.A || []), ...(this.B || [])]) { t?.depthTexture?.dispose(); t?.dispose(); } this.hdr = null; this.A = this.B = null; }
  go(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  render(scene, camera, time) {
    const r = this.r; if (!this.on || !this.hdr) { r.setRenderTarget(null); r.render(scene, camera); return; }
    r.setRenderTarget(this.hdr); r.render(scene, camera); const auto = r.autoClear, sh = r.shadowMap.autoUpdate; r.autoClear = false; r.shadowMap.autoUpdate = false; const d = this.hdr.depthTexture, [a, b] = this.A;
    let u; const O = this.out.uniforms; if (!this.lite) { u = this.ao.uniforms; u.d.value = d; u.ip.value.copy(camera.projectionMatrixInverse); u.px.value.set(1 / a.width, 1 / a.height); u.sc.value = camera.projectionMatrix.elements[5] * 0.5; this.go(this.ao, a); u = this.blur.uniforms; u.t.value = a.texture; u.d.value = d; u.px.value.set(1 / a.width, 1 / a.height); u.nf.value.set(camera.near, camera.far); this.go(this.blur, b);
    let src = this.hdr, i = 0; u = this.down.uniforms; for (const t of this.B) { u.t.value = src.texture; u.px.value.set(0.5 / t.width, 0.5 / t.height); u.first.value = i++ ? 0 : 1; this.go(this.down, t); src = t; } u = this.up.uniforms; for (let k = this.B.length - 1; k > 0; k--) { const s = this.B[k]; u.t.value = s.texture; u.px.value.set(1 / s.width, 1 / s.height); this.go(this.up, this.B[k - 1]); } }
    O.d.value = d; O.iPx.value.set(1 / this.w, 1 / this.h); O.iW.value = Math.max(1, this.h / 720); O.iNf.value.set(camera.near, camera.far); O.useAo.value = this.lite ? 0 : 1; O.iSoft.value = this.soft ? 1 : 0; O.glow.value = this.lite ? 0 : this.soft ? 0.055 : 0.1; O.iv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); O.cp.value.setFromMatrixPosition(camera.matrixWorld); O.time2.value = time; O.flash.value = this.flash || 0;
    const s = this.sv ||= new THREE.Vector3(), f = this.fv ||= new THREE.Vector3(); camera.getWorldDirection(f); const front = Math.max(0, Math.min(1, (f.dot(O.sd.value) - 0.25) / 0.45)); O.rayK.value = front * (this.rays || 0) * (this.soft ? 0.5 : 1); O.rt.value = this.G.texture; if (this.lite) O.rayK.value = 0; if (O.rayK.value > 0.01) { s.copy(O.cp.value).addScaledVector(O.sd.value, 300).project(camera); u = this.ray.uniforms; u.t.value = this.hdr.texture; u.d.value = d; u.sun.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5); u.as.value = this.w / this.h; this.go(this.ray, this.G); }
    u = this.out.uniforms; u.t.value = this.hdr.texture; u.a.value = b.texture; u.b.value = this.B[0].texture; u.as.value = this.w / this.h; u.time.value = time % 10; this.go(this.out, null); r.autoClear = auto; r.shadowMap.autoUpdate = sh;
  }
}
