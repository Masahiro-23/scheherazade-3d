const localScene=parts,localCount=cityCount,picker=el('picker'),info=el('info'),zones=el('zones'),actorScene=localScene.slice(localCount)
GEO.hooks.upload=p=>upload(p)
GEO.hooks.free=p=>{if(p.buf){gl.deleteBuffer(p.buf);p.buf=null}}
GEO.hooks.status=()=>GEO.statusDirty=true
GEO.hooks.ready=()=>tryPendingSpawn()
GEO.mapTick=0
try{let s=document.getElementById('tiles-data');if(s){let d=JSON.parse(s.textContent);for(let k in d)GEO.sources.embedded[k]=()=>unpack(d[k])}}catch(e){console.warn('Tuiles intégrées illisibles',e)}
async function unpack(b64){let bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));return JSON.parse(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).text())}
const STATE={ready:'✓ chargée',loading:'… chargement',queued:'… en attente',missing:'✗ indisponible',error:'✗ erreur',empty:'○ vide (eau ou hors données)',outside:'— hors grille'}
function zoneReport(){
 let rows=[...GEO.tiles.values()].sort((a,b)=>a.j-b.j||a.i-b.i).map(t=>{let s='Case '+t.i+','+t.j+' : '+(STATE[t.state]||t.state);if(t.state=='ready'){let st=t.stats;s+=' · '+t.source+' · '+st.buildings+' bâtiments ('+st.heights+' height, '+st.levels+' étages, '+st.estimated+' estimés) · '+st.ways+' voies · '+st.crossings+' traversées'}else if(t.error)s+=' · '+t.error;let pl=PL.tiles.get(tkey(t.i,t.j));if(pl)s+=' · PLATEAU '+(pl.state=='ready'?'✓ '+(pl.info.buildings||0)+' bâtiments 3D':pl.state=='loading'?'… chargement':'✗ '+(pl.error||''));return s})
 zones.textContent=rows.join('\n')}
zones.style.whiteSpace='pre-line';zones.style.fontSize='12px'
// Départ de la planche « passage piéton principal » : Meiji-dōri face à la passerelle, regard vers le nord
PLACES.P1=['Meiji-dōri · passerelle',139.7005+159/90546,35.6595+160/110958]
function enterGeo(id='P1'){
 real=GEO;GEO.on=true;parts=actorScene;cityCount=0
 el('credit').hidden=false;el('plCredit').hidden=false;el('go').hidden=true;el('instructions').hidden=true;el('geoHelp').hidden=false;el('save').hidden=false;el('local').hidden=false;el('retry').hidden=false;el('mapMode').textContent='Tokyo · OSM'
 let [x,z]=place(id);GEO.pending=id;GEO.pendingSince=performance.now();px=x;pz=z;py=0;big=false
 info.textContent='Chargement de la case '+tile(x,z).join(',')+' puis des 8 voisines…'
 geoFocus(x,z);zoneReport()}
function settled(){let [ci,cj]=GEO.focus||[0,0];for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){let s=tileState(ci+di,cj+dj);if(s=='queued'||s=='loading')return false}return true}
function tryPendingSpawn(){
 if(!GEO.pending)return
 let id=GEO.pending,[x,z]=place(id),[i,j]=tile(x,z),st=tileState(i,j)
 if(st=='missing'||st=='error'||st=='empty'){info.textContent='Données de la case '+i+','+j+' indisponibles. Importe le fichier '+i+'_'+j+'.geojson ou le JSON Overpass, ou reviens au quartier fictif.';return}
 if(st!='ready'||!settled()&&performance.now()-GEO.pendingSince<12000)return
 let s=id=='P1'?{x,z,kind:'carrefour de la planche',dist:0}:findSpawn(id),look=id=='S2'?'S1':id
 if(!s){for(let t=1;t<20000;t++){let qx=x+Math.cos(t*2.4)*Math.sqrt(t)*.7,qz=z+Math.sin(t*2.4)*Math.sqrt(t)*.7;if(tileReady(qx,qz)&&!worldBlock(qx,qz,.45)&&!onCarriageway(qx,qz)){s={x:qx,z:qz,kind:'repli libre'};break}}}
 if(!s){info.textContent='Aucun espace libre trouvé près de '+PLACES[id][0]+'.';return}
 let a=id=='P1'?0:id=='S2'?yawTo(s.x,s.z,'S1'):yawTo(s.x,s.z,look)
 if(Math.hypot(...place(look).map((v,k)=>v-[s.x,s.z][k]))<3)a=0
 GEO.spawn=[s.x,s.z,a];GEO.pending=null;home(s.x,s.z,a);picker.hidden=true
 info.textContent='Départ : '+PLACES[id][0]+' · '+s.kind+' à '+(s.dist||0).toFixed(1)+' m du repère.'}
function geoHome(){if(GEO.spawn)home(...GEO.spawn);else enterGeo('P1')}
function leaveGeo(){real=null;GEO.on=false;GEO.pending=null;parts=localScene;cityCount=localCount
 el('credit').hidden=true;el('plCredit').hidden=true;el('go').hidden=false;el('instructions').hidden=false;el('geoHelp').hidden=true;el('save').hidden=true;el('local').hidden=true;el('retry').hidden=true;el('mapMode').textContent='Shibuya';home(0,10.6);picker.hidden=true}
let focusClock=0
function geoTick(){
 if(clock-focusClock>.4||clock<focusClock){focusClock=clock;geoFocus(px,pz);tryPendingSpawn()}
 if(GEO.statusDirty&&!picker.hidden){GEO.statusDirty=false;zoneReport()}}
