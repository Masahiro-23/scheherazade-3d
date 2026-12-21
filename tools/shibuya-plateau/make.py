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
# --- Voitures : taxi d'après la planche (src/cars.js + assets/taxi.json) ---
cars = (here / 'src/cars.js').read_text(encoding='utf8') + '\n' + (here / 'src/landmarks.js').read_text(encoding='utf8')
hud = (here / 'src/hud.js').read_text(encoding='utf8')
s = rep(s, 'if(real)geoTick()\nrender();plan()', 'if(real)geoTick()\nif(window.hudTick)hudTick(dt)\nrender();plan()')
s = rep(s, 'talk.hidden=!msg;if(msg)talk.textContent=msg', 'if(!(window.hudMessage&&hudMessage(msg))){talk.hidden=!msg;if(msg)talk.textContent=msg}')
s = rep(s, '<img id="facades" hidden', '<img id="carnet-img" hidden alt="" src="data:image/jpeg;base64,' + base64.b64encode((here / 'assets/carnet.jpg').read_bytes()).decode() + '"><img id="facades" hidden')
s = rep(s, "GEO.hooks.added=t=>plLoad(t)", cars + "\nGEO.hooks.added=t=>plLoad(t)")
s = s.replace('</body>', '<script>\n' + hud + '\n</script></body>', 1) if '</body>' in s else s + '<script>\n' + hud + '\n</script>'
s = rep(s, 'gl.drawArrays(gl.TRIANGLES,0,3)\ngl.enable(gl.DEPTH_TEST);gl.useProgram(prog)', 'gl.drawArrays(gl.TRIANGLES,0,3)\nif(real)drawLandmarks(sign,eye)\ngl.enable(gl.DEPTH_TEST);gl.useProgram(prog)')
s = rep(s, 'for(let o of all)draw(...o)', 'for(let o of all)if(!(real&&CARS.ok&&o[0]==cityCount+5))draw(...o)\nif(real)drawCars(all,sign,eye)')
s = rep(s, '<script>\nlet V=[]', '<script type="application/json" id="taxi-data">' + (here / 'assets/taxi.json').read_text() + '</script><script>\nlet V=[]')
# --- Voyageur V7 (modèle riggé + rendu anime) ---
v7dir = here / 'assets/v7'
if (v7dir / 'voyageur-v7.bin').exists():
    v7js = (here / 'src/v7-hero.js').read_text(encoding='utf8')
    v7data = ('const V7_META=' + (v7dir / 'voyageur-v7.json').read_text() + ';\nconst V7_DATA="' + base64.b64encode((v7dir / 'voyageur-v7.bin').read_bytes()).decode()
              + '";\nconst V7_ATLAS="data:image/jpeg;base64,' + base64.b64encode((v7dir / 'Voyageur-V7.jpg').read_bytes()).decode() + '";\n')
    inkdir = here / 'assets/encre'
    inkdata = 'const INK_AREAS=' + (inkdir / 'regions.json').read_text() + ';\nconst INK_FILES={' + ','.join(
        '"%s":"data:image/webp;base64,%s"' % (f.stem, base64.b64encode(f.read_bytes()).decode()) for f in sorted(inkdir.glob('*.webp'))) + '};\n'
    inkjs = (here / 'src/encre-hero.js').read_text(encoding='utf8')
    s = rep(s, 'let px=0,pz=10.6,yaw=0', v7data + v7js + inkdata + inkjs + '\nlet px=0,pz=10.6,yaw=0')
    s = rep(s, 'speed=(run?6.6:3.22)*dt', 'speed=(V7?(run?4.8:1.75):(run?6.6:3.22))*dt')
    # Mouvement de jeu vidéo : vitesse avec inertie (démarrage / arrêt progressifs) et cap du héros lissé (virages en douceur)
    s = rep(s, 'if(ok(px+a,pz))px+=a\nif(ok(px,pz+b))pz+=b\n',
            'if(V7&&dt>1e-4){let k=1-Math.exp(-dt*(m>.01?8:10));mvx+=(a/dt-mvx)*k;mvz+=(b/dt-mvz)*k;if(m<=.01&&Math.hypot(mvx,mvz)<.04)mvx=mvz=0;a=mvx*dt;b=mvz*dt}\n'
            'if(ok(px+a,pz))px+=a;else mvx=0\nif(ok(px,pz+b))pz+=b;else mvz=0\n')
    s = rep(s, 'if(m>.01){phase+=speed*Math.min(m,1)*3.1;heading=Math.atan2(-a,-b)}else phase=0',
            'if(V7&&dt>1e-4){let sp=Math.hypot(mvx,mvz),dh=0;if(sp>.05){let tg=Math.atan2(-mvx,-mvz);dh=Math.atan2(Math.sin(tg-heading),Math.cos(tg-heading))*(1-Math.exp(-dt*11));heading+=dh}turnRate+=(dh/dt*Math.min(1,sp/2)-turnRate)*(1-Math.exp(-dt*8));phase+=sp*dt*3.1}\n'
            'else if(m>.01){phase+=speed*Math.min(m,1)*3.1;heading=Math.atan2(-a,-b)}else phase=0')
    s = rep(s, 'function home(x,z,a=0){px=x;pz=z;heading=-a;yaw=a;phase=py=0;', 'function home(x,z,a=0){px=x;pz=z;heading=-a;yaw=a;phase=py=0;mvx=mvz=turnRate=0;')
    s = rep(s, 'out vec3 col,world;\nout vec2 st;\nvoid main(){\n col=c;st=uv;\n',
            'out vec3 col,world,hn;\nout vec2 st;\nout float hf;\nvoid main(){\n col=c;st=uv;hf=0.;hn=vec3(0.);\n if(uv.x>7.5){hf=2.;st.x-=8.;col=vec3(1.);}\n else if(uv.x>5.5){hf=1.;hn=vec3(c.x*obj.z+c.z*obj.w,c.y,c.z*obj.z-c.x*obj.w);st.x-=6.;col=vec3(1.);}\n')
    s = rep(s, 'in vec3 col,world;\nin vec2 st;\nuniform sampler2D atlas,wet;', 'in vec3 col,world,hn;\nin vec2 st;\nin float hf;\nuniform sampler2D atlas,wet,fabric;')
    s = rep(s, ' vec3 c=texture(atlas,st).rgb*col;\n vec2 zone', ''' vec3 c=texture(atlas,st).rgb*col;
 if(hf>1.5){
  vec4 sp=texture(fabric,st);if(sp.a<.45)discard;
  c=sp.rgb/max(.87,sp.a)*vec3(1.,.992,1.)+vec3(.006,.004,.012);
 }else if(hf>.5){
  vec3 tex=texture(fabric,st).rgb,N=normalize(hn),V=normalize(eye-world);
  // éclairage anime lié à la caméra : la face visible reste claire, ombre nette à deux tons sur les côtés
  vec3 Vh=normalize(vec3(V.x,0.,V.z)+vec3(1e-4,0.,0.)),side=vec3(-Vh.z,0.,Vh.x);
  float key=dot(N,normalize(Vh*.8+vec3(0.,.75,0.)+side*.45));
  vec3 shade=mix(vec3(.74,.72,.86),vec3(1.),smoothstep(-.06,.0,key));
  shade=mix(shade,vec3(1.07,1.03,.97),smoothstep(.62,.66,key));
  float rimL=pow(1.-max(0.,dot(N,V)),4.);
  c=tex*shade*1.07+vec3(.32,.20,.12)*rimL*.22;
 }
 vec2 zone''')
    s = rep(s, 'if(world.y<.14||world.y>4.84&&world.y<4.88){', 'if(hf<1.5&&(world.y<.14||world.y>4.84&&world.y<4.88)){')
    s = rep(s, 'if(world.y<.065&&mirror>0.){', 'if(world.y<.065&&mirror>0.&&hf<1.5){')
    s = rep(s, "for(let k of ['hero','eye','view','obj','mirror','size','aspect','atlas','wet','fict'])", "for(let k of ['hero','eye','view','obj','mirror','size','aspect','atlas','wet','fict','fabric'])")
    s = rep(s, 'function upload(p){p.buf=p.buf||gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,p.buf);gl.bufferData(gl.ARRAY_BUFFER,p.data,gl.STATIC_DRAW)}',
            'function upload(p){p.buf=p.buf||gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,p.buf);gl.bufferData(gl.ARRAY_BUFFER,p.data,p.index?gl.DYNAMIC_DRAW:gl.STATIC_DRAW)\nif(p.index&&p.ibufFor!==p.index){p.ibuf=p.ibuf||gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ibuf);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,p.index,gl.STATIC_DRAW);p.ibufFor=p.index}}')
    s = rep(s, 'gl.drawArrays(gl.TRIANGLES,0,p.data.length/8)}\nfunction drawGeo3D', 'if(p.index){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ibuf);gl.drawElements(gl.TRIANGLES,p.index.length,gl.UNSIGNED_INT,0)}else gl.drawArrays(gl.TRIANGLES,0,p.data.length/8)}\nfunction drawGeo3D')
    s = rep(s, 'person(phase);let data=new Float32Array(V);V=[]\nfor(let j=1;j<data.length;j+=8)data[j]+=py\nparts[cityCount].data=data;upload(parts[cityCount])',
            'if(illustrated&&inkReady){inkFrame(heading,yaw,py)}\nelse if(V7){let data=v7Hero();for(let j=1;j<data.length;j+=8)data[j]+=py;parts[cityCount].data=data;parts[cityCount].index=V7.index;upload(parts[cityCount])}\nelse{person(phase);let data=new Float32Array(V);V=[]\nfor(let j=1;j<data.length;j+=8)data[j]+=py\nparts[cityCount].data=data;upload(parts[cityCount])}')
    s = rep(s, 'if(eye[3]>1.15&&!window.sansHeros)draw(cityCount,px,pz,heading)',
            'if(eye[3]>1.15&&!window.sansHeros){if(illustrated&&inkReady){gl.useProgram(prog);gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,inkPart.tex);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(U.fabric,6);upload(inkPart);drawPart(inkPart,px,pz,-yaw)}\nelse{if(V7){gl.useProgram(prog);gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,v7Texture());gl.activeTexture(gl.TEXTURE0);gl.uniform1i(U.fabric,6);V7.audit.draws++}draw(cityCount,px,pz,heading)}}')
