"""Gare de Shibuya de la planche : scène 3D construite d'après l'image (vue « gare » du carnet, quart bas droit),
texturée par projection depuis la caméra de référence. Même chaîne que la passerelle (../passerelle/build_pass.py).
Sortie : assets/gare.json."""
import numpy as np, json, math, cv2, sys
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter
sys.path.insert(0, '/home/user/work/gare/py')
from cam import R, C, F, CX, CY, W as WV, H as HV, HOR, VPX, yaw as YAWR, ground as gnd, fac as FAC, FD, ROOF, RAIL, RAIL2
WK = '/home/user/work/gare/'
OUT = WK + 'out/'
import os; os.makedirs(OUT, exist_ok=True)
S = 1.6
clean = np.array(Image.open(WK + 'clean.png').convert('RGB'))
cleanbg = np.array(Image.open(WK + 'clean_bg.png').convert('RGB'))
orig = np.array(Image.open(WK + 'ref.png').convert('RGB'))
IH, IW = clean.shape[:2]
FF, CXF, CYF = F * S, CX * S, CY * S
st = dict(np.load(WK + 'mask_struct2.npz'))
sky = st['sky']
props = {k: st[k] for k in ('arbres', 'lampe', 'rampe', 'panneau', 'bus1', 'bus2', 'buissons', 'poteaux')}
_d = np.abs(orig.astype(int) - cleanbg.astype(int)).sum(-1) > 40
for k in ('arbres', 'buissons'): props[k] &= _d
fac = np.array(Image.open('/home/user/repo/tools/shibuya-plateau/assets/facades.jpg').convert('RGB'))
Rm = R()
def project(P):
    q = (P - C) @ Rm
    z = -q[..., 2]
    zs = np.where(z > 1e-3, z, 1e-3)
    return CXF + FF * q[..., 0] / zs, CYF - FF * q[..., 1] / zs, z

def sample(img, u, v):
    out = np.empty(u.shape + (img.shape[2],), np.float32)
    for c in range(img.shape[2]):
        out[..., c] = map_coordinates(img[..., c].astype(np.float32), [v - .5, u - .5], order=1, mode='nearest')
    return out

surfs = []
def quad(name, O, U, V, kind='bg', fb='facade0', cut=False, mask=None, dens=None, solid=None, maxd=240, img='clean', src=(0, 0, 0), tile=None, swap=False):
    surfs.append(dict(name=name, O=np.array(O, float), U=np.array(U, float), V=np.array(V, float), kind=kind, fb=fb,
                      cut=cut, mask=mask, dens=dens, solid=solid, maxd=maxd, img=img, src=np.array(src, float), tile=tile, swap=swap))
def wall(name, a, b, y0, y1, **k):
    a = np.array([a[0], y0, a[1]]); b = np.array([b[0], y0, b[1]])
    quad(name, a, b - a, [0, y1 - y0, 0], **k)
def ground(name, x0, z0, x1, z1, y=0., **k):
    quad(name, [x0, y, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], **k)

