// Extension vers Harajuku puis Shinjuku (DONNÉES TÉLÉCHARGÉES) : toutes les cases présentes dans tiles/ sont chargées.
// node tests/extension.test.mjs <dossier tiles> [chemin du HTML]
import fs from 'fs'
import path from 'path'
import {loadEngine,check,assert,results} from './harness.mjs'
const dir=path.resolve(process.argv[2]||'tiles'),html=process.argv[3]||new URL('../Shareaza-Tokyo-V3.html',import.meta.url).pathname
const E=loadEngine(html),K='données réelles'
const files=fs.readdirSync(dir).filter(f=>/^-?\d+_-?\d+\.geojson$/.test(f)),loaded=[]
for(let f of files){let [i,j]=f.slice(0,-8).split('_').map(Number);E.addTile(i,j,E.generateMap(JSON.parse(fs.readFileSync(path.join(dir,f),'utf8')),i,j,{geo:true}),'fichier');loaded.push(i+','+j)}
const spawn=E.findSpawn('S2'),out={loaded}
function walk(p){E.real=E.GEO;E.px=p[0][0];E.pz=p[0][1];let k=1,stuck=0,f=0,seen=new Set();while(k<p.length&&f++<200000){let [x,z]=p[k];if(Math.hypot(x-E.px,z-E.pz)<.35){k++;continue}E.yaw=Math.atan2(x-E.px,-(z-E.pz));let a=E.px,b=E.pz;E.step(0,1,.05,true);seen.add(E.tile(E.px,E.pz).join(','));if(Math.hypot(E.px-a,E.pz-b)<1e-4){if(++stuck>30)return {ok:false,at:[E.px,E.pz]}}else stuck=0}return {ok:k>=p.length,tiles:[...seen]}}
for(let [id,label] of [['Y19','gare de Harajuku'],['Y17','gare de Shinjuku']]){
 let [x,z]=E.place(id),[i,j]=E.tile(x,z)
 if(!loaded.includes(i+','+j)){results.push({name:'marche jusqu’à '+label,ok:false,kind:K,info:'case '+i+','+j+' non téléchargée'});console.log('○ '+label+' : case '+i+','+j+' non téléchargée');continue}
 await check('marche depuis Hachikō jusqu’à la '+label,()=>{
  let r=E.route([spawn.x,spawn.z],[x,z],{physical:true,r:120});assert(r.ok,r.reason);let w=walk(r.path);assert(w.ok,'marche bloquée '+JSON.stringify(w))
  let names=[...new Set(r.ways.map(k=>E.GEO.ways.get(k)).filter(v=>v&&v.name).map(v=>v.name))].slice(0,5)
  out[id]={len:Math.round(r.len),tiles:w.tiles,names,distToLandmark:+Math.hypot(r.goal[0]-x,r.goal[1]-z).toFixed(1)}
  return Math.round(r.len)+' m à pied, cases '+w.tiles.join(' → ')+' · arrivée à '+out[id].distToLandmark+' m du repère'+(names.length?' · par '+names.join(', '):'')},K)}
fs.writeFileSync(path.join(dir,'..','rapport-extension.json'),JSON.stringify(out,null,1))
fs.writeFileSync(path.join(dir,'..','resultats-tests-extension.json'),JSON.stringify(results,null,1))
console.log(results.filter(r=>r.ok).length+'/'+results.length+' tests d’extension réussis · cases chargées : '+loaded.length)
