import numpy as np, cv2, onnxruntime as ort
from PIL import Image
from sam import embed, mask
S=2688/1400
img=np.array(Image.open('../ref.jpg').convert('RGB')); H,W=img.shape[:2]
objs={'aboard1':(226,346,270,426),'aboard2':(296,346,340,414),'trash':(187,375,227,435),'stand':(385,340,413,390)}
X0,Y0,X1,Y1=[int(v*S) for v in (150,250,450,450)]
c=img[Y0:Y1,X0:X1]; emb,s=embed(c)
pr=dict(np.load('../mask_props.npz'))
for k,b in objs.items():
    m,iou=mask(emb,s,c.shape,box=[b[0]*S-X0,b[1]*S-Y0,b[2]*S-X0,b[3]*S-Y0]); print(k,iou,m.sum())
    full=np.zeros((H,W),bool); full[Y0:Y1,X0:X1]=m; pr[k]=full
np.savez_compressed('../mask_props.npz',**pr)
# inpaint those on clean.png
cl=np.array(Image.open('../clean.png').convert('RGB'))
mm=np.zeros((H,W),bool)
for k in objs: mm|=pr[k]
mm=cv2.dilate(mm.astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(11,11)))>0
sess=ort.InferenceSession('../models/lama_fp32.onnx',providers=['CPUExecutionProvider'])
side=700; X0=int(140*S); Y0=int(150*S)
crop=cl[Y0:Y0+side,X0:X0+side]; mc=mm[Y0:Y0+side,X0:X0+side]
ci=cv2.resize(crop,(512,512),interpolation=cv2.INTER_AREA).astype(np.float32)/255
mi=(cv2.resize(mc.astype(np.uint8)*255,(512,512))>0).astype(np.float32)
res=sess.run(None,{'image':ci.transpose(2,0,1)[None],'mask':mi[None,None]})[0][0].transpose(1,2,0)
if res.max()>2: res=res/255.
res=cv2.resize(np.clip(res*255,0,255).astype(np.uint8),(side,side),interpolation=cv2.INTER_CUBIC)
crop[mc]=res[mc]
Image.fromarray(cl).save('../clean.png')
Image.fromarray(cl[Y0:Y0+side,X0:X0+side]).resize((500,500)).save('../cl_ab.jpg')
