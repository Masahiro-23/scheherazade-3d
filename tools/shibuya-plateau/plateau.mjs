// PLATEAU (MLIT) 3D Tiles → cases de 600 m du jeu (GLB simple : positions locales, UV, normales, textures JPEG).
// node plateau.mjs <tileset.json URL> <sortie> <i0:i1> <j0:j1> [taille texture] [préfixe nom]
import fs from 'fs'
import path from 'path'
import {createRequire} from 'module'
const require=createRequire(import.meta.url)
const draco3d=require('draco3dgltf'),sharp=require('sharp')
const [,,tilesetUrl,outDir,ri='0',rj='0',texArg='1024',label='bldg']=process.argv
const span=s=>{let [a,b]=s.split(':').map(Number);b=b??a;let o=[];for(let k=a;k<=b;k++)o.push(k);return o}
const TEX=+texArg,PAD=20
const world=(lon,lat)=>[(lon-139.7005)*90546,(35.6595-lat)*110958]
const tileOf=(x,z)=>[Math.floor((x+300)/600),Math.floor((z+300)/600)]
function ecefToGeo(x,y,z){const a=6378137,f=1/298.257223563,e2=f*(2-f),b=a*(1-f),ep2=(a*a-b*b)/(b*b),p=Math.hypot(x,y),th=Math.atan2(z*a,p*b)
 const lon=Math.atan2(y,x),lat=Math.atan2(z+ep2*b*Math.sin(th)**3,p-e2*a*Math.cos(th)**3),N=a/Math.sqrt(1-e2*Math.sin(lat)**2);return [lon*180/Math.PI,lat*180/Math.PI,p/Math.cos(lat)-N]}
