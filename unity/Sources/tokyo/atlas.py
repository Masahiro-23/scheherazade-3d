"""Peint l'atlas du quartier : enseignes, vitrines, fenêtres, affiches. L'alpha dit ce qui est allumé.
python3 atlas.py dossier  ->  Tokyo-atlas.png + atlas.json (rectangles en UV). Marques et noms inventés."""
import json, math, os, random, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
N = 4096; R = random.Random(4)
A = Image.new('RGB', (N, N), '#555'); E = Image.new('L', (N, N), 0)
rects = {}; shelf = [0, 0, 0]
F = '/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc'; FB = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'; FS = '/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc'
def font(s, f=F): return ImageFont.truetype(f, int(s), index=0)
def put(name, im, em):
    w, h = im.size; p = 4
    if shelf[0]+w+2*p > N: shelf[0] = 0; shelf[1] += shelf[2]; shelf[2] = 0
    x, y = shelf[0]+p, shelf[1]+p; assert y+h+p <= N, 'atlas plein'
    if not isinstance(em, Image.Image): em = Image.new('L', im.size, int(em*255))
    A.paste(im.resize((w+2*p, h+2*p)), (x-p, y-p)); E.paste(em.resize((w+2*p, h+2*p)), (x-p, y-p)); A.paste(im, (x, y)); E.paste(em, (x, y))
    rects[name] = [x/N, 1-(y+h)/N, (x+w)/N, 1-y/N]; shelf[0] += w+2*p; shelf[2] = max(shelf[2], h+2*p)
def mix(a, b, t): return tuple(int(a[i]+(b[i]-a[i])*t) for i in range(3))
def hx(h): return tuple(int(h[i:i+2], 16) for i in (1, 3, 5))
def grain(im, k=5):
    n = Image.effect_noise(im.size, 26).convert('L'); return Image.blend(im, Image.merge('RGB', (n, n, n)), k/100)
def center(d, xy, t, f, fill, stroke=0, sf=None):
    b = d.textbbox((0, 0), t, font=f, stroke_width=stroke); d.text((xy[0]-(b[0]+b[2])/2, xy[1]-(b[1]+b[3])/2), t, font=f, fill=fill, stroke_width=stroke, stroke_fill=sf)

# --- enseignes verticales
def vsign(name, text, bg, fg, top=None, foot=None, w=150, h=640, em=.95, band=None):
    im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im); y0, y1 = 14, h-14
    if top: d.rectangle((0, 0, w, 62), fill=band or fg); center(d, (w/2, 30), top, font(34), bg if not band else 'white'); y0 = 72
    if foot: d.rectangle((0, h-62, w, h), fill=band or fg); center(d, (w/2, h-32), foot, font(34), bg if not band else 'white'); y1 = h-72
    n = len(text); s = min((y1-y0)/n, w*.86)
    for i, c in enumerate(text):
        cy = y0 + (y1-y0)*(i+.5)/n
        if c == 'ー': d.rounded_rectangle((w/2-s*.06, cy-s*.36, w/2+s*.06, cy+s*.36), s*.06, fill=fg)
        else: center(d, (w/2, cy), c, font(s*.94), fg)
    d.rectangle((0, 0, w-1, h-1), outline=mix(hx(bg), (255, 255, 255), .35), width=6); put(name, im, em)
VS = [('ラーメン', '#F6C62E', '#5A1408', '一番', '営業中', '#C22A1C'), ('寿司', '#F7F1E2', '#B3201C', '海鮮', '二階', '#1D3E72'), ('居酒屋', '#C4281E', '#FFF3D0', None, '3F', None), ('カラオケ', '#1BA59A', '#FFFFFF', '24H', '5F', '#0B5F60'),
      ('焼き鳥', '#EFE3CC', '#23201E', None, '炭火', '#C22A1C'), ('珈琲', '#4A2C1C', '#F8E3B8', '喫茶', '2F', '#C98A3C'), ('歯科', '#DCEBE4', '#1F8F8A', None, '4F', '#1F8F8A'), ('麻雀', '#F0509A', '#FFFFFF', None, '6F', None),
      ('本と文具', '#2B66B8', '#FFFFFF', None, '1F', None), ('うなぎ', '#EFE0B4', '#4B2A12', '老舗', None, '#7A2B18'), ('薬', '#F4EADA', '#D2322A', 'くすり', '24H', '#D2322A'), ('占い', '#5D3B9A', '#FFE6A8', None, '3F', None), ('蕎麦', '#EEE2C8', '#2A2A33', None, '手打', '#2F4A6E'), ('お好み焼', '#E8542A', '#FFF6DA', None, None, None)]
