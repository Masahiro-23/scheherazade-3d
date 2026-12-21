import numpy as np, cv2, onnxruntime as ort
from PIL import Image
S=2688/1400
img=np.array(Image.open('../ref.jpg').convert('RGB')); H,W=img.shape[:2]
m=np.load('../mask_people.npy').copy()
pr=np.load('../mask_props.npz')
for k in pr.files: m|=pr[k]
# HUD (1400 coords): circles
hud=np.zeros((H,W),np.uint8)
for (cx,cy,r) in [(147,121,92),(50,52,22),(222,118,14),(147,45,10),(1285,555,48),(1175,631,62),(1285,693,50)]:
    cv2.circle(hud,(int(cx*S),int(cy*S)),int(r*S),1,-1)
cv2.rectangle(hud,(int(1030*S),int(614*S)),(int(1112*S),int(650*S)),1,-1)
m|=hud>0
m=cv2.dilate(m.astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(11,11)))>0
np.save('../mask_all.npy',m)
sess=ort.InferenceSession('../models/lama_fp32.onnx',providers=['CPUExecutionProvider'])
out=img.copy()
n,lab,stats,_=cv2.connectedComponentsWithStats(m.astype(np.uint8))
order=sorted(range(1,n),key=lambda i:stats[i,4])
for i in order:
    x,y,w,h,a=stats[i]
    side=int(max(512,2.2*max(w,h))); side=min(side,H)
    cx,cy=x+w/2,y+h/2
    X0=int(np.clip(cx-side/2,0,W-side)); Y0=int(np.clip(cy-side/2,0,H-side))
    crop=out[Y0:Y0+side,X0:X0+side]; mc=m[Y0:Y0+side,X0:X0+side]
    ci=cv2.resize(crop,(512,512),interpolation=cv2.INTER_AREA).astype(np.float32)/255
    mi=(cv2.resize(mc.astype(np.uint8)*255,(512,512),interpolation=cv2.INTER_AREA)>0).astype(np.float32)
    res=sess.run(None,{'image':ci.transpose(2,0,1)[None],'mask':mi[None,None]})[0][0].transpose(1,2,0)
    if res.max()>2: res=res/255.
    res=cv2.resize(np.clip(res*255,0,255).astype(np.uint8),(side,side),interpolation=cv2.INTER_CUBIC)
    sel=mc&(lab[Y0:Y0+side,X0:X0+side]==i)
    # also fill other masked pixels in this crop not yet processed? only this component
    crop[sel]=res[sel]
    print(i,w,h,side)
Image.fromarray(out).save('../clean.png')
Image.fromarray(out).resize((1400,788),Image.LANCZOS).save('../clean_s.jpg',quality=90)