# Plan (mètres) : caméra de référence en (0, 1.6, 0) sur le parvis (y = 0), regard vers -Z.
# Façade de la gare en biais (fuyante vers la droite), abri bus et voie des bus à droite, bacs et arbres à gauche.
XR0 = 0.9                # bordure de la voie des taxis
ground('parvis', -42, 12, 42, -96, fb='ground', img='bg', tile=(12, -6, -18))
A, B = FAC(-20), FAC(76)
wall('gareO', A, FAC(-9), 0, 30, fb='facade2', img='bg')
wall('gare', FAC(-9), B, 0, 44, fb='facade2', cut=True, img='bg')
# quartier autour (hors image) : immeubles de l'atlas derrière, à gauche et à droite
XW, ZS, XE = float(A[0]), 14., 32.
wall('ouest', (XW, float(A[1])), (XW, ZS), 0, 26, fb='facade1', img='bg')
wall('sud', (XW, ZS), (XE, ZS), 0, 30, fb='facade0', img='bg')
wall('est', (XE, ZS), (XE, float(FAC((XE - (-8.2)) / .743)[1])), 0, 34, fb='facade3', img='bg')
quad('ciel', [-1500, -150, -2500], [3000, 0, 0], [0, 1500, 0], fb='sky', maxd=1.4, img='bg')
# abri bus : sous-face (vue d'en bas) et bandeau avant
ra, rb = np.array(ROOF[0]), np.array(ROOF[1]); dr = (rb - ra) / np.linalg.norm(rb - ra); rb = rb + dr * 8
back = np.array([-.41, 0, -.91]) * 8
quad('abri', ra, rb - ra, back, fb='steel', img='bg')
quad('abriB', ra, rb - ra, [0, .45, 0], fb='steel', img='bg')
quad('abriT', ra + [0, .45, 0], rb - ra, back, fb='steel', img='bg')
# bacs et bancs de pierre
def box(name, x0, x1, z0, z1, h):
    quad(name + 'F', [x0, 0, z0], [x1 - x0, 0, 0], [0, h, 0], fb='steel', img='bg')
    quad(name + 'E', [x1, 0, z0], [0, 0, z1 - z0], [0, h, 0], fb='steel', img='bg')
    quad(name + 'T', [x0, h, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], fb='steel', img='bg')
BACS = [(-6.0, -3.64, -10.0, -13.0, .47), (-7.0, -5.2, -14.0, -24.0, .62)]
for i, b in enumerate(BACS): box(f'bac{i}', *b)

# Accessoires détourés (calque d'origine)
def card(name, cx, cz, w, y0, y1, mask, facing=None, **k):
    d = np.array([cx - C[0], cz - C[2]]); d /= np.linalg.norm(d)
    t = np.array([-d[1], d[0]]) if facing is None else np.array(facing)
    a = (cx - t[0] * w / 2, cz - t[1] * w / 2); b = (cx + t[0] * w / 2, cz + t[1] * w / 2)
    wall(name, a, b, y0, y1, kind='fg', mask=mask, fb='none', **k)
wall('arbres', (-16, -24), (-1.5, -24), 0, 16, kind='fg', mask='arbres', fb='none')
wall('buissons', (-6.4, -11.4), (-3.4, -11.4), 0, 1.8, kind='fg', mask='buissons', fb='none')
card('lampe', -4.55, -15.2, 2.6, 0, 6.6, 'lampe')
card('panneau', 3.1, -25.0, 1.4, 0, 3.4, 'panneau')
card('bus1', 9.4, -32.8, 6.2, 0, 3.5, 'bus1')
card('bus2', 20.8, -52.0, 3.8, 0, 3.4, 'bus2')
POT = [(2.3, -26.0), (6.6, -32.8)]
wall('poteaux', (1.2, -24.3), (7.6, -34.4), 0, 3.7, kind='fg', mask='poteaux', fb='none')
for pts, nm in ((RAIL, 'rampe'), (RAIL2, 'rampe2')):
    for i, (a, b) in enumerate(zip(pts[:-1], pts[1:])):
        wall(f'{nm}{i}', a, b, 0, 1.3, kind='fg', mask='rampe', fb='none')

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
ASPH = np.array([58, 58, 68], np.float32); TILE = np.array([96, 94, 104], np.float32); HEDGE = np.array([40, 58, 40], np.float32)
def fb_ground(P):
    x, z = P[..., 0], P[..., 2]
    n = vnoise(x, z, .9) * .6 + vnoise(x, z, .23) * .4
    asph = ASPH[None] * (.82 + .36 * n[..., None])
    bx, bz = x / .45, z / .45
    mort = (np.minimum(bx % 1, 1 - bx % 1) < .05) | (np.minimum(bz % 1, 1 - bz % 1) < .05)
    sh = .85 + .3 * rng_tab[np.floor(bx).astype(int) % 64, np.floor(bz).astype(int) % 64]
    tile = TILE[None] * sh[..., None]; tile = np.where(mort[..., None], tile * .7, tile)
    hedge = HEDGE[None] * (.7 + .6 * n[..., None])
    return np.where((x > XR0)[..., None], asph, tile)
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
    return s['O'] + A[..., None] * s['U'] + B[..., None] * s['V'] + s.get('src', 0)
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
DENS_SCALE = 0.7
def visfrac(s, n=9):
    P = texel_grid(s, n, n).reshape(-1, 3)
    u, v, z = project(P)
    inside = (z > .1) & (u >= 0) & (u < IW - 1) & (v >= 0) & (v < IH - 1)
    ui = np.clip((u / DSTEP).astype(int), 0, depth_bg.shape[1] - 1); vi = np.clip((v / DSTEP).astype(int), 0, depth_bg.shape[0] - 1)
    if s['kind'] == 'fg' or s['name'] == 'ciel': return inside.mean()
    return (inside & (z <= depth_bg[vi, ui] * 1.015 + .08)).mean()
