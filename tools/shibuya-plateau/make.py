"""Construit Shareaza-Tokyo-V3.html à partir de la V2 et des sources src/.
python3 make.py            -> out/Shareaza-Tokyo-V3.html (lit tiles/, Overpass ou import)
python3 make.py tiles/     -> + out/Shareaza-Tokyo-V3-hors-ligne.html (tuiles intégrées)"""
import sys, re, json, gzip, base64
from pathlib import Path
here = Path(__file__).parent
src = (here / 'Shareaza-Tokyo-V2.html').read_text(encoding='utf8')
core = (here / 'src/geo-core.js').read_text(encoding='utf8')
ui = (here / 'src/geo-ui.js').read_text(encoding='utf8')
plgl = (here / 'src/plateau-gl.js').read_text(encoding='utf8')
fac = base64.b64encode((here / 'assets/facades.jpg').read_bytes()).decode()

def rep(s, old, new, count=1):
    n = s.count(old)
    assert n == count, (n, old[:80])
    return s.replace(old, new)

s = src
s = rep(s, '<title>Shareaza 3D · Tokyo après la pluie</title>', '<title>Shareaza 3D · Shibuya réel · PLATEAU</title>')
s = rep(s, '<button id="go">Escalier</button>',
        '<section id="geoHelp" hidden><p>Tokyo réel · tuiles de 600 m</p>Rues, bâtiments, traversées et voies ferrées viennent d’OpenStreetMap. Les cases voisines se chargent avant que tu n’arrives au bord. Une zone sans données reste fermée. Les enseignes, les textures, les éclairages et les lampadaires ajoutés sont artistiques. Passerelles, escaliers et sous-sols sont visibles mais pas encore praticables.</section><button id="go">Escalier</button>')
i0 = s.index('<aside id="picker"'); i1 = s.index('</aside>', i0) + len('</aside>')
s = s[:i0] + ('<aside id="picker" hidden><strong>東京　/　Tokyo réel · tuiles 600 m</strong>'
    '<p>Tracés © OpenStreetMap. Hauteurs : height, sinon étages × 3,2 m, sinon estimation stable. Façades, enseignes, éclairages et textures artistiques. La tour et la passerelle du quartier fictif ne sont pas placées sur la vraie carte.</p>'
    '<button id="fetch">Tokyo réel · Shibuya</button><button hidden id="local">Quartier fictif</button><button hidden id="save">Exporter le GLB</button><button hidden id="retry">Réessayer</button>'
    '<p><label>Départ / voyage rapide Yamanote<br><select id="travel"></select></label></p>'
    '<p id="info"></p><div id="zones"></div><p><a id="openData" target="_blank" rel="noopener">Requête Overpass de la case 0,0</a></p><p>Ou importer des tuiles i_j.geojson ou un JSON Overpass brut</p>'
    '<input id="file" type="file" multiple accept=".json,.geojson,application/json"><button id="close">Fermer</button></aside>') + s[i1:]
