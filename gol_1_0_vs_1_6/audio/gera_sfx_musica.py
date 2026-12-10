# Gera efeitos (whoosh, pop, clique de câmbio, ronco de motor) e uma trilha instrumental suave,
# tudo sintetizado com numpy (sem bancos de som). Saída: sfx.wav e musica.wav, 48 kHz estéreo.
import numpy as np, json, soundfile as sf
SR = 48000
rng = np.random.default_rng(7)
tempos = json.load(open('../scenes/tempos.json'))['cenas']
DUR = tempos[-1]['fim']
N = int(DUR * SR)

def env(n, a, r):  # ataque/queda exponencial
    t = np.arange(n) / SR; return np.minimum(1, t / a) * np.exp(-t / r)
def lowpass(x, fc):
    a = np.exp(-2 * np.pi * fc / SR); y = np.empty_like(x); s = 0.0
    for i, v in enumerate(x): s = (1 - a) * v + a * s; y[i] = s
    return y
def whoosh():
    n = int(0.45 * SR); t = np.arange(n) / SR; x = rng.standard_normal(n)
    # ruído filtrado com corte que sobe e desce
    fc = 400 + 3500 * np.sin(np.pi * t / t[-1]) ** 2
    y = np.empty(n); s = 0.0
    for i in range(n): a = np.exp(-2 * np.pi * fc[i] / SR); s = (1 - a) * x[i] + a * s; y[i] = s
    return y * np.sin(np.pi * t / t[-1]) ** 1.5 * 0.9
def pop():
    n = int(0.18 * SR); t = np.arange(n) / SR
    f = 900 * np.exp(-t * 25) + 220
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, 0.045) * 0.8
def hit():
    n = int(0.5 * SR); t = np.arange(n) / SR
    f = 120 * np.exp(-t * 8) + 45
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.003, 0.16)
    click = lowpass(rng.standard_normal(n), 2500) * env(n, 0.001, 0.02)
    return (body * 0.9 + click * 0.8)
def clunk():  # troca de marcha
    n = int(0.25 * SR); x = lowpass(rng.standard_normal(n), 1800) * env(n, 0.001, 0.03)
    t = np.arange(n) / SR; x += np.sin(2 * np.pi * 160 * t) * env(n, 0.001, 0.05) * 0.6
    y = np.zeros(int(0.35 * SR)); y[:n] += x; y[int(0.09 * SR):int(0.09 * SR) + n] += x * 0.7; return y * 0.9
def rev(d=1.2, f0=38, f1=95):  # ronco: 4 cilindros = 2 pulsos por volta
    n = int(d * SR); t = np.arange(n) / SR; u = t / d
    rpm_f = f0 + (f1 - f0) * np.sin(np.pi * np.minimum(u / 0.55, 1) / 2) ** 2 * np.where(u < 0.75, 1, 1 - (u - 0.75) / 0.25 * 0.5)
    ph = 2 * np.pi * np.cumsum(rpm_f) / SR
    x = sum(np.sin(k * ph) / k ** 0.8 for k in range(1, 12))
    x = np.tanh(1.8 * x) + 0.25 * lowpass(rng.standard_normal(n), 900)
    x = lowpass(x, 1400)
    return x * np.minimum(1, t / 0.08) * np.minimum(1, (d - t) / 0.3) * 0.55

sfx = np.zeros(N)
def put(x, at, g=1.0):
    i = int(at * SR); j = min(N, i + len(x)); sfx[i:j] += x[:j - i] * g
