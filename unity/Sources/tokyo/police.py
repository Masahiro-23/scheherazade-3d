"""Police du jeu, réduite au latin, aux kana et aux 2965 kanji courants (Noto Sans CJK JP, licence OFL 1.1) : le navigateur n'en a pas à prêter.
python3 police.py NotoSansCJK-Regular.ttc Assets/Art/Police.otf"""
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
k = {bytes((a, b)).decode('shift_jis', 'ignore') for a in range(0x88, 0x99) for b in range(0x40, 0xfd) if 0x889f <= a*256+b <= 0x9872}
u = {ord(c) for s in k for c in s} | set(range(0x20, 0x180)) | set(range(0x2010, 0x2040)) | set(range(0x3000, 0x3100)) | set(range(0xff01, 0xff9f)) | {ord(c) for c in '○✓●→←↑↓€œŒ×円'}
f = TTFont(sys.argv[1], fontNumber=0); o = subset.Options(); o.layout_features = []; o.hinting = False; o.name_IDs = ['*']
s = subset.Subsetter(o); s.populate(unicodes=u); s.subset(f); f.save(sys.argv[2]); print(len(u), 'signes', f['name'].getDebugName(4))
