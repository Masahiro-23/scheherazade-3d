# Nettoyage de l'atlas dans l'espace 3D (indépendant des îlots UV) :
# couleurs des planches, aplats par filtre bilatéral 3D, cheveux sans taches de peau
import numpy as np,cv2,sys
from scipy.spatial import cKDTree
src,out=sys.argv[1],sys.argv[2]
R=float(sys.argv[3]) if len(sys.argv)>3 else .005
A=cv2.imread(src);d=np.load('/tmp/w3/texmap.npz');ys,xs,pos,nrm=d['ys'],d['xs'],d['pos'],d['nrm']
C=cv2.cvtColor(A[ys,xs][None],cv2.COLOR_BGR2LAB)[0].astype(np.float32)
for c,(m0,s0,m1,s1) in enumerate([(76,43.8,87,49.9),(134.8,4.4,136.2,5.8),(136.5,10.9,138.2,13.6)]):
    C[:,c]=(C[:,c]-m0)*(s1/s0)+m1
C=np.clip(C,0,255);C0=C.copy()
tree=cKDTree(pos)
face=(nrm[:,1]<-0.45)&(pos[:,2]>1.47)&(pos[:,2]<1.68)&(np.abs(pos[:,0])<0.075)
def bilateral(C,r,sig):
    out=np.empty_like(C);n=len(C);step=60000
    for s in range(0,n,step):
        e=min(n,s+step);dd,ii=tree.query(pos[s:e],k=24,distance_upper_bound=r,workers=4)
        ok=np.isfinite(dd);ii=np.where(ok,ii,s)
        nb=C[ii];dc=((nb-C[s:e,None])**2).sum(-1)
        w=np.exp(-dc/(2*sig*sig))*np.exp(-(np.where(ok,dd,r)**2)/(2*(r/2)**2))*ok
        w[:,0]=np.maximum(w[:,0],1e-3)
        out[s:e]=(w[...,None]*nb).sum(1)/w.sum(1,keepdims=True)
    return out
for it in range(3):C=bilateral(C,R,9)
C[face]=bilateral(C0,0.0025,8)[face]   # visage : traits gardés
# cheveux
head=pos[:,2]>1.47
skin=(C[:,0]>120)&(C[:,2]>140)
hi=np.nonzero(head)[0];ht=cKDTree(pos[hi]);nb=ht.query_ball_point(pos[hi],0.012,workers=4)
hs=skin[hi];frac=np.array([hs[n].mean() for n in nb]);fx=face[hi]
hair=C[hi][(~hs)&(C[hi,0]<90)];hair_col=np.median(hair,0)
toh=hs&(frac<0.45)&~fx
C[hi[toh]]=hair_col
print('taches',toh.sum())
# peau à la teinte de la planche (L 164, a 147, b 163)
sk=(C[:,0]>150)&(C[:,1]>141)&(C[:,2]>155)
w=np.clip((C[:,0]-150)/15,0,1)*sk
C[:,0]-=w*28;C[:,1]+=w*(146.7-147.2);C[:,2]+=w*(162.6-168.7)
# sac : faces latérales peintes en tunique -> cuir
vlab=np.load('/tmp/w3/vlab.npy');tri=np.load('/tmp/w3/mesh.npz')['tri'];comp=vlab[tri[d['tri'],0]]
bag=np.isin(comp,[12,13])
brown=bag&(C[:,2]>150)&(C[:,0]>70)
bagc=np.median(C[brown],0);navy=bag&(C[:,2]<148)
C[navy,1:]=bagc[1:];C[navy,0]=np.clip(C[navy,0]*0.3+bagc[0]*0.7,0,255)
# sous l'ourlet : taches couleur peau -> pantalon
pants=(pos[:,2]>.3)&(pos[:,2]<.5)&(np.abs(pos[:,0])<.2);pc=np.median(C[pants],0)
hem=(pos[:,2]<.62)&(pos[:,2]>.45)&(C[:,2]>150)&(C[:,0]>120)&~bag
C[hem]=pc
# mains : traînées bleu nuit -> peau
skc=np.median(C[sk&(pos[:,2]>1.5)],0)
hand=(np.abs(pos[:,0])>.215)&(pos[:,2]<.84)&(pos[:,2]>.55)&(C[:,2]<145)
C[hand]=skc
print('sac',navy.sum(),'ourlet',hem.sum(),'mains',hand.sum())
O=A.copy()
O[ys,xs]=cv2.cvtColor(np.clip(C,0,255).astype(np.uint8)[None],cv2.COLOR_LAB2BGR)[0]
# marge autour des îlots (mipmaps)
cov=np.zeros(A.shape[:2],np.uint8);cov[ys,xs]=1
inv=(1-cov).astype(np.uint8)
dist,lab=cv2.distanceTransformWithLabels(inv,cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
Lc=lab[ys,xs];idx=np.zeros(lab.max()+1,np.int64);idx[Lc]=np.arange(len(Lc))
F=O[ys,xs][idx[lab]];F[ys,xs]=O[ys,xs]
cv2.imwrite(out,F,[cv2.IMWRITE_JPEG_QUALITY,94] if out.endswith('jpg') else [])
