import numpy as np
from PIL import Image
from rembg import remove, new_session
im = Image.open('/mnt/user-data/uploads/cca19f28-image.jpg').convert('RGB')
x0,y0,x1,y1 = 1100,470,1620,1500
crop = im.crop((x0,y0,x1,y1))
cut = remove(crop, session=new_session('isnet-anime'))
a=np.array(cut); ys,xs=np.where(a[:,:,3]>40)
print(xs.min(),xs.max(),ys.min(),ys.max())
cut=cut.crop((xs.min()-4,ys.min()-4,xs.max()+5,ys.max()+5)); cut.save('hero.png'); print(cut.size)
bg=Image.new('RGB',cut.size,(255,0,255)); bg.paste(cut,(0,0),cut); bg.save('hero_prev.png')
# --- découpage en 5 morceaux (exécuter dans /tmp/hero après le détourage ci-dessus) ---
# import numpy as np, json
# from PIL import Image, ImageDraw
# from scipy import ndimage
# im = np.array(Image.open('hero.png').convert('RGBA')).astype(np.float32)
# H, W = im.shape[:2]
# A = im[:,:,3] > 20
# yy, xx = np.mgrid[0:H, 0:W]
# def poly(pts):
#     m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).polygon(pts, fill=255); return np.array(m) > 0
# def below(p, q):  # sous la droite p-q
#     (x0,y0),(x1,y1) = p,q
#     return yy > y0 + (xx-x0)*(y1-y0)/(x1-x0)
# armL = A & poly([(0,290),(84,290),(84,430),(72,480),(50,515),(44,568),(0,568)]) & below((20,312),(80,335))
# armR = A & poly([(246,290),(338,290),(338,580),(297,580),(294,410),(250,410)]) & below((250,327),(318,300))
# hem = below((60,626),(165,654)) & below((165,654),(280,640))
# legs = A & hem & (yy > 600)
# legL = legs & (xx < 168); legR = legs & (xx >= 168)
# body = A & ~armL & ~armR & ~legs
# def layer(mask, rgba=im):
#     out = rgba.copy(); out[:,:,3] = np.where(mask, rgba[:,:,3], 0); return out
# # corps : on bouche le trou laissé par les bras avec la couleur du vêtement voisin (révélé quand le bras se balance)
# def fill_holes(lay, hole, width):
#     a = lay[:,:,3] > 128
#     d, (iy, ix) = ndimage.distance_transform_edt(~a, return_indices=True)
#     f = hole & (d <= width)
#     lay[f, :3] = lay[iy[f], ix[f], :3]; lay[f, 3] = 255
#     return lay
# B = layer(body)
# B = fill_holes(B, (armL & (yy < 470) | armR & (yy < 410)) & ~body, 14)
# # jambes : on prolonge le haut sous la tunique (40 px) pour qu'aucun vide n'apparaisse quand la jambe descend
# def extend_top(lay, ext=44):
#     a = lay[:,:,3] > 128
#     out = lay.copy()
#     for x in range(W):
#         col = np.where(a[:, x])[0]
#         if len(col) == 0: continue
#         t = col[0]; src = lay[min(t+6, H-1), x]
#         y0 = max(0, t-ext); out[y0:t+6, x] = src
#     return out
# L = extend_top(layer(legL)); R = extend_top(layer(legR))
# names = {'body': B, 'legL': L, 'legR': R, 'armL': layer(armL), 'armR': layer(armR)}
# import os
# os.makedirs('out', exist_ok=True)
# for k, v in names.items():
#     Image.fromarray(v.clip(0,255).astype(np.uint8)).save(f'out/hero-peint-{k}.webp', lossless=False, quality=92)
# def bot(m): return int(np.where(m.any(1))[0].max())
# print(json.dumps({'w': W, 'h': H, 'top': int(np.where(A.any(1))[0].min()), 'legLbottom': bot(legL), 'legRbottom': bot(legR)}))
