"""Carrefour de la planche : scène 3D construite d'après l'image, texturée par projection depuis la caméra de référence.
Sorties : ../out/scene.json (géométrie, collisions, réglages) + ../out/page*.jpg (bg) + ../out/fg.png (accessoires détourés)."""
import numpy as np, json, math, cv2
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter
from cam import R, C, F, CX, CY, W as W14, H as H14
OUT = '/home/user/work/carrefour/out/'
import os; os.makedirs(OUT, exist_ok=True)
S = 2688 / 1400
clean = np.array(Image.open('/home/user/work/carrefour/clean.png').convert('RGB'))
orig = np.array(Image.open('/home/user/work/carrefour/ref.jpg').convert('RGB'))
IH, IW = clean.shape[:2]
FF, CXF, CYF = F * S, CX * S, CY * S
sky = np.load('/home/user/work/carrefour/mask_sky.npy')
props = dict(np.load('/home/user/work/carrefour/mask_props.npz'))
fac = np.array(Image.open('/home/user/repo/tools/shibuya-plateau/assets/facades.jpg').convert('RGB'))
Rm = R()

def project(P):
    """P (...,3) monde -> (u,v) pixels pleine résolution, profondeur le long de l'axe."""
    q = (P - C) @ Rm
    z = -q[..., 2]
    zs = np.where(z > 1e-3, z, 1e-3)
    return CXF + FF * q[..., 0] / zs, CYF - FF * q[..., 1] / zs, z

def sample(img, u, v):
    out = np.empty(u.shape + (img.shape[2],), np.float32)
    for c in range(img.shape[2]):
        out[..., c] = map_coordinates(img[..., c].astype(np.float32), [v - .5, u - .5], order=1, mode='nearest')
    return out

# ---------------------------------------------------------------- surfaces
surfs = []
def quad(name, O, U, V, kind='bg', fb='facade0', cut=False, mask=None, dens=None, solid=None, maxd=80):
    surfs.append(dict(name=name, O=np.array(O, float), U=np.array(U, float), V=np.array(V, float), kind=kind, fb=fb,
                      cut=cut, mask=mask, dens=dens, solid=solid, maxd=maxd))
def wall(name, a, b, y0, y1, **k):
    a = np.array([a[0], y0, a[1]]); b = np.array([b[0], y0, b[1]])
    quad(name, a, b - a, [0, y1 - y0, 0], **k)
def ground(name, x0, z0, x1, z1, y=0., **k):
    quad(name, [x0, y, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], **k)

# Rues : avenue nord-sud x∈[-2.6,5.5], rue transversale z∈[-20.9,-12.2]; caméra de référence en (0,1.52,0)
XL, XR = -2.6, 5.5            # bordures de l'avenue
ZN, ZS = -20.9, -12.2         # bordures de la rue transversale
# sol : tuiles adaptatives
xs = [-40, -26, -18, -12, -8, -5, -2.6, 0, 2.5, 5.5, 8, 11, 15, 20, 26, 40]
zs = [40, 20, 8, 2, -2, -5, -8, -11, -14, -17, -20, -23, -26, -30, -35, -40, -47, -55, -64, -74, -90]
for i in range(len(xs) - 1):
    for j in range(len(zs) - 1):
        ground(f'sol{i}_{j}', xs[i], zs[j], xs[i + 1], zs[j + 1], fb='ground')
for j, (z0, z1) in enumerate([(-90, -130), (-130, -200), (-200, -320)]):
    ground(f'solfar{j}', -12, z0, 20, z1, fb='ground', maxd=24)

