import numpy as np, onnxruntime as ort
from PIL import Image
M='/home/user/work/carrefour/models/'
enc=ort.InferenceSession(M+'sam_vit_b_01ec64.encoder.onnx',providers=['CPUExecutionProvider'])
dec=ort.InferenceSession(M+'sam_vit_b_01ec64.decoder.onnx',providers=['CPUExecutionProvider'])
def embed(crop):
    h,w=crop.shape[:2]
    im=np.array(Image.fromarray(crop).resize((1024,682),Image.BILINEAR)).astype(np.float32)
    return enc.run(None,{'input_image':im})[0],(1024/w,682/h)
def mask(emb,s,shape,box=None,pos=(),neg=()):
    pts=[];lab=[]
    if box is not None: pts+= [[box[0],box[1]],[box[2],box[3]]]; lab+=[2,3]
    for p in pos: pts.append(p); lab.append(1)
    for p in neg: pts.append(p); lab.append(0)
    if box is None: pts.append([0,0]); lab.append(-1)
    pc=(np.array(pts,np.float32)*np.array(s,np.float32))[None]; pl=np.array(lab,np.float32)[None]
    m,iou,_=dec.run(None,{'image_embeddings':emb,'point_coords':pc,'point_labels':pl,
        'mask_input':np.zeros((1,1,256,256),np.float32),'has_mask_input':np.zeros(1,np.float32),
        'orig_im_size':np.array((682,1024),np.float32)})
    m=np.array(Image.fromarray(m[0,0]>0).resize((shape[1],shape[0])))
    return m, float(iou[0,0])
