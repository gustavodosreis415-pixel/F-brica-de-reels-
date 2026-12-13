"""Sonido del reel "Brasília e os candangos": voz intacta + música de fondo emotiva + ambientes + pocos efectos
(cada efecto máx. 2 veces). Uso: python3 sonido.py ../entrada/voz.m4a salida/mezcla.wav"""
import sys, subprocess
import numpy as np
from scipy.signal import butter, sosfilt
from scipy.io import wavfile

SR = 48000; DUR = 64.0; N = int(DUR * SR)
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
    (0.0, 3.7, [110.0, 164.8, 220.0, 261.6], 0.05, 0, 700),          # suspenso lento (Am)
    (3.6, 6.95, [110.0, 164.8, 220.0, 329.6], 0.05, 0, 1200),        # cámara rápida
    (6.85, 13.75, [87.3, 130.8, 174.6, 261.6], 0.06, 0, 1000),       # capital / postal (F)
    (13.68, 22.05, [73.4, 110.0, 146.8, 220.0], 0.055, 0, 900),      # 1956, el plan (Dm)
    (22.0, 31.5, [110.0, 164.8, 220.0, 246.9], 0.055, 0.08, 1000),   # cerrado y llegada
    (31.44, 42.45, [82.4, 123.5, 174.6, 246.9], 0.065, 0.25, 1300),  # tensión: obra, barracos, accidente
    (42.4, 50.05, [130.8, 196.0, 261.6, 329.6], 0.06, 0, 1800),      # inauguración (C)
    (50.0, 54.2, [87.3, 130.8, 174.6, 220.0], 0.055, 0, 1400),       # hoy (F)
    (54.16, 64.0, [110.0, 164.8, 246.9, 261.6], 0.06, 0, 800),       # final reflexivo
]
for t0, t1, fr, gn, tr, br in SECT:
    x = pad(fr, t1 - t0, tr, br); put(x * fade(len(x), 0.4, 0.5 if t1 < 63.9 else 1.2), t0, gn)
# pulso grave en la tensión (latido que acelera)
for k, tt in enumerate(np.concatenate([np.arange(31.6, 36.5, 0.72), np.arange(36.6, 42.3, 0.5)])):
    n = int(0.35 * SR); t = np.arange(n) / SR; put(np.sin(2 * np.pi * 52 * t) * env(n, 0.005, 0.12), tt, 0.09)
# piano suave en el final (notas sueltas)
for tt, f in [(54.3, 659.3), (55.4, 523.3), (56.6, 493.9), (58.0, 440.0), (59.4, 523.3), (60.8, 493.9), (62.3, 440.0)]:
    n = int(1.6 * SR); t = np.arange(n) / SR; s = (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)) * env(n, 0.004, 0.55); put(s, tt, 0.04)

# ---------- ambientes ----------
def viento(d):
    n = int(d * SR); t = np.arange(n) / SR; return norm(lp(noise(n), 400) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.23 * t)))
def bed(fn, t0, t1, g, fi=0.4, fo=0.5):
    x = fn(t1 - t0); put(x * fade(len(x), fi, fo), t0, g)
bed(viento, 0, 3.8, 0.05); bed(viento, 22.0, 26.4, 0.045)
def pajaros(t0, t1, g):
    for _ in range(int((t1 - t0) * 2.5)):
        tt = rng.uniform(t0, t1 - 0.3); n = int(0.12 * SR); t = np.arange(n) / SR; f = rng.uniform(2800, 4200)
        put(np.sin(2 * np.pi * (f + 900 * np.sin(2 * np.pi * 18 * t)) * t) * env(n, 0.005, 0.04), tt, g, rng.uniform(-0.7, 0.7))
pajaros(0.2, 3.6, 0.025); pajaros(22.2, 26.2, 0.02)
def motor(d):
    n = int(d * SR); t = np.arange(n) / SR; s = np.sin(2 * np.pi * 38 * t) * (1 + 0.4 * np.sin(2 * np.pi * 9 * t)) + lp(noise(n), 160) * 0.8; return norm(s)
bed(motor, 26.32, 29.6, 0.08, 0.6, 0.6)
def pasos(d):
    n = int(d * SR); s = np.zeros(n)
    for tt in np.arange(0, d - 0.1, 0.19):
        i = int((tt + rng.uniform(0, 0.05)) * SR); m = int(0.06 * SR)
        if i + m < n: s[i:i + m] += lp(noise(m), 900) * env(m, 0.002, 0.02)
    return norm(s)
bed(pasos, 28.5, 31.5, 0.05)
def obra(d):
    """ambiente de obra: rumor de máquinas + golpecitos metálicos lejanos"""
    n = int(d * SR); t = np.arange(n) / SR; s = lp(noise(n), 220) * 0.8 + np.sin(2 * np.pi * 61 * t) * 0.15
    for tt in np.arange(0.2, d - 0.2, 0.37):
        i = int((tt + rng.uniform(-0.08, 0.08)) * SR); m = int(0.15 * SR); f = rng.uniform(1800, 3200)
        if i + m < n: s[i:i + m] += np.sin(2 * np.pi * f * np.arange(m) / SR) * env(m, 0.001, 0.03) * rng.uniform(0.2, 0.6)
    return norm(s)
