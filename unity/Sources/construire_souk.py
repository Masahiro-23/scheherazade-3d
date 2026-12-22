"""Souk gris : volumes simples. python3 construire_souk.py dossier_sortie [apercu.blend]
Repère Blender : +Y = on avance dans la ruelle, X = droite, Z = haut. Dans la scène Unity : (x, y, z) devient (x, z, y)."""
import bpy, bmesh, json, math, os, random, sys
from mathutils import Matrix, Vector
out = sys.argv[1]
R = random.Random(7)
bpy.ops.wm.read_factory_settings(use_empty=True)

PAL = dict(mur='#C9744F', mur2='#D88B62', mur3='#B9603F', creme='#E6C79C', sol='#B08B68', pave='#9C7A5B', bois='#6B4128',
           bois2='#8A5A38', sombre='#3A2620', osier='#C49A5A', rouge='#B23A2E', bleu='#2F6E8E', vert='#5E8A4A', ocre='#E0A030',
           orange='#D9682B', violet='#6A4A78', laiton='#D8A544', tissu='#EFE3CC', peau='#A9714B', lampe='#FFD27A')
def rgb(h): return [int(h[i:i+2], 16) / 255 for i in (1, 3, 5)]
def lin(c): return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
MATS = {}
for k, h in PAL.items():
    m = bpy.data.materials.new(k); m.diffuse_color = [lin(c) for c in rgb(h)] + [1]; MATS[k] = m

zones, cols = {}, []           # zone -> {couleur: bmesh}
Z = 'A'
def bm_for(c):
    return zones.setdefault(Z, {}).setdefault(c, bmesh.new())
def col(x0, x1, y0, y1, z0, z1): cols.append((x0, x1, y0, y1, z0, z1))
def box(c, x0, x1, y0, y1, z0, z1, solid=False, M=None):
    bm = bm_for(c); r = bmesh.ops.create_cube(bm, size=1)
    T = Matrix.Translation(((x0+x1)/2, (y0+y1)/2, (z0+z1)/2)) @ Matrix.Diagonal((x1-x0, y1-y0, z1-z0, 1))
    bmesh.ops.transform(bm, matrix=(M @ T) if M else T, verts=r['verts'])
    if solid: col(x0, x1, y0, y1, z0, z1)
def cone(c, x, y, z0, z1, r0, r1, n=12, M=None):
    bm = bm_for(c); r = bmesh.ops.create_cone(bm, segments=n, radius1=r0, radius2=r1, depth=z1-z0, cap_ends=True)
    T = Matrix.Translation((x, y, (z0+z1)/2)); bmesh.ops.transform(bm, matrix=(M @ T) if M else T, verts=r['verts'])
def ball(c, x, y, z, r, s=(1, 1, 1)):
    bm = bm_for(c); q = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
    bmesh.ops.transform(bm, matrix=Matrix.Translation((x, y, z)) @ Matrix.Diagonal((*s, 1)), verts=q['verts'])
def poly(c, pts):
    bm = bm_for(c); bm.faces.new([bm.verts.new(p) for p in pts])

def arch_pts(w, h, n=10):
    """arc en fer à cheval, dans le plan (largeur, hauteur)"""
    r = w * .56; zc = h - r; a0 = math.asin(min(1, (w/2) / r)); pts = [(-w/2, 0)]
    for i in range(n+1):
        a = -math.pi/2 - a0 - (2*math.pi - 2*a0) * i / n
        a = math.pi + (math.pi/2 - a0) - (math.pi + 2*(math.pi/2 - a0)) * i / n
        pts.append((r*math.cos(a), zc + r*math.sin(a)))
    pts.append((w/2, 0)); return pts
def arch_panel(c, side, xw, y, w, h, off=.04):
    """porte ou fenêtre en arc posée sur un mur x = xw ; side = +1 si le mur regarde vers +X"""
    P = arch_pts(w, h); x = xw + side*off
    q = [(x, y + side*a, b) for a, b in P]; poly(c, q)

