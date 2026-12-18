import numpy as np, pygltflib, trimesh, bpy, math, json, struct, sys
exec(open('/tmp/h3d/skel.py').read())   # g (mixamo), par, W (cm, rest, identity rotations)
SRC = '/tmp/h3d/tr1.glb'; OUT = sys.argv[-1]
HEIGHT = 1.70
# ---------- mesh, normalised: feet at y=0, centred, height 1.70 m, facing +Z ----------
sc = trimesh.load(SRC); geo = list(sc.geometry.values())[0]
T = sc.graph.get(sc.graph.nodes_geometry[0])[0]
V = trimesh.transform_points(geo.vertices, T)
lo, hi = V.min(0), V.max(0)
k = HEIGHT / (hi[1] - lo[1])
V = (V - np.array([(lo[0]+hi[0])/2, lo[1], (lo[2]+hi[2])/2])) * k
F = geo.faces
# ---------- skeleton: Mixamo hierarchy, uniform scale, arms down ----------
r = HEIGHT / 177.5                     # root scale (Mixamo units = cm)
idx = {n.name: i for i, n in enumerate(g.nodes)}
tr = {n.name: np.array(n.translation or [0, 0, 0], float) for n in g.nodes if n.name and n.name.startswith('mixamorig')}
tr['mixamorig:LeftUpLeg'][0] = 10.6; tr['mixamorig:RightUpLeg'][0] = -10.6
def qz(deg):
    a = math.radians(deg) / 2; return np.array([0, 0, math.sin(a), math.cos(a)])  # xyzw
DOWN = 75
rot = {'mixamorig:LeftArm': qz(-DOWN), 'mixamorig:RightArm': qz(DOWN)}
def qmat(q):
    x, y, z, w = q
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
def local(name):
    M = np.eye(4); M[:3, :3] = qmat(rot.get(name, [0, 0, 0, 1])); M[:3, 3] = tr[name]; return M
bones = [n for n in tr]
pname = {n: g.nodes[par[idx[n]]].name for n in bones if par.get(idx[n]) is not None}
ROOT = np.diag([r, r, r, 1.0])
world = {}
def wm(n):
    if n in world: return world[n]
    p = pname.get(n)
    world[n] = (wm(p) if p in tr else ROOT) @ local(n); return world[n]
for n in bones: wm(n)
J = {n: world[n][:3, 3] for n in bones}
print('hand L', J['mixamorig:LeftHand'].round(3), 'arm', J['mixamorig:LeftArm'].round(3), 'hips', J['mixamorig:Hips'].round(3))
# ---------- weights with Blender (heat / automatic weights) ----------
DEFORM = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [s + b for s in ('Left', 'Right') for b in ('Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase')]
TAIL = {'Hips': 'Spine', 'Spine': 'Spine1', 'Spine1': 'Spine2', 'Spine2': 'Neck', 'Neck': 'Head', 'Head': 'HeadTop_End'}
for s in ('Left', 'Right'):
    TAIL.update({s+'Shoulder': s+'Arm', s+'Arm': s+'ForeArm', s+'ForeArm': s+'Hand', s+'Hand': s+'HandMiddle1', s+'UpLeg': s+'Leg', s+'Leg': s+'Foot', s+'Foot': s+'ToeBase', s+'ToeBase': s+'Toe_End'})
Z = lambda p: (p[0], -p[2], p[1])   # glTF Y-up -> Blender Z-up
# weld seams for the weight solve
key = np.round(V, 5); uniq, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel()
bpy.ops.wm.read_factory_settings(use_empty=True)
me = bpy.data.meshes.new('m'); me.from_pydata([Z(p) for p in uniq], [], [tuple(inv[f]) for f in F]); me.update()
ob = bpy.data.objects.new('body', me); bpy.context.scene.collection.objects.link(ob)
ad = bpy.data.armatures.new('a'); arm = bpy.data.objects.new('arm', ad); bpy.context.scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
for b in DEFORM:
    eb = ad.edit_bones.new(b)
    eb.head = Z(J['mixamorig:' + b]); t = J.get('mixamorig:' + TAIL[b])
    eb.tail = Z(t) if t is not None and np.linalg.norm(t - J['mixamorig:' + b]) > 1e-3 else Z(J['mixamorig:' + b] + np.array([0, 0.05, 0]))