const decoder=await draco3d.createDecoderModule({})
const CACHE=process.env.PLATEAU_CACHE||'cache'
async function get(url,tries=4){const cf=path.join(CACHE,url.replace(/^https?:\/\//,'').replace(/[^\w.-]+/g,'_'));if(fs.existsSync(cf))return fs.readFileSync(cf);for(let k=0;k<tries;k++){try{let r=await fetch(url);if(r.ok){const buf=Buffer.from(await r.arrayBuffer());fs.mkdirSync(CACHE,{recursive:true});fs.writeFileSync(cf,buf);return buf};throw Error('HTTP '+r.status)}catch(e){if(k==tries-1)throw e;await new Promise(r=>setTimeout(r,1500*(k+1)))}}}
function decodeDraco(buf,ext){
 const d=new decoder.Decoder(),b=new decoder.DecoderBuffer();b.Init(new Int8Array(buf.buffer,buf.byteOffset,buf.byteLength),buf.byteLength)
 const mesh=new decoder.Mesh(),st=d.DecodeBufferToMesh(b,mesh);if(!st.ok())throw Error('draco '+st.error_msg())
 const nf=mesh.num_faces(),np=mesh.num_points(),out={count:np}
 const ia=new decoder.DracoUInt32Array(),idx=new Uint32Array(nf*3);for(let f=0;f<nf;f++){d.GetFaceFromMesh(mesh,f,ia);idx[f*3]=ia.GetValue(0);idx[f*3+1]=ia.GetValue(1);idx[f*3+2]=ia.GetValue(2)}decoder.destroy(ia);out.indices=idx
 for(let [name,id] of Object.entries(ext.attributes)){const att=d.GetAttributeByUniqueId(mesh,id),n=att.num_components(),fa=new decoder.DracoFloat32Array();d.GetAttributeFloatForAllPoints(mesh,att,fa);const arr=new Float32Array(np*n);for(let k=0;k<np*n;k++)arr[k]=fa.GetValue(k);decoder.destroy(fa);out[name]={arr,n}}
 decoder.destroy(mesh);decoder.destroy(b);decoder.destroy(d);return out}
function parseB3dm(b){
 const ftj=b.readUInt32LE(12),ftb=b.readUInt32LE(16),btj=b.readUInt32LE(20),btb=b.readUInt32LE(24)
 const ft=JSON.parse(b.slice(28,28+ftj).toString()),bt=btj?JSON.parse(b.slice(28+ftj+ftb,28+ftj+ftb+btj).toString()):{}
 const glb=b.slice(28+ftj+ftb+btj+btb),jl=glb.readUInt32LE(12),json=JSON.parse(glb.slice(20,20+jl).toString()),bin=glb.slice(28+jl)
 return {ft,bt,json,bin}}
function hash(s){let h=2166136261;for(let k=0;k<s.length;k++){h^=s.charCodeAt(k);h=Math.imul(h,16777619)}return (h>>>0)/4294967296}
function rast(cv,ax,az,bx,bz,cx,cz){const x0=Math.max(0,Math.floor((Math.min(ax,bx,cx)+320)/2)),x1=Math.min(319,Math.floor((Math.max(ax,bx,cx)+320)/2)),z0=Math.max(0,Math.floor((Math.min(az,bz,cz)+320)/2)),z1=Math.min(319,Math.floor((Math.max(az,bz,cz)+320)/2))
 const e=(px,pz,ux,uz,vx,vz)=>(vx-ux)*(pz-uz)-(vz-uz)*(px-ux)
 for(let a=x0;a<=x1;a++)for(let b=z0;b<=z1;b++){const px=a*2-319,pz=b*2-319,w0=e(px,pz,bx,bz,cx,cz),w1=e(px,pz,cx,cz,ax,az),w2=e(px,pz,ax,az,bx,bz);if((w0>=0&&w1>=0&&w2>=0)||(w0<=0&&w1<=0&&w2<=0))cv[b*320+a]=1}}
const view=(g,bin,i)=>{const v=g.bufferViews[i];return bin.slice(v.byteOffset||0,(v.byteOffset||0)+v.byteLength)}
// 1. arbre du tileset → feuilles de détail maximal qui touchent les cases demandées
const I=span(ri),J=span(rj),cells=new Map();for(let i of I)for(let j of J)cells.set(i+'_'+j,{i,j,meshes:[],images:[],cover:new Uint8Array(320*320),stats:{leaves:0,buildings:new Set(),tris:0}})
const leaves=[]
for(const url of tilesetUrl.split(',')){const ts=JSON.parse((await get(url)).toString()),base=url.replace(/[^/]*$/,'');(function walk(n){if(n.content&&(n.geometricError===0||!n.children||!n.children.length))leaves.push({...n,base});for(let c of n.children||[])walk(c)})(ts.root)}
const deg=r=>r*180/Math.PI
const want=leaves.filter(n=>{let [w,s,e,no]=n.boundingVolume.region,[x0,z1]=world(deg(w),deg(s)),[x1,z0]=world(deg(e),deg(no));return I.some(i=>J.some(j=>x1>=600*i-300-PAD&&x0<=600*i+300+PAD&&z1>=600*j-300-PAD&&z0<=600*j+300+PAD))})
console.log(leaves.length+' feuilles, '+want.length+' utiles')
let done=0
for(const leaf of want){
 const uri0=leaf.content.uri||leaf.content.url,uri=leaf.base.split('/').slice(-3,-2)[0].slice(0,24)+'/'+uri0,b=await get(leaf.base+uri0),{ft,bt,json:g,bin}=parseB3dm(b)
 const rtc=(ft.RTC_CENTER)||(g.extensions&&g.extensions.CESIUM_RTC&&g.extensions.CESIUM_RTC.center)||[0,0,0]
 const ids=bt.gml_id||bt['gml_id']||[],names=bt['gml:name']||bt.name||[]
 // texture de la feuille (une ou plusieurs)
 const imgs=[];for(let k=0;k<(g.images||[]).length;k++){const im=g.images[k];imgs.push(view(g,bin,im.bufferView))}
 for(const mesh of g.meshes)for(const pr of mesh.primitives){
  const ext=pr.extensions&&pr.extensions.KHR_draco_mesh_compression;if(!ext)continue
  const dec=decodeDraco(view(g,bin,ext.bufferView),ext),P=dec.POSITION.arr,N=dec.NORMAL&&dec.NORMAL.arr,T=dec.TEXCOORD_0&&dec.TEXCOORD_0.arr,B=dec._BATCHID&&dec._BATCHID.arr
  const mat=g.materials[pr.material]||{},texIdx=mat.pbrMetallicRoughness&&mat.pbrMetallicRoughness.baseColorTexture?g.textures[mat.pbrMetallicRoughness.baseColorTexture.index]:null
  const src=texIdx?(texIdx.extensions&&texIdx.extensions.EXT_texture_webp?texIdx.extensions.EXT_texture_webp.source:texIdx.source):null
  const base=mat.pbrMetallicRoughness&&mat.pbrMetallicRoughness.baseColorFactor||[1,1,1,1]
  // sommets → lon/lat/hauteur → repère du jeu ; base de chaque bâtiment ramenée au sol plat du jeu
  const n=dec.count,G=new Float64Array(n*3),minH=new Map(),maxH=new Map()
  for(let k=0;k<n;k++){const x=P[k*3],y=P[k*3+1],z=P[k*3+2],[lon,lat,h]=ecefToGeo(rtc[0]+x,rtc[1]-z,rtc[2]+y),[wx,wz]=world(lon,lat);G[k*3]=wx;G[k*3+1]=h;G[k*3+2]=wz;const id=B?B[k]:0;minH.set(id,Math.min(minH.get(id)??Infinity,h));maxH.set(id,Math.max(maxH.get(id)??-Infinity,h))}
  // normales : même rotation que les positions (y-up glTF → ECEF), puis repère local est/haut/sud au point
  const lon0=Math.atan2(rtc[1],rtc[0]),lat0=Math.atan2(rtc[2],Math.hypot(rtc[0],rtc[1]))
  const E=[-Math.sin(lon0),Math.cos(lon0),0],U=[Math.cos(lat0)*Math.cos(lon0),Math.cos(lat0)*Math.sin(lon0),Math.sin(lat0)],Nn=[-Math.sin(lat0)*Math.cos(lon0),-Math.sin(lat0)*Math.sin(lon0),Math.cos(lat0)]
  // triangles répartis dans la case de leur bâtiment (centre du bâtiment)
  const cen=new Map();for(let k=0;k<n;k++){const id=B?B[k]:0,c=cen.get(id)||[0,0,0];c[0]+=G[k*3];c[1]+=G[k*3+2];c[2]++;cen.set(id,c)}
  const per=new Map()
  for(let t=0;t<dec.indices.length;t+=3){const a=dec.indices[t],id=B?B[a]:0,c=cen.get(id),[ti,tj]=tileOf(c[0]/c[2],c[1]/c[2]),key=ti+'_'+tj;if(!cells.has(key))continue;if(!per.has(key))per.set(key,[]);per.get(key).push(t)}
  for(const [key,tris] of per){
   const cell=cells.get(key),ox=600*cell.i,oz=600*cell.j,map=new Map(),pos=[],nor=[],uv=[],uv2=[],idx=[]
   for(const t of tris)for(let q=0;q<3;q++){const v=dec.indices[t+q];let m=map.get(v);if(m==null){m=map.size;map.set(v,m);const id=B?B[v]:0
     pos.push(G[v*3]-ox,G[v*3+1]-minH.get(id)-.05,G[v*3+2]-oz)
     if(N){const nx=N[v*3],ny=-N[v*3+2],nz=N[v*3+1],e=nx*E[0]+ny*E[1]+nz*E[2],u=nx*U[0]+ny*U[1]+nz*U[2],no=nx*Nn[0]+ny*Nn[1]+nz*Nn[2];nor.push(e,u,-no)}else nor.push(0,1,0)
     if(T)uv.push(T[v*2],T[v*2+1]);else uv.push(0,0)
     uv2.push(hash(ids[id]||uri+'#'+id),maxH.get(id)-minH.get(id))
     cell.stats.buildings.add(ids[id]||uri+'#'+id)}idx.push(m)}
   let imgKey=src!=null?uri+'#'+src:null,ii=-1
   if(imgKey){ii=cell.images.findIndex(x=>x.key==imgKey);if(ii<0){ii=cell.images.length;cell.images.push({key:imgKey,data:imgs[g.images.indexOf(g.images[src])]||imgs[src]})}}
   // emprise au sol (grille 2 m) : faces horizontales projetées
   for(let q=0;q<idx.length;q+=3){const A=idx[q]*3,Bq=idx[q+1]*3,C=idx[q+2]*3;if(Math.abs(nor[A+1])<.5)continue;rast(cell.cover,pos[A],pos[A+2],pos[Bq],pos[Bq+2],pos[C],pos[C+2])}
   cell.meshes.push({uv2:new Float32Array(uv2),pos:new Float32Array(pos),nor:new Float32Array(nor),uv:new Float32Array(uv),idx:new Uint32Array(idx),image:ii,color:base});cell.stats.tris+=idx.length/3}}
 for(const c of cells.values())c.stats.leaves++
 if(++done%10==0)console.log(done+'/'+want.length)}
function pack(a){const o=new Uint8Array(a.length>>3);for(let k=0;k<a.length;k++)if(a[k])o[k>>3]|=1<<(k&7);return o}
// 2. écriture : un GLB par case
fs.mkdirSync(outDir,{recursive:true})
for(const c of cells.values()){
 if(!c.meshes.length){console.log(c.i+','+c.j+' : aucun bâtiment PLATEAU');continue}
 const json={asset:{version:'2.0',generator:'Shareaza PLATEAU',copyright:'3D都市モデル（Project PLATEAU）国土交通省 · CC BY 4.0',extras:{tile:[c.i,c.j],dataset:label,cover:{cell:2,origin:-320,n:320,bits:Buffer.from(pack(c.cover)).toString('base64')},source:tilesetUrl,buildings:c.stats.buildings.size,triangles:c.stats.tris}},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],accessors:[],bufferViews:[],materials:[],textures:[],images:[],samplers:[{magFilter:9729,minFilter:9987}]}
 const chunks=[];let size=0
 const add=(buf,target)=>{const b=Buffer.from(buf.buffer,buf.byteOffset,buf.byteLength);const v={buffer:0,byteOffset:size,byteLength:b.length};if(target)v.target=target;json.bufferViews.push(v);chunks.push(b);size+=b.length;const p=(4-size%4)%4;if(p){chunks.push(Buffer.alloc(p));size+=p}return json.bufferViews.length-1}
 for(const im of c.images){let jpg=await sharp(im.data).resize(TEX,TEX,{fit:'inside',withoutEnlargement:true}).jpeg({quality:82}).toBuffer();json.images.push({bufferView:add(jpg),mimeType:'image/jpeg'});json.textures.push({source:json.images.length-1,sampler:0})}
 json.materials.push({name:'sans texture',pbrMetallicRoughness:{baseColorFactor:[.75,.72,.74,1],metallicFactor:0,roughnessFactor:1}})
 for(let t=0;t<json.textures.length;t++)json.materials.push({name:'tex'+t,pbrMetallicRoughness:{baseColorTexture:{index:t},metallicFactor:0,roughnessFactor:1}})
 // regroupement par texture : un maillage par image
 const groups=new Map();for(const m of c.meshes){const k=m.image;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(m)}
 for(const [img,ms] of groups){
  let nv=ms.reduce((s,m)=>s+m.pos.length/3,0),ni=ms.reduce((s,m)=>s+m.idx.length,0),P=new Float32Array(nv*3),Nr=new Float32Array(nv*3),T=new Float32Array(nv*2),T2=new Float32Array(nv*2),X=new Uint32Array(ni),o=0,oi=0
  for(const m of ms){P.set(m.pos,o*3);Nr.set(m.nor,o*3);T.set(m.uv,o*2);T2.set(m.uv2,o*2);for(let k=0;k<m.idx.length;k++)X[oi+k]=m.idx[k]+o;o+=m.pos.length/3;oi+=m.idx.length}
  const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(let k=0;k<nv;k++)for(let q=0;q<3;q++){mn[q]=Math.min(mn[q],P[k*3+q]);mx[q]=Math.max(mx[q],P[k*3+q])}
  const acc=(bv,type,count,ct=5126,ex={})=>json.accessors.push({bufferView:bv,componentType:ct,count,type,...ex})-1
  const prim={attributes:{POSITION:acc(add(P,34962),'VEC3',nv,5126,{min:mn,max:mx}),NORMAL:acc(add(Nr,34962),'VEC3',nv),TEXCOORD_0:acc(add(T,34962),'VEC2',nv),TEXCOORD_1:acc(add(T2,34962),'VEC2',nv)},indices:acc(add(X,34963),'SCALAR',ni,5125),material:img<0?0:img+1}
  json.meshes.push({primitives:[prim]});json.nodes.push({mesh:json.meshes.length-1,name:label+' '+c.i+'_'+c.j+' '+(img<0?'couleur':'tex'+img)});json.scenes[0].nodes.push(json.nodes.length-1)}
 json.buffers=[{byteLength:size}]
 let js=Buffer.from(JSON.stringify(json));const jp=(4-js.length%4)%4;js=Buffer.concat([js,Buffer.alloc(jp,32)])
 const head=Buffer.alloc(12);head.writeUInt32LE(0x46546c67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(12+8+js.length+8+size,8)
 const h1=Buffer.alloc(8);h1.writeUInt32LE(js.length,0);h1.writeUInt32LE(0x4e4f534a,4);const h2=Buffer.alloc(8);h2.writeUInt32LE(size,0);h2.writeUInt32LE(0x004e4942,4)
 fs.writeFileSync(path.join(outDir,label+'_'+c.i+'_'+c.j+'.json'),JSON.stringify(json.asset.extras))
 const file=path.join(outDir,label+'_'+c.i+'_'+c.j+'.glb');fs.writeFileSync(file,Buffer.concat([head,h1,js,h2,...chunks]))
 console.log(c.i+','+c.j+' : '+c.stats.buildings.size+' bâtiments, '+c.stats.tris+' triangles, '+c.images.length+' textures, '+(fs.statSync(file).size/1e6).toFixed(1)+' Mo')}
