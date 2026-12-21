/* ===== Passants : personnages Quaternius (CC0) skinnés sur GPU, vraie marche, couleurs des planches =====
   Remplacent les passants en blocs de la V2. Sept silhouettes (costume, chemise, manches longues, tenue décontractée,
   robe, veste, débardeur), cycle de marche cuit en 24 images, cadence calée sur la distance parcourue (pas de glissade). */
const CROWD={ok:false,chars:[],drawn:0,FR:24,
 // vêtements des passants des planches : costumes sombres, chemises claires, imperméables beiges, jupes grises, pulls
 cloth:[[.18,.2,.26],[.12,.13,.16],[.9,.88,.84],[.78,.7,.56],[.42,.44,.5],[.55,.22,.2],[.3,.36,.46],[.62,.58,.54],[.24,.3,.24],[.85,.78,.7]],
 bottoms:[[.14,.15,.2],[.22,.22,.25],[.1,.1,.12],[.5,.46,.4],[.32,.34,.4],[.2,.18,.17]],
 hair:[[.08,.07,.07],[.14,.1,.08],[.22,.16,.11],[.1,.09,.1]]}
const crVert=`#version 300 es
layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
layout(location=2) in uvec4 jo;
layout(location=3) in vec4 we;
layout(location=4) in uint ma;
layout(location=5) in vec3 sn;
uniform vec4 bones[93];
uniform vec3 pal[10];
uniform vec3 eye;
uniform vec4 obj,view;
uniform float aspect,mirror,ink;
out vec3 world,nor,col;
mat4 B(uint i){int k=int(i)*3;return mat4(bones[k].x,bones[k+1].x,bones[k+2].x,0.,bones[k].y,bones[k+1].y,bones[k+2].y,0.,bones[k].z,bones[k+1].z,bones[k+2].z,0.,bones[k].w,bones[k+1].w,bones[k+2].w,1.);}
void main(){
 mat4 m=B(jo.x)*we.x+B(jo.y)*we.y+B(jo.z)*we.z+B(jo.w)*we.w;
 vec3 q=(m*vec4(p,1.)).xyz,nn=mat3(m)*n,ns=mat3(m)*sn;
 col=pal[min(ma,9u)];
 nor=vec3(nn.x*obj.z+nn.z*obj.w,nn.y,nn.z*obj.z-nn.x*obj.w);
 world=vec3(obj.x+q.x*obj.z+q.z*obj.w,q.y,obj.y+q.z*obj.z-q.x*obj.w);
 // trait d'encre : coque gonflée le long de la normale, épaisseur presque constante à l'écran
 if(ink>0.){float dd=length(world-eye);vec3 s2=vec3(ns.x*obj.z+ns.z*obj.w,ns.y,ns.z*obj.z-ns.x*obj.w);world+=normalize(s2)*ink*(.005+dd*.0009);}
 vec3 d=world*vec3(1.,mirror,1.)-eye;
 float x=d.x*view.x+d.z*view.y,z=d.x*view.y-d.z*view.x;
 float depth=z*view.z-d.y*view.w;
 gl_Position=vec4(x*2.08/aspect,(d.y*view.z+z*view.w)*2.08,depth*1.00028-.10003,depth);
}`
const crFrag=`#version 300 es
precision highp float;
in vec3 world,nor,col;
uniform vec3 eye;
uniform float ink;
out vec4 color;
void main(){
 float dist=length(world-eye),fog=1.-exp(-dist*.0042);
 vec3 haze=mix(vec3(.99,.625,.495),vec3(.43,.43,.63),smoothstep(.01,.36,(world.y-eye.y)/dist));
 if(ink>0.){color=vec4(mix(vec3(.11,.075,.08),haze,fog*.87),1.);return;}
 vec3 N=normalize(nor),L=normalize(vec3(-.72,.45,.3));
 float lam=dot(N,L),lit=smoothstep(-.05,.05,lam)*.62+smoothstep(.45,.55,lam)*.38;
 vec3 c=col*mix(vec3(.62,.64,.84),vec3(1.06,.98,.9),lit);
 c+=vec3(.18,.1,.06)*pow(1.-max(0.,dot(N,normalize(eye-world))),3.)*.6;   // liseré chaud du crépuscule
 color=vec4(mix(c,haze,fog*.87),1.);
}`
const crprog=program(crVert,crFrag),CRU={}
for(let k of ['bones','pal','eye','view','obj','mirror','aspect','ink'])CRU[k]=gl.getUniformLocation(crprog,k)
async function crowdInit(){
 try{
  const s=document.getElementById('crowd-data');if(!s)return
  const d=JSON.parse(s.textContent)
  for(const c of d.chars){
   const bin=Uint8Array.from(atob(c.data),ch=>ch.charCodeAt(0))
   const buf=await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
   const n=c.n,ni=c.ni,F=d.frames*c.nb*12;let o=0
   const take=(T,len,size)=>{const a=new T(buf,o,len);o+=len*size;return a}
   const pos=take(Float32Array,n*3,4),nor=take(Int8Array,n*4,1),jo=take(Uint8Array,n*4,1),we=take(Uint8Array,n*4,1),ma=take(Uint8Array,n,1)
   const idx=new Uint16Array(buf.slice(o,o+ni*2));o+=ni*2
   const walk=new Float32Array(buf.slice(o,o+F*4));o+=F*4
   const vao=gl.createVertexArray();gl.bindVertexArray(vao)
   const vb=(loc,arr,size,type,norm,int)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,arr,gl.STATIC_DRAW);gl.enableVertexAttribArray(loc);int?gl.vertexAttribIPointer(loc,size,type,0,0):gl.vertexAttribPointer(loc,size,type,norm,0,0)}
   // normales lissées (sommets confondus) pour un trait d'encre sans trous aux coutures
   const sm=new Float32Array(n*3),key=new Map()
   for(let i=0;i<n;i++){const k=Math.round(pos[i*3]*2000)+','+Math.round(pos[i*3+1]*2000)+','+Math.round(pos[i*3+2]*2000);let g=key.get(k);if(!g){g=[];key.set(k,g)}g.push(i)}
   for(const g of key.values()){let x=0,y=0,z=0;for(const i of g){x+=nor[i*4];y+=nor[i*4+1];z+=nor[i*4+2]}const l=Math.hypot(x,y,z)||1;for(const i of g)sm.set([x/l,y/l,z/l],i*3)}
   vb(5,sm,3,gl.FLOAT,false)
   vb(0,pos,3,gl.FLOAT,false);vb(1,nor,4,gl.BYTE,true);vb(2,jo,4,gl.UNSIGNED_BYTE,false,true);vb(3,we,4,gl.UNSIGNED_BYTE,true);vb(4,ma,1,gl.UNSIGNED_BYTE,false,true)
   const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);gl.bindVertexArray(null)
   // rôle de chaque matériau : peau, yeux, cheveux, ou vêtement (repeint selon le passant)
   const roles=c.mats.map(([name])=>/skin/i.test(name)?'skin':/eye/i.test(name)?'eye':/hair|brow/i.test(name)?'hair':/detail|tie|sock/i.test(name)?'keep':'cloth')
   CROWD.chars.push({vao,ni,nb:c.nb,stride:c.stride,walk,mats:c.mats,roles,female:c.name.startsWith('qw')})}
  CROWD.bones=new Float32Array(93*4);CROWD.pal=new Float32Array(30);CROWD.ok=CROWD.chars.length>0
 }catch(e){console.warn('Passants indisponibles',e)}}