for i, v in enumerate(VS): vsign(f'v{i}', v[0], v[1], v[2], v[3], v[4], band=v[5])
# --- enseignes horizontales
def hsign(name, text, bg, fg, w=760, h=190, em=.95, sub=None, serif=False, edge=None):
    im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im); s = min(h*.72, w*.86/max(len(text), 1))
    center(d, (w/2, h/2-(16 if sub else 0)), text, font(s, FS if serif else F), fg)
    if sub: center(d, (w/2, h-26), sub, font(28, FB), fg)
    d.rectangle((0, 0, w-1, h-1), outline=edge or mix(hx(bg), (255, 255, 255), .4), width=8); put(name, im, em)
hsign('h_ramen', 'ラーメン', '#F8CE4A', '#5A1408', edge='#C22A1C'); hsign('h_sushi', '鮨 ゆき', '#2A1D18', '#F7E3B0', serif=True, em=.75, edge='#8A5A2E'); hsign('h_cafe', '喫茶 つばめ', '#5B3420', '#F8E3B8', sub='COFFEE & TOAST')
hsign('h_book', '青空書店', '#2B66B8', '#FFFFFF', sub='本・雑誌・文具'); hsign('h_yaki', '炭火やきとり', '#B8241C', '#FFF3D0'); hsign('h_drug', 'くすりの森', '#FFFFFF', '#1F9A58', sub='DRUG STORE'); hsign('h_flower', '花屋 はなえ', '#F4E9EE', '#B03A6A'); hsign('h_soba', 'そば処', '#F4EEDC', '#2A2A33', serif=True)
hsign('h_game', 'ゲームセンター', '#7A2FB0', '#FFE94A'); hsign('h_udon', 'うどん', '#1C4E80', '#FFFFFF')
im = Image.new('RGB', (1600, 150), '#F8F6F0'); d = ImageDraw.Draw(im)                       # bandeau de la supérette « NANA MART » (inventée)
d.rectangle((0, 0, 1600, 150), fill='#5B3FA8'); d.rectangle((0, 118, 1600, 134), fill='#FFD23F')
for x in (400, 1200): d.rounded_rectangle((x-190, 8, x+190, 142), 20, fill='#F8F6F0'); center(d, (x, 70), 'NANA MART', font(58), '#5B3FA8')
put('h_konbini', im, .95)
def board(name, text, sub, bg, bg2, fg):
    w, h = 720, 460; im = Image.new('RGB', (w, h)); d = ImageDraw.Draw(im)
    for y in range(h): d.line((0, y, w, y), fill=mix(hx(bg), hx(bg2), y/h))
    for _ in range(26): x, y, r = R.randrange(w), R.randrange(h), R.randrange(4, 26); d.ellipse((x-r, y-r, x+r, y+r), outline=mix(hx(bg2), (255, 255, 255), .5), width=3)
    center(d, (w/2, h*.42), text, font(min(170, w*.85/len(text))), fg, 8, bg); center(d, (w/2, h*.8), sub, font(48, FB), fg); put(name, im, .9)
board('b0', '夏の音', 'NATSU NO OTO · 新曲', '#0E8C8C', '#57D0C0', '#FFFFFF'); board('b1', '串', 'KUSHI HOUSE', '#C2201C', '#EE5A3A', '#FFF2D8'); board('b2', '旅にでよう', 'TOKYO → MARRAKECH', '#2B3F9A', '#F08A5A', '#FFF6DA')

