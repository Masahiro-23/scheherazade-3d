import sys; sys.path.insert(0,'/home/user/work/gare/py')
from cam import *
from PIL import Image, ImageDraw
im=Image.open('/home/user/work/gare/ref_v.png').convert('RGB'); d=ImageDraw.Draw(im)
def line(a,b,c,w=2):
    P=np.linspace(a,b,80); q=proj(P); q=q[q[:,2]>.3]
    d.line([tuple(p[:2]) for p in q],fill=c,width=w)
A,B=fac(-12),fac(70)
line([A[0],0,A[1]],[B[0],0,B[1]],(255,0,0),3)
for h in (6,10): line([A[0],h,A[1]],[B[0],h,B[1]],(255,120,0))
for z in range(0,-40,-4): line([-14,0,z],[12,0,z],(255,255,0),1)
for x in range(-12,14,2): line([x,0,4],[x,0,-40],(0,255,255),1)
r=np.array(ROOF); line(r[0],r[1],(255,0,255),3)
for pts in (RAIL,RAIL2):
    for a,b in zip(pts[:-1],pts[1:]): line([a[0],1.1,a[1]],[b[0],1.1,b[1]],(0,255,0),3); line([a[0],0,a[1]],[b[0],0,b[1]],(0,160,0),3)
for (x0,x1,z0,z1,h) in [(-6,-3.64,-10,-13,.47),(-7,-5.2,-14,-24,.62)]:
    for y in (0,h):
        for a,b in [((x0,z0),(x1,z0)),((x1,z0),(x1,z1))]: line([a[0],y,a[1]],[b[0],y,b[1]],(0,0,255),2)
for (x,z,h) in [(4.7,-15.2,1.5),(9.4,-32.8,3.2),(-4.55,-15.2,6)]: line([x,0,z],[x,h,z],(255,255,255),3)
im.save('/home/user/work/gare/grid2.jpg',quality=85)
