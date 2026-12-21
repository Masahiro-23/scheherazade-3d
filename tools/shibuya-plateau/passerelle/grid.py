import sys; sys.path.insert(0,'.')
from cam import *
from PIL import Image, ImageDraw
im=Image.open('/home/user/work/pass/ref.png').convert('RGB').resize((1670,940)); d=ImageDraw.Draw(im)
def line(a,b,c):
    P=np.linspace(a,b,80); q=proj(P); q=q[q[:,2]>.3]
    d.line([tuple(p[:2]) for p in q],fill=c,width=2)
for x in (-3.0,-2,-1,0,0.85): line([x,0,0],[x,0,-80],(0,255,255))
for z in range(-4,-60,-4): line([-3,0,z],[0.85,0,z],(255,255,0))
for x in (6,9.5,13,16.5,20,24): line([x,-5.5,0],[x,-5.5,-200],(255,0,255))
for x in (-3.0,0.85): line([x,1.1,-2],[x,1.1,-80],(255,120,0))
im.save('/home/user/work/pass/grid.jpg',quality=85)