# Îlots (façades orientées vers la rue)
H1 = 24
wall('NO_sud', (-40, -24.8), (-6.6, -24.8), 0, H1, fb='facade2')      # distributeurs, rideau
wall('NO_est', (-6.6, -24.8), (-6.6, -58), 0, H1, fb='facade0')        # ramen, enseignes
wall('NO_est2', (-6.6, -58), (-6.6, -76), 0, H1, fb='facade3')
wall('SO_nord', (-40, -9.2), (-6.2, -9.2), 0, 18, fb='facade2')
wall('SO_est', (-6.2, -9.2), (-6.2, 40), 0, 18, fb='facade3')
wall('SE_nord', (8.8, -9.6), (40, -9.6), 0, 18, fb='facade0')
wall('SE_ouest', (8.8, -9.6), (8.8, 40), 0, 18, fb='facade2')
wall('NE_sud', (8.73, -30.5), (11.68, -25.4), 0, 26, fb='facade1')    # 7-Eleven, face en biais
wall('NE_sud2', (11.68, -25.4), (40, -25.4), 0, 26, fb='facade1')
wall('NE_ouest', (8.73, -30.5), (8.73, -40), 0, 26, fb='facade3')
wall('NE_ouest2', (8.73, -40), (16.5, -40), 0, 26, fb='facade2')
wall('NE_ouest3', (16.5, -40), (16.5, -76), 0, 26, fb='facade0')
# fermetures en bout de rue (hors image : façades de l'atlas)
wall('finS', (-6.2, 40), (8.8, 40), 0, 18, fb='facade3')
wall('finO', (-40, -24.8), (-40, -9.2), 0, 18, fb='facade0')
wall('finE', (40, -25.4), (40, -9.6), 0, 18, fb='facade3')
# au-delà de la passerelle : silhouettes découpées sur le ciel
wall('loinG', (-6.6, -76), (-6.6, -320), 0, 90, fb='facade1', cut=True, maxd=40)
wall('loinD', (16.5, -76), (16.5, -320), 0, 90, fb='facade3', cut=True, maxd=40)
wall('fond', (-6.6, -320), (16.5, -320), 0, 90, fb='facade2', cut=True, maxd=24)
quad('ciel', [-1500, -150, -2500], [3000, 0, 0], [0, 1500, 0], fb='sky', maxd=1.4)
# Passerelle (z -72), escaliers le long des trottoirs
ZB0, ZB1, YB0, YB1 = -73.2, -70.8, 3.5, 4.6
quad('pass_avant', [-8, YB0, ZB1], [24.5, 0, 0], [0, YB1 - YB0, 0], fb='steel')
quad('pass_dessous', [-8, YB0, ZB0], [24.5, 0, 0], [0, 0, ZB1 - ZB0], fb='steel')
quad('pass_dessus', [-8, YB1, ZB1], [24.5, 0, 0], [0, 0, ZB0 - ZB1], fb='steel')
quad('pass_rambarde', [-8, YB1, ZB1 + .05], [24.5, 0, 0], [0, 1.15, 0], fb='steel', cut=True)
quad('pass_arriere', [-8, YB0, ZB0], [24.5, 0, 0], [0, 2.3, 0], fb='steel', cut=True)
for side, (x0, x1) in dict(G=(-6.5, -4.6), D=(12.9, 14.8)).items():
    quad(f'esc{side}', [x0, 0, -59.6], [x1 - x0, 0, 0], [0, YB1, ZB1 - -59.6], fb='steel')
    for xx in (x0, x1):
        quad(f'esc{side}_flanc{xx}', [xx, 0, -59.6], [0, YB1, ZB1 + 59.6], [0, 1.1, 0], fb='steel', cut=True)
    quad(f'esc{side}_dessous', [x0, -0.02, -59.6], [x1 - x0, 0, 0], [0, YB1 - 0.4, ZB1 + 59.6], fb='steel')
for xx in (-4.0, 12.2):
    for k, (a, b) in enumerate([((xx - .25, ZB1 + .2), (xx + .25, ZB1 + .2)), ((xx - .25, ZB1 + .2), (xx - .25, ZB0 - .2))]):
        wall(f'pilier{xx}_{k}', a, b, 0, YB0, fb='steel')

