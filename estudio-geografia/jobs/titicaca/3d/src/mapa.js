// Tomas 04 y 12: maqueta 3D del Titicaca. 1 grado = 5 unidades; origen = Isla del Sol; -z = norte.
// Contorno del lago y frontera: Natural Earth 10m. Isla del Sol, Khoa, relieve y altura: esquemáticos.
import { THREE, W, H, V, clamp, lerp, sstep, ease, easeSine, easeOut, rng, canvasTex, crearEntorno } from './base.js';

const S = 5, LON = -69.176, LAT = -16.021;
const P = (lo, la) => [(lo - LON) * 0.961 * S, -(la - LAT) * S];
const LAGO = [[-70.041, -15.735], [-69.973, -15.704], [-69.945, -15.567], [-69.841, -15.703], [-69.756, -15.722], [-69.951, -15.395], [-69.808, -15.343], [-69.721, -15.24], [-69.644, -15.345], [-69.439, -15.496], [-69.37, -15.476], [-69.27, -15.669], [-69.157, -15.675], [-69.018, -15.814], [-69.02, -15.923], [-68.787, -15.954], [-68.772, -15.995], [-68.911, -16.067], [-68.849, -16.182], [-68.837, -16.22], [-68.783, -16.185], [-68.577, -16.253], [-68.582, -16.326], [-68.692, -16.312], [-68.764, -16.416], [-68.957, -16.443], [-68.867, -16.471], [-68.863, -16.601], [-68.96, -16.584], [-69.096, -16.495], [-69.031, -16.342], [-69.082, -16.265], [-69.0, -16.273], [-68.95, -16.209], [-68.883, -16.265], [-68.846, -16.245], [-68.925, -16.183], [-69.016, -16.112], [-69.082, -16.108], [-69.082, -16.121], [-69.137, -16.252], [-69.267, -16.286], [-69.383, -16.183], [-69.486, -16.212], [-69.435, -16.012], [-69.685, -15.969], [-69.743, -15.914], [-69.822, -15.785], [-69.877, -15.861], [-69.798, -15.912], [-69.883, -15.927], [-70.028, -15.841]];
const ISLA = [[-69.210, -15.990], [-69.185, -15.990], [-69.172, -16.010], [-69.150, -16.020], [-69.135, -16.045], [-69.150, -16.055], [-69.170, -16.038], [-69.190, -16.025], [-69.200, -16.005]];
const FRONT = [[-69.297, -15.367], [-69.286, -15.405], [-69.330, -15.424], [-69.351, -15.482], [-69.421, -15.596], [-69.430, -15.626], [-69.412, -15.686], [-69.220, -16.153], [-69.185, -16.195], [-69.121, -16.231], [-69.054, -16.208], [-68.982, -16.210], [-68.919, -16.267], [-68.844, -16.302], [-68.833, -16.329], [-68.856, -16.363], [-69.002, -16.423], [-69.039, -16.492], [-69.040, -16.581]];
const KH = P(-69.215, -15.980);
// cordilleras reales a grandes rasgos: Apolobamba, Real (Illampu, Huayna Potosí, Illimani), bordes del oeste
const CORD = [
  { a: 1.5, s: 0.74, p: [[-68.62, -15.72], [-68.5, -15.86], [-68.3, -16.08], [-68.14, -16.27], [-67.8, -16.63], [-67.4, -16.95]] },
  { a: 1.2, s: 0.75, p: [[-69.5, -14.3], [-69.15, -14.72], [-68.95, -15.02], [-68.7, -15.45], [-68.6, -15.74]] },
  { a: 0.5, s: 0.9, p: [[-70.75, -15.1], [-70.6, -15.7], [-70.5, -16.25], [-70.1, -16.75], [-69.85, -17.2]] },
].map(c => ({ ...c, p: c.p.map(q => P(...q)) }));

// ---- ruido de gradiente propio (con periodo opcional) ----
const G = []; { const r = rng(77); for (let i = 0; i < 256; i++) { const a = r() * 6.28318; G.push([Math.cos(a), Math.sin(a)]); } }
const hs = (x, y) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return (n ^ (n >>> 16)) & 255; };
function gn(x, y, per = 0) {
  const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y; const m = per ? v => ((v % per) + per) % per : v => v;
  const u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10);
  const d = (i, j) => { const g = G[hs(m(X + i), m(Y + j))]; return g[0] * (a - i) + g[1] * (b - j); };
  const p = d(0, 0), q = d(1, 0), r = d(0, 1), s = d(1, 1); return 1.5 * (p + (q - p) * u + (r - p) * v + (p - q - r + s) * u * v);
}
const gf = (x, y, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * gn(x, y); a *= 0.5; const k = x * 1.6 - y * 1.2; y = x * 1.2 + y * 1.6; x = k + 5.3; } return s; };
// multifractal con crestas: los valles quedan lisos y las aristas afiladas
function ridged(x, y, o = 6) { let s = 0, a = 0.5, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(gn(x, y)) * 1.25; n = Math.max(0, n); n *= n * w; s += n * a; w = clamp(n * 1.9); a *= 0.52; const k = x * 1.62 - y * 1.24; y = x * 1.24 + y * 1.62 + 3.1; x = k + 7.7; } return s; }

