"""Sonido del reel "Australia: 10 datos": voz intacta + música de fondo emotiva + ambientes + pocos efectos
(cada efecto máx. 2 veces). Uso: python3 sonido.py ../entrada/voz.m4a salida/mezcla.wav"""
import sys, subprocess
import numpy as np
from scipy.signal import butter, sosfilt
from scipy.io import wavfile

SR = 48000; DUR = 65.05; N = int(DUR * SR)
rng = np.random.default_rng(11)
raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', sys.argv[1], '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
voz = np.frombuffer(raw, np.float32).astype(np.float64)
L = np.zeros(N); Rr = np.zeros(N)

def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x)
def noise(n): return rng.standard_normal(n)
def env(n, a, r):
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
def norm(x): return x / (np.abs(x).max() + 1e-9)

# ---------- música: acordes suaves (pad) por sección ----------
def pad(freqs, d, trem=0.0, bright=900):
    n = int(d * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for i, f in enumerate(freqs):
        for det in (-0.6, 0.6):
            ph = 2 * np.pi * (f + det) * t + i
            s += np.sin(ph) + 0.35 * np.sin(2 * ph) + 0.15 * np.sin(3 * ph)
    s = lp(s, bright)
    if trem: s *= 1 + trem * np.sin(2 * np.pi * 5.5 * t)
    return norm(s)
SECT = [  # (desde, hasta, notas, ganancia, trémolo, brillo)
    (0.0, 4.3, [110.0, 164.8, 220.0, 261.6], 0.05, 0, 800),           # globo (Am)
    (4.2, 13.7, [87.3, 130.8, 174.6, 261.6], 0.055, 0, 1200),         # tamaño (F)
    (13.6, 21.7, [73.4, 110.0, 146.8, 220.0], 0.05, 0, 900),          # pocas personas (Dm)
    (21.6, 23.6, [130.8, 196.0, 261.6, 329.6], 0.055, 0, 1800),       # playa (C)
    (23.5, 33.75, [82.4, 123.5, 174.6, 246.9], 0.06, 0.15, 1100),     # el centro, desierto (Em)
    (33.68, 43.25, [110.0, 164.8, 220.0, 329.6], 0.06, 0, 1300),      # Uluru (Am)
    (43.16, 53.25, [98.0, 146.8, 196.0, 293.7], 0.055, 0, 1700),      # arrecife (G)
    (53.18, 61.45, [87.3, 130.8, 174.6, 220.0], 0.055, 0, 1200),      # capital, seco (F)
    (61.36, 65.05, [110.0, 164.8, 246.9, 261.6], 0.055, 0, 800),      # pregunta final
]
for t0, t1, fr, gn, tr, br in SECT:
    x = pad(fr, t1 - t0, tr, br); put(x * fade(len(x), 0.4, 0.5 if t1 < 65 else 1.0), t0, gn)
# latido grave en el centro vacío
for tt in np.arange(18.9, 21.5, 0.62):
    n = int(0.35 * SR); t = np.arange(n) / SR; put(np.sin(2 * np.pi * 52 * t) * env(n, 0.005, 0.12), tt, 0.09)
# notas de didgeridoo-pad: zumbido grave al aparecer Uluru
n = int(9.4 * SR); t = np.arange(n) / SR; dg = np.sin(2 * np.pi * 65.4 * t + 2 * np.sin(2 * np.pi * 0.9 * t)) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.45 * t))
put(norm(lp(dg + 0.3 * np.sin(2 * np.pi * 130.8 * t), 600)) * fade(n, 0.8, 1.0), 33.7, 0.06)

# ---------- ambientes ----------
def viento(d):
    n = int(d * SR); t = np.arange(n) / SR; return norm(lp(noise(n), 400) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.23 * t)))
def bed(fn, t0, t1, g, fi=0.3, fo=0.3):
    x = fn(t1 - t0); put(x * fade(len(x), fi, fo), t0, g)
def espacio(d):
    n = int(d * SR); t = np.arange(n) / SR; return norm(lp(noise(n), 120) + 0.4 * np.sin(2 * np.pi * 41 * t))
bed(espacio, 0, 4.25, 0.05); bed(espacio, 51.36, 53.2, 0.05); bed(espacio, 63.64, 65.05, 0.05)
def olas(d):
    n = int(d * SR); t = np.arange(n) / SR; return norm(lp(noise(n), 900) * (0.45 + 0.55 * np.sin(2 * np.pi * 0.35 * t) ** 2))
bed(olas, 21.58, 23.55, 0.08)
def gaviotas(t0, t1, g):
    for tt in np.arange(t0, t1, 0.8):
        n = int(0.35 * SR); t = np.arange(n) / SR; f = 1400 + 500 * np.exp(-t * 9)
        put(np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.01, 0.12), tt + rng.uniform(0, 0.2), g, rng.uniform(-0.6, 0.6))