# Accessoires détourés (calque d'origine) : poteaux cylindriques, panneaux, barrières
def pole(name, x, z, r, h, mask):
    n = 8
    for k in range(n):
        a0, a1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        p0 = (x + r * math.cos(a0), z + r * math.sin(a0)); p1 = (x + r * math.cos(a1), z + r * math.sin(a1))
        wall(f'{name}_{k}', p0, p1, 0, h, kind='fg', mask=mask, fb='pole', solid=True, maxd=80)
pole('poteauG', -2.51, -29.4, .2, 11, 'poleL')
pole('poteauD', 6.32, -26.06, .2, 11, 'poleR')
pole('poteauM', -1.75, -57.0, .17, 10, 'pole_mid')
pole('mat_pan', -2.45, -25.0, .05, 3.6, 'signpole')
def card(name, cx, cz, w, y0, y1, mask, facing=None, **k):
    # carte verticale face à la caméra de référence (ou selon une direction donnée)
    d = np.array([cx - C[0], cz - C[2]]); d /= np.linalg.norm(d)
    t = np.array([-d[1], d[0]]) if facing is None else np.array(facing)
    a = (cx - t[0] * w / 2, cz - t[1] * w / 2); b = (cx + t[0] * w / 2, cz + t[1] * w / 2)
    wall(name, a, b, y0, y1, kind='fg', mask=mask, fb='none', **k)
def card_px(name, mask, box, gz=None, gx=None, w=None):
    """carte posée sur le sol à la position (gx,gz) qui couvre la boîte image box (1400)."""
    x0, y0, x1, y1 = box
    # hauteur et largeur déduites de la profondeur
    P = np.array([gx, 0, gz]); u, v, z = project(P)
    m_per_px = z / FF * S
    hgt = (v / S - y0) * m_per_px; wid = (x1 - x0) * m_per_px * 1.15 if w is None else w
    yb = max(0, (v / S - y1) * m_per_px)
    card(name, gx, gz, wid, yb, hgt + .1, mask)
card_px('panneaux30', 'signpole', (468, 212, 506, 300), gz=-24.95, gx=-2.45)
card_px('feux', 'tlight', (910, 134, 988, 172), gz=-26.6, gx=3.6)
card_px('bras_feux', 'tlarm', (978, 138, 1052, 164), gz=-26.3, gx=5.0)
card_px('feu_pieton', 'pedsig', (1054, 224, 1092, 282), gz=-26.0, gx=6.5)
card_px('cedez', 'yield', (23, 236, 64, 447), gz=-21.3, gx=-7.6)
card_px('lampeD', 'lampR', (948, 52, 1052, 82), gz=-26.2, gx=5.4)
card_px('lampeG', 'lampL', (516, 136, 604, 164), gz=-29.6, gx=-1.6)
card_px('chevalet1', 'aboard1', (226, 346, 270, 426), gz=-23.7, gx=-5.6, w=.75)
card_px('chevalet2', 'aboard2', (296, 346, 340, 414), gz=-27.6, gx=-5.3, w=.7)
card_px('poubelle', 'trash', (187, 375, 227, 435), gz=-24.2, gx=-7.0, w=.6)
card_px('stand', 'stand', (385, 340, 413, 390), gz=-33.5, gx=-4.9, w=.55)
# barrières vertes le long des bordures
wall('barriereG', (-2.8, -3.0), (-2.8, -11.2), 0, 1.1, kind='fg', mask='railL', fb='none')
wall('barriereM', (-2.35, -27.0), (-2.35, -45.0), 0, 1.0, kind='fg', mask='railM', fb='none')
wall('barriereD', (5.75, -30.5), (5.75, -40.0), 0, 1.0, kind='fg', mask='railR', fb='none')

