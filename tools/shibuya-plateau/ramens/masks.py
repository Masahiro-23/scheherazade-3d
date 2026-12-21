import numpy as np, cv2, sys
from PIL import Image
sys.path.insert(0,'/home/user/work/ramen/py')
from sam import embed, mask
S=1.6
img=np.array(Image.open('/home/user/work/ramen/ref.png').convert('RGB')); H,W=img.shape[:2]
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
if __name__=='__main__':
  people={'p_man':(1030,428,1108,642),'p_woman':(1100,448,1168,642),'p_white':(1168,443,1228,578),'p_dark':(1240,448,1285,545),
   'p_right':(1278,448,1328,598),'p_aboard':(998,462,1042,598),'p_far1':(1208,450,1245,530),'p_far2':(1140,450,1175,525),'p_far3':(1320,450,1345,500)}
  props={'aboardN':(140,525,366,898),'aboardF':(950,500,1016,612),'bikeN':(0,600,206,940),'bikes2':(600,505,918,748),
   'car1':(1535,458,1645,560),'car2':(1455,448,1525,505),'car3':(1585,440,1670,470),'car4':(1410,450,1460,490)}
  for k,b in {**people,**props}.items():
      m,iou=seg(b); out[k]=m; print(k,round(iou,3),m.sum())
  np.savez_compressed('/home/user/work/ramen/mask_obj.npz',**out)
  v=img.copy()
  for k,m in out.items():
      col=np.array([255,0,0]) if k.startswith('p_') else (np.array([0,255,0]) if not k.startswith('car') else np.array([0,0,255]))
      v[m]=(v[m]*.4+col*.6).astype(np.uint8)
  Image.fromarray(v).resize((1670,940)).save('/home/user/work/ramen/mask_obj.jpg',quality=85)