for b in DEFORM:
    p = pname.get('mixamorig:' + b, '').replace('mixamorig:', '')
    if p in ad.edit_bones: ad.edit_bones[b].parent = ad.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active = arm
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
gi = {vg.index: vg.name for vg in ob.vertex_groups}
Wt = np.zeros((len(uniq), len(DEFORM)))
col = {b: i for i, b in enumerate(DEFORM)}
for v in me.vertices:
    for ge in v.groups:
        Wt[v.index, col[gi[ge.group]]] = ge.weight
empty = Wt.sum(1) < 1e-6
print('verts without weight', empty.sum(), '/', len(uniq))
if empty.any():  # nearest bone fallback
    P = uniq[empty]; best = []
    for p in P:
        d = [np.linalg.norm(p - J['mixamorig:' + b]) for b in DEFORM]; best.append(int(np.argmin(d)))
    Wt[np.where(empty)[0], best] = 1
Wt = Wt[inv]
top = np.argsort(-Wt, 1)[:, :4]; wv = np.take_along_axis(Wt, top, 1); wv /= wv.sum(1, keepdims=True)
# ---------- write the skinned glb ----------
G = pygltflib.GLTF2().load(SRC)
blob = bytearray(G.binary_blob())
def add(arr, ctype, comp, target=None, minmax=False):
    global blob
    while len(blob) % 4: blob.append(0)
    off = len(blob); data = arr.tobytes(); blob += data
    G.bufferViews.append(pygltflib.BufferView(buffer=0, byteOffset=off, byteLength=len(data), target=target))
    a = pygltflib.Accessor(bufferView=len(G.bufferViews) - 1, componentType=comp, count=len(arr), type=ctype)
    if minmax: a.min = arr.min(0).tolist(); a.max = arr.max(0).tolist()
    G.accessors.append(a); return len(G.accessors) - 1
prim = G.meshes[0].primitives[0]
assert G.accessors[prim.attributes.POSITION].count == len(V)
prim.attributes.POSITION = add(V.astype(np.float32), 'VEC3', pygltflib.FLOAT, 34962, True)
# normals in the new frame (uniform scale: unchanged direction, scene transform rotation applied)
# smooth normals computed on the welded mesh (no hard seams), then spread back to the split vertices
wm_ = trimesh.Trimesh(uniq, inv[F], process=False)
Nn = np.asarray(wm_.vertex_normals)[inv]
prim.attributes.NORMAL = add(Nn.astype(np.float32), 'VEC3', pygltflib.FLOAT, 34962)
G.materials[0].pbrMetallicRoughness.metallicFactor = 0.0
# joints = every mixamo node (animations may target them); weights only on DEFORM
jnames = bones
jidx = {n: i for i, n in enumerate(jnames)}
JT = np.array([[jidx['mixamorig:' + DEFORM[c]] for c in row] for row in top], np.uint16)
prim.attributes.JOINTS_0 = add(JT, 'VEC4', pygltflib.UNSIGNED_SHORT, 34962)
prim.attributes.WEIGHTS_0 = add(wv.astype(np.float32), 'VEC4', pygltflib.FLOAT, 34962)
# skeleton nodes
base = len(G.nodes)
for n in jnames:
    q = rot.get(n)
    node = pygltflib.Node(name=n, translation=tr[n].tolist(), rotation=(q.tolist() if q is not None else None))
    if n == 'mixamorig:Hips': node.extras = {'ownProportions': True}
    G.nodes.append(node)
for n in jnames:
    ch = [base + jidx[c] for c in jnames if pname.get(c) == n]
    if ch: G.nodes[base + jidx[n]].children = ch
rootI = len(G.nodes)
G.nodes.append(pygltflib.Node(name='Armature', scale=[r, r, r], children=[base + jidx['mixamorig:Hips']]))
IBM = np.array([np.linalg.inv(world[n]).T.astype(np.float32) for n in jnames])  # column-major
G.skins = [pygltflib.Skin(joints=[base + i for i in range(len(jnames))], skeleton=base + jidx['mixamorig:Hips'], inverseBindMatrices=add(IBM.reshape(-1, 16), 'MAT4', pygltflib.FLOAT))]
meshNode = [i for i, n in enumerate(G.nodes) if n.mesh is not None][0]
G.nodes[meshNode].skin = 0
G.nodes[meshNode].matrix = None; G.nodes[meshNode].translation = None; G.nodes[meshNode].rotation = None; G.nodes[meshNode].scale = None
heroRoot = len(G.nodes)
G.nodes.append(pygltflib.Node(name='hero', children=[rootI, meshNode]))
G.scenes[0].nodes = [heroRoot]
G.buffers[0].byteLength = len(blob)
G.set_binary_blob(bytes(blob))
G.save_binary(OUT)
print('saved', OUT)
