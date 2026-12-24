"""Yuki, l'artisan et les passants : personnages libres (CC0, VRoid) rhabillés, allégés, sur le squelette commun.
python3 passants.py dossier_pmx mixamo-library.glb Assets/Art [nom ...]"""
import bpy, sys, os, glob, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector
from PIL import Image
import pmx
from mouvement import squelette, reporter, exporter
src, lib, art = sys.argv[1:4]; only = sys.argv[4:]
F, H = 'HairSample_Female', 'HairSample_Male'
hx = lambda s: np.array([int(s[i:i+2], 16) for i in (0, 2, 4)])/255.
INDIGO, NUIT, CREME, BLANC, ROUGE = map(hx, ('2f4470', '232c45', 'e9dfc8', 'eef0f4', '9c3436'))
st = lambda v, a, b: (lambda t: t*t*(3-2*t))(np.clip((v-a)/(b-a), 0, 1))
mix = lambda a, b, k: a*(1-k[..., None])+b*k[..., None]

# Chaque habit rend la couleur voulue en un point du modèle (x, y vers l'arrière, z), sachant sa clarté d'origine l.
def kimono(p, l):
    x, y, z = np.moveaxis(p, -1, 0); c = np.broadcast_to(INDIGO, p.shape).copy(); ax = np.abs(x)
    v = .062*np.clip((z-1.25)/.12, 0, 1.1); front = st(-y, -.02, .0)*st(z, 1.22, 1.235)
    c = mix(c, CREME, front*(1-st(ax, v+.013, v+.017))); c = mix(c, BLANC, front*(1-st(ax, v-.004, v)))            # col croisé, linge blanc dessous
    c = mix(c, hx('f6dccf'), np.maximum(front*(1-st(ax, v-.022, v-.018)), st(z, 1.375, 1.385)*(1-st(ax, .085, .095))))            # la peau du cou
    c = mix(c, BLANC, ((y < .02) & (ax < .125+.03*st(z, .98, .6)) & (z > .58) & (z < 1.02))*1.); return mix(c, ROUGE, ((z > .985) & (z < 1.065) & (ax < .2))*1.)
def samue(p, l):
    x, y, z = np.moveaxis(p, -1, 0); c = np.broadcast_to(INDIGO*1.15, p.shape).copy(); ax = np.abs(x)
    return mix(c, BLANC, ((y < 0) & (ax < .07*st(z, 1.2, 1.42)) & (z > 1.2))*1.)
def tablier(p, l):
    x, y, z = np.moveaxis(p, -1, 0); c = np.broadcast_to(hx('30333c'), p.shape).copy(); c = mix(c, NUIT*1.1, ((z > .52) & (y < .06))*1.); return mix(c, hx('a98a5c'), (z > .97)*1.)
uni = lambda s: lambda p, l: np.broadcast_to(hx(s), p.shape)
def deux(bas, haut, z0):
    return lambda p, l: mix(np.broadcast_to(hx(bas), p.shape), hx(haut), (p[..., 2] > z0)*1.)
def bandeau(cheveux, z0):
    return lambda p, l: mix(np.broadcast_to(hx(cheveux), p.shape), BLANC, ((p[..., 2] > z0) & (p[..., 2] < z0+.045))*1.)

