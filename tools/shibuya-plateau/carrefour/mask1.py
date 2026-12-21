import numpy as np, sys
from PIL import Image
from sam import embed, mask
S=2688/1400
img=np.array(Image.open('../ref.jpg').convert('RGB'))
H,W=img.shape[:2]
full=np.zeros((H,W),bool)
# boxes in 1400-scale, grouped by crop windows (x0,y0,x1,y1) 1400-scale
groups={
 (0,190,520,536):[(3,325,64,472),(338,318,388,452),(406,318,446,416),(440,322,472,416),(470,325,494,392)],
 (430,150,1000,530):[(536,328,560,372),(556,328,580,370),(605,336,657,385),(735,332,770,372),(765,336,805,377),(800,334,864,394),(843,336,960,415),(948,328,978,378),(982,330,1005,378),(745,320,780,345)],
 (930,220,1400,533):[(1053,325,1088,418),(1083,327,1113,420),(1120,326,1150,416),(1147,326,1177,416),(1280,322,1348,480)],
 (310,244,1090,764):[(605,248,790,758)],
}
for (x0,y0,x1,y1),boxes in groups.items():
    X0,Y0,X1,Y1=[int(round(v*S)) for v in (x0,y0,x1,y1)]
    crop=img[Y0:Y1,X0:X1]; emb,s=embed(crop)
    for b in boxes:
        bb=[b[0]*S-X0,b[1]*S-Y0,b[2]*S-X0,b[3]*S-Y0]
        m,iou=mask(emb,s,crop.shape,box=bb)
        print(b,round(iou,3),m.sum())
        full[Y0:Y1,X0:X1]|=m
np.save('../mask_people.npy',full)
v=img.copy(); v[full]=(v[full]*.3+np.array([255,0,255])*.7).astype(np.uint8)
Image.fromarray(v).resize((1400,788)).save('../mask_people.jpg',quality=85)
