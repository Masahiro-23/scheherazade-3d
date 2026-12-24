"""Le quartier : carrefour, rue commerçante, passerelle à escaliers, viaduc, échoppe, sanctuaire, bar à sushis ouvert.
python3 construire_tokyo.py dossier_art sortie.blend      (mètres ; +Y = on avance, X = droite ; Unity : (x, z, y))"""
import bpy, bmesh, json, math, random, sys, os
from mathutils import Matrix, Vector as V
ART, OUT = sys.argv[1], sys.argv[2]
UV = json.load(open(os.path.join(ART, 'atlas.json'))); UF = json.load(open(os.path.join(ART, 'facades.json'))); R = random.Random(11)
bpy.ops.wm.read_factory_settings(use_empty=True)
groups, cols, cur = {}, [], ['Rue']            # zone -> matière -> liste de (sommets, uv)
OFF, GLOW = [0., 0.], [1.]                      # décalage de la zone en cours ; éclairage des vitres de la face (0 éteint, 1 allumé)
def face(pts, uvs, mat='atlas', glow=None): groups.setdefault(cur[0], {}).setdefault(mat, []).append(([(p[0]+OFF[0], p[1]+OFF[1], p[2]) for p in pts], uvs, GLOW[0] if glow is None else glow))
def fquad(n, o, r, u, part=(0, 0, 1, 1), glow=1.):
    """morceau des façades peintes"""
    a, b, c, d = UF[n]; w, h = c-a, d-b; o, r, u = V(o), V(r), V(u); face([o, o+r, o+r+u, o+u], [(a+w*part[0], b+h*part[1]), (a+w*part[2], b+h*part[1]), (a+w*part[2], b+h*part[3]), (a+w*part[0], b+h*part[3])], 'facades', glow)
def rect(n, m=(0, 0, 1, 1)):
    a, b, c, d = UV[n]; w, h = c-a, d-b; return [(a+w*m[0], b+h*m[1]), (a+w*m[2], b+h*m[1]), (a+w*m[2], b+h*m[3]), (a+w*m[0], b+h*m[3])]
def sw(n, k=4): a, b, c, d = UV[n if n in UV else 'c_'+n]; return [((a+c)/2, (b+d)/2)]*k
def quad(n, o, r, u, part=(0, 0, 1, 1)):
    """image n posée en o, largeur r, hauteur u ; elle regarde vers r x u"""
    o, r, u = V(o), V(r), V(u); face([o, o+r, o+r+u, o+u], rect(n, part))
