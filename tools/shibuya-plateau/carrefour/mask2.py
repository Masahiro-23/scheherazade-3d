import numpy as np
from PIL import Image
from sam import embed, mask
S=2688/1400
img=np.array(Image.open('../ref.jpg').convert('RGB'))
H,W=img.shape[:2]
out={}
def crop_for(b,pad=30):
    x0,y0,x1,y1=b; w=x1-x0+2*pad; h=y1-y0+2*pad
    if w/h<1.5: w=h*1.5
    else: h=w/1.5
    cx,cy=(x0+x1)/2,(y0+y1)/2
    X0=max(0,cx-w/2); Y0=max(0,cy-h/2); X1=min(1400,X0+w); Y1=min(788,Y0+h); X0=X1-w if X1-w>=0 else 0; Y0=Y1-h if Y1-h>=0 else 0
    return [int(round(v*S)) for v in (X0,Y0,X0+w,Y0+h)]
objs={
 'poleL':(503,0,530,410),'signpole':(470,212,505,424),'poleR':(1038,40,1064,420),'tlight':(912,136,985,170),'tlarm':(980,140,1050,162),
 'pedsig':(1056,226,1090,280),'yield':(25,238,62,445),'railL':(0,468,122,632),'railM':(495,352,610,422),'railR':(948,362,1046,412),
 'lampR':(950,55,1050,80),'lampL':(518,138,602,162),'pole_mid':(612,150,632,330),
}
for k,b in objs.items():
    X0,Y0,X1,Y1=crop_for(b); X1=min(X1,W); Y1=min(Y1,H)
    c=img[Y0:Y1,X0:X1]; emb,s=embed(c)
    bb=[b[0]*S-X0,b[1]*S-Y0,b[2]*S-X0,b[3]*S-Y0]
    m,iou=mask(emb,s,c.shape,box=bb)
    full=np.zeros((H,W),bool); full[Y0:Y1,X0:X1]=m; out[k]=full
    print(k,round(iou,3),m.sum())
np.savez_compressed('../mask_props.npz',**out)
v=img.copy(); allm=np.zeros((H,W),bool)
for m in out.values(): allm|=m
v[allm]=(v[allm]*.3+np.array([0,255,0])*.7).astype(np.uint8)
Image.fromarray(v).resize((1400,788)).save('../mask_props.jpg',quality=85)
