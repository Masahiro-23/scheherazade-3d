from masks import *
import masks
o={}
# ciel
m1,i1=seg((1090,0,1330,290),pos=[(1150,20),(1250,150),(1180,200),(1300,40),(1220,250),(1110,100)],neg=[(1120,180),(1290,300),(1350,120),(1050,100)],usebox=False)
o['sky']=m1; print('sky',i1,m1.sum())
o['treeN'],i=seg((1150,0,1670,640),pos=[(1400,60),(1600,150),(1650,450),(1300,240),(1620,560)],neg=[(1250,150),(1700,0)]); print('treeN',i)
o['treeM'],i=seg((1230,170,1470,540),pos=[(1300,260),(1400,350),(1440,500)],neg=[(1200,300)]); print('treeM',i)
o['lamp'],i=seg((1470,105,1565,680),pos=[(1520,170),(1525,400),(1527,600)]); print('lamp',i)
o['rail'],i=seg((1330,495,1670,925),pos=[(1495,700),(1590,800),(1640,700),(1410,600)],neg=[(1550,620),(1450,860)]); print('rail',i)
o['bush'],i=seg((1330,500,1670,860),pos=[(1450,560),(1600,660),(1520,600)],neg=[(1400,800)]); print('bush',i)
o['plantL'],i=seg((0,415,170,640),pos=[(80,500),(40,560)]); print('plantL',i)
np.savez_compressed('/home/user/work/ramen/mask_right.npz',**o)
v=img.copy()
cols=dict(sky=(0,80,255),treeN=(0,255,0),treeM=(0,160,0),lamp=(255,0,255),rail=(255,0,0),bush=(255,255,0),plantL=(0,255,255))
for k,m in o.items(): v[m]=(v[m]*.4+np.array(cols[k])*.6).astype(np.uint8)
Image.fromarray(v).resize((1670,940)).save('/home/user/work/ramen/mask_right.jpg',quality=85)
