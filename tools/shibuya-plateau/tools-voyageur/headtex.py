# Texture de la nouvelle tête : planches projetées (face, dos, profils) + ancien visage de face ; reste du corps recopié
import numpy as np,cv2,json
from scipy.spatial import cKDTree
A=json.load(open('/tmp/w4/align.json'));R=1000.;Z1=1.76;W=500
old=np.load('/tmp/w3/texmap.npz');OA=cv2.imread('/tmp/w3/atlas3.png')
ocol=OA[old['ys'],old['xs']].astype(np.float32);opos=old['pos'];onrm=old['nrm']
new=np.load('/tmp/w4/texmap.npz');m=np.load('/tmp/w4/mesh.npz')
ys,xs,pos,nrm,tid=new['ys'],new['xs'],new['pos'],new['nrm'],new['tri']
tri,co=m['tri'],m['co']
S=2048;OUT=np.zeros((S,S,3),np.uint8)
tz=co[tri].min(1)[:,2];headtri=tz>1.443
head=headtri[tid]
# corps : plus proche ancien texel (avec normale cohérente)
bodyold=opos[:,2]<1.44
bi=np.nonzero(bodyold)[0]
tree=cKDTree(opos)
treeb=cKDTree(opos[bi])
dd,ii=tree.query(pos,k=4,workers=4)
ddb,iib=treeb.query(pos[~head],k=4,workers=4);dd[~head]=ddb;ii[~head]=bi[iib]
dots=(onrm[ii]*nrm[:,None]).sum(-1);sc=dd+0.01*(1-dots);k=sc.argmin(1);best=ii[np.arange(len(ii)),k];bd=dd[np.arange(len(ii)),k];bdot=dots[np.arange(len(ii)),k]
col=ocol[best].copy()
# vues des planches
sh=cv2.imread('/mnt/project-files/uploads/hearth/b6ba66f8-eebd-477b-9107-5435a9fa4229').astype(np.float32)
pr=cv2.imread('/mnt/project-files/uploads/hearth/1d70a688-6bf1-4e3b-bdb8-b1cf3471e663').astype(np.float32)
hp=pos[head];hn=nrm[head]
HT=co[tri[headtri|(co[tri].max(1)[:,2]>1.38)]]
def zbuf(hax,dax,dsign,flip):
    # profondeur le long de la direction de vue, grille 1 mm
    Wd=int(.4*R);H=int(.42*R);zb=np.full((H,Wd),np.inf,np.float32)
    for t in HT:
        u=flip*t[:,hax]*R+Wd/2;v=(Z1-t[:,2])*R;dep=dsign*t[:,dax]
        x0,x1=int(np.floor(u.min())),int(np.ceil(u.max()));y0,y1=int(np.floor(v.min())),int(np.ceil(v.max()))
        if x1<0 or y1<0 or x0>=Wd or y0>=H:continue
        X,Y=np.meshgrid(np.arange(max(0,x0),min(Wd,x1+1)),np.arange(max(0,y0),min(H,y1+1)))
        a=np.array([u[0],v[0]]);b=np.array([u[1],v[1]]);c=np.array([u[2],v[2]])
        v0=b-a;v1=c-a;den=v0[0]*v1[1]-v1[0]*v0[1]
        if abs(den)<1e-9:continue
        px=X-a[0];py=Y-a[1];l1=(px*v1[1]-v1[0]*py)/den;l2=(v0[0]*py-px*v0[1])/den;l0=1-l1-l2
        ok=(l0>=-.01)&(l1>=-.01)&(l2>=-.01)
        z=l0*dep[0]+l1*dep[1]+l2*dep[2]
        Z=zb[Y,X];upd=ok&(z<Z);zb[Y[upd],X[upd]]=z[upd]
    return zb,Wd
# (nom, image, axe horizontal, axe profondeur, signe profondeur (vers caméra = petit), miroir image, alignement)
views=[('front',sh,0,1,1,1,'front',False,np.array([0,-1,0])),
       ('back',sh,0,1,-1,-1,'back',False,np.array([0,1,0])),
       ('right',pr,1,0,1,-1,'side',False,np.array([-1,0,0])),     # profil de la planche = côté droit (caméra en -x)
       ('left',pr,1,0,-1,-1,'side',True,np.array([1,0,0]))]       # côté gauche : même dessin en miroir
