"""Sonido del reel: voz + ambientes + pocos efectos sintetizados (cada efecto máx. 2 veces).
Uso: python3 sonido.py ../entrada/voz.m4a salida/mezcla.wav"""
import sys, subprocess
import numpy as np
from scipy.signal import butter, sosfilt
from scipy.io import wavfile

SR = 48000; DUR = 63.0; N = int(DUR * SR)
rng = np.random.default_rng(7)
raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', sys.argv[1], '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
voz = np.frombuffer(raw, np.float32).astype(np.float64)
L = np.zeros(N); Rr = np.zeros(N)

def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x)
def noise(n): return rng.standard_normal(n)
def env(n, a, r):  # ataque / caída en segundos
    t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / r)
def fade(n, fi, fo):
    e = np.ones(n); a = int(fi * SR); b = int(fo * SR)
    if a: e[:a] = np.linspace(0, 1, a)
    if b: e[-b:] = np.linspace(1, 0, b)
    return e
def put(sig, t0, gain=1.0, pan=0.0):
    i = int(t0 * SR); n = min(len(sig), N - i)
    if n <= 0: return
    L[i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 - pan)) * 1.41; Rr[i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 + pan)) * 1.41
def seg(t0, t1): return int((t1 - t0) * SR)

# ---------- ambientes (camas, no cuentan como efectos) ----------
def olas(d):
    n = int(d * SR); t = np.arange(n) / SR
    s = lp(noise(n), 900) * (0.55 + 0.45 * np.sin(2 * np.pi * t / 4.2) ** 2) + hp(noise(n), 2500) * 0.25 * np.sin(2 * np.pi * t / 4.2 + 1) ** 4
    return s / np.abs(s).max()
def viento(d):
    n = int(d * SR); t = np.arange(n) / SR
    s = bp(noise(n), 250, 1200) * (0.6 + 0.4 * np.sin(2 * np.pi * t / 3.1)); return s / np.abs(s).max()
def ciudad(d):
    n = int(d * SR); s = lp(noise(n), 500); s /= np.abs(s).max(); return s
def gaviota(t0, g):
    n = int(0.5 * SR); tt = np.arange(n) / SR
    f = 1500 + 900 * np.exp(-tt * 6) - 300 * tt
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.02, 0.18); s += 0.3 * np.sin(4 * np.pi * np.cumsum(f) / SR) * env(n, 0.02, 0.12)
    put(s, t0, g, 0.3)

# playa del reel (0–5,6): fuerte en la portada, se apaga cuando la cámara sale del celular
o = olas(5.8); e = np.ones(len(o)); k = int(3.36 * SR); e[k:] = np.linspace(1, 0.25, len(o) - k); put(o * e * fade(len(o), 0.05, 0.4), 0, 0.10)
gaviota(0.9, 0.05); gaviota(2.2, 0.04)
x = ciudad(10.6 - 5.2); put(x * fade(len(x), 0.6, 0.3), 5.2, 0.035)                      # plaza
x = viento(26.4 - 21); put(x * fade(len(x), 0.3, 0.5), 21.0, 0.05)                         # desierto
x = olas(34.4 - 28.85); put(x * fade(len(x), 0.3, 0.3), 28.85, 0.05)                       # Antofagasta
x = olas(37.8 - 34.4); put(x * fade(len(x), 0.2, 0.3), 34.4, 0.06)                         # costa boliviana
x = viento(48 - 44.6); put(x * fade(len(x), 0.2, 0.6), 44.6, 0.04)                         # mina
x = olas(56.2 - 53.2); put(x * fade(len(x), 0.3, 0.4), 53.2, 0.04)                         # lago
# colchón grave muy suave en los mapas (da continuidad)
for t0, t1 in [(10.6, 21.0), (31.68, 34.4), (40.2, 44.6), (46.45, 53.2), (56.1, 63.0)]:
    n = seg(t0, t1); t = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * f * t + i) for i, f in enumerate([55, 82.4, 110.2])) / 3
    s *= 1 + 0.2 * np.sin(2 * np.pi * 0.25 * t); put(s * fade(n, 0.5, 0.6), t0, 0.025)

# ---------- efectos (cada uno 2 veces como máximo) ----------
def whoosh(d=0.7):
    n = int(d * SR); t = np.arange(n) / SR; s = noise(n); f = 300 + 2500 * np.sin(np.pi * t / d) ** 2
    out = np.zeros(n); blk = 1200
    for i in range(0, n, blk): out[i:i + blk] = bp(s[i:i + blk], max(80, f[i] * 0.6), f[i] * 1.4)
    return out * np.sin(np.pi * t / d) ** 2
put(whoosh(0.9), 3.3, 0.18)        # la cámara sale del celular
put(whoosh(0.6), 10.45, 0.12)      # del personaje al mapa
def pop():
    n = int(0.25 * SR); t = np.arange(n) / SR; f = 900 * np.exp(-t * 18) + 220
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.003, 0.06)
put(pop(), 2.72, 0.25); put(pop(), 41.68, 0.22)
def silbato(d=1.1):
    n = int(d * SR); t = np.arange(n) / SR
    s = sum(a * np.sin(2 * np.pi * f * t) for f, a in [(523, 1), (659, 0.8), (784, 0.6)]) + 0.2 * bp(noise(n), 500, 2000)
    return s * fade(n, 0.08, 0.3)
put(silbato(), 26.7, 0.06)
def cañon():
    n = int(1.8 * SR); s = lp(noise(n), 160, 4) * env(n, 0.005, 0.5) * 3 + lp(noise(n), 1200) * env(n, 0.002, 0.08)
    return s / np.abs(s).max()
put(cañon(), 32.3, 0.32, -0.2); put(cañon(), 34.0, 0.26, 0.3)
def pluma(d):
    n = int(d * SR); t = np.arange(n) / SR; s = hp(noise(n), 3000) * (0.4 + 0.6 * np.abs(np.sin(2 * np.pi * 3.5 * t)))
    return s * fade(n, 0.05, 0.1)
put(pluma(1.3), 38.6, 0.05)

# ---------- voz ----------
vz = np.zeros(N); vz[:min(N, len(voz))] = voz[:N]
L += vz; Rr += vz
mix = np.stack([L, Rr], 1); pk = np.abs(mix).max()
if pk > 0.97: mix *= 0.97 / pk
wavfile.write(sys.argv[2], SR, (mix * 32767).astype(np.int16))
print('ok', pk)
