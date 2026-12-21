"""Passerelle de la planche : scène 3D construite d'après l'image (vue « passerelle » du carnet, tour de Tokyo au fond),
texturée par projection depuis la caméra de référence. Même chaîne que le carrefour (../carrefour/build.py).
Sortie : assets/passerelle.json."""
import numpy as np, json, math, cv2, sys
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter
sys.path.insert(0, '/home/user/work/pass/py')
from cam import R, C, F, CX, CY, W as WV, H as HV, HOR, VPX, yaw as YAWR, ground as gnd
WK = '/home/user/work/pass/'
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
props = dict(railL=st['railL'], railR=st['railR'], arbresBout=st['treeL'], arbresD=st['treeR'], arbresD2=st['treeR2'], lampe=st['lamp1'])
_d = np.abs(orig.astype(int) - cleanbg.astype(int)).sum(-1) > 40
for k in ('arbresBout', 'arbresD', 'arbresD2', 'lampe'): props[k] &= _d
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

# Plan (mètres) : caméra de référence en (0, 1.62, 0) sur le tablier de la passerelle (y = 0), passerelle le long de -Z,
# avenue en contrebas (y = -5.5) à droite, tour de Tokyo au fond.
XL, XRP = -3.0, 0.85     # garde-corps gauche, parapet droit
YR = -5.5                # chaussée
XR0, XR1 = 1.0, 26.0     # chaussée
XBD = 30.0               # immeubles de droite
XBG = -7.5               # immeubles de gauche
ZEND = -400.
Z0, Z1 = 12, -96
ground('tablier', XL, Z0, -1.0, Z1, fb='ground', tile=(12, -6, -18))
ground('tablierb', -1.0, Z0, XRP, Z1, fb='ground', tile=(12, -6, -18))
ground('route', XR0, 24, XR1, -252, y=YR, fb='ground', img='bg', tile=(24, -24, -48))
ground('trottD', XR1, 24, XBD, -252, y=YR, fb='ground', img='bg', tile=(24, -24, -48))
ground('rueG', XBG, 24, XL, -252, y=-6, fb='ground', img='bg')
wall('flanc', (XRP, Z0), (XRP, Z1), YR, 0, fb='steel', img='bg')
wall('immeublesG', (XBG, 24), (XBG, -252), -6, 54, fb='facade0', cut=True, tile=(24, -6, -30))
wall('immeublesD', (XBD, 24), (XBD, -252), YR, 66, fb='facade3', cut=True, img='bg', tile=(36, -36, -72))
wall('fond', (XBG - 40, ZEND), (XBD + 40, ZEND), -6, 160, fb='facade2', cut=True, maxd=24, img='bg')
wall('finS', (XBG, 24), (XBD, 24), YR, 30, fb='facade3')
quad('ciel', [-1500, -150, -2500], [3000, 0, 0], [0, 1500, 0], fb='sky', maxd=1.4, img='bg')

# Accessoires détourés (calque d'origine)
def card(name, cx, cz, w, y0, y1, mask, facing=None, **k):
    d = np.array([cx - C[0], cz - C[2]]); d /= np.linalg.norm(d)
    t = np.array([-d[1], d[0]]) if facing is None else np.array(facing)
    a = (cx - t[0] * w / 2, cz - t[1] * w / 2); b = (cx + t[0] * w / 2, cz + t[1] * w / 2)
    wall(name, a, b, y0, y1, kind='fg', mask=mask, fb='none', **k)
wall('gardecorpsG', (XL, Z0), (XL, Z1), 0, 1.3, kind='fg', mask='railL', fb='none', tile=(12, -6, -18), swap=True)
wall('parapet', (XRP, Z0), (XRP, Z1), 0, 1.45, kind='fg', mask='railR', fb='none', tile=(12, -6, -18), swap=True)
card('lampe', -0.1, -24.3, 5.0, 0, 9.5, 'lampe')
wall('arbresBout', (-16, -64), (9, -64), -6, 10, kind='fg', mask='arbresBout', fb='none')
wall('arbresD', (10.5, -30), (10.5, -150), YR, 9, kind='fg', mask='arbresD', fb='none')
wall('arbresD2', (27.5, -40), (27.5, -150), YR, 9, kind='fg', mask='arbresD2', fb='none')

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
    return np.where((P[..., 1] < -1)[..., None] & ((x > XR0) & (x < XR1))[..., None], asph, tile)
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
DENS_SCALE = 0.76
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
def pbox(x0, x1, y0, y1, z0, z1, k, faces='nsewt'):
    P = lambda x, y, z: [x, y, z]
    F_ = {'w': [P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0)], 'e': [P(x1, y0, z0), P(x1, y0, z1), P(x1, y1, z1), P(x1, y1, z0)],
          'n': [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], 's': [P(x0, y0, z0), P(x1, y0, z0), P(x1, y1, z0), P(x0, y1, z0)],
          't': [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)]}
    for f in faces:
        q = F_[f]
        for i in (0, 1, 2, 0, 2, 3):
            p = q[i]; ua = p[2] if f in 'we' else p[0]
            lst.extend([round(p[0], 3), round(p[1], 3), round(p[2], 3), round(ua, 3), k, 0, 0])
