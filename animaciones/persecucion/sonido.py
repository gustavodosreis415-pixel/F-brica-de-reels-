"""Efectos de sonido sintetizados para la animación (sin voz, sin música).
Uso: python3 sonido.py salida/plan.json salida/sonido.wav"""
import json, sys
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile

SR = 48000
plan = json.load(open(sys.argv[1]))
DUR = plan['dur']; N = int(DUR * SR) + SR
rng = np.random.default_rng(4)
t = np.arange(N) / SR
fr = plan['frames']; ft = np.array([f['t'] for f in fr])

def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x)
def noise(n): return rng.standard_normal(n)
def env_exp(n, tau): return np.exp(-np.arange(n) / SR / tau)
L = np.zeros(N); Rr = np.zeros(N)
def put(sig, t0, gain=1.0, pan=0.0):
    i = int(t0 * SR)
    if i >= N: return
    if i < 0: sig = sig[-i:]; i = 0
    n = min(len(sig), N - i)
    l = np.sqrt(0.5 * (1 - pan)); r = np.sqrt(0.5 * (1 + pan))
    L[i:i + n] += sig[:n] * gain * l * 1.41; Rr[i:i + n] += sig[:n] * gain * r * 1.41

cam = np.array([f['cam'] for f in fr])
def track(key):
    x = np.array([f[key]['x'] for f in fr]); z = np.array([f[key]['z'] for f in fr]); v = np.array([f[key]['v'] for f in fr])
    d = np.sqrt((x - cam[:, 0]) ** 2 + (z - cam[:, 2]) ** 2 + (0.8 - cam[:, 1]) ** 2)
    return x, z, v, d
def dist_gain(d): return 1.0 / (1.0 + np.maximum(d - 1.0, 0) / 5.0)
def at(arr, tt): return float(np.interp(tt, ft, arr))

# ---------------- Ambiente ----------------
amb = lp(np.cumsum(noise(N)) * 0.02, 400); amb -= lp(amb, 20); amb /= np.abs(amb).max() + 1e-9
amb = amb * 0.05 + hp(noise(N), 3000) * 0.004
put(amb, 0)
for k in range(16):  # pajaritos
    t0 = rng.uniform(0.5, 36); n = int(0.09 * SR); tt = np.arange(n) / SR
    f = rng.uniform(3200, 4800) + 1500 * np.sin(np.pi * tt / 0.09)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / 0.09) ** 2
    for r in range(rng.integers(1, 4)): put(s, t0 + r * 0.14, 0.018, rng.uniform(-0.6, 0.6))

# ---------------- Motores ----------------
def engine(key, base, per_v, gear_w, harm, rough, vol, diesel=False):
    x, z, v, d = track(key)
    vs = np.interp(t, ft, v); ds = np.interp(t, ft, d)
    acc = np.gradient(v, ft); accs = lp(np.interp(t, ft, acc), 3, 1)
    gear = np.floor(vs / gear_w); within = (vs - gear * gear_w) / gear_w
    f = base + within * per_v + gear * per_v * 0.25
    f = lp(f, 8, 1)
    ph = np.cumsum(f) / SR
    s = sum(a * np.sin(2 * np.pi * (k + 1) * ph + k) for k, a in enumerate(harm))
    s *= 1 + rough * lp(noise(N), 60)
    if diesel: s += 0.5 * lp(noise(N), 900) * (0.5 + 0.5 * np.sin(2 * np.pi * ph * 0.5)) ** 4
    thr = np.clip(0.35 + accs * 0.12 + vs * 0.02, 0.25, 1.3)
    b = np.clip(thr, 0, 1); s = lp(s, 900) * (1 - b) + lp(s, 1900) * b
    g = dist_gain(ds) * thr * vol
    return s * g, vs, ds

eg, vG, dG = engine('G', 32, 55, 8.0, [1, .55, .35, .25, .12, .08], 0.25, 0.22)
ep, vP, dP = engine('P', 22, 38, 8.5, [1, .7, .5, .3, .2], 0.45, 0.24, diesel=True)
# la camioneta queda muerta: motor que tose y se apaga
dead = np.clip(1 - (t - 64.4) / 1.1, 0, 1); dead = dead * (1 - 0.6 * (np.sin(2 * np.pi * 7 * t) > 0.6) * (t > 64.4))
put(eg, 0, 1, -0.1); put(ep * dead, 0, 1, 0.1)
for k in ['T0', 'T1', 'T2']:
    e, _, _ = engine(k, 30, 45, 8, [1, .5, .3, .2], 0.3, 0.09); put(e, 0)
