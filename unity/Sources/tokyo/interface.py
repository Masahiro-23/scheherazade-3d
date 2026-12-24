"""Mini-carte (d'après les volumes de collision) et icônes de l'interface. python3 interface.py tokyo.blend Assets/Art"""
import sys, bpy
import numpy as np
from PIL import Image, ImageDraw
bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); boxes = np.array([v.co[:] for v in bpy.data.objects['Collision'].data.vertices]).reshape(-1, 8, 3); art = sys.argv[2]
# --- carte : 120 m x 120 m, centre (0, 5), nord en haut
N, S, CY = 1024, 120, 5; px = lambda x, y: ((x/S+.5)*N, (.5-(y-CY)/S)*N)
im = Image.new('RGB', (N, N), (58, 66, 80)); d = ImageDraw.Draw(im); rect = lambda x0, y0, x1, y1, c: d.rectangle([*px(x0, y1), *px(x1, y0)], fill=c)
for sx in (-1, 1):                                             # pâtés de maisons au-delà du quartier jouable
    for y0, y1 in ((9.2, 48), (56, 64), (-15.2, -3.2), (-54, -18)): a, b = sorted((sx*7.2, sx*60)); rect(a, y0, b, y1, (92, 102, 118))
ROAD = (150, 160, 174); rect(-4.2, -60, 4.2, 70, ROAD); rect(-60, 0, 60, 6, ROAD); rect(9.6, -18, 21, -3.2, (96, 128, 108))
for b in boxes:
    lo, hi = b.min(0), b.max(0)
    if hi[2] > 6 and hi[2]-lo[2] > 5 and abs(lo[0]) < 25: rect(lo[0], lo[1], hi[0], hi[1], (104, 114, 131)); d.rectangle([*px(lo[0], hi[1]), *px(hi[0], lo[1])], outline=(72, 80, 95), width=2)
rect(-7, 29.6, 7, 32.6, (190, 196, 204)); rect(-60, 48.2, 60, 54.8, (124, 116, 112)); [rect(sx*6.1-.8, 22.2, sx*6.1+.8, 29.6, (190, 196, 204)) for sx in (-1, 1)]; rect(-14.7, 17.2, -7.3, 24.9, (206, 128, 72))
im.save(f'{art}/Tokyo-carte.png')

# --- icônes blanches, dessinées en grand puis réduites
Z = 1024
def icon(name, draw):
    m = Image.new('L', (Z, Z), 0); draw(ImageDraw.Draw(m)); a = m.resize((192, 192), Image.LANCZOS); o = Image.new('RGBA', (192, 192), (255, 255, 255, 0)); o.putalpha(a); o.save(f'{art}/icone-{name}.png')
def limb(d, w, *p):
    p = [(x*Z/100, y*Z/100) for x, y in p]; w = w*Z/100; d.line(p, fill=255, width=int(w), joint='curve'); [d.ellipse([x-w/2, y-w/2, x+w/2, y+w/2], fill=255) for x, y in p]
def head(d, x, y, r): d.ellipse([(x-r)*Z/100, (y-r)*Z/100, (x+r)*Z/100, (y+r)*Z/100], fill=255)
def run(d):
    head(d, 66, 17, 8.5); limb(d, 13, (58, 33), (49, 55)); limb(d, 7.5, (59, 33), (71, 47), (84, 42)); limb(d, 7.5, (56, 32), (39, 33), (31, 47)); limb(d, 9, (50, 56), (66, 66), (60, 86)); limb(d, 9, (48, 56), (38, 74), (20, 76))
    for x0, x1, y in ((4, 24, 28), (2, 18, 42), (6, 22, 58)): limb(d, 3.4, (x0, y), (x1, y))
def jump(d):
    head(d, 62, 16, 8.5); limb(d, 13, (57, 32), (53, 52)); limb(d, 7.5, (58, 32), (73, 27), (80, 13)); limb(d, 7.5, (55, 32), (42, 42), (47, 54)); limb(d, 9, (54, 53), (70, 58), (66, 74)); limb(d, 9, (52, 53), (47, 70), (55, 86))
    limb(d, 7, (22, 90), (22, 46)); d.polygon([(v*Z/100, w*Z/100) for v, w in ((22, 28), (7, 50), (37, 50))], fill=255)
def talk(d):
    d.ellipse([10*Z/100, 16*Z/100, 90*Z/100, 76*Z/100], fill=255); d.polygon([(v*Z/100, w*Z/100) for v, w in ((24, 62), (20, 90), (50, 72))], fill=255); [d.ellipse([(x-5.5)*Z/100, 40.5*Z/100, (x+5.5)*Z/100, 51.5*Z/100], fill=0) for x in (31, 50, 69)]
def leave(d):
    limb(d, 8, (56, 18), (22, 18), (22, 82), (56, 82)); limb(d, 8, (44, 50), (84, 50)); limb(d, 8, (70, 34), (86, 50), (70, 66))
def arrow(d): d.polygon([(v*Z/100, w*Z/100) for v, w in ((50, 6), (84, 92), (50, 74), (16, 92))], fill=255)
def ring(d): d.ellipse([2*Z/100, 2*Z/100, 98*Z/100, 98*Z/100], fill=255); d.ellipse([5.4*Z/100, 5.4*Z/100, 94.6*Z/100, 94.6*Z/100], fill=0)
for n, f in dict(course=run, saut=jump, parler=talk, sortir=leave, fleche=arrow, anneau=ring).items(): icon(n, f)
