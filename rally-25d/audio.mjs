// Sintetiza la banda sonora siguiendo audioConfig.events de la especificación:
// ambiente de bosque, motor que se acerca/aleja (curvas de tono), paso con Doppler,
// cambios de marcha y petardeos, y agarre de neumáticos. Paneo estéreo según dónde está el
// auto respecto a la cámara (mismo reloj que la imagen).
// Uso: node audio.mjs → salida/audio.wav (luego se normaliza a −14 LUFS al mezclar).
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { DURACION, estadoAuto, estadoCamara, monotona, rng } from './pista.mjs';

const SR = 48000;
const N = Math.ceil(DURACION * SR);
const L = new Float32Array(N), R = new Float32Array(N);
const db = (g) => Math.pow(10, g / 20);
const azar = rng(4242);
const ruidoB = () => azar() * 2 - 1;

// Envolvente de un evento: entra y sale con fundidos (en segundos).
function env(t, a, b, fadeIn = 0.4, fadeOut = 0.6) {
  if (t < a || t > b) return 0;
  return Math.min(1, (t - a) / fadeIn, (b - t) / fadeOut);
}
const suave = (x) => x * x * (3 - 2 * x);

// Filtros de un polo (paso bajo) y biquad paso banda.
function pasoBajo(fc) { let y = 0; return (x, f = fc) => { const a = 1 - Math.exp((-2 * Math.PI * f) / SR); y += a * (x - y); return y; }; }
function pasoBanda(f0, q) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0, b1, b2, a1, a2;
  const set = (f) => { const w = (2 * Math.PI * f) / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al; b0 = al / a0; b1 = 0; b2 = -al / a0; a1 = (-2 * Math.cos(w)) / a0; a2 = (1 - al) / a0; };
  set(f0);
  return (x, f) => { if (f) set(f); const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}

// Paneo: ángulo horizontal del auto respecto al eje de la cámara.
const paneos = [], tPaneo = [];
for (let t = 0; t <= DURACION + 0.05; t += 0.02) {
  const a = estadoAuto(Math.min(Math.max(t, 1.6), 12.1)), c = estadoCamara(t);
  const fwd = new THREE.Vector3().subVectors(c.mira, c.pos).setY(0).normalize();
  const der = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const v = new THREE.Vector3().subVectors(a.pos, c.pos).setY(0);
  const ang = Math.atan2(v.dot(der), v.dot(fwd));
  tPaneo.push(t); paneos.push(Math.max(-0.85, Math.min(0.85, ang / 0.6)));
}
const fPaneo = monotona(tPaneo, paneos);
function escribir(i, v, pan) {
  const p = (pan + 1) * Math.PI / 4;
  L[i] += v * Math.cos(p); R[i] += v * Math.sin(p);
}

// ---------- aud_forest_ambience (0–12.56 s, −16 dB) ----------
{
  const lp1 = pasoBajo(420), lp2 = pasoBajo(380), hp = pasoBajo(60);
  const hojas = pasoBanda(3200, 0.7);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const viento = 0.65 + 0.35 * Math.sin(t * 0.7) * Math.sin(t * 0.23 + 1);
    const n = ruidoB();
    const base = lp1(n); const baseR = lp2(ruidoB());
    const h = hojas(ruidoB()) * 0.25 * (0.5 + 0.5 * Math.sin(t * 1.9));
    const g = db(-16) * 2.2 * viento * env(t, 0, DURACION, 0.3, 0.8);
    const dc = hp(base);
    L[i] += g * (base - dc + h); R[i] += g * (baseR - dc + h * 0.8);
  }
  // Pájaros lejanos.
  for (const [t0, f0, pan] of [[0.4, 3600, -0.6], [1.3, 4200, 0.5], [3.1, 3900, -0.3], [10.4, 4000, 0.6], [11.6, 3500, -0.5], [12.0, 4300, 0.2]]) {
    for (let k = 0; k < 3; k++) {
      const ini = Math.floor((t0 + k * 0.13) * SR), dur = Math.floor(0.08 * SR);
      let fase = 0;
      for (let j = 0; j < dur && ini + j < N; j++) {
        const x = j / dur, f = f0 * (1 + 0.25 * Math.sin(x * Math.PI));
        fase += (2 * Math.PI * f) / SR;
        escribir(ini + j, Math.sin(fase) * Math.sin(x * Math.PI) * db(-34), pan);
      }
    }
  }
}

