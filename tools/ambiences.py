"""Real ambience of every décor, from Freesound field recordings (CC0 / CC-BY), mixed into loops.

Sources come from the LAION Freesound dataset on Hugging Face (benjamin-paine/freesound-laion-640k),
listed below by Freesound id. Put the downloaded .flac files in tools/.snd/ (see fetch() below), then run:
    python3 tools/ambiences.py
It writes public/sounds/amb-<décor>.mp3 (stereo loops), public/sounds/spot-*.mp3 (one-shot sounds the app
plays now and then: a bell, a call to prayer, a crossing signal…) and public/sounds/CREDITS.txt.
"""
import json, os, subprocess, sys, tempfile
import numpy as np
import soundfile as sf
import pyloudnorm as pyln
from scipy import signal

ROOT = os.path.join(os.path.dirname(__file__), '..')
SRC = os.path.join(os.path.dirname(__file__), '.snd')
OUT = os.path.join(ROOT, 'public', 'sounds')
SR = 44100
L = 48.0   # loop length (s)
X = 4.0    # crossfade tail
rng = np.random.default_rng(3)

# Each layer: (freesound id, gain dB, start s, options). Options: hp/lp Hz, pan (-1..1), wide (stereo spread 0..1).
# Every layer is first levelled to the same loudness, so the gains say how the mix sounds.
DECORS = {
  'tokyo':   [(364901, 0, 0, dict(hp=120, wide=0.9)), (364898, -9, 0, dict(pan=0.5)), (364897, -11, 0, dict(pan=-0.6, lp=6000))],
  'jp':      [(79086, -4, 5, dict(hp=300, wide=1)), (390306, 0, 0, dict(hp=120, wide=0.8))],
  'ryokan':  [(259993, 0, 3, dict(hp=90, pan=-0.3)), (594558, -10, 0, dict(hp=300, wide=1)), (462733, -10, 0, dict(hp=150, wide=0.8))],
  'izakaya': [(75249, 0, 5, dict(hp=120, wide=0.9)), (169097, -7, 0, dict(hp=120, pan=0.4))],
  'tn':      [(413328, 0, 10, dict(hp=80, wide=1)), (451105, -9, 5, dict(hp=150, lp=4500, pan=-0.4))],
  'terrasse':[(406183, -2, 5, dict(hp=120, wide=0.8)), (191532, -4, 0, dict(hp=400, wide=1))],
  'dz':      [(524698, -1, 2, dict(hp=120, wide=0.9)), (451111, -8, 0, dict(hp=150, lp=5000, wide=1)), (524696, -8, 10, dict(hp=150, pan=0.5))],
  'ma':      [(424257, 0, 2, dict(hp=120, wide=0.9)), (469707, -9, 0, dict(hp=80, pan=-0.5, lp=7000)), (520228, -8, 0, dict(hp=150, pan=0.4))],
  'souk':    [(451094, 0, 2, dict(hp=120, wide=0.9)), (244107, -4, 0, dict(hp=180, wide=0.7))],
  'marche':  [(388315, 0, 2, dict(hp=150, wide=0.9)), (619072, -7, 0, dict(hp=180, wide=1))],
  'chaouen': [(451115, 0, 5, dict(hp=150, wide=0.8)), (178328, -5, 0, dict(hp=200, pan=0.5)), (431005, -7, 0, dict(hp=250, pan=-0.4))],
  'kasbah':  [(243353, 0, 0, dict(hp=300, wide=0.9)), (431008, -4, 0, dict(hp=250, wide=1))],
  'desert':  [(146914, -5, 20, dict(hp=120, lp=2500, wide=1)), (488236, 0, 0, dict(hp=150, pan=0.2)), (462621, -14, 0, dict(hp=500, wide=1))],
  'oasis':   [(275627, -6, 10, dict(hp=150, pan=0.5)), (363109, -3, 0, dict(hp=150, pan=-0.4)), (277337, 0, 0, dict(hp=300, wide=1))],
  'fr':      [(151668, 0, 5, dict(hp=120, wide=0.9)), (124049, -3, 0, dict(hp=150, pan=-0.3))],
  'boulangerie': [(341060, 0, 2, dict(hp=120, wide=0.8)), (511824, -9, 5, dict(hp=150, pan=0.5))],
  'gb':      [(135095, 0, 2, dict(hp=150, wide=0.9)), (343395, -8, 10, dict(hp=200, wide=0.8))],
  'de':      [(145238, 0, 2, dict(hp=120, wide=0.9)), (105021, -13, 30, dict(hp=150, lp=3000, pan=0.5))],
  'cn':      [(479579, -3, 0, dict(hp=150, wide=0.8)), (162087, -6, 10, dict(hp=120, pan=-0.4, lp=8000))],
  'es':      [(361410, 0, 5, dict(hp=150, wide=0.9)), (241695, -6, 0, dict(hp=180, wide=1))],
  'tapas':   [(241693, 0, 2, dict(hp=150, wide=0.9)), (109707, -4, 5, dict(hp=180, pan=0.4))],
  'piazza':  [(385970, 0, 2, dict(hp=150, wide=0.9)), (159614, -5, 10, dict(hp=150, pan=-0.4))],
  'it':      [(478138, 0, 2, dict(hp=120, wide=0.9)), (235404, -5, 0, dict(hp=150, pan=0.4))],
  'mx':      [(572394, 0, 0, dict(hp=250, wide=0.9)), (511762, -6, 0, dict(hp=250, wide=1))],
  'in':      [(509929, 0, 2, dict(hp=200, wide=1))],
  'aeroport':[(249445, 0, 5, dict(hp=120, wide=0.9)), (340276, -4, 0, dict(hp=120, pan=0.3))],
  'hotel':   [(117618, 0, 2, dict(hp=150, wide=1))],
  'bureau':  [(579569, 0, 5, dict(hp=150, wide=1)), (360523, -12, 0, dict(hp=200, pan=0.4))],
  'medecin': [(26999, 0, 10, dict(hp=150, wide=0.9)), (614805, -6, 20, dict(hp=200, wide=1))],
  'foret':   [(489350, 0, 2, dict(hp=200, wide=0.9)), (623909, -8, 0, dict(hp=300, wide=1))],
  'grotte':  [(199515, 0, 2, dict(hp=150, wide=1)), (157414, -6, 0, dict(hp=80, wide=1))],
  'temple':  [(299269, 0, 2, dict(hp=120, wide=0.9))],
}
# One-shots, played by the app every so often: (freesound id, start s, length s, dB, hp)
SPOTS = {
  'crossing-jp': (162145, 0, 13.5, 0, 200), 'annonce-gare-jp': (361864, 6, 14, -4, 200),
  'cloche-temple': (131348, 0, 7.6, 0, 80), 'furin': (501168, 0, 4.3, -4, 500), 'arigato': (364882, 0, 5, -4, 200),
  'mouettes': (468080, 46, 14, -2, 300), 'adhan': (555065, 36, 30, -4, 150), 'adhan-loin': (36997, 4, 25, -6, 200),
  'mouettes-alger': (78389, 0, 14, 0, 300), 'des': (167566, 0, 6, -4, 300), 'domino': (329100, 0, 12, -4, 300),
  'ane': (246406, 12, 14, -2, 200), 'accordeon': (347219, 0, 17, -4, 150), 'clochette-porte': (57742, 0, 4, -6, 300),
  'sac-papier': (502044, 0, 4, -8, 300), 'big-ben': (388806, 0, 20, -2, 80), 'flamenco': (82824, 0, 6.4, -6, 100),
  'vespa': (237147, 4, 22, -4, 150), 'cloches-italie': (411489, 0, 20, -4, 120), 'the-verse': (609899, 0, 10, -4, 200),
  'vendeur-mx': (511780, 0, 9.5, -4, 200), 'paon': (397357, 0, 12, 0, 200), 'gong': (320230, 0, 15, -4, 100),
  'sonnette-hotel': (221515, 0, 4, -6, 300), 'oompah': (105021, 80, 15, -10, 150),
  # one signature sound per place, never shared
  'metro-paris': (510932, 0, 6.8, -4, 150), 'coucou': (28113, 0, 3.2, -6, 200), 'cloches-de': (455676, 29.5, 18, -6, 100),
  'espresso': (457405, 9.5, 14, -6, 150), 'chameau': (437937, 1.5, 8, -4, 80), 'telephone': (345803, 0, 2.3, -10, 300),
  'pic-vert': (629327, 12, 10, -4, 300), 'embarquement': (91565, 0, 6.6, -4, 200), 'bus-londres': (475211, 0, 2.3, -6, 300),
  'rickshaw': (508975, 65, 8, -4, 200), 'petards': (111330, 10.5, 10, -8, 150), 'feux-mx': (632732, 0.5, 12, -8, 100),
  'ascenseur': (119448, 0, 4.2, -8, 200), 'caisse': (534066, 0, 5, -8, 200), 'derbouka': (189245, 1.5, 12, -6, 100),
  'coq': (627335, 40.5, 8, -6, 200), 'castagnettes': (575343, 0, 1.4, -8, 300), 'the-ryokan': (620105, 5, 8, -8, 200),
  'adhan-dz': (162778, 53, 25, -6, 150), 'adhan-ma': (424260, 1.5, 25, -6, 150),
}
# 'nuit' and 'holo' keep the loops made by tools/sounds.py.

