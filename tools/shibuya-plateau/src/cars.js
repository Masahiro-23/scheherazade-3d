/* ===== Voitures : taxi modélisé d'après la planche de Hakim (coque tirée des vues de côté et de dessus, peinture projetée) ===== */
const CARS={ok:false,vao:null,tex:null,ranges:null,n:0,drawn:0,
 // peinture : bleu nuit d'origine, jaune, vert de Tokyo, blanc (voiture particulière, sans lanternon)
 paints:[[0,0,0,0],[.98,.74,.16,1],[.20,.47,.36,1],[.9,.9,.88,1]],andon:[true,true,true,false],weights:[.42,.16,.14,.28]}
const cVert=`#version 300 es
layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
layout(location=2) in vec2 uv;
uniform vec3 eye;
uniform vec4 obj,view;
uniform float aspect,mirror,lift;
out vec3 world,nor;
out vec2 st;
void main(){
 st=uv;
 nor=vec3(n.x*obj.z+n.z*obj.w,n.y,n.z*obj.z-n.x*obj.w);
 world=vec3(obj.x+p.x*obj.z+p.z*obj.w,p.y+lift,obj.y+p.z*obj.z-p.x*obj.w);
 vec3 d=world*vec3(1.,mirror,1.)-eye;
 float x=d.x*view.x+d.z*view.y,z=d.x*view.y-d.z*view.x;
 float depth=z*view.z-d.y*view.w;
 gl_Position=vec4(x*2.08/aspect,(d.y*view.z+z*view.w)*2.08,depth*1.00028-.10003,depth);
}`
const cFrag=`#version 300 es
precision highp float;
in vec3 world,nor;
in vec2 st;
uniform sampler2D tex;
uniform vec3 eye;
uniform vec4 paint;
out vec4 color;
void main(){
 vec3 c=texture(tex,st).rgb,N=normalize(nor);
 float l=dot(c,vec3(.3,.59,.11));
 // carrosserie bleu nuit : teinte bleue, sombre ; repeinte en gardant reflets et ombres du dessin
 float body=smoothstep(.03,.09,c.b-c.r)*(1.-smoothstep(.32,.45,l))*paint.w;
 c=mix(c,paint.rgb*(.35+l*2.6),body);
 float glow=smoothstep(.72,.9,l)*step(c.b,c.r);       // phares, feux, lanternon : lumineux
 vec3 L=normalize(vec3(-.72,.45,.3));
 float lam=dot(N,L),lit=smoothstep(-.03,.07,lam)*.6+smoothstep(.42,.52,lam)*.4;
 vec3 shade=mix(vec3(.62,.64,.84),vec3(1.06,.98,.9),lit);
 c=mix(c*shade,c*1.25+vec3(.12,.08,.02),glow);
 // reflet du ciel de crépuscule sur le toit et le capot
 c+=vec3(.16,.09,.08)*smoothstep(.6,1.,N.y)*(1.-glow);
 float dist=length(world-eye),fog=1.-exp(-dist*.0042);
 vec3 haze=mix(vec3(.99,.625,.495),vec3(.43,.43,.63),smoothstep(.01,.36,(world.y-eye.y)/dist));
 color=vec4(mix(c,haze,fog*.87),1.);
}`
const cprog=program(cVert,cFrag),CU={}
for(let k of ['eye','view','obj','mirror','aspect','tex','paint','lift'])CU[k]=gl.getUniformLocation(cprog,k)
async function carsInit(){
 try{
  const s=document.getElementById('taxi-data');if(!s)return
  const d=JSON.parse(s.textContent),bin=Uint8Array.from(atob(d.data),c=>c.charCodeAt(0))
  const buf=await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const n=d.meta.n,pos=new Float32Array(buf,0,n*3),nor=new Int8Array(buf,n*12,n*4),uv=new Uint16Array(buf,n*16,n*2),idx=new Uint16Array(buf,n*20)
  const vao=gl.createVertexArray();gl.bindVertexArray(vao)
  for(const [loc,arr,size,type,norm] of [[0,pos,3,gl.FLOAT,false],[1,nor,4,gl.BYTE,true],[2,uv,2,gl.UNSIGNED_SHORT,true]]){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,arr,gl.STATIC_DRAW);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,type,norm,0,0)}
  const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);gl.bindVertexArray(null)
  const img=new Image();img.src='data:image/jpeg;base64,'+d.atlas;await img.decode()
  gl.activeTexture(gl.TEXTURE7);CARS.tex=plTex(img);gl.activeTexture(gl.TEXTURE0)
  Object.assign(CARS,{vao,ranges:d.meta.ranges,n,ok:true})
 }catch(e){console.warn('Taxi indisponible',e)}}
carsInit()
function drawCars(all,sign,eye){
 if(!CARS.ok)return
 gl.useProgram(cprog);CARS.drawn=0
 gl.uniform3f(CU.eye,eye[0],eye[1],eye[2]);gl.uniform4f(CU.view,cos(yaw),sin(yaw),cos(pitch),sin(pitch));gl.uniform1f(CU.aspect,w/h);gl.uniform1f(CU.mirror,sign)
 // voitures en contrebas (passerelle) : pas de reflet sur le tablier
 const lift=(typeof SCENE!='undefined'&&SCENE&&SCENE.meta.carlift)||0;if(lift&&sign<0){gl.useProgram(prog);return}
 gl.uniform1f(CU.lift,lift)
 gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,CARS.tex);gl.uniform1i(CU.tex,7);gl.bindVertexArray(CARS.vao)
 const R=CARS.ranges
 for(const o of all){if(o[0]!=cityCount+5)continue
  const [,x,z,a,v=0]=o,dx=x-px,dz=z-pz;if(sign<0&&Math.hypot(dx,dz)>60||dx*sin(yaw)-dz*cos(yaw)< -4)continue
  gl.uniform4f(CU.obj,x,z,cos(a),sin(a));gl.uniform4fv(CU.paint,CARS.paints[v])
  gl.drawElements(gl.TRIANGLES,R.body[1],gl.UNSIGNED_SHORT,R.body[0]*2);gl.drawElements(gl.TRIANGLES,R.mirrors[1],gl.UNSIGNED_SHORT,R.mirrors[0]*2)
  if(CARS.andon[v]){gl.uniform4f(CU.paint,0,0,0,0);gl.drawElements(gl.TRIANGLES,R.andon[1],gl.UNSIGNED_SHORT,R.andon[0]*2)}
  CARS.drawn++}
 gl.bindVertexArray(null);gl.activeTexture(gl.TEXTURE0);gl.useProgram(prog)}