for c in tempos[1:]: put(whoosh(), c['inicio'] - 0.22, 0.55)
put(whoosh(), 0.0, 0.5)
G = {c['n']: c['inicio'] for c in tempos}
put(hit(), G[1] + 0.32, 0.8); put(pop(), G[1] + 0.55, 0.4); put(pop(), G[1] + 1.75, 0.4)
put(pop(), G[2] + 2.35, 0.35); put(pop(), G[2] + 2.7, 0.35)
put(rev(1.25), G[2] + 4.35, 0.9)                                       # "pisa no acelerador"
put(hit(), G[3] + 2.4, 0.6); put(hit(), G[3] + 5.8, 0.75); put(pop(), G[3] + 3.6, 0.4)
put(hit(), G[4] + 2.18, 0.8)                                            # "O torque!"
for t0 in (4.0, 4.9, 5.9): put(pop(), G[4] + t0, 0.3)
put(clunk(), G[5] + 4.04, 0.9)                                          # redução 4ª → 3ª
put(rev(1.6, 32, 70), G[6] + 0.2, 0.5); put(rev(1.6, 40, 105), G[6] + 0.9, 0.75)
put(pop(), G[7] + 0.3, 0.35); put(pop(), G[7] + 1.42, 0.3)
for k in range(3): put(pop(), G[7] + 5.4 + 0.45 * k, 0.3)
put(pop(), G[9] + 5.06, 0.35); put(hit(), G[9] + 11.12, 0.6)
put(pop(), G[10] + 1.55, 0.35); put(pop(), G[10] + 2.45, 0.35); put(hit(), G[10] + 3.6, 0.6)

# ---- trilha: 96 bpm, acordes suaves (Am F C G) + baixo + chimbal leve
bpm = 96; beat = 60 / bpm; t = np.arange(N) / SR
prog = [(57, [57, 60, 64]), (53, [53, 57, 60]), (48, [55, 60, 64]), (55, [55, 59, 62])]
mus = np.zeros(N)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
bar = 4 * beat
nbar = int(DUR / bar) + 1
for b in range(nbar):
    root, ch = prog[b % 4]; i0 = int(b * bar * SR); n = int(bar * SR); i1 = min(N, i0 + n)
    if i0 >= N: break
    tt = np.arange(i1 - i0) / SR
    pad = sum(np.sin(2 * np.pi * hz(m) * tt + 0.3 * np.sin(2 * np.pi * 0.25 * tt)) + 0.3 * np.sin(4 * np.pi * hz(m) * tt) for m in ch)
    pad *= np.minimum(1, tt / 0.4) * np.minimum(1, (bar - tt) / 0.3) * 0.10
    mus[i0:i1] += pad
    for k in range(4):  # baixo e pluck nos tempos
        j0 = i0 + int(k * beat * SR); m = int(beat * SR); j1 = min(N, j0 + m)
        if j0 >= N: break
        u = np.arange(j1 - j0) / SR
        mus[j0:j1] += np.sin(2 * np.pi * hz(root - 12) * u) * env(j1 - j0, 0.01, 0.25) * 0.28
        note = ch[(k + b) % 3] + 12
        mus[j0:j1] += np.sin(2 * np.pi * hz(note) * u) * np.exp(-u * 6) * env(j1 - j0, 0.003, 0.5) * 0.10
        # chimbal no contratempo
        h0 = j0 + int(beat / 2 * SR); hn = int(0.06 * SR)
        if h0 + hn < N:
            hh = rng.standard_normal(hn); hh = hh - lowpass(hh, 6000)
            mus[h0:h0 + hn] += hh * env(hn, 0.001, 0.015) * 0.10
        if k in (0, 2):  # bumbo suave
            kn = int(0.25 * SR)
            if j0 + kn < N:
                ku = np.arange(kn) / SR
                mus[j0:j0 + kn] += np.sin(2 * np.pi * np.cumsum(55 + 90 * np.exp(-ku * 30)) / SR) * env(kn, 0.002, 0.09) * 0.35
mus *= np.minimum(1, t / 1.0) * np.minimum(1, (DUR - t) / 2.0)
def st(x, w=0.0):
    return np.stack([x * (1 - w), x * (1 + w)], 1)
sf.write('sfx.wav', (st(sfx) / max(1, np.abs(sfx).max()) * 0.9).astype(np.float32), SR)
sf.write('musica.wav', (st(mus) / np.abs(mus).max() * 0.9).astype(np.float32), SR)
print('ok', DUR)
