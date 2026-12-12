"""Makes the ambience loops and interface sounds of the app (public/sounds/*.mp3).

Everything is synthesised here from noise and oscillators, so there is no licence question:
the sounds belong to the project. Run:  python3 tools/sounds.py   (needs numpy, scipy, ffmpeg)
Each loop is made a few seconds longer than needed, then its tail is crossfaded into its head,
so it repeats without a seam; the app also crossfades two copies when it loops.
"""
import os, subprocess, sys, tempfile
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 44100
L = 26.0          # loop length (s)
X = 3.0           # extra tail crossfaded into the head
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'sounds')
rng = np.random.default_rng(7)


# ---------------------------------------------------------------- basics
def N(sec): return int(sec * SR)
def T(n): return np.arange(n) / SR
def white(n): return rng.standard_normal(n)

def pink(n):
    f = np.fft.rfftfreq(n, 1 / SR); s = np.fft.rfft(white(n)); f[0] = f[1]
    y = np.fft.irfft(s / np.sqrt(f), n); return y / np.std(y)

def brown(n):
    f = np.fft.rfftfreq(n, 1 / SR); s = np.fft.rfft(white(n)); f[0] = f[1]
    y = np.fft.irfft(s / np.maximum(f, 15), n); return y / np.std(y)

def sos(kind, f, order=2):
    if kind == 'band': return signal.butter(order, [f[0], f[1]], 'bandpass', fs=SR, output='sos')
    return signal.butter(order, f, kind, fs=SR, output='sos')

def filt(x, kind, f, order=2): return signal.sosfilt(sos(kind, f, order), x, axis=-1)

def slow(n, rate, lo=0.0, hi=1.0, seed=None):
    """Smooth random curve between lo and hi changing about `rate` times per second."""
    k = max(4, int(n / SR * rate) + 4)
    pts = rng.random(k)
    xs = np.linspace(0, k - 1, n)
    i = np.floor(xs).astype(int); fr = xs - i; fr = fr * fr * (3 - 2 * fr)
    v = pts[np.minimum(i, k - 1)] * (1 - fr) + pts[np.minimum(i + 1, k - 1)] * fr
    return lo + (hi - lo) * v

def env_ad(n, a, d):
    na = max(1, N(a)); t = T(n)
    e = np.exp(-np.maximum(t - a, 0) / max(d, 1e-4))
    e[:na] = np.linspace(0, 1, na) if na < n else np.linspace(0, 1, n)[:na]
    return e

def pan(x, p):
    """Mono -> stereo, p in [-1, 1]."""
    a = (p + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)])

def stereo_noise(n, fn, corr=0.3):
    a, b, c = fn(n), fn(n), fn(n)
    return np.stack([a * (1 - corr) + c * corr, b * (1 - corr) + c * corr])

def add(buf, x, at):
    """Add stereo clip x into buf starting at sample `at` (wraps past the end)."""
    n = buf.shape[1]; m = x.shape[1]
    if at >= n: return
    e = min(n, at + m); buf[:, at:e] += x[:, :e - at]

def reverb(x, tau=1.2, mix=0.35, pre=0.02, bright=6000):
    n = N(tau * 5)
    t = T(n)
    ir = np.stack([white(n), white(n)]) * np.exp(-t / tau)
    ir = filt(ir, 'low', bright)
    ir[:, :N(pre)] = 0
    ir /= np.sqrt(np.sum(ir ** 2, axis=1, keepdims=True))
    wet = np.stack([signal.fftconvolve(x[i], ir[i])[:x.shape[1]] for i in range(2)])
    # wrap the reverb tail to the start so it loops
    return x * (1 - mix) + wet * mix * 1.4

def events(dur, per_sec, jitter=True):
    """Random event times over the whole generated length."""
    t, out = 0.0, []
    while True:
        t += rng.exponential(1 / per_sec) if jitter else 1 / per_sec
        if t >= dur: return out
        out.append(t)

