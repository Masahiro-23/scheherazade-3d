"""4e étape : squelette, poids, clips Repos / Marche / Course / Saut, export Unity.
python3 animer.py dossier_travail mixamo-library.glb texture.jpg Assets/Art/Heros.fbx"""
import bpy, sys, math, os, numpy as np; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mathutils import Vector, Matrix, Quaternion
from mouvement import squelette, reporter, ranger, exporter
d, lib, tex, out = sys.argv[1:5]; bpy.ops.wm.open_mainfile(filepath=d+'/deplie.blend'); o = bpy.data.objects['Heros']; me = o.data
# couleur d'origine de chaque sommet : sert à reconnaître la sacoche
img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image.name != 'cuisson'); w, h = img.size; px = np.empty(w*h*4, np.float32); img.pixels.foreach_get(px); px = px.reshape(h, w, 4); col = np.zeros((len(me.vertices), 3)); old = me.uv_layers[0].data
for l in me.loops: u, v = old[l.index].uv; col[l.vertex_index] = px[min(int(v*h), h-1), min(int(u*w), w-1), :3]
for v in me.vertices: v.co.x *= -1
me.flip_normals(); me.uv_layers.remove(me.uv_layers[0]); me.materials.clear(); m = bpy.data.materials.new('Heros'); m.use_nodes = True; i = m.node_tree.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(tex); m.node_tree.links.new(i.outputs[0], m.node_tree.nodes['Principled BSDF'].inputs[0]); me.materials.append(m); me.polygons.foreach_set('material_index', [0]*len(me.polygons)); bpy.data.images.remove(bpy.data.images['cuisson'])
Y = .03; J = dict(Hips=((0, Y, .96), (0, Y, 1.05)), Spine=((0, Y, 1.05), (0, Y, 1.15)), Spine1=((0, Y, 1.15), (0, Y, 1.27)), Spine2=((0, Y, 1.27), (0, Y, 1.45)), Neck=((0, Y, 1.45), (0, Y-.01, 1.535)), Head=((0, Y-.01, 1.535), (0, Y-.01, 1.74)));
for s, k in (('Left', 1), ('Right', -1)):
    P = lambda x, y, z: (k*x, y, z)
    J.update({s+'Shoulder': (P(.04, Y, 1.42), P(.18, Y, 1.40)), s+'Arm': (P(.18, Y, 1.40), P(.268, .04, 1.135)), s+'ForeArm': (P(.268, .04, 1.135), P(.302, .0, .87)), s+'Hand': (P(.302, 0, .87), P(.306, -.03, .73)), s+'UpLeg': (P(.095, .005, .93), P(.148, 0, .48)), s+'Leg': (P(.148, 0, .48), P(.166, .035, .11)), s+'Foot': (P(.166, .035, .11), P(.19, -.10, .03)), s+'ToeBase': (P(.19, -.10, .03), P(.2, -.19, .025))})
arm = squelette(J); ad = arm.data; names = list(J); ix = {n: i for i, n in enumerate(names)}
# poids calculés par zones : le modèle est d'un seul bloc, la couleur d'origine dit à quel vêtement appartient chaque sommet
co = np.array([v.co for v in me.vertices]); x, y, z = co.T; ax = np.abs(x); W = np.zeros((len(co), len(names)))
st = lambda v, a, b: (lambda t: t*t*(3-2*t))(np.clip((v-a)/(b-a), 0, 1))
r_, g_, b_c = col.T; blue = (b_c > r_*1.25) & (b_c > .05); dark = (col.max(1) < .1) & ~blue; pale = (r_ > .25) & ~blue
brown = (r_-b_c > .02) & (r_ < .42) & (z > .76) & (z < 1.09) & (x < -.1)
AR = [ix[s+n] for s in ('Left', 'Right') for n in ('Arm', 'ForeArm', 'Hand')]
low = (z < 1.10) & (z > .66) & (ax > .195) & ~blue & ~brown & (pale | (ax > .27)); low |= (z >= .98) & (z < 1.10) & (ax > .235)
E = np.array([e.vertices for e in me.edges])
for _ in range(4):                                             # les petites taches isolées suivent leurs voisins
    c = np.zeros(len(co)); n = np.zeros(len(co)); [(np.add.at(c, E[:, i], low[E[:, 1-i]]), np.add.at(n, E[:, i], 1)) for i in (0, 1)]; f = c/np.maximum(n, 1); low = np.where((z < 1.08) & ~brown, np.where(f > .65, True, np.where(f < .35, False, low)), low)