a = s.index('let real=null'); b = s.index('const vert=`')
s = s[:a] + 'let real=null\nconst latitude=35.6595,longitude=139.7005\n' + core + "\nconst api='https://overpass-api.de/api/interpreter?data='+encodeURIComponent(overpassQuery(0,0))\n\n" + s[b:]
s = rep(s, 'if(real)return geoBlock(real,x,z,r)', 'if(real)return worldBlock(x,z,r)')
s = rep(s, 'let list=[];if(real)return list', 'let list=[];if(real){let dt=Math.min(.1,Math.max(0,clock-GEO.t));GEO.t=clock;return geoActors(px,pz,dt,cityCount+1,cityCount+5)}')
s = rep(s, 'uniform float mirror;\nuniform vec3 hero;', 'uniform float mirror,fict;\nuniform vec3 hero;')
s = rep(s, 'c+=vec3(.29,.164,.068)*glow;', 'c+=vec3(.29,.164,.068)*glow*fict;')
s = rep(s, ' float fog=1.-exp(-dist*.0105);\n vec3 haze', ' float fog=1.-exp(-dist*mix(.0042,.0105,fict));\n vec3 haze')
s = rep(s, "for(let k of ['hero','eye','view','obj','mirror','size','aspect','atlas','wet'])", "for(let k of ['hero','eye','view','obj','mirror','size','aspect','atlas','wet','fict'])")
s = rep(s, '''function draw(i,x=0,z=0,a=0){
let p=parts[i];gl.uniform4f''', '''function draw(i,x=0,z=0,a=0){drawPart(parts[i],x,z,a)}
function drawPart(p,x=0,z=0,a=0){
gl.uniform4f''')
s = rep(s, 'gl.uniform1f(U.mirror,sign);', 'gl.uniform1f(U.mirror,sign);gl.uniform1f(U.fict,real?0:1);')
s = rep(s, '''for(let i=sign<0?1:0;i<cityCount;i++){
if(real&&i>1){let [x,z,r]=real.groups[i-2];if(Math.hypot(x-px,z-pz)>135+r||(x-px)*sin(yaw)-(z-pz)*cos(yaw)< -r-8)continue}''',
'''if(real)drawGeo3D(sign)
for(let i=sign<0?1:0;i<cityCount;i++){''')
s = rep(s, 'function render(){', '''function drawGeo3D(sign){
for(let t of GEO.tiles.values()){if(t.state!='ready')continue
let ox=600*t.i,oz=600*t.j
for(let p of t.parts){if(!p.buf)continue
let x=ox+p.cx-px,z=oz+p.cz-pz,d=Math.hypot(x,z)-p.r
if(p.kind=='paint')continue
if(p.kind=='sol'){if(sign<0||d>520)continue}
else{if(x*sin(yaw)-z*cos(yaw)< -p.r-8)continue
if(p.kind=='near'&&d>110||p.kind=='far'&&(d<=110||d>480)||p.kind=='props'&&d>70||sign<0&&d>60)continue}
drawPart(p,ox,oz)}}}
function render(){''')
s = rep(s, 'function home(x,z){px=x;pz=z;heading=yaw=phase=py=0;', 'function home(x,z,a=0){px=x;pz=z;heading=-a;yaw=a;phase=py=0;')
s = rep(s, "el('reset').onclick=()=>home(...(real?real.spawn:[0,10.6]))", "el('reset').onclick=()=>real?geoHome():home(0,10.6)")
s = rep(s, "let scale=big?1.32:3.64;ctx.clearRect(0,0,320,320);if(real)return drawGeo();", "if(real){if(GEO.mapTick++%3==0){ctx.clearRect(0,0,320,320);drawGeo()}return}\nlet scale=big?1.32:3.64;ctx.clearRect(0,0,320,320);")
s = rep(s, "render();plan()\nlet msg=py>4.7?", "if(real)geoTick()\nrender();plan()\nlet msg=real?geoMessage():py>4.7?")
s = rep(s, "Math.max(Math.abs(px),Math.abs(pz))>(real?299:107)?'Limite du quartier':!real&&", "Math.max(Math.abs(px),Math.abs(pz))>107?'Limite du quartier':")
a = s.index('const localScene=parts'); b = s.index("el('save').onclick=downloadGLB") + len("el('save').onclick=downloadGLB")
s = s[:a] + ui + '\n' + plgl + s[b:]
s = rep(s, '#credit{position:fixed;', '#plCredit{position:fixed;left:15px;bottom:24px;padding:3px 8px;background:#1a2030dd;font-size:11px;color:#ffe0a6}#credit{position:fixed;')
s = rep(s, 'gl.bindFramebuffer(gl.FRAMEBUFFER,sign<0?fb:null)', 'gl.bindFramebuffer(gl.FRAMEBUFFER,sign<0?fb:postTarget())')
s = rep(s, 'if(real)drawGeo3D(sign)\n', 'if(real){drawGeo3D(sign);drawPlateau(sign,eye)}\n')
s = rep(s, 'if(eye[3]>1.15)draw(cityCount,px,pz,heading)\n}}', 'if(eye[3]>1.15&&!window.sansHeros)draw(cityCount,px,pz,heading)\n}\npostFinish()}')
s = rep(s, ' gl.bindFramebuffer(gl.FRAMEBUFFER,null)}\nfunction draw(', ' gl.bindFramebuffer(gl.FRAMEBUFFER,null);if(typeof postResize=="function")postResize()}\nfunction draw(')
s = rep(s, '>© OpenStreetMap contributors · ODbL</a>', '>© OpenStreetMap contributors · ODbL</a><a id="plCredit" href="https://www.mlit.go.jp/plateau/" target="_blank" rel="noopener" hidden>3D都市モデル（Project PLATEAU）国土交通省 · CC BY 4.0</a><img id="facades" hidden alt="" src="data:image/jpeg;base64,' + fac + '">')
out = here / 'out'; out.mkdir(exist_ok=True)
(out / 'Shareaza-Shibuya-PLATEAU.html').write_text(s, encoding='utf8')
print('out/Shareaza-Shibuya-PLATEAU.html', len(s))
if len(sys.argv) > 1:
    d = {}
    for f in sorted(Path(sys.argv[1]).glob('*_*.geojson')):
        d[f.stem] = base64.b64encode(gzip.compress(f.read_bytes(), 9)).decode()
    blob = json.dumps(d, separators=(',', ':'))
    # le bloc de données précède le script principal, qui le lit au démarrage
    t = s.replace('<script>\nlet V=[]', '<script type="application/json" id="tiles-data">' + blob + '</script><script>\nlet V=[]', 1)
    assert t != s
    (out / 'Shareaza-Shibuya-PLATEAU-hors-ligne.html').write_text(t, encoding='utf8')
    print('out/Shareaza-Shibuya-PLATEAU-hors-ligne.html', len(t), sorted(d))