bed(obra, 31.44, 42.4, 0.07)
def multitud(d):
    n = int(d * SR); t = np.arange(n) / SR; s = bp(noise(n), 300, 2500) * (0.75 + 0.25 * np.sin(2 * np.pi * 0.7 * t))
    return norm(s)
bed(multitud, 42.6, 50.0, 0.09, 0.8, 1.0)
def fuegos(d):
    n = int(d * SR); s = np.zeros(n)
    for tt in np.arange(0.3, d - 0.4, 0.55):
        i = int((tt + rng.uniform(0, 0.3)) * SR); m = int(0.5 * SR)
        if i + m < n: s[i:i + m] += lp(noise(m), 1200) * env(m, 0.002, 0.12) + hp(noise(m), 3000) * env(m, 0.05, 0.2) * 0.3
    return norm(s)
bed(fuegos, 43.2, 49.5, 0.06)
def ciudad(d):
    n = int(d * SR); return norm(lp(noise(n), 700) + hp(noise(n), 2500) * 0.1)
bed(ciudad, 50.0, 54.3, 0.04)

# ---------- efectos (cada uno 2 veces como máximo) ----------
def riser(d):
    n = int(d * SR); t = np.arange(n) / SR; s = noise(n); out = np.zeros(n); blk = 1200
    for i in range(0, n, blk):
        f = 200 + 4000 * (i / n) ** 2; out[i:i + blk] = bp(s[i:i + blk], max(60, f * 0.7), f * 1.3)
    out += np.sin(2 * np.pi * (80 + 300 * (t / d) ** 2) * t) * 0.4
    return norm(out) * (t / d) ** 1.5
put(riser(3.1), 3.78, 0.12)
def impacto():
    n = int(2.2 * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * (45 + 60 * np.exp(-t * 6)) * t) * env(n, 0.003, 0.9) + lp(noise(n), 500) * env(n, 0.002, 0.25) * 0.6
    return norm(s)
put(impacto(), 6.86, 0.38); put(impacto(), 43.18, 0.16)
def papel():
    n = int(0.9 * SR); s = np.zeros(n)
    for k in range(70):
        i = int(rng.uniform(0, 0.75) * SR); m = int(0.015 * SR)
        if i + m < n: s[i:i + m] += bp(noise(m), 1500, 7000) * env(m, 0.0005, 0.006) * rng.uniform(0.3, 1)
    return norm(s + bp(noise(n), 800, 4000) * env(n, 0.05, 0.3) * 0.3)
put(papel(), 11.62, 0.25)
def whoosh(d=0.9):
    n = int(d * SR); t = np.arange(n) / SR; s = noise(n); f = 300 + 2500 * np.sin(np.pi * t / d) ** 2
    out = np.zeros(n); blk = 1200
    for i in range(0, n, blk): out[i:i + blk] = bp(s[i:i + blk], max(80, f[i] * 0.6), f[i] * 1.4)
    return out * np.sin(np.pi * t / d) ** 2
put(whoosh(1.1), 20.1, 0.12)
def ding():
    n = int(1.2 * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * 880 * t) + 0.5 * np.sin(2 * np.pi * 1320 * t)) * env(n, 0.002, 0.35) * 0.6
put(ding(), 21.32, 0.12)
def golpe():
    n = int(0.4 * SR); t = np.arange(n) / SR; return norm(np.sin(2 * np.pi * (110 + 80 * np.exp(-t * 30)) * t) * env(n, 0.001, 0.07) + lp(noise(n), 2000) * env(n, 0.001, 0.02))
put(golpe(), 25.3, 0.22); put(golpe(), 25.75, 0.22)
def derrumbe(d=1.6):
    n = int(d * SR); s = lp(noise(n), 200, 4) * env(n, 0.01, 0.5) * 2 + bp(noise(n), 400, 4000) * env(n, 0.01, 0.35)
    for k in range(12):
        i = int(rng.uniform(0, 0.6) * SR); m = int(0.08 * SR)
        if i + m < n: s[i:i + m] += bp(noise(m), 600, 3000) * env(m, 0.001, 0.02) * 2
    return norm(s)
put(derrumbe(), 37.6, 0.32)

# ---------- voz (sin tocar) ----------
vz = np.zeros(N); vz[:min(N, len(voz))] = voz[:N]
L += vz; Rr += vz
mix = np.stack([L, Rr], 1); pk = np.abs(mix).max()
if pk > 0.97: mix *= 0.97 / pk
wavfile.write(sys.argv[2], SR, (mix * 32767).astype(np.int16))
print('ok', pk)