for zz in np.arange(Z0, Z1 - .1, -2.0):
    pbox(XL - .03, XL + .03, 0, 1.2, zz - .03, zz + .03, 8)
for (ya, yb) in [(1.14, 1.2), (.6, .65), (.08, .12)]:
    for za in range(Z0, Z1, -12):
        pbox(XL - .025, XL + .025, ya, yb, za - 12, za, 8, 'wet')
# parapet droit : barreaux verticaux et grosse main courante (on voit l'avenue entre les barreaux)
for zz in np.arange(Z0, Z1 - .1, -.22):
    pbox(XRP + .08, XRP + .12, .12, 1.0, zz - .02, zz + .02, 10, 'w')
for za in range(Z0, Z1, -12):
    pbox(XRP, XRP + .2, 0, .12, za - 12, za, 10, 'wt')
    pbox(XRP - .02, XRP + .26, 1.0, 1.12, za - 12, za, 10, 'wte')
# collisions : la passerelle seule est praticable
boxes = [(-60, -400, XL + .1, 60), (XRP - .05, -400, 60, 60)]
circles = [(-0.69, -24.0, .2)]
segs = []
def car(x, z, a, paint, speed):
    return dict(x=x, z=z, a=a, paint=paint, v=speed)
# avenue en contrebas, circulation à gauche : vers le nord (−Z) file x≈9, vers le sud file x≈18
cars = [car(18.0, -28.5, math.pi, 1, 7.0), car(15.0, -37, math.pi, 3, 6.5), car(21.0, -50, math.pi, 1, 6.0), car(9.5, -60, 0, 3, 7.5),
        car(12.5, -78, 0, 2, 7.0), car(18.0, -95, math.pi, 0, 6.5), car(9.5, -20, 0, 0, 7.0), car(12.5, -130, 0, 3, 6.5), car(21.0, -140, math.pi, 3, 6.0)]
def walker(x, z, dz, ln, var):
    return [x, z, 0., dz, ln, var, 0.]
walkers = [walker(-1.47, -7.4, -1, 30, 3), walker(-1.8, -14, -1, 30, 11), walker(-1.2, -14, -1, 28, 5), walker(-1.0, -22, -1, 30, 22),
           walker(-0.3, -28, 1, 26, 8), walker(-2.2, -30, 1, 30, 14), walker(0.1, -36, 1, 40, 31), walker(-2.4, -44, -1, 40, 7)]
YE = -float(YAWR); DIST = 5.0
hero = [round(DIST * math.sin(YE), 3), round(-DIST * math.cos(YE), 3)]
meta = dict(stride=7, refcam=[0., float(C[1]), 0.], road=[XR0, XR1, -999, -999], cars=cars, carwrap=[-200, 30], carlift=YR, walkers=walkers,
            camera=dict(F=F / CY, pitch=float(math.atan((CY - HOR) / F)), yaw=YE, height=float(C[1]), hero=hero, dist=DIST),
            boxes=boxes, circles=circles, segs=segs, bounds=[-2.9, -42, 0.8, 10],
            pages=nbg, fgpages=nfg, groups=list(verts.keys()))
import base64
imgs = {}
for i in range(nbg): imgs[f'bg{i}'] = 'data:image/jpeg;base64,' + base64.b64encode(open(OUT + f'page{i}.jpg', 'rb').read()).decode()
for i in range(nfg): imgs[f'fg{i}'] = 'data:image/webp;base64,' + base64.b64encode(open(OUT + f'fg{i}.webp', 'rb').read()).decode()
for i in range(nct): imgs[f'cut{i}'] = 'data:image/webp;base64,' + base64.b64encode(open(OUT + f'cut{i}.webp', 'rb').read()).decode()
json.dump(dict(meta=meta, verts=verts, images=imgs), open(OUT + 'passerelle.json', 'w'), separators=(',', ':'))
print('ok', {k: len(v) // 7 for k, v in verts.items()}, os.path.getsize(OUT + 'passerelle.json') // 1024, 'Ko')