# --- modules de façade : un étage de 3 m sur 3 m de large
def module(name, wall, style, lit, seed):
    r = random.Random(seed); w, h = 380, 380; im = Image.new('RGB', (w, h), wall); d = ImageDraw.Draw(im); em = Image.new('L', (w, h), 0); e = ImageDraw.Draw(em); W = hx(wall)
    if style == 'brique':
        for y in range(0, h, 13):
            for x in range(-(y//13 % 2)*16, w, 32): d.rectangle((x+1, y+1, x+30, y+11), fill=mix(W, (0, 0, 0) if r.random() < .5 else (255, 210, 170), r.random()*.13))
    else:
        for y in range(0, h, 95): d.line((0, y, w, y), fill=mix(W, (0, 0, 0), .16), width=3); d.line((0, y+3, w, y+3), fill=mix(W, (255, 255, 255), .12), width=2)
        for x in range(0, w, 190): d.line((x, 0, x, h), fill=mix(W, (0, 0, 0), .14), width=3)
        for _ in range(9): x = r.randrange(w); y = r.randrange(h); d.line((x, y, x+r.randrange(-3, 4), y+r.randrange(20, 80)), fill=mix(W, (0, 0, 0), .07), width=r.randrange(2, 7))
    x0, y0, x1, y1 = (24, 86, w-24, 290) if style != 'etroit' else (96, 70, 284, 312)
    d.rectangle((x0-9, y0-9, x1+9, y1+11), fill=mix(W, (0, 0, 0), .45)); d.rectangle((x0-9, y1+3, x1+9, y1+15), fill=mix(W, (255, 255, 255), .25))
    n = 3 if style != 'etroit' else 2
    for i in range(n):
        a, b = x0+(x1-x0)*i/n+4, x0+(x1-x0)*(i+1)/n-4; on = lit and r.random() < .85
        top, bot = ((255, 226, 160), (244, 178, 98)) if on else ((62, 76, 112), (36, 42, 66))
        if on and r.random() < .3: top, bot = (232, 244, 236), (180, 214, 206)
        for y in range(int(y0), int(y1)): d.line((a, y, b, y), fill=mix(top, bot, (y-y0)/(y1-y0)))
        if on:
            e.rectangle((a, y0, b, y1), fill=r.randrange(165, 235)); q = r.random()
            if q < .4:
                for x in range(int(a), int(a+(b-a)*.45), 9): d.line((x, y0, x, y1), fill=mix(top, (190, 130, 90), .5), width=5)
            elif q < .75:
                d.rectangle((a, y1-52, b, y1), fill=mix(bot, (90, 50, 40), .6)); x = r.uniform(a+16, b-24); d.ellipse((x, y1-96, x+24, y1-70), fill=(96, 62, 52)); d.rounded_rectangle((x-9, y1-70, x+33, y1-30), 9, fill=(80, 60, 74)); 
            d.rectangle((a+12, y0+10, b-12, y0+20), fill=(255, 250, 225))
        else: d.polygon([(a, y1), (a+(b-a)*.5, y0), (a+(b-a)*.72, y0), (a+(b-a)*.22, y1)], fill=mix(top, (150, 140, 190), .25))
    put(name, grain(im), em)
WALLS = dict(gris=('#8A8794', 'beton'), beige=('#A8988C', 'beton'), brique=('#8A5146', 'brique'), bleu=('#66708C', 'etroit'), creme=('#B9AC9C', 'etroit'), noir=('#4A4654', 'beton'))
for k, (w, s) in WALLS.items():
    for j in range(4): module(f'{k}{j}', w, s, j != 3, hash((len(k), j, w[1:3])) % 9999)
    im = Image.new('RGB', (190, 190), w); put(k+'_mur', grain(im, 6), 0)

# --- vitrines du rez-de-chaussée (6 m x 3,2 m)
def front(name, frame, kind):
    w, h = 1000, 530; r = random.Random(len(name)*7+len(kind)); im = Image.new('RGB', (w, h), frame); d = ImageDraw.Draw(im); em = Image.new('L', (w, h), 0); e = ImageDraw.Draw(em); fr = hx(frame)
    x0, x1, y0, y1 = 30, w-30, 26, h-26; warm = kind in ('ramen', 'bois', 'cafe'); top, bot = ((255, 224, 158), (236, 160, 84)) if warm else ((246, 252, 246), (206, 232, 226))
    for y in range(y0, y1): d.line((x0, y, x1, y), fill=mix(top, bot, (y-y0)/(y1-y0)))
    e.rectangle((x0, y0, x1, y1), fill=215)
    if kind == 'shop':
        for k in range(4):
            y = 150+k*82; d.rectangle((x0, y+52, x1, y+60), fill=(170, 190, 190)); x = x0+6
            while x < x1-20:
                q = r.randrange(12, 26); c = r.choice([(226, 80, 60), (240, 180, 60), (70, 150, 190), (90, 170, 110), (240, 240, 235), (200, 110, 160)]); t = r.randrange(26, 50); d.rounded_rectangle((x, y+52-t, x+q, y+52), 3, fill=c); d.rectangle((x+2, y+52-t*.6, x+q-2, y+52-t*.35), fill=mix(c, (255, 255, 255), .6)); x += q+3
        for x in range(90, w-60, 180): d.rectangle((x, 44, x+120, 56), fill=(255, 255, 255))
    elif kind == 'books':
        for k in range(5):
            y = 110+k*78; x = x0+8; d.rectangle((x0, y+60, x1, y+68), fill=(140, 90, 60))
            while x < x1-12: q = r.randrange(7, 16); t = r.randrange(38, 58); d.rectangle((x, y+60-t, x+q, y+60), fill=mix((r.randrange(60, 235), r.randrange(60, 200), r.randrange(60, 200)), (200, 160, 120), .25)); x += q+2
    else:
        d.rectangle((x0, 360, x1, y1), fill=(128, 72, 44)); d.rectangle((x0, 350, x1, 366), fill=(190, 122, 72))
        for x in range(60, w-120, 140):
            d.ellipse((x+24, 236, x+66, 284), fill=(70, 44, 40)); d.rounded_rectangle((x+8, 280, x+82, 372), 18, fill=r.choice([(60, 74, 110), (150, 70, 60), (226, 214, 190), (90, 110, 90)])); d.line((x+45, y0, x+45, 96), fill=(80, 50, 40), width=3); d.pieslice((x+15, 78, x+75, 138), 180, 360, fill=(170, 60, 40)); d.ellipse((x+34, 100, x+56, 120), fill=(255, 248, 214))
        for x in range(48, w-70, 74): d.rectangle((x, 150, x+30, 214), fill=(250, 240, 214)); d.line((x+15, 160, x+15, 204), fill=(60, 40, 40), width=6)
    m = [x0, 336, 500, 664, x1]
    for x in m: d.rectangle((x-9, y0, x+9, y1), fill=fr); e.rectangle((x-9, y0, x+9, y1), fill=0)
    for y in (y0, y1): d.rectangle((x0, y-9, x1, y+9), fill=fr); e.rectangle((x0, y-9, x1, y+9), fill=0)
    if kind == 'bois':
        for x in range(x0, 336, 17): d.rectangle((x, y0, x+6, y1), fill=fr); e.rectangle((x, y0, x+6, y1), fill=0)
    d.rectangle((486, 230, 492, 330), fill=(220, 220, 215)); d.rectangle((508, 230, 514, 330), fill=(220, 220, 215)); put(name, im, em)
front('f_ramen', '#5A2A1C', 'ramen'); front('f_konbini', '#C9CCD0', 'shop'); front('f_bois', '#4A2E20', 'bois'); front('f_cafe', '#3B2A28', 'cafe'); front('f_books', '#5E6470', 'books'); front('f_drug', '#D8DDDA', 'shop')
im = Image.new('RGB', (600, 480), '#7C8088'); d = ImageDraw.Draw(im)
for y in range(0, 480, 20): d.line((0, y, 600, y), fill='#5C6068', width=5); d.line((0, y+6, 600, y+6), fill='#9498A0', width=3)
put('rideau', im, 0)

# --- petits objets
def vending(name, body, brand):
    w, h = 250, 440; im = Image.new('RGB', (w, h), body); d = ImageDraw.Draw(im); em = Image.new('L', (w, h), 0); e = ImageDraw.Draw(em); d.rounded_rectangle((16, 16, w-16, 262), 10, fill='#EAF6FA'); e.rounded_rectangle((16, 16, w-16, 262), 10, fill=235)
    for k in range(3):
        for i in range(8): x = 26+i*25.5; y = 32+k*76; c = R.choice(['#D83A30', '#2E8AC8', '#46A85A', '#F0B030', '#F8F8F4', '#7A4A2A']); d.rounded_rectangle((x, y, x+17, y+48), 5, fill=c); d.rectangle((x+3, y+18, x+14, y+30), fill='#FFFFFF'); d.rectangle((x+1, y+54, x+16, y+60), fill='#E04A3A')
    center(d, (w/2, 300), brand, font(40), 'white'); d.rounded_rectangle((30, 350, w-30, 410), 8, fill='#1A1C22'); d.rectangle((w-60, 284, w-34, 330), fill='#C8CCD0'); put(name, im, em)
vending('d_bleu', '#1F4E9C', 'みず空'); vending('d_rouge', '#B8242A', 'アカネ')
def noren(name, text, bg, fg):
    n = len(text); w, h = 130*n, 190; im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im)
    for i, c in enumerate(text): center(d, (130*i+65, 92), c, font(96, FS), fg); d.line((130*i, 40, 130*i, h), fill=mix(hx(bg), (0, 0, 0), .5), width=4)
    d.rectangle((0, 0, w, 10), fill='#6B4128'); put(name, im, .22)
noren('n_ramen', 'ラーメン', '#B3251C', '#FFF3DA'); noren('n_sushi', '鮨処ゆき', '#23365E', '#F7EFDC'); noren('n_yatai', '東京焼物', '#3A3F4A', '#E9E4D8')
def lantern(name, text, bg, fg):
    w, h = 200, 230; im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im)
    for y in range(0, h, 19): d.line((0, y, w, y), fill=mix(hx(bg), (90, 10, 0), .22), width=3)
    for i, c in enumerate(text): center(d, (w/2, h*(i+.5)/len(text)), c, font(min(110, h*.92/len(text)), FS), fg)
    put(name, im, .9)