def lantern(x, y, z, s=1.0):
    box('sombre', x-.008, x+.008, y-.008, y+.008, z+.3*s, z+.95*s)
    cone('laiton', x, y, z+.16*s, z+.34*s, .13*s, .02*s, 8); cone('lampe', x, y, z-.1*s, z+.16*s, .10*s, .13*s, 8); cone('laiton', x, y, z-.2*s, z-.1*s, .02*s, .10*s, 8)
def basket(x, y, z, r, c):
    cone('osier', x, y, z, z+r*1.0, r*.78, r, 14); cone(c, x, y, z+r*.97, z+r*1.75, r*.9, .01, 14)
def rug(side, xw, y, z, w, h):
    n = 7; cs = [R.choice(['rouge', 'bleu', 'ocre', 'tissu', 'orange', 'violet']) for _ in range(4)]; cs = cs + cs[-2::-1]
    for i in range(n):
        a, b = xw + side*.03, xw + side*.07
        box(cs[i], min(a, b), max(a, b), y-w/2, y+w/2, z+h*i/n, z+h*(i+1)/n)
def awning(side, xw, y0, y1, z=2.95, d=1.25):
    M = Matrix.Translation((xw, 0, z)) @ Matrix.Rotation(side*math.radians(17), 4, 'Y')
    n = 7
    for i in range(n):
        a, b = side*(d*i/n), side*(d*(i+.86)/n); box('bois2', min(a, b), max(a, b), y0, y1, 0, .04, M=M)
    for y in (y0+.08, (y0+y1)/2, y1-.08):
        box('bois', min(0, side*d), max(0, side*d), y-.04, y+.04, -.09, 0, M=M)
def stall(side, xw, y0, y1):
    """étal bas contre le mur"""
    d = .85; a, b = xw + side*.02, xw + side*d; x0, x1 = min(a, b), max(a, b)
    box('bois', x0, x1, y0, y1, 0, .62); col(x0, x1, y0, y1, 0, 1.2)
    box('bois2', x0-.03, x1+.03, y0-.03, y1+.03, .62, .67)
    y = y0 + .3; k = R.choice(['epices', 'fruits', 'babouches', 'tapis'])
    while y < y1 - .22:
        for j in (0, 1):
            x = xw + side*(.24 + .4*j); z = .67 + .14*(1-j)
            if k == 'epices': basket(x, y, z, .19, R.choice(['orange', 'ocre', 'rouge', 'vert']))
            elif k == 'fruits':
                c = R.choice(['orange', 'vert', 'violet', 'rouge']); cone('osier', x, y, z, z+.13, .15, .19, 12)
                for _ in range(5): ball(c, x+R.uniform(-.09, .09), y+R.uniform(-.09, .09), z+.16+R.uniform(0, .05), .062)
            elif k == 'babouches':
                for s in (-.06, .06): ball(R.choice(['rouge', 'ocre', 'bleu', 'vert', 'violet']), x, y+s, z+.05, .055, (2.3, .85, .8))
            else:
                for t in range(4): box(R.choice(['rouge', 'bleu', 'ocre', 'tissu', 'violet']), x-.17, x+.17, y-.19, y+.19, z+.07*t, z+.07*t+.06)
        y += .43
