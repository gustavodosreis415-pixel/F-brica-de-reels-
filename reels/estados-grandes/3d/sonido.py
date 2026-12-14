#!/usr/bin/env python3
"""Procedural soundtrack + SFX for illustrated-audio-video reels (no downloads needed).

Usage:
  python3 sound_design.py --voice voice.mp3 --cues cues.json --out mix.wav [--stems dir]

cues.json:
{
  "bpm": 100, "key": "A", "music_db": -19, "sfx_db": -4,
  "sections": [{"t": 0, "mode": "groove"}, {"t": 45.4, "mode": "drop"}, {"t": 47.1, "mode": "tense"}, ...],
  "sfx": [{"t": 0.0, "type": "impact"}, {"t": 5.5, "type": "typing", "dur": 1.6}, ...]
}
Music modes: intro | groove | tense | drop (near silence + low drone) | outro (groove that fades out).
SFX types: whoosh, swipe, pop, bigpop, impact, boom, thud, crack, glass, error, scratch, ding, notif,
           typing, tap, flip, riser, sparkle, stamp, tick.
The voice is never modified: it is summed sample-for-sample at its original level; only music/SFX
are attenuated (with ducking under speech) so the mix never clips.
"""
import argparse, json, subprocess, os
import numpy as np

SR = 44100
rng = np.random.default_rng(7)

def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)

def env(n, a=0.002, d=0.2, curve=4.0):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-curve * np.maximum(0, t - a) / max(d, 1e-4))
    return e

def lp(x, cutoff):  # one-pole low-pass (cutoff may be array)
    c = np.broadcast_to(np.asarray(cutoff, float), x.shape)
    a = 1 - np.exp(-2 * np.pi * c / SR); y = np.empty_like(x); s = 0.0
    for i in range(len(x)):
        s += a[i] * (x[i] - s); y[i] = s
    return y

def lp_fast(x, cutoff):
    a = 1 - np.exp(-2 * np.pi * cutoff / SR)
    from scipy.signal import lfilter
    return lfilter([a], [1, -(1 - a)], x)

def hp_fast(x, cutoff): return x - lp_fast(x, cutoff)

def bp(x, lo, hi):
    from scipy.signal import butter, sosfilt
    return sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)

def noise(n): return rng.standard_normal(n)

def sweep(f0, f1, dur, shape='exp'):
    n = int(dur * SR); t = np.arange(n) / SR
    f = f0 * (f1 / f0) ** (t / dur) if shape == 'exp' else f0 + (f1 - f0) * t / dur
    return np.sin(2 * np.pi * np.cumsum(f) / SR)