# ---------------------------------------------------------------- tampon de profondeur (calque fond)
def raster_depth(kinds, step=2):
    vs, us = np.mgrid[0:IH:step, 0:IW:step].astype(np.float32) + step / 2
    d = np.stack([(us - CXF), -(vs - CYF), -np.full_like(us, FF)], -1) @ Rm.T
    depth = np.full(us.shape, np.inf, np.float32)
    for s in surfs:
        if s['kind'] not in kinds: continue
        n = np.cross(s['U'], s['V']); nn = np.linalg.norm(n)
        if nn < 1e-9: continue
        n /= nn; den = d @ n
        with np.errstate(divide='ignore', invalid='ignore'):
            t = ((s['O'] - C) @ n) / den
        P = C + t[..., None] * d
        rel = P - s['O']
        a = rel @ s['U'] / (s['U'] @ s['U']); b = rel @ s['V'] / (s['V'] @ s['V'])
        ok = (t > .05) & (a >= -1e-3) & (a <= 1.001) & (b >= -1e-3) & (b <= 1.001)
        if s['cut']:   # les zones de ciel ne bloquent pas
            ok &= ~sky[(vs - step / 2).astype(int), (us - step / 2).astype(int)]
        zc = t * (d @ (Rm @ np.array([0, 0, -1.])))
        upd = ok & (zc < depth); depth[upd] = zc[upd]
    return depth, step
depth_bg, DSTEP = raster_depth({'bg'})

# ---------------------------------------------------------------- matières de secours
rng = np.random.default_rng(7)
def noise2(x, y, scale):
    # bruit de valeur lissé, périodique 64
    g = rng_tab[(np.floor(x / scale).astype(int) % 64), (np.floor(y / scale).astype(int) % 64)]
    return g
rng_tab = rng.random((64, 64)).astype(np.float32)
def vnoise(x, y, s):
    X, Y = x / s, y / s; xi, yi = np.floor(X).astype(int), np.floor(Y).astype(int); fx, fy = X - xi, Y - yi
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy)
    a = rng_tab[xi % 64, yi % 64]; b = rng_tab[(xi + 1) % 64, yi % 64]; c = rng_tab[xi % 64, (yi + 1) % 64]; d = rng_tab[(xi + 1) % 64, (yi + 1) % 64]
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy
ASPH = np.array([62, 62, 70], np.float32); BRICK = np.array([128, 86, 78], np.float32); TACT = np.array([190, 150, 60], np.float32)
def in_sidewalk(x, z):
    road = ((x > XL) & (x < XR)) | ((z < ZS) & (z > ZN))
    return ~road
def fb_ground(P):
    x, z = P[..., 0], P[..., 2]
    n = vnoise(x, z, .9) * .6 + vnoise(x, z, .23) * .4
    asph = ASPH[None] * (.82 + .36 * n[..., None])
    # briques 0.2 x 0.1 décalées
    bx = (x / .2 + np.where((np.floor(z / .1) % 2) == 0, 0, .5)); bz = z / .1
    mort = (np.minimum(bx % 1, 1 - bx % 1) < .06) | (np.minimum(bz % 1, 1 - bz % 1) < .1)
    bshade = .85 + .3 * rng_tab[np.floor(bx).astype(int) % 64, np.floor(bz).astype(int) % 64]
    brick = BRICK[None] * bshade[..., None]
    brick = np.where(mort[..., None], brick * .7, brick)
    side = in_sidewalk(x, z)[..., None]
    return np.where(side, brick, asph)
