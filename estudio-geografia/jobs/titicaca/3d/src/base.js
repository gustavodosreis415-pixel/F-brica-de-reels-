// Motor común: renderer con HDR + MSAA + bloom, utilidades de tiempo, entorno para el oro.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';
export { THREE, BGU };

export const W = 1080, H = 1920, FPS = 30, DUR = 1015 / 30;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, w) => a + (b - a) * w;
export const lerpV = (a, b, w) => V(lerp(a[0], b[0], w), lerp(a[1], b[1], w), lerp(a[2], b[2], w));
export const sstep = (a, b, t) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
export const ease = x => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const easeOut = x => 1 - Math.pow(1 - clamp(x), 3);
export const easeSine = x => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));
export function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// ruido de valor 2D/3D determinista
const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
export function noise(x, y = 0, z = 0) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let a = x - X, b = y - Y, c = z - Z;
  a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c);
  const L = (p, q, w) => p + (q - p) * w;
  return L(L(L(h3(X, Y, Z), h3(X + 1, Y, Z), a), L(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), a), b), L(L(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), a), L(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), a), b), c);
}
export const fbm = (x, y = 0, z = 0, o = 4) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); n += a; a *= 0.5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; z = z * 2.03 + 3.7; } return s / n; };

export const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H); renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = true;
document.body.appendChild(renderer.domElement);

export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true }), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// entorno para reflejos: franjas de luz sobre degradado. (top/hor/bot = colores, luz = intensidad de los paneles)
export function crearEntorno({ top = 0x9fd6c8, hor = 0x1f6f78, bot = 0x0a2a33, luz = 14, calido = 0xffe2b0 } = {}) {
  const s = new THREE.Scene(); const g = new THREE.SphereGeometry(30, 32, 24), c = [], p = g.attributes.position;
  const T = new THREE.Color(top), Hc = new THREE.Color(hor), B = new THREE.Color(bot);
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 30; const q = y > 0 ? Hc.clone().lerp(T, y) : Hc.clone().lerp(B, -y); c.push(q.r, q.g, q.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const panel = (x, y, z, w, h, col, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(0, 18, 4, 12, 7, 0xffffff, luz); panel(-14, 8, 10, 4, 12, calido, luz * 0.7); panel(15, 6, 6, 3, 14, 0xcdefff, luz * 0.5); panel(4, 4, 18, 9, 2.5, calido, luz * 0.55); panel(0, -8, 14, 14, 3, 0x7a4a10, 1.5);
  const pm = new THREE.PMREMGenerator(renderer); const rt = pm.fromScene(s, 0.02); pm.dispose(); return rt.texture;
}

// ---------- posproceso ----------
const hdr = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
const opt = { type: THREE.HalfFloatType, depthBuffer: false };
const B = [4, 8, 16, 32].map(d => [new THREE.WebGLRenderTarget(W / d | 0, H / d | 0, opt), new THREE.WebGLRenderTarget(W / d | 0, H / d | 0, opt)]);
const vs = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
const mk = (fs, un) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: un, depthTest: false, depthWrite: false, toneMapped: false });
const brillo = mk(`varying vec2 u; uniform sampler2D t; uniform vec2 px; uniform float um; void main(){ vec3 c=vec3(0.); for(int i=0;i<2;i++)for(int j=0;j<2;j++){ vec3 q=min(texture2D(t,u+px*(vec2(float(i),float(j))*2.-1.)).rgb,vec3(12.)); c+=q; } c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*max(l-um,0.)/max(l,1e-4),1.);} `, { t: { value: null }, px: { value: new THREE.Vector2(1 / W, 1 / H) }, um: { value: 1 } });
const blur = mk(`varying vec2 u; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,u).rgb*.227; c+=(texture2D(t,u+d*1.385).rgb+texture2D(t,u-d*1.385).rgb)*.316; c+=(texture2D(t,u+d*3.231).rgb+texture2D(t,u-d*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.);} `, { t: { value: null }, d: { value: new THREE.Vector2() } });
const copia = mk('varying vec2 u; uniform sampler2D t; void main(){ gl_FragColor=texture2D(t,u);} ', { t: { value: null } });
const final = mk(`varying vec2 u; uniform sampler2D t,b0,b1,b2,b3; uniform float bl,vi,ex,sat,f; uniform vec3 tint;
 vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
 float rnd(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+f)*43758.5453); }
 void main(){ vec3 c=texture2D(t,u).rgb; c+=bl*(texture2D(b0,u).rgb*.5+texture2D(b1,u).rgb*.6+texture2D(b2,u).rgb*.7+texture2D(b3,u).rgb*.8);
 c*=ex*tint; vec2 q=(u-.5)*vec2(.85,1.); c*=1.-vi*smoothstep(.25,.85,length(q)); c=aces(c*.9); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,sat);
 c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); c+=(rnd(u)-.5)*.012; gl_FragColor=vec4(c,1.);} `,
  { t: { value: hdr.texture }, b0: { value: B[0][0].texture }, b1: { value: B[1][0].texture }, b2: { value: B[2][0].texture }, b3: { value: B[3][0].texture }, bl: { value: 0.5 }, vi: { value: 0.6 }, ex: { value: 1 }, sat: { value: 1.1 }, f: { value: 0 }, tint: { value: new THREE.Color(1, 1, 1) } });
const q = new FullScreenQuad(copia); const pasa = (m, rt) => { q.material = m; renderer.setRenderTarget(rt); q.render(renderer); };
// o = { bloom, umbral, vineta, expo, sat }
export function dibujar(scene, camera, o = {}, frame = 0) {
  renderer.setRenderTarget(hdr); renderer.clear(); renderer.render(scene, camera);
  brillo.uniforms.t.value = hdr.texture; brillo.uniforms.um.value = o.umbral ?? 1.0; pasa(brillo, B[0][0]);
  for (let i = 0; i < 4; i++) {
    if (i) { copia.uniforms.t.value = B[i - 1][0].texture; pasa(copia, B[i][0]); }
    const [a, b] = B[i]; blur.uniforms.t.value = a.texture; blur.uniforms.d.value.set(1 / a.width, 0); pasa(blur, b); blur.uniforms.t.value = b.texture; blur.uniforms.d.value.set(0, 1 / a.height); pasa(blur, a);
  }
  const u = final.uniforms; u.bl.value = o.bloom ?? 0.45; u.vi.value = o.vineta ?? 0.6; u.ex.value = o.expo ?? 1; u.sat.value = o.sat ?? 1.1; u.f.value = frame % 97; pasa(final, null);
}
export function camara(cam, p0, p1, m0, m1, w, f0 = 42, f1 = f0) {
  cam.position.copy(lerpV(p0, p1, w)); cam.fov = lerp(f0, f1, w); cam.up.set(0, 1, 0); cam.lookAt(lerpV(m0, m1, w)); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
