"""Calcule la lumière du soir (Cycles) et la range dans les couleurs de sommets ; exporte le quartier pour Unity.
python3 eclairer_tokyo.py tokyo.blend dossier_art [rayons]
La couleur de sommet vaut racine(lumière / 4) ; l'alpha n'est pas utilisé.
Produit aussi Tokyo-sondes.png (lumière reçue par les personnages, vue de dessus) et Tokyo-reflet.png (panorama des flaques)."""
import bpy, sys, os, math, json, time
import numpy as np
from mathutils import Vector
BLEND, ART = sys.argv[1:3]; SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 256
bpy.ops.wm.open_mainfile(filepath=BLEND); D, sc = bpy.data, bpy.context.scene; col = bpy.context.collection
sc.render.engine = 'CYCLES'; sc.cycles.samples = SPP; sc.cycles.max_bounces = 3; sc.cycles.diffuse_bounces = 3; sc.cycles.use_denoising = False; sc.view_settings.view_transform = 'Standard'
w = D.worlds.new('soir'); sc.world = w; w.use_nodes = True; t = w.node_tree; e = t.nodes.new('ShaderNodeTexEnvironment'); e.image = D.images.load(os.path.join(ART, 'Tokyo-ciel.png')); m = t.nodes.new('ShaderNodeMapping'); c = t.nodes.new('ShaderNodeTexCoord')
m.inputs['Rotation'].default_value[2] = math.radians(float(os.environ.get('CIEL', 90))); t.links.new(c.outputs['Generated'], m.inputs[0]); t.links.new(m.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], t.nodes['Background'].inputs[0]); t.nodes['Background'].inputs[1].default_value = .85

def light(kind, pos, color, watts, size=.3, aim=None, sx=None, sy=None):
    l = D.lights.new('l', kind); l.color = color; l.energy = watts; o = D.objects.new('l', l); o.location = pos; col.objects.link(o)
    if kind == 'AREA': l.shape = 'RECTANGLE'; l.size, l.size_y = sx, sy
    elif kind == 'POINT': l.shadow_soft_size = size
    if aim: o.rotation_euler = Vector(aim).to_track_quat('-Z', 'Y').to_euler()