cells = []
for s in surfs:
    if s['kind'] == 'fg' and not s['tile']: cells.append(s); continue
    cen = s['O'] + s['U'] / 2 + s['V'] / 2
    far = np.linalg.norm(cen - C) > 90
    L = 6. if (s['tile'] or not far) else 48.
    nu = max(1, math.ceil(np.linalg.norm(s['U']) / L - 1e-6)); nv = max(1, math.ceil(np.linalg.norm(s['V']) / L - 1e-6))
    if s['kind'] == 'fg': nv = 1
    if s['name'] == 'ciel': nu, nv = 6, 3
    for i in range(nu):
        for j in range(nv):
            c = dict(s); c['O'] = s['O'] + s['U'] * i / nu + s['V'] * j / nv; c['U'] = s['U'] / nu; c['V'] = s['V'] / nv
            c['name'] = f"{s['name']}#{i}_{j}"; c['base'] = s; c['ij'] = (i, j)
            cells.append(c)
for c in cells:
    c['proc'] = (c['kind'] == 'bg' or (c['kind'] == 'fg' and 'base' in c)) and visfrac(c) == 0 and visfrac(c, 25) == 0
# reprise en boucle : chaque cellule pointe vers la cellule bien vue de même rang, décalée d'un multiple de la période
def zrange(c):
    zz = [c['O'][2], (c['O'] + c['U'])[2], (c['O'] + c['V'])[2], (c['O'] + c['U'] + c['V'])[2]]
    return max(zz), min(zz)
lut = {}
for c in cells:
    if c.get('base') is not None and c['base']['tile']:
        b = c['base']; ax = 'U' if abs(b['U'][2]) > abs(b['V'][2]) else 'V'
        c['ax_other'] = c['ij'][1] if ax == 'U' else c['ij'][0]
        lut[(b['name'], c['ax_other'], round(zrange(c)[0], 2))] = c
for c in cells:
    c['srccell'] = None
    if c.get('base') is None or not c['base']['tile']: continue
    P_, zA, zB = c['base']['tile']; zt = zrange(c)[0]
    k = math.ceil((zB + 6 - 1e-6 - zt) / P_); zt2 = zt + k * P_
    sc = lut.get((c['base']['name'], c['ax_other'], round(zt2, 2)))
    if sc is not None and sc is not c and not sc['proc']: c['srccell'] = sc
# parvis hors image : dalles reprises d'un bloc bien vu du parvis
_src = [c for c in cells if c.get('base') is not None and c['base']['name'] == 'parvis' and not c['proc']
        and -9 < (c['O'] + c['U'] / 2)[0] < 0 and -26 < (c['O'] + c['V'] / 2)[2] < -12]
_si = sorted(set(c['ij'][0] for c in _src)); _sj = sorted(set(c['ij'][1] for c in _src))
_sm = {c['ij']: c for c in _src}
print('bloc source parvis', _si, _sj)
for c in cells:
    if c.get('base') is not None and c['base']['name'] == 'parvis' and c['proc'] and c['srccell'] is None:
        k = (_si[c['ij'][0] % len(_si)], _sj[c['ij'][1] % len(_sj)])
        if k in _sm: c['srccell'] = _sm[k]
