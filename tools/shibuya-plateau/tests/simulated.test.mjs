// Tests SIMULÉS : géométries synthétiques construites en mètres, aucune donnée téléchargée.
// node tests/simulated.test.mjs [chemin du HTML]
import fs from 'fs'
import {loadEngine,check,assert,results} from './harness.mjs'
const html=process.argv[2]||new URL('../Shareaza-Tokyo-V3.html',import.meta.url).pathname
const E=loadEngine(html)
let uid=1000
const g=(x,z)=>{let [lon,lat]=E.gps(x,z);return {lon,lat}}
const way=(tags,pts,id=uid++)=>({type:'way',id,tags,geometry:pts.map(([x,z])=>g(x,z))})
const node=(tags,x,z,id=uid++)=>({type:'node',id,tags,...g(x,z)})
const xs=(a,b,s)=>{let o=[];for(let x=a;x<=b;x+=s)o.push(x);return o}
// Monde de test autour des cases (0,0) et (1,0)
const W=[
 way({highway:'secondary',oneway:'yes',name:'Avenue test'},[-250,0,20,300,600,850].map(x=>[x,0])),
 way({highway:'footway',footway:'sidewalk'},xs(-250,850,50).map(x=>[x,12])),
 way({highway:'footway',footway:'crossing'},[[20,12],[20,0],[20,-12]]),
 way({building:'yes',name:'Bloc A','building:levels':'4'},[[280,20],[305,20],[305,40],[280,40],[280,20]],1),
 way({building:'yes',height:'40 ft'},[[400,20],[420,20],[420,40],[400,40],[400,20]],2),
 way({building:'commercial',height:'18 m',name:'Immeuble en L'},[[100,20],[140,20],[140,30],[110,30],[110,60],[100,60],[100,20]],3),
 way({highway:'pedestrian',area:'yes',name:'Place test'},[[0,22],[30,22],[30,70],[0,70],[0,22]]),
 way({highway:'footway',bridge:'yes',layer:'1'},[[200,-30],[200,12],[200,60]]),
 way({highway:'steps',layer:'1'},[[230,-30],[215,-30],[200,-30]]),
 way({highway:'footway'},[[230,-30],[260,-30]]),
 way({highway:'service',foot:'no'},[[500,-40],[500,-80]]),
 way({railway:'rail'},[[-250,-100],[850,-100]]),
 node({highway:'crossing'},300,0),node({highway:'street_lamp'},150,8),node({amenity:'vending_machine'},120,16),node({shop:'convenience',name:'Konbini'},120,18),
]
function dataFor(i,j){const ox=600*i,oz=600*j,r=355
 return {elements:W.filter(e=>{let pts=e.type=='node'?[E.world(e.lon,e.lat)]:e.geometry.map(p=>E.world(p.lon,p.lat));let x=pts.map(p=>p[0]),z=pts.map(p=>p[1]);return Math.max(...x)>=ox-r&&Math.min(...x)<=ox+r&&Math.max(...z)>=oz-r&&Math.min(...z)<=oz+r})}}

fs.writeFileSync(new URL('../tests-sample.json',import.meta.url),JSON.stringify(dataFor(0,0)))
await check('world puis gps (1000 points, ±20 km)',()=>{let m=0;for(let k=0;k<1000;k++){let x=(Math.random()-.5)*40000,z=(Math.random()-.5)*40000,[a,b]=E.world(...E.gps(x,z));m=Math.max(m,Math.abs(a-x),Math.abs(b-z))};assert(m<1e-6,'écart '+m);return 'écart max '+m.toExponential(1)+' m'})
await check('limites de case à ±300 m',()=>{const T=(x,z)=>E.tile(x,z).join(',')
 assert(T(-300,-300)=='0,0'&&T(299.999,299.999)=='0,0'&&T(300,0)=='1,0'&&T(-300.001,0)=='-1,0'&&T(0,300)=='0,1','bord');
 for(let k=0;k<2000;k++){let x=(Math.random()-.5)*20000,z=(Math.random()-.5)*20000,[i,j]=E.tile(x,z),[lx,lz]=E.relative(x,z,i,j);assert(lx>=-300&&lx<300&&lz>=-300&&lz<300)}
 assert(JSON.stringify(E.tile(...E.place('S7')))=='[1,0]'&&JSON.stringify(E.tile(...E.place('S8')))=='[0,1]'&&JSON.stringify(E.tile(...E.place('S11')))=='[-1,0]','repères');return 'S7→1,0 · S8→0,1 · S11→-1,0'})