function curva(pts, n, ten = 0.5) { const c = new THREE.CatmullRomCurve3(pts.map(q => { const [x, z] = P(...q); return V(x, 0, z); }), true, 'centripetal', ten); const o = []; const m = pts.length * n; for (let i = 0; i < m; i++) { const p = c.getPoint(i / m); o.push([p.x, p.z]); } return o; }
function sdf(poly, x, z) { // + dentro
  let m = 1e9, ins = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const ax = poly[i][0], az = poly[i][1], bx = poly[j][0], bz = poly[j][1], ex = bx - ax, ez = bz - az, px = x - ax, pz = z - az; let h = (px * ex + pz * ez) / (ex * ex + ez * ez); h = h < 0 ? 0 : h > 1 ? 1 : h; const dx = px - ex * h, dz = pz - ez * h, d = dx * dx + dz * dz; if (d < m) m = d; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) ins = !ins; }
  m = Math.sqrt(m); return ins ? m : -m;
}
const dLin = (p, x, z) => { let m = 1e9; for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], ex = bx - ax, ez = bz - az; const h = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)); m = Math.min(m, Math.hypot(x - ax - ex * h, z - az - ez * h)); } return m; };

const X0 = -8, X1 = 8, Z0 = -9, Z1 = 5.6, A0 = 1.1, FONDO = -1.3;
const warp = (u, lo, hi) => { const R = u < 0 ? -lo : hi, a = Math.abs(u); return Math.sign(u) * (A0 * a + (R - A0) * a * a * a); };

let Lp, Ip;
const costa = (x, z) => { // d>0 tierra; isl>0 dentro de la isla
  const ni = gf(x * 17 + 2, z * 17, 2) * 0.03 + gf(x * 60, z * 60, 3) * 0.007, nl = gf(x * 5, z * 5, 4) * 0.035;
  const isl = Math.hypot(x, z) < 1.6 ? sdf(Ip, x, z) + ni : -1.4; return [-sdf(Lp, x, z) + nl, isl];
};
function altura(x, z, d, isl) {
  if (isl > -0.02) { // isla: espinazo quebrado y laderas aterrazadas
    if (isl < 0) return isl * 1.2;
    const b = sstep(-0.012, 0.075, isl), r = ridged(x * 10 + 3.4, z * 10 + 1, 5), lo = 0.5 + gn(x * 9 + 1.7, z * 9 + 4.2) * 0.9;
    let h = 0.004 * sstep(0, 0.003, isl) + 0.012 * sstep(0.005, 0.011, isl) + b * (0.026 + 0.034 * r + 0.050 * sstep(0.1, 0.95, lo)) - 0.006 * (1 - b); h = Math.max(h, 0.002);
    const q = 0.0068, k = Math.floor(h / q), f = h / q - k; const te = (k + sstep(0.6, 1, f)) * q; return lerp(h, te, 0.75 * sstep(0.012, 0.03, isl)) + gf(x * 90, z * 90, 3) * 0.0022 * b;
  }
  if (d < 0) return Math.max(-0.35, d * 0.9 - 0.004);
  const wx = x + 0.35 * gf(x * 0.9, z * 0.9, 3), wz = z + 0.35 * gf(x * 0.9 + 9, z * 0.9 - 4, 3);
  const r = ridged(wx * 1.15, wz * 1.15, 7), in1 = sstep(0.05, 0.9, d);
  let h = 0.02 * sstep(0.012, 0.03, d) + 0.05 * sstep(0.05, 0.6, d);
  const col = clamp(gf(x * 0.55 + 4, z * 0.55, 3) * 1.6 + 0.45); h += (0.03 + 0.30 * col) * r * r * in1 + 0.09 * r * sstep(0.02, 0.25, d) * (0.35 + col);
  // península de Copacabana y Tiquina: cerros cercanos a la isla
  const cop = Math.exp(-(((x - 0.75) / 0.9) ** 2 + ((z - 0.95) / 0.6) ** 2)); h += cop * 0.3 * sstep(0.01, 0.3, d) * ridged(x * 2.6, z * 2.6, 6);
  let pr = 0; for (const c of CORD) { const q = dLin(c.p, wx, wz) / c.s; pr = Math.max(pr, c.a * Math.exp(-q * q * 0.9)); }
  if (pr > 0.01) { const g = ridged(wx * 0.95 + 2, wz * 0.95 + 5, 3), f = ridged(wx * 3.1, wz * 3.1, 5); h = h * (1 - clamp(pr) * 0.6) + pr * (0.16 + 0.78 * g + 0.26 * f * (0.3 + g)) * sstep(0.1, 1.1, d); }
  // llanura al sur (altiplano) para que el nombre pintado se lea
  const ll = sstep(2.0, 2.9, z) * (1 - sstep(4.2, 5, x)); return lerp(h, 0.05 * sstep(0.012, 0.2, d) + 0.05 * r * in1, ll * 0.85);
}