# ---------------- SFX ----------------
def sfx(kind, dur=None):
    if kind in ('whoosh', 'swipe'):
        d = dur or (0.45 if kind == 'whoosh' else 0.25); n = int(d * SR); t = np.arange(n) / SR
        from scipy.signal import butter, sosfilt
        x = noise(n); fc = 300 + 4500 * np.sin(np.pi * t / d) ** 2
        y = np.zeros(n); blk = 512
        for i in range(0, n, blk):
            c = fc[i]; sos = butter(2, [max(80, c * 0.5), min(16000, c * 1.6)], 'band', fs=SR, output='sos'); y[i:i + blk] = sosfilt(sos, x[i:i + blk])
        return y * np.sin(np.pi * t / d) ** 1.5 * (1.4 if kind == 'whoosh' else 1.0)
    if kind in ('pop', 'bigpop'):
        big = kind == 'bigpop'; d = 0.35 if big else 0.18
        s = sweep(900 if big else 1400, 180 if big else 300, d) * env(int(d * SR), 0.001, d * 0.5, 5)
        c = bp(noise(int(0.02 * SR)), 2000, 9000) * env(int(0.02 * SR), 0.0005, 0.01, 6)
        s[:len(c)] += c * 0.8
        if big: s += 0.5 * np.sin(2 * np.pi * 90 * np.arange(len(s)) / SR) * env(len(s), 0.001, 0.12, 5)
        return s
    if kind in ('impact', 'boom'):
        d = 1.4 if kind == 'boom' else 0.9; n = int(d * SR)
        s = sweep(110, 38, d) * env(n, 0.002, d * 0.6, 4) * 1.3
        s += lp_fast(noise(n), 900) * env(n, 0.001, 0.15, 6) * 1.2
        return np.tanh(s * 1.5)
    if kind == 'thud':
        n = int(0.5 * SR); return np.tanh(1.6 * (sweep(140, 45, 0.5) * env(n, 0.001, 0.25, 5) + lp_fast(noise(n), 500) * env(n, 0.0005, 0.06, 6)))
    if kind == 'stamp':
        n = int(0.35 * SR); return sfx('thud')[:n] * 0.8 + bp(noise(n), 400, 3000) * env(n, 0.0005, 0.05, 6) * 0.7
    if kind in ('crack', 'glass'):
        d = 1.2; n = int(d * SR); y = np.zeros(n)
        for k in range(26 if kind == 'crack' else 14):
            st = int(abs(rng.normal(0, 0.12)) * SR); m = int(0.03 * SR)
            if st + m < n: y[st:st + m] += bp(noise(m), 1500, 9000) * env(m, 0.0002, 0.01, 6) * rng.uniform(0.4, 1)
        if kind == 'glass':
            for f in (2630, 3970, 5210, 6880): y += np.sin(2 * np.pi * f * np.arange(n) / SR) * env(n, 0.001, 0.5, 5) * 0.12
        th = sfx('thud'); y[:len(th)] += th
        return y
    if kind == 'error':
        n = int(0.55 * SR); t = np.arange(n) / SR; sq = np.sign(np.sin(2 * np.pi * 180 * t)) + np.sign(np.sin(2 * np.pi * 186 * t))
        gate = (np.floor(t / 0.09) % 2 == 0) * 1.0
        return lp_fast(sq * 0.35, 2200) * gate * env(n, 0.002, 0.5, 2)
    if kind == 'scratch':
        d = 0.55; n = int(d * SR); t = np.arange(n) / SR; f = 400 + 900 * np.abs(np.sin(2 * np.pi * 2.6 * t)) * (1 - t / d)
        saw = 2 * ((np.cumsum(f) / SR) % 1) - 1
        return bp(saw + 0.4 * noise(n), 150, 4000) * env(n, 0.002, 0.45, 2) * 0.9
    if kind in ('ding', 'notif', 'sparkle'):
        if kind == 'sparkle':
            n = int(0.8 * SR); y = np.zeros(n)
            for i, f in enumerate((1568, 2093, 2637, 3136)):
                st = int(i * 0.06 * SR); m = n - st; y[st:] += np.sin(2 * np.pi * f * np.arange(m) / SR) * env(m, 0.002, 0.35, 5) * 0.35
            return y
        notes = (1318, 1760) if kind == 'ding' else (988, 1318)
        n = int(0.6 * SR); y = np.zeros(n)
        for i, f in enumerate(notes):
            st = int(i * 0.08 * SR); m = n - st; tt = np.arange(m) / SR
            y[st:] += (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(4 * np.pi * f * tt)) * env(m, 0.002, 0.3, 5) * 0.5
        return y
    if kind in ('tap', 'tick'):
        n = int(0.06 * SR); return bp(noise(n), 1800 if kind == 'tap' else 3000, 7000) * env(n, 0.0003, 0.015, 6) * (0.9 if kind == 'tap' else 0.6)
    if kind == 'typing':
        d = dur or 1.5; n = int(d * SR); y = np.zeros(n); t = 0.0
        while t < d - 0.05:
            k = sfx('tap'); st = int(t * SR); y[st:st + len(k)] += k[:n - st] * rng.uniform(0.5, 1.0); t += rng.uniform(0.06, 0.14)
        return y * 0.8
    if kind == 'flip':
        n = int(0.3 * SR); t = np.arange(n) / SR; return bp(noise(n), 900, 6000) * (np.sin(np.pi * t / 0.3) ** 2) * (1 + 0.5 * np.sin(2 * np.pi * 30 * t)) * 0.8
    if kind == 'riser':
        d = dur or 1.5; n = int(d * SR); t = np.arange(n) / SR
        return (bp(noise(n), 400, 8000) * 0.5 + sweep(200, 1200, d) * 0.25) * (t / d) ** 2
    raise ValueError(kind)

