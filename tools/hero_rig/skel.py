import pygltflib, numpy as np
g = pygltflib.GLTF2().load('/home/user/scheherazade-3d/openworld/public/animations/mixamo-library.glb')
par = {}
for i,n in enumerate(g.nodes):
    for c in (n.children or []): par[c]=i
names=[n.name for n in g.nodes]
def wpos(i):
    p=np.zeros(3)
    while i in par and g.nodes[i].name.startswith('mixamorig'):
        p+=np.array(g.nodes[i].translation or [0,0,0]); i=par[i]
    return p
W={n.name:wpos(i) for i,n in enumerate(g.nodes) if n.name and n.name.startswith('mixamorig')}