for c in cells: c['tonly'] = c['proc'] and c['srccell'] is not None
surfs_all = surfs
surfs = [c for c in cells if not c['proc'] or c['tonly']]
procs = [c for c in cells if c['proc'] and not c['tonly'] and c['kind'] == 'bg']
print('repris en boucle', sum(c['tonly'] for c in cells), 'avec source', sum(c['srccell'] is not None for c in cells))
print('cells', len(cells), 'baked', len(surfs), 'procedural', len(procs))
for s in surfs:
    if s['tonly']: s['wpx'] = s['hpx'] = 0; continue
    du, dv = choose_density(s)
    wpx = int(np.clip(math.ceil(np.linalg.norm(s['U']) * du * DENS_SCALE), 4, 2048))
    hpx = int(np.clip(math.ceil(np.linalg.norm(s['V']) * dv * DENS_SCALE), 4, 2048))
    s['wpx'], s['hpx'] = wpx, hpx
surfs_t = [s for s in surfs if s['tonly']]; surfs = [s for s in surfs if not s['tonly']]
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
nbg = pack(bg, PAGE); nfg = pack(fg, 4096); nct = pack(ct, 4096)
print('pages bg', nbg, 'fg', nfg, 'cut', nct)
pages = [np.zeros((PAGE, PAGE, 3), np.uint8) for _ in range(nbg)]
fgpages = [np.zeros((4096, 4096, 4), np.uint8) for _ in range(nfg)]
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
        col = sample(cleanbg if s['img'] == 'bg' else clean, np.clip(u, 0, IW - 1), np.clip(v, 0, IH - 1))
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
    Image.fromarray(pg).save(OUT + f'page{i}.jpg', quality=84)
for i, pg in enumerate(fgpages):
    Image.fromarray(pg).save(OUT + f'fg{i}.webp', quality=90, method=4)
for i, pg in enumerate(ctpages):
    Image.fromarray(pg).save(OUT + f'cut{i}.webp', quality=85, method=4)
# ---------------------------------------------------------------- géométrie
verts = {}
for s in surfs_t:
    s['page'] = s['srccell']['page']; s['px'] = s['py'] = 0
for s in surfs + surfs_t:
    key = (s['kind'], s['page'])
    O, U, V = s['O'], s['U'], s['V']
    ps = {'bg': PAGE, 'fg': 4096, 'cut': 4096}[s['kind']]
    u0, v0 = s['px'] / ps, s['py'] / ps; u1, v1 = (s['px'] + s['wpx']) / ps, (s['py'] + s['hpx']) / ps
    t = s['srccell'] if s['srccell'] is not None else s
    a0, b0 = t['px'] / ps, t['py'] / ps; a1, b1 = (t['px'] + t['wpx']) / ps, (t['py'] + t['hpx']) / ps
    if s['tonly']: u0, v0, u1, v1 = a0, b0, a1, b1
    corners = [(O, u0, v0, a0, b0), (O + U, u1, v0, a1, b0), (O + U + V, u1, v1, a1, b1), (O + V, u0, v1, a0, b1)]
    tri = [corners[i] for i in (0, 1, 2, 0, 2, 3)]
    gname = f"far{s['page']}" if s['name'].startswith('ciel') else f"{s['kind']}{'swap' if s.get('swap') else ''}{s['page']}"
    lst = verts.setdefault(gname, [])
    for p, uu, vv, u2, v2 in tri:
        lst += [round(float(p[0]), 3), round(float(p[1]), 3), round(float(p[2]), 3), round(uu, 6), round(vv, 6), round(u2, 6), round(v2, 6)]
PK = {'none': 6, 'ground': 1, 'facade0': 2, 'facade1': 3, 'facade2': 4, 'facade3': 5, 'steel': 6, 'sky': 7}
lst = verts.setdefault('proc', [])
for s in procs:
    O, U, V = s['O'], s['U'], s['V']; b = s['base']; t = b['U'] / np.linalg.norm(b['U'])
    k = PK[s['fb']]
    corners = [O, O + U, O + U + V, O + V]
    for i in (0, 1, 2, 0, 2, 3):
        p = corners[i]; ua = float((p - b['O']) @ t)
        lst += [round(float(p[0]), 3), round(float(p[1]), 3), round(float(p[2]), 3), round(ua, 3), k + (.5 if s['cut'] else 0), 0, 0]
