/* ===== PLATEAU : vrais bâtiments 3D de Shibuya (MLIT, CC BY 4.0) + passe anime ===== */
const PL={tiles:new Map(),fac:null,on:true,white:null,aniso:gl.getExtension('EXT_texture_filter_anisotropic'),drawn:0,tris:0}
const bVert=`#version 300 es
layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
layout(location=2) in vec2 uv;
layout(location=3) in vec2 info;
uniform vec3 eye;
uniform vec4 obj,view;
uniform float aspect,mirror;
out vec3 world,nor;
out vec2 st,inf;
void main(){
 st=uv;inf=info;nor=n;
 world=vec3(obj.x+p.x,p.y,obj.y+p.z);
 vec3 d=world*vec3(1.,mirror,1.)-eye;
 float x=d.x*view.x+d.z*view.y,z=d.x*view.y-d.z*view.x;
 float depth=z*view.z-d.y*view.w;
 gl_Position=vec4(x*2.08/aspect,(d.y*view.z+z*view.w)*2.08,depth*1.00028-.10003,depth);
}`
const bFrag=`#version 300 es
precision highp float;
in vec3 world,nor;
in vec2 st,inf;
uniform sampler2D photo,fac;
uniform vec3 eye;
uniform float ptex;
out vec4 color;
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 poster(vec3 c){float l=dot(c,vec3(.3,.59,.11)),s=l*4.,q=(floor(s)+smoothstep(.3,.7,fract(s)))/4.;return mix(vec3(q),c/max(l,.03)*q,1.2);}
void main(){
 vec3 N=normalize(nor);
 vec3 ph=ptex>0.?texture(photo,st).rgb:vec3(.7,.68,.72);
 vec3 avg=ptex>0.?textureLod(photo,st,4.5).rgb:ph;
 float H=inf.y,hs=inf.x,y=world.y;
 vec2 t=normalize(vec2(N.z,-N.x)+1e-5);
 float u=dot(world.xz,t)/7.6;
 vec2 du=vec2(dFdx(u),dFdy(u)),dy=vec2(dFdx(y),dFdy(y));
 vec3 L=normalize(vec3(-.72,.45,.3));
 float lam=dot(N,L),lit=smoothstep(-.03,.07,lam)*.6+smoothstep(.42,.52,lam)*.4;
 vec3 shade=mix(vec3(.58,.6,.82),vec3(1.07,.97,.88),lit),c;
 bool wall=abs(N.y)<.4;
 if(wall&&H<36.&&y<H-.7){
  float k=hs<.13?1.:hs<.43?0.:hs<.72?2.:3.,sv;vec2 cell=vec2(mod(k,2.),floor(k/2.))*.5;float cv;
  if(y<3.9){cv=.5+(3.9-y)/3.9*.5;sv=-.5/3.9;}
  else{float f=(y-3.9)/3.1,band=mod(floor(f)+floor(hs*13.),2.);cv=band*.25+(1.-fract(f))*.25;sv=-.25/3.1;
   float k2=floor(fract(hs*7.)*4.);cell=vec2(mod(k2,2.),floor(k2/2.))*.5;}
  vec2 fuv=cell+vec2(fract(u)*.96+.02,cv)*.5;
  vec3 f=textureGrad(fac,fuv,vec2(du.x,dy.x*sv)*.5,vec2(du.y,dy.y*sv)*.5).rgb;
  float la=dot(avg,vec3(.3,.59,.11));vec3 tint=mix(vec3(1.),avg/max(la,.05)*.85,.4);
  c=y<3.9?f*mix(.92,1.08,lit):f*tint*shade;
 }else{
  c=poster(ph);
  if(wall){
   // tour : façade de bureaux dessinée (allèges, meneaux, fenêtres éclairées), teinte réelle de la photo
   float bw=1.5+floor(hs*3.)*.3,fh=3.9;
   vec2 w=vec2(u*7.6/bw,(y-4.6)/fh),cw=floor(w),fw=fract(w);
   vec2 aw=fwidth(w);
   float gx=smoothstep(.1-aw.x,.1+aw.x,fw.x),gy=smoothstep(.3-aw.y,.3+aw.y,fw.y)*(1.-smoothstep(.96-aw.y,.96+aw.y,fw.y));
   float la=dot(avg,vec3(.3,.59,.11));vec3 body=mix(vec3(la),avg,1.3)*.95+.05;
   float r=h1(cw+hs*91.),on=step(.6,r)*step(4.6,y);
   vec3 glass=mix(vec3(.2,.24,.36),vec3(.42,.42,.58),fract(r*7.)*.5+.25*fw.y);
   glass=mix(glass,mix(vec3(1.,.78,.46),vec3(.95,.92,.8),fract(r*13.))*(.85+.15*fw.y),on);
   vec3 office=mix(body,glass,gx*gy);
   if(y<4.6)office=mix(body*.8,vec3(1.,.86,.6),smoothstep(.6,.7,fract(u*7.6/3.))*step(.4,y)*step(y,3.6));
   c=mix(office,c,.22)*mix(shade,vec3(1.),on*gx*gy*.85);
   if(y>H-.7)c=body*.6;
  }else c*=vec3(.86,.84,.95);
 }
 float dist=length(world-eye),fog=1.-exp(-dist*.0042);
 vec3 haze=mix(vec3(.99,.625,.495),vec3(.43,.43,.63),smoothstep(.01,.36,(world.y-eye.y)/dist));
 color=vec4(mix(c,haze,fog*.87),1.);
}`
const pVert=`#version 300 es
void main(){vec2 v=vec2(gl_VertexID==1?4.:-1.,gl_VertexID==2?4.:-1.);gl_Position=vec4(v,0.,1.);}`
const pFrag=`#version 300 es
precision highp float;
uniform sampler2D col,dep;
uniform vec2 px;
uniform float ink;
out vec4 color;
float W(vec2 uv){return 1.00028-(texture(dep,uv).r*2.-1.);}
void main(){
 vec2 uv=gl_FragCoord.xy*px;
 vec3 c=texture(col,uv).rgb;
 float w0=W(uv),wl=W(uv-vec2(px.x,0.)),wr=W(uv+vec2(px.x,0.)),wb=W(uv-vec2(0.,px.y)),wt=W(uv+vec2(0.,px.y));
 float lap=(abs(wl+wr-2.*w0)+abs(wb+wt-2.*w0))/max(w0,1e-6);
 float L=.10003/max(w0,1e-6),fade=1.-smoothstep(90.,260.,L);
 float line=smoothstep(.012,.045,lap)*fade*ink;
 c=mix(c,vec3(.16,.11,.12),line*.82);
 color=vec4(c,1.);
}`
const bprog=program(bVert,bFrag),pprog=program(pVert,pFrag),BU={},PU={}
for(let k of ['eye','view','obj','mirror','aspect','photo','fac','ptex'])BU[k]=gl.getUniformLocation(bprog,k)
for(let k of ['col','dep','px','ink'])PU[k]=gl.getUniformLocation(pprog,k)
function plTex(src,mip=true){let t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src)
 for(let d of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,d,gl.CLAMP_TO_EDGE)
 if(mip){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);if(PL.aniso)gl.texParameterf(gl.TEXTURE_2D,PL.aniso.TEXTURE_MAX_ANISOTROPY_EXT,8)}
 else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
 return t}
{let fi=new Image();fi.onload=()=>{gl.activeTexture(gl.TEXTURE2);PL.fac=plTex(fi);gl.activeTexture(gl.TEXTURE0)};fi.src=document.getElementById('facades').src}
function plParse(buf){const dv=new DataView(buf),jl=dv.getUint32(12,true),json=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,jl)));return {json,bin:20+jl+8}}
async function plLoad(t){
 const k=tkey(t.i,t.j);if(PL.tiles.has(k)||!PL.on)return
 const rec={state:'loading',meshes:[],tex:[],i:t.i,j:t.j};PL.tiles.set(k,rec);GEO.statusDirty=true
 try{
  let buf
  if(GEO.sources.plateauEmbedded[k]&&GEO.sources.plateauEmbedded[k].glb)buf=await GEO.sources.plateauEmbedded[k].glb()
  else{if(!GEO.sources.plateau)throw Error('aucune source');let r=await geoFetch(GEO.sources.plateau+'bldg_'+k+'.glb',90000);if(!r.ok)throw Error('HTTP '+r.status);buf=await r.arrayBuffer()}
  if(PL.tiles.get(k)!==rec)return
  const {json,bin}=plParse(buf),bv=i=>{let v=json.bufferViews[i];return new Uint8Array(buf,bin+(v.byteOffset||0),v.byteLength)}
  for(const im of json.images||[]){const bmp=await createImageBitmap(new Blob([bv(im.bufferView)],{type:im.mimeType}));if(PL.tiles.get(k)!==rec)return;gl.activeTexture(gl.TEXTURE3);rec.tex.push(plTex(bmp));bmp.close&&bmp.close()}
  gl.activeTexture(gl.TEXTURE0)
  for(const m of json.meshes){const pr=m.primitives[0],A=pr.attributes,vao=gl.createVertexArray(),bufs=[];gl.bindVertexArray(vao)
   ;[A.POSITION,A.NORMAL,A.TEXCOORD_0,A.TEXCOORD_1].forEach((ai,loc)=>{if(ai==null)return;const a=json.accessors[ai],b=gl.createBuffer();bufs.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,bv(a.bufferView),gl.STATIC_DRAW);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,a.type=='VEC3'?3:2,gl.FLOAT,false,0,0)})
   const ia=json.accessors[pr.indices],ib=gl.createBuffer();bufs.push(ib);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,bv(ia.bufferView),gl.STATIC_DRAW)
   gl.bindVertexArray(null)
   const pa=json.accessors[A.POSITION],mn=pa.min,mx=pa.max,mat=json.materials[pr.material]||{},ti=mat.pbrMetallicRoughness&&mat.pbrMetallicRoughness.baseColorTexture
   rec.meshes.push({vao,bufs,count:ia.count,tex:ti?ti.index:-1,cx:(mn[0]+mx[0])/2,cz:(mn[2]+mx[2])/2,r:Math.hypot(mx[0]-mn[0],mx[2]-mn[2])/2})}
  rec.state='ready';rec.info=json.asset.extras||{};PL.tris+=rec.info.triangles||0
 }catch(e){if(PL.tiles.get(k)===rec){rec.state='missing';rec.error=e.message}}
 GEO.statusDirty=true}