await check('hauteurs : height avec unités, étages × 3,2 m, estimation stable',()=>{
 assert(E.parseLength('12 m')==12&&Math.abs(E.parseLength('40 ft')-12.192)<1e-9&&Math.abs(E.parseLength("10'6\"")-3.2004)<1e-9&&isNaN(E.parseLength('grand')))
 let a=E.buildingHeight({'building:levels':'3'},100,'way/1'),b=E.buildingHeight({},400,'way/9'),c=E.buildingHeight({},400,'way/9')
 assert(Math.abs(a.H-9.6)<1e-9&&a.src=='levels'&&b.src=='estimated'&&b.H==c.H,'estimation instable');return 'estimé '+b.H.toFixed(1)+' m (identique à chaque chargement)'})
await check('lecteur V2 conservé (generateMap sans tuile)',()=>{let m=E.generateMap(dataFor(0,0));assert(m.buildings.length==2&&m.roads.length>0&&E.geoBlock(m,120,25,.2)&&!E.geoBlock(m,125,45,.2));return m.buildings.length+' bâtiments, '+m.roads.length+' segments'})
let m0,m1
await check('deux cases voisines sans doublon (compteur de références)',()=>{
 E.geoReset();m0=E.generateMap(dataFor(0,0),0,0,{geo:true});m1=E.generateMap(dataFor(1,0),1,0,{geo:true})
 E.addTile(0,0,m0,'test');E.addTile(1,0,m1,'test')
 let A=E.GEO.objects.get('way/1');assert(A&&A.refs.size==2,'Bloc A doit être référencé par 2 cases')
 assert(m0.buildings.some(b=>b.key=='way/1')&&!m1.buildings.some(b=>b.key=='way/1'),'maillage de A construit une seule fois')
 let keys=[...E.GEO.objects.keys()];assert(new Set(keys).size==keys.length)
 let walls=[...E.GEO.cells.values()].reduce((s,c)=>s+[...c].filter(o=>o.key=='way/1').length,0);assert(walls>0)
 let road=E.GEO.ways.get('way/1001');assert(road&&road.refs.size==2)
 let sk=[...m0.roads.map(r=>[r.a,r.b,r.c,r.d]),...m1.roads.map(r=>[r.a+600,r.b,r.c+600,r.d])].map(v=>v.map(n=>n.toFixed(2)).join());assert(new Set(sk).size==sk.length,'segments dupliqués')
 E.removeTile(0,0);assert(E.GEO.objects.get('way/1').refs.size==1);E.removeTile(1,0);assert(!E.GEO.objects.size&&!E.GEO.cells.size&&!E.GEO.ways.size,'tampons non libérés')
 E.addTile(0,0,m0,'test');E.addTile(1,0,m1,'test');return E.GEO.objects.size+' objets uniques, Bloc A ×2 références, 1 maillage'})
await check('façades orientées vers l’extérieur',()=>{for(let b of m0.buildings){let p=b.pts;for(let k=1;k<p.length;k++){let [a,c]=p[k-1],[d,e]=p[k],l=Math.hypot(d-a,e-c);if(l<1)continue;let nx=(c-e)/l,nz=(d-a)/l;assert(!E.polygonHit(p,(a+d)/2+nx*.5,(c+e)/2+nz*.5,0),b.key+' arête '+k)}}})
await check('collision avec un immeuble concave (L)',()=>{assert(E.worldBlock(105,45,.29),'bras');assert(E.worldBlock(130,25,.29),'base');assert(!E.worldBlock(125,45,.29),'creux libre');assert(!E.worldBlock(150,45,.29));return 'creux libre, bras bloqué'})
await check('voies ferrées au sol bloquantes, passerelle sans liaison avec le trottoir',()=>{assert(E.worldBlock(50,-100,.29)&&!E.worldBlock(50,-96,.29));
 let r1=E.route([150,12],[200,60],{toLevel:1});assert(!r1.ok,'le trottoir ne doit pas rejoindre la passerelle par un croisement')
 let r2=E.route([260,-30],[200,60],{toLevel:1});assert(r2.ok&&r2.levels.includes(1)&&r2.levels.includes(0),'escalier → passerelle');return 'croisement ignoré, escalier relié'})