edge = np.interp(z, [1.08, 1.2, 1.3, 1.4, 1.46], [.215, .22, .205, .165, .15]); arm_ = np.where(z < 1.08, low*1., st(ax, edge-.035, edge+.03)); arm_ = np.where(z < 1.09, np.where(low, 1, np.where(z < 1.06, 0, arm_)), arm_); arm_[brown] = 0; isarm = arm_ > .5
# torse
lv = [('Hips', .98, 1.08), ('Spine', 1.10, 1.18), ('Spine1', 1.22, 1.32), ('Spine2', 1.44, 1.50), ('Neck', 1.525, 1.565)]; rest_ = np.ones(len(co)); T = np.zeros_like(W)
for n, lo, hi in lv: k = 1-st(z, lo, hi); T[:, ix[n]] = rest_*k; rest_ = rest_*(1-k)
T[:, ix['Head']] = rest_
for s, k in (('Left', 1), ('Right', -1)):
    q = x*k > 0; c = q*st(ax, .06, .15)*st(z, 1.3, 1.4)*(z < 1.5)*.5; T *= (1-c)[:, None]; T[:, ix[s+'Shoulder']] += c
    f = 1-st(z, 1.09, 1.18); h = 1-st(z, .845, .895); W[:, ix[s+'Arm']] = q*arm_*(1-f); W[:, ix[s+'ForeArm']] = q*arm_*f*(1-h); W[:, ix[s+'Hand']] = q*arm_*f*h
W += T*(1-arm_)[:, None]
# jambes et tunique
leg = ((z < .60) | (dark & (z < .9))) & ~isarm & ~brown; tunic = (z < 1.04) & ~leg & ~isarm & ~brown; lr = 1/(1+np.exp(-np.clip(x, -.3, .3)/np.where(leg, .012, .05)))
for q, amount in ((leg, 1-st(z, .84, .98)), (tunic, (1-st(z, .72, 1.01))*.95)):
    for s, k in (('Left', lr), ('Right', 1-lr)):
        kn = (1-st(z, .42, .54))*q*np.where(tunic, 0, 1); an = 1-st(z, .10, .16); to = 1-st(y, -.13, -.07); a_ = amount*k*q; W[q] *= 1
        for n, v in (('UpLeg', 1-kn), ('Leg', kn*(1-an)), ('Foot', kn*an*(1-to)), ('ToeBase', kn*an*to)): W[q, ix[s+n]] = (a_*v)[q]
    W[q, ix['Hips']] *= (1-amount)[q]; W[q, ix['Spine']] *= (1-amount)[q]
W[brown] = 0; W[brown, ix['Hips']] = 1; W[W.sum(1) < .01, ix['Hips']] = 1; print('sacoche', int(brown.sum()), 'bras', int(isarm.sum()), 'jambes', int(leg.sum()), 'tunique', int(tunic.sum()))
np.put_along_axis(W, np.argsort(-W, 1)[:, 4:], 0, 1); W /= W.sum(1, keepdims=True)
                # lissage léger entre voisins, sauf entre le bras et le torse
for _ in range(3):
    A = W.copy(); c = np.ones(len(W)); q = E[(isarm[E[:, 0]] == isarm[E[:, 1]]) & (brown[E[:, 0]] == brown[E[:, 1]])]
    for a, b in ((0, 1), (1, 0)): np.add.at(A, q[:, a], W[q[:, b]]); np.add.at(c, q[:, a], 1)
    W = A/c[:, None]
np.put_along_axis(W, np.argsort(-W, 1)[:, 4:], 0, 1); W /= W.sum(1, keepdims=True)
o.vertex_groups.clear(); gs = [o.vertex_groups.new(name=n) for n in names]
for j, g in enumerate(gs):
    for i in np.where(W[:, j] > 1e-3)[0]: g.add([int(i)], float(W[i, j]), 'REPLACE')
