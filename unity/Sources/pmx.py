"""Lecteur PMX minimal pour Blender : maillage, UV, textures, os et poids (assez pour les personnages CC0 de VRoid)."""
import bpy, os, struct
from mathutils import Vector


class R:
    def __init__(s, b): s.b, s.i = b, 0
    def u(s, f):
        n = struct.calcsize('<'+f); v = struct.unpack_from('<'+f, s.b, s.i); s.i += n; return v if len(v) > 1 else v[0]
    def t(s, enc):
        n = s.u('i'); v = s.b[s.i:s.i+n].decode(enc); s.i += n; return v


def read(path):
    r = R(open(path, 'rb').read()); assert r.b[:4] == b'PMX '; r.i = 4; r.u('f'); n = r.u('B'); g = [r.u('B') for _ in range(n)]
    enc = 'utf-16-le' if g[0] == 0 else 'utf-8'; add, vi, ti, mi, bi, moi, ri = g[1:8]
    S = {1: 'b', 2: 'h', 4: 'i'}; V = {1: 'B', 2: 'H', 4: 'i'}
    for _ in range(4): r.t(enc)
    verts = []
    for _ in range(r.u('i')):
        p, nr, uv = r.u('3f'), r.u('3f'), r.u('2f')
        if add: r.i += 16*add
        k = r.u('B'); b = S[bi]
        if k == 0: w = [(r.u(b), 1.)]
        elif k == 1: a, c = r.u(b), r.u(b); f = r.u('f'); w = [(a, f), (c, 1-f)]
        elif k in (2, 4): q = [r.u(b) for _ in range(4)]; f = r.u('4f'); w = list(zip(q, f))
        else: a, c = r.u(b), r.u(b); f = r.u('f'); r.i += 36; w = [(a, f), (c, 1-f)]
        r.u('f'); verts.append((p, nr, uv, w))
    idx = [r.u(V[vi]) for _ in range(r.u('i'))]; tex = [r.t(enc) for _ in range(r.u('i'))]; mats = []
    for _ in range(r.u('i')):
        nm = r.t(enc); r.t(enc); col = r.u('4f'); r.i += 12+4+12+1+16+4; t = r.u(S[ti]); r.u(S[ti]); r.u('B')
        r.u('B') if r.u('B') else r.u(S[ti]); r.t(enc); mats.append((nm, col, tex[t] if t >= 0 else None, r.u('i')))
    bones = []
    for _ in range(r.u('i')):
        nm = r.t(enc); en = r.t(enc); p = r.u('3f'); par = r.u(S[bi]); r.u('i'); fl = r.u('H')
        tail = r.u(S[bi]) if fl & 1 else r.u('3f')
        if fl & 0x300: r.u(S[bi]); r.u('f')
        if fl & 0x400: r.i += 12
        if fl & 0x800: r.i += 24
        if fl & 0x2000: r.u('i')
        if fl & 0x20:
            r.u(S[bi]); r.u('i'); r.u('f')
            for _ in range(r.u('i')):
                r.u(S[bi])
                if r.u('B'): r.i += 24
        bones.append((nm, en, p, par, tail))
    return verts, idx, mats, bones


def load(path, height=None):
    """-> (armature, maillage) ; pieds à z = 0, regard vers -Y"""
    verts, idx, mats, bones = read(path); d = os.path.dirname(path); name = os.path.basename(path)[:-4]
    ys = [v[0][1] for v in verts]; s = (height or .08*(max(ys)-min(ys))) / (max(ys)-min(ys)); y0 = min(ys)
    c = lambda p: Vector((p[0]*s, p[2]*s, (p[1]-y0)*s))
    me = bpy.data.meshes.new(name); me.from_pydata([c(v[0]) for v in verts], [], [(idx[i], idx[i+2], idx[i+1]) for i in range(0, len(idx), 3)])
    uv = me.uv_layers.new(name='UVMap')
    for l in me.loops: q = verts[l.vertex_index][2]; uv.data[l.index].uv = (q[0], 1-q[1])
    f = 0
    for k, (nm, col, t, n) in enumerate(mats):
        m = bpy.data.materials.new(nm); m.diffuse_color = col; m['texture'] = os.path.join(d, t.replace('\\', '/')) if t else ''; me.materials.append(m)
        for i in range(f, f+n//3): me.polygons[i].material_index = k; me.polygons[i].use_smooth = True
        f += n//3
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    names = []
    for b in bones: names.append(b[1] or b[0])
    gs = [o.vertex_groups.new(name=n) for n in names]
    for i, v in enumerate(verts):
        for b, w in v[3]:
            if b >= 0 and w > 0: gs[b].add([i], w, 'ADD')
    ar = bpy.data.armatures.new(name+'-os'); a = bpy.data.objects.new(name+'-os', ar); bpy.context.collection.objects.link(a)
    bpy.context.view_layer.objects.active = a; bpy.ops.object.mode_set(mode='EDIT'); eb = []
    for i, b in enumerate(bones):
        e = ar.edit_bones.new(names[i]); e.head = c(b[2])
        t = c(bones[b[4]][2]) if isinstance(b[4], int) and b[4] >= 0 else e.head + Vector((b[4][0]*s, b[4][2]*s, b[4][1]*s)) if not isinstance(b[4], int) else e.head
        e.tail = t if (t-e.head).length > .005 else e.head + Vector((0, 0, .03)); eb.append(e)
    for i, b in enumerate(bones):
        if b[3] >= 0: eb[i].parent = eb[b[3]]
    bpy.ops.object.mode_set(mode='OBJECT'); o.parent = a; o.modifiers.new('os', 'ARMATURE').object = a
    return a, o
