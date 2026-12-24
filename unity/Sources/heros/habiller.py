"""1re étape : dépliage du modèle TRELLIS (tête agrandie dans la texture), positions et normales de chaque point de texture.
python3 habiller.py modele.glb dossier_travail [taille_texture]"""
import bpy, sys, numpy as np
from mathutils import Matrix
src, out = sys.argv[1:3]; R = int(sys.argv[3]) if len(sys.argv) > 3 else 4096; HEIGHT = 1.76
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
bpy.ops.object.select_all(action='DESELECT'); o = next(x for x in bpy.data.objects if x.type == 'MESH'); bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); [bpy.data.objects.remove(x) for x in list(bpy.data.objects) if x != o]
me = o.data; co = np.array([v.co for v in me.vertices]); s = HEIGHT/np.ptp(co[:, 2]); me.transform(Matrix.Scale(s, 4) @ Matrix.Translation((-(co[:, 0].max()+co[:, 0].min())/2, -np.median(co[:, 1]), -co[:, 2].min())))
img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE'); o.name = 'Heros'
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.shade_smooth()
uv = me.uv_layers.new(name='Peinture'); me.uv_layers.active = uv; co = np.array([v.co for v in me.vertices]); neck = 1.475
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.smart_project(angle_limit=1.2, island_margin=.002, area_weight=0); bpy.ops.object.mode_set(mode='OBJECT')
uv = me.uv_layers['Peinture']; head = {l for p in me.polygons if min(co[v][2] for v in p.vertices) > neck for l in p.loop_indices}
for l in head: uv.data[l].uv *= 2.6                          # le visage reçoit bien plus de détail
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=.0015, rotate=True, scale=True); bpy.ops.object.mode_set(mode='OBJECT')
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 1; m = me.materials[0]; t = m.node_tree; t.nodes.clear(); O = t.nodes.new('ShaderNodeOutputMaterial'); E = t.nodes.new('ShaderNodeEmission'); G = t.nodes.new('ShaderNodeNewGeometry'); T = t.nodes.new('ShaderNodeTexImage'); T.image = img; U = t.nodes.new('ShaderNodeUVMap'); U.uv_map = me.uv_layers[0].name; t.links.new(U.outputs[0], T.inputs[0]); t.links.new(E.outputs[0], O.inputs[0])
B = bpy.data.images.new('cuisson', R, R, float_buffer=True, alpha=True); B.colorspace_settings.name = 'Non-Color'; N = t.nodes.new('ShaderNodeTexImage'); N.image = B; t.nodes.active = N; me.uv_layers['Peinture'].active_render = True; res = {}
for k, sock in (('pos', G.outputs['Position']), ('nrm', G.outputs['Normal']), ('col', T.outputs[0])):
    t.links.new(sock, E.inputs[0]); bpy.ops.object.bake(type='EMIT', margin=0, use_clear=True); p = np.empty(R*R*4, np.float32); B.pixels.foreach_get(p); res[k] = p.reshape(R, R, 4)
np.savez(out+'/texels.npz', pos=res['pos'][..., :3], nrm=res['nrm'][..., :3], col=res['col'][..., :3], ok=res['pos'][..., 3] > .5)
co = np.array([v.co for v in me.vertices]); print('triangles', sum(len(p.vertices)-2 for p in me.polygons), 'bornes', co.min(0), co.max(0), 'rempli', (res['pos'][..., 3] > .5).mean())
bpy.ops.wm.save_as_mainfile(filepath=out+'/deplie.blend')