import bmesh
aw = W[:, AR].sum(1); bm = bmesh.new(); bm.from_mesh(me); bm.faces.index_update(); cut = [f for f in bm.faces if max(aw[v.index] for v in f.verts)-min(aw[v.index] for v in f.verts) > .55 and max(v.co.z for v in f.verts) < 1.13]; print('faces soudées bras-torse retirées', len(cut)); bmesh.ops.delete(bm, geom=cut, context='FACES_ONLY'); 
seen = set(); drop = []
for f in bm.faces:                                             # éclats laissés par la découpe
    if f.index in seen: continue
    part, todo = [], [f]; seen.add(f.index)
    while todo:
        g = todo.pop(); part.append(g)
        for e in g.edges:
            for k in e.link_faces:
                if k.index not in seen: seen.add(k.index); todo.append(k)
    if len(part) < 40: drop += part
print('éclats retirés', len(drop)); bmesh.ops.delete(bm, geom=drop, context='FACES'); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=60); bm.to_mesh(me); bm.free()
o.parent = arm; o.modifiers.new('Armature', 'ARMATURE').object = arm; o.modifiers['Armature'].show_viewport = False
# animations : capture de mouvement libre, reportée os par os
order, rest = reporter(arm, lib, (('idle', 'Repos'), ('walk', 'Marche'), ('run', 'Course')), dict(Course=dict(LeftUpLeg=1.4, RightUpLeg=1.4, LeftLeg=1.15, RightLeg=1.15, LeftArm=1.15, RightArm=1.15)), serre=4, bras=6); sc = bpy.context.scene
# saut : appel, genou levé, réception. Angles en degrés autour de l'axe gauche-droite (positif = vers l'avant)
KEY = [(0, dict(z=-.07, LU=22, LL=-40, RU=28, RL=-48, S=12, LA=-28, RA=-28, F=14)), (.09, dict(z=0, LU=-8, LL=-6, RU=34, RL=-40, S=2, LA=30, RA=12, F=-28)), (.28, dict(z=.02, LU=-16, LL=-34, RU=62, RL=-72, S=6, LA=48, RA=-26, F=-20)), (.48, dict(z=0, LU=14, LL=-26, RU=34, RL=-34, S=8, LA=26, RA=6, F=-4)), (.72, dict(z=0, LU=20, LL=-24, RU=24, RL=-28, S=10, LA=10, RA=4, F=4))]
idle0 = None; arm.animation_data.nla_tracks['Repos'].is_solo = True; sc.frame_set(0); idle0 = {n: arm.pose.bones[n].matrix_basis.copy() for n in order}; arm.animation_data.nla_tracks['Repos'].is_solo = False; F = []; FPS = 24; sc.render.fps = FPS
for k in range(int(.72*FPS)+1):
    t = k/FPS; i = max(j for j in range(len(KEY)-1) if KEY[j][0] <= t); a, b = KEY[i], KEY[i+1]; u = min(1, (t-a[0])/(b[0]-a[0])); u = u*u*(3-2*u); g = {c: a[1][c]+(b[1][c]-a[1][c])*u for c in a[1]}; fr = {}; PM = {}
    ang = dict(LeftUpLeg=g['LU'], LeftLeg=g['LL'], RightUpLeg=g['RU'], RightLeg=g['RL'], Spine=-g['S'], LeftArm=g['LA'], RightArm=g['RA'], LeftForeArm=18, RightForeArm=18, LeftFoot=g['F'], RightFoot=g['F'])
    for n in order:
        b_ = ad.bones[n]; B = PM[b_.parent.name] @ rest[b_.parent.name].inverted() @ rest[n] if b_.parent else rest[n]; base = idle0[n] if 'Leg' not in n and 'Foot' not in n else Matrix(); M = B @ base; q = Quaternion((1, 0, 0), math.radians(-ang.get(n, 0))) @ M.to_quaternion(); M = Matrix.Translation(M.translation+Vector((0, 0, g['z'] if n == 'Hips' else 0))) @ q.to_matrix().to_4x4(); PM[n] = M; fr[n] = B.inverted() @ M
    F.append(fr)
ranger(arm, 'Saut', F)
o.modifiers['Armature'].show_viewport = True; bpy.ops.wm.save_as_mainfile(filepath=d+'/anime.blend')
exporter(arm, o, out, ('Repos', 'Marche', 'Course', 'Saut'))
