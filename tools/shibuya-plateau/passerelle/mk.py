import numpy as np, cv2, sys
from PIL import Image
sys.path.insert(0,'/home/user/work/pass/py')
from sam import embed, mask
S=1.6
img=np.array(Image.open('/home/user/work/pass/ref.png').convert('RGB')); H,W=img.shape[:2]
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
R='/home/user/work/pass/'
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
    people={'p_woman':(295,345,428,770),'p_w2':(458,342,518,535),'p_man':(510,335,578,532),'p_m3':(600,350,640,450),'p_w4':(636,355,682,498),
      'p_m5':(710,345,765,498),'p_m6':(762,350,800,450),'p_far1':(690,345,725,420),'p_far2':(795,345,840,420),'p_far3':(730,330,770,360)}
    cars={'c_taxi':(1452,682,1635,812),'c_white':(1180,605,1318,712),'c_taxi2':(1350,528,1480,615),'c_w3':(1252,468,1322,518),'c_r1':(1078,476,1132,522),
      'c_w4':(1188,475,1245,518),'c_f1':(1200,445,1255,485),'c_f2':(1140,425,1200,470),'c_f3':(1060,420,1120,465),'c_f4':(1100,385,1140,430)}
    run({**people,**cars},'mask_obj.npz',lambda k:(255,0,0) if k[0]=='p' else (0,0,255))
