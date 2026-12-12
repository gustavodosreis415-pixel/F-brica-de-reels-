"""Sonido del reel: voz + ambientes + pocos efectos sintetizados (cada efecto máx. 2 veces).
Uso: python3 sonido.py ../entrada/voz.m4a salida/mezcla.wav"""
import sys, subprocess
import numpy as np
from scipy.signal import butter, sosfilt
from scipy.io import wavfile

SR = 48000; DUR = 63.6; N = int(DUR * SR)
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
def calle(d):
    n = int(d * SR); s = lp(noise(n), 500) + hp(noise(n), 3000) * 0.15; return s / np.abs(s).max()
def retumbo(d, f=70):
    """temblor: ruido grave con golpes irregulares"""
    n = int(d * SR); t = np.arange(n) / SR
    s = lp(noise(n), f, 4) * (0.7 + 0.3 * np.sin(2 * np.pi * 3.3 * t) * np.sin(2 * np.pi * 1.7 * t + 1))
    s += lp(noise(n), 250, 2) * 0.25 * np.abs(np.sin(2 * np.pi * 6.1 * t))
    return s / np.abs(s).max()
def bed(fn, t0, t1, g, fi=0.3, fo=0.4):
    x = fn(t1 - t0); put(x * fade(len(x), fi, fo), t0, g)
bed(calle, 0, 2.4, 0.04); bed(calle, 57.6, 63.6, 0.035)
for t0, t1, gn in [(0, 2.6, 0.35), (2.4, 6.5, 0.22), (6.48, 11.84, 0.18), (18.64, 21.52, 0.4), (30.2, 33.2, 0.12), (43.36, 47.2, 0.14), (50.24, 57.7, 0.22), (61.75, 63.6, 0.12)]:
    bed(retumbo, t0, t1, gn, 0.08, 0.35)
for t0, t1 in [(11.84, 18.64), (21.52, 30.2), (35.2, 43.36), (47.2, 50.24)]:
    n = seg(t0, t1); t = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * f * t + i) for i, f in enumerate([55, 82.4, 110.2])) / 3
    s *= 1 + 0.2 * np.sin(2 * np.pi * 0.25 * t); put(s * fade(n, 0.5, 0.6), t0, 0.025)

# ---------- efectos (cada uno 2 veces como máximo) ----------
def whoosh(d=0.7):
    n = int(d * SR); t = np.arange(n) / SR; s = noise(n); f = 300 + 2500 * np.sin(np.pi * t / d) ** 2
    out = np.zeros(n); blk = 1200
    for i in range(0, n, blk): out[i:i + blk] = bp(s[i:i + blk], max(80, f[i] * 0.6), f[i] * 1.4)
    return out * np.sin(np.pi * t / d) ** 2
put(whoosh(0.8), 11.55, 0.13); put(whoosh(0.8), 46.95, 0.12)
def grieta(d=1.2):
    n = int(d * SR); s = np.zeros(n)
    for k in range(60):
        i = int(rng.uniform(0, 0.7) * SR * (k / 60) ** 0.5 * 1.4); m = int(0.02 * SR)
        if i + m < n: s[i:i + m] += bp(noise(m), 800, 5000) * env(m, 0.0005, 0.005) * rng.uniform(0.3, 1)
    s += lp(noise(n), 150, 4) * env(n, 0.01, 0.4) * 0.6
    return s / np.abs(s).max()
put(grieta(), 2.6, 0.3); put(grieta(1.0), 46.35, 0.45)
def vidrio(d=1.0):
    n = int(d * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for k in range(25):
        i = int(rng.uniform(0, 0.5) * SR); m = int(0.25 * SR); f = rng.uniform(2500, 7000)
        if i + m < n: s[i:i + m] += np.sin(2 * np.pi * f * np.arange(m) / SR) * env(m, 0.0005, 0.04) * rng.uniform(0.2, 1)
    return s / np.abs(s).max() * 0.8 + hp(noise(n), 3000) * env(n, 0.001, 0.08) * 0.3
put(vidrio(), 55.95, 0.18)
def derrumbe(d=2.2):
    n = int(d * SR); s = lp(noise(n), 180, 4) * env(n, 0.02, 0.9) * 2 + bp(noise(n), 300, 3000) * env(n, 0.05, 0.6) * 0.5
    return s / np.abs(s).max()
put(derrumbe(), 19.4, 0.4)
def golpe():
    n = int(0.8 * SR); t = np.arange(n) / SR; s = np.sin(2 * np.pi * (60 + 40 * np.exp(-t * 10)) * t) * env(n, 0.002, 0.25); return s
put(golpe(), 22.48, 0.3)
def ding():
    n = int(0.7 * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * 1320 * t) + 0.5 * np.sin(2 * np.pi * 1980 * t)) * env(n, 0.002, 0.18) * 0.6
put(ding(), 33.7, 0.12); put(ding(), 54.85, 0.12)

# ---------- voz ----------
vz = np.zeros(N); vz[:min(N, len(voz))] = voz[:N]
L += vz; Rr += vz
mix = np.stack([L, Rr], 1); pk = np.abs(mix).max()
if pk > 0.97: mix *= 0.97 / pk
wavfile.write(sys.argv[2], SR, (mix * 32767).astype(np.int16))
print('ok', pk)
