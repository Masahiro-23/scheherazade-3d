"""Hair masks of the illustrated characters: public/portraits/<id>-hair.webp (+ src/hair.js).

For each picture with a cut-out, finds the hair (seeded on top of the head, grown through
pixels of the same colours) so the app can dye the clothes without touching the hair, and
dye the hair on its own. Run: python3 tools/hairmasks.py  (needs numpy, scipy, pillow)
"""
import json, os, re, sys
from collections import deque
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = os.path.join(os.path.dirname(__file__), '..')
SC = 4  # mask is 1/4 of the cut-out size

def load_js_obj(src, name):
    m = re.search(r'export const ' + name + r' = (\{.*?\});', src, re.S)
    return json.loads(m.group(1))

def lab(rgb):
    c = rgb / 255.0
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = c @ M.T / np.array([0.9505, 1.0, 1.089])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)

def hexrgb(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)

def kmeans(x, k, it=20, seed=1):
    r = np.random.default_rng(seed)
    c = x[r.choice(len(x), k, replace=False)]
    for _ in range(it):
        d = ((x[:, None] - c[None]) ** 2).sum(-1); a = d.argmin(1)
        for j in range(k):
            if (a == j).any(): c[j] = x[a == j].mean(0)
    return c, a

def make(pid, P, C, overrides):
    full = Image.open(f'{ROOT}/public/portraits/{pid}.webp').convert('RGB')
    cut = Image.open(f'{ROOT}/public/portraits/{pid}-cut.webp').convert('RGBA')
    cx0, cy0, cw, ch = C['crop']
    w, h = max(1, cw // SC), max(1, ch // SC)
    rgb = np.asarray(full.crop((cx0, cy0, cx0 + cw, cy0 + ch)).resize((w, h), Image.BOX), float)
    alpha = np.asarray(cut.resize((w, h), Image.BOX), float)[..., 3] / 255
    L = lab(rgb)
    o = overrides.get(pid, {})
    (ex1, ey1, *_), (ex2, ey2, *_) = P['eyes']
    mx, my = P['mouth'][0], P['mouth'][1]
    de = abs(ex2 - ex1)
    ecx, eyeY = (ex1 + ex2) / 2, (ey1 + ey2) / 2
    chinY = my + (my - eyeY) * 0.95
    top = C['top']
    # to mask pixels
    X = lambda x: (x - cx0) / SC
    Y = lambda y: (y - cy0) / SC
    yy, xx = np.mgrid[0:h, 0:w]
    skins = [lab(hexrgb(s)) for s in P['skin'] + [P['mskin']]]
    skins += [lab(hexrgb(P['skin'][0]) * f) for f in (0.8, 0.65)]
    dskin = np.min([np.linalg.norm(L - s, axis=-1) for s in skins], 0)
    on = alpha > 0.6
    # face ellipse: never hair (forehead, cheeks, eyes, mouth)
    fr = ((xx - X(ecx)) / (de * 0.95 / SC)) ** 2 + ((yy - Y((eyeY + my) / 2)) / ((chinY - eyeY + de * 0.5) * 0.62 / SC)) ** 2
    face = fr < 1
    # seeds: top of the head, above the eyebrows
    # seeds: beside the temples (under any hat or veil), else the top of the head
    dx = np.abs(xx - X(ecx))
    seedReg = (yy >= Y(eyeY - de * 0.75)) & (yy <= Y(eyeY + de * 0.25)) & (dx > de * 0.78 / SC) & (dx < de * 1.15 / SC) & on & (dskin > 16) & ~face
    if seedReg.sum() < 30 or o.get('seed') == 'top':
        seedReg = (yy >= Y(top)) & (yy <= Y(eyeY - de * 0.55)) & (dx < de * 1.25 / SC) & on & (dskin > 16) & ~face
    pts = L[seedReg]
    if len(pts) < 12: return None, None
    k = 3 if len(pts) > 200 else 1
    cen, a = kmeans(pts, k)
    keep = [cen[j] for j in range(k) if (a == j).mean() > 0.18]
    spread = np.median(np.min([np.linalg.norm(pts - c, axis=-1) for c in keep], 0))
    T = o.get('T', float(np.clip(spread * 2.6 + 6, 12, 26)))
    dh = np.min([np.linalg.norm(L - c, axis=-1) for c in keep], 0)
    ok = on & (dh < T) & (dskin > 12) & ~face
    # never in the middle of the chest below the chin (clothes there), and not below the hips
    below = yy > Y(chinY + de * 0.15)
    centre = np.abs(xx - X(mx)) < de * o.get('chest', 0.55) / SC
    ok &= ~(below & centre)
    ok &= yy < Y(chinY + (chinY - top) * o.get('down', 2.2))
    # hat brims stick out above the forehead; a hat of the hair's colour is cut with "hat"
    ok &= ~((yy < Y(eyeY - de * 0.3)) & (dx > de * 1.3 / SC))
    if 'hat' in o: ok &= yy > Y(eyeY - de * o['hat'])
    if 'wide' in o: ok &= dx < de * o['wide'] / SC
    lab_, n = ndimage.label(ok)
    ids = set(np.unique(lab_[seedReg & ok])) - {0}
    m = np.isin(lab_, list(ids))
    m = ndimage.binary_closing(m, iterations=2) & on
    m = ndimage.binary_fill_holes(m) & on & ~face | (m & on)
    m &= ~(face & (dskin < 20))
    img = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.0))
    hairL = float(np.median(L[m][:, 0])) if m.any() else 50.0
    # mean luminance (0..1, Rec.601 on sRGB) of the hair, used to keep the shading when it is dyed
    lum = float(np.median((rgb[m] @ np.array([0.299, 0.587, 0.114])) / 255)) if m.any() else 0.4
    return img, {'rect': [cx0, cy0, cw, ch], 'lum': round(lum, 3), 'cov': round(float(m.mean()), 3)}

def main():
    src = open(f'{ROOT}/src/portraits.js').read()
    PORT = load_js_obj(src, 'PORTRAITS'); CUT = load_js_obj(src, 'CUTOUTS')
    ovp = f'{ROOT}/tools/hair-overrides.json'
    overrides = json.load(open(ovp)) if os.path.exists(ovp) else {}
    only = sys.argv[1:]
    out = {}
    hj = f'{ROOT}/src/hair.js'
    if os.path.exists(hj) and only:
        out = json.loads(re.search(r'= (\{.*\});', open(hj).read(), re.S).group(1))
    for pid in CUT:
        if only and pid not in only: continue
        if pid not in PORT or overrides.get(pid, {}).get('none'): out.pop(pid, None); continue
        img, meta = make(pid, PORT[pid], CUT[pid], overrides)
        if img is None: print('no hair', pid); out.pop(pid, None); continue
        img.save(f'{ROOT}/public/portraits/{pid}-hair.webp', lossless=True)
        out[pid] = meta; print(pid, meta)
    with open(hj, 'w') as f:
        f.write('// Where the hair is on each picture (made by tools/hairmasks.py): mask picture rect and hair brightness.\n')
        f.write('export const HAIR = ' + json.dumps(out, separators=(',', ':')) + ';\n')

if __name__ == '__main__':
    main()