# corps, cheveux empruntés, taille en m, taille de texture, habits par matière
WHO = dict(
    Yuki=dict(base=F, long=1.55,  hair='Sendagaya_Shibu', h=1.60, size=2048, hair_c='1d1a22', top=kimono, shoes='3a2c2a'),
    Artisan=dict(base='Base_Male', hair=None, h=1.70, size=2048, hair_c='8d8d92', band=1, brow='8d8d92', top=samue, bottom=tablier, shoes='2a2526'),
    Homme1=dict(base='Base_Male', hair=H, h=1.74, size=1024, hair_c='1b1a20', top=uni('b9c4d0'), bottom=uni('2b303b'), shoes='26201f'),
    Homme2=dict(base=H, hair='Sakurada_Fumiriya', h=1.77, size=1024, hair_c='3a2a24', top=uni('4b5563'), bottom=uni('5b5446'), shoes='26201f'),
    Homme3=dict(base='Base_Male', hair=H, h=1.71, size=1024, hair_c='2c2320', top=uni('5d86a6'), bottom=uni('38342f'), shoes='26201f'),
    Femme1=dict(base=F, long=1.3,  hair='Sendagaya_Shino', h=1.62, size=1024, hair_c='4a3026', top=deux('7f7f5c', 'b06a86', 1.0), shoes='4a3a34'),
    Femme2=dict(base=F, long=1.12,  hair='Sendagaya_Shibu', h=1.59, size=1024, hair_c='221d24', top=deux('33496b', 'dfe3ea', 1.0), shoes='2a2526'))
KIND = {'颜': 'face', '肌': 'body', '口舌': 'mouth', '眉': 'brow', '睫': 'line', '二重': 'line2', '白目': 'white', '目': 'iris', '目光': 'light', '目光2': 'light2', '髪': 'hair', '髪2': 'hair2', '髪3': 'hair3', '上衣': 'top', '下装': 'bottom', '鞋': 'shoes'}
TILE = dict(face=(1024, 1024), body=(1024, 1024), top=(1024, 1024), bottom=(512, 512), hair=(256, 512), hair2=(256, 512), hair3=(128, 256), shoes=(256, 256), mouth=(128, 128), brow=(512, 128), line=(512, 128), line2=(256, 64), white=(256, 128), iris=(512, 256), light=(256, 128), light2=(128, 64))


def drop(o, keep):
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data); names = [m.name.split('.')[0] for m in o.data.materials]
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(KIND.get(names[f.material_index], '?'))], context='FACES'); bm.to_mesh(o.data); bm.free()


def raster(size, uv, pos):
    """position 3D de chaque texel d'une matière"""
    w, h = size; P = np.full((h, w, 3), np.nan, np.float32)
    for t, q in zip(uv, pos):
        a = np.stack([t[:, 0] % 1.0001*w, (1-t[:, 1] % 1.0001)*h], 1); x0, y0 = np.floor(a.min(0)).astype(int)-2; x1, y1 = np.ceil(a.max(0)).astype(int)+3; x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, w), min(y1, h)
        d = (a[1, 0]-a[0, 0])*(a[2, 1]-a[0, 1])-(a[2, 0]-a[0, 0])*(a[1, 1]-a[0, 1])
        if abs(d) < 1e-6 or x1 <= x0 or y1 <= y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1)+.5-a[0, 0], np.arange(y0, y1)+.5-a[0, 1]); u = (X*(a[2, 1]-a[0, 1])-Y*(a[2, 0]-a[0, 0]))/d; v = (Y*(a[1, 0]-a[0, 0])-X*(a[1, 1]-a[0, 1]))/d
        pad = 2/max(abs(d)**.5, 2); inside = (u > -1e-4) & (v > -1e-4) & (u+v < 1.0001); near = (u > -pad) & (v > -pad) & (u+v < 1+pad); S = P[y0:y1, x0:x1]; q_ = q[0]+u[..., None]*(q[1]-q[0])+v[..., None]*(q[2]-q[0]); k = inside | (near & np.isnan(S[..., 0])); S[k] = q_[k]
    return P


