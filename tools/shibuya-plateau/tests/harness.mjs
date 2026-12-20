// Charge le moteur du HTML (tout ce qui précède « const canvas=document ») dans Node, sans navigateur.
import fs from 'fs'
import vm from 'vm'
export function loadEngine(htmlPath){
 const html=fs.readFileSync(htmlPath,'utf8')
 const src=html.split('<script>')[1].split('const canvas=document')[0]
 const ctx={console,TextEncoder,TextDecoder,setTimeout,clearTimeout,AbortController,Response,Blob,performance,fetch:()=>Promise.reject(new TypeError('fetch désactivé dans les tests'))}
 vm.createContext(ctx)
 vm.runInContext(src+`
;globalThis.E={generateMap,geoBlock,world,gps,tile,relative,tkey,GEO,addTile,removeTile,worldBlock,buildGraph,route,findSpawn,yawTo,place,PLACES,importTile,requestTile,pump,geoFocus,geoReset,loadTileData,buildGLB,geoExportItems,step,blocked,elementsOf,overpassQuery,tileReady,tileState,onCarriageway,geoActors,polyArea,polygonHit,parseLength,buildingHeight,nodesNear,nearestNode,edgePhysical,
 get px(){return px},set px(v){px=v},get pz(){return pz},set pz(v){pz=v},get yaw(){return yaw},set yaw(v){yaw=v},get real(){return real},set real(v){real=v}}`,ctx)
 return ctx.E}
export const results=[]
export async function check(name,fn,kind='simulé'){
 try{let info=await fn();results.push({name,ok:true,kind,info:info||''});console.log('✓',name,info?'· '+info:'')}
 catch(e){results.push({name,ok:false,kind,info:e.message});console.log('✗',name,'·',e.stack||e.message)}}
export function assert(c,msg){if(!c)throw Error(msg||'assertion')}
