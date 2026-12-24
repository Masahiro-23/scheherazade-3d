"""Prépare les peintures de Hakim pour le jeu : quatre façades (agrandies 3 fois) et la rue de son illustration, déroulée vue de dessus.
python3 facades.py facades-x3.png illustration.jpg dossier_art   -> Tokyo-facades.png, facades.json, Tokyo-asphalte.png"""
import sys, json, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.ndimage import map_coordinates, gaussian_filter
fac, illu, out = sys.argv[1:4]; K = 3; N = 4096
im = Image.open(fac).convert('RGB'); d = ImageDraw.Draw(im)
# Le bandeau peint portait une vraie marque : on le repeint en « NANA MART », enseigne inventée
def band(x0, y0, x1, y1, text=None):
    x0, y0, x1, y1 = [int(v*K) for v in (x0, y0, x1, y1)]; h = y1-y0
    for y in range(h):
        t = y/h; c = (250, 246, 236) if t < .14 or .8 < t < .88 else (255, 196, 84) if t >= .88 else tuple(int(a+(b-a)*t) for a, b in zip((128, 104, 206), (92, 66, 168))); d.line((x0, y0+y, x1, y0+y), fill=c)
    if text:
        f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', int(h*.4)); w = d.textlength(text, font=f); m = (x0+x1)/2; d.rounded_rectangle((m-w/2-24, y0+4, m+w/2+24, y1-4), 14, fill=(252, 248, 238)); d.text((m, (y0+y1)/2), text, font=f, fill=(84, 58, 160), anchor='mm')
for a, b in ((636, 747), (750, 889), (993, 1149), (1152, 1249)): band(a, 344, b, 402)
band(892, 344, 990, 402); band(840, 344, 1042, 402, 'NANA MART')
A = np.asarray(im, np.float32)
# ce qui éclaire : vitres, vitrines, enseignes (le reste ne brille pas)
lit = [(152, 32, 492, 145), (152, 202, 492, 312), (143, 331, 566, 396), (148, 425, 548, 612), (38, 436, 114, 526), (538, 515, 582, 600), (775, 36, 1215, 145), (775, 204, 1215, 314), (633, 342, 1252, 404), (674, 412, 1226, 612),
       (128, 655, 566, 768), (128, 822, 566, 932), (235, 955, 400, 1008), (60, 1028, 590, 1240), (748, 655, 1158, 768), (748, 826, 1158, 934), (640, 957, 1240, 1008), (728, 1058, 1196, 1240), (1186, 706, 1240, 920), (646, 1028, 668, 1066)]
m = Image.new('L', im.size, 0); md = ImageDraw.Draw(m); [md.rectangle([v*K for v in r], fill=255) for r in lit]; V = A.max(2)/255; warm = np.clip((V-.42)/.4, 0, 1); em = np.asarray(m, np.float32)/255*warm*warm*(3-2*warm)
page = np.zeros((N, N, 4), np.uint8); H, W, _ = A.shape; A *= (1.03, 1.03, .9); page[:H, :W, :3] = np.clip(A, 0, 255);   # gris plus neutres, comme dans la vidéo
page[:H, :W, 3] = em*255
# ---------------------------------------------------------------- la rue déroulée
src = np.asarray(Image.open(illu).convert('RGB'), np.float32); F, VX, HZ, EYE = 1847, 1457, 591, 1.544
def floor(x0, x1, z0, z1, s):
    X, Z = np.meshgrid(np.arange(x0, x1, 1/s), np.arange(z1, z0, -1/s)); return np.stack([map_coordinates(src[..., k], [HZ+F*EYE/Z, VX+F*X/Z], order=1, mode='nearest') for k in range(3)], 2)
px = lambda a, b, c, e: (-6+a/110, -6+c/110, 16-e/110, 16-b/110)      # pixels de la vue de dessus à 110 px/m
R = {}; cx, cy = W+8, 8
def put(name, a, em=0):
    global cy
    h, w = a.shape[:2]; assert cx+w <= N and cy+h <= N, (name, cy, w, h); page[cy:cy+h, cx:cx+w, :3] = np.clip(a, 0, 255); page[cy:cy+h, cx:cx+w, 3] = em; R[name] = [(cx+2)/N, 1-(cy+h-2)/N, (cx+w-2)/N, 1-(cy+2)/N]; cy += h+8
