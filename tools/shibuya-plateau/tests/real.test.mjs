// Tests sur DONNÉES TÉLÉCHARGÉES (tiles/*.geojson produits par extract.py depuis Overpass).
// node tests/real.test.mjs <dossier tiles> [chemin du HTML]
import fs from 'fs'
import path from 'path'
import {loadEngine,check,assert,results} from './harness.mjs'
const dir=path.resolve(process.argv[2]||'tiles'),html=process.argv[3]||new URL('../Shareaza-Tokyo-V3.html',import.meta.url).pathname
const E=loadEngine(html),K='données réelles'
const files=fs.readdirSync(dir).filter(f=>/^-?\d+_-?\d+\.geojson$/.test(f))
const want=[];for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)want.push(i+'_'+j)
const maps={},report={tiles:{},missing:[]}
await check('chargement des cases de la grille 3 × 3 autour de Shibuya',()=>{
 let t0=Date.now()
 for(let k of want){if(!files.includes(k+'.geojson')){report.missing.push(k);continue}
  let [i,j]=k.split('_').map(Number),d=JSON.parse(fs.readFileSync(path.join(dir,k+'.geojson'),'utf8')),t=Date.now()
  let m=E.generateMap(d,i,j,{geo:true});E.addTile(i,j,m,'fichier');maps[k]=m
  report.tiles[k]={...m.stats,ms:Date.now()-t,generated:d.generated,source:d.source,innerRingsIgnored:d.innerRingsIgnored}}
 assert(maps['0_0'],'case 0,0 absente');return Object.keys(maps).length+'/9 cases en '+(Date.now()-t0)+' ms'+(report.missing.length?' · absentes : '+report.missing.join(' '):'')},K)
await check('aucun doublon entre cases (bâtiments, voies)',()=>{
 let owners=new Map();for(let m of Object.values(maps))for(let b of m.buildings)owners.set(b.key,(owners.get(b.key)||0)+1)
 let dup=[...owners].filter(([k,n])=>n>1);assert(!dup.length,dup.slice(0,5).join(' '))
 let shared=[...E.GEO.objects.values()].filter(o=>o.refs.size>1).length
 return owners.size+' bâtiments construits une fois · '+E.GEO.objects.size+' obstacles uniques dont '+shared+' partagés par plusieurs cases'},K)
let spawn
await check('départ près de Hachikō : espace piéton validé, hors obstacle et hors chaussée',()=>{
 spawn=E.findSpawn('S2');assert(spawn,'aucun espace piéton trouvé');let [hx,hz]=E.place('S2')
 assert(!E.worldBlock(spawn.x,spawn.z,.45)&&!E.onCarriageway(spawn.x,spawn.z),'départ invalide')
 let way=E.GEO.ways.get(spawn.way),a=E.yawTo(spawn.x,spawn.z,'S1')
 report.spawn={x:+spawn.x.toFixed(2),z:+spawn.z.toFixed(2),gps:E.gps(spawn.x,spawn.z).map(v=>+v.toFixed(7)),way:spawn.way,kind:spawn.kind,name:way&&way.name,distS2:+spawn.dist.toFixed(1),yawDeg:+(a*180/Math.PI).toFixed(1)}
 return spawn.kind+' '+spawn.way+(way&&way.name?' « '+way.name+' »':'')+' à '+spawn.dist.toFixed(1)+' m du monument, regard vers S1 ('+report.spawn.yawDeg+'°)'},K)
function walk(path,maxFrames=40000){
 E.real=E.GEO;E.GEO.on=true;E.px=path[0][0];E.pz=path[0][1];let k=1,stuck=0,frames=0,lastD=Infinity,tilesSeen=new Set()
 while(k<path.length&&frames++<maxFrames){
  let [tx,tz]=path[k],d=Math.hypot(tx-E.px,tz-E.pz)
  if(d<.35){k++;lastD=Infinity;continue}
  E.yaw=Math.atan2(tx-E.px,-(tz-E.pz));let bx=E.px,bz=E.pz;E.step(0,1,.05,true);tilesSeen.add(E.tile(E.px,E.pz).join(','))
  if(Math.hypot(E.px-bx,E.pz-bz)<1e-4){if(++stuck>30)return {ok:false,at:[E.px,E.pz],k,of:path.length}}else stuck=0}
 return {ok:k>=path.length,frames,tiles:[...tilesSeen],end:[E.px,E.pz]}}