# ---------------- MUSIC ----------------
NOTE = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
def hz(midi): return 440 * 2 ** ((midi - 69) / 12)

def music(total, bpm, key, sections):
    n = int(total * SR); out = np.zeros((n, 2)); beat = 60 / bpm; bar = 4 * beat
    root = 57 + (NOTE.get(key, 9) - 9)  # A3 default
    prog = [(0, [0, 3, 7]), (-4, [0, 4, 7]), (3, [0, 4, 7]), (-2, [0, 4, 7])]  # i - VI - III - VII (minor)
    secs = sorted(sections, key=lambda s: s['t']) or [{'t': 0, 'mode': 'groove'}]
    def mode_at(t):
        m = secs[0]['mode']
        for s in secs:
            if t >= s['t']: m = s['mode']
        return m
    def add(sig, t0, pan=0.0, g=1.0):
        st = int(t0 * SR)
        if st >= n: return
        sig = sig[:n - st] * g; out[st:st + len(sig), 0] += sig * (1 - max(0, pan)); out[st:st + len(sig), 1] += sig * (1 + min(0, pan))
    kick = sweep(150, 45, 0.35) * env(int(0.35 * SR), 0.001, 0.18, 5)
    snare = (bp(noise(int(0.25 * SR)), 900, 7000) * 0.8 + np.sin(2 * np.pi * 190 * np.arange(int(0.25 * SR)) / SR) * 0.4) * env(int(0.25 * SR), 0.001, 0.08, 5)
    hat = hp_fast(noise(int(0.05 * SR)), 7000) * env(int(0.05 * SR), 0.0005, 0.02, 6)
    t = 0.0; b = 0
    while t < total:
        semi, tri = prog[b % 4]; m = mode_at(t + 0.01)
        chord = [root + semi + x for x in tri]
        # pad (whole bar)
        if m != 'drop':
            L = int(bar * SR); tt = np.arange(L) / SR; pad = np.zeros(L)
            for c in chord:
                for det in (-0.12, 0.12):
                    f = hz(c + det / 1) ; pad += (2 * ((f * tt) % 1) - 1)
            pad = lp_fast(pad, 1200 if m != 'tense' else 700) * env(L, 0.25, bar, 0.6) / 6
            add(pad, t, 0, 0.35 if m != 'tense' else 0.28)
        else:
            L = int(bar * SR); tt = np.arange(L) / SR
            add(np.sin(2 * np.pi * hz(root - 12) * tt) * 0.25 * np.minimum(1, tt / 0.3), t, 0, 0.6)
        for k in range(8):  # eighth notes
            te = t + k * beat / 2
            if te >= total: break
            mk = mode_at(te + 0.001)
            if mk == 'drop': continue
            if mk in ('groove', 'outro', 'intro'):
                arp = chord[[0, 1, 2, 1, 0, 2, 1, 2][k]] + 12
                L = int(0.35 * SR); tt = np.arange(L) / SR; pl = (np.sin(2 * np.pi * hz(arp) * tt) + 0.25 * np.sin(4 * np.pi * hz(arp) * tt)) * env(L, 0.003, 0.18, 5)
                add(pl, te, 0.35 if k % 2 else -0.35, 0.16)
            if mk in ('groove', 'outro', 'tense'):
                bn = chord[0] - 12 - (0 if mk != 'tense' else 0)
                if mk == 'tense' or k % 2 == 0:
                    L = int(beat / 2 * SR * 0.9); tt = np.arange(L) / SR; bs = np.tanh(1.5 * np.sin(2 * np.pi * hz(bn) * tt)) * env(L, 0.004, 0.25, 3)
                    add(bs, te, 0, 0.32 if mk != 'tense' else 0.26)
                add(hat, te, 0.2, 0.18 if k % 2 else 0.1)
            if mk in ('groove', 'outro'):
                if k in (0, 3, 4): add(kick, te, 0, 0.55)
                if k in (2, 6): add(snare, te, 0, 0.3)
            if mk == 'tense' and k in (0, 4): add(kick, te, 0, 0.45)
        t += bar; b += 1
    # outro fade
    for s in secs:
        if s['mode'] == 'outro':
            st = int(s['t'] * SR); L = n - st
            if L > 0: out[st:] *= np.linspace(1, 0, L)[:, None] ** 1.5
    # smooth section boundaries
    return out