def tone(dur, f, decay, partials=((1, 1),), attack=0.002, glide=None):
    n = N(dur); t = T(n)
    y = np.zeros(n)
    for ratio, amp in partials:
        if glide is None: ph = 2 * np.pi * f * ratio * t
        else:
            fr = f * ratio * (1 + (glide - 1) * np.minimum(t / dur, 1))
            ph = 2 * np.pi * np.cumsum(fr) / SR
        y += amp * np.sin(ph) * np.exp(-t / (decay / max(ratio, 1) ** 0.5))
    na = max(1, N(attack)); y[:na] *= np.linspace(0, 1, na)
    return y

# Since 2026-12-12 the décors use real recordings (tools/ambiences.py); only these synthetic loops are still used.
KEEP = {'mer-nuit', 'holo', 'feu'}

def finish(name, y, lufs=-20):
    """Seamless loop + loudness + mp3."""
    if name not in KEEP: return
    n = N(L); x = N(X)
    loop = y[:, :n].copy()
    w = np.sin(np.linspace(0, np.pi / 2, x)) ** 2
    loop[:, :x] = y[:, :x] * np.sqrt(w) + y[:, n:n + x] * np.sqrt(1 - w)
    write(name, loop, lufs, loop_file=True)

def write(name, y, lufs, loop_file=False):
    y = y / (np.max(np.abs(y)) + 1e-9) * 0.9
    os.makedirs(OUT, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f: tmp = f.name
    wavfile.write(tmp, SR, (y.T * 32767).astype(np.int16))
    out = os.path.join(OUT, name + '.mp3')
    # loops: loudness-matched; short effects: plain peak level (loudnorm misreads sounds under 0.4 s)
    af = f'loudnorm=I={lufs}:TP=-2:LRA=11,aresample=44100' if loop_file else f'volume={lufs + 18}dB'
    br = '80k' if loop_file else '96k'
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', tmp, '-af', af, '-c:a', 'libmp3lame', '-b:a', br, '-ac', '2', out], check=True)
    os.remove(tmp)
    print(name, os.path.getsize(out) // 1024, 'Ko')


# ---------------------------------------------------------------- building blocks
D = L + X
n = N(D)

def wind(strength=1.0, low=200, high=900, gust=0.12):
    y = np.zeros((2, n))
    for lo, hi, g in ((low * 0.5, low * 1.5, 0.8), (low, high, 1.0), (high, high * 2.5, 0.35)):
        b = filt(stereo_noise(n, pink, 0.5), 'band', (lo, hi))
        y += b * g * slow(n, gust * (1 + rng.random()), 0.15, 1.0) ** 1.6
    return y * strength

def crackle(rate=12, lo=1200, hi=6000, size=1.0):
    y = np.zeros((2, n))
    for t in events(D, rate):
        m = N(0.02 + rng.random() * 0.03)
        c = white(m) * np.exp(-T(m) / (0.002 + rng.random() * 0.006))
        f0 = lo + rng.random() * (hi - lo)
        c = filt(c, 'band', (f0 * 0.6, min(f0 * 1.6, 20000)))
        add(y, pan(c * size * rng.lognormal(0, 0.8), rng.uniform(-0.6, 0.6)), N(t))
    return y

def fire_bed(level=0.35):
    roar = filt(stereo_noise(n, brown, 0.6), 'low', 500) * slow(n, 1.5, 0.5, 1.0)
    hiss = filt(stereo_noise(n, white, 0.4), 'band', (2000, 7000)) * 0.08 * slow(n, 3, 0.3, 1)
    return (roar + hiss) * level

def waves(period=(7, 11), dist=1800, level=1.0):
    y = np.zeros((2, n)); t = rng.random() * 3
    while t < D + 6:
        p = rng.uniform(*period); m = N(p * 1.3); tt = T(m)
        e = np.clip(tt / (p * 0.35), 0, 1) ** 2 * np.exp(-np.maximum(tt - p * 0.35, 0) / (p * 0.3))
        wash = filt(np.stack([pink(m), pink(m)]), 'band', (120, dist)) * e
        foam = filt(np.stack([white(m), white(m)]), 'band', (1500, dist * 2.5)) * np.roll(e, N(0.6)) * 0.25
        add(y, (wash + foam) * rng.uniform(0.6, 1.0) * level, N(t - 2) if t > 2 else 0)
        t += p * rng.uniform(0.6, 0.9)
    return y

def crickets(count=5, level=0.05):
    y = np.zeros((2, n))
    for _ in range(count):
        f = rng.uniform(3800, 5200); rate = rng.uniform(22, 34); per = rng.uniform(0.45, 0.9)
        npulse = rng.integers(2, 5); p = rng.uniform(-0.9, 0.9); g = rng.uniform(0.3, 1.0)
        t = rng.random()
        one = None
        while t < D:
            if rng.random() < 0.85:
                m = N(npulse / rate + 0.03); tt = T(m)
                gate = (np.sin(2 * np.pi * rate * tt) > 0.2) * np.clip(tt * rate, 0, 1)
                gate = filt(gate.astype(float), 'low', 300)
                c = np.sin(2 * np.pi * f * tt) * gate
                add(y, pan(c * g, p), N(t))
            t += per * rng.uniform(0.9, 1.1)
            if rng.random() < 0.04: t += rng.uniform(1, 4)  # pauses
    return reverb(y, 0.6, 0.3) * level

def bird_phrase(kind):
    if kind == 'whistle':        # tropical whistles with vibrato
        notes = []
        base = rng.uniform(1800, 3200)
        for k in range(rng.integers(2, 5)):
            d = rng.uniform(0.12, 0.35); m = N(d); tt = T(m)
            f = base * rng.uniform(0.8, 1.25) * (1 + 0.04 * np.sin(2 * np.pi * rng.uniform(18, 30) * tt)) * np.linspace(1, rng.uniform(0.85, 1.2), m)
            e = np.sin(np.pi * tt / d) ** 1.5
            notes.append(np.sin(2 * np.pi * np.cumsum(f) / SR) * e); notes.append(np.zeros(N(rng.uniform(0.05, 0.15))))
        return np.concatenate(notes)
    if kind == 'trill':          # fast descending trill
        d = rng.uniform(0.6, 1.4); m = N(d); tt = T(m)
        f = np.linspace(rng.uniform(4000, 5500), rng.uniform(2200, 3200), m)
        am = (0.5 + 0.5 * np.sin(2 * np.pi * rng.uniform(14, 24) * tt)) ** 2
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * am * np.sin(np.pi * tt / d)
    if kind == 'coo':            # dove
        parts = []
        for k in range(rng.integers(3, 6)):
            d = rng.uniform(0.25, 0.5); m = N(d); tt = T(m)
            f = rng.uniform(420, 520) * (1 + 0.15 * np.sin(np.pi * tt / d))
            ph = 2 * np.pi * np.cumsum(f) / SR
            parts.append((np.sin(ph) + 0.3 * np.sin(2 * ph)) * np.sin(np.pi * tt / d) ** 2)
            parts.append(np.zeros(N(rng.uniform(0.1, 0.3))))
        return np.concatenate(parts)
    if kind == 'chirp':          # sparrow
        parts = []
        for k in range(rng.integers(2, 6)):
            d = rng.uniform(0.04, 0.09); m = N(d); tt = T(m)
            f = np.linspace(rng.uniform(4500, 6500), rng.uniform(2800, 3800), m)
            parts.append(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / d))
            parts.append(np.zeros(N(rng.uniform(0.04, 0.12))))
        return np.concatenate(parts)
    if kind == 'warbler':        # long whistle then quick flourish (uguisu-like)
        d = rng.uniform(0.7, 1.1); m = N(d); tt = T(m)
        f = rng.uniform(1100, 1400) * np.ones(m)
        a = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.clip(tt / 0.15, 0, 1) * np.clip((d - tt) / 0.1, 0, 1)
        d2 = 0.45; m2 = N(d2); t2 = T(m2)
        f2 = 2400 + 900 * np.sin(2 * np.pi * 9 * t2) * np.linspace(1, 0.3, m2)
        b = np.sin(2 * np.pi * np.cumsum(f2) / SR) * np.sin(np.pi * t2 / d2)
        return np.concatenate([a, np.zeros(N(0.08)), b])

def birds(kinds, rate, level, rev=0.8):
    y = np.zeros((2, n))
    for t in events(D, rate):
        b = bird_phrase(rng.choice(kinds)) * rng.uniform(0.3, 1.0)
        b = filt(b, 'high', 900 if b.size else 100)
        add(y, pan(b, rng.uniform(-0.9, 0.9)), N(t))
    return reverb(y, rev, 0.35) * level

def bell(f, partials, decay, dur):
    return tone(dur, f, decay, partials, attack=0.001)

def chimes(rate, fmin, fmax, partials, decay, level, cluster=3):
    y = np.zeros((2, n))
    for t in events(D, rate):
        for k in range(rng.integers(1, cluster + 1)):
            f = rng.uniform(fmin, fmax)
            b = bell(f, partials, decay * rng.uniform(0.7, 1.2), decay * 3) * rng.uniform(0.3, 1)
            add(y, pan(b, rng.uniform(-0.7, 0.7)), N(t + k * rng.uniform(0.08, 0.35)))
    return y * level

VOWELS = [(730, 1090, 2440), (270, 2290, 3010), (300, 870, 2240), (530, 1840, 2480), (570, 840, 2410), (440, 1020, 2240), (660, 1720, 2410), (490, 1350, 1690)]

def voice(dur, f0):
    """A pseudo-voice: syllables with vowel formants, no real words (unintelligible on purpose)."""
    m = N(dur); out = np.zeros(m); t = 0.0
    while t < dur - 0.3:
        phrase = rng.uniform(0.8, 3.0)
        end = min(dur - 0.2, t + phrase)
        pitch_base = f0 * rng.uniform(0.9, 1.15)
        while t < end:
            d = rng.uniform(0.11, 0.26); k = N(d); tt = T(k)
            fr = pitch_base * (1 + 0.08 * np.sin(np.pi * tt / d) + rng.uniform(-0.05, 0.05)) * (1 - 0.08 * (t / max(end, 0.1)))
            ph = np.cumsum(fr) / SR
            src = (2 * (ph % 1) - 1)               # sawtooth glottal source
            src += white(k) * 0.08
            F = VOWELS[rng.integers(len(VOWELS))]
            s = sum(filt(src, 'band', (f * 0.88, f * 1.12)) * g for f, g in zip(F, (1.0, 0.6, 0.25)))
            e = np.sin(np.pi * tt / d) ** 0.8
            i = N(t); out[i:i + k] += (s * e)[:m - i]
            if rng.random() < 0.25:                # consonant hiss
                h = N(0.05); i2 = i + k
                if i2 + h < m: out[i2:i2 + h] += filt(white(h), 'band', (3000, 7000)) * np.hanning(h) * 0.3
            t += d + rng.uniform(0, 0.05)
        t += rng.uniform(0.3, 1.4)
    return out

def babble(voices, level, dist_lp=2500, rev=1.0, mix=0.5):
    y = np.zeros((2, n))
    for v in range(voices):
        f0 = rng.choice([rng.uniform(95, 140), rng.uniform(180, 250)])
        x = voice(D, f0) * rng.uniform(0.3, 1.0)
        x = np.roll(x, rng.integers(n))
        y += pan(x, rng.uniform(-0.9, 0.9))
    y = filt(y, 'low', dist_lp)
    y = filt(y, 'high', 120)
    return reverb(y, rev, mix) * level

def steps(rate, level, surface='stone'):
    y = np.zeros((2, n))
    for t in events(D, rate):
        k = rng.integers(3, 9); per = rng.uniform(0.48, 0.6); p0 = rng.uniform(-0.8, 0.8); dp = rng.uniform(-0.1, 0.1)
        g0 = rng.uniform(0.3, 1.0)
        for i in range(k):
            m = N(0.08)
            if surface == 'gravel':
                c = filt(white(m), 'band', (1500, 6000)) * np.exp(-T(m) / 0.03) * 0.6
            else:
                c = filt(white(m), 'band', (150, 2500)) * np.exp(-T(m) / 0.012)
            g = g0 * np.sin(np.pi * (i + 0.5) / k)
            add(y, pan(c * g, np.clip(p0 + dp * i, -1, 1)), N(t + i * per))
    return y * level

def car_passes(rate, level):
    y = np.zeros((2, n))
    for t in events(D, rate):
        d = rng.uniform(4, 7); m = N(d); tt = T(m)
        e = np.exp(-((tt - d / 2) / (d / 5)) ** 2)
        c = filt(np.stack([pink(m), pink(m)]), 'band', (80, 1200)) * e
        sweep = np.linspace(-0.8, 0.8, m) * rng.choice([-1, 1])
        c[0] *= np.cos((sweep + 1) * np.pi / 4); c[1] *= np.sin((sweep + 1) * np.pi / 4)
        add(y, c * rng.uniform(0.3, 1.0), N(t))
    return y * level

def hum(freqs, level, beat=0.15):
    t = T(n); y = np.zeros(n)
    for i, f in enumerate(freqs):
        y += np.sin(2 * np.pi * f * t + rng.random() * 6) * (1 / (i + 1)) * (0.8 + 0.2 * np.sin(2 * np.pi * beat * (i + 1) * t))
    return np.stack([y, np.roll(y, N(0.013))]) * level


# ---------------------------------------------------------------- the ambiences
def make_all():
    # 1. desert bivouac: soft wind over dunes + gentle campfire
    y = wind(1.0, 180, 700, 0.1) + filt(fire_bed(0.18), 'low', 2500) + crackle(7, 1200, 5000, 0.25) + crickets(2, 0.02)
    finish('desert', y)

    # 2. mediterranean night: distant waves, crickets, warm breeze
    y = waves((8, 12), 1400, 1.0) * 0.9 + crickets(6, 0.09) + wind(0.25, 250, 900, 0.08)
    finish('mer-nuit', reverb(y, 0.8, 0.15))

    # 3. enchanted forest: distant waterfall, tropical birds, rustling leaves, sparkles
    fall = filt(stereo_noise(n, pink, 0.6), 'band', (150, 3000)) * 0.35 * slow(n, 0.5, 0.85, 1)
    leaves = filt(stereo_noise(n, white, 0.2), 'band', (2500, 9000)) * slow(n, 0.25, 0, 1) ** 3 * 0.15
    spark = reverb(chimes(0.35, 3500, 6500, ((1, 1), (2.01, 0.3)), 0.25, 0.08, cluster=5), 1.5, 0.5)
    y = fall + leaves + birds(['whistle', 'trill', 'coo', 'whistle'], 0.9, 0.35) + spark
    finish('foret', y)

    # 4. crystal cave: water stream, echoing droplets, ethereal hum
    stream = np.zeros((2, n))
    for t in events(D, 60):
        m = N(0.03); f = rng.uniform(300, 1400)
        b = tone(0.03, f, 0.01, glide=rng.uniform(1.2, 1.8))
        add(stream, pan(b * rng.uniform(0.1, 0.4), rng.uniform(-0.5, 0.5)), N(t))
    stream = stream + filt(stereo_noise(n, pink, 0.5), 'band', (200, 1500)) * 0.15
    drops = np.zeros((2, n))
    for t in events(D, 0.9):
        f = rng.uniform(900, 2200)
        b = tone(0.25, f, 0.05, ((1, 1), (2.3, 0.2)), glide=rng.uniform(1.4, 2.0))
        add(drops, pan(b * rng.uniform(0.3, 1.0), rng.uniform(-0.9, 0.9)), N(t))
    pad = hum([110, 164.8, 220.4, 329.6], 0.05, 0.07) * slow(n, 0.1, 0.5, 1)
    y = reverb(stream * 0.6 + drops * 0.5, 2.2, 0.55, bright=5000) + pad
    finish('grotte', y)

    # 5. fire sanctuary: crackling braziers, low bubbling lava far away
    lava = np.zeros((2, n))
    for t in events(D, 2.5):
        b = tone(0.15, rng.uniform(55, 120), 0.06, ((1, 1), (2, 0.3)), glide=rng.uniform(1.5, 2.5))
        add(lava, pan(b * rng.uniform(0.3, 1), rng.uniform(-0.6, 0.6)), N(t))
    rumble = filt(stereo_noise(n, brown, 0.7), 'low', 120) * 0.6 * slow(n, 0.2, 0.6, 1)
    y = fire_bed(0.5) + crackle(22, 900, 6000, 0.5) + reverb(lava * 0.5 + rumble, 1.6, 0.4)
    finish('feu', y)

    # 6. souk / covered market: warm distant crowd (no words), footsteps, brass chimes
    y = babble(22, 1.0, 2200, 1.0, 0.5) + reverb(steps(0.8, 0.25), 0.9, 0.3)
    y += reverb(chimes(0.12, 700, 1400, ((1, 1), (2.76, 0.5), (5.4, 0.25), (8.9, 0.1)), 1.2, 0.06, 3), 1.0, 0.3)
    y += filt(stereo_noise(n, brown, 0.7), 'low', 250) * 0.15
    finish('souk', y)

    # 7. café terrace / square: soft cups, breeze, calm distant street, quiet murmur
    cups = np.zeros((2, n))
    for t in events(D, 0.5):
        f = rng.uniform(2200, 3600)
        c = bell(f, ((1, 1), (1.6, 0.6), (2.9, 0.3)), 0.06, 0.25)
        k = rng.integers(1, 3)
        for i in range(k): add(cups, pan(c * rng.uniform(0.2, 0.7), rng.uniform(-0.8, 0.8)), N(t + i * rng.uniform(0.1, 0.4)))
    y = babble(9, 0.45, 1800, 0.7, 0.45) + reverb(cups, 0.5, 0.25) * 0.35 + wind(0.12, 300, 1200, 0.1)
    y += car_passes(0.12, 0.12) + filt(stereo_noise(n, brown, 0.7), 'low', 200) * 0.18 + birds(['chirp'], 0.15, 0.1, 0.4)
    finish('cafe', y)

    # 8. Kyoto street: glass wind chimes (furin), breeze through blossoms, birds, footsteps on gravel
    br = wind(0.35, 300, 1500, 0.12)
    y = br + chimes(0.25, 1900, 2700, ((1, 1), (2.32, 0.45), (4.25, 0.2), (6.63, 0.08)), 0.9, 0.12, 3)
    y += birds(['warbler', 'chirp', 'warbler'], 0.18, 0.18, 0.9) + steps(0.12, 0.08, 'gravel')
    finish('kyoto', reverb(y, 0.7, 0.2))

    # 9. city evening (Tokyo): soft hum, distant cars, crosswalk chime, neon buzz
    cross = np.zeros((2, n))
    for t in events(D, 0.08):
        for i in range(rng.integers(3, 6)):
            b = np.concatenate([tone(0.09, 2600, 0.05, glide=0.8), tone(0.12, 1900, 0.06, glide=1.05)])
            add(cross, pan(b * 0.4, 0.5), N(t + i * 0.5))
    buzz = hum([120, 240, 360, 480], 0.006, 0.4)
    y = filt(stereo_noise(n, brown, 0.6), 'low', 300) * 0.4 + car_passes(0.35, 0.25) + reverb(cross, 1.2, 0.5) * 0.25 + buzz
    y += babble(6, 0.2, 1500, 0.9, 0.5) + steps(0.2, 0.08)
    finish('ville', y)

    # 10. London rain: fine rain, drips, wet road far away
    rain = filt(stereo_noise(n, pink, 0.2), 'band', (800, 9000)) * 0.35 * slow(n, 0.15, 0.8, 1)
    drops = np.zeros((2, n))
    for t in events(D, 140):
        m = N(0.006); c = white(m) * np.exp(-T(m) / 0.0015)
        add(drops, pan(filt(c, 'high', 2500) * rng.lognormal(-1, 0.6), rng.uniform(-1, 1)), N(t))
    drips = np.zeros((2, n))
    for t in events(D, 1.2):
        add(drips, pan(tone(0.1, rng.uniform(1200, 2400), 0.02, glide=1.6) * 0.3, rng.uniform(-0.8, 0.8)), N(t))
    y = rain + drops * 0.5 + reverb(drips, 0.5, 0.3) + car_passes(0.15, 0.2) + filt(stereo_noise(n, brown, 0.6), 'low', 180) * 0.2
    finish('pluie', y)

    # 11. big hall (airport, hotel lobby, office): roomy murmur, rolling cases, soft ding-dong
    wheels = np.zeros((2, n))
    for t in events(D, 0.15):
        d = rng.uniform(2, 4); m = N(d); tt = T(m)
        w = filt(white(m), 'band', (300, 2000)) * (0.6 + 0.4 * np.sin(2 * np.pi * rng.uniform(10, 18) * tt)) * np.sin(np.pi * tt / d) ** 2
        add(wheels, pan(w * 0.3, rng.uniform(-0.8, 0.8)), N(t))
    ding = np.zeros((2, n))
    t0 = rng.uniform(4, 10)
    for i, f in enumerate([784, 659, 523]):
        add(ding, pan(bell(f, ((1, 1), (3, 0.15), (4.1, 0.05)), 0.9, 2.5) * 0.35, 0), N(t0 + i * 0.42))
    y = babble(14, 0.5, 1600, 2.0, 0.65) + reverb(wheels + steps(0.4, 0.2) + ding, 2.2, 0.5)
    y += filt(stereo_noise(n, pink, 0.8), 'low', 400) * 0.08
    finish('hall', y)

    # 12. hologram room: soft warm hum, gentle digital shimmer, projector air
    shimmer = np.zeros((2, n))
    for t in events(D, 3):
        f = rng.uniform(3000, 7000)
        add(shimmer, pan(tone(0.4, f, 0.08) * rng.uniform(0.05, 0.25), rng.uniform(-1, 1)), N(t))
    pad = hum([55, 110, 165, 220, 277.2, 330], 0.25, 0.05) * slow(n, 0.08, 0.6, 1)
    air = filt(stereo_noise(n, pink, 0.6), 'low', 900) * 0.1
    y = filt(pad, 'low', 900) + reverb(shimmer, 1.8, 0.6) + air
    finish('holo', y)


def make_sfx():
    # hologram power-on: rising crystalline sweep with sparkle (0.6 s)
    d = 0.7; m = N(d); t = T(m)
    f = 400 * (2 ** (3 * np.clip(t / 0.45, 0, 1)))
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = (np.sin(ph) + 0.4 * np.sin(2 * ph + 0.5) + 0.2 * np.sin(3.01 * ph)) * np.clip(t / 0.02, 0, 1) * np.exp(-np.maximum(t - 0.4, 0) / 0.08)
    sp = np.zeros(m)
    for k, tt in enumerate([0.32, 0.38, 0.44, 0.5]):
        b = tone(0.25, [2637, 3136, 3951, 5274][k], 0.08, ((1, 1), (2, 0.2)))
        i = N(tt); sp[i:i + b.size] += b[:m - i] * 0.5
    s = body * 0.5 + sp
    s = np.stack([s, np.roll(s, N(0.008))])
    write('sfx-holo', reverb(s, 0.6, 0.35), -18)

    # mission done: bright two-note chime (C6 then G6) with sparkle
    m = N(1.2); s = np.zeros(m)
    for tt, f in ((0, 1047), (0.11, 1568), (0.22, 2093)):
        b = tone(1.0, f, 0.35, ((1, 1), (2, 0.25), (3, 0.08)))
        i = N(tt); s[i:i + b.size] += b[:m - i]
    s = np.stack([s, s])
    write('sfx-mission', reverb(s, 0.5, 0.25), -18)

    # mic open: soft rounded bip (0.15 s)
    m = N(0.18); t = T(m)
    f = 880 * (1 + 0.12 * np.clip(t / 0.05, 0, 1))
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * np.clip(t / 0.16, 0, 1)) ** 2
    write('sfx-micro', np.stack([s, s]), -22)


if __name__ == '__main__':
    which = sys.argv[1:] or ['all', 'sfx']
    if 'sfx' in which: make_sfx()
    if 'all' in which: make_all()