crowdInit()
function crowdPalette(ch,v){
 let s=v>>>0;const r=()=>(s=(Math.imul(s,1103515245)+12345)>>>0)/4294967296
 const P=CROWD.pal,cl=CROWD.cloth,top=cl[(r()*cl.length)|0],bottom=CROWD.bottoms[(r()*CROWD.bottoms.length)|0],hair=CROWD.hair[(r()*CROWD.hair.length)|0]
 let k=0
 ch.mats.forEach(([name,base],i)=>{if(i>9)return;let c=base;const role=ch.roles[i]
  if(role=='cloth')c=/shoe/i.test(name)?[.1,.08,.08]:/pant|skirt/i.test(name)?bottom:top
  else if(role=='hair')c=hair
  else if(role=='skin')c=[1.,.8,.66].map((x,j)=>x*(.9+.1*r()))
  else if(role=='eye')c=[.06,.05,.06]
  P.set(c,i*3)})}
function drawCrowd(all,sign,eye){
 if(!CROWD.ok)return
 gl.useProgram(crprog);CROWD.drawn=0
 gl.uniform3f(CRU.eye,eye[0],eye[1],eye[2]);gl.uniform4f(CRU.view,cos(yaw),sin(yaw),cos(pitch),sin(pitch));gl.uniform1f(CRU.aspect,w/h);gl.uniform1f(CRU.mirror,sign)
 const FR=CROWD.FR,Bn=CROWD.bones
 for(const o of all){
  if(o[0]<cityCount+1||o[0]>cityCount+4)continue
  const [,x,z,a,v=0,dist=0]=o,dx=x-px,dz=z-pz,dd=Math.hypot(dx,dz)
  if(dd>70||sign<0&&dd>40||dx*sin(yaw)-dz*cos(yaw)< -3)continue
  const ch=CROWD.chars[(v>>>0)%CROWD.chars.length]
  let f=(dist/ch.stride%1+1)%1*FR,f0=Math.floor(f)%FR,f1=(f0+1)%FR,t=f-Math.floor(f)
  const W=ch.walk,nb=ch.nb,b0=f0*nb*12,b1=f1*nb*12
  for(let i=0;i<nb*12;i++)Bn[i]=W[b0+i]*(1-t)+W[b1+i]*t
  gl.uniform4fv(CRU.bones,Bn.subarray(0,nb*12))
  crowdPalette(ch,v);gl.uniform3fv(CRU.pal,CROWD.pal)
  gl.uniform4f(CRU.obj,x,z,cos(a),sin(a));gl.bindVertexArray(ch.vao)
  gl.uniform1f(CRU.ink,0);gl.drawElements(gl.TRIANGLES,ch.ni,gl.UNSIGNED_SHORT,0)
  if(dd<45){gl.enable(gl.CULL_FACE);gl.cullFace(sign<0?gl.BACK:gl.FRONT);gl.uniform1f(CRU.ink,1);gl.drawElements(gl.TRIANGLES,ch.ni,gl.UNSIGNED_SHORT,0);gl.disable(gl.CULL_FACE);gl.cullFace(gl.BACK)}
  CROWD.drawn++}
 gl.bindVertexArray(null);gl.useProgram(prog)}
