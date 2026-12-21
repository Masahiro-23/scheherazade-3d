import bpy,sys,numpy as np
a=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.open_mainfile(filepath=a[0])
o=bpy.data.objects['Voyageur'];me=o.data;me.calc_loop_triangles()
uvl=me.uv_layers.active.data
T=[];U=[];V=[]
for t in me.loop_triangles:
    T.append(t.vertices[:]);U.append([uvl[l].uv[:] for l in t.loops])
co=np.array([(o.matrix_world@v.co)[:] for v in me.vertices]);no=np.array([(o.matrix_world.to_3x3()@v.normal)[:] for v in me.vertices])
print('uv layers',[l.name for l in me.uv_layers],'active',me.uv_layers.active.name,len(T))
np.savez(a[1],tri=np.array(T),uv=np.array(U),co=co,no=no)