# viento al pasar cerca
for vs, ds in [(vG, dG), (vP, dP)]:
    w = bp(noise(N), 300, 2500) * np.clip(vs / 20, 0, 1) ** 2 / (1 + (ds / 2.5) ** 2) * 0.5
    put(w, 0)

# ---------------- Bocina, guiño, frenadas ----------------
def horn(dur, f1=360, f2=450):
    n = int(dur * SR); tt = np.arange(n) / SR
    s = np.sign(np.sin(2 * np.pi * f1 * tt)) * 0.5 + np.sign(np.sin(2 * np.pi * f2 * tt)) * 0.5
    s = lp(bp(s, 250, 3000), 2200); e = np.minimum(1, tt / 0.01) * np.minimum(1, (dur - tt) / 0.03)
    return np.tanh(s * e * 1.5)
put(horn(0.85), 10.15, 0.34, -0.3)
put(horn(0.14), 12.65, 0.26, 0.3); put(horn(0.16), 12.88, 0.26, 0.3)
def click(f=2500, tau=0.004, n=0.03):
    s = bp(noise(int(n * SR)), f * 0.6, f * 1.6) * env_exp(int(n * SR), tau); return s / (np.abs(s).max() + 1e-9)
for k in range(int((15.6 - 6.0) / 0.7) + 1):
    t0 = 6.0 + k * 0.7
    near = 0.11 if 3.4 <= t0 < 6.2 or 10.9 <= t0 < 11.9 else 0.06
    put(click(3000), t0, near); put(click(1800), t0 + 0.36, near * 0.8)
def screech(dur, f=1900, vol=1.0):
    n = int(dur * SR); tt = np.arange(n) / SR
    s = bp(noise(n), f * 0.7, f * 1.5) * (0.6 + 0.4 * np.sin(2 * np.pi * 7 * tt))
    tone = np.sin(2 * np.pi * np.cumsum(f * 1.1 + 120 * np.sin(2 * np.pi * 5 * tt)) / SR) * 0.4
    e = np.minimum(1, tt / 0.05) * np.minimum(1, (dur - tt) / 0.12)
    return (s / (np.abs(s).max() + 1e-9) + tone) * e * vol
put(screech(0.6, 2100), 10.55, 0.22)
put(screech(0.5, 1500), 21.0, 0.07); put(screech(0.4, 1700), 21.3, 0.06)
put(screech(1.0, 1300), 37.8, 0.2)   # arrancada
for a, b, g in [(45.9, 46.9, 0.14), (51.2, 52.3, 0.14), (51.6, 52.6, 0.12), (56.2, 57.0, 0.12)]:
    put(screech(b - a, rng.uniform(1500, 2200)), a, g)
# acelerón en verde
n = int(1.2 * SR); tt = np.arange(n) / SR
rev = np.sin(2 * np.pi * np.cumsum(40 + 90 * np.sin(np.pi * tt / 1.2)) / SR) * np.sin(np.pi * tt / 1.2)
put(lp(rev + 0.3 * lp(noise(n), 500), 1200), 37.3, 0.25)

# ---------------- Motores eléctricos (ventanillas, techo) ----------------
def motor(dur, f=190):
    n = int(dur * SR); tt = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * f * k * tt * (1 + 0.04 * tt)) / k for k in range(1, 6)) + 0.3 * bp(noise(n), 800, 3000)
    e = np.minimum(1, tt / 0.04) * np.minimum(1, (dur - tt) / 0.05)
    thunk = np.zeros(n); m = int(0.06 * SR); thunk[-m:] = lp(noise(m), 300) * env_exp(m, 0.015)[::-1][::-1]
    return s * e * 0.3 + thunk * 1.5
put(motor(0.6), 21.0, 0.25); put(motor(0.8, 170), 38.5, 0.35); put(motor(0.7, 150), 42.5, 0.3)
put(click(4000) * 0.8, 32.88, 0.25); put(click(4000) * 0.8, 33.28, 0.25)

