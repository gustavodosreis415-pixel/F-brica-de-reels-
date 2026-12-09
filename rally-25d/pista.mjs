// Geometría de la pista, coreografía del auto y de la cámara.
// Lo usan la escena (navegador) y el sintetizador de audio (Node), para que imagen y sonido
// salgan del mismo reloj.
import * as THREE from 'three';

export const FPS = 60;
export const DURACION = 12.56;
export const ANCHO = 3840;
export const ALTO = 2160;
export const MEDIO_ANCHO_PISTA = 3.6;

// Terreno (calcado del video original): la S baja hacia la cámara desde el bosque; detrás de la
// cámara la carretera pasa una loma y cae, así el auto se pierde al alejarse.
function perfilZ(z) {
  if (z < 0) return -0.17 * z + 0.0006 * z * z; // sube fuerte hacia el bosque
  if (z < 40) return -0.0012 * z * z;
  return -1.92 - 0.14 * (z - 40);
}
export function alturaEn(x, z) {
  let h = perfilZ(z);
  h += 0.35 * Math.sin(x * 0.09 + 0.5) * Math.cos(z * 0.06);
  // Talud verde por dentro de la S (derecha del encuadre inicial).
  h += 2.4 * Math.exp(-(((x - 12) / 9) ** 2) - (((z + 52) / 16) ** 2));
  // Loma donde está el espectador con la cámara.
  h += 1.0 * Math.exp(-(((x + 2) / 5) ** 2) - (((z - 2) / 5) ** 2));
  return h;
}

// Curva en S: entra arriba al centro, baja hacia la izquierda, barre hacia la derecha pasando
// junto a la cámara y sigue por detrás de ella, cuesta abajo entre los pinos.
const CONTROL = [
  [20, -104], [8, -95], [-3, -87], [-13, -76], [-19, -60], [-16, -43], [-6, -30], [3, -18],
  [8.5, -7], [8, 3], [6, 12], [3, 22], [-1, 36], [-5, 55], [-8, 78], [-10, 102], [-12, 128],
];
// Segundo en que el auto pasa por cada punto (aparece ≈2,5 s, pasa junto a la cámara ≈6,7 s,
// se pierde tras la loma ≈11 s).
const TIEMPOS = [1.7, 2.3, 2.8, 3.3, 3.85, 4.35, 4.9, 5.45, 6.0, 6.65, 7.3, 7.95, 8.75, 9.6, 10.45, 11.3, 12.1];
export const U_PASO = 9 / 16;

export const curva = new THREE.CatmullRomCurve3(
  CONTROL.map(([x, z]) => new THREE.Vector3(x, alturaEn(x, z), z)),
  false, 'centripetal',
);
export const N_CONTROL = CONTROL.length;
export const U_VERTICE = 5 / (N_CONTROL - 1); // centro del barrido con pianos

// Interpolación cúbica monótona (Fritsch–Carlson): sin rebotes en posición ni en velocidad.
export function monotona(xs, ys) {
  const n = xs.length;
  const d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0] + m[0] * (x - xs[0]);
    if (x >= xs[n - 1]) return ys[n - 1] + m[n - 1] * (x - xs[n - 1]);
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

const uDeT = monotona(TIEMPOS, TIEMPOS.map((_, i) => i / (N_CONTROL - 1)));

// Tabla u → metros recorridos (para girar las ruedas y pintar la pista).
const MUESTRAS = 4000;
const tablaS = new Float64Array(MUESTRAS + 1);
{
  let prev = curva.getPoint(0), acc = 0;
  for (let i = 1; i <= MUESTRAS; i++) {
    const p = curva.getPoint(i / MUESTRAS);
    acc += p.distanceTo(prev); tablaS[i] = acc; prev = p;
  }
}
export const LARGO_PISTA = tablaS[MUESTRAS];
export function metrosEn(u) {
  const f = Math.min(Math.max(u, 0), 1) * MUESTRAS, i = Math.floor(f);
  return i >= MUESTRAS ? tablaS[MUESTRAS] : tablaS[i] + (tablaS[i + 1] - tablaS[i]) * (f - i);
}

const ARRIBA = new THREE.Vector3(0, 1, 0);
export function lateral(u) {
  const t = curva.getTangent(Math.min(Math.max(u, 0), 1));
  return new THREE.Vector3().crossVectors(t, ARRIBA).normalize(); // a la derecha del sentido de marcha
}

function puntoU(u) {
  const uc = Math.min(Math.max(u, 0), 1);
  const p = curva.getPoint(uc);
  p.y = alturaEn(p.x, p.z);
  return p;
}

export function estadoAuto(t) {
  const u = uDeT(t);
  const visible = t >= TIEMPOS[0] - 0.01 && u <= 1.0 && t < CORTE;
  const dt = 1 / 240;
  const p = puntoU(u), pA = puntoU(uDeT(t - dt)), pD = puntoU(uDeT(t + dt));
  const vel = new THREE.Vector3().subVectors(pD, pA).divideScalar(2 * dt);
  const velA = new THREE.Vector3().subVectors(p, pA).divideScalar(dt);
  const velD = new THREE.Vector3().subVectors(pD, p).divideScalar(dt);
  const acel = new THREE.Vector3().subVectors(velD, velA).divideScalar(dt);
  const rapidez = vel.length();
  const dir = rapidez > 0.01 ? vel.clone().normalize() : curva.getTangent(Math.min(Math.max(u, 0), 1));
  const lat = new THREE.Vector3().crossVectors(dir, ARRIBA).normalize();
  const yaw = Math.atan2(dir.x, dir.z);
  const pendiente = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
  const aLong = acel.dot(dir), aLat = acel.dot(lat);
  // Balanceo hacia fuera de la curva y cabeceo al frenar/acelerar (suspensión de rally blanda).
  const roll = THREE.MathUtils.clamp(aLat * 0.0045, -0.09, 0.09);
  const pitch = -pendiente + THREE.MathUtils.clamp(-aLong * 0.0022, -0.05, 0.05);
  // Derrape: la trompa apunta un poco hacia dentro de la curva.
  const derrape = THREE.MathUtils.clamp(-aLat * 0.006, -0.32, 0.32);
  return { u, visible, pos: p, dir, lat, yaw, pitch, roll, derrape, rapidez, aLat, aLong, metros: metrosEn(u) };
}