def facade(side, xw, y0, y1, depth, plain=False):
    """bâtiment dont la façade est en x = xw et regarde vers side"""
    h = R.uniform(4.8, 7.6); c = R.choice(['mur', 'mur2', 'mur3', 'mur']); a, b = xw, xw - side*depth
    box(c, min(a, b), max(a, b), y0, y1, 0, h, True)
    e, f = xw + side*.06, xw - side*.25; box('creme', min(e, f), max(e, f), y0, y1, h-.12, h+.06)
    n = int((y1-y0)/.7)
    for i in range(n):
        y = y0 + .35 + i*(y1-y0-.35)/max(n, 1); box(c, min(a, a-side*.22), max(a, a-side*.22), y, y+.34, h+.06, h+.42)
    if plain: return
    L = y1-y0; ym = (y0+y1)/2
    for y in ([ym] if L < 4 else [y0+L*.28, y0+L*.72]):
        z = 3.65 + R.uniform(0, .35)
        P = arch_pts(.8, 1.2); poly('creme', [(xw+side*.03, y+side*u*1.25, z-.1+v*1.14) for u, v in P]); poly('sombre', [(xw+side*.05, y+side*u, z+v) for u, v in P])
    kind = R.random()
    if kind < .62:
        w = min(L-.8, 3.4); awning(side, xw, ym-w/2, ym+w/2); stall(side, xw, ym-w/2+.1, ym+w/2-.1)
        box('sombre', *(sorted((xw+side*.01, xw+side*.03))), ym-w/2+.1, ym+w/2-.1, .67, 2.75)
        for q in range(3): lantern(xw+side*(.75+.2*(q % 2)), ym-w/2+.5+q*(w-1)/2, 1.98+.12*(q % 2), .8)
    elif kind < .85:
        poly('creme', [(xw+side*.03, ym+side*u*1.22, v*1.09) for u, v in arch_pts(1.3, 2.5)]); poly('bois', [(xw+side*.05, ym+side*u, v) for u, v in arch_pts(1.3, 2.5)])
        if L > 4: rug(side, xw, y0+.95, 1.0, 1.0, 1.8); rug(side, xw, y1-.95, .9, 1.0, 1.9)
    else:
        for y in (y0+L*.25, ym, y0+L*.75): rug(side, xw, y, .8, min(1.05, L/4), 2.0)
def row(side, xw, y0, y1, depth):
    y = y0
    while y < y1-.01:
        l = R.uniform(3.6, 5.4)
        if y1-y-l < 3: l = y1-y
        facade(side, xw, y, y+l, depth); y += l
def lattice(x0, x1, y0, y1, z):
    n = int((y1-y0)/.36)
    for i in range(n): box('bois2', x0, x1, y0+i*.36, y0+i*.36+.13, z, z+.03)
    for x in (x0+.7, (x0+x1)/2, x1-.7): box('bois', x-.05, x+.05, y0, y1, z-.09, z)
    for y in (y0, (y0+y1)/2, y1): box('bois', x0, x1, y-.07, y+.07, z-.22, z-.09)
def person(x, y, ang, robe, hat='tissu'):
    """mannequin en djellaba"""
    M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(ang, 4, 'Z')
    for c, z0, z1, r0, r1 in ((robe, .05, .95, .29, .2), (robe, .95, 1.4, .2, .235), (robe, 1.4, 1.5, .235, .07), ('peau', 1.46, 1.56, .055, .055)):
        cone(c, 0, 0, z0, z1, r0, r1, 14, M=M)
    ball('peau', x, y, 1.65, .115, (1, 1, 1.15)); ball(hat, x, y, 1.745, .135, (1, 1, .55))
    for s in (-1, 1):
        A = M @ Matrix.Translation((s*.24, 0, 1.4)) @ Matrix.Rotation(math.radians(-22), 4, 'X') @ Matrix.Rotation(s*math.radians(-7), 4, 'Y'); cone(robe, 0, 0, -.55, 0, .085, .07, 10, M=A)
        p = A @ Vector((0, 0, -.6)); ball('peau', p.x, p.y, p.z, .055)
        q = M @ Vector((s*.1, .06, .04)); ball('bois2', q.x, q.y, q.z, .07, (1, 1.5, .6))