LIC = {0: 'CC0 1.0', 1: 'CC BY 4.0', 2: 'CC BY 3.0'}

def load(fid):
    x, sr = sf.read(os.path.join(SRC, f'{fid}.flac'), always_2d=True)
    x = x.mean(1)
    if sr != SR: x = signal.resample_poly(x, SR, sr)
    return x

def filt(x, hp=None, lp=None):
    if hp: x = signal.sosfiltfilt(signal.butter(3, hp, 'highpass', fs=SR, output='sos'), x)
    if lp: x = signal.sosfiltfilt(signal.butter(3, lp, 'lowpass', fs=SR, output='sos'), x)
    return x

def loud(x):
    """Loudness that ignores the silent parts (median of the louder 1 s windows)."""
    w = SR // 2; n = max(1, len(x) // w)
    r = np.array([np.sqrt(np.mean(x[k * w:(k + 1) * w] ** 2)) + 1e-9 for k in range(n)])
    return float(np.percentile(r, 70))

def fit(x, n):
    """x made exactly n samples long: cut, or repeated with 2 s crossfades."""
    if len(x) >= n: return x[:n]
    f = int(SR * 2); out = x.copy()
    while len(out) < n:
        a = out[:-f]; b = out[-f:] * np.linspace(1, 0, f) + x[:f] * np.linspace(0, 1, f)
        out = np.concatenate([a, b, x[f:]])
    return out[:n]