def flat(c, pts): face(pts, sw(c, len(pts)))
def ground(mat, pts, s): face(pts, [(p[0]/s, p[1]/s) for p in pts], mat)
def box(c, x0, x1, y0, y1, z0, z1, M=None, solid=False, skip=''):
    P = [V((x, y, z)) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    if M: P = [M @ p for p in P]
    for k, f in (('b', (0, 2, 3, 1)), ('t', (4, 5, 7, 6)), ('s', (0, 1, 5, 4)), ('n', (3, 2, 6, 7)), ('w', (2, 0, 4, 6)), ('e', (1, 3, 7, 5))):
        if k not in skip: flat(c, [P[i] for i in f])
    if solid: col(x0, x1, y0, y1, z0, z1, M)
def col(x0, x1, y0, y1, z0, z1, M=None): T = Matrix.Translation((*OFF, 0)); cols.append((x0, x1, y0, y1, z0, z1, T @ M if M else T))
def tube(c, pts, r, n=6, cap=True):
    pts = [V(p) for p in pts]; rings = []
    for i, p in enumerate(pts):
        d = (pts[min(i+1, len(pts)-1)]-pts[max(i-1, 0)]).normalized(); a = d.cross(V((0, 0, 1)) if abs(d.z) < .9 else V((1, 0, 0))).normalized(); b = d.cross(a)
        q = r[i] if isinstance(r, (list, tuple)) else r; rings.append([p+a*math.cos(2*math.pi*k/n)*q+b*math.sin(2*math.pi*k/n)*q for k in range(n)])
    for A, B in zip(rings, rings[1:]):
        for k in range(n): flat(c, [A[(k+1) % n], A[k], B[k], B[(k+1) % n]])
    if cap: flat(c, rings[0]); flat(c, rings[-1][::-1])
ROND = 0                                                      # nombre de côtés minimal des objets tournés, plus grand quand on les voit de près
def lathe(c, x, y, prof, n=12, tex=None):
    n = max(n, ROND)
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        for k in range(n):
            a, b = 2*math.pi*k/n, 2*math.pi*(k+1)/n; P = [(x+r0*math.cos(a), y+r0*math.sin(a), z0), (x+r0*math.cos(b), y+r0*math.sin(b), z0), (x+r1*math.cos(b), y+r1*math.sin(b), z1), (x+r1*math.cos(a), y+r1*math.sin(a), z1)]
            if tex:
                h0, h1 = prof[0][1], prof[-1][1]; s = (k % (n//2))/(n//2); t = s+2/n; v0, v1 = (z0-h0)/(h1-h0), (z1-h0)/(h1-h0); q = rect(tex, (s, v0, t, v1)); face(P, q)
            else: flat(c, P)
def lantern(tex, x, y, z, s=1.): lathe(None, x, y, [(.10*s, z-.27*s), (.19*s, z-.18*s), (.22*s, z), (.19*s, z+.18*s), (.10*s, z+.27*s)], 12, tex); lathe('noir', x, y, [(.0, z-.3*s), (.105*s, z-.3*s), (.105*s, z-.26*s)], 12); lathe('noir', x, y, [(.105*s, z+.26*s), (.105*s, z+.31*s), (0, z+.31*s)], 12); tube('cable', [(x, y, z+.3*s), (x, y, z+.55*s)], .008, 4)
def leaves(x, y, z, r, n, seed):
    q = random.Random(seed)
    for _ in range(int(n*2.4)):
        d = V((q.gauss(0, 1), q.gauss(0, 1), q.gauss(0, .7))).normalized(); p = V((x, y, z))+d*r*q.uniform(.55, 1); a = d.cross(V((q.random(), q.random(), 1))).normalized(); b = d.cross(a); s = q.uniform(.16, .3)*r*.42; a, b = a*s, b*s*.8; c = q.choice(['feuille', 'feuille2', 'feuille3'])
        flat(c, [p-a, p-b*.8-a*.2, p+a, p+b]); 

# ------------------------------------------------------------------ façades
# chaque boutique : façade peinte (0 ramen, 1 supérette, 2 café, 3 librairie), enseigne, rideau de porte
SHOPS = dict(ramen=(0, None, None), konbini=(1, None, None), cafe=(2, None, None), livres=(3, None, None), pharma=(1, 'h_drug', None), jeu=(1, 'h_game', None), yaki=(0, 'h_yaki', 'boisf'), udon=(0, 'h_udon', 'bleu'), soba=(2, 'h_soba', None), fleur=(2, 'h_flower', None), rideau=(3, 'h_cafe', None))
WIN = [((144, 26, 496, 148), (144, 196, 496, 316)), ((147, 30, 590, 150), (147, 198, 590, 318)), ((122, 24, 568, 145), (122, 190, 568, 311)), ((120, 22, 534, 146), (120, 191, 534, 313))]      # vitres, en pixels de la planche
CUT = [(0, 164, 322, 626), (0, 167, 334, 626), (0, 168, 322, 626), (0, 168, 322, 626)]; SIGN = [(142, 330, 568, 398), (5, 341, 626, 406), (20, 328, 612, 394), (10, 328, 618, 384)]
ACS = [(68, (72, 242), 66, 54), (75, (86, 258), 64, 52), (52, (78, 248), 66, 54), (60, (94, 248), 62, 52)]
def facade(o, r, length, floors, wall, shops=(), signs=0, seed=0, g=4.1, fh=2.75, detail=True):
    """o = coin bas gauche vu de la rue, r = direction. La façade regarde vers r x Z ; relief : vitres en retrait, balcons, climatiseurs, bandeaux, auvents."""
    q = random.Random(seed); o, r = V(o), V(r); n = r.cross(V((0, 0, 1))); up = V((0, 0, 1)); m = max(1, round(length/8)); w = length/m; M = Matrix([[r.x, -n.x, 0, o.x], [r.y, -n.y, 0, o.y], [0, 0, 1, o.z], [0, 0, 0, 1]])
    B = lambda c, a0, a1, d0, d1, z0, z1, **k: box(c, a0, a1, -d1, -d0, z0, z1, M, **k); shops = list(shops); fd = max(0, floors)
    P = lambda a, d, z: o+r*a+n*d+up*z
    def part(k, x0, y0, x1, y1, a0, z0, sx, sz, ytop, d=0., glow=1., n_=None):
        """rectangle de la planche k posé à sa place ; sx, sz = mètres par pixel"""
        X, Y = (k % 2)*627, (k//2)*627; U = lambda x, y: ((X+x)*3/4096, 1-(Y+y)*3/4096); face([P(a0+x0*sx, d, z0+(ytop-y1)*sz), P(a0+x1*sx, d, z0+(ytop-y1)*sz), P(a0+x1*sx, d, z0+(ytop-y0)*sz), P(a0+x0*sx, d, z0+(ytop-y0)*sz)], [U(x0, y1), U(x1, y1), U(x1, y0), U(x0, y0)], 'facades', glow)
    for i in range(m):
        a0 = i*w; sx = w/626; s = shops[i] if i < len(shops) else q.choice(['cafe', 'livres', 'soba', 'pharma']); k0 = q.randrange(4) if s in ('ouvert', 'mur') else SHOPS[s][0]
        for f in range(fd):
            k = k0; j = (f+i+seed) % 2; y0, y1 = CUT[k][j], CUT[k][j+1]; sz = fh/(y1-y0); z = g+f*fh; W0 = WIN[k][j]; glow = q.choice([1, .9, .55, .25, .12, .06]) if detail else q.choice([.8, .4, .15, .05]); xa, ya, xb, yb = W0
            for rc in ((0, y0, 626, ya), (0, yb, 626, y1), (0, ya, xa, yb), (xb, ya, 626, yb)): part(k, *rc, a0, z, sx, sz, y1)
            part(k, *W0, a0, z, sx, sz, y1, -.16 if detail else 0, glow)
            if detail:
                A, C, z0, z1 = a0+xa*sx, a0+xb*sx, z+(y1-yb)*sz, z+(y1-ya)*sz; [flat('noir', [P(x, 0, z0), P(x, -.16, z0), P(x, -.16, z1), P(x, 0, z1)][::e]) for x, e in ((A, 1), (C, -1))]; B('grisf', A-.06, C+.06, -.02, .1, z1-.02, z1+.05, skip='n')
                B('noir', A-.05, C+.05, 0, .42, z0+.0, z0+.07); B('noir', A-.05, C+.05, .38, .43, z0+.93, z0+.98)
                for x in [A-.03+(C-A+.06)*t/22 for t in range(23)]: tube('noir', [P(x, .405, z0+.07), P(x, .405, z0+.94)], .011, 3, False)
                x, ys, ww, hh = ACS[k]; yy = ys[j]; zz = z+(y1-yy-hh)*sz; aa = a0+x*sx; part(k, x, yy, x+ww, yy+hh, a0, z, sx, sz, y1, .34); B('gris', aa, aa+ww*sx, 0, .335, zz, zz+hh*sz, skip='sn')
        if s == 'ouvert': continue
        if s == 'mur': fquad('mur0', P(a0, 0, 0), r*w, up*g); continue
        k, sign, no = SHOPS[s]; y0, y1 = CUT[k][2:]; sz = g/(y1-y0); part(k, 0, y0, 626, y1, a0, 0, sx, sz, y1); xa, ya, xb, yb = SIGN[k]; A, C, z0, z1 = a0+xa*sx, a0+xb*sx, (y1-yb)*sz, (y1-ya)*sz
        B('grisf', A, C, 0, .255, z0, z1, skip='sn')
        if sign: quad(sign, P(A, .26, z0), r*(C-A), up*(z1-z0))
        else: part(k, xa, ya, xb, yb, a0, 0, sx, sz, y1, .26)
        if detail and k in (0, 3):                         # auvent en pente
            c = 'rougef' if k == 0 else 'bleu'; A, C = a0+(138 if k == 0 else 84)*sx, a0+(622 if k == 0 else 584)*sx; za, zb = z0-.02, z0-.42; T = [P(A, .1, za), P(C, .1, za), P(C, 1.0, zb), P(A, 1.0, zb)]; flat(c, [T[3], T[2], T[1], T[0]]); flat(c, T); lip = up*-.13; flat(c, [T[3]+lip, T[2]+lip, T[2], T[3]]); flat(c, [T[2]+lip, T[3]+lip, T[3], T[2]]); [tube('noir', [P(x, 1, zb), P(x, .02, zb-.12)], .015, 3, False) for x in (A+.1, C-.1)]
        if k == 0:
            zz = (y1-488)*sz
            for x in (214, 526): lantern('l_ramen', *P(a0+x*sx, .62, zz+.33), 1.05)
            if no: B(no, a0+266*sx, a0+466*sx, .1, .12, zz, zz+.78); quad(sign, P(a0+266*sx, .125, zz+.1), r*(200*sx), up*.55)
            elif detail: part(0, 266, 430, 466, 488, a0, 0, sx, sz, y1, .3)
            part(0, 30, 428, 136, 618, a0, 0, sx, sz, y1, .5); B('rougef', a0+30*sx, a0+136*sx, 0, .495, (y1-618)*sz, (y1-428)*sz, skip='s')
        if k == 1: part(1, 541, 536, 600, 620, a0, 0, sx, sz, y1, .42); B('gris', a0+541*sx, a0+600*sx, 0, .415, 6*sz, 90*sz, skip='s')
        if k == 3 and not sign: part(3, 556, 76, 618, 296, a0, g+1.2, sx, .0165, 296, .3)
    H = g+fd*fh; B('gris', -.08, length+.08, -.3, .16, H, H+.32); B('grisf', 0, length, -.25, .05, H+.32, H+.8)
    if detail: tube('gris', [P(length-.12, .1, .2), P(length-.12, .1, H)], .05, 6, False)
    names = list(range(len([k for k in UV if k[0] == 'v' and k[1:].isdigit()]))); q.shuffle(names)
    for j in range(signs):                                                     # enseignes en drapeau
        a = length*(j+.5)/signs+q.uniform(-.3, .3); h = min(q.choice([3.6, 4.4, 5.4]), fd*fh-.6); z = g+.25+q.uniform(0, max(0, min(2, fd*fh-h-.6))); wd = h*.235; p = P(a, .3, z); t = f'v{names[j % len(names)]}'
        if abs(p.x) < 13 and 31.3 < p.y < 42 and p.z < 10: continue            # rien ne dépasse au-dessus de l'escalier ni de la passerelle
        for e in (-1, 1): quad(t, p+r*(e*.13)+(n*0 if e < 0 else n*wd), n*wd*(1 if e < 0 else -1), up*h)
        B('grisf', a-.12, a+.12, .3+wd, .33+wd, z, z+h); B('grisf', a-.12, a+.12, .27, .3, z, z+h); [B('noir', a-.03, a+.03, 0, .3, z+h*t0, z+h*t0+.06) for t0 in (.12, .85)]
    return M
def ac(M, x, z):
    box('blanc', x-.42, x+.42, -.5, -.12, z, z+.62, M); c = M @ V((x-.08, -.505, z+.31)); r = (M.to_3x3() @ V((1, 0, 0))); u = V((0, 0, 1)); flat('gris', [c+r*math.cos(k*math.pi/6)*.24+u*math.sin(k*math.pi/6)*.24 for k in range(12)])
    box('noir', x-.45, x+.45, -.5, 0, z-.08, z, M)
def blank(seed, o, r, H):
    n = max(1, round(V(r).length/4)); m = max(1, round(H/7)); t = ['mur0', 'mur1', 'mur2'][seed % 3]
    for i in range(n):
        for j in range(m): fquad(t, V(o)+V(r)*(i/n)+V((0, 0, j*H/m)), V(r)/n, (0, 0, H/m), (0, 0, 1, 1) if (i+j) % 2 else (1, 0, 0, 1))
def building(x0, x1, y0, y1, floors, wall, shop_x=None, side=0, front=(), sideshops=(), signs=2, seed=0, faces='', solid=True, detail=True):
    """side = -1 : à gauche de la rue (façade vers +X) ; +1 : à droite. faces : s, n = façades vers les rues transversales"""
    g = 4.1; H = g+floors*2.75
    if side < 0: facade((x1, y0, 0), (0, 1, 0), y1-y0, floors, wall, front, signs, seed, detail=detail)
    if side > 0: facade((x0, y1, 0), (0, -1, 0), y1-y0, floors, wall, front, signs, seed, detail=detail)
    if 's' in faces: facade((x0, y0, 0), (1, 0, 0), x1-x0, floors, wall, sideshops, max(1, signs-1), seed+50, detail=detail)
    if 'n' in faces: facade((x1, y1, 0), (-1, 0, 0), x1-x0, floors, wall, sideshops, max(1, signs-1), seed+51, detail=detail)
    if 's' not in faces: blank(seed, (x0, y0, 0), (x1-x0, 0, 0), H)
    if 'n' not in faces: blank(seed, (x1, y1, 0), (x0-x1, 0, 0), H)
    flat('grisf', [(x0, y0, H+.1), (x1, y0, H+.1), (x1, y1, H+.1), (x0, y1, H+.1)])
    q = random.Random(seed)
    if detail: X = q.uniform(x0+1, x1-4); Y = q.uniform(y0+1, y1-3); box('gris', X, X+2.6, Y, Y+2, H, H+1.8); lathe('acier', X+1.3, Y+1, [(.9, H+1.8), (.9, H+3.2), (0, H+3.5)], 10)
    if solid: col(x0, x1, y0, y1, 0, 9)
# ------------------------------------------------------------------ sol : le plan du carrefour vient de l'illustration, déroulée vue de dessus
W, S, YF, YG = 4.2, 7.2, 6.0, 9.2                         # demi-chaussée, façades, bord du trottoir d'en face, façades d'en face
FARL, FARR, NEARL, NEARR = (4.3, -7.), (-4.3, -7.), (4.3, .8), (-4.3, .8)      # décalages des quatre coins
def zone(name, off=(0, 0)): cur[0] = name; OFF[:] = off
zone('Sol')
def tiles(mat, x0, x1, y0, y1, z, s, st=1.0):
    nx, ny = max(1, round((x1-x0)/st)), max(1, round((y1-y0)/st))
    for i in range(nx):
        for j in range(ny): a, b, c, d = x0+(x1-x0)*i/nx, x0+(x1-x0)*(i+1)/nx, y0+(y1-y0)*j/ny, y0+(y1-y0)*(j+1)/ny; ground(mat, [(a, c, z), (b, c, z), (b, d, z), (a, d, z)], s)
tiles('asphalte', -W, W, -42, 105, 0, 5); tiles('asphalte', -45, -W, 0, YF, 0, 5); tiles('asphalte', W, 45, 0, YF, 0, 5)
def walk(x0, x1, y0, y1, corner=None):
    """trottoir de 15 cm avec bordure ; corner = coin arrondi (sx, sy)"""
    r = 2.6; P = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    if corner:
        k = {(-1, -1): 0, (1, -1): 1, (1, 1): 2, (-1, 1): 3}[corner]; cx, cy = P[k]; c = (cx-corner[0]*r, cy-corner[1]*r); a0 = math.atan2(corner[1], corner[0])-math.pi/4; P[k:k+1] = [(c[0]+r*math.cos(a0+i*math.pi/16), c[1]+r*math.sin(a0+i*math.pi/16)) for i in range(9)]
    ground('paves', [(x, y, .15) for x, y in P], 2.4)
    for a, b in zip(P, P[1:]+P[:1]):
        A, B = V((*a, 0)), V((*b, 0)); d = (B-A).normalized(); n = V((d.y, -d.x, 0)); u = V((0, 0, .152)); flat('bordure', [A, B, B+u, A+u]); flat('bordure', [A+u, B+u, B+u-n*.2, A+u-n*.2])
    col(x0, x1, y0, y1, -.2, .15) if not corner else (col(x0+(r if corner[0] < 0 else 0), x1-(r if corner[0] > 0 else 0), y0, y1, -.2, .15), col(x0, x1, y0+(r if corner[1] < 0 else 0), y1-(r if corner[1] > 0 else 0), -.2, .15), col(*sorted((P[k][0]*0+c[0], c[0]+corner[0]*r*.7)), *sorted((c[1], c[1]+corner[1]*r*.7)), -.2, .15))
for x in (-S-.2, W): tiles('asphalte', x, x+S+.2-W, YF, YG, -.004, 5); tiles('asphalte', x, x+S+.2-W, -3.2, 0, -.004, 5)   # sous les coins arrondis
walk(-S-.2, -W, YG, 105); walk(W, S+.2, YG, 105); walk(-S-.2, -W, -42, -3.2); walk(W, S+.2, -42, -3.2)
walk(-S-.2, -W, YF, YG, (1, -1)); walk(W, S+.2, YF, YG, (-1, -1)); walk(-S-.2, -W, -3.2, 0, (1, 1)); walk(W, S+.2, -3.2, 0, (-1, 1))
for a, b in ((-45, -S-.2), (S+.2, 45)): walk(a, b, YF, YG); walk(a, b, -3.2, 0)
ground('paves', [(S, -17.2, .15), (22, -17.2, .15), (22, -3.2, .15), (S, -3.2, .15)], 2.4); col(S, 22, -17.2, -3.2, -.2, .15); col(-50, 50, -44, 107, -.6, 0)
def fflat(n, x0, x1, y0, y1, z, turn=False):
    a, b, c, d = UF[n]; q = [(a, b), (c, b), (c, d), (a, d)]; q = q[1:]+q[:1] if turn else q; face([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], q, 'facades', 0)
def tact(x0, x1, y0, y1):
    nx, ny = max(1, round((x1-x0)/.6)), max(1, round((y1-y0)/.6))
    for i in range(nx):
        for j in range(ny): fflat('podo', x0+i*.6, x0+i*.6+.6, y0+j*.6, y0+j*.6+.6, .156)
for e in (-1, 1):
    x = 5.2 if e > 0 else -5.8
    tact(x, x+.6, YG-.6, 26.6); tact(x, x+.6, 44, 80); tact(x, x+.6, -40, -3); tact(*sorted((e*7, e*25)), 7.2, 7.8); tact(*sorted((e*7, e*25)), -1.9, -1.3); tact(*sorted((e*4.6, e*5.8)), YF+2.0, YF+2.6); tact(*sorted((e*4.6, e*5.8)), -2.8, -2.2)
def stripe(x0, x1, y0, y1): n = f'bande{R.randrange(5)}'; fflat(n, x0, x1, y0, y1, .008, x1-x0 > y1-y0)
def paint(x0, x1, y0, y1):
    n = max(1, round(max(x1-x0, y1-y0)/2.2))
    for i in range(n): a, b = i/n, (i+1)/n; (stripe(x0+(x1-x0)*a, x0+(x1-x0)*b, y0, y1) if x1-x0 > y1-y0 else stripe(x0, x1, y0+(y1-y0)*a, y0+(y1-y0)*b))
for i in range(10): x = -3.95+i*.83; stripe(x, x+.42, -3.6, -1.25); stripe(x, x+.42, YF+.35, YF+2.3)
for i in range(6): y = .55+i*.86; stripe(-7.3, -4.7, y, y+.4); stripe(4.7, 7.3, y, y+.4)
paint(-4.1, 4.1, -4.9, -4.6); paint(.2, 4.1, YF+3.3, YF+3.6)
for x in (-3.95, 3.8): paint(x, x+.14, YF+3.7, 100); paint(x, x+.14, -41, -4.9)
for y in list(range(11, 100, 5))+list(range(-40, -7, 5)): paint(-.07, .07, y, y+2.8)
paint(-.7, .7, 2.9, 3.1); paint(-.1, .1, 2.3, 3.7)
for x, y in ((-3.6, 4.2), (1.7, 3.9), (1.9, 15), (-1.6, -9)): fflat('bouche', x-.42, x+.42, y-.32, y+.32, .011)
for y in (-5.6, 12.5): fflat('grille', -4.15, -3.72, y, y+.6, .011); fflat('grille', 3.72, 4.15, y, y+.6, .011)
def puddle(x, y, a, b, seed):
    q = random.Random(seed); f = [q.uniform(.75, 1.15) for _ in range(9)]; P = []
    for k in range(36): t = 2*math.pi*k/36; u = k/36*9; i = int(u); w = u-i; w = w*w*(3-2*w); m = f[i % 9]*(1-w)+f[(i+1) % 9]*w; P.append((x+a*m*math.cos(t), y+b*m*math.sin(t), .014))
    I = [(x+(a_-x)*.68, y+(b_-y)*.68, z) for a_, b_, z in P]; face(I, [(1, .5)]*36, 'flaque')      # u = 0 au bord : la flaque s'y fond dans la route
    for k in range(36): j = (k+1) % 36; face([I[k], P[k], P[j], I[j]], [(1, .5), (0, .5), (0, .5), (1, .5)], 'flaque')
for i, p in enumerate(((-2.1, -6.3, 1.25, .62), (-3.0, 1.3, .95, .75), (-2.9, 4.7, .7, .4), (3.3, 2.3, 1.75, .5), (1.6, 5.2, .7, .3), (2.9, 11.6, .6, 1.4), (-1.9, 14.5, .6, 1.5), (1.4, 22, .7, 1.4), (2.6, -8.4, .9, .5), (-10.5, 2.2, 1.5, .45), (11, 3.8, 1.6, .5), (-2.7, 27, .7, 1.4))): puddle(*p, i)
# ------------------------------------------------------------------ immeubles (repère de chaque coin : façades à x = ±11.5, bord du carrefour à y = 16.2)
S = 11.5
zone('Gauche', FARL)
building(-25, -S, 16.2, 24, 4, 'gris', side=-1, front=['yaki'], faces='s', sideshops=['mur', 'ramen'], signs=2, seed=1)
building(-25, -S, 24, 32, 4, 'brique', side=-1, front=['ouvert'], signs=4, seed=2, solid=False)
building(-25, -S, 32, 39, 5, 'bleu', side=-1, front=['cafe'], signs=2, seed=3); building(-25, -S, 39, 47, 4, 'noir', side=-1, front=['livres'], signs=2, seed=4); building(-25, -S, 47, 55, 6, 'creme', side=-1, front=['jeu'], signs=2, seed=5)
zone('Droite', FARR)
building(S, 25, 16.2, 24.4, 4, 'gris', side=1, front=['konbini'], faces='s', sideshops=['konbini', 'pharma'], signs=1, seed=6)
building(S, 25, 24.4, 32.4, 5, 'brique', side=1, front=['udon'], signs=4, seed=7); building(S, 25, 32.4, 40, 4, 'beige', side=1, front=['livres'], signs=2, seed=8); building(S, 25, 40, 55, 5, 'bleu', side=1, front=['fleur', 'soba'], signs=3, seed=9)
for i, (a, b) in enumerate(((64, 72), (72, 80), (80, 96), (96, 112))):
    zone('Fond', FARL); building(-25, -S, a, b, 4+(i*3) % 4, 'gris', side=-1, front=['soba', 'pharma'], signs=3, seed=20+i, detail=False); zone('Fond', FARR); building(S, 25, a, b, 5+(i*2) % 4, 'gris', side=1, front=['cafe', 'livres'], signs=3, seed=30+i, detail=False)
for e in (-1, 1):                                          # rue transversale
    for i in range(2):
        x0, x1 = sorted((e*(25+i*8), e*(33+i*8)))
        zone('Fond', FARL if e < 0 else FARR); building(x0, x1, 16.2, 28, 4+i, 'gris', faces='s', sideshops=['cafe' if i == 0 else 'jeu'], signs=2, seed=40+i+e*3)
        zone('Fond', NEARL if e < 0 else NEARR); building(x0, x1, -18, -4, 4+i, 'gris', faces='n', sideshops=['udon' if i == 0 else 'pharma'], signs=2, seed=60+i+e*3)
zone('Fond'); building(-56, -36.7, -12, 18, 6, 'gris', side=-1, front=['livres', 'jeu', 'cafe', 'soba'], signs=4, seed=70, detail=False); building(36.7, 56, -12, 18, 6, 'gris', side=1, front=['pharma', 'cafe', 'udon', 'livres'], signs=4, seed=71, detail=False)
zone('Sud', NEARL)
building(-25, -S, -16, -4, 3, 'gris', side=-1, front=['livres'], faces='n', sideshops=['cafe', 'soba'], signs=2, seed=80); building(-25, -S, -28, -16, 5, 'gris', side=-1, front=['soba', 'cafe'], signs=2, seed=81); building(-25, -S, -42, -28, 4, 'gris', side=-1, front=['jeu', 'pharma'], signs=2, seed=82)
zone('Sud', NEARR); building(S, 25, -30, -18, 4, 'gris', side=1, front=['yaki', 'fleur'], signs=2, seed=83); building(S, 25, -42, -30, 5, 'gris', side=1, front=['rideau', 'udon'], signs=2, seed=84)
zone('Sud'); building(-12, 12, -56, -42, 6, 'gris', faces='n', sideshops=['pharma', 'jeu', 'livres'], signs=3, seed=85)
zone('Fond')
# silhouettes lointaines
q = random.Random(9)
for i in range(46):
    a = q.uniform(-1.25, 1.25); d = q.uniform(135, 230); x, y = d*math.sin(a), 20+d*math.cos(a)
    if abs(x) < 15: continue
    w, h = q.uniform(9, 18), q.uniform(22, 62); t = q.choice(['gris', 'bleu', 'noir']); m = 4; k = int(h/9)
    for f in range(k):
        for j in range(m): GLOW[0] = q.choice([0, .15, .5]); quad(f'{t}{q.randrange(4)}', (x-w/2+j*w/m, y, f*h/k), (w/m, 0, 0), (0, 0, h/k)); GLOW[0] = 1
    flat('grisf', [(x-w/2, y, h), (x+w/2, y, h), (x+w/2, y+8, h+.2), (x-w/2, y+8, h+.2)])
for (t, o, r) in (('b0', (-19.5, 33, 15.6), (9, 0, 0)), ('b1', (9.2, 25.5, 18.6), (7, 0, 0)), ('b2', (9.6, 41, 18.4), (8, 0, 0))):
    h = r[0]*.62; quad(t, o, r, (0, 0, h)); box('grisf', o[0]-.1, o[0]+r[0]+.1, o[1]+.02, o[1]+.35, o[2]-.12, o[2]+h+.12); [box('noir', o[0]+x, o[0]+x+.14, o[1]+.4, o[1]+.55, o[2]-3, o[2]+h) for x in (.6, r[0]/2, r[0]-.7)]
# tour de Tokyo
zone('Tour'); T = V((0, 300, 0)); prof = [(0, 17), (12, 12), (30, 7), (45, 5), (60, 3.6), (76, 2.4), (92, 1.3), (112, .5)]
for sx in (-1, 1):
    for sy in (-1, 1): tube('e_tourf', [T+V((sx*r, sy*r, z)) for z, r in prof], [1.3, 1.1, .9, .7, .6, .45, .35, .2], 5)
for i in range(26):
    z = 4+i*4; r = next(a[1]+(b[1]-a[1])*(z-a[0])/(b[0]-a[0]) for a, b in zip(prof, prof[1:]) if a[0] <= z <= b[0]); z2 = z+4; r2 = r*.9
    for a, b in (((-1, -1), (1, -1)), ((-1, 1), (1, 1)), ((-1, -1), (-1, 1)), ((1, -1), (1, 1))): A, B = T+V((a[0]*r, a[1]*r, z)), T+V((b[0]*r, b[1]*r, z)); C = T+V((b[0]*r2, b[1]*r2, z2)); tube('e_tourlum', [A, B], .34, 3); tube('e_tourlum', [A, C], .26, 3)
for z, r, h in ((44, 7, 4.5), (74, 3.6, 3)): box('blanc', -r, r, 300-r, 300+r, z, z+h); box('e_guirlande', -r-.1, r+.1, 299.9-r, 300.1+r, z+h*.35, z+h*.7)
tube('tour', [T+V((0, 0, 110)), T+V((0, 0, 126))], .35, 5)
for mn, L in groups['Tour'].items():                       # plus fine et plus loin, comme sur l'illustration
    for i, (p, u, g) in enumerate(L): L[i] = ([(x*.66, 300+(y-300)*.66+75, z*.71) for x, y, z in p], u, g)
# ------------------------------------------------------------------ passerelle : on monte vraiment
zone('Passerelle'); Z = 5.2; Y0, Y1 = 29.6, 32.6
box('pont', -6.95, 6.95, Y0, Y1, Z-.35, Z, solid=True); box('pontf', -6.95, 6.95, Y0-.05, Y0+.2, Z-1.0, Z-.1); box('pontf', -6.95, 6.95, Y1-.2, Y1+.05, Z-1.0, Z-.1)
for x in range(-6, 7, 2): box('pontf', x-.06, x+.06, Y0, Y1, Z-.7, Z-.3)
def rail(a, b, h=1.12, c='pont', step=.16, solid=True):
    a, b = V(a), V(b); u = V((0, 0, h)); L = (b-a).length; tube('chrome', [a+u, b+u], .05); tube(c, [a+u*.12, b+u*.12], .03); n = int(L/step)
    for i in range(n+1): p = a.lerp(b, i/n); tube('pont', [p+u*.12, p+u], .012 if i % 10 else .04, 4, False)
rail((-6.95, Y1, Z), (6.95, Y1, Z)); rail((-5.3, Y0, Z), (5.3, Y0, Z)); col(-6.95, 6.95, Y1-.05, Y1+.1, Z, Z+1.3); col(-5.3, 5.3, Y0-.1, Y0+.05, Z, Z+1.3)
for s in (-1, 1):
    x0, x1 = sorted((s*5.3, s*6.95)); n = 28; y0 = 22.2; col(*sorted((s*6.95, s*7.1)), Y0, Y1, Z, Z+1.3); rail((s*6.95, Y0, Z), (s*6.95, Y1, Z)); d = (Y0-y0)/n; h = (Z-.15)/n
    for i in range(n): box('pierre' if i % 2 else 'gris', x0, x1, y0+i*d, y0+(i+1)*d+.02, .15+i*h+h*.2, .15+(i+1)*h, skip='n')
    for x in (x0, x1): P = [(x, y0-.2, .15), (x, Y0, Z-.05), (x, Y0, Z-.5), (x, y0+.5, .15)]; flat('pontf', P); flat('pontf', P[::-1]); rail((x, y0, .2), (x, Y0, Z)); 
    a = math.atan2(Z-.15, Y0-y0); L = math.hypot(Z-.15, Y0-y0); M = Matrix.Translation((0, y0, .15)) @ Matrix.Rotation(a, 4, 'X'); col(x0, x1, -.1, L, -.3, 0, M); [col(x-.05, x+.05, 0, L, 0, 1.3, M) for x in (x0, x1)]
    for y in (Y0+.6, Y1-.6): box('pontf', s*6.1-.25, s*6.1+.25, y-.2, y+.2, 0, Z-.3, solid=True)
# viaduc et train (le train est à part, il roule)
zone('Viaduc', (0, -8)); box('gris', -60, 60, 56, 63, 6.6, 7.6); box('grisf', -60, 60, 55.8, 56.1, 7.4, 8.5); box('grisf', -60, 60, 62.9, 63.2, 7.4, 8.5); box('acier', -60, 60, 55.7, 55.8, 6.7, 7.2)
for x in (-5.9, 5.9, -20, 20, -34, 34): box('gris', x-.7, x+.7, 57, 62, 0, 6.6, solid=abs(x) < 12)
for x in range(-56, 57, 14): box('grisf', x-.12, x+.12, 62.4, 62.6, 7.6, 13); box('grisf', x-.08, x+.08, 58, 62.5, 12.4, 12.55)
zone('Train')
for i in range(5):
    x = i*20.4; quad('train', (x, 50, 8.0), (20, 0, 0), (0, 0, 3.2)); quad('train', (x+20, 52.8, 8.0), (-20, 0, 0), (0, 0, 3.2)); box('acier', x, x+20, 50.02, 52.78, 7.9, 11.25, skip=''); box('grisf', x+1, x+19, 50.4, 52.4, 11.25, 11.6)
# ------------------------------------------------------------------ mobilier de rue
zone('Mobilier')
def pole(x, y, arm, h=10.5):
    tube('poteau', [(x, y, .1), (x, y, h)], [.17, .11], 8); col(x-.18, x+.18, y-.18, y+.18, 0, 3)
    for z in (h-.5, h-1.3): box('poteau', x-1, x+1, y-.05, y+.05, z, z+.1); [lathe('blanc', x+k, y, [(.05, z+.1), (.07, z+.2), (.03, z+.28)], 6) for k in (-.9, -.45, .45, .9)]
    lathe('gris', x+.45*arm, y, [(.0, h-3.1), (.27, h-3.1), (.27, h-2.2), (0, h-2.1)], 10); box('jaune', x-.18, x+.18, y-.18, y+.18, .9, 1.9) if False else None
    q = V((x, y, 6.6)); e = q+V((arm*2, 0, .5)); tube('acier', [q, q+V((arm*1.1, 0, .45)), e], .045); lamp(e, arm)
def lamp(e, a): box('acier', e.x-.35, e.x+.35, e.y-.13, e.y+.13, e.z-.04, e.z+.09); box('e_ampoule', e.x-.3, e.x+.3, e.y-.1, e.y+.1, e.z-.08, e.z-.035)
P = [(-4.65, 10.8, 1), (-4.65, 25.6, 1), (-4.65, 47, 1), (4.65, 14.5, -1), (4.65, 26, -1), (4.65, 48, -1), (-4.65, -7, 1), (-4.65, -24, 1), (4.65, -19, -1), (4.65, -33, -1)]
for p in P: pole(*p)
def cable(a, b, sag=.7, r=.018): a, b = V(a), V(b); tube('cable', [a.lerp(b, t/10)-V((0, 0, sag*4*(t/10)*(1-t/10))) for t in range(11)], r, 3, False)
for s in (-1, 1):
    L = sorted([p for p in P if p[0]*s > 0], key=lambda p: p[1])
    for a, b in zip(L, L[1:]): [cable((a[0]+k, a[1], z), (b[0]+k, b[1], z), .6+.2*abs(k)) for k in (-.9, .45, .9) for z in (10.3, 9.5)]
for a, b in (((-4.65, 10.8), (4.65, 14.5)), ((-4.65, 25.6), (4.65, 26)), ((-4.65, 10.8), (-10, 9.3)), ((4.65, 14.5), (9, 9.4)), ((-4.65, 10.8), (9, 9.4)), ((4.65, -19), (4.65, 14.5))): [cable((*a, z), (*b, z+.2), .9) for z in (9.2, 9.6, 10)]
def guard(x0, y0, x1, y1):
    a, b = V((x0, y0, .15)), V((x1, y1, .15)); n = max(1, round((b-a).length/2)); u = V((0, 0, 1))
    for i in range(n+1): p = a.lerp(b, i/n); tube('vert', [p, p+u*.88], .05, 8)
    for z in (.3, .58, .84): tube('vert', [a+u*z, b+u*z], .032, 6)
    m = Matrix.Translation(a) @ Matrix.Rotation(math.atan2(y1-y0, x1-x0), 4, 'Z'); col(0, (b-a).length, -.06, .06, 0, 1.1, m)
for s in (-1, 1): guard(s*4.45, YG+.6, s*4.45, 24); guard(-4.45, -4.2, -4.45, -20) if s < 0 else guard(4.45, -17, 4.45, -30); guard(s*8, YF+.25, s*20, YF+.25); guard(s*8, -.25, s*20, -.25)
def signal(x, y, dx, face_y, red=True):
    tube('acier', [(x, y, .1), (x, y, 5.6)], .09, 8); tube('acier', [(x, y, 5.3), (x+dx, y, 5.5)], .05); box('noir', x+dx-.62, x+dx+.62, y-.11, y+.11, 5.24, 5.72); t = 'feu_rouge' if red else 'feu_vert'
    quad(t, (x+dx-.6, y-.115, 5.27), (1.2, 0, 0), (0, 0, .43)); quad(t, (x+dx+.6, y+.115, 5.27), (-1.2, 0, 0), (0, 0, .43)); col(x-.1, x+.1, y-.1, y+.1, 0, 3)
signal(4.6, 9.4, -2.3, -1); signal(-4.6, 26.2, 2.2, -1); signal(-4.6, -4.4, 2.2, 1)
tube('acier', [(-4.75, 9.9, .1), (-4.75, 9.9, 3.2)], .04); quad('limite', (-5.05, 9.85, 2.55), (.6, 0, 0), (0, 0, .6)); quad('gris_mur', (-4.45, 9.95, 2.55), (-.6, 0, 0), (0, 0, .6))
def vend(x, y, side, t):
    c = 'bleu' if 'bleu' in t else 'rouge'; x0, x1 = sorted((x, x-side*.75)); box(c, x0, x1, y-.52, y+.52, .15, 2.0, solid=True); quad(t, (x+side*.005, y-.52*side, .18), (0, 1.04*side, 0), (0, 0, 1.8))
def vendy(x, y, t): c = 'bleu' if 'bleu' in t else 'rouge'; box(c, x-.52, x+.52, y, y+.75, .15, 2.0, solid=True); quad(t, (x-.52, y-.005, .18), (1.04, 0, 0), (0, 0, 1.8))
vendy(-14.6, 8.4, 'd_rouge'); vendy(-15.75, 8.4, 'd_bleu'); vend(10.7, 38.2, -1, 'd_rouge') if False else None
def stand(x, y, a, t): 
    M = Matrix.Translation((x, y, .15)) @ Matrix.Rotation(a, 4, 'Z')
    for s in (-1, 1):
        P = [M @ V((-.32*s, s*-.28, 0)), M @ V((.32*s, s*-.28, 0)), M @ V((.32*s, s*-.03, 1.05)), M @ V((-.32*s, s*-.03, 1.05))]; face(P, rect(t)); flat('boisf', P[::-1])
    col(x-.3, x+.3, y-.3, y+.3, 0, 1)
stand(-6.5, 11.0, 1.2, 'm0'); stand(-6.7, 15.6, 1.9, 'm2'); stand(-6.6, 29.2, 1.6, 'm3'); stand(6.6, 19.6, -1.4, 'm1')
def bin_(x, y): box('acier', x-.5, x+.5, y-.28, y+.28, .15, 1.15, solid=True); box('noir', x-.36, x-.12, y-.29, y-.28, .8, .95); box('noir', x+.12, x+.36, y-.29, y-.28, .8, .95)
bin_(13, 8.8); bin_(-16.9, 8.8)
def planter(x, y): box('pierre', x-.5, x+.5, y-.3, y+.3, .15, .62, solid=True); leaves(x, y, .95, .5, 60, int(x*7+y))
planter(6.75, 14.6); planter(6.75, 45.4)
def tree(x, y, h, r, s): tube('boisf', [(x, y, 0), (x+.1, y, h*.5), (x-.1, y+.1, h)], [.2, .15, .08], 7); [leaves(x+random.Random(s+i).uniform(-r, r)*.6, y+random.Random(s+i+9).uniform(-r, r)*.6, h+random.Random(s+i+5).uniform(-.5, 1.1), r*.75, 110, s+i) for i in range(5)]; col(x-.25, x+.25, y-.25, y+.25, 0, 3)
for y in (60, 70, 82): tree(-5.8, y, 4, 1.5, y); tree(5.8, y, 4, 1.5, y+3)
# ------------------------------------------------------------------ sanctuaire et échoppe (à droite, comme dans la vidéo)
zone('Sanctuaire', NEARR)
def torii(x, y, w, h):
    for s in (-1, 1): lathe('noir', x+s*w/2, y, [(.24, .15), (.24, .5)], 12); tube('torii', [(x+s*w/2*1.04, y, .4), (x+s*w/2*.96, y, h)], .17, 12); col(x+s*w/2-.2, x+s*w/2+.2, y-.2, y+.2, 0, 3)
    box('torii', x-w/2-.5, x+w/2+.5, y-.12, y+.12, h-.95, h-.7); n = 14
    for i in range(n):
        a, b = -1+2*i/n, -1+2*(i+1)/n; W2 = w/2+.95; z = lambda t: h+.28*t*t; P = lambda t, d, q: V((x+t*W2, y+d, z(t)+q))
        for c, q0, q1, d in (('torii', 0, .24, .16), ('noir', .24, .38, .24)): [flat(c, f) for f in ([P(a, -d, q0), P(b, -d, q0), P(b, -d, q1), P(a, -d, q1)], [P(b, d, q0), P(a, d, q0), P(a, d, q1), P(b, d, q1)], [P(a, -d, q1), P(b, -d, q1), P(b, d, q1), P(a, d, q1)], [P(a, d, q0), P(b, d, q0), P(b, -d, q0), P(a, -d, q0)])]
    box('noir', x-.2, x+.2, y-.16, y-.1, h-.7, h-.05); tube('tissu' if False else 'creme', [(x-w/2, y-.2, h-1.05), (x-w/4, y-.2, h-1.25), (x, y-.2, h-1.3), (x+w/4, y-.2, h-1.25), (x+w/2, y-.2, h-1.05)], [.05, .09, .11, .09, .05], 8)
    for k in (-.3, 0, .3): flat('blanc', [(x+k*w-.09, y-.22, h-1.75), (x+k*w+.09, y-.22, h-1.75), (x+k*w+.07, y-.22, h-1.28), (x+k*w-.07, y-.22, h-1.28)])
M9 = Matrix.Translation((14.2, -10.5, 0)) @ Matrix.Rotation(-math.pi/2, 4, 'Z')
def turned(fn, M):                                         # construit puis tourne
    before = {k: len(v) for k, v in groups.setdefault(cur[0], {}).items()}; nc = len(cols); off = OFF[:]; OFF[:] = 0, 0; fn(); OFF[:] = off; M = Matrix.Translation((*off, 0)) @ M
    for k, v in groups[cur[0]].items():
        for i in range(before.get(k, 0), len(v)): v[i] = ([tuple(M @ V(p)) for p in v[i][0]], *v[i][1:])
    for i in range(nc, len(cols)): c = cols[i]; cols[i] = (*c[:6], M @ c[6] if c[6] else M)
turned(lambda: torii(0, 0, 3.4, 3.9), M9)
for i in range(5): box('pierre', 16+i*.42, 16+(i+1)*.42+.02 if i < 4 else 25, -12.9, -8.1, .15, .15+(i+1)*.17)
col(18.1, 25, -13.4, -7.6, 0, 1.0); a = math.atan2(.85, 2.1); col(-.2, 2.3, -12.9, -8.1, -.3, 0, Matrix.Translation((16, 0, .15)) @ Matrix.Rotation(-a, 4, 'Y'))
box('boisc', 20.2, 24, -12.4, -8.6, 1.0, 1.5, solid=True); box('torii', 21, 24, -12, -9, 1.5, 3.4, solid=True); box('boisf', 20.95, 21, -11.2, -9.8, 1.5, 3.1); quad('n_yatai', (20.9, -9.4, 2.7), (0, -2.2, 0), (0, 0, .5)) if False else None
for s in (-1, 1): [flat('vertf', p) for p in ([(19.6, -10.5, 5.1), (24.6, -10.5, 5.1), (24.8, -10.5+s*3, 3.35), (19.4, -10.5+s*3, 3.35)][::-s], [(19.6, -10.5, 5.05), (24.6, -10.5, 5.05), (24.8, -10.5+s*3, 3.3), (19.4, -10.5+s*3, 3.3)][::s])]
for y in (-7.4, -13.6): lathe('pierre', 17.2, y, [(.3, .15), (.3, .4), (.13, .5), (.13, 1.2), (.32, 1.35), (.32, 1.42)], 6); lathe('e_ampoule', 17.2, y, [(.2, 1.42), (.2, 1.8)], 6); lathe('pierre', 17.2, y, [(.46, 1.8), (.1, 2.15), (0, 2.3)], 6); col(16.9, 17.5, y-.3, y+.3, 0, 2)
for x, y, h, r in ((18.6, -5.6, 4.6, 2.2), (23, -5.4, 5.4, 2.4), (18.4, -16.2, 4.8, 2.2), (23.4, -16, 5.2, 2.2), (13.6, -16.4, 4.2, 1.7)): tree(x, y, h, r, int(x*10))
for y0, y1 in ((-18, -12.6), (-8.4, -4.2)):                 # palissade rouge
    if y1 > -5: y0, y1 = -8.4, -6.2
    n = int((y1-y0)/.28); [box('rougef', 14.1, 14.2, y0+i*.28, y0+i*.28+.17, .15, 1.35) for i in range(n)]; box('torii', 14.05, 14.25, y0, y1, 1.0, 1.1); col(14, 14.3, y0, y1, 0, 1.6)
def yatai():
    """l'échoppe : comptoir vers -Y, roues, toit, lanternes"""
    box('bois', -1.35, 1.35, -.5, .35, .55, 1.0, solid=False); box('boisc', -1.5, 1.5, -.68, .45, 1.0, 1.06); col(-1.5, 1.5, -.68, .45, 0, 1.4)
    for i in range(9): box('boisf', -1.35+i*.32, -1.33+i*.32, -.505, -.5, .55, 1)
    for s in (-1, 1):
        lathe_wheel(s*1.42, -.05); [box('boisf', s*1.38-.05, s*1.38+.05, y-.05, y+.05, .55, 2.55) for y in (-.6, .95)]
    for s, (a, b, z) in enumerate(((-1.25, .2, 2.5), (.2, 1.4, 2.5))): pass
    n = 12
    for i in range(n):
        x0, x1 = -1.85+3.7*i/n, -1.85+3.7*(i+1)/n-.03
        for (ya, za, yb, zb) in ((-1.35, 2.42, .15, 3.05), (1.5, 2.42, .15, 3.05)): P = [(x0, ya, za), (x1, ya, za), (x1, yb, zb), (x0, yb, zb)]; flat('bois' if i % 2 else 'boisf', P if ya < 0 else P[::-1]); flat('boisf', [(p[0], p[1], p[2]-.05) for p in (P[::-1] if ya < 0 else P)])
    box('boisf', -1.85, 1.85, -1.38, -1.32, 2.33, 2.47); box('bois', -1.9, 1.9, .08, .22, 3.03, 3.13)
    quad('n_yatai', (-1.3, .9, 1.75), (2.6, 0, 0), (0, 0, .62)); quad('n_yatai', (1.3, .93, 1.75), (-2.6, 0, 0), (0, 0, .62)); lantern('l_rouge', -1.45, -1.2, 1.95, 1.05); lantern('l_rouge', 1.45, -1.2, 1.95, 1.05); quad('m1', (-1.2, -.515, .56), (.3, 0, 0), (0, 0, .42)); quad('m3', (-.8, -.515, .56), (.3, 0, 0), (0, 0, .42))
    q = random.Random(2)
    for i in range(9): x = -1.25+i*.31; k = i % 3; c = ['bleu', 'creme', 'rougef', 'vert'][i % 4]; lathe(c, x, -.3, [(0, 1.07), (.05, 1.07), (.1, 1.13), (.105, 1.17), (.09, 1.165), (.05, 1.1)], 12) if k else lathe(c, x, -.25, [(0, 1.07), (.05, 1.07), (.085, 1.17), (.04, 1.28), (.05, 1.32), (.02, 1.31)], 12)
    for i in range(4): box(['jaune', 'boisc'][i % 2], 1.75, 2.35, -.5+(i//2)*.0, 0, .0+i*.24, .2+i*.24)
    col(1.75, 2.35, -.5, 0, 0, 1)
def lathe_wheel(x, y):
    r = .5; P = [(x, y+r*math.cos(a*math.pi/10), .5+r*math.sin(a*math.pi/10)) for a in range(21)]; tube('boisf', P, .04, 6, False); [tube('bois', [(x, y, .5), (x, y+r*math.cos(a*math.pi/4), .5+r*math.sin(a*math.pi/4))], .02, 4, False) for a in range(8)]; tube('boisf', [(x-.08, y, .5), (x+.08, y, .5)], .08, 8)
MY = Matrix.Translation((10.4, -7.0, .15)) @ Matrix.Rotation(math.radians(-62), 4, 'Z')
turned(yatai, MY)
# ------------------------------------------------------------------ bar à sushis « Yuki » : x -19 à -11.5, y 24 à 32
ROND = 24; zone('Bar', FARL); X0, X1, YA, YB, FL, CE = -19.0, -S, 24.15, 31.85, .15, 3.1; D0, D1 = 27.0, 28.6
quad('tatami' if 'tatami' in UV else 'bambou', (0, 0, -50), (.01, 0, 0), (0, 0, .01)) if False else None
for i in range(24): x = X0+(X1-X0)*i/24; flat('boisc' if i % 2 else 'bois', [(x, YA, FL+.003), (x+(X1-X0)/24, YA, FL+.003), (x+(X1-X0)/24, YB, FL+.003), (x, YB, FL+.003)])
col(X0-.5, X1+.2, YA-.2, YB+.2, -.2, FL); box('plafond', X0, X1, YA, YB, CE, CE+.1); [box('boisf', X0, X1, y-.07, y+.07, CE-.16, CE) for y in (25.2, 26.6, 28, 29.4, 30.8)]
box('creme', X0-.15, X0, YA, YB, 0, CE, solid=True); box('creme', X0, X1, YA-.15, YA, 0, CE, solid=True); box('creme', X0, X1, YB, YB+.15, 0, CE, solid=True)
box('boisf', X0, X0+.03, YA, YB, FL, 1.1); box('boisf', X0, X1, YA, YA+.03, FL, 1.1); box('boisf', X0, X1, YB-.03, YB, FL, 1.1)
# façade du bar : claustra, porte ouverte, noren
for a, b in ((YA-.15, D0), (D1, YB+.15)):
    box('boisf', X1-.16, X1+.02, a, b, 0, .75); box('boisf', X1-.16, X1+.02, a, b, 2.45, 4.1); col(X1-.2, X1+.05, a, b, 0, 3.4); n = int((b-a)/.13); [box('bois', X1-.1, X1-.04, a+i*.13+.03, a+i*.13+.075, .75, 2.45) for i in range(n+1)]
box('boisf', X1-.16, X1+.02, D0, D1, 2.35, 4.1); [box('boisf', X1-.18, X1+.06, y-.07, y+.07, 0, 2.5) for y in (D0, D1)]
quad('n_sushi', (X1+.12, D0, 1.88), (0, D1-D0, 0), (0, 0, .5)); quad('n_sushi', (X1+.11, D1, 1.88), (0, D0-D1, 0), (0, 0, .5)); box('blanc', X1+.02, X1+.24, 25.2, 30.8, 2.72, 3.5); quad('h_sushi', (X1+.245, 25.2, 2.72), (0, 5.6, 0), (0, 0, .78)); lantern('l_blanc', X1+.55, 26.6, 2.05, 1.1); lantern('l_blanc', X1+.55, 29.0, 2.05, 1.1); quad('m0', (X1+.05, 25.7, 1.2), (0, .44, 0), (0, 0, .66)); planter(-10.9, 25.2)
# comptoir : client côté rue, Yuki derrière
C0, C1 = -16.2, -15.5; box('bois', C0, C1, 24.9, 31.0, FL, 1.12); box('boisc', C0-.05, C1+.22, 24.8, 31.1, 1.12, 1.18); col(C0-.05, C1+.2, 24.8, 31.1, 0, 1.6); box('boisc', X0, C1, 31.0, 31.2, FL, 1.18); col(X0, C1, 31.0, 31.2, 0, 1.6)
for i in range(18): box('boisf', C1, C1+.015, 24.95+i*.34, 24.98+i*.34, FL, 1.12)
box('verre', C0+.05, C0+.42, 25.3, 30.7, 1.18, 1.24); quad('sashimi', (C0+.44, 25.4, 1.25), (0, 2.5, 0), (-.36, 0, .03)); quad('sashimi', (C0+.44, 28.1, 1.25), (0, 2.5, 0), (-.36, 0, .03))
for y in (25.3, 30.7): box('acier', C0+.05, C0+.42, y-.01, y+.01, 1.18, 1.5)
box('acier', C0+.03, C0+.44, 25.3, 30.7, 1.5, 1.52); box('e_neon', C0+.1, C0+.14, 25.4, 30.6, 1.47, 1.5)
for i in range(7):
    y = 25.35+i*.86; lathe('boisf', -14.75, y, [(.17, FL), (.17, FL+.03), (.03, FL+.05), (.03, .72)], 10); lathe('rouge', -14.75, y, [(0, .72), (.17, .72), (.193, .735), (.2, .765), (.193, .795), (.17, .815), (.1, .828), (0, .83)], 14); col(-14.92, -14.58, y-.17, y+.17, 0, .8)
    if i in (0, 2, 4, 5): box('noir', -15.5, -15.28, y-.22, y+.22, 1.18, 1.2); [box(c, -15.46+k*.1, -15.41+k*.1, y-.12+k*.02, y-.03+k*.02, 1.2, 1.245) for k, c in enumerate(('saumon', 'thon'))]; lathe('vert', -15.4, y+.3, [(0, 1.18), (.035, 1.18), (.045, 1.27), (.035, 1.27), (.03, 1.2)], 10)
box('boisf', X0+.02, X0+.55, 24.4, 31.0, FL, 1.0); box('acier', X0+.02, X0+.6, 24.4, 31.0, 1.0, 1.05); col(X0, X0+.6, 24.2, 31, 0, 1.5)
for z in (1.75, 2.2): box('boisc', X0, X0+.32, 24.6, 30.8, z, z+.04)
q = random.Random(3); y = 24.75
while y < 30.7:
    for z in (1.79, 2.24): c = q.choice(['bleu', 'creme', 'vert', 'rougef', 'blanc', 'noir']); k = q.random(); lathe(c, X0+.16, y, [(0, z), (.04, z), (.066, z+.02), (.083, z+.05), (.09, z+.08), (.085, z+.08), (0, z+.03)] if k < .5 else [(0, z), (.046, z), (.05, z+.01), (.05, z+.18), (.045, z+.21), (.03, z+.24), (.019, z+.265), (.017, z+.33), (0, z+.33)], 10)
    y += .25
for i in range(8): quad(f'p{i}', (X0+.04, 24.9+i*.72, 2.4), (0, .17, 0), (0, 0, .62))
for y in (25.6, 27.1, 28.6, 30.1): tube('cable', [(-15.3, y, CE), (-15.3, y, 2.42)], .008, 4); lathe('noir', -15.3, y, [(.02, 2.42), (.06, 2.4), (.17, 2.2), (.16, 2.2)], 14); lathe('e_ampoule', -15.3, y, [(0, 2.155), (.03, 2.162), (.052, 2.185), (.06, 2.215), (.05, 2.245), (.02, 2.275), (0, 2.28)], 10)
for i, x in enumerate((-17.6, -14.2, -12.9)): quad(f'm{i}', (x, YB-.04, 1.4), (.44, 0, 0), (0, 0, .66))
quad('n_sushi', (-18.9, YA+.04, 1.5), (1.6, 0, 0), (0, 0, .4)) if False else None; lantern('l_blanc', -12.6, 24.9, 2.35, 1); lantern('l_blanc', -12.6, 31.1, 2.35, 1); box('boisf', -14.0, -12.2, YA+.05, YA+.5, FL, .6, solid=True); box('rouge', -14.0, -12.2, YA+.05, YA+.5, .6, .67); leaves(-12.2, 31.4, .95, .45, 60, 5); box('pierre', -12.4, -12, 31.2, 31.6, FL, .6, solid=True)
# ------------------------------------------------------------------ voitures (à part : elles roulent)
ROND = 0
def car(kind):
    """berline japonaise anguleuse : sections transversales reliées, puis vitres, montants, portes, calandre. Avant vers -y"""
    c = dict(taxi='taxi', blanche='voiture', bleue='voiture2')[kind]; van = kind == 'blanche'
    top = [(-2.30, .70), (-2.26, .80), (-1.9, .86), (-1.15, .93), (1.5, .95), (2.05, .93), (2.27, .86), (2.32, .72)] if not van else [(-2.12, .72), (-2.08, .86), (-1.75, .95), (-1.35, 1.02), (1.9, 1.02), (2.1, 1.0), (2.2, .92), (2.24, .74)]
    def ring(y, zt):
        e = abs(y)/2.32; w = .85-(.10 if e > .985 else .04 if e > .93 else 0); return [(-w+.07, y, .27), (-w, y, .36), (-w-.012, y, .58), (-w+.02, y, zt-.09), (-w+.10, y, zt), (w-.10, y, zt), (w-.02, y, zt-.09), (w+.012, y, .58), (w, y, .36), (w-.07, y, .27)]
    S = [ring(*q) for q in top]; m = len(S[0])
    for A, B in zip(S, S[1:]):
        for i in range(m-1): flat(c, [A[i], B[i], B[i+1], A[i+1]][::-1])
        flat('caoutchouc', [A[0], A[-1], B[-1], B[0]][::-1])
    flat(c, S[0]); flat(c, S[-1][::-1])
    cab = [(-1.12, .93), (-.42, 1.44), (-.25, 1.475), (.95, 1.475), (1.12, 1.44), (1.62, .95)] if not van else [(-1.42, 1.0), (-.62, 1.60), (-.4, 1.65), (1.75, 1.66), (1.92, 1.62), (2.1, 1.0)]
    z0, z1 = cab[0][1], cab[2][1]; t = lambda z: .76-(z-z0)/(z1-z0)*.15; N = len(cab)
    for i in range(N-1): (y0, a0), (y1, a1) = cab[i], cab[i+1]; p, q = t(a0), t(a1); flat(c if 0 < i < N-2 else 'verre', [(-p, y0, a0), (p, y0, a0), (q, y1, a1), (-q, y1, a1)])
    yb = lambda z, k: cab[0][0]+(cab[1][0]-cab[0][0])*(z-z0)/(cab[1][1]-z0) if k else cab[-1][0]+(cab[-2][0]-cab[-1][0])*(z-z0)/(cab[-2][1]-z0)
    for s in (-1, 1):
        L = [(s*t(z), y, z) for y, z in cab]; flat(c, L if s > 0 else L[::-1])
        lo, hi = z0+.05, z1-.09; mid = [.14] if not van else [-.05, .95]; cuts = [None]+mid+[None]
        for i in range(len(cuts)-1):                           # une vitre par portière
            f0 = (yb(lo, 1)+.12, yb(hi, 1)+.10) if cuts[i] is None else (cuts[i]+.05,)*2; f1 = (yb(lo, 0)-.14, yb(hi, 0)-.10) if cuts[i+1] is None else (cuts[i+1]-.05,)*2
            P = [(s*(t(lo)+.008), f0[0], lo), (s*(t(lo)+.008), f1[0], lo), (s*(t(hi)+.008), f1[1], hi), (s*(t(hi)+.008), f0[1], hi)]; flat('verre', P if s > 0 else P[::-1])
        for y in [-.98]+mid+[1.28]: box('noir', *sorted((s*.862, s*.868)), y-.008, y+.008, .40, z0-.10)                              # joints des portes
        for y in mid: box('chrome', *sorted((s*.868, s*.885)), y-.30, y-.14, .74, .775)
        box('noir' if kind != 'blanche' else 'chrome', *sorted((s*.862, s*.874)), -1.95, 1.95, .50, .545)                             # baguette
        for y in (-1.42, 1.42): lathe_x(s*.77, y, .33, s, .40); lathe_x(s*.82, y, .31, s)
        box('noir', *sorted((s*.86, s*1.02)), cab[0][0]+.22, cab[0][0]+.34, z0+.02, z0+.15); box('chrome', *sorted((s*.80, s*.88)), cab[0][0]+.27, cab[0][0]+.31, z0, z0+.05)
        f = top[0][0]; r = top[-1][0]; box('e_phare', *sorted((s*.44, s*.76)), f-.025, f+.03, .60, .74); box('chrome', *sorted((s*.42, s*.78)), f-.015, f+.03, .58, .76); box('e_saumon' if 'e_saumon' in UV else 'saumon', *sorted((s*.60, s*.74)), f-.035, f+.03, .42, .48)
        box('e_arriere', *sorted((s*.46, s*.77)), r-.03, r+.02, .60, .76)
    f = top[0][0]; r = top[-1][0]; box('noir', -.40, .40, f-.02, f+.03, .59, .74); [box('chrome', -.40, .40, f-.03, f+.02, z, z+.012) for z in (.60, .635, .67, .705)]
    for y, q in ((f, -1), (r, 1)): box('chrome' if kind == 'taxi' else 'noir', -.80, .80, *sorted((y+q*.05, y-q*.12)), .34, .47); box('vertf' if kind == 'taxi' else 'blanc', -.17, .17, *sorted((y+q*.055, y+q*.06)), .36, .45)
    if kind == 'taxi': box('noir', -.16, .16, .22, .36, 1.475, 1.49); lathe('e_guirlande', 0, .29, [(0, 1.49), (.15, 1.49), (.13, 1.60), (0, 1.63)], 10); box('e_neonbleu', -.62, -.40, -.79, -.77, 1.0, 1.05)
def lathe_x(x, y, r, s, arch=0):
    P = lambda R_, X: [(X, y+R_*math.cos(k*math.pi/9), r+R_*math.sin(k*math.pi/9)) for k in range(18)]; A, B = P(r, x-s*.12), P(r, x+s*.06)
    for k in range(18): f = [A[k], A[(k+1) % 18], B[(k+1) % 18], B[k]]; flat('caoutchouc', f if s < 0 else f[::-1])
    if arch: C = P(arch, x+s*.097); flat('noir', C if s > 0 else C[::-1]); return
    C = P(r, x+s*.06); flat('caoutchouc', C if s > 0 else C[::-1]); C = P(r*.6, x+s*.065); flat('chrome', C if s > 0 else C[::-1])
for k in ('taxi', 'blanche', 'bleue'): zone('Voiture_'+k); car(k)
# limites du quartier
for b in ((-36.9, -36.5, -10, 20), (36.5, 36.9, -10, 20), (-20, 20, 46.5, 47), (-20, 20, -41.5, -41)): col(*b, 0, 12)

# ------------------------------------------------------------------ vers Blender
def material(n, img=None):
    m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .9; b.inputs['Specular IOR Level'].default_value = 0
    if img:
        i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(os.path.join(ART, img), check_existing=True); i.name = 'peinture'; i.image.alpha_mode = 'CHANNEL_PACKED'; t.links.new(i.outputs[0], b.inputs['Base Color'])
        if n in ('atlas', 'facades'): g = t.nodes.new('ShaderNodeUVMap'); g.uv_map = 'Vitres'; x = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(g.outputs[0], x.inputs[0]); j = t.nodes.new('ShaderNodeMath'); j.operation = 'MULTIPLY'; j.inputs[1].default_value = 2.6; t.links.new(x.outputs[0], j.inputs[0]); k = t.nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; t.links.new(j.outputs[0], k.inputs[1]); t.links.new(i.outputs[1], k.inputs[0]); t.links.new(i.outputs[0], b.inputs['Emission Color']); t.links.new(k.outputs[0], b.inputs['Emission Strength'])
    else: b.inputs['Base Color'].default_value = (.05, .055, .08, 1)
    return m
MT = dict(atlas=material('atlas', 'Tokyo-atlas.png'), facades=material('facades', 'Tokyo-facades.png'), asphalte=material('asphalte', 'Tokyo-asphalte.png'), paves=material('paves', 'Tokyo-paves.png'), flaque=material('flaque'))
tri = 0
for z, ms in groups.items():
    me = bpy.data.meshes.new(z); vs, fs, uvs, mi, gl = [], [], [], [], []
    for k, (mn, L) in enumerate(ms.items()):
        for p, u, g in L: i = len(vs); vs += p; fs.append(range(i, i+len(p))); uvs += u; gl += [g, 0]*len(p); mi.append(k); tri += len(p)-2
    me.from_pydata(vs, [], [list(f) for f in fs]); l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', [c for u in uvs for c in u]); l = me.uv_layers.new(name='Vitres'); l.data.foreach_set('uv', gl); me.uv_layers.active_index = 0; me.polygons.foreach_set('material_index', mi); [me.materials.append(MT[k]) for k in ms]; me.validate()
    bpy.context.collection.objects.link(bpy.data.objects.new('Tokyo_'+z, me))
def slice_mesh(name, step, zmax, mats=None):
    """découpe les grandes faces : la lumière est rangée aux sommets, il en faut assez pour voir les halos"""
    me = bpy.data.meshes['%s' % name]; bm = bmesh.new(); bm.from_mesh(me); lo = [min(v.co[i] for v in bm.verts) for i in range(3)]; hi = [max(v.co[i] for v in bm.verts) for i in range(3)]; hi[2] = min(hi[2], zmax)
    for ax in range(3):
        n = V([float(i == ax) for i in range(3)]); c = math.floor(lo[ax]/step)*step+step/2
        while c < hi[ax]:
            F = [f for f in bm.faces if min(v.co[ax] for v in f.verts) < c-1e-4 and max(v.co[ax] for v in f.verts) > c+1e-4 and max(v.co[ax] for v in f.verts)-min(v.co[ax] for v in f.verts) > step*.9 and (mats is None or me.materials[f.material_index].name in mats)]
            if F: bmesh.ops.bisect_plane(bm, geom=F+list({e for f in F for e in f.edges})+list({v for f in F for v in f.verts}), plane_co=n*c, plane_no=n)
            c += step
    bm.to_mesh(me); bm.free()
slice_mesh('Sol', 1.2, 9, ('paves',)); slice_mesh('Bar', .8, 4); slice_mesh('Sanctuaire', 1.5, 4)
cb = bmesh.new()
for x0, x1, y0, y1, z0, z1, M in cols: r = bmesh.ops.create_cube(cb, size=1); T = Matrix.Translation(((x0+x1)/2, (y0+y1)/2, (z0+z1)/2)) @ Matrix.Diagonal((x1-x0, y1-y0, z1-z0, 1)); bmesh.ops.transform(cb, matrix=(M @ T) if M else T, verts=r['verts'])
me = bpy.data.meshes.new('Collision'); cb.to_mesh(me); bpy.context.collection.objects.link(bpy.data.objects.new('Collision', me))
print('triangles', tri, {k: sum(len(p)-2 for L in m.values() for p, *_ in L) for k, m in groups.items()}, 'boites', len(cols))
bpy.ops.wm.save_as_mainfile(filepath=OUT)
