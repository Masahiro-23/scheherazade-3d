import numpy as np, cv2, sys
from PIL import Image
sys.path.insert(0,'/home/user/work/gare/py')
from sam import embed, mask
S=1.6
img=np.array(Image.open('/home/user/work/gare/ref.png').convert('RGB')); H,W=img.shape[:2]
def crop_for(b,pad=20):
    x0,y0,x1,y1=[v*S for v in b]; pad*=S; w=x1-x0+2*pad; h=y1-y0+2*pad
    if w/h<1.5: w=h*1.5
    else: h=w/1.5
    w=min(w,W); h=min(h,H)
    cx,cy=(x0+x1)/2,(y0+y1)/2
    X0=int(np.clip(cx-w/2,0,W-w)); Y0=int(np.clip(cy-h/2,0,H-h))
    return X0,Y0,int(X0+w),int(Y0+h)
def seg(b,pos=(),neg=(),usebox=True):
    X0,Y0,X1,Y1=crop_for(b); c=img[Y0:Y1,X0:X1]; emb,s=embed(c)
    bb=[b[0]*S-X0,b[1]*S-Y0,b[2]*S-X0,b[3]*S-Y0] if usebox else None
    m,iou=mask(emb,s,c.shape,box=bb,pos=[(p[0]*S-X0,p[1]*S-Y0) for p in pos],neg=[(p[0]*S-X0,p[1]*S-Y0) for p in neg])
    full=np.zeros((H,W),bool); full[Y0:Y1,X0:X1]=m; return full,iou
out={}
R='/home/user/work/gare/'
def run(objs,fn,col):
    o={}
    for k,v in objs.items():
        b,pos,neg=(v+([],[]))[:3] if isinstance(v,list) else (v,[],[])
        m,iou=seg(b,pos=pos,neg=neg); o[k]=m; print(k,round(iou,3),m.sum())
    np.savez_compressed(R+fn,**o)
    vv=img.copy()
    for k,m in o.items(): vv[m]=(vv[m]*.4+np.array(col(k))*.6).astype(np.uint8)
    Image.fromarray(vv).resize((1670,940)).save(R+fn.replace('.npz','.jpg'),quality=85)
    return o
if __name__=='__main__':
    people={'p_assis':(158,463,240,642),'p_femme':(366,448,430,630),'p_h1':(324,448,379,584),'p_blanc':(526,441,579,587),'p_f2':(621,453,667,580),
      'p_sac':(806,448,864,588),'p_h2':(866,451,909,574),'p_rouge':(896,453,929,574),'p_f3':(960,456,1004,567),'p_h3':(1013,456,1050,562),
      'p_arret':(1125,455,1242,553)}
    cars={'c_taxi':(1262,450,1618,680)}
    run({**people,**cars},'mask_obj.npz',lambda k:(255,0,0) if k[0]=='p' else (0,0,255))