for(let [id,label] of [['S2','Hachikō'],['S1','carrefour de Shibuya'],['S3','Shibuya 109'],['Y20','gare de Shibuya (repère)']])
 await check('déplacements autour de : '+label,()=>{
  let [x,z]=E.place(id)
  let r=E.route([spawn.x,spawn.z],[x,z],{physical:true,r:80});assert(r.ok,'pas de chemin depuis le départ : '+r.reason)
  let w=walk(r.path);assert(w.ok,'marche bloquée en '+JSON.stringify(w))
  let [gx,gz]=r.goal,free=0;for(let a=0;a<8;a++){E.real=E.GEO;E.px=gx;E.pz=gz;E.yaw=a*Math.PI/4;for(let s=0;s<20;s++)E.step(0,1,.05,false);if(Math.hypot(E.px-gx,E.pz-gz)>1.5)free++}
  report['near_'+id]={walked:Math.round(r.len),distToLandmark:+Math.hypot(gx-x,gz-z).toFixed(1),freeDirections:free}
  return Math.round(r.len)+' m marchés depuis Hachikō jusqu’à '+Math.hypot(gx-x,gz-z).toFixed(1)+' m du repère · '+free+'/8 directions libres à l’arrivée'},K)
for(let [id,label,tileWant] of [['S7','Hikarie (est)','1,0'],['S11','Bunkamura (ouest)','-1,0'],['S8','Sakuragaokachō (sud)','0,1']])
 await check('franchissement vers '+label+' avec le graphe réel',()=>{
  let [x,z]=E.place(id),r=E.route([spawn.x,spawn.z],[x,z],{physical:true,r:90});assert(r.ok,r.reason)
  let bad=r.path.length;assert(r.levels.every(l=>l==0),'niveau ≠ 0 sur un chemin marché')
  let w=walk(r.path);assert(w.ok,'marche bloquée : '+JSON.stringify(w));assert(w.tiles.includes(tileWant),'case '+tileWant+' non atteinte : '+w.tiles)
  let names=[...new Set(r.ways.map(k=>E.GEO.ways.get(k)).filter(v=>v&&v.name).map(v=>v.name))].slice(0,4)
  report['route_'+id]={len:Math.round(r.len),tiles:w.tiles,ways:r.ways.length,names,arrivalFromLandmark:+Math.hypot(r.goal[0]-x,r.goal[1]-z).toFixed(1)}
  return Math.round(r.len)+' m, cases '+w.tiles.join(' → ')+(names.length?' · par '+names.join(', '):'')+' · arrivée à '+report['route_'+id].arrivalFromLandmark+' m du repère'},K)
await check('niveaux : aucune liaison entre voies de niveaux différents hors extrémités',()=>{
 let g=E.buildGraph(),links=g.edges.filter(e=>e.link),levels={};for(let e of g.edges)if(!e.link)levels[e.level]=(levels[e.level]||0)+1
 for(let e of links){let k=e.a.k.split('|')[0],ok=[...E.GEO.ways.values()].some(w=>{let l=w.ll;return [l[0],l.at(-1)].some(p=>p[0].toFixed(7)+','+p[1].toFixed(7)==k)});assert(ok,'liaison au milieu de deux voies : '+k)}
 report.graph={nodes:g.nodes.size,edges:g.edges.length,links:links.length,edgesByLevel:levels}
 return g.nodes.size+' noeuds · '+links.length+' liaisons rampe/escalier · arêtes par niveau '+JSON.stringify(levels)},K)
await check('aucune transition vers une zone non chargée',()=>{
 let far=E.place('Y19'),r=E.route([spawn.x,spawn.z],far,{physical:true});assert(!r.ok,'chemin vers Harajuku alors que la case 0,-2 n’est pas chargée')
 E.real=E.GEO;E.px=880;E.pz=0;assert(E.worldBlock(905,0),'case 2,0 franchissable');return 'Harajuku (0,-2) inaccessible tant que la case n’est pas chargée : '+r.reason},K)
await check('piétons réactivés sur les chemins validés',()=>{E.GEO.walkers=[];for(let k=0;k<80;k++)E.geoActors(spawn.x,spawn.z,.1,1,5);let w=E.GEO.walkers;assert(w.length>5);for(let a of w)assert(a.car?a.e.car&&a.e.level==0:a.e.foot&&E.edgePhysical(a.e));return w.filter(a=>!a.car).length+' piétons, '+w.filter(a=>a.car).length+' taxis (sens uniques respectés)'},K)
fs.writeFileSync(path.join(dir,'..','rapport-donnees-reelles.json'),JSON.stringify(report,null,1))
fs.writeFileSync(path.join(dir,'..','resultats-tests-reels.json'),JSON.stringify(results,null,1))
let bad=results.filter(r=>!r.ok);console.log(results.length-bad.length+'/'+results.length+' tests sur données réelles réussis');process.exit(bad.length?1:0)
