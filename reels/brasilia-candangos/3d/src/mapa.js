// Mapa 3D de Sudamérica: color natural con relieve (Natural Earth) + alturas reales (Terrarium), regiones resaltables.
import * as THREE from 'three';
import { clamp, lerp } from './base.js';

export const LON0 = -84, LON1 = -32, LAT0 = 14, LAT1 = -58;
const LONC = (LON0 + LON1) / 2, LATC = (LAT0 + LAT1) / 2;
const MW = LON1 - LON0, MH = LAT0 - LAT1;
export const EXAG = 0.5;
export const LAND = 0.3; // toda la tierra levantada como bloque (estilo globo de Alaska) // altura máxima (6500 m) en unidades de mapa (1 unidad = 1 grado)

async function loadImg(src) { const i = new Image(); i.src = src; await i.decode(); return i; }

export async function createMap() {
  const [colImg, hImg, geo, EST, styImg, landImg] = await Promise.all([
    loadImg('/datos/sa_color.jpg'), loadImg('/datos/sa_h8.png'), fetch('/datos/geo.json').then(r => r.json()), fetch('/datos/estados.json').then(r => r.json()),
    loadImg('/datos/estilo_sa.png'), loadImg('/datos/tierra_sa.png')]);
  const lc = document.createElement('canvas'); lc.width = landImg.width; lc.height = landImg.height;
  const lg2 = lc.getContext('2d'); lg2.drawImage(landImg, 0, 0); const ld = lg2.getImageData(0, 0, lc.width, lc.height).data;
  const landAt = (lon, lat) => { const x = clamp(Math.floor((lon - LON0) / MW * lc.width), 0, lc.width - 1), y = clamp(Math.floor((LAT0 - lat) / MH * lc.height), 0, lc.height - 1); return ld[(y * lc.width + x) * 4] / 255; };
  // alturas legibles desde JS (para ubicar etiquetas)
  const hc = document.createElement('canvas'); hc.width = hImg.width; hc.height = hImg.height;
  const hg = hc.getContext('2d'); hg.drawImage(hImg, 0, 0); const hd = hg.getImageData(0, 0, hc.width, hc.height).data;
  const heightAt = (lon, lat) => {
    const x = clamp(Math.floor((lon - LON0) / MW * hc.width), 0, hc.width - 1), y = clamp(Math.floor((LAT0 - lat) / MH * hc.height), 0, hc.height - 1);
    return hd[(y * hc.width + x) * 4] / 255 * EXAG * 0.6 + landAt(lon, lat) * LAND;
  };
  // máscaras de regiones
  const R = 60, cw = MW * R, ch = MH * R;
  const P = (lon, lat) => [(lon - LON0) * R, (LAT0 - lat) * R];
  function path(g, rings) { g.beginPath(); for (const r of rings) { r.forEach(([x, y], i) => { const [a, b] = P(x, y); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.closePath(); } }
  const C = geo.countries;
  const mk = (draw) => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, cw, ch); g.globalCompositeOperation = 'lighter'; draw(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.flipY = true; return t; };
  // canales: m1.r = Brasil, m1.g = Guayana Francesa, m1.b = zona en disputa (Oyapock–Araguari), m2.r = Surinam
  const DISPUTA = [[-51.6, 4.25], [-51.1, 3.6], [-50.6, 2.6], [-50.0, 1.75], [-49.85, 1.25], [-51.0, 1.15], [-52.6, 1.3], [-54.3, 1.6], [-54.2, 2.25], [-52.9, 2.2], [-52.4, 2.6], [-51.9, 3.3], [-51.6, 4.25]];
  let m1data = null;
  const mask1 = mk(g => {
    g.fillStyle = '#ff0000'; path(g, C.BRA); g.fill('evenodd');
    g.fillStyle = '#00ff00'; path(g, EST['Distrito Federal']); g.fill('evenodd');
    m1data = g.getImageData(0, 0, cw, ch).data;
  });
  // copia suavizada para levantar (bordes de bloque sin escalones)
  const mask1v = mk(g => { g.globalCompositeOperation = 'source-over'; g.filter = 'blur(5px)'; g.drawImage(mask1.image, 0, 0); });
  const mask2 = mk(g => {
    g.fillStyle = '#ff0000'; path(g, C.SUR); g.fill('evenodd');
    g.strokeStyle = '#0000ff'; g.lineWidth = 3; g.lineJoin = 'round';
    for (const k of Object.keys(C)) { path(g, C[k]); g.stroke(); }
    g.lineWidth = 1.6; g.strokeStyle = '#000060'; for (const k of Object.keys(EST)) { path(g, EST[k]); g.stroke(); }
  });
  const colTex = new THREE.Texture(colImg); colTex.needsUpdate = true; colTex.colorSpace = THREE.NoColorSpace; colTex.anisotropy = 8;
  colTex.generateMipmaps = true; colTex.minFilter = THREE.LinearMipmapLinearFilter;
  const hTex = new THREE.Texture(hImg); hTex.needsUpdate = true; hTex.colorSpace = THREE.NoColorSpace;
  const styTex = new THREE.Texture(styImg); styTex.needsUpdate = true; styTex.colorSpace = THREE.NoColorSpace; styTex.anisotropy = 8;
  const landTex = new THREE.Texture(landImg); landTex.needsUpdate = true; landTex.colorSpace = THREE.NoColorSpace;

  const U = {
    uCol: { value: colTex }, uSty: { value: styTex }, uLand: { value: landTex }, uLandLift: { value: LAND }, uH: { value: hTex }, uM1: { value: mask1 }, uM1v: { value: mask1v }, uM2: { value: mask2 },
    uExag: { value: EXAG }, uTime: { value: 0 }, uLB: { value: 0 }, uBraFlag: { value: 0 }, uLG: { value: 0 }, uLD: { value: 0 },
    uBol: { value: 0 }, uBolC: { value: new THREE.Color(0x1fb24a) }, uFlag: { value: 0 }, uFlagX: { value: new THREE.Vector2((-54.62 + 84) / 52, (-51.6 + 84) / 52) },
    uLit: { value: 0 }, uLitMix: { value: 0 }, uWipe: { value: -1 }, uChiC: { value: new THREE.Color(0xff8a1a) },
    uChi: { value: 0 }, uPer: { value: 0 }, uPerC: { value: new THREE.Color(0xff7a2a) },
    uPar: { value: 0 }, uParC: { value: new THREE.Color(0x3aa8ff) },
    uBorder: { value: 0.5 }, uParch: { value: 0 }, uDim: { value: 0 }, uSnow: { value: 0 },
    uRev: { value: 2 }, uRevC: { value: new THREE.Vector2(0.5, 0.5) }, uSat: { value: 1.35 },
    uTexel: { value: new THREE.Vector2(1 / hImg.width, 1 / hImg.height) },
    uFogC: { value: new THREE.Color(0x0b1d33) }, uFogN: { value: 40 }, uFogF: { value: 140 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */`
      uniform sampler2D uH, uM1v, uLand; uniform float uExag, uLB, uLG, uLD, uLandLift; varying vec2 vUv; varying float vH; varying float vDist;
      varying vec3 vM; varying vec3 vPos; varying float vL;
      void main(){ vUv = uv; float h = texture2D(uH, uv).r; vH = h;
        vec3 m = texture2D(uM1v, uv).rgb; vM = m;
        float la = texture2D(uLand, uv).r; vL = la;
        vec3 p = position; p.z += h * uExag * 0.6 + la * uLandLift + m.r * uLB + m.g * uLG + m.b * uLD; vPos = p;
        vec4 mv = modelViewMatrix * vec4(p,1.0); vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uCol, uH, uM1, uM2, uSty, uLand; uniform float uLandLift; uniform float uTime, uBol, uLit, uLitMix, uWipe, uChi, uPer, uPar, uBorder, uParch, uDim, uSnow, uRev, uSat, uFogN, uFogF;
      uniform vec3 uBolC, uChiC, uPerC, uParC, uFogC; uniform vec2 uRevC, uTexel, uFlagX; uniform float uBraFlag; uniform float uFlag, uLB, uLG, uLD; varying vec2 vUv; varying float vH; varying float vDist; varying vec3 vM; varying vec3 vPos; varying float vL;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      float edge(float m){ float w = fwidth(m); return clamp(1.0 - abs(m - 0.5) / max(w * 1.6, 1e-4), 0.0, 1.0); }
      void main(){
        vec3 c = texture2D(uCol, vUv).rgb;
        float l = dot(c, vec3(0.299,0.587,0.114));
        bool sea = (c.b > c.r + 0.06) && vH < 0.004;
        // color "satelital": más saturado y contrastado; mar más profundo
        c = mix(vec3(l), c, uSat); c = (c - 0.5) * 1.12 + 0.5;
        if (sea) { c = mix(c, vec3(0.05,0.30,0.55), 0.45); c += 0.05 * pow(noise(vUv*900.0 + vec2(uTime*0.6, uTime*0.3)), 6.0); }
        else { c *= vec3(1.02, 0.98, 0.9); }
        // sombreado de relieve extra
        float hx = texture2D(uH, vUv + vec2(uTexel.x,0.)).r - texture2D(uH, vUv - vec2(uTexel.x,0.)).r;
        float hy = texture2D(uH, vUv + vec2(0.,uTexel.y)).r - texture2D(uH, vUv - vec2(0.,uTexel.y)).r;
        vec3 n = normalize(vec3(-hx*9.0, -hy*9.0, 0.05));
        float sh = dot(n, normalize(vec3(-0.6, 0.5, 0.65)));
        c *= 0.82 + 0.3 * sh / 0.65 * 0.6 + 0.12;
        // estilo "globo de Alaska": colores planos por país, mar azul
        { vec3 st = texture2D(uSty, vUv).rgb; float lnd = texture2D(uLand, vUv).r;
          if (lnd > 0.5) st *= 0.84 + 0.24 * clamp(sh / 0.65, 0.0, 1.0);
          else st += 0.05 * pow(noise(vUv*900.0 + vec2(uTime*0.6, uTime*0.3)), 6.0);
          c = st; }
        // nieve en las cumbres
        c = mix(c, vec3(0.96,0.98,1.0), uSnow * smoothstep(0.74, 0.9, vH) * (0.6 + 0.4*sh));
        // mapa antiguo
        if (uParch > 0.0) {
          vec3 paper = vec3(0.90,0.80,0.60) * (0.88 + 0.12*noise(vUv*60.0)) * (0.92 + 0.08*noise(vUv*300.0));
          vec3 ink = vec3(0.42,0.28,0.15);
          vec3 land = mix(ink, paper, smoothstep(0.1, 0.9, l*1.1)) * (0.85 + 0.25*sh);
          vec3 water = vec3(0.80,0.78,0.64) * (0.9 + 0.1*noise(vUv*80.0));
          vec3 par = sea ? water : land;
          float stain = noise(vUv*8.0); par *= 0.85 + 0.15*stain;
          float vig = smoothstep(0.85, 0.2, distance(vUv, vec2(0.5)));
          par *= 0.7 + 0.3*vig;
          c = mix(c, par, uParch);
        }
        vec3 m1 = texture2D(uM1, vUv).rgb; vec3 m2 = texture2D(uM2, vUv).rgb;
        float rev = smoothstep(uRev, uRev - 0.03, distance(vUv, uRevC));
        float any = max(max(m1.r*uBol, m1.g*uLit), max(max(max(m1.b,0.)*uChi, m2.g*uPer), m2.r*uPar));
        c *= 1.0 - uDim * 0.55 * (1.0 - any) * step(0.5, texture2D(uLand, vUv).r);
        // bordes de países
        vec3 bcol = mix(vec3(0.1,0.12,0.18), vec3(0.35,0.2,0.08), uParch);
        c = mix(c, bcol, m2.b * uBorder * 0.8);
        // rellenos
        float bol = m1.r * uBol * rev;
        c = mix(c, uBolC, bol * 0.5); c = mix(c, vec3(1.0,0.95,0.7), edge(m1.r) * uBol * rev);
        float wipe = 1.0 - smoothstep(uWipe - 0.002, uWipe + 0.002, 1.0 - vUv.y); // de norte a sur
        float litMix = max(uLitMix, wipe);
        vec3 litC = mix(uBolC, uChiC, litMix);
        float fx = (vUv.x - uFlagX.x) / (uFlagX.y - uFlagX.x); vec3 tri = fx < 0.333 ? vec3(0.0,0.33,0.64) : (fx < 0.667 ? vec3(1.0) : vec3(0.94,0.25,0.21));
        litC = mix(litC, tri, uFlag);
        float lit = m1.g * uLit * rev;
        c = mix(c, litC, lit * mix(0.55, 0.85, uFlag)); c = mix(c, mix(vec3(1.0,0.95,0.7), vec3(1.0,0.8,0.8), litMix), edge(m1.g) * uLit * rev);
        // bandera de Brasil pintada arriba de Brasil
        if (uBraFlag > 0.0) {
          vec2 ll = vec2(-84.0 + vUv.x * 52.0, -58.0 + vUv.y * 72.0);
          vec2 f = vec2((ll.x + 73.0) / 38.5, (ll.y + 33.0) / 38.0);
          vec3 bc = vec3(0.0, 0.61, 0.23);
          if (abs(f.x - 0.5) / 0.44 + abs(f.y - 0.5) / 0.4 < 1.0) bc = vec3(1.0, 0.87, 0.0);
          float rr = length((ll - vec2(-53.75, -14.0)) / vec2(1.0, 1.0));
          if (rr < 8.2) bc = vec3(0.0, 0.15, 0.46);
          if (rr < 8.2 && abs(length(ll - vec2(-53.75, -26.0)) - 13.5) < 0.9) bc = vec3(1.0);
          bc *= 0.88 + 0.12 * sh;
          c = mix(c, bc, m1.r * uBraFlag * 0.92);
        }
        float chi = clamp(m1.b - m1.g, 0.0, 1.0) * uChi;
        c = mix(c, uChiC, chi * 0.45); c = mix(c, vec3(1.0,0.8,0.8), edge(m1.b) * uChi);
        c = mix(c, uPerC, m2.g * uPer * 0.45); c = mix(c, vec3(1.0,0.85,0.7), edge(m2.g) * uPer);
        c = mix(c, uParC, m2.r * uPar * 0.5); c = mix(c, vec3(0.8,0.95,1.0), edge(m2.r) * uPar);
        // brillo pulsante en Bolivia
        c += uBolC * bol * 0.12 * (0.5 + 0.5*sin(uTime*4.0));
        // paredes de toda la tierra levantada
        { float other = max(max(vM.r * step(0.002, uLB), vM.g * step(0.002, uLG)), vM.b * step(0.002, uLD));
          if (uLandLift > 0.0 && vL > 0.015 && vL < 0.985 && other < 0.015) {
            vec3 nn = normalize(cross(dFdx(vPos), dFdy(vPos)));
            float lam = 0.55 + 0.45 * abs(dot(nn, normalize(vec3(-0.5, 0.4, 0.75))));
            float lam2 = lam > 0.8 ? 1.0 : (lam > 0.62 ? 0.82 : 0.66);
            vec3 cw = mix(vec3(0.78,0.68,0.50), vec3(0.55,0.40,0.22), uParch) * lam2;
            c = mix(cw, vec3(0.02), step(0.88, vL) + step(vL, 0.1));
          } }
        // paredes de las regiones levantadas (estilo bloque 3D)
        vec3 wm = vec3(uLB > 0.002 ? 1.0 : 0.0, uLG > 0.002 ? 1.0 : 0.0, uLD > 0.002 ? 1.0 : 0.0);
        vec3 inW = step(vec3(0.015), vM) * step(vM, vec3(0.985)) * wm;
        float wall = max(max(inW.r, inW.g), inW.b);
        if (wall > 0.0) {
          vec3 wc = inW.b > 0.0 ? vec3(0.85,0.42,0.08) : (inW.g > 0.0 ? mix(vec3(0.05,0.25,0.62), vec3(0.85,0.55,0.12), uLitMix) : vec3(0.10,0.48,0.22));
          if (uParch > 0.5 && inW.b == 0.0) wc = mix(wc, vec3(0.55,0.40,0.22), 0.6);
          vec3 nn = normalize(cross(dFdx(vPos), dFdy(vPos)));
          float lam = 0.55 + 0.45 * abs(dot(nn, normalize(vec3(-0.5, 0.4, 0.75))));
          float lam2 = lam > 0.8 ? 1.0 : (lam > 0.62 ? 0.82 : 0.66);
          float mv = inW.b > 0.0 ? vM.b : (inW.g > 0.0 ? vM.g : vM.r);
          vec3 cw = wc * lam2;
          cw = mix(cw, vec3(0.02), step(0.9, mv) + step(mv, 0.08));
          c = mix(c, cw, wall);
        }
        float fog = smoothstep(uFogN, uFogF, vDist);
        gl_FragColor = vec4(mix(c, uFogC, fog), 1.0);
      }`,
  });
  mat.extensions = { derivatives: true };
  mat.userData.outlineParameters = { visible: false };
  const geoP = new THREE.PlaneGeometry(MW, MH, 624, 864);
  const mesh = new THREE.Mesh(geoP, mat); mesh.rotation.x = -Math.PI / 2; mesh.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(mesh);
  // mar alrededor y fondo
  const om = new THREE.MeshBasicMaterial({ color: 0x2f6fb8, fog: true }); om.userData.outlineParameters = { visible: false };
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), om); ocean.rotation.x = -Math.PI / 2; ocean.position.y = -0.02; scene.add(ocean);
  scene.background = new THREE.Color(0x0b1d33);
  scene.fog = new THREE.Fog(0x0b1d33, 40, 140);

  const liftAt = (lon, lat) => {
    const x = clamp(Math.floor((lon - LON0) * R), 0, cw - 1), y = clamp(Math.floor((LAT0 - lat) * R), 0, ch - 1), i = (y * cw + x) * 4;
    return (m1data[i] * U.uLB.value + m1data[i + 1] * U.uLG.value + m1data[i + 2] * U.uLD.value) / 255;
  };
  const world = (lon, lat, up = 0) => new THREE.Vector3(lon - LONC, heightAt(lon, lat) + liftAt(lon, lat) + up, LATC - lat);
  const uvOf = (lon, lat) => new THREE.Vector2((lon - LON0) / MW, (lat - LAT1) / MH);
  // cámara orbital: mira a (lon,lat), distancia d, inclinación pitch (rad sobre el horizonte), rumbo yaw (0 = desde el sur)
  function setCam(cam, o) {
    const tgt = world(o.lon, o.lat, o.up ?? 0);
    const p = o.pitch, y = o.yaw ?? 0, d = o.dist;
    cam.position.set(tgt.x + Math.sin(y) * Math.cos(p) * d, tgt.y + Math.sin(p) * d, tgt.z + Math.cos(y) * Math.cos(p) * d);
    cam.up.set(0, 1, 0); cam.lookAt(tgt);
    if (o.roll) cam.rotateZ(o.roll);
    U.uFogN.value = d * 2.2; U.uFogF.value = d * 6; scene.fog.near = d * 2.2; scene.fog.far = d * 6;
  }
  function reset() {
    Object.assign(U.uBol, { value: 0 }); U.uLit.value = 0; U.uLitMix.value = 0; U.uWipe.value = -1; U.uChi.value = 0;
    U.uPer.value = 0; U.uPar.value = 0; U.uBorder.value = 0.5; U.uParch.value = 0; U.uDim.value = 0; U.uSnow.value = 0; U.uRev.value = 2; U.uFlag.value = 0; U.uLB.value = 0; U.uBraFlag.value = 0; U.uLG.value = 0; U.uLD.value = 0;
  }
  return { scene, mesh, U, world, liftAt, uvOf, setCam, reset, heightAt, geo, EST };
}
export const lerpCam = (a, b, w) => { const o = {}; for (const k in a) o[k] = typeof a[k] === 'number' ? lerp(a[k], b[k] ?? a[k], w) : a[k]; return o; };