function plFree(t){const k=tkey(t.i,t.j),rec=PL.tiles.get(k);if(!rec)return;PL.tiles.delete(k)
 for(const m of rec.meshes){gl.deleteVertexArray(m.vao);for(const b of m.bufs)gl.deleteBuffer(b)}for(const x of rec.tex)gl.deleteTexture(x);if(rec.info)PL.tris-=rec.info.triangles||0}
function drawPlateau(sign,eye){
 if(!PL.fac)return
 gl.useProgram(bprog);PL.drawn=0
 gl.uniform3f(BU.eye,eye[0],eye[1],eye[2]);gl.uniform4f(BU.view,cos(yaw),sin(yaw),cos(pitch),sin(pitch));gl.uniform1f(BU.aspect,w/h);gl.uniform1f(BU.mirror,sign)
 gl.uniform1i(BU.fac,2);gl.uniform1i(BU.photo,3);gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,PL.fac);gl.activeTexture(gl.TEXTURE3)
 for(const rec of PL.tiles.values()){if(rec.state!='ready')continue
  const ox=600*rec.i,oz=600*rec.j;gl.uniform4f(BU.obj,ox,oz,1,0)
  for(const m of rec.meshes){const x=ox+m.cx-px,z=oz+m.cz-pz,d=Math.hypot(x,z)-m.r
   if(d>520||sign<0&&d>140||x*sin(yaw)-z*cos(yaw)< -m.r-10)continue
   gl.bindTexture(gl.TEXTURE_2D,m.tex>=0?rec.tex[m.tex]:PL.fac);gl.uniform1f(BU.ptex,m.tex>=0?1:0)
   gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_INT,0);PL.drawn++}}
 // bâtiments OSM hors PLATEAU : mêmes façades peintes
 gl.uniform1f(BU.ptex,0);gl.bindTexture(gl.TEXTURE_2D,PL.fac);PL.pvao=PL.pvao||gl.createVertexArray();gl.bindVertexArray(PL.pvao)
 for(let t of GEO.tiles.values()){if(t.state!='ready')continue
  const ox=600*t.i,oz=600*t.j;gl.uniform4f(BU.obj,ox,oz,1,0)
  for(let p of t.parts){if(p.kind!='paint'||!p.buf)continue
   const x=ox+p.cx-px,z=oz+p.cz-pz,d=Math.hypot(x,z)-p.r
   if(d>520||sign<0&&d>140||x*sin(yaw)-z*cos(yaw)< -p.r-10)continue
   gl.bindBuffer(gl.ARRAY_BUFFER,p.buf)
   for(let [loc,n,o] of [[0,3,0],[1,3,12],[2,2,24],[3,2,32]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,40,o)}
   gl.drawArrays(gl.TRIANGLES,0,p.data.length/10);PL.drawn++}}
 gl.bindVertexArray(null);gl.activeTexture(gl.TEXTURE0);gl.useProgram(prog)}
