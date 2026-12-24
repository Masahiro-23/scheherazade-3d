"""Squelette commun à tous les personnages et report des captures de mouvement libres (mixamo-library.glb) os par os."""
import bpy, math, numpy as np
from mathutils import Vector, Matrix, Quaternion
CH = dict(Hips='Spine', Spine='Spine1', Spine1='Spine2', Spine2='Neck', Neck='Head', Head='HeadTop_End')
PAR = dict(Spine='Hips', Spine1='Spine', Spine2='Spine1', Neck='Spine2', Head='Neck')
for s in ('Left', 'Right'):
    CH.update({s+a: s+b for a, b in (('Shoulder', 'Arm'), ('Arm', 'ForeArm'), ('ForeArm', 'Hand'), ('Hand', 'HandMiddle1'), ('UpLeg', 'Leg'), ('Leg', 'Foot'), ('Foot', 'ToeBase'), ('ToeBase', 'Toe_End'))})
    PAR.update({s+'Shoulder': 'Spine2', s+'Arm': s+'Shoulder', s+'ForeArm': s+'Arm', s+'Hand': s+'ForeArm', s+'UpLeg': 'Hips', s+'Leg': s+'UpLeg', s+'Foot': s+'Leg', s+'ToeBase': s+'Foot'})
rot = lambda M: M.to_3x3().normalized().to_quaternion()


def squelette(J, name='Squelette'):
    """J = os -> (tête, bout) dans l'espace du modèle"""
    ad = bpy.data.armatures.new(name); arm = bpy.data.objects.new(name, ad); bpy.context.scene.collection.objects.link(arm); bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
    for n, (a, b) in J.items(): e = ad.edit_bones.new(n); e.head, e.tail = a, b
    for n, p in PAR.items(): ad.edit_bones[n].parent = ad.edit_bones[p]
    bpy.ops.armature.select_all(action='SELECT'); bpy.ops.armature.calculate_roll(type='GLOBAL_NEG_Y'); bpy.ops.object.mode_set(mode='OBJECT'); return arm


def ranger(arm, name, frames):
    act = bpy.data.actions.new(name); arm.animation_data.action = act
    for k, fr in enumerate(frames):
        for n, b in fr.items():
            pb = arm.pose.bones[n]; pb.rotation_mode = 'QUATERNION'; pb.matrix_basis = b; pb.keyframe_insert('rotation_quaternion', frame=k)
            if n == 'Hips': pb.keyframe_insert('location', frame=k)
    t = arm.animation_data.nla_tracks.new(); t.name = name; t.strips.new(name, 0, act); arm.animation_data.action = None; print('clip', name, len(frames))


def reporter(arm, lib, clips, amp={}, serre=0, bras=0):
    """clips = ((nom dans la bibliothèque, nom chez nous), ...) ; serre, bras = degrés pour rapprocher les pieds au repos, les bras du corps ; rend l'ordre des os et les poses de repos"""
    ad = arm.data; names = [b.name for b in ad.bones]; before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=lib); new = [q for q in bpy.data.objects if q not in before]; S = {q.name.split('.')[0].replace('mixamorig:', ''): q for q in new}; emp = [q for q in new if q.animation_data]; sc = bpy.context.scene

    def solo(track):
        for q in emp:
            q.animation_data.action = None
            for t in q.animation_data.nla_tracks: t.mute = t.name != track
    solo('-'); sc.frame_set(0); bpy.context.view_layer.update(); SR = {n: rot(S[n].matrix_world) for n in names}; rest = {n: ad.bones[n].matrix_local.copy() for n in names}; TR = {n: rot(rest[n]) for n in names}
    A = {n: (rest[n].to_3x3() @ Vector((0, 1, 0))).normalized().rotation_difference((S[CH[n]].matrix_world.translation-S[n].matrix_world.translation).normalized()) for n in names}
    tall = S['Hips'].matrix_world.translation.z; ratio = rest['Hips'].translation.z/tall; order = []

    def visit(b): order.append(b.name); [visit(c) for c in b.children]
    visit(ad.bones['Hips']); arm.animation_data_create()
    for src, dst in clips:
        act = next(a for a in bpy.data.actions if a.name.lower().split('.')[0] == src); solo(act.name); st = [s for q in emp for t in q.animation_data.nla_tracks if t.name == act.name for s in t.strips]; assert st, 'piste absente : '+act.name; f0, f1 = round(st[0].frame_start), round(st[0].frame_end); hp = []
        for f in range(f0, f1+1): sc.frame_set(f); hp.append(S['Hips'].matrix_world.translation.z)
        F = []
        for k, f in enumerate(range(f0, f1+1)):
            sc.frame_set(f); PM, fr = {}, {}
            for n in order:
                b = ad.bones[n]; q = rot(S[n].matrix_world) @ SR[n].inverted() @ A[n] @ TR[n]
                if serre and dst == 'Repos' and n[-3:] == 'Leg': q = Quaternion((0, 1, 0), math.radians(serre if n[0] == 'L' else -serre)) @ q
                if bras and dst != 'Course' and n[-3:] == 'Arm': q = Quaternion((0, 1, 0), math.radians(bras if n[0] == 'L' else -bras)) @ q
                if n in ('Neck', 'Head'): p = b.parent.name; q = (PM[p].to_quaternion() @ TR[p].inverted() @ TR[n]).slerp(q, .35)
                B = PM[b.parent.name] @ rest[b.parent.name].inverted() @ rest[n] if b.parent else rest[n]; head = B.translation if b.parent else B.translation+Vector((0, 0, (hp[k]-tall)*ratio)); M = Matrix.Translation(head) @ q.to_matrix().to_4x4(); PM[n] = M; fr[n] = B.inverted() @ M
            F.append(fr)
        for n, a in amp.get(dst, {}).items():
            qs = [fr[n].to_quaternion() for fr in F]; mq = Quaternion(np.mean([list(q) if q.dot(qs[0]) >= 0 else [-c for c in q] for q in qs], 0)).normalized()
            for fr, q in zip(F, qs):
                v, an = (mq.inverted() @ q).to_axis_angle(); an = an-2*math.pi if an > math.pi else an; fr[n] = Matrix.Translation(fr[n].translation) @ (mq @ Quaternion(v, an*a)).to_matrix().to_4x4()
        ranger(arm, dst, F)
    for q in new: bpy.data.objects.remove(q)
    return order, rest


def exporter(arm, o, out, keep):
    for a in list(bpy.data.actions):
        if a.name not in keep: bpy.data.actions.remove(a)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); arm.select_set(True)
    bpy.ops.export_scene.fbx(filepath=out, use_selection=True, object_types={'ARMATURE', 'MESH'}, apply_scale_options='FBX_SCALE_ALL', add_leaf_bones=False, bake_anim=True, bake_anim_use_nla_strips=True, bake_anim_use_all_actions=False, bake_anim_simplify_factor=0, path_mode='STRIP', mesh_smooth_type='FACE')