def rms_db(x): return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--voice', required=True); ap.add_argument('--cues', required=True); ap.add_argument('--out', required=True); ap.add_argument('--stems')
    a = ap.parse_args(); cues = json.load(open(a.cues))
    v = load(a.voice); total = len(v) / SR; n = len(v)
    mus = music(total, cues.get('bpm', 100), cues.get('key', 'A'), cues.get('sections', []))
    fx = np.zeros((n, 2))
    for c in cues.get('sfx', []):
        s = sfx(c['type'], c.get('dur')) * 10 ** (c.get('db', 0) / 20); st = int(c['t'] * SR)
        if st >= n: continue
        s = s[:n - st]; pan = c.get('pan', 0.0); fx[st:st + len(s), 0] += s * (1 - max(0, pan)); fx[st:st + len(s), 1] += s * (1 + min(0, pan))
    # levels relative to the voice (voice itself untouched)
    speech = v[np.abs(v) > 0.01]; vdb = rms_db(speech) if len(speech) else -20
    mus *= 10 ** ((vdb + cues.get('music_db', -19) - rms_db(mus[mus[:, 0] != 0, 0] if np.any(mus[:, 0]) else mus[:, 0])) / 20)
    pk = np.max(np.abs(fx)) or 1; fx *= np.max(np.abs(v)) * 10 ** (cues.get('sfx_db', -4) / 20) / pk
    # ducking: music -6 dB extra while speech is active (50 ms env, 250 ms release)
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    act = maximum_filter1d((np.abs(v) > 0.02).astype(float), int(0.25 * SR)); act = uniform_filter1d(act, int(0.08 * SR))
    mus *= (1 - 0.5 * act)[:, None]
    bed = mus + fx
    vv = np.stack([v, v], 1); mix = vv + bed
    pk = np.max(np.abs(mix))
    if pk > 0.97:  # attenuate only the bed where needed
        need = np.clip((0.97 - np.abs(vv)) / np.maximum(np.abs(bed), 1e-9), 0, 1).min(axis=1)
        from scipy.ndimage import minimum_filter1d
        g = np.minimum(uniform_filter1d(minimum_filter1d(need, int(0.02 * SR)), int(0.01 * SR)), need)
        mix = vv + bed * g[:, None]
    import scipy.io.wavfile as wf
    wf.write(a.out, SR, np.clip(mix, -1, 1).astype(np.float32))
    if a.stems:
        os.makedirs(a.stems, exist_ok=True); wf.write(os.path.join(a.stems, 'music.wav'), SR, mus.astype(np.float32)); wf.write(os.path.join(a.stems, 'sfx.wav'), SR, fx.astype(np.float32))
    print(f'voice speech RMS {vdb:.1f} dBFS | music RMS {rms_db(mus):.1f} | sfx peak {20*np.log10(np.max(np.abs(fx))+1e-9):.1f} | mix peak {20*np.log10(np.max(np.abs(mix))):.1f} dBFS | {total:.3f}s')

if __name__ == '__main__': main()
