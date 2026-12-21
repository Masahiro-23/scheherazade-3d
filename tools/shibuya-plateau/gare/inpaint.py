import numpy as np, cv2, onnxruntime as ort, sys
from PIL import Image
R='/home/user/work/gare/'
sess=ort.InferenceSession('/home/user/work/carrefour/models/lama_fp32.onnx',providers=['CPUExecutionProvider'])
def inpaint(img,m):
    H,W=m.shape; out=img.copy()
    n,lab,stats,_=cv2.connectedComponentsWithStats(m.astype(np.uint8))
    for i in sorted(range(1,n),key=lambda i:stats[i,4]):
        x,y,w,h,a=stats[i]
        side=int(min(max(512,2.2*max(w,h)),H)); cx,cy=x+w/2,y+h/2
        X0=int(np.clip(cx-side/2,0,W-side)); Y0=int(np.clip(cy-side/2,0,H-side))
        crop=out[Y0:Y0+side,X0:X0+side]; mc=m[Y0:Y0+side,X0:X0+side]
        ci=cv2.resize(crop,(512,512),interpolation=cv2.INTER_AREA).astype(np.float32)/255
        mi=(cv2.resize(mc.astype(np.uint8)*255,(512,512),interpolation=cv2.INTER_AREA)>0).astype(np.float32)
        res=sess.run(None,{'image':ci.transpose(2,0,1)[None],'mask':mi[None,None]})[0][0].transpose(1,2,0)
        if res.max()>2: res=res/255.
        res=cv2.resize(np.clip(res*255,0,255).astype(np.uint8),(side,side),interpolation=cv2.INTER_CUBIC)
        sel=mc&(lab[Y0:Y0+side,X0:X0+side]==i); crop[sel]=res[sel]
    return out
img=np.array(Image.open(R+'ref.png').convert('RGB')); H,W=img.shape[:2]
ob=np.load(R+'mask_obj.npz'); st=dict(np.load(R+'mask_struct.npz'))
m=np.zeros((H,W),bool); peo=np.zeros((H,W),bool); car=np.zeros((H,W),bool)
for k in ob.files:
    mk=ob[k]; m|=mk
    if k.startswith('p_'): peo|=mk
    else: car|=mk
    if k.startswith('p_'):
        ys,xs=np.nonzero(mk); yb=ys.max(); hh=yb-ys.min()
        ref=np.zeros_like(mk); sel=ys>yb-hh*0.6; yy=2*yb-ys[sel]; ok=yy<H
        ref[yy[ok],xs[sel][ok]]=True
        ref=cv2.dilate(ref.astype(np.uint8),np.ones((9,15),np.uint8))>0
        m|=ref
m=cv2.dilate(m.astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(13,13)))>0
np.save(R+'mask_all.npy',m)
S=1.6
yy,xx=np.mgrid[0:H,0:W]
# rambarde : rien sous le pied des poteaux (reflets sur le trottoir)
bx=np.array([0,955,977,1005,1035,1065,1300,1670])*S; by=np.array([760,750,645,605,598,585,565,565])*S
st['rampe']&=yy<np.interp(xx,bx,by)+6
# lampadaire : le banc n'en fait pas partie
st['lampe']&=(yy<585*S)|((xx>232*S)&(xx<272*S))
st['rampe']&=~cv2.dilate(peo.astype(np.uint8),np.ones((9,9),np.uint8)).astype(bool)
np.savez_compressed(R+'mask_struct2.npz',**st)
clean=inpaint(img,m); Image.fromarray(clean).save(R+'clean.png')
fg=st['arbres']|st['lampe']|st['rampe']|st['panneau']|st['bus1']|st['bus2']|st['buissons']|st['poteaux']
fg=cv2.dilate(fg.astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15)))>0
cb=inpaint(clean,fg); Image.fromarray(cb).save(R+'clean_bg.png')
Image.fromarray(clean).resize((1670,940),Image.LANCZOS).save(R+'clean_s.jpg',quality=88)
Image.fromarray(cb).resize((1670,940),Image.LANCZOS).save(R+'clean_bg_s.jpg',quality=88)