W = 2.6                                     # demi-largeur de la ruelle principale
# --- sol
Z = 'Sol'
box('sol', -40, 40, -20, 100, -.3, 0); col(-40, 40, -20, 100, -.3, 0)
def paving(x0, x1, y0, y1):
    y, k = y0, 0
    while y < y1-.05:
        x = x0 - (.35 if k % 2 else 0)
        while x < x1:
            a, b = max(x, x0)+.02, min(x+.7, x1)-.02
            if b-a > .1 and R.random() < .86: poly(R.choice(['pave', 'pave', 'sol', 'osier'] if R.random() < .12 else ['pave']), [(a, y+.02, .012), (b, y+.02, .012), (b, y+.43, .012), (a, y+.43, .012)])
            x += .7
        y += .45; k += 1
paving(-1.8, 1.8, 0, 44); paving(-9, 9, 47, 65)
# --- ruelle A (y 0 à 44), échoppe à gauche entre 18 et 24
SH0, SH1 = 18.0, 24.0
Z = 'A1'; row(1, -W, 0, SH0, 7); row(-1, W, 0, 4.5, 6); row(-1, W, 9.5, 22, 4.6); lattice(-W, W, 11, 16.5, 4.35)
Z = 'A2'; row(1, -W, SH1, 44, 7); row(-1, W, 22, 44, 4.6); lattice(-W, W, 27, 33, 4.35)
box('mur3', -W-6, W+13, -1.2, 0, 0, 6.2, True)
poly('creme', [(-u*1.15, .03, v*1.07) for u, v in arch_pts(2.4, 3.6)]); poly('bois', [(-u, .05, v) for u, v in arch_pts(2.4, 3.6)])
# --- traverse (y 4.5 à 9.5) et ruelle B (x 8 à 12)
Z = 'B1'
row(1, 8, 9.6, 24, 4.6); row(-1, 12.4, 0, 24, 6); box('mur3', 8, 12.4, 3.4, 4.5, 0, 6, True); lattice(8, 12.4, 13, 18, 4.35)
Z = 'B2'; row(1, 8, 24, 43.9, 4.6); row(-1, 12.4, 24, 44, 6); lattice(8, 12.4, 31, 36, 4.35)
# --- place (y 44 à 68)
Z = 'Place'
row(1, -14, 44, 68, 7); row(-1, 17, 44, 68, 7)
box('mur2', -21, -W-7, 43, 44, 0, 6.5, True); box('mur', -W-7, -W, 43.6, 44, 0, 6.2, True); box('mur', 18, 24, 43, 44, 0, 6, True); box('mur3', 12.4, 18.4, 43.6, 44, 0, 6.4, True)
# mur du fond et porte monumentale
box('mur2', -21, -2.2, 68, 69.4, 0, 6.8, True); box('mur2', 2.2, 24, 68, 69.4, 0, 6.8, True); box('mur2', -2.2, 2.2, 68, 69.4, 4.6, 8.2)
box('creme', -3.1, -2.2, 67.85, 69.5, 0, 8.4); box('creme', 2.2, 3.1, 67.85, 69.5, 0, 8.4); box('creme', -3.3, 3.3, 67.8, 69.5, 8.2, 8.6)
box('bois', -2.2, 2.2, 68.6, 68.8, 0, 4.6, True)
# fontaine
cone('creme', 0, 55, 0, .5, 1.9, 1.9, 8); cone('bleu', 0, 55, .5, .52, 1.6, 1.6, 8); cone('creme', 0, 55, .5, 1.5, .22, .16, 8); cone('creme', 0, 55, 1.45, 1.62, .3, .75, 8); ball('laiton', 0, 55, 1.75, .14); col(-1.7, 1.7, 53.3, 56.7, 0, 1)
# étals couverts de la place
for (x, y) in ((-8, 50), (-8, 60), (8.5, 51), (8.5, 61), (-3.5, 62.5)):
    c = R.choice(['rouge', 'bleu', 'ocre', 'vert'])
    for sx in (-1.2, 1.2):
        for sy in (-.9, .9): box('bois', x+sx-.04, x+sx+.04, y+sy-.04, y+sy+.04, 0, 2.3)
    for i in range(6): box(c if i % 2 else 'tissu', x-1.4+i*2.8/6, x-1.4+(i+1)*2.8/6, y-1.1, y+1.1, 2.3, 2.36)
    box('bois2', x-1.1, x+1.1, y-.4, y+.4, 0, .75); col(x-1.1, x+1.1, y-.4, y+.4, 0, 1.3)
    for i in range(5): basket(x-.85+i*.42, y, .75, .18, R.choice(['orange', 'ocre', 'rouge', 'vert', 'violet']))
