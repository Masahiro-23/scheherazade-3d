import onnxruntime as o, numpy as np
from PIL import Image
s=o.InferenceSession('/home/user/work/ramen/models/esr.onnx')
a=np.asarray(Image.open('ref_small.png').convert('RGB')).astype(np.float32)/255
H,W,_=a.shape; T=160; P=12
out=np.zeros((H*4,W*4,3),np.float32)
for y in range(0,H,T):
  for x in range(0,W,T):
    y0,x0=max(0,y-P),max(0,x-P); y1,x1=min(H,y+T+P),min(W,x+T+P)
    t=a[y0:y1,x0:x1].transpose(2,0,1)[None]
    r=s.run(None,{'input':t})[0][0].transpose(1,2,0)
    yy,xx=y-y0,x-x0; h=min(T,H-y); w=min(T,W-x)
    out[y*4:(y+h)*4,x*4:(x+w)*4]=r[yy*4:(yy+h)*4,xx*4:(xx+w)*4]
im=Image.fromarray((np.clip(out,0,1)*255).astype(np.uint8))
im.save('ref4x.png'); im.resize((2672,1504),Image.LANCZOS).save('ref.png'); print(im.size)
