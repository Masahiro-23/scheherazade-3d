"""3e étape : reporte la planche dessinée sur le modèle. python3 peindre.py dossier_travail sortie.png
Le modèle est retourné (gauche/droite) : de dos, la sacoche tombe à droite et l'écharpe à gauche, comme dans la vidéo."""
import sys, numpy as np, cv2
from scipy.ndimage import gaussian_filter as gf, map_coordinates, binary_erosion, distance_transform_edt
d, out = sys.argv[1:3]; S, N, ZC = 700, 1400, .9
z = np.load(d+'/texels.npz'); ok = z['ok']; P = z['pos'][ok].copy(); Q = z['nrm'][ok].copy(); C = np.clip(z['col'][ok], 0, 1); P[:, 0] *= -1; Q[:, 0] *= -1; Q /= np.linalg.norm(Q, axis=1, keepdims=True)+1e-9
rd = lambda n: cv2.imread(f'{d}/{n}.png', cv2.IMREAD_UNCHANGED).astype(np.float32); flip = lambda a: a[:, ::-1].copy()
srgb = lambda c: np.where(c <= .0031308, 12.92*c, 1.055*np.maximum(c, 1e-9)**(1/2.4)-.055)
base = srgb(C)*255; base = 255*(base/255)**.86
def align(raw, sheet, k=1.):
    """petit décalage entre le modèle rendu et le dessin (les deux sont déjà à la même échelle)"""
    g = lambda a: cv2.GaussianBlur((a[..., :3].mean(2)*a[..., 3]/255+(255-a[..., 3])*.5), (0, 0), 3).astype(np.uint8)
    f = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); f.setFinestScale(2); w = f.calc(g(raw), g(sheet), None); m = raw[..., 3] > 128; n = gf(m.astype(np.float32), 14)+1e-3
    w = np.stack([gf(np.clip(w[..., i], -26, 26)*m, 14)/n for i in (0, 1)], 2)*k; return w
VIEWS = dict(front=(flip(rd('brut-front')), flip(rd('cale-front')), (0, -1), (1, 0)), back=(flip(rd('brut-back')), rd('cale-back'), (0, 1), (-1, 0)),
             right=(flip(rd('brut-side')), flip(rd('cale-side')), (-1, 0), (0, -1)), left=(rd('brut-side'), rd('cale-side'), (1, 0), (0, 1)))
acc = np.zeros_like(P); wt = np.zeros(len(P))
for n, (raw, sh, v, r) in VIEWS.items():
    u = N/2+(P[:, 0]*r[0]+P[:, 1]*r[1])*S; w = N/2-(P[:, 2]-ZC)*S; dep = P[:, 0]*v[0]+P[:, 1]*v[1]; face = Q[:, 0]*v[0]+Q[:, 1]*v[1]
    ui, wi = np.clip(u.astype(int), 0, N-1), np.clip(w.astype(int), 0, N-1); D = np.full((N, N), -9., np.float32); np.maximum.at(D, (wi, ui), dep); D = cv2.dilate(D, np.ones((3, 3))); seen = dep > D[wi, ui]-.02
    fl = align(raw, sh, .8 if n in ('front', 'back') else .7); x, y = u+fl[wi, ui, 0], w+fl[wi, ui, 1]
    A = cv2.erode(sh[..., 3], np.ones((9, 9))); smp = lambda im: map_coordinates(im, [y, x], order=1, mode='nearest')[:, None]
    col = np.concatenate([smp(sh[..., i].copy()) for i in range(3)], 1)[:, ::-1]; a = smp(A)[:, 0]/255; k = np.clip(face, 0, 1)**4*seen*(a > .95)
    if n in ('right', 'left'): k *= .6; k *= np.where(P[:, 2] > 1.47, 1, 1)
    if n == 'left': k *= ~((P[:, 2] > .78) & (P[:, 2] < 1.47) & (P[:, 0] < .27))      # de ce côté, ni sacoche ni sangle
    if n == 'right': k *= ~((P[:, 2] > .78) & (P[:, 2] < 1.47) & (P[:, 1] < -.03))
    cream, blue = (base[:, 0] > base[:, 2]+8) & (base.mean(1) > 120), (col[:, 2] > col[:, 0]+15); arm = (np.abs(P[:, 0]) > .215) & (P[:, 2] < 1.22)
    k = k*np.where(arm & cream & blue, 0, 1)*np.where(arm & ~cream & (base[:, 2] > base[:, 0]+15) & ~blue & (col.mean(1) > 150), 0, 1)*np.where(arm & cream & (P[:, 2] > .86) & (col[:, 0] > col[:, 2]+30) & (col.mean(1) < 150), 0, 1)      # ni le bleu ni la sacoche ne débordent sur les manches
    if n in ('right', 'left'):                                 # sous le bras, le dessin ne montre pas ce qu'il cache : la sacoche et la tunique gardent leur propre couleur
        flank = (P[:, 2] > .74) & (P[:, 2] < 1.2) & ~arm; sac = flank & (base[:, 0] > base[:, 2]+25) & (base.mean(1) < 125); toile = flank & (base[:, 2] > base[:, 0]+20)
        k = k*np.where(sac & ((col[:, 0] < col[:, 2]+25) | (col.mean(1) > 150)), 0, 1)*np.where(toile & (col[:, 2] < col[:, 0]+10), 0, 1)
    acc += col*k[:, None]; wt += k; print(n, 'vus', (k > .02).mean().round(3), 'décalage moyen', np.abs(fl[raw[..., 3] > 128]).mean().round(1))
# replis cachés que le modèle a laissés noirs : on y met la couleur du vêtement voisin, un peu assombrie
hid = (base.max(1) < 34) & (wt < .05) & (P[:, 2] > .62)
for k in range(3): base[hid, k] = np.where(P[hid, 2] > 1.09, (34, 48, 104)[k], np.where(np.abs(P[hid, 0]) > .2, (176, 160, 136)[k], (30, 40, 86)[k]))
low = (base.max(1) < 40) & (wt < .05) & (P[:, 2] > .3) & (P[:, 2] <= .62); base[low] = (46, 48, 60)      # haut du pantalon, caché sous la tunique au repos
f = .03; col = (acc+base*f)/(wt+f)[:, None]
# flanc droit : le bras le cache sur le dessin ; on y prolonge le cuir de la sacoche et le bleu de la tunique au lieu des restes de manche
side = (Q[:, 0] < -.35) & (P[:, 0] > -.262) & (P[:, 0] < -.1) & (np.abs(P[:, 1]) < .16); cuir = (col[:, 0] > col[:, 2]+22) & (col.mean(1) < 130)
h = side & (P[:, 2] > .775) & (P[:, 2] < 1.045) & ~cuir; col[h] = (112, 72, 46); h = side & (P[:, 2] > .64) & (P[:, 2] < .765) & (col[:, 0] > col[:, 2]-12) & (col.mean(1) < 125); col[h] = (38, 56, 118)
im = np.zeros(ok.shape+(3,), np.float32); im[ok] = col; i = distance_transform_edt(~ok, return_distances=False, return_indices=True); im = im[tuple(i)]; cv2.imwrite(out, np.clip(im[::-1, :, ::-1], 0, 255).astype(np.uint8))