acc=np.zeros((len(hp),3));ws=np.zeros(len(hp))
for name,img,hax,dax,dsign,flip,al,mirror,camdir in views:
    zb,Wd=zbuf(hax,dax,dsign,flip if not mirror else flip)
    u=flip*hp[:,hax]*R+Wd/2;v=(Z1-hp[:,2])*R
    ui=np.clip(np.round(u).astype(int),0,Wd-1);vi=np.clip(np.round(v).astype(int),0,zb.shape[0]-1)
    vis=(dsign*hp[:,dax])<=zb[vi,ui]+0.004
    a=A[al];W2=500
    su=(a['flip']*hp[:,hax]*R+W2/2)*a['s']+a['ox'];sv=(Z1-hp[:,2])*R*a['s']+a['oy']
    if mirror:
        # côté gauche : y identique, image du profil réutilisée telle quelle (symétrie gauche/droite)
        pass
    sui=np.clip(np.round(su).astype(int),0,img.shape[1]-1);svi=np.clip(np.round(sv).astype(int),0,img.shape[0]-1)
    x0=np.clip(np.floor(su).astype(int),0,img.shape[1]-2);y0=np.clip(np.floor(sv).astype(int),0,img.shape[0]-2);fx=np.clip(su-x0,0,1)[:,None];fy=np.clip(sv-y0,0,1)[:,None]
    c=(img[y0,x0]*(1-fx)+img[y0,x0+1]*fx)*(1-fy)+(img[y0+1,x0]*(1-fx)+img[y0+1,x0+1]*fx)*fy
    inmask=(img[svi,sui].min(1)<200)&(c.min(1)<205)
    dt=hn@camdir
    w=np.clip((dt-0.15)/0.85,0,1)**2*vis*inmask*np.clip((hp[:,2]-1.47)/0.02,0,1)
    if name in('front','back'):w*=0.6
    acc+=c*w[:,None];ws+=w
    print(name,'visibles',vis.sum(),'utilisés',(w>0).sum())
oc=col[head]
# visage de face : couleur de l'ancien visage projetée selon la vue de face (x,z)
of=(onrm[:,1]<-0.3)&(opos[:,2]>1.45)&(opos[:,2]<1.70)&(np.abs(opos[:,0])<0.085)&(opos[:,1]<0.0)
ft=cKDTree(opos[of][:,[0,2]])
_,fi=ft.query(hp[:,[0,2]],workers=4)
near=(bd[head]<0.003)&(bdot[head]>0.6)
frontface=(hn[:,1]<-0.55)&(hp[:,2]<1.665)&(hp[:,2]>1.47)&(np.abs(hp[:,0])<0.065)
oc=np.where(frontface[:,None],ocol[of][fi],oc)
wold=np.where(frontface,14.0,near*0.12)
hc=(acc+oc*wold[:,None])/np.maximum(ws+wold,1e-6)[:,None]
hc[(ws+wold)<1e-6]=oc[(ws+wold)<1e-6]
# traits d'encre du profil projetés sur la joue / le cou (hors yeux) -> peau
L=cv2.cvtColor(np.clip(hc,0,255).astype(np.uint8)[None],cv2.COLOR_BGR2LAB)[0].astype(float)
Lo=cv2.cvtColor(np.clip(oc,0,255).astype(np.uint8)[None],cv2.COLOR_BGR2LAB)[0].astype(float)
skinold=(Lo[:,0]>120)&(Lo[:,2]>145)
ink=(L[:,0]<90)&skinold&(hp[:,2]<1.588)&(np.abs(hn[:,0])>0.35)
skin_med=np.median(hc[skinold&~ink&(hp[:,2]<1.6)],0)
hc[ink]=skin_med;print('encre joue',ink.sum())
# petites taches sombres isolées sur la peau -> peau (vote 3D)
L=cv2.cvtColor(np.clip(hc,0,255).astype(np.uint8)[None],cv2.COLOR_BGR2LAB)[0].astype(float)
sk=(L[:,0]>115)&(L[:,2]>145)
ht=cKDTree(hp);nb=ht.query_ball_point(hp,0.006,workers=4)
frac=np.array([sk[n].mean() for n in nb])
fix=(~sk)&(frac>0.72)&~frontface
hc[fix]=skin_med;print('taches peau',fix.sum())
col[head]=hc
OUT[ys,xs]=np.clip(col,0,255).astype(np.uint8)
cov=np.zeros((S,S),np.uint8);cov[ys,xs]=1
dist,lab=cv2.distanceTransformWithLabels((1-cov).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
Lc=lab[ys,xs];idx=np.zeros(lab.max()+1,np.int64);idx[Lc]=np.arange(len(Lc))
F=OUT[ys,xs][idx[lab]];F[ys,xs]=OUT[ys,xs]
cv2.imwrite('/tmp/w4/atlas4.png',F)
np.save('/tmp/w4/headmask.npy',np.stack([ys[head],xs[head]]))