def fb_facade(P, s, q):
    # façades de l'atlas « quatre façades au crépuscule » : quadrant q, 7.6 m x 9.6 m, étages supérieurs répétés
    b = s.get('base', s); t = b['U'] / np.linalg.norm(b['U'])
    u = ((P - b['O']) @ t) / 7.6
    y = P[..., 1]
    qx, qy = (q % 2) * 627, (q // 2) * 627
    fy = np.where(y < 3.6, 1 - y / 3.6 * .4, (1 - (((y - 3.6) / 3.0) % 2) * .3) * .6)   # bas : boutique, haut : étages
    fy = np.where(y < 3.6, .6 + (3.6 - y) / 3.6 * .4, .6 - ((y - 3.6) % 6.0) / 6.0 * .6)
    px = qx + (u % 1) * 626; py = qy + np.clip(fy, 0, .999) * 626
    c = sample(fac, px, py)
    return c * np.array([.80, .78, .86], np.float32)
def fb_sky(P):
    y = P[..., 1]
    t = np.clip((y - 400) / 1200, 0, 1)[..., None]
    return (1 - t) * np.array([96, 92, 140], np.float32) + t * np.array([40, 46, 92], np.float32)

# ---------------------------------------------------------------- cuisson
def texel_grid(s, wpx, hpx):
    a = (np.arange(wpx) + .5) / wpx; b = (np.arange(hpx) + .5) / hpx
    A, B = np.meshgrid(a, b)
    return s['O'] + A[..., None] * s['U'] + B[..., None] * s['V']
def choose_density(s):
    if s['dens']: return s['dens'], s['dens']
    pts = texel_grid(s, 9, 9).reshape(-1, 3)
    u, v, z = project(pts)
    inside = (z > .1) & (u >= 0) & (u < IW) & (v >= 0) & (v < IH)
    ui = np.clip((u / DSTEP).astype(int), 0, depth_bg.shape[1] - 1); vi = np.clip((v / DSTEP).astype(int), 0, depth_bg.shape[0] - 1)
    if s['kind'] == 'bg' and s['name'][:4] != 'ciel': inside &= z <= depth_bg[vi, ui] * 1.015 + .08
    if not inside.any(): return 12., 12.
    eu = s['U'] / np.linalg.norm(s['U']) * .1; ev = s['V'] / np.linalg.norm(s['V']) * .1
    u2, v2, _ = project(pts + eu); u3, v3, _ = project(pts + ev)
    du = np.hypot(u2 - u, v2 - v)[inside].max() * 10; dv = np.hypot(u3 - u, v3 - v)[inside].max() * 10
    lo = min(6, s['maxd']); return float(np.clip(du, lo, s['maxd'])), float(np.clip(dv, lo, s['maxd']))
DENS_SCALE = 0.85
def visfrac(s, n=9):
    P = texel_grid(s, n, n).reshape(-1, 3)
    u, v, z = project(P)
    inside = (z > .1) & (u >= 0) & (u < IW - 1) & (v >= 0) & (v < IH - 1)
    ui = np.clip((u / DSTEP).astype(int), 0, depth_bg.shape[1] - 1); vi = np.clip((v / DSTEP).astype(int), 0, depth_bg.shape[0] - 1)
    if s['kind'] == 'fg' or s['name'] == 'ciel': return inside.mean()
    return (inside & (z <= depth_bg[vi, ui] * 1.015 + .08)).mean()
cells = []
for s in surfs:
    if s['kind'] == 'fg': cells.append(s); continue
    cen = s['O'] + s['U'] / 2 + s['V'] / 2
    far = np.linalg.norm(cen - C) > 90
    L = 48 if far else 6.
    nu = max(1, math.ceil(np.linalg.norm(s['U']) / L)); nv = max(1, math.ceil(np.linalg.norm(s['V']) / L))
    if s['name'] == 'ciel': nu, nv = 6, 3
    for i in range(nu):
        for j in range(nv):
            c = dict(s); c['O'] = s['O'] + s['U'] * i / nu + s['V'] * j / nv; c['U'] = s['U'] / nu; c['V'] = s['V'] / nv
            c['name'] = f"{s['name']}#{i}_{j}"; c['base'] = s
            cells.append(c)
for c in cells:
    c['proc'] = c['kind'] == 'bg' and visfrac(c) == 0 and visfrac(c, 25) == 0
surfs_all = surfs
surfs = [c for c in cells if not c['proc']]
procs = [c for c in cells if c['proc']]
print('cells', len(cells), 'baked', len(surfs), 'procedural', len(procs))
for s in surfs:
    du, dv = choose_density(s)
    wpx = int(np.clip(math.ceil(np.linalg.norm(s['U']) * du * DENS_SCALE), 4, 2048))
    hpx = int(np.clip(math.ceil(np.linalg.norm(s['V']) * dv * DENS_SCALE), 4, 2048))
    s['wpx'], s['hpx'] = wpx, hpx
tot = sum(s['wpx'] * s['hpx'] for s in surfs if s['kind'] == 'bg')
print('texels bg', tot / 1e6, 'M  fg', sum(s['wpx'] * s['hpx'] for s in surfs if s['kind'] == 'fg') / 1e6)
PAGE = 4096; PAD = 2
def pack(items, page):
    pages = []
    for s in sorted(items, key=lambda s: (-s['hpx'], -s['wpx'])):
        w, h = s['wpx'] + 2 * PAD, s['hpx'] + 2 * PAD
        for pg in pages:
            if pg['x'] + w <= page and pg['y'] + h <= page and h <= pg['row']:
                break
            if pg['y'] + pg['row'] + h <= page:
                pg['y'] += pg['row']; pg['x'] = 0; pg['row'] = h
                break
        else:
            pg = dict(i=len(pages), x=0, y=0, row=h); pages.append(pg)
        s['page'], s['px'], s['py'] = pg['i'], pg['x'] + PAD, pg['y'] + PAD
        pg['x'] += w
    return len(pages)
for s_ in surfs:
    if s_['kind'] == 'bg' and s_['cut']: s_['kind'] = 'cut'
bg = [s for s in surfs if s['kind'] == 'bg']; fg = [s for s in surfs if s['kind'] == 'fg']; ct = [s for s in surfs if s['kind'] == 'cut']
nbg = pack(bg, PAGE); nfg = pack(fg, 2048); nct = pack(ct, 4096)
print('pages bg', nbg, 'fg', nfg, 'cut', nct)
pages = [np.zeros((PAGE, PAGE, 3), np.uint8) for _ in range(nbg)]
fgpages = [np.zeros((2048, 2048, 4), np.uint8) for _ in range(nfg)]
ctpages = [np.zeros((4096, 4096, 4), np.uint8) for _ in range(nct)]
bgvis = np.zeros((IH // DSTEP + 1, IW // DSTEP + 1), bool)
for s in surfs:
    P = texel_grid(s, s['wpx'], s['hpx'])
    u, v, z = project(P)
    inside = (z > .1) & (u >= 0) & (u < IW - 1) & (v >= 0) & (v < IH - 1)
    ui = np.clip((u / DSTEP).astype(int), 0, depth_bg.shape[1] - 1); vi = np.clip((v / DSTEP).astype(int), 0, depth_bg.shape[0] - 1)
    if s['kind'] in ('bg', 'cut'):
        db = depth_bg[vi, ui]
        vis = inside & (z <= db * 1.015 + .08)
        skyhit = inside & sky[np.clip(v.astype(int), 0, IH - 1), np.clip(u.astype(int), 0, IW - 1)]
        col = sample(clean, np.clip(u, 0, IW - 1), np.clip(v, 0, IH - 1))
        fbk = s['fb']
        if fbk == 'ground': fb = fb_ground(P)
        elif fbk.startswith('facade'): fb = fb_facade(P, s, int(fbk[-1]))
        elif fbk == 'sky': fb = fb_sky(P)
        else: fb = np.broadcast_to(np.array([70, 78, 84], np.float32), P.shape).copy()
        if s['name'].startswith('ciel'):
            vis = inside
        w = vis.astype(np.float32)
        w = np.minimum(w, gaussian_filter(w, 2.0))
        c = col * w[..., None] + fb * (1 - w[..., None])
        if s['kind'] == 'cut':
            alpha = ~(skyhit | (~inside & (P[..., 1] > 2)))
            img = np.concatenate([np.clip(c, 0, 255), alpha[..., None] * 255.], -1).astype(np.uint8)
            ctpages[s['page']][s['py']:s['py'] + s['hpx'], s['px']:s['px'] + s['wpx']] = img
            continue
        img = np.clip(c, 0, 255).astype(np.uint8)
        pg = pages[s['page']]
        pg[s['py']:s['py'] + s['hpx'], s['px']:s['px'] + s['wpx']] = img[::-1] if False else img
        # bords dupliqués (évite les fuites de filtrage)
        y0, x0, hh, ww = s['py'], s['px'], s['hpx'], s['wpx']
        pg[y0 - PAD:y0, x0:x0 + ww] = img[:1]; pg[y0 + hh:y0 + hh + PAD, x0:x0 + ww] = img[-1:]
        pg[y0 - PAD:y0 + hh + PAD, x0 - PAD:x0] = pg[y0 - PAD:y0 + hh + PAD, x0:x0 + 1]
        pg[y0 - PAD:y0 + hh + PAD, x0 + ww:x0 + ww + PAD] = pg[y0 - PAD:y0 + hh + PAD, x0 + ww - 1:x0 + ww]
    else:
        m = props[s['mask']]
        mv = map_coordinates(m.astype(np.float32), [np.clip(v, 0, IH - 1) - .5, np.clip(u, 0, IW - 1) - .5], order=1) * inside
        col = sample(orig, np.clip(u, 0, IW - 1), np.clip(v, 0, IH - 1))
        if s['fb'] == 'pole':
            mean = orig[m].mean(0) if m.any() else np.array([80, 80, 80])
            a = np.ones_like(mv)
            c = col * (mv[..., None] > .5) + mean * (mv[..., None] <= .5)
        else:
            a = mv; c = col
        img = np.concatenate([np.clip(c, 0, 255), (np.clip(a, 0, 1) * 255)[..., None]], -1).astype(np.uint8)
        pg = fgpages[s['page']]
        pg[s['py']:s['py'] + s['hpx'], s['px']:s['px'] + s['wpx']] = img
SAVE=True
for i, pg in enumerate(pages if SAVE else []):
    Image.fromarray(pg).save(OUT + f'page{i}.jpg', quality=86)
for i, pg in enumerate(fgpages):
    Image.fromarray(pg).save(OUT + f'fg{i}.png')
for i, pg in enumerate(ctpages):
    Image.fromarray(pg).save(OUT + f'cut{i}.webp', quality=85, method=4)
# ---------------------------------------------------------------- géométrie
verts = {}
for s in surfs:
    key = (s['kind'], s['page'])
    O, U, V = s['O'], s['U'], s['V']
    ps = {'bg': PAGE, 'fg': 2048, 'cut': 4096}[s['kind']]
    u0, v0 = s['px'] / ps, s['py'] / ps; u1, v1 = (s['px'] + s['wpx']) / ps, (s['py'] + s['hpx']) / ps
    corners = [(O, u0, v0), (O + U, u1, v0), (O + U + V, u1, v1), (O + V, u0, v1)]
    tri = [corners[i] for i in (0, 1, 2, 0, 2, 3)]
    gname = f"far{s['page']}" if s['name'].startswith('ciel') else f"{s['kind']}{s['page']}"
    lst = verts.setdefault(gname, [])
    for p, uu, vv in tri:
        lst += [round(float(p[0]), 3), round(float(p[1]), 3), round(float(p[2]), 3), round(uu, 6), round(vv, 6)]
PK = {'ground': 1, 'facade0': 2, 'facade1': 3, 'facade2': 4, 'facade3': 5, 'steel': 6, 'sky': 7}
lst = verts.setdefault('proc', [])
for s in procs:
    O, U, V = s['O'], s['U'], s['V']; b = s['base']; t = b['U'] / np.linalg.norm(b['U'])
    k = PK[s['fb']]
    corners = [O, O + U, O + U + V, O + V]
    for i in (0, 1, 2, 0, 2, 3):
        p = corners[i]; ua = float((p - b['O']) @ t)
        lst += [round(float(p[0]), 3), round(float(p[1]), 3), round(float(p[2]), 3), round(ua, 3), k + (.5 if s['cut'] else 0)]
# collisions : boîtes (x0,z0,x1,z1) et cercles (x,z,r)
boxes = [(-60, -76, -6.6, -24.8), (-60, -9.2, -6.2, 60), (8.8, -9.6, 60, 60), (8.73, -40, 60, -25.4), (16.5, -76, 60, -40),
         (-6.5, -73.5, -4.6, -59.6), (12.9, -73.5, 14.8, -59.6), (-60, -400, -6.6, -76), (16.5, -400, 60, -76)]
circles = [(-2.51, -29.4, .3), (6.32, -26.06, .3), (-1.75, -57, .25), (-2.45, -25, .15), (-7.0, -24.2, .35)]
segs = [(-2.8, -3.0, -2.8, -11.2), (-2.35, -27, -2.35, -45), (5.75, -30.5, 5.75, -40)]
from cam import ground as gnd
def car(u, v, a, paint, speed, front_far):
    g = gnd(u, v); z = g[2] + (-2.25 if front_far else -2.25)
    return dict(x=round(float(g[0]), 2), z=round(float(z), 2), a=a, paint=paint, v=speed)
cars = [car(631, 383, 0, 1, 6.5, True),            # taxi jaune, file de gauche vers le nord
        car(900, 412, math.pi, 0, 5.5, True),      # taxi bleu nuit de la planche, vers nous
        car(832, 392, math.pi, 3, 6.0, True),      # voiture blanche
        car(785, 377, math.pi, 3, 6.0, True), car(752, 372, math.pi, 2, 6.0, True),
        dict(x=-0.4, z=-70, a=0, paint=0, v=7.0), dict(x=3.6, z=12, a=math.pi, paint=1, v=6.0), dict(x=-0.4, z=20, a=0, paint=3, v=6.5)]
def walker(u, v, dx, dz, ln, var, back=0.):
    g = gnd(u, v); n = math.hypot(dx, dz)
    return [round(float(g[0]), 2), round(float(g[2]), 2), dx / n, dz / n, ln, var, back]
walkers = [walker(30, 465, -1, 0, 14, 3), walker(362, 448, 0, 1, 7, 11), walker(425, 412, 0, 1, 9, 5), walker(455, 412, 0, 1, 9, 22),
           walker(480, 388, 0, -1, 12, 8), walker(548, 370, 0, -1, 10, 14), walker(568, 368, 0, -1, 10, 31),
           walker(962, 374, 0, 1, 12, 7), walker(995, 376, 0, 1, 12, 19), walker(1070, 415, 0, -1, 10, 2), walker(1098, 418, 0, 1, 6, 27),
           walker(1135, 413, 1, 0, 9, 4), walker(1162, 413, 1, 0, 9, 13), walker(1315, 476, -1, 0, 9, 6)]
meta = dict(road=[XL, XR, ZN, ZS], cars=cars, walkers=walkers, camera=dict(F=F / CY, pitch=float(math.atan((CY - 320) / F)), yaw=float(math.atan((745 - CX) / F)), height=C[1],
            hero=[0.09, -5.81], dist=5.81), boxes=boxes, circles=circles, segs=segs, bounds=[-26, -90, 26, 30],
            pages=nbg, fgpages=nfg, groups=list(verts.keys()))
import base64
imgs = {}
for i in range(nbg): imgs[f'bg{i}'] = 'data:image/jpeg;base64,' + base64.b64encode(open(OUT + f'page{i}.jpg', 'rb').read()).decode()
for i in range(nfg): imgs[f'fg{i}'] = 'data:image/png;base64,' + base64.b64encode(open(OUT + f'fg{i}.png', 'rb').read()).decode()
for i in range(nct): imgs[f'cut{i}'] = 'data:image/webp;base64,' + base64.b64encode(open(OUT + f'cut{i}.webp', 'rb').read()).decode()
json.dump(dict(meta=meta, verts=verts, images=imgs), open(OUT + 'carrefour.json', 'w'), separators=(',', ':'))
print('ok', {k: len(v) // 5 for k, v in verts.items()})