await check('accès : foot=no exclu, chemin piéton entre deux cases',()=>{
 let g=E.buildGraph();assert(g.edges.filter(e=>e.way.key=='way/'+W[10].id).every(e=>!e.foot))
 let r=E.route([-200,12],[800,12]);assert(r.ok&&r.tiles.includes('0,0')&&r.tiles.includes('1,0'),r.reason);return Math.round(r.len)+' m'})
await check('franchissement de case sans téléportation',()=>{
 E.real=E.GEO;E.GEO.on=true;E.px=280;E.pz=12;E.yaw=Math.PI/2;let last=E.px,maxJump=0,tiles=new Set()
 for(let k=0;k<200;k++){E.step(0,1,.05,false);maxJump=Math.max(maxJump,Math.hypot(E.px-last,0));last=E.px;tiles.add(E.tile(E.px,E.pz).join(','))}
 assert(E.px>300&&tiles.has('0,0')&&tiles.has('1,0'),'px='+E.px);assert(maxJump<.17,'saut '+maxJump);return 'x 280 → '+E.px.toFixed(1)+' m, pas max '+maxJump.toFixed(3)+' m'})
await check('aucune transition vers une zone absente',()=>{E.px=880;E.pz=12;for(let k=0;k<300;k++)E.step(0,1,.05,false);assert(E.px<900&&E.tileState(2,0)=='absent');return 'arrêt à x='+E.px.toFixed(2)})
await check('point de départ près de Hachikō, hors chaussée, caméra vers S1',()=>{
 let s=E.findSpawn('S2'),[hx,hz]=E.place('S2');assert(s,'aucun départ');let d=Math.hypot(s.x-hx,s.z-hz)
 assert(d>=2.5&&!E.worldBlock(s.x,s.z,.45)&&!E.onCarriageway(s.x,s.z),'départ invalide')
 let a=E.yawTo(s.x,s.z,'S1'),[cx,cz]=E.place('S1');assert(Math.abs(a-Math.atan2(cx-s.x,-(cz-s.z)))<1e-12);return s.kind+' à '+d.toFixed(1)+' m de S2, lacet '+(a*180/Math.PI).toFixed(0)+'°'})
await check('piétons et taxis uniquement sur des chemins validés',()=>{E.GEO.walkers=[];let all=[];for(let k=0;k<60;k++)all.push(...E.geoActors(60,20,.1,1,5));
 for(let w of E.GEO.walkers){assert(w.car?w.e.car:w.e.foot&&E.edgePhysical(w.e),'acteur hors voie');if(w.car&&w.e.dir){}}
 return E.GEO.walkers.length+' acteurs'})
await check('serveur indisponible : case marquée indisponible, pas de plantage',async()=>{
 E.GEO.fetch=()=>Promise.reject(new TypeError('Failed to fetch'));E.GEO.sources.base='tiles/'
 E.requestTile(5,5);await E.pump();await new Promise(r=>setTimeout(r,20))
 assert(E.tileState(5,5)=='missing',E.tileState(5,5));assert(E.GEO.tiles.get('5_5').error.includes('overpass-api.de'));assert(E.worldBlock(3000,3000));return E.GEO.tiles.get('5_5').error.slice(0,90)+'…'})
await check('import manuel d’un JSON Overpass brut (case déduite)',async()=>{
 E.geoReset();let raw=dataFor(0,0);let ij=E.importTile(JSON.parse(JSON.stringify(raw)),'reponse.json');assert(ij.join(',')=='0,0')
 E.requestTile(0,0);await E.pump();await new Promise(r=>setTimeout(r,20));let t=E.GEO.tiles.get('0_0');assert(t.state=='ready'&&t.source=='import manuel',t.state);return t.stats.buildings+' bâtiments importés'})
await check('multipolygone Overpass assemblé (relation de bâtiment)',()=>{
 let a=[[600,-200],[620,-200],[620,-180]],b=[[620,-180],[600,-180],[600,-200]]
 let rel={type:'relation',id:77,tags:{type:'multipolygon',building:'yes',height:'30'},members:[{type:'way',role:'outer',geometry:a.map(([x,z])=>g(x,z))},{type:'way',role:'outer',geometry:b.map(([x,z])=>g(x,z))}]}
 let els=E.elementsOf({elements:[rel]});assert(els.length==1&&els[0].key=='relation/77/0'&&els[0].geometry.length==5);let m=E.generateMap({elements:[rel]},1,0,{geo:true});assert(m.buildings.length==1&&m.buildings[0].H==30)})
