# Carte texel -> position/normale 3D (pose de repos) pour l'UV actuelle
import numpy as np,cv2
d=np.load('/tmp/w3/mesh.npz');tri,uv,co,no=d['tri'],d['uv'],d['co'],d['no']
S=2048;ID=np.full((S,S),-1,np.int32)
px=np.stack([uv[...,0]*S-.5,(1-uv[...,1])*S-.5],-1)
for i,p in enumerate(px):
    cv2.fillConvexPoly(ID,np.round(p*16).astype(np.int32),i,lineType=cv2.LINE_8,shift=4)
ys,xs=np.nonzero(ID>=0);t=ID[ys,xs]
a,b,c=px[t,0],px[t,1],px[t,2];q=np.stack([xs,ys],-1).astype(float)
v0=b-a;v1=c-a;v2=q-a
den=v0[:,0]*v1[:,1]-v1[:,0]*v0[:,1];den[np.abs(den)<1e-12]=1e-12
l1=(v2[:,0]*v1[:,1]-v1[:,0]*v2[:,1])/den;l2=(v0[:,0]*v2[:,1]-v2[:,0]*v0[:,1])/den
l1=np.clip(l1,0,1);l2=np.clip(l2,0,1-l1);l0=1-l1-l2
V=tri[t];pos=l0[:,None]*co[V[:,0]]+l1[:,None]*co[V[:,1]]+l2[:,None]*co[V[:,2]]
nrm=l0[:,None]*no[V[:,0]]+l1[:,None]*no[V[:,1]]+l2[:,None]*no[V[:,2]];nrm/=np.linalg.norm(nrm,axis=1,keepdims=True)+1e-9
np.savez('/tmp/w3/texmap.npz',tri=t,ys=ys,xs=xs,pos=pos.astype(np.float32),nrm=nrm.astype(np.float32))
print(len(ys),pos.min(0),pos.max(0))