// Fotogramas clave de la especificación (cámara virtual). "seguir" = cuánto mira al auto.
export const KEYFRAMES = [
  { t: 0.0, zoom: 1.0, shake: 0.02, mira: [-0.05, 0.05], seguir: 0.0 },
  { t: 2.2, zoom: 1.05, shake: 0.08, mira: [-0.08, 0.08], seguir: 0.0 },
  { t: 4.5, zoom: 1.18, shake: 0.22, mira: [0.02, 0.02], seguir: 0.75 },
  { t: 6.2, zoom: 1.35, shake: 0.45, mira: [0.18, -0.04], seguir: 1.0 },
  { t: 7.5, zoom: 1.42, shake: 0.5, mira: [0.08, -0.08], seguir: 1.0 },
  { t: 9.2, zoom: 1.15, shake: 0.2, mira: [-0.06, 0.05], seguir: 1.0 },
  { t: 11.0, zoom: 1.02, shake: 0.05, mira: [-0.04, 0.04], seguir: 1.0 },
  { t: 12.56, zoom: 1.0, shake: 0.0, mira: [0.0, 0.0], seguir: 1.0 },
];
// Igual que el original: al final corta de vuelta al plano general de la curva vacía (bucle).
export const CORTE = 12.15;
const kt = KEYFRAMES.map((k) => k.t);
const fZoom = monotona(kt, KEYFRAMES.map((k) => k.zoom));
const fShake = monotona(kt, KEYFRAMES.map((k) => k.shake));
const fMiraX = monotona(kt, KEYFRAMES.map((k) => k.mira[0]));
const fMiraY = monotona(kt, KEYFRAMES.map((k) => k.mira[1]));
const fSeguir = monotona(kt, KEYFRAMES.map((k) => k.seguir));

export const FOV_BASE = 34;
export const CAM_BASE = new THREE.Vector3(-1, 0, 3);
const CENTRO_ESCENA = new THREE.Vector3(-1, 0, -48);

function ruido(t, semilla) {
  return Math.sin(t * 13.1 + semilla) * 0.5 + Math.sin(t * 23.7 + semilla * 1.7) * 0.3 + Math.sin(t * 41.3 + semilla * 2.3) * 0.2;
}

function objetivoCrudo(t) {
  const c = CENTRO_ESCENA.clone(); c.y = alturaEn(c.x, c.z) + 1.0;
  const a = estadoAuto(Math.min(Math.max(t, 1.7), 11.9));
  const pa = a.pos.clone(); pa.y += 0.9;
  // Paneo en ángulo (no en línea recta) para que el giro de 180° sea un barrido limpio.
  const cam = CAM_BASE.clone(); cam.y = alturaEn(cam.x, cam.z) + 2.6;
  const dc = c.sub(cam), da = pa.sub(cam);
  const w = THREE.MathUtils.clamp(fSeguir(t), 0, 1);
  const angC = Math.atan2(dc.x, -dc.z), angA = Math.atan2(da.x, -da.z);
  let dAng = angA - angC; while (dAng > Math.PI) dAng -= 2 * Math.PI; while (dAng < -Math.PI) dAng += 2 * Math.PI;
  const ang = angC + dAng * w;
  const incC = Math.atan2(dc.y, Math.hypot(dc.x, dc.z)), incA = Math.atan2(da.y, Math.hypot(da.x, da.z));
  const inc = incC + (incA - incC) * w;
  return [ang, inc];
}

export function estadoCamara(t) {
  const pos = CAM_BASE.clone();
  pos.y = alturaEn(pos.x, pos.z) + 2.6; // espectador de pie en lo alto del talud
  const final = t >= CORTE;
  const tt = final ? 0 : t;
  let ang = 0, inc = 0;
  const N = 5;
  const ref = objetivoCrudo(tt)[0];
  for (let i = 0; i < N; i++) {
    const [a, b] = objetivoCrudo(tt + (i - (N - 1) / 2) * 0.04);
    let d = a - ref; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    ang += ref + d; inc += b;
  }
  ang /= N; inc /= N;
  inc += 0.025; // aire arriba: sujeto un poco por debajo del centro
  const mira = new THREE.Vector3(pos.x + Math.sin(ang) * Math.cos(inc) * 50, pos.y + Math.sin(inc) * 50, pos.z - Math.cos(ang) * Math.cos(inc) * 50);
  const zoom = final ? 1.0 : fZoom(t);
  const fov = (2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(FOV_BASE / 2)) / zoom) * 180) / Math.PI;
  const shake = final ? 0.01 : Math.max(0, fShake(t));
  // Cámara en mano: deriva lenta siempre + temblor según la especificación.
  const deriva = 0.15;
  return {
    pos, mira, fov, zoom, shake, final,
    desvio: final ? [0, 0] : [fMiraX(t), fMiraY(t)],
    temblor: [ruido(t, 1.3) * shake + Math.sin(t * 0.9) * deriva * 0.3, ruido(t, 7.9) * shake + Math.sin(t * 0.6 + 2) * deriva * 0.3, ruido(t, 4.1) * shake],
  };
}

export function rng(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