await check('PLATEAU : bâtiment couvert remplacé par la maquette, les autres peints (normales vers l’extérieur)',()=>{
 const raw=new Uint8Array(320*320/8),set=(x,z)=>{let a=Math.floor((x+320)/2),b=Math.floor((z+320)/2),k=b*320+a;raw[k>>3]|=1<<(k&7)}
 for(let x=280;x<=305;x+=1)for(let z=20;z<=40;z+=1)set(x,z)
 const m=E.generateMap(dataFor(0,0),0,0,{geo:true,cover:{cell:2,origin:-320,n:320,raw}})
 const A=m.buildings.find(b=>b.name=='Bloc A'),L=m.buildings.find(b=>b.name=='Immeuble en L')
 assert(A&&A.plateau&&L&&!L.plateau&&L.painted,'couverture mal lue');assert(!m.mesh.some(p=>p.kind=='far'),'volumes OSM restants')
 const paint=m.mesh.filter(p=>p.kind=='paint');assert(paint.length,'aucun mur peint')
 let walls=0,roofs=0
 for(const p of paint){const d=p.data;assert(d.length%10==0,'format');for(let k=0;k<d.length;k+=10){const n=Math.hypot(d[k+3],d[k+4],d[k+5]);assert(Math.abs(n-1)<1e-4,'normale');if(d[k+4]>.9){roofs++;continue}walls++
  // le bâtiment en L : chaque mur regarde vers l'extérieur (un point juste devant n'est pas dans le bâtiment)
  if(d[k+9]==18){const x=d[k]+d[k+3]*.5,z=d[k+2]+d[k+5]*.5;const inL=(x>100&&x<140&&z>20&&z<30)||(x>100&&x<110&&z>20&&z<60);assert(!inL,'mur tourné vers l’intérieur à '+x.toFixed(1)+','+z.toFixed(1))}}}
 const bloc=paint.some(p=>{for(let k=0;k<p.data.length;k+=10)if(p.data[k]>=280&&p.data[k]<=305&&p.data[k+2]>=20&&p.data[k+2]<=40)return true;return false})
 assert(!bloc,'Bloc A dessiné deux fois');return m.plateau+' couvert, '+walls/6+' murs peints, '+roofs/3+' triangles de toit'})
await check('export GLB puis réouverture (gltf-validator)',async()=>{
 E.geoReset();E.addTile(0,0,E.generateMap(dataFor(0,0),0,0,{geo:true}),'t');E.addTile(1,0,E.generateMap(dataFor(1,0),1,0,{geo:true}),'t')
 let png=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64'))
 let bin=E.buildGLB(E.geoExportItems(),png,{tiles:['0_0','1_0']});fs.writeFileSync('/tmp/test-v3.glb',bin)
 let dv=new DataView(bin.buffer),jl=dv.getUint32(12,true),json=JSON.parse(new TextDecoder().decode(bin.slice(20,20+jl)))
 assert(dv.getUint32(0,true)==0x46546c67&&dv.getUint32(8,true)==bin.length)
 let t1=json.nodes.filter(n=>/ 1_0/.test(n.name));assert(t1.length&&t1.every(n=>n.translation[0]==600&&n.translation[2]==0),'décalage de la case 1,0')
 for(let a of json.accessors.filter(a=>a.min))assert(Math.abs(a.min[0])<420&&Math.abs(a.max[0])<420,'sommets non locaux')
 const {validateBytes}=await import('gltf-validator');let rep=await validateBytes(bin);assert(rep.issues.numErrors==0,JSON.stringify(rep.issues.messages.slice(0,3)))
 return json.nodes.length+' noeuds, '+rep.issues.numErrors+' erreur, '+rep.issues.numWarnings+' avertissements'})

fs.writeFileSync(new URL('../resultats-tests-simules.json',import.meta.url),JSON.stringify(results,null,1))
let bad=results.filter(r=>!r.ok);console.log(results.length-bad.length+'/'+results.length+' tests simulés réussis');process.exit(bad.length?1:0)
