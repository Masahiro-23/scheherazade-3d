import masks
from masks import *
masks.img=np.array(Image.open('/home/user/work/ramen/clean_bg.png').convert('RGB'))
import masks as M
img2=M.img
def seg2(b,pos,neg):
    X0,Y0,X1,Y1=crop_for(b); c=img2[Y0:Y1,X0:X1]; emb,s=embed(c)
    m,iou=mask(emb,s,c.shape,pos=[(p[0]*S-X0,p[1]*S-Y0) for p in pos],neg=[(p[0]*S-X0,p[1]*S-Y0) for p in neg])
    full=np.zeros(img2.shape[:2],bool); full[Y0:Y1,X0:X1]=m; return full,iou
m,i=seg2((1090,0,1670,330),[(1150,20),(1250,150),(1200,240),(1300,40),(1380,60),(1450,20),(1600,30),(1280,200)],[(1350,250),(1500,300),(1120,200),(1640,250)])
print(i,m.sum())
np.save('/home/user/work/ramen/mask_skybg.npy',m)
v=img2.copy(); v[m]=(v[m]*.4+np.array([0,80,255])*.6).astype(np.uint8)
Image.fromarray(v).resize((1670,940)).crop((1000,0,1670,600)).save('/tmp/z3.jpg')
