# Alignement des têtes dessinées (face, profil, dos) sur la tête du modèle, par IoU de silhouette
import numpy as np,cv2,json
d=np.load('/tmp/w3/mesh.npz');tri,co=d['tri'],d['co']
R=1000.  # px par mètre (1 mm)
Z0,Z1=1.40,1.76
sel=co[tri].min(1)[:,2]>Z0-0.02
T=co[tri[sel]]
def model_sil(hax,flip=1):
    # hax: 0 -> x (vue de face), 1 -> y (profil)
    W=int(0.5*R);H=int((Z1-Z0)*R);m=np.zeros((H,W),np.uint8)
    for t in T:
        p=np.stack([flip*t[:,hax]*R+W/2,(Z1-t[:,2])*R],-1)
        cv2.fillConvexPoly(m,np.round(p*16).astype(np.int32),1,shift=4)
    return m.astype(bool)
sh=cv2.imread('/mnt/project-files/uploads/hearth/b6ba66f8-eebd-477b-9107-5435a9fa4229')
pr=cv2.imread('/mnt/project-files/uploads/hearth/1d70a688-6bf1-4e3b-bdb8-b1cf3471e663')
def sheet(img,x0,x1,y0,y1):
    c=img[y0:y1,x0:x1];m=c.min(2)<232
    m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((3,3),np.uint8)).astype(bool)
    return c,m
views={'front':(sh,396-90,396+90,0,170,0,1),'back':(sh,1320-90,1320+90,0,170,0,-1),'side':(pr,300,700,0,300,1,-1)}
out={}
for name,(img,x0,x1,y0,y1,hax,flip) in views.items():
    M=model_sil(hax,flip);M[int((Z1-1.47)*R):]=False;c,S=sheet(img,x0,x1,y0,y1)
    H,W=M.shape;best=(0,)
    # cherche échelle s (px planche par px modèle) et décalage
    for s in np.arange(0.395,0.43,0.0025) if name!='side' else np.arange(0.84,0.93,0.005):
        Ms=cv2.resize(M.astype(np.uint8),(max(1,int(W*s)),max(1,int(H*s))),interpolation=cv2.INTER_NEAREST).astype(bool)
        # ne compare que la partie haute (jusqu'au cou) : la planche coupe sous le menton
        h=Ms.shape[0];
        res=cv2.matchTemplate(np.pad(S,((h,h),(Ms.shape[1],Ms.shape[1]))).astype(np.float32),Ms.astype(np.float32),cv2.TM_CCORR)
        # IoU approx = 2*inter/(a+b)
        y,x=np.unravel_index(res.argmax(),res.shape);inter=res[y,x]
        iou=inter/(Ms.sum()+S[max(0,y-h):y,:].sum()*0+S.sum())  # normalisation grossière
        sc=2*inter/(Ms.sum()+S.sum())
        if sc>best[0]:best=(sc,s,x-Ms.shape[1],y-h)
    sc,s,ox,oy=best;print(name,'dice',round(sc,3),'s',s,'off',ox,oy)
    # model px (u,v) -> sheet px: (u*s+ox+x0, v*s+oy+y0)
    out[name]=dict(s=float(s),ox=float(ox+x0),oy=float(oy+y0),hax=hax,flip=flip)
    Ms=cv2.resize(M.astype(np.uint8),(int(W*s),int(H*s)),interpolation=cv2.INTER_NEAREST)
    ov=c.copy();yy,xx=np.nonzero(Ms);yy=yy+oy;xx=xx+ox;ok=(yy>=0)&(yy<ov.shape[0])&(xx>=0)&(xx<ov.shape[1])
    ov[yy[ok],xx[ok]]=(ov[yy[ok],xx[ok]]*0.5+np.array([0,0,255])*0.5).astype(np.uint8)
    cv2.imwrite(f'/tmp/w4/ov_{name}.png',cv2.resize(ov,None,fx=600/ov.shape[0],fy=600/ov.shape[0]))
json.dump(out,open('/tmp/w4/align.json','w'),indent=1)