# ---------------- Banana ----------------
def whoosh(dur):
    n = int(dur * SR); tt = np.arange(n) / SR; out = np.zeros(n); w = noise(n)
    for i, c in enumerate(np.linspace(500, 1800, 8)):
        seg = slice(i * n // 8, (i + 1) * n // 8); out[seg] = bp(w, c * 0.7, c * 1.3)[seg]
    return out * np.sin(np.pi * tt / dur) ** 2
put(whoosh(0.75), 35.2, 0.22)
n = int(0.35 * SR); tt = np.arange(n) / SR
splat = lp(noise(n), 1400) * env_exp(n, 0.06) + np.sin(2 * np.pi * np.cumsum(220 * np.exp(-tt * 9)) / SR) * env_exp(n, 0.08)
put(splat, 35.95, 0.45)
put(whoosh(0.6), 51.4, 0.15)

# ---------------- Tiros ----------------
def gunshot(kind):
    n = int(0.6 * SR); tt = np.arange(n) / SR
    crack = hp(noise(n), 1500) * env_exp(n, 0.006 if kind == 'W' else 0.004)
    body = lp(noise(n), 1800 if kind == 'W' else 2600) * env_exp(n, 0.05 if kind == 'W' else 0.03)
    thump = np.sin(2 * np.pi * np.cumsum(110 * np.exp(-tt * 18) + 50) / SR) * env_exp(n, 0.06)
    tail = lp(noise(n), 900) * env_exp(n, 0.22) * 0.25
    s = crack * 1.2 + body * 1.4 + thump * (1.6 if kind == 'W' else 1.0) + tail
    return np.tanh(s * 1.6)
GS = {'W': gunshot('W'), 'H': gunshot('H')}
def ping(kind):
    n = int(0.35 * SR); tt = np.arange(n) / SR
    if kind == 'metal':
        f = rng.uniform(1800, 3800)
        return (np.sin(2 * np.pi * f * tt) * 0.6 + np.sin(2 * np.pi * f * 1.47 * tt) * 0.3) * env_exp(n, 0.07) + hp(noise(n), 2000) * env_exp(n, 0.004)
    if kind == 'glass':
        return hp(noise(n), 3500) * env_exp(n, 0.05) + np.sin(2 * np.pi * 5200 * tt) * env_exp(n, 0.03) * 0.3
    f0 = rng.uniform(2500, 3800)  # rebote: piiiuu
    return np.sin(2 * np.pi * np.cumsum(f0 * np.exp(-tt * 3.5)) / SR) * env_exp(n, 0.12) * 0.5 + hp(noise(n), 2500) * env_exp(n, 0.003)
for s in plan['shots']:
    sx, sz = s['pos']; ti = s['t']
    c = cam[min(len(cam) - 1, int(ti * 30))]
    d = np.hypot(sx - c[0], sz - c[2]); g = 0.9 / (1 + d / 8)
    pan = float(np.clip(np.sign(sz - c[2]) * 0.3, -0.4, 0.4))
    put(GS[s['who']] * rng.uniform(0.85, 1.1), ti, g, pan)
    tx, tz = s['tpos']; d2 = np.hypot(tx - c[0], tz - c[2])
    put(ping(s['kind']), s['hitT'], (0.28 if s['kind'] != 'ground' else 0.2) / (1 + d2 / 6), -pan)
# ---------------- Final: goma, coleo, capó, explosión ----------------
# reventón de la goma
n = int(0.5 * SR); tt = np.arange(n) / SR
pop = lp(noise(n), 2500) * env_exp(n, 0.03) * 1.4 + np.sin(2 * np.pi * np.cumsum(90 * np.exp(-tt * 6) + 40) / SR) * env_exp(n, 0.09)
put(np.tanh(pop * 1.5), 57.99, 0.55)
# goma suelta golpeando: flap-flap que se frena con la camioneta
for k in range(40):
    t0 = 58.1 + k * (0.09 + k * 0.004)
    if t0 > 64.4: break
    m = int(0.05 * SR); put(lp(noise(m), 700) * env_exp(m, 0.012), t0, 0.12 * (1 - k / 45))
# chirrido largo del coleo (sube y baja con cada coletazo) + llanta raspando el asfalto
n = int(6.5 * SR); tt = np.arange(n) / SR
sw = 0.55 + 0.45 * np.abs(np.sin(2 * np.pi * tt / 1.25))
sq = screech(6.5, 1700) * sw * np.minimum(1, (6.5 - tt) / 1.5)
put(sq, 58.0, 0.22, 0.2)
put(screech(2.2, 2100), 62.3, 0.12)
scr = bp(noise(n), 1800, 6500) * (0.6 + 0.4 * lp(noise(n), 30)) * np.minimum(1, (6.4 - tt).clip(0) / 1.2)
put(scr, 58.1, 0.08, 0.2)
# vapor/humo del capó
n = int(9 * SR); tt = np.arange(n) / SR
hiss = bp(noise(n), 2500, 7000) * np.minimum(1, tt / 0.6) * (0.7 + 0.3 * lp(noise(n), 4))
for a, b, g in [(64.3, 69.0, 0.07), (66.6, 69.0, 0.08)]:
    put(hiss[:int((b - a) * SR)] * np.minimum(1, (b - a - np.arange(int((b - a) * SR)) / SR) / 0.1), a, g)
put(hiss[:int(4.4 * SR)] * np.minimum(1, (4.4 - np.arange(int(4.4 * SR)) / SR) / 0.3), 69.2, 0.03)
# explosión: en el retrovisor se escucha lejos y ahogada; después, fuego que crepita
EXP = 73.6
n = int(3.5 * SR); tt = np.arange(n) / SR
boom = lp(noise(n), 160) * env_exp(n, 0.5) * 3 + np.sin(2 * np.pi * np.cumsum(55 * np.exp(-tt * 2) + 28) / SR) * env_exp(n, 0.7) * 1.5
boom += lp(noise(n), 1200) * env_exp(n, 0.12) * 0.8
boom = np.tanh(boom)
put(lp(boom, 900), EXP + 0.25, 0.9)          # llega con retraso (está lejos)
n2 = int(6 * SR); tt2 = np.arange(n2) / SR
crack = np.zeros(n2)
for k in range(140):
    i0 = rng.integers(0, n2 - 800); m = int(rng.uniform(0.003, 0.012) * SR)
    crack[i0:i0 + m] += hp(noise(m), 1500) * env_exp(m, 0.003) * rng.uniform(0.3, 1)
roar = lp(noise(n2), 400) * (0.7 + 0.3 * lp(noise(n2), 3))
put(crack * 0.35 + roar * 0.25, 75.2, 0.55)   # plano final, cerca del fuego
# pedazos que caen
for t0 in [74.6, 74.9, 75.3]: put(ping('metal') * 0.5, t0, 0.06)
put(ping('glass') * 0.6, 42.25, 0.25)  # faro trasero roto
put(ping('glass') * 0.8, 52.05, 0.3)   # parabrisas

# ---------------- Mezcla ----------------
mix = np.stack([L, Rr], 1)[:int(DUR * SR)]
# reverb corta de calle
ir_n = int(0.5 * SR); ir = noise(ir_n) * env_exp(ir_n, 0.09); ir[0] = 0; ir = lp(ir, 3000) * 0.08
for ch in range(2): mix[:, ch] += fftconvolve(mix[:, ch], ir)[:len(mix)]
mix = hp(mix.T, 25).T
mix /= np.percentile(np.abs(mix), 99.95) + 1e-9
# compresor suave: sube lo bajo (motores, ambiente) sin aplastar los tiros
env = lp(np.sqrt(lp(mix[:, 0] ** 2 + mix[:, 1] ** 2, 20, 1).clip(1e-10)), 8, 1).clip(1e-6)
lev = 20 * np.log10(env); thr = -20.0
gdb = np.where(lev < thr, (thr - lev) * 0.55, -(lev - thr) * 0.3)
gdb = np.clip(gdb, -8, 12); mix *= (10 ** (gdb / 20))[:, None]
mix /= np.percentile(np.abs(mix), 99.95) + 1e-9
mix = np.tanh(mix * 0.9) * 0.89
fade = int(0.35 * SR); mix[-fade:] *= np.linspace(1, 0, fade)[:, None]
wavfile.write(sys.argv[2], SR, (mix * 32767).astype(np.int16))
print('ok', mix.shape)