function malla(N, conAltura) {
  const n = N + 1, pos = new Float32Array(n * n * 3), dat = new Float32Array(n * n * 3), cav = new Float32Array(n * n), idx = new Uint32Array(N * N * 6);
  const xs = [], zs = []; for (let i = 0; i < n; i++) { xs.push(warp(i / N * 2 - 1, X0, X1)); zs.push(warp(i / N * 2 - 1, Z0, Z1)); }
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { const x = xs[i], z = zs[j], [d, s] = costa(x, z); pos[k * 3] = x; pos[k * 3 + 2] = z; dat[k * 3] = d; dat[k * 3 + 1] = s; pos[k * 3 + 1] = conAltura ? altura(x, z, d, s) : 0; }
  if (conAltura) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { // cavidad = altura menos la media vecina, a dos escalas
    let c = 0; for (const r of [3, 9]) { const a = Math.max(0, i - r), b = Math.min(N, i + r), e = Math.max(0, j - r), f = Math.min(N, j + r); const y = pos[(j * n + i) * 3 + 1]; const m = (pos[(j * n + a) * 3 + 1] + pos[(j * n + b) * 3 + 1] + pos[(e * n + i) * 3 + 1] + pos[(f * n + i) * 3 + 1] + pos[(e * n + a) * 3 + 1] + pos[(e * n + b) * 3 + 1] + pos[(f * n + a) * 3 + 1] + pos[(f * n + b) * 3 + 1]) / 8; c += (y - m) / (xs[b] - xs[a] + 0.002); }
    dat[(j * n + i) * 3 + 2] = c;
  }
  let q = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * n + i, b = a + 1, c = a + n, e = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = e; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('dat', new THREE.BufferAttribute(dat, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); g.computeBoundingSphere(); return { g, xs, zs, pos, n };
}

// textura repetible: rg = pendiente, b = grano, a = manchas
function texRuido(N = 512) {
  const h = new Float32Array(N * N), m = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let s = 0, a = 0.5, f = 8; for (let o = 0; o < 5; o++) { s += a * gn(i / N * f + o * 0.37, j / N * f + o * 0.71, f); a *= 0.55; f *= 2; } h[j * N + i] = s; let e = 0; a = 0.5; f = 3; for (let o = 0; o < 4; o++) { e += a * gn(i / N * f + 0.2, j / N * f + 0.6, f); a *= 0.5; f *= 2; } m[j * N + i] = e; }
  const d = new Uint8Array(N * N * 4), c = v => Math.max(0, Math.min(255, v * 255 | 0)); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, dx = h[j * N + (i + 1) % N] - h[j * N + (i + N - 1) % N], dy = h[((j + 1) % N) * N + i] - h[((j + N - 1) % N) * N + i]; d.set([c(0.5 + dx * 2.2), c(0.5 + dy * 2.2), c(0.5 + h[k] * 0.9), c(0.5 + m[k] * 1.1)], k * 4); }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export async function tomas(ctx) {
  Lp = curva(LAGO, 5); Ip = curva(ISLA, 8);
  const sc = new THREE.Scene(); sc.fog = new THREE.FogExp2(0x9cc4d6, 0.02);
  const ruido = texRuido(); const NN = 12;
  const TX = [-5, 2.2, 10, 2.8]; // x, z, ancho, alto de la pintura
  const txt = canvasTex(2048, 573, (g, w, h) => { g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; const e = w / TX[2]; const pon = (s, x, z, tam, esp) => { g.font = `${tam * e}px "Anton"`; g.letterSpacing = `${esp * e}px`; g.fillText(s, (x - TX[0] + esp / 2) * e, (z - TX[1]) * e); }; pon('PERÚ', -2.5, 3.25, 1.05, 0.12); pon('BOLIVIA', 0.92, 3.8, 0.75, 0.05); }, false);
  const U = { uR: { value: ruido }, uTx: { value: txt }, uTa: { value: 0 }, uTr: { value: new THREE.Vector4(...TX) }, uT: { value: 0 }, uIs: { value: 0 }, uAro: { value: 0 }, uPu: { value: 0 }, uK: { value: new THREE.Vector2(...KH) }, uN: { value: Array.from({ length: NN }, () => new THREE.Vector3()) }, uCi: { value: -1 }, uNo: { value: 0 }, uDet: { value: 1 }, uSp: { value: 8 } };
  const GL = `varying vec3 vW; varying vec3 vD; uniform sampler2D uR,uTx; uniform float uT,uTa,uIs,uAro,uPu,uCi,uNo,uDet,uSp; uniform vec4 uTr; uniform vec2 uK; uniform vec3 uN[${NN}];
   vec4 tri(vec3 p,vec3 w){ return texture2D(uR,p.xz)*w.y+texture2D(uR,p.zy)*w.x+texture2D(uR,p.xy)*w.z; }
   float sombraNube(vec2 p){ float s=0.; float w=(texture2D(uR,p*.22).a-.5)*.9; for(int i=0;i<${NN};i++){ vec2 q=(p-uN[i].xy)/uN[i].z; s=max(s,smoothstep(1.05,.35,length(q*vec2(.8,1.25))+w)); } return s; }
   float noche(vec2 p){ if(uCi<0.) return uNo; float f=uCi-p.x*.05-p.y*.02; return uNo*smoothstep(-.35,.45,-cos(6.28318*f)); }
  `;
  const FIN = `{ float no=noche(vW.xz); vec3 cc=gl_FragColor.rgb; float lu=dot(cc,vec3(.3,.59,.11)); vec3 nn=mix(vec3(lu),cc,.55)*vec3(.16,.27,.52)+vec3(.0,.004,.014); vec3 au=mix(vec3(1.),vec3(1.25,.92,.68),4.*no*(1.-no)*.7); gl_FragColor.rgb=mix(cc*au,nn,no)+oro; }\n#include <fog_fragment>`;
  const parche = (mat, cuerpo, normal) => { mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 dat; varying vec3 vW; varying vec3 vD;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz; vD=dat;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GL).replace('void main() {', 'void main() { vec3 oro=vec3(0.);').replace('#include <color_fragment>', cuerpo).replace('#include <normal_fragment_maps>', normal).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(uSp));').replace('#include <fog_fragment>', FIN);
  }; return mat; };

  // ---- terreno ----
  const T = malla(860, true);
  const mT = parche(new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 }), `
   { vec3 gN=normalize((vec4(vNormal,0.)*viewMatrix).xyz); vec3 gW=pow(abs(gN),vec3(4.)); gW/=gW.x+gW.y+gW.z; float d=vD.x, is=vD.y, h=vW.y; bool isla=is>-.03; float c=isla?is:d; vec4 a=texture2D(uR,vW.xz*.35), b=tri(vW*1.9+.3,gW), e=tri(vW*9.,gW); float g=mix(b.b,e.b,.5)-.5, ma=a.a-.5;
    float sl=abs(gN.y);
    vec3 ocre=mix(vec3(.34,.245,.145),vec3(.56,.43,.265),clamp(.5+ma*1.6+g*.5,0.,1.));
    vec3 verde=mix(vec3(.06,.15,.045),vec3(.20,.29,.085),clamp(.5+g*1.3+ma,0.,1.));
    float ve=isla? .74+ma*.9 : clamp(1.15*exp(-d/.42)+ma*1.1-.12,0.,1.); vec3 k=mix(ocre,verde,clamp(ve,0.,1.));
    k=mix(k,vec3(.25,.165,.095),smoothstep(.16,.5,h+g*.12)*.75);
    vec3 roca=mix(vec3(.22,.155,.115),vec3(.42,.33,.26),clamp(.5+g*1.6,0.,1.)); k=mix(k,roca,smoothstep(isla?.66:.84,isla?.42:.50,sl+g*.12));
    if(isla){ float q=fract(h/.0068); float zt=smoothstep(.012,.03,is); k=mix(k,k*1.25+vec3(.02,.016,.0),smoothstep(.6,.3,q)*.6*zt); k=mix(k,vec3(.30,.215,.135),smoothstep(.55,.72,q)*.6*zt); k=mix(k,vec3(.55,.40,.20)*(1.+g*.6),smoothstep(.06,.12,h+ma*.05)*.30); }
    float ni=smoothstep(.43,.58,h+g*.20+ma*.16+(sl-.7)*.35); k=mix(k,vec3(.86,.91,.98),ni);
    float pl=isla?.0032:.018; k=mix(vec3(.80,.66,.41)*(1.+g*.35),k,smoothstep(pl*.75,pl*1.5,c+g*pl*.8)); if(c<0.) k=mix(vec3(.55,.55,.36),vec3(.10,.34,.36),smoothstep(0.,-.10,c));
    k*=clamp(1.+vD.z*(isla?1.7:2.1),.42,1.45)*(1.+g*.45);
    vec2 tu=(vW.xz-uTr.xy)/uTr.zw; if(uTa>0.&&tu.x>0.&&tu.x<1.&&tu.y>0.&&tu.y<1.){ float bo=texture2D(uTx,vec2(tu.x+.0035,1.-tu.y+.012)).a; float te=texture2D(uTx,vec2(tu.x,1.-tu.y)).a; k=mix(k,k*.32,bo*uTa*.8); k=mix(k,vec3(1.15,1.08,.92),te*uTa*.94); oro+=vec3(.30,.27,.21)*te*uTa; }
    float so=sombraNube(vW.xz); k*=mix(vec3(1.),vec3(.42,.50,.66),so*.85);
    if(isla){ oro=vec3(1.,.56,.10)*uIs*(exp(-max(is,0.)/.004)*.9+exp(-max(is,0.)/.03)*.12); k=mix(k,k*vec3(1.35,1.08,.62)+vec3(.05,.028,.0),uIs*.55); }
    diffuseColor.rgb=k; }`, `
   { vec3 gW=pow(abs(normalize((vec4(vNormal,0.)*viewMatrix).xyz)),vec3(4.)); gW/=gW.x+gW.y+gW.z; vec3 e=tri(vW*2.3,gW).rgb-.5, f=tri(vW*11.,gW).rgb-.5; vec3 p=vec3(-(e.x*.5+f.x*.45*uDet),0.,-(e.y*.5+f.y*.45*uDet)); if(vD.y>-.03) p*=.6; normal=normalize(normal+(viewMatrix*vec4(p,0.)).xyz); }`);
  const terr = new THREE.Mesh(T.g, mT); terr.castShadow = terr.receiveShadow = true; sc.add(terr);

  const mM = new THREE.MeshStandardMaterial({ roughness: 1 });
  // ---- matas en la isla y la península ----
  { const r = rng(31), g = new THREE.IcosahedronGeometry(1, 1), I = new THREE.InstancedMesh(g, mM, 2600), o = new THREE.Object3D(), c = new THREE.Color(); let n = 0; for (let i = 0; i < 40000 && n < 2600; i++) { const x = -0.3 + r() * 0.7, z = -0.25 + r() * 0.5; const s = sdf(Ip, x, z); if (s < 0.004) continue; const [d, q] = costa(x, z); if (q < 0.012 || gf(x * 22, z * 22, 2) < 0.06 * r()) continue; const h = altura(x, z, d, q); if (h > 0.115) continue; const e = 0.0008 + 0.0009 * r(); o.position.set(x, h + e * 0.6, z); o.rotation.set(r() * 3, r() * 3, 0); o.scale.set(e, e * 1.25, e); o.updateMatrix(); I.setMatrixAt(n, o.matrix); I.setColorAt(n, c.setRGB(0.05 + 0.05 * r(), 0.095 + 0.05 * r(), 0.035)); n++; } I.count = n; I.castShadow = true; I.frustumCulled = false; sc.add(I); }
  // ---- agua ----
  const A = malla(420, false);
  const mA = parche(new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0, transparent: true, envMap: crearEntorno({ top: 0x5d9fd0, hor: 0xbfd9e2, bot: 0x0a2a33, luz: 1.6 }), envMapIntensity: 0.55 }), `
   { float c=-max(vD.x,vD.y); vec4 a=texture2D(uR,vW.xz*.16+uT*.004); float n=(a.a-.5); float li=-vD.x, lo=-vD.y;
    vec3 tur=vec3(.045,.50,.52), med=vec3(.010,.205,.34), pro=vec3(.004,.062,.165); float dl=li*(1.+n*.9), di=lo*(1.+n*.7);
    float t1=min(smoothstep(0.,.20,dl),smoothstep(0.,.10,di)), t2=min(smoothstep(.10,1.05,dl),smoothstep(.04,.55,di));
    vec3 k=mix(mix(tur,med,t1),pro,t2); float g=texture2D(uR,vW.xz*1.3+vec2(uT*.02,-uT*.013)).b-.5; k*=1.+g*.35;
    float so=sombraNube(vW.xz); k*=mix(1.,.55,so*.8);
    float esp=smoothstep(.5,.95,sin(c*(vD.y>-.12?700.:230.)-uT*5.+g*9.)*.5+.5)*smoothstep(vD.y>-.12?.016:.045,0.,c)*(.55+g); k=mix(k,vec3(.85,.95,.95),clamp(esp,0.,.75));
    diffuseColor.rgb=k; diffuseColor.a=mix(.58,1.,smoothstep(0.,.075,min(li,lo*1.6)));
    float is=max(lo,0.); float ha=uIs*(exp(-is/.008)*.9+exp(-is/.045)*.45+exp(-is/.16)*.10); oro+=vec3(1.,.47,.045)*ha; float tapa=ha*.8;
    float r=length(vW.xz-uK); float px=fwidth(r)+.0008; float ar=uAro*(exp(-abs(r-.052)/.008)*.6+exp(-r*r/.008)*.20); oro+=vec3(1.,.46,.04)*ar; tapa+=ar;
    for(int i=0;i<3;i++){ float f=fract(uPu+float(i)/3.); float R=.055+f*.17; float m=min(uAro,1.6)*smoothstep(px+.0028,0.,abs(r-R))*pow(1.-f,1.3); oro+=vec3(1.05,.50,.05)*m; tapa+=m; }
    diffuseColor.rgb*=1.-clamp(tapa,0.,.92); }`, `
   { vec2 q=vW.xz; vec2 e=texture2D(uR,q*1.1+vec2(uT*.045,uT*.02)).rg+texture2D(uR,q*1.7-vec2(uT*.03,uT*.05)).rg-1.; vec2 f=texture2D(uR,q*6.+vec2(-uT*.10,uT*.13)).rg+texture2D(uR,q*8.3+vec2(uT*.14,uT*.07)).rg-1.; vec2 p=e*.13+f*.24*uDet; normal=normalize((viewMatrix*vec4(-p.x,1.,-p.y,0.)).xyz); }`);
  const agua = new THREE.Mesh(A.g, mA); agua.receiveShadow = true; agua.renderOrder = 1; sc.add(agua);

  // ---- borde de la placa con estratos ----
  const est = canvasTex(2048, 256, (g, w, h) => { const cs = ['#7d5c33', '#8f6a3a', '#5f4226', '#a5814c', '#6b4a2e', '#4d3a2c', '#7a5a41', '#3b3029', '#54443a', '#2b2624']; const im = g.createImageData(w, h); const col = cs.map(c => new THREE.Color(c).getStyle().match(/\d+/g).map(Number)); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = y / h * 10 + gf(x / 170, y / 90, 4) * 1.6, i = clamp(Math.floor(v), 0, 9), f = v - Math.floor(v), s = (1 - 0.35 * Math.exp(-f * 9)) * (0.88 + 0.5 * gf(x / 9, y / 5, 3)); const c = col[i]; im.data.set([c[0] * s, c[1] * s, c[2] * s, 255], (y * w + x) * 4); } g.putImageData(im, 0, 0); });
  const pared = (get, n) => { const p = [], u = [], ix = []; for (let i = 0; i < n; i++) { const [x, y, z, q] = get(i), Y = Math.max(y, 0.0); p.push(x, Y, z, x, FONDO, z); u.push(q, 1, q, 0); if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k, k - 1, k + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: est, emissive: 0xffffff, emissiveMap: est, emissiveIntensity: 0.35, roughness: 0.95, side: THREE.DoubleSide })); sc.add(m); };
  const at = (i, j) => { const k = (j * T.n + i) * 3; return [T.pos[k], T.pos[k + 1], T.pos[k + 2]]; };
  pared(i => [...at(i, T.n - 1), i / T.n], T.n); pared(i => [...at(0, i), i / T.n], T.n); pared(i => [...at(T.n - 1, i), i / T.n], T.n);

  // ---- frontera discontinua, solo sobre el agua ----
  const alt = (x, z) => { const [d, s] = costa(x, z); return altura(x, z, d, s); };
  const mF = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.45, 1.25), transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  { const c = new THREE.CatmullRomCurve3(FRONT.map(q => { const [x, z] = P(...q); return V(x, 0, z); }), false, 'centripetal'); const L = c.getLength(), paso = 0.15, p = [], ix = []; for (let s = 0; s < L - 0.09; s += paso) { let ok = true; const seg = []; for (let k = 0; k <= 3; k++) { const v = c.getPointAt(clamp((s + 0.09 * k / 3) / L)), tg = c.getTangentAt(clamp((s + 0.09 * k / 3) / L)); if (alt(v.x, v.z) > 0) ok = false; seg.push([v, tg]); } if (!ok) continue; seg.forEach(([v, tg], k) => { const w = 0.0125; const b = p.length / 3; p.push(v.x - tg.z * w, 0.006, v.z + tg.x * w, v.x + tg.z * w, 0.006, v.z - tg.x * w); if (k) ix.push(b - 2, b - 1, b, b, b - 1, b + 1); }); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, mF); m.renderOrder = 3; sc.add(m); }

  // ---- aro de Khoa (esquemático) ----
  const mAro = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }); const aro = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.0034, 16, 96), mAro); aro.rotation.x = Math.PI / 2; aro.position.set(KH[0], 0.006, KH[1]); sc.add(aro);

  // ---- nubes: grupos de bocanadas suaves ----
  const bocas = [0, 1, 2].map(k => canvasTex(256, 256, (g, w, h) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = x / w * 2 - 1, b = y / h * 2 - 1, n = gf(a * 2.2 + k * 9, b * 2.2 + k * 4, 5); const r = Math.hypot(a, b) + n * 0.75; const al = sstep(0.86, 0.12, r) * sstep(1, 0.8, Math.hypot(a, b)); const l = clamp(0.80 - b * 0.22 - a * 0.10 - n * 0.5, 0, 1); im.data.set([lerp(150, 255, l), lerp(174, 252, l), lerp(205, 247, l), al * 255], (y * w + x) * 4); } g.putImageData(im, 0, 0); }));
  const mN = bocas.map(t => new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.8 })); const r = rng(5);
  const CEN = [[-5.2, -3.6, 1.15], [-3.6, -5.6, 1.3], [3.3, -4.6, 1.25], [5.0, -2.2, 1.0], [4.4, 1.6, 0.9], [-5.0, 1.2, 0.9], [0.4, -6.2, 1.4], [-1.75, -1.75, 0.55], [1.25, -2.4, 0.6], [0.7, -3.5, 0.42], [2.5, -2.6, 0.4], [-0.9, -4.0, 0.45]]; const ALT = i => i > 8 ? 0.8 : 1.75;
  const nubes = CEN.map(([x, z, R], i) => { const g = new THREE.Group(); for (let k = 0; k < 13; k++) { const s = new THREE.Sprite(mN[k % 3]); const a = r() * 6.28, q = Math.sqrt(r()) * R * 0.85, e = R * lerp(1.15, 0.55, q / R) * lerp(0.8, 1.2, r()); s.position.set(Math.cos(a) * q * 1.2, R * 0.16 * (1 - q / R) + r() * 0.08, Math.sin(a) * q * 0.6); s.scale.set(e, e * 0.8, 1); s.renderOrder = 5; g.add(s); } g.userData = { x, z, R, v: 0.05 + 0.03 * r() }; sc.add(g); return g; });

  // ---- cielo y luces ----
  const mC = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() } }, vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 p; uniform vec3 a,b,c; void main(){ float y=normalize(p).y; gl_FragColor=vec4(y<0.?mix(a,c,smoothstep(0.,.25,-y)):mix(a,b,smoothstep(0.,.45,y)),1.); }' });
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 20), mC); sc.add(cielo);
  const sol = new THREE.DirectionalLight(0xffe2b8, 4.2); sol.castShadow = true; sol.shadow.mapSize.set(4096, 4096); const sh = sol.shadow.camera; sh.left = -8.4; sh.right = 8.4; sh.top = 8.4; sh.bottom = -8.4; sh.near = 1; sh.far = 45; sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.008; sol.shadow.radius = 2; sol.shadow.autoUpdate = false; sc.add(sol, sol.target); sol.target.position.set(0, 0, -1.5);
  const hemi = new THREE.HemisphereLight(0xa9d2f5, 0x6b5a3c, 1.15); sc.add(hemi);
  let ultimo = ''; const ponSol = (az, el) => { const k = az.toFixed(3) + el.toFixed(3); if (k === ultimo) return; ultimo = k; sol.position.set(Math.sin(az) * Math.cos(el) * 20, Math.sin(el) * 20, -1.5 - Math.cos(az) * Math.cos(el) * 20); sol.shadow.needsUpdate = true; };
  const orbita = (cam, m, dist, el, az, fov) => { cam.position.set(m[0] + Math.sin(az) * Math.cos(el) * dist, m[1] + Math.sin(el) * dist, m[2] + Math.cos(az) * Math.cos(el) * dist); cam.fov = fov; cam.up.set(0, 1, 0); cam.lookAt(m[0], m[1], m[2]); };
  const HAZ = new THREE.Color(0x9cc4d6), HAZN = new THREE.Color(0x0d1c38), ALTO = new THREE.Color(0x2f6fa3), tmp = new THREE.Color();
  const comun = (t, nieblas, no) => {
    U.uT.value = t; mM.color.setRGB(lerp(1, 0.16, no), lerp(1, 0.2, no), lerp(1, 0.6, no)); const sx = sol.position.x / sol.position.y, sz = (sol.position.z + 1.5) / sol.position.y;
    nubes.forEach((g, i) => { const u = g.userData; g.position.set(u.x + u.v * (t - 6) * 1.6, ALT(i), u.z + 0.02 * t); U.uN.value[i].set(g.position.x - sx * ALT(i), g.position.z - sz * ALT(i), u.R); });
    sc.fog.density = nieblas; sc.fog.color.copy(HAZ).lerp(HAZN, no); mC.uniforms.a.value.copy(sc.fog.color); mC.uniforms.b.value.copy(ALTO).lerp(tmp.set(0x030818), no); mC.uniforms.c.value.set(0x04101f).lerp(sc.fog.color, clamp(nieblas * 14)); for (const m of mN) m.color.setScalar(lerp(1.0, 0.16, no));
  };
  const D2 = Math.PI / 180;

  return [
    { id: '04', t0: 5.7667, t1: 7.4333, post: { bloom: 0.38, umbral: 1.05, vineta: 0.5, expo: 1.0, sat: 1.18 },
      render(t, lt, d, cam) {
        const w = ease(clamp((lt - 0.2) / 1.25)), s0 = lt / d;
        const v = sstep(0, 0.75, w), m = [lerp(-0.62, -0.01, v), lerp(0.02, 0.17, w), lerp(0.55, -0.05, v)];
        orbita(cam, m, Math.exp(lerp(Math.log(19.8 - s0 * 0.8), Math.log(1.72 - 0.12 * s0), w)), lerp(66, 16, w) * D2, lerp(0, -32, w) * D2, 40);
        ponSol(-62 * D2, 36 * D2); sol.color.set(0xffdfb0); sol.intensity = 4.2; hemi.intensity = 1.15; U.uNo.value = 0; U.uCi.value = -1; U.uSp.value = 8;
        U.uTa.value = 1 - sstep(6.18, 6.36, t); mF.opacity = lerp(0.95, 0.0, sstep(6.42, 6.66, t)); U.uIs.value = sstep(6.2, 6.42, t) * (1 + 0.25 * Math.sin((t - 6.2) * 6)); U.uDet.value = sstep(0.2, 0.9, w);
        const k = sstep(6.85, 7.04, t); U.uAro.value = k; U.uPu.value = (t - 7.04) * 1.1; aro.visible = k > 0.01; aro.scale.setScalar(lerp(0.3, 1, easeOut(k))); mAro.color.setRGB(2.6 * k, 1.55 * k, 0.32 * k);
        comun(t, lerp(0.006, 0.085, w), 0); for (const q of mN) q.opacity = 0.8 * lerp(1, 0.75, w); return sc;
      },
      overlay(t) {
        const g = ctx.g; const a = sstep(6.62, 6.85, t); if (a > 0) { const [x, y] = ctx.project(V(0.0, 0.10, 0.0)); const y0 = 462, y1 = lerp(y0, y - 26, a); g.save(); g.strokeStyle = '#04182B'; g.lineWidth = 9; g.lineCap = 'round'; for (const [c, l] of [['#04182B', 10], ['#FFC93C', 4]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.moveTo(540, y0); g.lineTo(lerp(540, x, a), y1); g.stroke(); } g.restore(); }
        ctx.rotulo('ISLA DEL SOL', 540, 285, 150, '#FFC93C', t, 6.2, 7.4334, { maxW: 820 }); ctx.rotulo('BOLIVIA', 540, 405, 72, '#FFFFFF', t, 6.34, 7.4334);
      } },
    { id: '12', t0: 22.4667, t1: 24.7667, post: { bloom: 0.42, umbral: 1.05, vineta: 0.55, expo: 1.0, sat: 1.15 },
      render(t, lt, d, cam) {
        const w = easeSine(lt / d); orbita(cam, [-0.02, 0.17, -0.04], lerp(1.72, 1.56, w), lerp(20, 15, w) * D2, lerp(-52, -14, w) * D2, 40);
        const c = clamp((t - 23.7) / 1.0) * 2, act = c > 0 && c < 2; const f = c - Math.floor(c); // día en f 0..0.5, noche 0.5..1
        // sol: recorre este -> oeste durante el día; de noche, luna quieta
        const base = -62; let az = base, el = 36; if (act) { const q = (f + 0.25) % 1; const x = q / 1; az = lerp(75, -75, x); el = 16 + 34 * Math.sin(Math.PI * x); } ponSol(az * D2, el * D2);
        const no = act ? 0.5 - 0.5 * Math.cos(6.28318 * f) : 0; U.uNo.value = act ? 0.72 : 0; U.uSp.value = act ? 0.045 : 8; U.uCi.value = act ? c : -1; sol.color.set(0xffdfb0).lerp(tmp.set(0xff9a5a), act ? 4 * no * (1 - no) * 0.7 : 0); sol.intensity = 4.2; hemi.intensity = 1.15;
        U.uTa.value = 0; mF.opacity = 0; U.uIs.value = 0.22; U.uDet.value = 1;
        const p = 1 + 0.9 * Math.exp(-Math.max(0, t - 23.02) * 4) * (t >= 23.02 ? 1 : 0); U.uAro.value = 1.05 * p; U.uPu.value = (t - 22.4667) * 0.75; aro.visible = true; aro.scale.setScalar(1); mAro.color.setRGB(2.7 * p, 1.6 * p, 0.33 * p);
        comun(t + (act ? c * 1.5 : c >= 5 ? 7.5 : 0) - 15, 0.085, no * 0.85); for (const q of mN) q.opacity = 0.6; return sc;
      },
      overlay(t) { ctx.rotulo('SIGLOS DESPUÉS', 540, 300, 150, '#FFFFFF', t, 23.7, 24.7, { maxW: 820 }); } },
  ];
}