lantern('l_rouge', '祭', '#EE4A2A', '#2A0E08'); lantern('l_ramen', '麺', '#F05A32', '#2A0E08'); lantern('l_blanc', '鮨', '#FFE9BE', '#7A1C14')
def menu(name, bg, seed):
    r = random.Random(seed); w, h = 200, 300; im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im); L = ['醤油ラーメン', '味噌ラーメン', '餃子', '替玉', 'まぐろ', 'サーモン', 'えび', 'たまご', '日替り定食', 'いくら']
    center(d, (w/2, 30), r.choice(['本日のおすすめ', 'お品書き', '営業中']), font(25), '#B3201C')
    d.ellipse((50, 56, 150, 126), fill='#E8E0D0'); d.ellipse((60, 62, 140, 116), fill=r.choice(['#D88A3A', '#C85A3A', '#E8C46A']))
    for i in range(5): t = r.choice(L); d.text((18, 142+i*30), t, font=font(20, FB), fill='#2A2220'); d.text((140, 142+i*30), str(r.choice([150, 380, 480, 900, 980]))+'円', font=font(18, FB), fill='#B3201C')
    put(name, im, .25)
for i in range(4): menu(f'm{i}', ['#F7EFDC', '#FFF7E8', '#F2DE9A', '#F7EFDC'][i], i)
for i, (t, p) in enumerate((('まぐろ', 300), ('サーモン', 280), ('えび', 250), ('たまご', 150), ('いくら', 480), ('うに', 580), ('お茶', 0), ('味噌汁', 200))):   # plaquettes de bois du bar à sushis
    im = Image.new('RGB', (70, 270), '#D9B27C'); d = ImageDraw.Draw(im)
    for k, c in enumerate(t): center(d, (35, 28+k*40), c if c != 'ー' else '｜', font(36, FS), '#2A1A12')
    center(d, (35, 226), '無料' if p == 0 else str(p), font(24), '#A3201C'); center(d, (35, 252), '' if p == 0 else '円', font(18), '#A3201C'); put(f'p{i}', im, .12)