norm = lambda a, c, s=40, g=1: (a/np.maximum(np.stack([gaussian_filter(a[..., k], s) for k in range(3)], 2), 1)-1)*g*np.array(c)+np.array(c)
for i, b in enumerate(((494, 1034, 533, 1236), (424, 1036, 457, 1238), (711, 1030, 750, 1232), (855, 1034, 893, 1236), (725, 390, 760, 556))): put(f'bande{i}', norm(floor(*px(*b), 210), (172, 168, 164), 90))
put('bouche', norm(floor(*px(190, 744, 264, 800), 220), (120, 104, 92), 80)); put('grille', norm(floor(*px(366, 1262, 400, 1318), 240), (84, 82, 84), 80)); put('podo', norm(floor(*px(270, 1070, 328, 1150), 200), (196, 158, 74), 60))
for k in range(4):                                                         # morceaux de la planche
    X, Y = (k % 2)*627, (k//2)*627; f0, f1, g = [(0, 164, 322), (0, 167, 334), (0, 168, 322), (0, 168, 322)][k]; w = 1254 if k % 2 else 626
    for n, (a, b) in dict(a=(f0+2, f1), b=(f1, g), r=(g, 626)).items(): R[f'q{k}{n}'] = [(X+1)*K/N, 1-(Y+b)*K/N, (min(X+626, 1253))*K/N, 1-(Y+a)*K/N]
crop = lambda n, x0, y0, x1, y1: R.__setitem__(n, [x0*K/N, 1-y1*K/N, x1*K/N, 1-y0*K/N])
crop('mur0', 572, 640, 610, 925); crop('mur1', 634, 8, 666, 165); crop('mur2', 86, 640, 118, 700); crop('clim', 70, 73, 136, 126); crop('distrib', 32, 430, 134, 618); crop('lampion', 194, 433, 235, 488); crop('menu', 534, 512, 584, 604); crop('livre_v', 1183, 703, 1243, 923); crop('poubelle', 1168, 538, 1226, 620); crop('bois', 512, 6, 618, 318); crop('auvent', 150, 403, 560, 414); crop('sombre', 580, 700, 600, 740)
Image.fromarray(page).save(os.path.join(out, 'Tokyo-facades.png')); json.dump({k: [round(x, 5) for x in v] for k, v in R.items()}, open(os.path.join(out, 'facades.json'), 'w'))
# ---------------------------------------------------------------- goudron répétable, recousu à partir de morceaux propres du dessin
S = 200; pools = [norm(floor(*px(*b), S), (92, 90, 98), 60, .7) for b in ((770, 905, 960, 1020), (800, 605, 1000, 690), (690, 1245, 790, 1310), (380, 600, 480, 690))]; pools = [p*.12+p.mean(2, keepdims=True)*np.array((1.0, 1.0, .99))*.86 for p in pools]
q = np.random.default_rng(4); n = 1024; P = 84; O = 38; acc = np.zeros((n, n, 3)); wt = np.zeros((n, n, 1)); r = np.linspace(0, 1, O); win = np.concatenate([r, np.ones(P-2*O), r[::-1]]); win = np.outer(win, win)[..., None]+1e-3
for y in range(0, n, P-O):
    for x in range(0, n, P-O):
        c = pools[q.integers(len(pools))]; a, b = q.integers(0, c.shape[0]-P), q.integers(0, c.shape[1]-P); t = c[a:a+P, b:b+P]; t = t[:, ::-1] if q.random() < .5 else t; yy, xx = (np.arange(P)+y) % n, (np.arange(P)+x) % n; acc[np.ix_(yy, xx)] += t*win; wt[np.ix_(yy, xx)] += win
t = acc/wt; g = q.normal(0, 1, (n, n)); g = gaussian_filter(g, .8, mode='wrap'); t = t+g[..., None]/g.std()*4; big = gaussian_filter(q.normal(0, 1, (n, n)), 60, mode='wrap'); t *= 1+big[..., None]/big.std()*.05
im = Image.fromarray(np.clip(t, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im); rr = random.Random(5)
for _ in range(5):
    x, y, a = rr.randrange(n), rr.randrange(n), rr.uniform(0, 6)
    for _ in range(60):
        a += rr.uniform(-.5, .5); X, Y = x+np.cos(a)*7, y+np.sin(a)*7; [d.line((x+i, y+j, X+i, Y+j), fill=(58, 56, 62), width=2) for i in (-n, 0, n) for j in (-n, 0, n)]; x, y = X, Y
im.save(os.path.join(out, 'Tokyo-asphalte.png'))