WARM, COLD = (1, .72, .42), (.8, .93, 1)
for y in (10.8, 25.6, 47, -7, -24): light('POINT', (-2.7, y, 6.6), WARM, 170)
for y in (14.5, 26, 48, -19, -33): light('POINT', (2.7, y, 6.6), WARM, 170)
for y, c in ((13.3, COLD), (21.4, WARM), (29.2, WARM), (36.5, WARM)): light('AREA', (7.0, y, 2.5), c, 110, aim=(-1, 0, -.8), sx=6.5, sy=1.4)
for y in (13.1, 28.5, 36): light('AREA', (-7.0, y, 2.5), WARM, 100, aim=(1, 0, -.8), sx=6, sy=1.4)
light('AREA', (12, 9.0, 2.5), COLD, 130, aim=(0, -1, -.8), sx=9, sy=1.4); light('AREA', (-14, 9.0, 2.5), WARM, 90, aim=(0, -1, -.8), sx=8, sy=1.4)
for y in (18.6, 20.1, 21.6, 23.1): light('POINT', (-11, y, 2.1), (1, .74, .46), 24, .07)
light('AREA', (-11.1, 21, 3.0), (1, .8, .56), 90, aim=(0, 0, -1), sx=6, sy=5); light('POINT', (-13.3, 21, 2.5), (1, .82, .6), 30, .3)
light('POINT', (5.7, -6.0, 2.1), (1, .6, .3), 60, .2); light('POINT', (5.1, -7.8, 2.0), (1, .5, .25), 45, .2); light('POINT', (6.3, -4.8, 2.0), (1, .5, .25), 45, .2)
for y in (-6.6, -12.8): light('POINT', (12.3, y, 1.7), WARM, 50, .1)
for x in (-4, 0, 4): light('POINT', (x, 27.0, 3.0), (.95, .9, .8), 120, .5); light('POINT', (x, 31.1, 7.0), (.9, .92, 1), 60, .4)
for e in (-1, 1): light('POINT', (e*4.4, 21.5, 5.5), (1, .85, .65), 160, .4)
light('POINT', (16.1, -9.7, 2.9), WARM, 50, .2)
D.objects['Collision'].hide_render = True
moving = [o for o in D.objects if o.name.startswith(('Tokyo_Voiture', 'Tokyo_Train'))]
for o in moving: o.hide_render = True
fixed = [o for o in D.objects if o.type == 'MESH' and o.name.startswith('Tokyo_') and o not in moving]
# sondes : petits cubes suspendus à hauteur de buste, tous les 2 m
GX, GY, NX, NY = -24, -42, 48, 92                          # x de -24 à 24, y de -42 à 50
P = []; F = []
for j in range(NY//2):
    for i in range(NX//2):
        x, y, z, s = GX+1+i*2, GY+1+j*2, 1.35, .06; b = len(P); P += [(x+a*s, y+c_*s, z+d*s) for d in (-1, 1) for c_ in (-1, 1) for a in (-1, 1)]; F += [[b+k for k in f] for f in ((0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (3, 2, 6, 7), (2, 0, 4, 6), (1, 3, 7, 5))]
me = D.meshes.new('Sondes'); me.from_pydata(P, [], F); me.materials.append(D.materials['flaque']); probe = D.objects.new('Sondes', me); col.objects.link(probe)
def bake(o):
    me = o.data
    for a in list(me.color_attributes): me.color_attributes.remove(a)
    a = me.color_attributes.new('Lumiere', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = a; me.color_attributes.render_color_index = 0
    for x in D.objects: x.select_set(x == o)
    bpy.context.view_layer.objects.active = o; t0 = time.time(); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS')
    a = me.color_attributes['Lumiere']; n = len(a.data); v = np.empty(n*4, np.float32); a.data.foreach_get('color', v); v = v.reshape(-1, 4); print(o.name, n, 'coins', round(time.time()-t0, 1), 's', 'moyenne', v[:, :3].mean(0).round(3), flush=True); return v
def smooth(me, v):
    """moyenne des coins confondus, puis des voisins de même orientation : enlève le grain du calcul"""
    n = len(me.loops); vi = np.empty(n, np.int32); me.loops.foreach_get('vertex_index', vi); co = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[vi]
    fn = np.repeat(np.array([p.normal for p in me.polygons], np.float32), [p.loop_total for p in me.polygons], 0); key = np.concatenate([np.round(co*50), np.round(fn*4)], 1).astype(np.int32); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); c = np.bincount(inv)
    m = np.stack([np.bincount(inv, v[:, k])/c for k in range(3)], 1); pos = np.stack([np.bincount(inv, co[:, k])/c for k in range(3)], 1); nor = np.stack([np.bincount(inv, fn[:, k])/c for k in range(3)], 1)
    from scipy.spatial import cKDTree
    q = np.concatenate([pos, nor*3], 1); d, i = cKDTree(q).query(q, k=9, distance_upper_bound=1.5); ok = np.isfinite(d); i = np.where(ok, i, 0); g = np.where(ok, np.exp(-(np.where(ok, d, 0)/.7)**2), 0); m = (m[i]*g[..., None]).sum(1)/g.sum(1)[:, None]
    return round_off(m[inv], co, fn)
def round_off(v, co, fn):
    """objets tournés : la lumière glisse d'une facette à l'autre au lieu de casser (angles de moins de 35 degrés)"""
    _, inv = np.unique(np.round(co*400).astype(np.int64), axis=0, return_inverse=True); inv = inv.ravel(); order = np.argsort(inv, kind='stable'); cut = np.flatnonzero(np.diff(inv[order]))+1; out = v.copy()
    for g in np.split(order, cut):
        if len(g) < 2: continue
        near = (fn[g] @ fn[g].T > .82).astype(np.float32); out[g] = near @ v[g]/near.sum(1)[:, None]
    return out
v = bake(probe)[:, :3].reshape(NY//2, NX//2, 24, 3).mean(2); probe.hide_render = True
from PIL import Image
enc = lambda a: (np.sqrt(np.clip(a/4, 0, 1))*255+.5).astype(np.uint8)
Image.fromarray(enc(v)[::-1]).resize((NX, NY), Image.BICUBIC).save(os.path.join(ART, 'Tokyo-sondes.png'))
for o in fixed:
    v = bake(o); me = o.data; m = np.sqrt(np.clip(smooth(me, v)/4, 0, 1)); out = np.ones((len(m), 4), np.float32); out[:, :3] = m; me.color_attributes['Lumiere'].data.foreach_set('color', out.ravel())
D.objects.remove(probe)
# panorama des flaques, au milieu du carrefour
cam = D.objects.new('pano', D.cameras.new('pano')); col.objects.link(cam); sc.camera = cam; cam.location = (0, 3, 1.2); cam.rotation_euler = (math.pi/2, 0, 0); cam.data.type = 'PANO'; cam.data.panorama_type = 'EQUIRECTANGULAR'; cam.data.clip_end = 900
sc.render.resolution_x, sc.render.resolution_y = 1024, 512; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGB'; sc.render.filepath = os.path.join(ART, 'Tokyo-reflet.png'); bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=BLEND.replace('.blend', '-lumiere.blend'))
bpy.ops.object.select_all(action='DESELECT')
for o in fixed+moving+[D.objects['Collision']]: o.select_set(True)
bpy.ops.export_scene.fbx(filepath=os.path.join(ART, 'Tokyo.fbx'), use_selection=True, apply_scale_options='FBX_SCALE_ALL', bake_space_transform=True, object_types={'MESH'}, use_mesh_modifiers=False, colors_type='LINEAR', mesh_smooth_type='FACE', path_mode='STRIP')
