import numpy as np, cv2, onnxruntime as ort
from PIL import Image
S=2688/1400
img=np.array(Image.open('../clean.png').convert('RGB')); H,W=img.shape[:2]
m=np.zeros((H,W),np.uint8)
pts=(np.array([(655,690),(700,688),(740,705),(745,788),(615,788),(630,740)])*S).astype(np.int32)
cv2.fillPoly(m,[pts],1)
# keep only dark pixels (the shadow) inside polygon, dilated
L=cv2.cvtColor(img,cv2.COLOR_RGB2LAB)[:,:,0]
m=(m>0)&(L<70); m=cv2.dilate(m.astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15)))>0
sess=ort.InferenceSession('../models/lama_fp32.onnx',providers=['CPUExecutionProvider'])
side=640; X0=int(560*S); Y0=H-side
crop=img[Y0:Y0+side,X0:X0+side]; mc=m[Y0:Y0+side,X0:X0+side]
ci=cv2.resize(crop,(512,512),interpolation=cv2.INTER_AREA).astype(np.float32)/255
mi=(cv2.resize(mc.astype(np.uint8)*255,(512,512))>0).astype(np.float32)
res=sess.run(None,{'image':ci.transpose(2,0,1)[None],'mask':mi[None,None]})[0][0].transpose(1,2,0)
if res.max()>2: res=res/255.
res=cv2.resize(np.clip(res*255,0,255).astype(np.uint8),(side,side),interpolation=cv2.INTER_CUBIC)
crop[mc]=res[mc]
Image.fromarray(img).save('../clean.png')
Image.fromarray(img).resize((1400,788),Image.LANCZOS).save('../clean_s.jpg',quality=90)
Image.fromarray(img[Y0:,X0-200:X0+side]).resize((420,320)).save('../cl_sh.jpg')
