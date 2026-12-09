// Geometría de la pista, coreografía del auto y de la cámara.
// Lo usan la escena (navegador) y el sintetizador de audio (Node), para que imagen y sonido
// salgan del mismo reloj.
import * as THREE from 'three';

export const FPS = 60;
export const DURACION = 12.56;
export const ANCHO = 3840;
export const ALTO = 2160;
export const MEDIO_ANCHO_PISTA = 3.6;

// Terreno: sube con la distancia (el tramo "asciende" hacia el fondo) con ondulaciones suaves.
export function alturaEn(x, z) {
  const subida = 0.11 * Math.max(0, -z - 10);
  return subida + 1.1 * Math.sin(x * 0.045 + 1.0) * Math.cos(z * 0.03) + 0.6 * Math.sin(x * 0.11 + z * 0.07);
}

// Horquilla: entra desde arriba a la izquierda, vértice frente a la cámara (derecha) y vuelve a
// subir hacia la izquierda entre los árboles.
const CONTROL = [
  [-62, -175], [-48, -125], [-30, -78], [-12, -40], [4, -14], [14, 0],
  [16, 9],
  [10, 16], [0, 14], [-10, 4], [-20, -14], [-34, -45], [-55, -85], [-80, -125], [-110, -165],
];
// Segundo en que el auto pasa por cada punto de control (llega al vértice ≈ 6,2 s).
const TIEMPOS = [1.55, 2.55, 3.45, 4.2, 4.95, 5.6, 6.25, 6.85, 7.45, 8.05, 8.75, 9.55, 10.4, 11.25, 12.1];

export const curva = new THREE.CatmullRomCurve3(
  CONTROL.map(([x, z]) => new THREE.Vector3(x, alturaEn(x, z), z)),
  false, 'centripetal',
);
export const N_CONTROL = CONTROL.length;
export const U_VERTICE = 6 / (N_CONTROL - 1);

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
  const visible = t >= TIEMPOS[0] - 0.01 && u <= 1.0;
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

// Fotogramas clave de la especificación (cámara virtual).
export const KEYFRAMES = [
  { t: 0.0, zoom: 1.0, shake: 0.02, mira: [-0.05, 0.05], seguir: 0.0 },
  { t: 2.2, zoom: 1.05, shake: 0.08, mira: [-0.08, 0.08], seguir: 0.35 },
  { t: 4.5, zoom: 1.18, shake: 0.22, mira: [0.02, 0.02], seguir: 0.8 },
  { t: 6.2, zoom: 1.35, shake: 0.45, mira: [0.18, -0.04], seguir: 1.0 },
  { t: 7.5, zoom: 1.42, shake: 0.5, mira: [0.08, -0.08], seguir: 1.0 },
  { t: 9.2, zoom: 1.15, shake: 0.2, mira: [-0.06, 0.05], seguir: 0.9 },
  { t: 11.0, zoom: 1.02, shake: 0.05, mira: [-0.04, 0.04], seguir: 0.4 },
  { t: 12.56, zoom: 1.0, shake: 0.0, mira: [0.0, 0.0], seguir: 0.0 },
];
const kt = KEYFRAMES.map((k) => k.t);
const fZoom = monotona(kt, KEYFRAMES.map((k) => k.zoom));
const fShake = monotona(kt, KEYFRAMES.map((k) => k.shake));
const fMiraX = monotona(kt, KEYFRAMES.map((k) => k.mira[0]));
const fMiraY = monotona(kt, KEYFRAMES.map((k) => k.mira[1]));
const fSeguir = monotona(kt, KEYFRAMES.map((k) => k.seguir));

export const FOV_BASE = 38;
// Cámara en un talud por fuera del vértice, como un espectador con trípode.
const CAM_BASE = new THREE.Vector3(30, 0, 33);
const CENTRO_ESCENA = new THREE.Vector3(-8, 0, -45);

// Ruido suave determinista para el temblor de cámara.
function ruido(t, semilla) {
  return Math.sin(t * 13.1 + semilla) * 0.5 + Math.sin(t * 23.7 + semilla * 1.7) * 0.3 + Math.sin(t * 41.3 + semilla * 2.3) * 0.2;
}

// Mirada suavizada: media del objetivo en una ventana corta (paneo como operador humano).
function objetivoCrudo(t) {
  const c = CENTRO_ESCENA.clone(); c.y = alturaEn(c.x, c.z) + 1;
  const a = estadoAuto(Math.min(Math.max(t, 1.6), 12.1));
  const pa = a.pos.clone(); pa.y += 0.8;
  return c.lerp(pa, THREE.MathUtils.clamp(fSeguir(t), 0, 1));
}

export function estadoCamara(t) {
  const pos = CAM_BASE.clone();
  pos.x -= 1.6 * (t / DURACION); // grúa lenta: refuerza el paralaje
  pos.y = alturaEn(pos.x, pos.z) + 5.2;
  const mira = new THREE.Vector3();
  const N = 5;
  for (let i = 0; i < N; i++) mira.add(objetivoCrudo(t + (i - (N - 1) / 2) * 0.05));
  mira.divideScalar(N);
  mira.y += 2.2; // sujeto en el tercio inferior: más bosque, menos pasto vacío
  const zoom = fZoom(t);
  const fov = (2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(FOV_BASE / 2)) / zoom) * 180) / Math.PI;
  const shake = Math.max(0, fShake(t));
  return {
    pos, mira, fov, zoom, shake,
    desvio: [fMiraX(t), fMiraY(t)],
    temblor: [ruido(t, 1.3) * shake, ruido(t, 7.9) * shake, ruido(t, 4.1) * shake],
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