// ---------- Motor (aud_engine_approach / aud_pass_by_peak / aud_engine_recede) ----------
// Curva de tono concatenada de la especificación.
const curvaTono = monotona([2.0, 5.5, 6.8, 8.2, 12.2], [0.78, 1.12, 1.24, 0.92, 0.65]);
// Ganancia por tramo (dB) con fundidos cruzados entre eventos.
function gananciaMotor(t) {
  const a = env(t, 2.0, 5.5, 1.6, 0.35) * db(-6) * suave(Math.min(1, Math.max(0, (t - 2.0) / 3.5)) * 0.6 + 0.4);
  const p = env(t, 5.4, 8.3, 0.35, 0.4) * db(0);
  const r = env(t, 8.1, 12.2, 0.3, 2.6) * db(-10);
  return a + p + r;
}
// Cambios de marcha: el régimen sube en rampa y cae en cada cambio (aud_shifts_and_pops 4.8–9.0).
const CAMBIOS = [3.3, 4.9, 5.75, 6.15, 7.35, 7.95, 8.7]; // 5.75/6.15: rebajes al frenar
const REBAJES = new Set([5.75, 6.15]);
function regimen(t) {
  let prev = 1.6;
  for (const c of CAMBIOS) { if (t < c) break; prev = c; }
  const sig = CAMBIOS.find((c) => c > t) ?? DURACION;
  const x = (t - prev) / (sig - prev);
  if (REBAJES.has(prev)) return 1.12 - 0.12 * x; // tras rebajar: régimen alto que cae al frenar
  return 0.86 + 0.2 * x; // acelera dentro de la marcha
}
{
  const fBase = 62; // ~3700 rpm × 2 explosiones por vuelta / 60 → la fundamental real
  const armon = [1, 0.62, 0.48, 0.33, 0.28, 0.2, 0.17, 0.12, 0.1, 0.07, 0.06, 0.05];
  const fases = new Float64Array(armon.length + 1);
  const lp = pasoBajo(2000), lpEsc = pasoBanda(140, 1.2), rasp = pasoBanda(900, 1.5);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const g = gananciaMotor(t);
    if (g < 1e-5) continue;
    const dist = Math.max(0, Math.min(1, (g / db(0))));
    const f0 = fBase * curvaTono(Math.max(2, t)) * regimen(t) * 2.4;
    let s = 0;
    for (let k = 0; k < armon.length; k++) {
      fases[k] += (2 * Math.PI * f0 * (k + 1)) / SR;
      s += Math.sin(fases[k] + (k % 3) * 0.7) * armon[k];
    }
    fases[armon.length] += (2 * Math.PI * f0 * 0.5) / SR; // desequilibrio de cigüeñal
    s += Math.sin(fases[armon.length]) * 0.25;
    s += rasp(ruidoB(), f0 * 4) * 1.6 + lpEsc(ruidoB(), f0) * 2.5; // aspereza del escape
    s = Math.tanh(s * 1.6);
    // Aire: de lejos solo llegan graves; cerca, todo el brillo.
    const brillo = 600 + 7400 * dist * dist;
    s = lp(s, brillo);
    escribir(i, s * g * 0.55, fPaneo(t));
  }
}