/* Passe finale : contours fins (discontinuités de profondeur), rendu multi-échantillonné */
const POST={ok:true,ink:1}
function postResize(){
 const P=POST,samples=Math.min(4,gl.getParameter(gl.MAX_SAMPLES)||0)
 for(const k of ['msFb','rsFb'])if(P[k])gl.deleteFramebuffer(P[k]);for(const k of ['msCol','msDep'])if(P[k])gl.deleteRenderbuffer(P[k]);for(const k of ['col','dep'])if(P[k])gl.deleteTexture(P[k])
 P.msFb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,P.msFb)
 P.msCol=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,P.msCol);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,gl.RGBA8,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,P.msCol)
 P.msDep=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,P.msDep);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,gl.DEPTH_COMPONENT32F,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,P.msDep)
 let ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)==gl.FRAMEBUFFER_COMPLETE
 P.rsFb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,P.rsFb);gl.activeTexture(gl.TEXTURE4)
 P.col=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,P.col);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,P.col,0)
 P.dep=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,P.dep);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT32F,w,h);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,P.dep,0)
 ok=ok&&gl.checkFramebufferStatus(gl.FRAMEBUFFER)==gl.FRAMEBUFFER_COMPLETE
 P.ok=ok;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0)}
function postTarget(){return POST.ok&&real?POST.msFb:null}
function postFinish(){
 if(!POST.ok||!real)return
 gl.bindFramebuffer(gl.READ_FRAMEBUFFER,POST.msFb);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,POST.rsFb)
 gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST)
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);gl.useProgram(pprog)
 gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,POST.col);gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,POST.dep)
 gl.uniform1i(PU.col,4);gl.uniform1i(PU.dep,5);gl.uniform2f(PU.px,1/w,1/h);gl.uniform1f(PU.ink,POST.ink)
 gl.drawArrays(gl.TRIANGLES,0,3);gl.activeTexture(gl.TEXTURE0);gl.enable(gl.DEPTH_TEST);gl.useProgram(prog)
 if(!POST.checked){POST.checked=true;if(gl.getError()!=gl.NO_ERROR){POST.ok=false;console.warn('Passe de contours désactivée')}}}
GEO.hooks.added=t=>plLoad(t)
GEO.hooks.removed=t=>plFree(t)