function geoMessage(){
 if(GEO.pending)return 'Chargement des rues réelles…'
 let [i,j]=tile(px,pz),lx=px-600*i,lz=pz-600*j
 for(let [di,dj,c] of [[1,0,lx>282],[-1,0,lx< -282],[0,1,lz>282],[0,-1,lz< -282]]){if(!c)continue;let s=tileState(i+di,j+dj)
  if(s=='queued'||s=='loading')return 'Chargement de la zone voisine…'
  if(s=='missing'||s=='error'||s=='empty')return 'Zone voisine indisponible · données absentes'
  if(s=='outside')return 'Limite de la grille de Tokyo'}
 for(let id in PLACES){if(id[0]!='S')continue;let [x,z]=place(id);if(Math.hypot(x-px,z-pz)<(id=='S1'?18:12))return PLACES[id][0]}
 let o=namedNear(px,pz,7);return o?o.name:null}
function drawGeo(){
 let scale=big?.42:2.55,R=big?400:66
 ctx.save();ctx.translate(160,160);ctx.scale(scale,scale);ctx.translate(-px,-pz)
 for(let t of GEO.tiles.values()){ctx.fillStyle={ready:'#262e42',missing:'#4d2632',error:'#4d2632',empty:'#1b2a40',outside:'#101118'}[t.state]||'#34343f';ctx.fillRect(600*t.i-300,600*t.j-300,600,600)}
 ctx.strokeStyle='#ffffff38';ctx.lineWidth=1.2/scale;for(let t of GEO.tiles.values())ctx.strokeRect(600*t.i-300,600*t.j-300,600,600)
 let seen=new Set();ctx.fillStyle='#7d89a0'
 for(let a=Math.floor((px-R)/20);a<=Math.floor((px+R)/20);a++)for(let b=Math.floor((pz-R)/20);b<=Math.floor((pz+R)/20);b++)for(let o of GEO.cells.get(a+','+b)||[]){if(o.kind!='poly'||seen.has(o))continue;seen.add(o);ctx.beginPath();o.pts.forEach(([x,z],k)=>k?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.fill()}
 ctx.lineCap='round'
 for(let w of GEO.ways.values()){if(w.level<0||w.area||w.box[0]>px+R||w.box[1]<px-R||w.box[2]>pz+R||w.box[3]<pz-R)continue
  ctx.strokeStyle=w.crossing?'#f4efe2':w.car?'#c9c0b4':'#a3afc2';ctx.lineWidth=Math.max(1.3/scale,w.car?w.width*.8:1.2);ctx.beginPath();w.pts.forEach(([x,z],k)=>k?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.stroke()}
 for(let id of ['S1','S2','S3','S7','S8','S11']){let [x,z]=place(id);ctx.beginPath();ctx.arc(x,z,4.5/scale,0,7);ctx.fillStyle='#ffbe56';ctx.fill()}
 ctx.translate(px,pz);ctx.rotate(yaw);ctx.scale(1/scale,1/scale);ctx.beginPath();ctx.moveTo(0,-19);ctx.lineTo(13,14);ctx.lineTo(0,8);ctx.lineTo(-13,14);ctx.closePath();ctx.fillStyle='#6be4ff';ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=3;ctx.stroke();ctx.restore()
 ctx.fillStyle='white';ctx.font='bold 23px sans-serif';ctx.fillText('N',151,31)}
function downloadGLB(){
 if(!real)return
 let png=Uint8Array.from(atob(img.src.split(',')[1]),c=>c.charCodeAt(0)),tiles=[...GEO.tiles.values()].filter(t=>t.state=='ready').map(t=>tkey(t.i,t.j))
 let bin=buildGLB(geoExportItems(),png,{origin:[139.7005,35.6595],axes:'+X est, +Y haut, +Z sud, mètres',tileSize:600,tiles,artistic:'Façades, enseignes, lampadaires ajoutés, éclairages et textures artistiques',source:'OpenStreetMap, ODbL 1.0'})
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bin],{type:'model/gltf-binary'}));a.download='Tokyo-OSM-'+tiles.length+'-cases.glb';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
el('openData').href=api
for(let id of ['P1','S2',...YAMANOTE]){let o=document.createElement('option');o.value=id;o.textContent=id=='P1'?'Shibuya · Meiji-dōri, passerelle':id=='S2'?'Shibuya · Hachikō':'Gare '+PLACES[id][0];el('travel').append(o)}
el('travel').onchange=e=>{geoReset();GEO.spawn=null;enterGeo(e.target.value)}
el('mapMode').onclick=()=>{picker.hidden=!picker.hidden;panel.hidden=true;if(!picker.hidden)zoneReport()}
el('close').onclick=()=>picker.hidden=true
el('local').onclick=leaveGeo
el('fetch').onclick=()=>{if(real&&GEO.spawn){geoHome();picker.hidden=true}else enterGeo(el('travel').value||'P1')}
el('retry').onclick=()=>{for(let t of [...GEO.tiles.values()])if(['missing','error'].includes(t.state))GEO.tiles.delete(tkey(t.i,t.j));geoFocus(px,pz);zoneReport()}
el('save').onclick=downloadGLB
el('file').onchange=async e=>{
 let ok=[]
 for(let f of [...e.target.files]){try{if(f.size>60000000)throw Error('Limite de 60 Mo.');ok.push(importTile(JSON.parse(await f.text()),f.name).join(','))}catch(err){info.textContent='Import impossible ('+f.name+'). '+err.message}}
 e.target.value=''
 if(ok.length){info.textContent='Importé : case '+ok.join(' · ');if(!real)enterGeo('S2');else{geoFocus(px,pz);if(!GEO.spawn)GEO.pending=GEO.pending||'S2'}}}
