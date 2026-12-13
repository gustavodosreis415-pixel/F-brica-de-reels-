// Mapa 3D de Australia estilo "globo de Alaska": colores planos, tierra levantada en bloque, relieve real,
// zonas áridas/semiáridas, Gran Barrera de Coral y centro "vacío".
import * as THREE from 'three';
import { clamp, lerp } from './base.js';

export const LON0 = 108, LON1 = 158, LAT0 = -6, LAT1 = -46;
const LONC = (LON0 + LON1) / 2, LATC = (LAT0 + LAT1) / 2, MW = LON1 - LON0, MH = LAT0 - LAT1;
export const EXAG = 0.6, LAND = 0.35;

async function loadImg(src) { const i = new Image(); i.src = src; await i.decode(); return i; }
function pix(img) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; }
const tx = (img, color = false) => { const t = new THREE.Texture(img); t.needsUpdate = true; t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; return t; };

export async function createMap() {
  const [sty, hI, landI, zonI, ausI] = await Promise.all(['estilo_au.png', 'au_h8.png', 'tierra_au.png', 'zonas_au.png', 'aus_mask.png'].map(f => loadImg('/datos/' + f)));
  const HP = pix(hI), LP = pix(landI);
  const at = (P, lon, lat) => { const x = clamp(Math.floor((lon - LON0) / MW * P.w), 0, P.w - 1), y = clamp(Math.floor((LAT0 - lat) / MH * P.h), 0, P.h - 1); return P.d[(y * P.w + x) * 4] / 255; };
  const U = {
    uSty: { value: tx(sty) }, uH: { value: tx(hI) }, uLand: { value: tx(landI) }, uZon: { value: tx(zonI) }, uAus: { value: tx(ausI) },
    uExag: { value: EXAG }, uLift: { value: LAND }, uAusLift: { value: 0 }, uTime: { value: 0 },
    uArid: { value: 0 }, uSemi: { value: 0 }, uReef: { value: 0 }, uDim: { value: 0 }, uEmpty: { value: 0 }, uCoast: { value: 0 }, uDry: { value: 0 },
    uTexel: { value: new THREE.Vector2(1 / hI.width, 1 / hI.height) },
    uFogC: { value: new THREE.Color(0x0b1d33) }, uFogN: { value: 40 }, uFogF: { value: 140 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */`
      uniform sampler2D uH, uLand, uAus; uniform float uExag, uLift, uAusLift; varying vec2 vUv; varying float vH, vDist, vL, vA; varying vec3 vPos;
      void main(){ vUv = uv; float h = texture2D(uH, uv).r; vH = h; float la = texture2D(uLand, uv).r; vL = la; vA = texture2D(uAus, uv).r;
        vec3 p = position; p.z += h * uExag * 0.6 * la + la * uLift + smoothstep(0.1, 0.9, la) * vA * uAusLift; vPos = p;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uSty, uH, uLand, uZon, uAus; uniform float uTime, uArid, uSemi, uReef, uDim, uEmpty, uCoast, uDry, uLift, uFogN, uFogF; uniform vec3 uFogC; uniform vec2 uTexel;
      varying vec2 vUv; varying float vH, vDist, vL, vA; varying vec3 vPos;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      float edge(float m){ float w = fwidth(m); return clamp(1.0 - abs(m - 0.5) / max(w * 1.6, 1e-4), 0.0, 1.0); }
      void main(){
        vec3 c = texture2D(uSty, vUv).rgb; float land = texture2D(uLand, vUv).r; float aus = texture2D(uAus, vUv).r;
        float hx = texture2D(uH, vUv + vec2(uTexel.x,0.)).r - texture2D(uH, vUv - vec2(uTexel.x,0.)).r;
        float hy = texture2D(uH, vUv + vec2(0.,uTexel.y)).r - texture2D(uH, vUv - vec2(0.,uTexel.y)).r;
        vec3 n = normalize(vec3(-hx*4.5, -hy*4.5, 0.05)); float sh = clamp(dot(n, normalize(vec3(-0.6, 0.5, 0.65))) / 0.65, 0.0, 1.4);
        if (land > 0.5) c *= 0.8 + 0.28 * sh; else c += 0.05 * pow(noise(vUv*700.0 + vec2(uTime*0.6, uTime*0.3)), 6.0);
        vec3 z = texture2D(uZon, vUv).rgb;
        // semiárido (ocre) y árido (rojo desierto) con textura de arena
        float sand = 0.9 + 0.1 * noise(vUv * 420.0) + 0.06 * noise(vUv * 60.0);
        c = mix(c, vec3(0.98, 0.78, 0.36) * sand * (0.85 + 0.2*sh), z.g * uSemi * 0.9);
        c = mix(c, vec3(0.80, 0.30, 0.13) * sand * (0.85 + 0.2*sh), z.r * uArid * 0.9);
        c = mix(c, vec3(1.0, 0.92, 0.6), edge(z.g) * uSemi * 0.8); c = mix(c, vec3(1.0, 0.85, 0.7), edge(z.r) * uArid * 0.9);
        // todo seco (rojo) en Australia
        c = mix(c, vec3(0.78, 0.34, 0.16) * sand * (0.85 + 0.2*sh), aus * uDry * 0.75);
        // Gran Barrera: turquesa brillante que late
        float rf = z.b * uReef; c = mix(c, vec3(0.25, 0.95, 0.85), rf * 0.9); c += vec3(0.1, 0.5, 0.45) * rf * (0.5 + 0.5*sin(uTime*4.0)) * 0.4;
        // resto del mundo apagado
        c *= 1.0 - uDim * 0.45 * (1.0 - aus) * step(0.5, land);
        // centro vacío: interior oscuro, costa encendida
        float inner = smoothstep(0.55, 0.98, aus) * (1.0 - smoothstep(0.0, 0.35, z.b));
        c = mix(c, mix(vec3(dot(c, vec3(0.33))), c, 0.4) * 0.62, uEmpty * z.g);
        // paredes de la tierra levantada
        if (uLift > 0.0 && vL > 0.015 && vL < 0.985) {
          vec3 nn = normalize(cross(dFdx(vPos), dFdy(vPos))); float lam = 0.55 + 0.45 * abs(dot(nn, normalize(vec3(-0.5, 0.4, 0.75))));
          float lam2 = lam > 0.8 ? 1.0 : (lam > 0.62 ? 0.82 : 0.66);
          vec3 cw = mix(vec3(0.78,0.68,0.50), vec3(0.62,0.30,0.12), vA) * lam2;
          c = mix(cw, vec3(0.02), step(0.88, vL) + step(vL, 0.1));
        }
        float fog = smoothstep(uFogN, uFogF, vDist);
        gl_FragColor = vec4(mix(c, uFogC, fog), 1.0);
      }`,
  });
  mat.extensions = { derivatives: true }; mat.userData.outlineParameters = { visible: false };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(MW, MH, 750, 600), mat); mesh.rotation.x = -Math.PI / 2; mesh.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(mesh);
  const om = new THREE.MeshBasicMaterial({ color: 0x2f6fb8, fog: true }); om.userData.outlineParameters = { visible: false };
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), om); ocean.rotation.x = -Math.PI / 2; ocean.position.y = -0.02; scene.add(ocean);
  scene.background = new THREE.Color(0x0b1d33); scene.fog = new THREE.Fog(0x0b1d33, 40, 140);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 1.6)); { const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(-5, 10, 6); scene.add(d); }

  const heightAt = (lon, lat) => { const la = at(LP, lon, lat); return at(HP, lon, lat) * EXAG * 0.6 * la + la * U.uLift.value + clamp((la - 0.1) / 0.8, 0, 1) * U.uAusLift.value; };
  const world = (lon, lat, up = 0) => new THREE.Vector3(lon - LONC, heightAt(lon, lat) + up, LATC - lat);
  function setCam(cam, o) {
    const tgt = world(o.lon, o.lat, o.up ?? 0), p = o.pitch, y = o.yaw ?? 0, d = o.dist;
    cam.position.set(tgt.x + Math.sin(y) * Math.cos(p) * d, tgt.y + Math.sin(p) * d, tgt.z + Math.cos(y) * Math.cos(p) * d);
    cam.up.set(0, 1, 0); cam.lookAt(tgt); if (o.roll) cam.rotateZ(o.roll);
    U.uFogN.value = d * 2.2; U.uFogF.value = d * 6; scene.fog.near = d * 2.2; scene.fog.far = d * 6;
  }
  function reset(t) { for (const k of ['uArid', 'uSemi', 'uReef', 'uDim', 'uEmpty', 'uCoast', 'uDry', 'uAusLift']) U[k].value = 0; U.uTime.value = t; }
  return { scene, mesh, U, world, setCam, reset, heightAt };
}
export const lerpCam = (a, b, w) => { const o = {}; for (const k in a) o[k] = typeof a[k] === 'number' ? lerp(a[k], b[k] ?? a[k], w) : a[k]; return o; };