lst = verts['proc']
# collisions : le parvis, la voie des taxis ; façade, bacs, lampadaire, rambarde, abri bus et taxis arrêtés bloquent
boxes = [(b[0], b[3], b[1], b[2]) for b in BACS] + [(3.85, -17.4, 5.55, -13.0), (3.85, -10.5, 5.55, -6.1)]
def ray_line(u, P0, P1):
    d = np.array([(u - CX) / F, -1.]); e = np.array(P1) - np.array(P0)
    M = np.array([[d[0], -e[0]], [d[1], -e[1]]]); s_, t_ = np.linalg.solve(M, np.array(P0))
    return np.array(P0) + e * t_
pots = [ray_line(u, (1.2, -24.3), (7.6, -34.4)) for u in (1010, 1137, 1231)]
circles = [(-4.55, -15.2, .25), (3.1, -25.0, .35)] + [(round(float(p[0]), 2), round(float(p[1]), 2), .25) for p in pots]
segs = [[*a, *b] for pts in (RAIL, RAIL2) for a, b in zip(pts[:-1], pts[1:])]
segs += [[*FAC(-14).tolist(), *FAC(76).tolist()]]
for nm in ('bus1', 'bus2'):
    sf = [x for x in surfs_all if x['name'] == nm][0]; a = sf['O']; b = sf['O'] + sf['U']
    segs.append([float(a[0]), float(a[2]), float(b[0]), float(b[2])])
segs = [[round(float(v), 3) for v in sg] for sg in segs]
def car(x, z, a, paint, speed):
    return dict(x=x, z=z, a=a, paint=paint, v=speed)
# file de taxis arrêtés devant la gare
cars = [car(4.7, -15.2, 0, 0, 0.), car(4.7, -8.3, 0, 0, 0.)]
def walker(x, z, dx, dz, ln, var):
    n = math.hypot(dx, dz); return [x, z, dx / n, dz / n, ln, var, 0.]
walkers = [walker(-1.2, -9, -.1, -1, 24, 3), walker(-2.6, -13, -.25, -1, 20, 11), walker(-0.6, -20, .05, -1, 18, 5), walker(-3.6, -26, -.4, -1, 9, 22),
           walker(-0.2, -14, -.05, -1, 26, 8), walker(-5.0, -27, .3, -1, 10, 14), walker(-1.9, -31, 0, -1, 9, 31), walker(-8.5, -29, 1, -.15, 9, 7),
           walker(-2.2, -7, -.2, -1, 22, 17), walker(2.0, -28.5, .84, -.54, 5, 26), walker(-9.5, -25, .35, -1, 8, 2), walker(-4.2, -18, .1, -1, 12, 19)]
YE = -float(YAWR); DIST = 5.0
hero = [round(DIST * math.sin(YE), 3), round(-DIST * math.cos(YE), 3)]
meta = dict(stride=7, refcam=[0., float(C[1]), 0.], road=[XR0, 60, -999, -999], cars=cars, carwrap=[-200, 30], walkers=walkers,
            camera=dict(F=F / CY, pitch=float(math.atan((CY - HOR) / F)), yaw=YE, height=float(C[1]), hero=hero, dist=DIST),
            boxes=boxes, circles=circles, segs=segs, bounds=[-14, -60, 16, 12],
            pages=nbg, fgpages=nfg, groups=list(verts.keys()))
import base64
imgs = {}
for i in range(nbg): imgs[f'bg{i}'] = 'data:image/jpeg;base64,' + base64.b64encode(open(OUT + f'page{i}.jpg', 'rb').read()).decode()
for i in range(nfg): imgs[f'fg{i}'] = 'data:image/webp;base64,' + base64.b64encode(open(OUT + f'fg{i}.webp', 'rb').read()).decode()
for i in range(nct): imgs[f'cut{i}'] = 'data:image/webp;base64,' + base64.b64encode(open(OUT + f'cut{i}.webp', 'rb').read()).decode()
json.dump(dict(meta=meta, verts=verts, images=imgs), open(OUT + 'gare.json', 'w'), separators=(',', ':'))
print('ok', {k: len(v) // 7 for k, v in verts.items()}, os.path.getsize(OUT + 'gare.json') // 1024, 'Ko')