gaviotas(21.7, 23.3, 0.018)
bed(viento, 23.5, 33.7, 0.05); bed(viento, 33.68, 43.16, 0.035); bed(viento, 57.32, 61.36, 0.06)
def grillos(t0, t1, g):
    for tt in np.arange(t0, t1, 0.33):
        n = int(0.08 * SR); t = np.arange(n) / SR; put(np.sin(2 * np.pi * 4600 * t) * (0.5 + 0.5 * np.sin(2 * np.pi * 60 * t)) * env(n, 0.003, 0.03), tt, g, rng.uniform(-0.5, 0.5))
grillos(41.2, 43.1, 0.012)
def burbujas(d):
    n = int(d * SR); s = lp(noise(n), 300) * 0.5
    for k in range(int(d * 9)):
        i = int(rng.uniform(0, d - 0.1) * SR); m = int(0.05 * SR); tt = np.arange(m) / SR; f = rng.uniform(500, 1400)
        if i + m < n: s[i:i + m] += np.sin(2 * np.pi * (f + 3000 * tt) * tt) * env(m, 0.002, 0.015) * rng.uniform(0.3, 1)
    return norm(s)
bed(burbujas, 45.72, 47.85, 0.08)
def ciudad(d):
    n = int(d * SR); return norm(lp(noise(n), 700) + hp(noise(n), 2500) * 0.1)
bed(ciudad, 53.18, 55.1, 0.04)
def motor(d):
    n = int(d * SR); t = np.arange(n) / SR; return norm(np.sin(2 * np.pi * 38 * t) * (1 + 0.4 * np.sin(2 * np.pi * 9 * t)) + lp(noise(n), 160) * 0.8)
bed(motor, 31.8, 33.68, 0.03, 0.6, 0.3)

# ---------- efectos (cada uno 2 veces como máximo) ----------
def riser(d):
    n = int(d * SR); t = np.arange(n) / SR; s = noise(n); out = np.zeros(n); blk = 1200
    for i in range(0, n, blk):
        f = 200 + 4000 * (i / n) ** 2; out[i:i + blk] = bp(s[i:i + blk], max(60, f * 0.7), f * 1.3)
    out += np.sin(2 * np.pi * (80 + 300 * (t / d) ** 2) * t) * 0.4
    return norm(out) * (t / d) ** 1.5
put(riser(1.4), 0.25, 0.08)
def impacto():
    n = int(2.2 * SR); t = np.arange(n) / SR
    return norm(np.sin(2 * np.pi * (45 + 60 * np.exp(-t * 6)) * t) * env(n, 0.003, 0.9) + lp(noise(n), 500) * env(n, 0.002, 0.25) * 0.6)
put(impacto(), 4.3, 0.3); put(impacto(), 34.0, 0.26)
def whoosh(d=0.9):
    n = int(d * SR); t = np.arange(n) / SR; s = noise(n); f = 300 + 2500 * np.sin(np.pi * t / d) ** 2
    out = np.zeros(n); blk = 1200
    for i in range(0, n, blk): out[i:i + blk] = bp(s[i:i + blk], max(80, f[i] * 0.6), f[i] * 1.4)
    return out * np.sin(np.pi * t / d) ** 2
put(whoosh(1.2), 23.45, 0.14); put(whoosh(1.1), 63.5, 0.1)
def ding():
    n = int(1.2 * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * 880 * t) + 0.5 * np.sin(2 * np.pi * 1320 * t)) * env(n, 0.002, 0.35) * 0.6
put(ding(), 16.7, 0.1); put(ding(), 56.3, 0.1)
def error():
    n = int(0.45 * SR); t = np.arange(n) / SR; return norm((np.sign(np.sin(2 * np.pi * 150 * t)) * 0.5 + np.sin(2 * np.pi * 110 * t)) * env(n, 0.003, 0.18))
put(error(), 54.1, 0.12)
def golpe():
    n = int(0.4 * SR); t = np.arange(n) / SR; return norm(np.sin(2 * np.pi * (110 + 80 * np.exp(-t * 30)) * t) * env(n, 0.001, 0.07) + lp(noise(n), 2000) * env(n, 0.001, 0.02))
put(golpe(), 8.5, 0.18); put(golpe(), 11.95, 0.2)
def brillo(d=1.6):
    n = int(d * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for k, f in enumerate([1318.5, 1568.0, 1975.5, 2637.0]):
        i = int(k * 0.09 * SR); m = n - i; tt = np.arange(m) / SR; s[i:] += np.sin(2 * np.pi * f * tt) * env(m, 0.002, 0.4)
    return norm(s)
put(brillo(), 48.0, 0.07)
# ---------- voz (sin tocar) ----------
vz = np.zeros(N); vz[:min(N, len(voz))] = voz[:N]
L += vz; Rr += vz
mix = np.stack([L, Rr], 1); pk = np.abs(mix).max()
if pk > 0.97: mix *= 0.97 / pk
wavfile.write(sys.argv[2], SR, (mix * 32767).astype(np.int16))
print('ok', pk)