def make(name, c):
    bpy.ops.wm.read_factory_settings(use_empty=True); path = lambda n: glob.glob(f'{src}/{n}/*.pmx')[0]; verts, _, _, bones = pmx.read(path(c['base'])); ys = [v[0][1] for v in verts]; s, y0 = .08, min(ys); B = {b[1] or b[0]: Vector((b[2][0]*s, b[2][2]*s, (b[2][1]-y0)*s)) for b in bones}
    a0, o = pmx.load(path(c['base'])); hairy = lambda k: k.startswith('hair'); parts = [o]
    if c['hair']:
        a1, q = pmx.load(path(c['hair'])); vh, _, _, bh = pmx.read(path(c['hair'])); yh = min(v[0][1] for v in vh); hd = next(b[2] for b in bh if (b[1] or b[0]) == 'head'); shift = B['head']-Vector((hd[0]*s, hd[2]*s, (hd[1]-yh)*s))
        drop(o, lambda k: not hairy(k) and k != '?'); drop(q, hairy)
        for v in q.data.vertices: v.co += shift
        parts.append(q)
    else: drop(o, lambda k: k != '?')
    # la peau cachée sous les habits ne sert à rien et finirait par percer le tissu
    from mathutils.bvhtree import BVHTree
    import bmesh
    kd = [KIND.get(m.name.split('.')[0], '?') for m in o.data.materials]; vs = [v.co.copy() for v in o.data.vertices]; cloth = BVHTree.FromPolygons(vs, [f.vertices[:] for f in o.data.polygons if kd[f.material_index] in ('top', 'bottom', 'shoes')]); bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update()
    out = [f for f in bm.faces if kd[f.material_index] == 'body' and all(cloth.ray_cast(v.co-v.normal*.004, v.normal, .07)[0] for v in f.verts) and cloth.ray_cast(f.calc_center_median()-f.normal*.004, f.normal, .07)[0]]; bmesh.ops.delete(bm, geom=out, context='FACES'); bm.to_mesh(o.data); bm.free(); print('peau cachée', len(out))
    # os : tout ce qui n'est pas dans le squelette commun rejoint son plus proche parent
    side = lambda n: ('Left' if n.startswith('left') else 'Right')
    MAP = dict(hips='Hips', spine='Spine', chest='Spine1', upperChest='Spine2', neck='Neck', head='Head')
    for k in ('left', 'right'): MAP.update({k+a: side(k)+b for a, b in (('Shoulder', 'Shoulder'), ('UpperArm', 'Arm'), ('LowerArm', 'ForeArm'), ('Hand', 'Hand'), ('UpperLeg', 'UpLeg'), ('LowerLeg', 'Leg'), ('Foot', 'Foot'), ('Toes', 'ToeBase'))})
    names = [n for n in MAP.values()]; ix = {n: i for i, n in enumerate(names)}; W = []
    for p, a in zip(parts, (a0, a1) if c['hair'] else (a0,)):
        up = {}
        for b in a.data.bones:
            q = b
            while q and q.name not in MAP: q = q.parent
            up[b.name] = ix[MAP[q.name]] if q else 0
        w = np.zeros((len(p.data.vertices), len(names))); g = [up.get(v.name, 0) for v in p.vertex_groups]
        for v in p.data.vertices:
            for e in v.groups: w[v.index, g[e.group]] += e.weight
        if p is not o: w[:] = 0; w[:, ix['Head']] = 1
        W.append(w)
    J = {}; pt = lambda n: B[n]
    seq = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head']
    for a, b in zip(seq, seq[1:]): J[MAP[a]] = (pt(a), pt(b))
    J['Head'] = (pt('head'), pt('head')+Vector((0, 0, .2)))
    for k in ('left', 'right'):
        for a, b in (('Shoulder', 'UpperArm'), ('UpperArm', 'LowerArm'), ('LowerArm', 'Hand'), ('Hand', 'MiddleProximal'), ('UpperLeg', 'LowerLeg'), ('LowerLeg', 'Foot'), ('Foot', 'Toes')): J[MAP[k+a]] = (pt(k+a), pt(k+b))
        J[MAP[k+'Toes']] = (pt(k+'Toes'), pt(k+'Toes')+Vector((0, -.06, 0)))
    # textures : une seule image par personnage, habits repeints selon la position sur le corps
    tiles = {}
    for p in parts:
        me = p.data; me.calc_loop_triangles(); uv = np.array([l.uv[:] for l in me.uv_layers[0].data]); co = np.array([v.co[:] for v in me.vertices]); mi = np.array([f.material_index for f in me.polygons]); lo = np.array([list(f.loop_indices) for f in me.polygons]); vi = np.array([list(f.vertices) for f in me.polygons])
        for k, m in enumerate(me.materials):
            q = mi == k
            if not q.any(): continue
            kind = KIND[m.name.split('.')[0]]; im = Image.open(m['texture']).convert('RGBA'); im = im.resize(tuple(min(a, b) for a, b in zip(TILE[kind], im.size)), Image.LANCZOS); A = np.asarray(im).astype(np.float32)/255; col = np.array(m.diffuse_color[:3]); col = np.where(col <= .0031, col*12.9, 1.055*np.maximum(col, 1e-6)**(1/2.4)-.055)
            L = A[..., :3].mean(-1); paint = {'top': c['top'], 'bottom': c.get('bottom'), 'shoes': uni(c['shoes'])}.get(kind)
            if hairy(kind): paint = bandeau(c['hair_c'], B['head'].z+.115) if c.get('band') else uni(c['hair_c'])
            if kind == 'brow': paint = uni(c.get('brow', c['hair_c']))
            if kind == 'iris': paint = uni('6a4632')
            if paint is not None:
                P = raster(im.size, uv[lo[q]], co[vi[q]]); P = np.nan_to_num(P, nan=1.2); seen = A[..., 3] > .5
                # clarté ramenée autour de la médiane locale : on garde les plis, pas la couleur d'origine
                big = np.asarray(Image.fromarray((L*255).astype(np.uint8)).resize((max(im.size[0]//32, 2), max(im.size[1]//32, 2)), Image.BOX).resize(im.size, Image.BILINEAR))/255. if kind in ('top', 'bottom') else np.full(L.shape, np.median(L[seen]) if seen.any() else .5)
                f = np.clip((L+.08)/(big+.08), .45, 1.45); f = 1+(f-1)*(.35 if c.get('band') and hairy(kind) else .9 if hairy(kind) else .8); f = np.where((kind == 'top') & (c['top'] is kimono) & (P[..., 2] > 1.27) & (np.abs(P[..., 0]) < .095), 1+(f-1)*.25, f); A[..., :3] = np.clip(paint(P, L)*f[..., None], 0, 1)
            else: A[..., :3] *= col
            tiles[(p.name, k)] = (A, im.size, kind)
    order = sorted(tiles, key=lambda t: -tiles[t][1][1]*4096-tiles[t][1][0]); X = 2048; sky = np.zeros(X, int); at = {}
    for t in order:                                            # rangement glouton par ligne d'horizon
        w, h = tiles[t][1]; best = min(range(0, X-w+1, 64), key=lambda x: (sky[x:x+w].max(), x)); y = int(sky[best:best+w].max()); assert y+h <= X, name; sky[best:best+w] = y+h; at[t] = (best, y)
    atlas = np.zeros((X, X, 4), np.uint8)
    for t, (x, y) in at.items(): A, (w, h), _ = tiles[t]; atlas[y:y+h, x:x+w] = (A*255+.5).astype(np.uint8)
    # le bord transparent garde la couleur de la mèche ou du cil : pas de liseré clair
    im = Image.fromarray(atlas); im = im if c['size'] == X else im.resize((c['size'],)*2, Image.LANCZOS); im.save(f'{art}/{name}.png')
    for p, w in zip(parts, W):
        me = p.data; L = me.uv_layers[0].data
        for f in me.polygons:
            t = (p.name, f.material_index); (x, y), (tw, th) = at[t], tiles[t][1]
            for l in f.loop_indices: u, v = L[l].uv; u, v = min(max(u % 1.0001, .5/tw), 1-.5/tw), min(max(v % 1.0001, .5/th), 1-.5/th); L[l].uv = ((x+u*tw)/X, 1-(y+(1-v)*th)/X)
        kinds = [KIND.get(m.name.split('.')[0], '?') for m in me.materials]
        if 'top' in kinds and c['base'] == F:                  # la jupe suit à moitié les jambes
            vs = {v for f in me.polygons if kinds[f.material_index] == 'top' for v in f.vertices}
            for i in vs:
                x, y, z = me.vertices[i].co; k = float(1-st(z, .55, .95))*.7
                if z < .93 and abs(x) < .33: g = st(z, .93, .55); q = 1-.3*g*(c['long'] > 1.2); me.vertices[i].co = (x*q, (y-.02)*q+.02, .93-(.93-z)*c['long'])
                if z > .95 or abs(x) > .33 and w[i, [ix['LeftHand'], ix['RightHand'], ix['LeftForeArm'], ix['RightForeArm']]].sum() > .2: continue
                r = 1/(1+np.exp(-x/.05)); w[i] = 0; w[i, ix['Hips']] = 1-k; w[i, ix['LeftUpLeg']] = k*r; w[i, ix['RightUpLeg']] = k*(1-r)
        w /= np.maximum(w.sum(1, keepdims=True), 1e-6); p.vertex_groups.clear(); G = [p.vertex_groups.new(name=n) for n in names]
        for i, j in zip(*np.where(w > .004)): G[j].add([int(i)], float(w[i, j]), 'REPLACE')
        p.parent = None; [p.modifiers.remove(m) for m in list(p.modifiers)]
        hair = [k for k, n in enumerate(kinds) if hairy(n)]; body = [k for k, n in enumerate(kinds) if n in ('body', 'top', 'mouth')]
        for ks, goal in ((hair, 4200 if c['size'] == 2048 else 2200), (body, 9000 if c['size'] == 2048 else 3600)):
            n = sum(f.material_index in ks for f in me.polygons)
            if n <= goal or not ks: continue
            g = p.vertex_groups.new(name='simple'); g.add(list({v for f in me.polygons if f.material_index in ks for v in f.vertices}), 1, 'REPLACE'); m = p.modifiers.new('simple', 'DECIMATE'); m.ratio = 1-(n-goal)/len(me.polygons); m.vertex_group = 'simple'; bpy.context.view_layer.objects.active = p; bpy.ops.object.modifier_apply(modifier='simple'); p.vertex_groups.remove(p.vertex_groups['simple']); me = p.data
    bpy.ops.object.select_all(action='DESELECT'); [p.select_set(True) for p in parts]; bpy.context.view_layer.objects.active = o
    if len(parts) > 1: bpy.ops.object.join()
    k = c['h']/max((v.co.z for v in o.data.vertices)); 
    for v in o.data.vertices: v.co *= k
    J = {n: (a*k, b*k) for n, (a, b) in J.items()}; me = o.data; me.materials.clear(); m = bpy.data.materials.new(name); m.use_nodes = True; i = m.node_tree.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(f'{art}/{name}.png'); m.node_tree.links.new(i.outputs[0], m.node_tree.nodes['Principled BSDF'].inputs[0]); me.materials.append(m); me.polygons.foreach_set('material_index', [0]*len(me.polygons))
    [bpy.data.objects.remove(a) for a in (a0,)+((a1,) if c['hair'] else ())]; o.name = me.name = name; arm = squelette(J); o.parent = arm; o.modifiers.new('os', 'ARMATURE').object = arm
    reporter(arm, lib, (('idle', 'Repos'), ('walk', 'Marche')), serre=5); leg = (J['LeftUpLeg'][0]-J['LeftFoot'][0]).length
    bpy.ops.wm.save_as_mainfile(filepath=f'/tmp/{name}.blend'); exporter(arm, o, f'{art}/{name}.fbx', ('Repos', 'Marche')); print('PERSO', name, len(me.polygons), 'faces', round(leg, 3)); return dict(nom=name, taille=c['h'], foulee=round(1.70*leg, 3), yeux=round(J['Head'][0].z+.07, 3))


for n in only or WHO:
    r = make(n, WHO[n]); json.dump(r, open(f'/tmp/{n}.json', 'w'))
if all(os.path.exists(f'/tmp/{n}.json') for n in WHO): json.dump(dict(liste=[json.load(open(f'/tmp/{n}.json')) for n in WHO]), open(f'{art}/personnages.json', 'w'), indent=1)