# --- Carrefour de la planche : scène 3D modelée d'après l'image (src/scene-carrefour.js + assets/carrefour.json), ?lieu=carrefour ---
scdata = here / 'assets/carrefour.json'
if scdata.exists():
    scjs = (here / 'src/crowd.js').read_text(encoding='utf8') + '\n' + (here / 'src/scene-carrefour.js').read_text(encoding='utf8')
    s = rep(s, '<script>\nlet V=[]', '<script type="application/json" id="crowd-data">' + (here / 'assets/crowd.json').read_text() + '</script><script type="application/json" id="carrefour-data">' + scdata.read_text() + '</script>' + ''.join('<script type="application/json" id="' + n + '-data">' + (here / ('assets/' + n + '.json')).read_text() + '</script>' for n in ('ramens', 'passerelle', 'gare') if (here / ('assets/' + n + '.json')).exists()) + '<script>\nlet V=[]')
    s = rep(s, '<script>\nlet V=[],parts=[],', '<script>\nlet V=[],ZOOM=typeof location!="undefined"&&/[?&]lieu=(carrefour|ramens|passerelle|gare)/.test(location.search)?"4.16":"2.08",SCENE=null,parts=[],')
    s = rep(s, '*2.08/aspect,(d.y*view.z+z*view.w)*2.08', '*${ZOOM}/aspect,(d.y*view.z+z*view.w)*${ZOOM}', 4)
    scjs = scjs.replace('*2.08/aspect,(d.y*view.z+z*view.w)*2.08', '*${ZOOM}/aspect,(d.y*view.z+z*view.w)*${ZOOM}')
    s = rep(s, "GEO.hooks.added=t=>plLoad(t)", scjs + "\nGEO.hooks.added=t=>plLoad(t)")
    s = rep(s, 'if(real)return worldBlock(x,z,r)', 'if(real)return worldBlock(x,z,r)\nif(SCENE)return sceneBlock(x,z,r)')
    s = rep(s, 'let h=(x,z)=>real?0:', 'let h=(x,z)=>(real||SCENE)?0:')
    s = rep(s, '(real||!props.some(', '(real||SCENE||!props.some(')
    s = rep(s, 'near=real?null:', 'near=(real||SCENE)?null:')
    s = rep(s, 'return !real&&x>5.9', 'return !real&&!SCENE&&x>5.9')
    s = rep(s, 'return [px-sin(yaw)*r,py+1.62+r*(Math.tan(pitch)-.14),pz+cos(yaw)*r,r]',
            'return [px-sin(yaw)*r,SCENE?py+SCENE.meta.camera.height+r*(Math.tan(pitch)-Math.tan(SCENE.meta.camera.pitch)):py+1.62+r*(Math.tan(pitch)-.14),pz+cos(yaw)*r,r]')
    s = rep(s, 'function actors(){\nlet list=[];', 'function actors(){\nif(SCENE)return sceneActors()\nlet list=[];')
    s = rep(s, 'gl.useProgram(sky);gl.uniform1f(skyPitch,Math.tan(pitch)*1.04);gl.drawArrays(gl.TRIANGLES,0,3)',
            'if(SCENE&&sign<0){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}else{gl.useProgram(sky);gl.uniform1f(skyPitch,Math.tan(pitch)*1.04);gl.drawArrays(gl.TRIANGLES,0,3)}')
    s = rep(s, 'if(real)drawLandmarks(sign,eye)\n', 'if(real)drawLandmarks(sign,eye)\nif(SCENE)sceneFar(sign,eye)\n')
    s = rep(s, 'if(real){drawGeo3D(sign);drawPlateau(sign,eye)}\n', 'if(real){drawGeo3D(sign);drawPlateau(sign,eye)}\nif(SCENE)sceneDraw(sign,eye)\n')
    s = rep(s, 'for(let i=sign<0?1:0;i<cityCount;i++){', 'for(let i=sign<0?1:0;i<(SCENE?0:cityCount);i++){')
    s = rep(s, 'if(!(real&&CARS.ok&&o[0]==cityCount+5))draw(...o)', 'if(!((real||SCENE)&&CARS.ok&&o[0]==cityCount+5)&&!(SCENE&&o[0]>cityCount&&o[0]<cityCount+5))draw(...o.slice(0,4))')
    s = rep(s, 'if(real)drawCars(all,sign,eye)', 'if(real||SCENE)drawCars(all,sign,eye)\nif(SCENE)drawCrowd(all,sign,eye)')
    s = rep(s, 'gl.uniform1f(U.fict,real?0:1)', 'gl.uniform1f(U.fict,(real||SCENE)?0:1)')
    s = rep(s, 'if(real){if(GEO.mapTick++%3==0)', 'if(SCENE){scenePlan();return}\nif(real){if(GEO.mapTick++%3==0)')
    s = rep(s, 'let msg=real?geoMessage():', 'let msg=real?geoMessage():SCENE?\'\':')
    s = rep(s, 'if(real)py=HUD.jump', 'if(real||SCENE)py=HUD.jump')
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
