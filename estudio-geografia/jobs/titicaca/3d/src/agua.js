// Ambiente submarino: niebla que coincide con el fondo, cáusticas, rayos, partículas.
import { THREE, V, rng, canvasTex, DUR } from './base.js';
export const U = { uT: { value: 0 }, uC: { value: 1 }, uK: { value: .085 }, uLim: { value: 1 } };
export const GLSL = `
uniform float uT,uC,uK;
vec3 agua(vec3 d){ vec3 c=mix(vec3(.002,.020,.036),vec3(.008,.095,.135),smoothstep(-.55,.12,d.y)); c=mix(c,vec3(.10,.42,.43),smoothstep(.05,.62,d.y)); c=mix(c,vec3(.42,.86,.78),smoothstep(.55,1.,d.y));
 float s=max(dot(d,normalize(vec3(-.25,.92,-.42))),0.); return c+vec3(.35,.62,.52)*pow(s,7.)*.5; }
float hh(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z); }
float caus(vec2 p){ p=mod(p*1.55,6.2831853)-250.; vec2 i=p; float c=1.; float tt=uT*.75; for(int n=0;n<4;n++){ float t=tt*(1.-3.5/float(n+1)); i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x)); c+=1./length(vec2(p.x/(sin(i.x+t)/.005),p.y/(cos(i.y+t)/.005))); } c/=4.; c=1.17-pow(c,1.4); return min(pow(abs(c),8.),3.); }`;
export function submarino(mat, o = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms ?? {}); const li = (o.limo ?? 0).toFixed(3), ca = (o.caus ?? 1).toFixed(3);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;' + (o.vHead ?? '') + (o.mece ? '\nuniform float uT;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.mece ? 'float aa=position.y; vec4 ip=instanceMatrix*vec4(0.,0.,0.,1.); transformed.x+=aa*aa*(.35*sin(uT*1.3+ip.x*1.7+ip.z)+.15*sin(uT*2.9+ip.x*4.)); transformed.z+=aa*aa*.25*sin(uT*1.1+ip.z*2.);\n' : ''))
      .replace('#include <project_vertex>', `#include <project_vertex>
 vec4 wq=vec4(transformed,1.); vec3 wn=objectNormal;
 #ifdef USE_INSTANCING
 wq=instanceMatrix*wq; wn=mat3(instanceMatrix)*wn;
 #endif
 vWP=(modelMatrix*wq).xyz; vWN=normalize(mat3(modelMatrix)*wn);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;' + GLSL + (o.fHead ?? ''))
      .replace('#include <color_fragment>', `#include <color_fragment>\n float lim=smoothstep(.45,.9,normalize(vWN).y+.25*sin(vWP.x*7.+vWP.z*5.)*sin(vWP.z*9.))*${li}; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.18,.10),lim);\n` + (o.det ? `{ vec3 dp=vWP*${o.det.toFixed(1)}; float a1=vn(dp),a2=vn(dp*2.7+4.),a3=vn(dp*7.3+9.); float k=.5+.55*a1+.45*a2+.35*(a3-.5); k*=mix(1.,.45,smoothstep(.62,.78,vn(dp*.55+2.))*.6); diffuseColor.rgb*=k*k*.95; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.86,.5),smoothstep(.45,.75,vn(dp*.35+7.))); }\n` : '') + (o.fCol ?? ''))
      .replace('#include <opaque_fragment>', `float cu=caus(vWP.xz+vWP.y*vec2(.27,.45))*(.25+.75*max(normalize(vWN).y,0.)); outgoingLight+=diffuseColor.rgb*vec3(.75,1.,.9)*cu*uC*${ca}*2.6;\n` + (o.fOut ?? '') + '\n#include <opaque_fragment>')
      .replace('#include <fog_fragment>', 'vec3 vd=vWP-cameraPosition; float dl=length(vd); vec3 dir=vd/dl; vec3 tr=exp(-dl*uK*vec3(1.75,.9,.85)); gl_FragColor.rgb=gl_FragColor.rgb*tr+agua(dir)*(1.-exp(-dl*uK*1.35));' + (o.sinNiebla ? 'gl_FragColor.rgb=outgoingLight;' : ''));
  };
  mat.customProgramCacheKey = () => JSON.stringify([o.det, o.limo, o.caus, o.mece, o.fOut, o.fCol, o.sinNiebla]); return mat;
}
export function fondoAgua() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 p; void main(){ p=(modelMatrix*vec4(position,1.)).xyz-cameraPosition; gl_Position=projectionMatrix*viewMatrix*vec4(p+cameraPosition,1.); }', fragmentShader: 'varying vec3 p;' + GLSL + 'void main(){ gl_FragColor=vec4(agua(normalize(p)),1.); }' });
  const s = new THREE.Mesh(new THREE.SphereGeometry(120, 40, 24), m); s.renderOrder = -10; s.frustumCulled = false; return s;
}
// superficie vista desde abajo
export function superficieAbajo(y = 6) {
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 p; void main(){ p=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
    fragmentShader: 'varying vec3 p;' + GLSL + 'void main(){ vec3 d=p-cameraPosition; float l=length(d); d/=l; float a=caus(p.xz*.33), b=caus(p.zx*.17+3.); vec3 c=vec3(.10,.42,.42)+vec3(.7,1.,.85)*(a*.55+b*.6); float w=smoothstep(.35,.95,d.y); c+=vec3(.75,1.,.9)*w*.5; float f=exp(-l*.10); gl_FragColor=vec4(mix(agua(d),c,f),1.)*vec4(1.,1.,1.,smoothstep(.0,.25,f)); }' });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), m); s.rotation.x = Math.PI / 2; s.position.y = y; return s;
}
export function rayos(n = 9, seed = 3, o = {}) {
  const g = new THREE.Group(), r = rng(seed); for (let i = 0; i < n; i++) {
    const w = .5 + r() * 1.3, m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: U.uT, f: { value: r() * 9 }, k: { value: (o.k ?? .2) * (.5 + r()) } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 u; uniform float uT,f,k; void main(){ float x=u.x*2.-1.; float a=exp(-x*x*6.)*(.62+.38*sin(u.x*23.+f*3.+uT*.7)*sin(u.x*41.-uT*.5+f)); a*=smoothstep(0.,.45,u.y)*(.55+.45*sin(uT*.55+f)); gl_FragColor=vec4(vec3(.55,1.,.86)*max(a,0.)*k,1.); }' });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); q.scale.set(w * (1 + r()), 9, 1); q.position.set((r() - .5) * 9, 3.2, -4.8 + r() * 5.5); q.rotation.z = -.2 + (r() - .5) * .12; q.renderOrder = 5; g.add(q);
  } return g;
}
const punto = canvasTex(64, 64, (g) => { const a = g.createRadialGradient(32, 32, 0, 32, 32, 32); a.addColorStop(0, 'rgba(255,255,255,1)'); a.addColorStop(.35, 'rgba(255,255,255,.5)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); });
export function particulas(n = 420, seed = 8, o = {}) {
  const r = rng(seed), p = [], s = []; for (let i = 0; i < n; i++) { p.push((r() - .5) * 9, r() * 6, (r() - .5) * 11); s.push(r()); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('s', new THREE.Float32BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: U.uT, m: { value: punto }, c: { value: new THREE.Color(o.color ?? 0xbfeee0) }, k: { value: o.k ?? .5 } }, vertexShader: 'attribute float s; uniform float uT; varying float a; void main(){ vec3 p=position; p.x+=.25*sin(uT*.4+s*40.); p.y=mod(p.y+uT*(.03+.06*s),6.); p.z+=.2*cos(uT*.33+s*70.); vec4 q=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; float d=-q.z; gl_PointSize=clamp((5.+16.*s*s)*2.2/d,1.5,26.); a=smoothstep(.25,1.2,d)*exp(-d*.16)*(.4+.6*s); }', fragmentShader: 'uniform sampler2D m; uniform vec3 c; uniform float k; varying float a; void main(){ gl_FragColor=vec4(c*texture2D(m,gl_PointCoord).a*a*k,1.); }' });
  const q = new THREE.Points(G, m); q.frustumCulled = false; q.renderOrder = 6; return q;
}
// nube de sedimento: ráfaga en función de lt
export function polvo(n = 160, seed = 4) {
  const r = rng(seed), d = [], s = []; for (let i = 0; i < n; i++) { const a = r() * 6.283; d.push(Math.cos(a) * (.3 + r()), .15 + r() * .6, Math.sin(a) * (.3 + r())); s.push(r()); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(d, 3)); G.setAttribute('s', new THREE.Float32BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { lt: { value: -1 }, m: { value: punto } }, vertexShader: 'attribute float s; uniform float lt; varying float a; void main(){ float k=1.-exp(-max(lt,0.)*2.4); vec3 p=position*k*(.55+.6*s); vec4 q=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=(90.+190.*s)*(.35+k)/-q.z*1.6; a=lt<0.?0.:exp(-lt*1.3)*smoothstep(0.,.08,lt)*.26; }', fragmentShader: 'uniform sampler2D m; varying float a; void main(){ gl_FragColor=vec4(.33,.36,.27,texture2D(m,gl_PointCoord).a*a); }' });
  const q = new THREE.Points(G, m); q.frustumCulled = false; q.renderOrder = 7; q.userData.set = lt => { m.uniforms.lt.value = lt; q.visible = lt >= 0 && lt < 4; }; return q;
}
