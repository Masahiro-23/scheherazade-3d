"""Voyageur-V10.blend -> Assets/Art/Voyageur.fbx + Voyageur.png (Blender 5.x : python3 exporter_voyageur.py in.blend dossier_sortie)"""
import bpy, os, sys
src, out = sys.argv[-2], sys.argv[-1]
bpy.ops.wm.open_mainfile(filepath=src)
arm = bpy.data.objects['Squelette']
for o in list(bpy.data.objects):
    if o.name not in ('Squelette', 'Voyageur'):
        bpy.data.objects.remove(o)
img = bpy.data.images['Voyageur-atlas.001']
img.filepath_raw = os.path.join(out, 'Voyageur.png'); img.file_format = 'PNG'; img.save()
for t in arm.animation_data.nla_tracks:
    t.mute = False; t.is_solo = False
bpy.context.scene.render.fps = 24
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.fbx(filepath=os.path.join(out, 'Voyageur.fbx'), use_selection=True,
    object_types={'ARMATURE', 'MESH'}, apply_scale_options='FBX_SCALE_ALL', add_leaf_bones=False,
    bake_anim=True, bake_anim_use_nla_strips=True, bake_anim_use_all_actions=False,
    bake_anim_simplify_factor=0.0, path_mode='STRIP', mesh_smooth_type='FACE', use_armature_deform_only=False)
