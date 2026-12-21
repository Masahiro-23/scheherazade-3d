# Remplace la tête du voyageur par la nouvelle (poids du squelette transférés, UV refaites avec plus de place pour la tête)
import bpy,bmesh,sys,numpy as np
a=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.open_mainfile(filepath=a[0]);out=a[1];ratio=float(a[2])
o=bpy.data.objects['Voyageur'];arm=bpy.data.objects['Squelette']
# référence pour les poids
ref=o.copy();ref.data=o.data.copy();bpy.context.scene.collection.objects.link(ref);ref.name='Ref'
d=np.load('/tmp/w4/newhead.npz');v=d['v'];f=d['f']
keep=v[f].max(1)[:,2]>1.445;f=f[keep]
me=bpy.data.meshes.new('tete');me.from_pydata(v.tolist(),[],f.tolist());me.update()
h=bpy.data.objects.new('Tete',me);bpy.context.scene.collection.objects.link(h)
bpy.context.view_layer.objects.active=h;bpy.ops.object.select_all(action='DESELECT');h.select_set(True)
m=h.modifiers.new('dec','DECIMATE');m.ratio=ratio;bpy.ops.object.modifier_apply(modifier='dec')
bm=bmesh.new();bm.from_mesh(h.data);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5)
loose=[x for x in bm.verts if not x.link_faces];bmesh.ops.delete(bm,geom=loose,context='VERTS');bm.to_mesh(h.data);bm.free()
for p in h.data.polygons:p.use_smooth=True
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
print('tete faces',len(h.data.polygons))
# poids
for g in o.vertex_groups:h.vertex_groups.new(name=g.name)
dt=h.modifiers.new('dt','DATA_TRANSFER');dt.object=ref;dt.use_vert_data=True;dt.data_types_verts={'VGROUP_WEIGHTS'}
dt.vert_mapping='POLYINTERP_NEAREST';dt.layers_vgroup_select_src='ALL';dt.layers_vgroup_select_dst='NAME'
bpy.ops.object.modifier_apply(modifier='dt')
# supprime l'ancienne tête (composantes connexes au-dessus du cou)
bm=bmesh.new();bm.from_mesh(o.data);bm.verts.ensure_lookup_table()
seen=set();dele=[]
for v0 in bm.verts:
    if v0.index in seen:continue
    comp=[];st=[v0];seen.add(v0.index)
    while st:
        x=st.pop();comp.append(x)
        for e in x.link_edges:
            y=e.other_vert(x)
            if y.index not in seen:seen.add(y.index);st.append(y)
    zmin=min(x.co.z for x in comp)
    if zmin>1.40:dele+=comp
bmesh.ops.delete(bm,geom=dele,context='VERTS');bm.to_mesh(o.data);bm.free()
print('supprimés',len(dele))
# matériau + jointure
h.data.materials.append(o.data.materials[0])
h.parent=arm
bpy.ops.object.select_all(action='DESELECT');h.select_set(True);o.select_set(True);bpy.context.view_layer.objects.active=o
bpy.ops.object.join()
o=bpy.data.objects['Voyageur']
# marque la tête pour l'UV
for p in o.data.polygons:p.select=False
bpy.data.objects.remove(ref)
# UV : la tête est agrandie temporairement x1.6 pour recevoir plus de pixels
me=o.data
import mathutils
hv=[x for x in me.vertices if x.co.z>1.445];save={x.index:x.co.copy() for x in hv}
c=mathutils.Vector((0,0,1.6))
for x in hv:x.co=c+(x.co-c)*1.6
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=0.003,area_weight=0.0,scale_to_bounds=False)
bpy.ops.uv.pack_islands(margin=0.002,rotate=True)
bpy.ops.object.mode_set(mode='OBJECT')
for i,cv in save.items():me.vertices[i].co=cv
bpy.ops.wm.save_as_mainfile(filepath=out)
print('verts',len(me.vertices),'faces',len(me.polygons))