# minaret au loin
Z = 'Minaret'
box('mur2', -3, 3, 80, 86, 0, 24); box('creme', -3.15, 3.15, 79.85, 86.15, 23.4, 24.4); box('bleu', -3.18, 3.18, 79.82, 86.18, 22.4, 23.2); box('mur2', -1.5, 1.5, 81.5, 84.5, 24.4, 30); box('creme', -1.65, 1.65, 81.35, 84.65, 29.7, 30.2)
ball('laiton', 0, 83, 31, 1.15); ball('laiton', 0, 83, 32.5, .45); ball('laiton', 0, 83, 33.2, .28)
for z in (6, 12, 18):
    for x in (-1.3, 1.3): poly('sombre', [(x-u, 79.97, z+v) for u, v in arch_pts(1.1, 2.4)])
# --- échoppe : on y entre depuis la ruelle A
Z = 'Echoppe'
X0, X1 = -9.0, -W; D0, D1 = 19.9, 22.1        # porte de 2,2 m
box('mur2', X0-.4, X0, SH0, SH1, 0, 6, True); box('mur', X0, X1, SH0, SH0+.3, 0, 6, True); box('mur', X0, X1, SH1-.3, SH1, 0, 6, True)
box('mur2', X1-.35, X1, SH0+.3, D0, 0, 6, True); box('mur2', X1-.35, X1, D1, SH1-.3, 0, 6, True); box('mur2', X1-.35, X1, D0, D1, 2.75, 6)
box('bois', X1-.4, X1+.05, D0-.14, D0, 0, 2.9); box('bois', X1-.4, X1+.05, D1, D1+.14, 0, 2.9); box('bois', X1-.4, X1+.05, D0-.14, D1+.14, 2.75, 2.92)
box('creme', X0, X1, SH0, SH1, 3.4, 3.5); box('mur3', X0, X1, SH0, SH1, 5.9, 6)
for y in (19, 20.5, 22, 23.2): box('bois', X0, X1-.35, y-.07, y+.07, 3.22, 3.4)
awning(1, X1, SH0+.4, SH1-.4, 3.35, 1.3)
box('rouge', -7.0, -3.6, 19.8, 22.2, .005, .02); box('ocre', -6.8, -3.8, 20.0, 22.0, .02, .025); box('bleu', -6.4, -4.2, 20.4, 21.6, .025, .03)
box('bois2', -7.75, -7.05, 19.2, 22.2, 0, .95); box('bois', -7.8, -7.0, 19.15, 22.25, .95, 1.0); col(-7.8, -7.0, 19.0, 22.4, 0, 1.4)   # comptoir
for i in range(4): basket(-7.4, 19.5+i*.36, 1.0, .15, ['orange', 'ocre', 'rouge', 'vert'][i])
box('laiton', -7.5, -7.3, 21.5, 21.7, 1, 1.05); box('laiton', -7.41, -7.39, 21.59, 21.61, 1.05, 1.5); box('laiton', -7.42, -7.38, 21.3, 21.9, 1.48, 1.51)
for z in (.6, 1.15, 1.7, 2.25):                                  # étagères
    box('bois', X0, X0+.4, SH0+.4, SH1-.4, z, z+.04)
    y = SH0+.65
    while y < SH1-.6:
        k = R.random()
        if k < .5: c = R.choice(['bleu', 'vert', 'orange', 'laiton', 'rouge']); ball(c, X0+.2, y, z+.17, .12, (1, 1, 1.1)); cone(c, X0+.2, y, z+.26, z+.38, .04, .06, 8)
        else:
            for t in range(3): box(R.choice(['rouge', 'bleu', 'ocre', 'tissu', 'violet']), X0+.05, X0+.36, y-.15, y+.15, z+.04+.08*t, z+.11+.08*t)
        y += .42