im = Image.new('RGB', (900, 200), '#B9C2C6'); d = ImageDraw.Draw(im); em = Image.new('L', im.size, 0); e = ImageDraw.Draw(em); d.rectangle((0, 118, 900, 140), fill='#3E9A4A'); d.rectangle((0, 26, 900, 34), fill='#3E9A4A')
for x in range(20, 900, 110):
    if (x//110) % 3 == 1: d.rectangle((x, 40, x+80, 190), fill='#A4AEB4', outline='#6E787E', width=4); d.rectangle((x+10, 52, x+36, 104), fill='#FFE9B8'); d.rectangle((x+44, 52, x+70, 104), fill='#FFE9B8'); e.rectangle((x+10, 52, x+70, 104), fill=220)
    else: d.rectangle((x-6, 48, x+90, 106), fill='#FFEFC6'); e.rectangle((x-6, 48, x+90, 106), fill=225); d.ellipse((x+20, 74, x+42, 98), fill='#6A5048'); d.rectangle((x+14, 94, x+48, 106), fill='#50586A')
put('train', im, em)
def light(name, on):
    im = Image.new('RGB', (210, 76), '#23262C'); d = ImageDraw.Draw(im); em = Image.new('L', im.size, 0); e = ImageDraw.Draw(em)
    for i, c in enumerate(('#2FE0A0', '#F5C23A', '#FF3A2A')):
        k = i == on; d.ellipse((10+i*66, 9, 68+i*66, 67), fill=c if k else mix(hx(c), (20, 22, 26), .8)); e.ellipse((10+i*66, 9, 68+i*66, 67), fill=255 if k else 0)
    put(name, im, em)
light('feu_rouge', 2); light('feu_vert', 0)
im = Image.new('RGB', (160, 160), '#2B2E36'); d = ImageDraw.Draw(im); d.ellipse((6, 6, 154, 154), fill='#C8302A'); d.ellipse((26, 26, 134, 134), fill='#F6F6F2'); center(d, (80, 78), '30', font(66), '#1F4E9C'); put('limite', im, .1)
for nm, ch, bg in (('bambou', '竹', '#C9A46A'), ('sashimi', '', '#F4EDE2')):
    im = Image.new('RGB', (420, 160), bg); d = ImageDraw.Draw(im)
    if nm == 'sashimi':
        for i in range(7):
            for j in range(2): c = ['#E8604A', '#F08A4A', '#F6B9A0', '#F2D25A', '#FBEDE4', '#D23A3A', '#F29A6A'][(i+3*j) % 7]; x, y = 18+i*57, 14+j*72; d.rounded_rectangle((x, y+24, x+48, y+52), 10, fill='#FFFDF6'); d.rounded_rectangle((x-2, y+6, x+50, y+34), 12, fill=c); [d.line((x+8+q*13, y+9, x+2+q*13, y+30), fill=mix(hx(c), (255, 255, 255), .55), width=3) for q in range(4)]
    else:
        for x in range(0, 420, 21): d.rectangle((x, 0, x+18, 160), fill=mix(hx(bg), (80, 50, 20), R.random()*.25))
    put(nm, im, .15)
# --- couleurs unies
SW = dict(blanc='#EDEAE2', craie='#D9D6CC', noir='#1E1D24', gris='#7E7C86', grisf='#4E4D58', acier='#9AA0A6', vert='#2F6B52', vertf='#22483C', pont='#66897F', pontf='#456A62', jaune='#E8B93A', rouge='#B8302A', rougef='#7E2420', torii='#D2432A', bois='#7A4A2E', boisf='#4A2C1E', boisc='#C08A56', tatami='#B9AE78', pierre='#8C8A84', feuille='#3E6B3A', feuille2='#56864A', feuille3='#2C5232', caoutchouc='#26252A', chrome='#C6CACC', taxi='#E9A92C', voiture='#D8DADC', voiture2='#3C4658', voiture3='#7C2C2C', verre='#31405A', bleu='#2A4A86', creme='#EAD9B4', tour='#E2622E', nappe='#B9372C', poteau='#A7A29A', cable='#1B1A20', peinture='#E2DFD6', bordure='#A9A6A0', saumon='#F08A4A', thon='#D23A3A', riz='#FFFDF6', feu='#C8CDD2', plafond='#8E6A48')
for k, c in SW.items(): put('c_'+k, Image.new('RGB', (30, 30), c), 0)
for k, c, e in (('neon', '#FFF6DC', 1), ('phare', '#FFF4D0', 1), ('arriere', '#FF3A2A', 1), ('ampoule', '#FFD890', 1), ('tourlum', '#FFB65E', 1), ('tourf', '#EE5A2A', .6), ('neonrose', '#FF6AB8', 1), ('neonbleu', '#6AD8FF', 1), ('guirlande', '#FFE08A', 1)): put('e_'+k, Image.new('RGB', (30, 30), c), e)
print('atlas rempli à', round(100*(shelf[1]+shelf[2])/N), '%')
out = sys.argv[1]; A.putalpha(E); A.save(os.path.join(out, 'Tokyo-atlas.png')); json.dump(rects, open(os.path.join(out, 'atlas.json'), 'w'))
# --- sols répétés et ciel
def tile(name, n, paint): im = paint(n); im.save(os.path.join(out, name))
def asphalt(n):
    im = Image.new('RGB', (n, n), '#4A4852'); d = ImageDraw.Draw(im); r = random.Random(3)
    for _ in range(9000): x, y = r.randrange(n), r.randrange(n); q = r.choice([-14, -9, 9, 15]); d.point((x, y), fill=(74+q, 72+q, 82+q))
    for _ in range(5):
        x, y = r.randrange(n), r.randrange(n)
        for _ in range(22): X, Y = x+r.randrange(-14, 15), y+r.randrange(4, 18); [d.line((x+a, y+b, X+a, Y+b), fill='#35333C', width=2) for a in (0, -n, n) for b in (0, -n, n)]; x, y = X, Y
    return im
def bricks(n):
    im = Image.new('RGB', (n, n), '#6E5650'); d = ImageDraw.Draw(im); r = random.Random(5); s = n//16
    for j in range(16):
        for i in range(-1, 8):
            x = i*2*s+(j % 2)*s; c = mix(hx('#94685C'), hx('#B58A78') if r.random() < .5 else hx('#7C5A56'), r.random()*.6)
            for q in (0, n): d.rectangle((x+1+q, j*s+1, x+2*s-2+q, j*s+s-2), fill=c)
    return im
tile('Tokyo-asphalte.png', 512, asphalt); tile('Tokyo-paves.png', 512, bricks)
w, h = 2048, 1024; im = Image.new('RGB', (w, h)); d = ImageDraw.Draw(im); K = [(0, '#252B4C'), (.55, '#383D60'), (.78, '#544F6E'), (.87, '#765F78'), (.93, '#A27278'), (.975, '#D98C70'), (1, '#F0AE80')]
for y in range(h):
    t = y/(h-1); i = max(k for k in range(len(K)-1) if K[k][0] <= t); a, b = K[i], K[i+1]; d.line((0, y, w, y), fill=mix(hx(a[1]), hx(b[1]), (t-a[0])/(b[0]-a[0])))
cl = Image.new('L', (w, h), 0); c = ImageDraw.Draw(cl); r = random.Random(8)
for _ in range(34):
    x, y, L = r.randrange(w), r.randrange(int(h*.6), int(h*.95)), r.randrange(120, 420)
    for _ in range(16): X = x+r.gauss(0, L/2.4); Y = y+r.gauss(0, 9); q = r.uniform(.2, 1)*L/3.4; [c.ellipse((X-q+o, Y-q*.13, X+q+o, Y+q*.13), fill=r.randrange(90, 200)) for o in (0, -w, w)]
cl = cl.filter(ImageFilter.GaussianBlur(7)); warm = Image.new('RGB', (w, h), '#F2A088'); cold = Image.new('RGB', (w, h), '#4A4478'); g = Image.linear_gradient('L').resize((w, h)); im = Image.composite(Image.composite(warm, cold, g.point(lambda v: max(0, min(255, (v-150)*3)))), im, cl.point(lambda v: int(v*.7))); sky = im.resize((w, h//2), Image.LANCZOS); im = Image.new('RGB', (w, h), '#5A4650'); im.paste(sky, (0, 0)); im.save(os.path.join(out, 'Tokyo-ciel.png'))      # moitié haute = ciel, moitié basse = sol
