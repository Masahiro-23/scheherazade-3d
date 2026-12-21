from mk import *
o={}
o['sky'],i=seg((820,0,1420,300),pos=[(900,20),(1050,80),(1300,40),(1100,150),(1000,200),(1380,100),(1220,230)],neg=[(1170,150),(930,150),(1280,200),(1020,240)],usebox=False); print('sky',i)
o['treeL'],i=seg((490,270,860,370),pos=[(530,310),(640,300),(720,310),(800,320)],neg=[(685,250)]); print('treeL',i)
o['treeR'],i=seg((915,270,1110,500),pos=[(970,320),(1040,380),(990,430)],neg=[(1150,300)]); print('treeR',i)
o['treeR2'],i=seg((1390,300,1560,520),pos=[(1450,360),(1500,420)]); print('treeR2',i)
o['lamp1'],i=seg((530,110,820,470),pos=[(686,200),(686,400),(560,125),(790,200)],neg=[(620,300)]); print('lamp1',i)
o['lamp2'],i=seg((860,245,945,380),pos=[(880,330),(925,258)]); print('lamp2',i)
o['railL'],i=seg((0,375,610,890),pos=[(100,560),(250,500),(30,700),(500,420),(120,800)],neg=[(330,650),(200,300)]); print('railL',i)
o['railR'],i=seg((800,385,1670,940),pos=[(1100,700),(1300,900),(950,550),(860,450),(1000,800)],neg=[(1400,700),(700,700)]); print('railR',i)
run2=None
np.savez_compressed(R+'mask_struct.npz',**o)
vv=img.copy()
cols=dict(sky=(0,80,255),treeL=(0,255,0),treeR=(0,160,0),treeR2=(0,120,60),lamp1=(255,0,255),lamp2=(255,120,255),railL=(255,0,0),railR=(255,255,0))
for k,m in o.items(): vv[m]=(vv[m]*.4+np.array(cols[k])*.6).astype(np.uint8)
Image.fromarray(vv).resize((1670,940)).save(R+'mask_struct.jpg',quality=85)