def stereo(x, pan=0.0, wide=0.0):
    """Mono -> stereo: panned, and widened with two other moments of the same place (decorrelated)."""
    a = (pan + 1) * np.pi / 4
    n = len(x)
    l = (1 - wide) * x + wide * np.roll(x, n // 3)
    r = (1 - wide) * x + wide * np.roll(x, 2 * n // 3)
    return np.stack([l * np.cos(a) * 1.41, r * np.sin(a) * 1.41])

def loopify(y):
    n, f = int(L * SR), int(X * SR)
    out = y[:, :n].copy()
    fade = np.sin(np.linspace(0, np.pi / 2, f)) ** 2
    out[:, :f] = out[:, :f] * fade + y[:, n:n + f] * (1 - fade)
    return out

def level(y, lufs):
    """Same loudness for every décor (EBU R128), with a soft limiter instead of clipping."""
    meter = pyln.Meter(SR)
    v = meter.integrated_loudness(y.T if y.ndim == 2 else y)
    y = y * 10 ** ((lufs - v) / 20)
    return np.tanh(y / 0.8) * 0.8

def encode(name, y, kbps=96):
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as t: path = t.name
    sf.write(path, y.T if y.ndim == 2 else y, SR, subtype='PCM_16')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', path, '-codec:a', 'libmp3lame', '-b:a', f'{kbps}k', os.path.join(OUT, name + '.mp3')], check=True)
    os.unlink(path)

def make_decor(name, layers, target=-22.0):
    n = int((L + X) * SR)
    mix = np.zeros((2, n))
    for fid, db, start, o in layers:
        x = load(fid)
        x = x[int(start * SR):] if len(x) > (start + 10) * SR else x
        x = filt(x, o.get('hp', 100), o.get('lp'))
        x = x / loud(x) * 10 ** (db / 20) * 0.1
        x = fit(x, n)
        mix += stereo(x, o.get('pan', 0.0), o.get('wide', 0.0))
    y = level(loopify(mix), target)
    encode('amb-' + name, y)

def make_spot(name, spec, target=-22.0):
    fid, start, dur, db, hp = spec
    x = load(fid)[int(start * SR):int((start + dur) * SR)]
    x = filt(x, hp)
    f1, f2 = int(0.05 * SR), int(min(1.0, dur / 4) * SR)
    x[:f1] *= np.linspace(0, 1, f1); x[-f2:] *= np.linspace(1, 0, f2)
    x = level(x, target + db)
    encode('spot-' + name, x, 64)

def credits():
    meta = json.load(open(os.path.join(os.path.dirname(__file__), 'ambience-sources.json')))
    used = sorted({l[0] for v in DECORS.values() for l in v} | {s[0] for s in SPOTS.values()})
    lines = ['Ambiances sonores : enregistrements de terrain publiés sur Freesound.org', '']
    for fid in used:
        m = meta[str(fid)]
        lines.append(f"« {m['title'].rstrip('.')} » par {m['username']} — {LIC[m['license']]} — https://freesound.org/people/{m['username']}/sounds/{fid}/")
    lines += ['', 'Les sons sont mixés, filtrés et mis en boucle pour l’application.']
    open(os.path.join(OUT, 'CREDITS.txt'), 'w').write('\n'.join(lines) + '\n')

if __name__ == '__main__':
    only = sys.argv[1:]
    for k, v in DECORS.items():
        if not only or k in only: make_decor(k, v); print('amb', k)
    for k, v in SPOTS.items():
        if not only or k in only: make_spot(k, v); print('spot', k)
    credits()
