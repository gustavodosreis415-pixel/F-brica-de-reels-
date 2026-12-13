"""Sonido del reel: voz + ambientes + pocos efectos sintetizados (cada efecto máx. 2 veces).
Uso: python3 sonido.py ../entrada/voz.m4a salida/mezcla.wav"""
import sys, subprocess
import numpy as np
from scipy.signal import butter, sosfilt
from scipy.io import wavfile

SR = 48000; DUR = 62.5; N = int(DUR * SR)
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
def ciudad(d):
    n = int(d * SR); s = lp(noise(n), 500); s /= np.abs(s).max(); return s
def selva(d):
    n = int(d * SR); t = np.arange(n) / SR
    s = hp(noise(n), 4000) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 7 * t))) * 0.25 + lp(noise(n), 400) * 0.4
    for k in range(int(d * 1.6)):
        t0 = rng.uniform(0, d - 0.4); m = int(0.25 * SR); tt = np.arange(m) / SR
        f = rng.uniform(1800, 3200) + 600 * np.sin(2 * np.pi * rng.uniform(8, 14) * tt)
        i = int(t0 * SR); s[i:i + m] += 0.35 * np.sin(2 * np.pi * np.cumsum(f) / SR) * env(m, 0.01, 0.06)
    return s / np.abs(s).max()
def rio(d):
    n = int(d * SR); s = bp(noise(n), 300, 2500) * (0.7 + 0.3 * np.sin(np.arange(n) / SR * 2 * np.pi / 2.7)); return s / np.abs(s).max()
def bed(fn, t0, t1, g):
    x = fn(t1 - t0); put(x * fade(len(x), 0.3, 0.4), t0, g)
bed(ciudad, 11.4, 18.7, 0.04)
bed(selva, 24.1, 28.1, 0.05); bed(selva, 28.1, 34.2, 0.03)
bed(selva, 37.9, 41.5, 0.04); bed(rio, 41.5, 48.6, 0.035)
bed(selva, 56.0, 62.5, 0.04)
for t0, t1 in [(0, 11.4), (18.7, 24.1), (34.2, 37.9), (48.6, 56.0)]:
    n = seg(t0, t1); t = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * f * t + i) for i, f in enumerate([55, 82.4, 110.2])) / 3
    s *= 1 + 0.2 * np.sin(2 * np.pi * 0.25 * t); put(s * fade(n, 0.5, 0.6), t0, 0.025)

# ---------- efectos (cada uno 2 veces como máximo) ----------
def whoosh(d=0.7):
    n = int(d * SR); t = np.arange(n) / SR; s = noise(n); f = 300 + 2500 * np.sin(np.pi * t / d) ** 2
    out = np.zeros(n); blk = 1200
    for i in range(0, n, blk): out[i:i + blk] = bp(s[i:i + blk], max(80, f[i] * 0.6), f[i] * 1.4)
    return out * np.sin(np.pi * t / d) ** 2
put(whoosh(0.8), 4.3, 0.15); put(whoosh(0.8), 58.1, 0.13)
def moneda(f0):
    n = int(0.5 * SR); t = np.arange(n) / SR
    s = sum(a * np.sin(2 * np.pi * f0 * r * t) for r, a in [(1, 1), (2.76, 0.6), (5.4, 0.3)]); return s * env(n, 0.001, 0.12)
def papel(d=0.9):
    n = int(d * SR); t = np.arange(n) / SR
    return bp(noise(n), 1500, 6000) * (0.4 + 0.6 * np.abs(np.sin(2 * np.pi * 9 * t))) * fade(n, 0.05, 0.3)
put(papel(), 18.9, 0.07, -0.3); put(papel(1.1), 19.5, 0.06, 0.3)
def cohete(d=3.6):
    n = int(d * SR); s = lp(noise(n), 300, 4) * 2 + bp(noise(n), 400, 2000) * 0.6
    return s / np.abs(s).max() * fade(n, 0.15, 1.2)
put(cohete(1.9), 30.15, 0.30); put(cohete(1.6), 32.4, 0.10)
def sello():
    n = int(0.6 * SR); s = lp(noise(n), 200, 4) * env(n, 0.002, 0.12) * 3 + lp(noise(n), 1500) * env(n, 0.001, 0.03)
    return s / np.abs(s).max()
put(sello(), 52.6, 0.3)
def auto(d=2.0):
    n = int(d * SR); t = np.arange(n) / SR
    s = lp(noise(n), 700) * np.exp(-((t - d / 2) / (d / 4)) ** 2); return s / np.abs(s).max()
put(auto(), 43.5, 0.06)
def golpe():
    n = int(0.8 * SR); t = np.arange(n) / SR; s = np.sin(2 * np.pi * (60 + 40 * np.exp(-t * 10)) * t) * env(n, 0.002, 0.25); return s
put(golpe(), 56.25, 0.3)

# ---------- voz ----------
vz = np.zeros(N); vz[:min(N, len(voz))] = voz[:N]
L += vz; Rr += vz
mix = np.stack([L, Rr], 1); pk = np.abs(mix).max()
if pk > 0.97: mix *= 0.97 / pk
wavfile.write(sys.argv[2], SR, (mix * 32767).astype(np.int16))
print('ok', pk)
