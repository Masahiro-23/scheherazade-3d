# Nouvelle tête : ancienne tête rognée aux silhouettes des planches + mèches ajoutées (enveloppe arrondie)
import numpy as np,cv2,json
from skimage import measure
from scipy import ndimage
d=np.load('/tmp/w3/mesh.npz');tri,co=d['tri'],d['co']
A=json.load(open('/tmp/w4/align.json'));R=1000.;Z1=1.76;W=500
VS=float(__import__('sys').argv[1]) if len(__import__('sys').argv)>1 else .002
xs=np.arange(-.17,.17,VS);ys=np.arange(-.16,.17,VS);zs=np.arange(1.40,1.80,VS)
sh=cv2.imread('/mnt/project-files/uploads/hearth/b6ba66f8-eebd-477b-9107-5435a9fa4229')
pr=cv2.imread('/mnt/project-files/uploads/hearth/1d70a688-6bf1-4e3b-bdb8-b1cf3471e663')
def masks(img):
    m=img.min(2)<232
    m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((3,3),np.uint8)).astype(bool)
    L=cv2.cvtColor(img,cv2.COLOR_BGR2LAB).astype(float)
    hair=m&(L[...,0]<105)&(L[...,2]<150)
    hair=cv2.morphologyEx(hair.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((3,3),np.uint8)).astype(bool)
    return m,hair
SM={'front':masks(sh),'back':masks(sh),'side':masks(pr)}
def sample(name,h):
    a=A[name];m,hm=SM[name]
    u=(a['flip']*h[None,:]*R+W/2)*a['s']+a['ox'];v=(Z1-zs[:,None])*R*a['s']+a['oy']
    ui=np.clip(np.round(u).astype(int),0,m.shape[1]-1);vi=np.clip(np.round(v).astype(int),0,m.shape[0]-1)
    ui,vi=np.broadcast_arrays(ui,vi)
    return m[vi,ui],hm[vi,ui]
F,Fh=sample('front',xs);B,Bh=sample('back',xs);S,Sh=sample('side',ys)   # F[z,x], S[z,y]
FB=F&B
sil=FB[:,None,:]&S[:,:,None]            # [z,y,x]
# arrondi : ellipse dans chaque paire d'intervalles
def intervals(row,coords):
    c=np.zeros(len(row));r=np.full(len(row),1e9)
    lab,n=ndimage.label(row)
    for k in range(1,n+1):
        idx=np.nonzero(lab==k)[0];a,b=coords[idx[0]]-VS/2,coords[idx[-1]]+VS/2
        c[idx]=(a+b)/2;r[idx]=(b-a)/2
    return c,r
cx=np.zeros(FB.shape);rx=np.ones(FB.shape);cy=np.zeros(S.shape);ry=np.ones(S.shape)
for k in range(len(zs)):
    cx[k],rx[k]=intervals(FB[k],xs);cy[k],ry[k]=intervals(S[k],ys)
nx=(xs[None,None,:]-cx[:,None,:])/rx[:,None,:];ny=(ys[None,:,None]-cy[:,:,None])/ry[:,:,None]
ell=sil&((np.abs(nx)**2.3+np.abs(ny)**2.3)<=1)
# ancienne tête : voxelisation par parité de rayons verticaux
sel=co[tri].max(1)[:,2]>1.38;T=co[tri[sel]]
cross=[[] for _ in range(len(xs)*len(ys))]
gx=(T[:,:,0]-xs[0])/VS;gy=(T[:,:,1]-ys[0])/VS
for t,ax,ay in zip(T,gx,gy):
    i0,i1=int(np.ceil(ax.min())),int(np.floor(ax.max()));j0,j1=int(np.ceil(ay.min())),int(np.floor(ay.max()))
    if i1<i0 or j1<j0:continue
    I,J=np.meshgrid(np.arange(i0,i1+1),np.arange(j0,j1+1));I=I.ravel();J=J.ravel()
    p=np.stack([I,J],-1).astype(float);a,b,c=np.stack([ax,ay],-1)
    v0=b-a;v1=c-a;v2=p-a;den=v0[0]*v1[1]-v1[0]*v0[1]
    if abs(den)<1e-12:continue
    l1=(v2[:,0]*v1[1]-v1[0]*v2[:,1])/den;l2=(v0[0]*v2[:,1]-v2[:,0]*v0[1])/den;l0=1-l1-l2
    ok=(l0>=0)&(l1>=0)&(l2>=0)
    z=l0*t[0,2]+l1*t[1,2]+l2*t[2,2]
    for ii,jj,zz in zip(I[ok],J[ok],z[ok]):
        if 0<=ii<len(xs) and 0<=jj<len(ys):cross[jj*len(xs)+ii].append(zz)
old=np.zeros(sil.shape,bool)
for jj in range(len(ys)):
    for ii in range(len(xs)):
        c=cross[jj*len(xs)+ii]
        if not c:continue
        c=np.sort(c);cnt=len(c)-np.searchsorted(c,zs)   # croisements au-dessus
        old[:,jj,ii]=(cnt%2)==1
old=ndimage.binary_opening(old,iterations=1)
Z,Y,X=np.meshgrid(zs,ys,xs,indexing='ij')
protect=((Z<1.63)&(Y<-0.035))|((np.abs(X)<0.085)&(Z<1.60))|(Z<1.47)
hairok=Fh[:,None,:]&Sh[:,:,None]&(Z>1.50)&~((Z<1.668)&(Y<-0.015)&(np.abs(X)<0.075))
new=(old&(sil|protect))|(ell&~old&hairok)
new=ndimage.binary_closing(new,iterations=1)
top=np.nonzero(zs>1.66)[0]
for j in range(new.shape[1]):new[top,j,:]=ndimage.binary_fill_holes(new[top,j,:])
lab,n=ndimage.label(new);sz=np.bincount(lab.ravel());sz[0]=0;new=lab==sz.argmax()
vol=ndimage.gaussian_filter(new.astype(np.float32),0.9)
v,f,nn,_=measure.marching_cubes(vol,0.5,spacing=(VS,VS,VS))
v=v[:,[2,1,0]]+np.array([xs[0],ys[0],zs[0]])
print('old vox',old.sum(),'new vox',new.sum(),'added',(new&~old).sum(),'removed',(old&~new).sum(),'verts',len(v),'faces',len(f))
np.savez('/tmp/w4/newhead.npz',v=v,f=f[:,[0,2,1]])
for name,hax,fl in [('front',0,1),('side',1,-1)]:
    # silhouette nouvelle tête superposée à la planche
    a=A[name];img=(sh if name=='front' else pr).copy()
    for t in v[f]:
        p=np.stack([(a['flip']*t[:,hax]*R+W/2)*a['s']+a['ox'],(Z1-t[:,2])*R*a['s']+a['oy']],-1)
        cv2.fillConvexPoly(img,np.round(p*16).astype(np.int32),(0,0,255),shift=4)
    x0=int(a['ox']);y0=max(0,int(a['oy']))
    cr=img[y0:y0+int(300*a['s']*1.3),x0:x0+int(W*a['s'])]
    bl=cv2.addWeighted(cr,0.45,(sh if name=='front' else pr)[y0:y0+cr.shape[0],x0:x0+cr.shape[1]],0.55,0)
    cv2.imwrite(f'/tmp/w4/nh_{name}.png',cv2.resize(bl,None,fx=500/bl.shape[0],fy=500/bl.shape[0]))