// ---------- aud_shifts_and_pops (4.8–9.0, −2 dB) ----------
{
  const r = rng(77);
  const disparos = [];
  for (const c of CAMBIOS) if (c >= 4.8 && c <= 9.0) disparos.push([c, REBAJES.has(c) ? 3 : 1]);
  // Petardeos en la retención al frenar (antes del vértice) y al levantar al salir.
  for (let t = 5.55; t < 6.25; t += 0.05 + r() * 0.07) disparos.push([t, 0.6 + r() * 0.5]);
  for (let t = 8.35; t < 8.95; t += 0.07 + r() * 0.1) disparos.push([t, 0.4 + r() * 0.4]);
  const lp = pasoBajo(1800);
  for (const [t0, fuerza] of disparos) {
    const ini = Math.floor(t0 * SR), dur = Math.floor((0.04 + 0.05 * fuerza) * SR);
    let fase = 0;
    const g = db(-2) * env(t0, 4.8, 9.0, 0.1, 0.1) * (0.35 + 0.25 * Math.min(fuerza, 2)) * Math.max(0.25, gananciaMotor(t0) / db(0));
    for (let j = 0; j < dur && ini + j < N; j++) {
      const x = j / dur, e = Math.exp(-x * 6);
      fase += (2 * Math.PI * (90 - 40 * x)) / SR;
      const v = (lp(ruidoB()) * 1.8 + Math.sin(fase) * 0.9) * e;
      escribir(ini + j, Math.tanh(v * 2) * g, fPaneo(t0));
    }
  }
}

// ---------- aud_asphalt_grip (5.2–8.5, −5 dB) ----------
{
  const bp = pasoBanda(1800, 1.1), bp2 = pasoBanda(600, 0.8);
  let fase = 0;
  const r = rng(91);
  for (let i = Math.floor(5.2 * SR); i < Math.min(N, Math.floor(8.5 * SR)); i++) {
    const t = i / SR;
    const a = estadoAuto(t);
    const carga = Math.min(1, Math.abs(a.aLat) / 14 + Math.max(0, -a.aLong) / 22);
    const g = db(-5) * env(t, 5.2, 8.5, 0.4, 0.7) * (0.3 + 0.7 * carga);
    // Chirrido tonal con vibrato + roce de banda ancha + gravilla suelta.
    const fChirr = 980 + 90 * Math.sin(t * 37) + 60 * carga;
    fase += (2 * Math.PI * fChirr) / SR;
    let v = Math.sin(fase) * 0.22 * carga * carga + bp(ruidoB()) * 1.4 + bp2(ruidoB()) * 0.6;
    if (r() < 0.0012 * (0.4 + carga)) v += (r() - 0.5) * 3;
    escribir(i, v * g * 0.5, fPaneo(t));
  }
}

// Limitador suave y escritura WAV (float32 estéreo).
let pico = 0;
for (let i = 0; i < N; i++) pico = Math.max(pico, Math.abs(L[i]), Math.abs(R[i]));
const k = 0.9 / pico;
const datos = Buffer.alloc(N * 8);
for (let i = 0; i < N; i++) { datos.writeFloatLE(Math.tanh(L[i] * k * 1.1), i * 8); datos.writeFloatLE(Math.tanh(R[i] * k * 1.1), i * 8 + 4); }
const cab = Buffer.alloc(44);
cab.write('RIFF', 0); cab.writeUInt32LE(36 + datos.length, 4); cab.write('WAVE', 8);
cab.write('fmt ', 12); cab.writeUInt32LE(16, 16); cab.writeUInt16LE(3, 20); cab.writeUInt16LE(2, 22);
cab.writeUInt32LE(SR, 24); cab.writeUInt32LE(SR * 8, 28); cab.writeUInt16LE(8, 32); cab.writeUInt16LE(32, 34);
cab.write('data', 36); cab.writeUInt32LE(datos.length, 40);
const dir = path.dirname(new URL(import.meta.url).pathname);
fs.mkdirSync(path.join(dir, 'salida'), { recursive: true });
fs.writeFileSync(path.join(dir, 'salida', 'audio.wav'), Buffer.concat([cab, datos]));
console.log('audio.wav', (N / SR).toFixed(2), 's');