for x, s in ((-4, 1), (-5.4, 1.2), (-6.6, 1)): lantern(x, 21, 2.15, s)
for x in (-7.2, -5.6, -4.1):
    for i in range(5): box(['rouge', 'ocre', 'bleu', 'ocre', 'rouge'][i], x-.55, x+.55, SH1-.36, SH1-.32, .9+i*.36, .9+(i+1)*.36)
for x in (-3.6, -4.3, -5.0): basket(x, SH0+.75, 0, .3, R.choice(['orange', 'ocre', 'rouge', 'vert']))
col(-5.4, -3.2, SH0+.3, SH0+1.1, 0, .8)
# --- passants immobiles
Z = 'Passants'
for x, y, a, c in ((1.45, 14.2, 2.0, 'bleu'), (1.5, 15.3, .9, 'tissu'), (-1.3, 30, -1.2, 'ocre'), (1.2, 38, 2.4, 'rouge'), (-3.2, 52, .3, 'tissu'), (-3.9, 53, -1.6, 'violet'), (4.2, 57, 1.1, 'bleu'), (9.3, 27, 0, 'ocre'), (6.4, 61.2, -1.5, 'tissu')):
    person(x, y, a, c, R.choice(['tissu', 'rouge', 'bleu'])); col(x-.25, x+.25, y-.25, y+.25, 0, 1.8)

def flush(name, mats):
    me = bpy.data.meshes.new(name); keys = list(mats); full = bmesh.new()
    for i, k in enumerate(keys):
        b = mats[k]; bmesh.ops.recalc_face_normals(b, faces=[f for f in b.faces if len(f.edges[0].link_faces) > 1])
        for f in b.faces: f.material_index = i
        t = bpy.data.meshes.new('t'); b.to_mesh(t); full.from_mesh(t); bpy.data.meshes.remove(t)
    full.to_mesh(me); [me.materials.append(MATS[k]) for k in keys]
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
for z, m in zones.items(): flush('Souk_'+z, m)
# marchand : objet à part, pour pouvoir le remplacer
zones = {}; Z = 'Marchand'; person(0, 0, 0, 'creme', 'bleu'); flush('Marchand', zones['Marchand'])
cb = bmesh.new()
for x0, x1, y0, y1, z0, z1 in cols:
    r = bmesh.ops.create_cube(cb, size=1); bmesh.ops.transform(cb, matrix=Matrix.Translation(((x0+x1)/2, (y0+y1)/2, (z0+z1)/2)) @ Matrix.Diagonal((x1-x0, y1-y0, z1-z0, 1)), verts=r['verts'])
me = bpy.data.meshes.new('Collision'); cb.to_mesh(me); bpy.context.collection.objects.link(bpy.data.objects.new('Collision', me))
for o in bpy.data.objects: o.select_set(True)
bpy.ops.export_scene.fbx(filepath=os.path.join(out, 'Souk.fbx'), use_selection=True, object_types={'MESH'}, apply_scale_options='FBX_SCALE_ALL', bake_space_transform=True, bake_anim=False, mesh_smooth_type='FACE', use_triangles=True)
json.dump(dict(couleurs=[dict(nom=k, hex=v) for k, v in PAL.items()]), open(os.path.join(out, 'palette.json'), 'w'), indent=1)
print('triangles', sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects), 'boites', len(cols))
if len(sys.argv) > 2: bpy.ops.wm.save_as_mainfile(filepath=sys.argv[2])
