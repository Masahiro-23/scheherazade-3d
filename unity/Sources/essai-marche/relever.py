"""Relève la position des chevilles image par image. python3 relever.py heros.blend  (écrit pieds.txt)"""
import bpy, sys, os
bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); sc = bpy.context.scene; arm = bpy.data.objects['Squelette']; out = []; head = []
for n in ('Repos', 'Marche', 'Course'):
    for t in arm.animation_data.nla_tracks: t.mute = t.name != n
    s = arm.animation_data.nla_tracks[n].strips[0]; a, b = int(s.frame_start), int(s.frame_end); head.append(b-a)
    for f in range(a, b+1):
        sc.frame_set(f); r = []
        for q in ('LeftFoot', 'RightFoot'): p = arm.pose.bones[q].head; r += [-p.x, p.z, -p.y]
        out.append(' '.join('%.5f' % v for v in r))
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pieds.txt'), 'w').write(' '.join(map(str, head))+'\n'+'\n'.join(out)+'\n')
