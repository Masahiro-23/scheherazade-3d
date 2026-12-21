/* ===== Carrefour de la planche : scène 3D modelée d'après l'image de Hakim =====
 Volumes (chaussée, trottoirs, îlots, passerelle, escaliers, poteaux, panneaux) placés en mètres d'après l'image ;
 leurs textures sont l'image elle-même projetée depuis la caméra de référence (héros, voitures, passants et poteaux
 effacés puis refaits en 3D). Les faces que l'image ne montre pas reprennent l'atlas « quatre façades au crépuscule ». */
// ?lieu=carrefour : passage piéton de la planche ; ?lieu=ramens : rue des ramens (même chaîne de fabrication)
const LIEU=typeof location!='undefined'&&((location.search.match(/[?&]lieu=(carrefour|ramens|passerelle|gare)/)||[])[1]||null)
const SCENE_ON=!!LIEU
const SC={ok:false,groups:{},tex:{},meta:null,cars:[],t0:0,audit:{draws:0}}
const scVert=`#version 300 es
layout(location=0) in vec3 p;
layout(location=1) in vec2 uv;
layout(location=2) in vec2 uv2;
uniform vec3 eye;
uniform vec4 view;
uniform float aspect,zoom,lin;
out vec2 st,st2;
out vec3 world;
void main(){
 st=uv;st2=uv2;world=p;
 vec3 d=p-eye;
 float x=d.x*view.x+d.z*view.y,z=d.x*view.y-d.z*view.x;
 float depth=z*view.z-d.y*view.w;
 float zz=lin>.5?(depth/3000.-1.)*depth:depth*1.00028-.10003;
 gl_Position=vec4(x*zoom/aspect,(d.y*view.z+z*view.w)*zoom,zz,depth);
}`
const scFrag=`#version 300 es
precision highp float;
in vec2 st,st2;
in vec3 world;
uniform sampler2D tex,fac,refl;
uniform vec3 eyeF,refc;
uniform float tiled;
uniform float mode;
uniform vec4 road;
uniform vec2 size;
uniform vec4 blobs[28];
uniform int nblob;
// sol mouillé : reflets des voitures, des passants et du voyageur ; ombres de contact douces
vec3 ground(vec3 c){
 if(world.y>.03)return c;
 vec2 q=world.xz;
 bool onRoad=(q.x>road.x&&q.x<road.y)||(q.y<road.w&&q.y>road.z);
 vec2 ripple=vec2(sin(q.y*9.+q.x*3.),cos(q.x*7.-q.y*2.))*.0025;
 vec4 r=texture(refl,gl_FragCoord.xy/size+ripple);
 c=mix(c,r.rgb*1.05,r.a*(onRoad?.42:.22));
 float sh=1.;
 for(int i=0;i<28;i++){if(i>=nblob)break;vec4 b=blobs[i];
  vec2 d=q-b.xy;float ca=cos(b.w),sa=sin(b.w);d=vec2(d.x*ca-d.y*sa,d.x*sa+d.y*ca);
  float e=length(d/vec2(b.z,b.z*(b.z>.8?2.3:1.)));sh*=1.-.5*(1.-smoothstep(.35,1.,e));}
 return c*sh;
}
out vec4 color;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
// image projetée (fidèle depuis le point de vue de la planche) ou tronçon bien vu repris en boucle (net de près)
float vw(){
 if(tiled<.5)return 1.;
 vec3 de=world-eyeF,dr=world-refc;
 return smoothstep(.975,.996,dot(normalize(de),normalize(dr)))*smoothstep(.6,.85,length(de)/max(length(dr),.1));
}
vec4 pick(){
 vec4 a=texture(tex,st);if(tiled<.5)return a;
 float w=vw();
 return w>.999?a:mix(texture(tex,st2),a,w);
}
void main(){
 if(mode<.5){color=vec4(ground(pick().rgb),1.);return;}
 if(mode<1.5){vec4 c=pick();if(c.a<.5)discard;color=vec4(c.rgb/max(c.a,.5),1.);return;}
 if(mode>2.5){vec4 c=texture(tex,st);if(c.a<.5||vw()<.5)discard;color=vec4(c.rgb/max(c.a,.5),1.);return;}  // garde-corps de l'image, remplacé de près par les volumes
 // faces que l'image ne montre pas : matières de secours dans le style de la planche
 float k=floor(st.y+.01);
  if(fract(st.y+.01)>.26)discard;                 // silhouette lointaine hors image : ciel
 vec3 c;
 if(k<1.5){
  vec2 q=world.xz;
  bool onRoad=(q.x>road.x&&q.x<road.y)||(q.y<road.w&&q.y>road.z);
  if(onRoad){float n=vnoise(q/.9)*.6+vnoise(q/.23)*.4;c=vec3(.243,.243,.275)*(.82+.36*n);}
  else{
   float row=floor(q.y/.1),bx=q.x/.2+mod(row,2.)*.5;
   vec2 f=vec2(fract(bx),fract(q.y/.1));
   float mort=step(min(f.x,1.-f.x),.06)+step(min(f.y,1.-f.y),.1);
   float aa=1.-smoothstep(.25,.9,max(fwidth(bx),fwidth(q.y/.1)));
   c=vec3(.50,.34,.31)*(1.+.3*aa*(hash(vec2(floor(bx),row))-.5));
   c*=mort>0.?mix(1.,.7,aa):mix(1.,.88,1.-aa);
  }
 }else if(k<5.5){
  float q=k-2.,qx=mod(q,2.)*.5,qy=floor(q/2.)*.5;
  float u=fract(st.x/7.6),y=world.y;
  float fy=y<3.6?.6+(3.6-y)/3.6*.4:.6-mod(y-3.6,6.)/6.*.6;
  vec2 g=vec2(st.x/7.6*.4995,-y/9.*.4995);
  vec3 f=textureGrad(fac,vec2(qx+u*.4995,qy+clamp(fy,0.,.999)*.4995),dFdx(g),dFdy(g)).rgb;
  float lum=dot(f,vec3(.3,.59,.11));
  c=f*vec3(.56,.55,.68)+f*smoothstep(.55,.85,lum)*vec3(.5,.38,.2);   // crépuscule : murs bleutés, fenêtres chaudes
 }else if(k<6.5){c=vec3(.27,.31,.33);}
 else if(k>7.5&&k<10.5){
  if(vw()>=.5)discard;                                // vu comme sur la planche : c'est l'image qui s'affiche
  if(k<8.5)c=vec3(.13,.22,.17)*(.8+.4*fract(world.y*.9));
  else if(k>9.5)c=vec3(.42,.44,.48)*(.75+.25*smoothstep(1.2,1.36,world.y))+vec3(.18,.12,.06)*smoothstep(.6,1.,fract(world.z*.25));
  else{vec2 hq=vec2(world.z,world.y+world.x)*6.;float n=vnoise(hq)*.6+vnoise(hq*2.7)*.4;
   c=mix(vec3(.05,.10,.06),vec3(.20,.27,.12),n)+vec3(.30,.20,.06)*smoothstep(.7,.95,n);}
 }
 else{float t=clamp((world.y-400.)/1200.,0.,1.);c=mix(vec3(.376,.36,.55),vec3(.157,.18,.36),t);}
 color=vec4(ground(c),1.);
}`
const scProg=program(scVert,scFrag),SU={}
for(const k of ['eye','view','aspect','zoom','lin','tex','fac','mode','road','refl','size','blobs','nblob','eyeF','refc','tiled'])SU[k]=gl.getUniformLocation(scProg,k)
async function sceneInit(){
 const s=document.getElementById(LIEU+'-data');if(!s)return
 const d=JSON.parse(s.textContent);SC.meta=d.meta
 for(const [name,arr] of Object.entries(d.verts)){
  const data=new Float32Array(arr),vao=gl.createVertexArray();gl.bindVertexArray(vao)
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
  const st=(d.meta.stride||5)*4
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,st,0)
  gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.FLOAT,false,st,12)
  if(st>20){gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,2,gl.FLOAT,false,st,20)}else{gl.disableVertexAttribArray(2);gl.vertexAttrib2f(2,0,0)}
  gl.bindVertexArray(null);SC.groups[name]={vao,n:data.length*4/st}
 }
 for(const [name,src] of Object.entries(d.images)){
  const img=new Image();img.src=src;await img.decode()
  gl.activeTexture(gl.TEXTURE3);const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  const an=gl.getExtension('EXT_texture_filter_anisotropic');if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,8)
  gl.activeTexture(gl.TEXTURE0);SC.tex[name]=t
 }
 sceneReset();SC.ok=true
}
// circulation et passants remis à leur place de la planche
function sceneReset(){
 const m=SC.meta;SC.cars=m.cars.map(c=>({...c}))
 SC.walkers=m.walkers.map(([x,z,dx,dz,len,v])=>({x0:x,z0:z,dx,dz,len,v,s:0,dir:1,walked:0}))
}
function sceneUniforms(eye,lin){
 gl.useProgram(scProg)
 gl.uniform3f(SU.eye,eye[0],eye[1],eye[2]);gl.uniform4f(SU.view,cos(yaw),sin(yaw),cos(pitch),sin(pitch))
 gl.uniform1f(SU.aspect,w/h);gl.uniform1f(SU.zoom,+ZOOM);gl.uniform1f(SU.lin,lin);gl.uniform1i(SU.tex,3);gl.uniform1i(SU.fac,2)
 const r=SC.meta.road;gl.uniform4f(SU.road,r[0],r[1],r[2],r[3])
 gl.uniform1i(SU.refl,1);gl.uniform2f(SU.size,w,h)
 const rc=SC.meta.refcam||[0,0,0];gl.uniform3f(SU.refc,rc[0],rc[1],rc[2]);gl.uniform1f(SU.tiled,SC.meta.stride==7?1:0)
 const ef=SC.eyeF||eye;gl.uniform3f(SU.eyeF,ef[0],ef[1],ef[2])
 const B=SC.blob||(SC.blob=new Float32Array(28*4));let n=0
 const add=(x,z,r,a)=>{if(n<28&&Math.hypot(x-px,z-pz)<60){B.set([x,z,r,a],n*4);n++}}
 add(px,pz,.42,0)
 for(const o of (SC.last||[])){if(o[0]==cityCount+5)add(o[1],o[2],.95,o[3]);else add(o[1],o[2],.36,0)}
 gl.uniform4fv(SU.blobs,B);gl.uniform1i(SU.nblob,n)
}
function sceneGroup(name,mode){
 const g=SC.groups[name];if(!g)return
 gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,SC.tex[name.replace(/^far/,'bg').replace('fgswap','fg')]||null)
 if(mode==2&&typeof PL!='undefined'&&PL.fac){gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,PL.fac)}
 gl.activeTexture(gl.TEXTURE0)
 gl.uniform1f(SU.mode,mode);gl.bindVertexArray(g.vao);gl.drawArrays(gl.TRIANGLES,0,g.n);gl.bindVertexArray(null);SC.audit.draws++
}
// ciel et tour : dessinés au loin avec leur propre profondeur, puis la profondeur est effacée
function sceneFar(sign,eye){
 if(!SC.ok||sign<0)return
 gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);sceneUniforms(eye,1)
 for(const n of Object.keys(SC.groups))if(n.startsWith('far'))sceneGroup(n,0)
 gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(prog)
}
function sceneDraw(sign,eye){
 if(!SC.ok||sign<0)return
 SC.eyeF=eye
 gl.disable(gl.CULL_FACE);sceneUniforms(eye,0)
 for(const n of Object.keys(SC.groups)){if(n.startsWith('bg'))sceneGroup(n,0);else if(n=='proc')sceneGroup(n,2)}
 for(const n of Object.keys(SC.groups))if(n.startsWith('fgswap'))sceneGroup(n,3);else if(n.startsWith('fg')||n.startsWith('cut'))sceneGroup(n,1)
 gl.useProgram(prog)
}
function sceneBlock(x,z,r){
 const m=SC.meta;if(!m)return false
 const b=m.bounds;if(x<b[0]||z<b[1]||x>b[2]||z>b[3])return true
 for(const [a,c,e,f] of m.boxes)if(x>a-r&&x<e+r&&z>c-r&&z<f+r)return true
 for(const [cx,cz,cr] of m.circles)if(Math.hypot(x-cx,z-cz)<cr+r)return true
 for(const [ax,az,bx,bz] of m.segs){const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));if(Math.hypot(ax+dx*t-x,az+dz*t-z)<r+.08)return true}
 return false
}
// circulation : taxis et voitures sur l'avenue (circulation à gauche), arrêt devant le voyageur
function sceneActors(){
 const list=[],dt=Math.min(.1,Math.max(0,clock-SC.t0));SC.t0=clock
 for(const c of SC.cars){
  const fx=-Math.sin(c.a),fz=-Math.cos(c.a),ahead=(px-c.x)*fx+(pz-c.z)*fz,side=Math.abs((px-c.x)*fz-(pz-c.z)*fx)
  let v=c.v;if(side<1.7&&ahead>0&&ahead<7.5)v=0
  for(const o of SC.cars){if(o===c)continue;const ah=(o.x-c.x)*fx+(o.z-c.z)*fz;if(Math.abs((o.x-c.x)*fz-(o.z-c.z)*fx)<1.2&&ah>0&&ah<6.5)v=Math.min(v,o.cur||0)}
  if(window.sceneFreeze)v=0
  c.cur=v;c.x+=fx*v*dt;c.z+=fz*v*dt
  const cw=SC.meta.carwrap||[-95,30];if(c.z<cw[0])c.z+=cw[1]-cw[0];if(c.z>cw[1])c.z-=cw[1]-cw[0]
  list.push([cityCount+5,c.x,c.z,c.a,c.paint])
 }
 // passants : allers-retours sur les trottoirs et les passages, arrêt si le voyageur est juste devant
 SC.walkers.forEach((p,i)=>{
  const fx=p.dx*p.dir,fz=p.dz*p.dir,x=p.x0+p.dx*p.s,z=p.z0+p.dz*p.s,ah=(px-x)*fx+(pz-z)*fz
  let v=window.sceneFreeze||(ah>0&&ah<1.4&&Math.abs((px-x)*fz-(pz-z)*fx)<.6)?0:1.25
  p.s+=v*dt*p.dir;p.walked+=v*dt
  if(p.s>p.len){p.s=p.len;p.dir=-1}else if(p.s<0){p.s=0;p.dir=1}
  list.push([cityCount+1+i%4,x,z,Math.atan2(-fx,-fz),p.v,p.walked])
 })
 SC.last=list
 return list}
function scenePlan(){
 const m=SC.meta;if(!m)return
 ctx.clearRect(0,0,320,320);ctx.save();ctx.translate(160,160);ctx.scale(4.2,4.2);ctx.rotate(-yaw);ctx.translate(-px,-pz)
 ctx.fillStyle='#262c38';ctx.fillRect(-60,-120,120,180)
 ctx.fillStyle='#9aa3b3';ctx.fillRect(m.road[0]-3.4,-120,m.road[1]-m.road[0]+6.8,180);ctx.fillRect(-60,m.road[2]-3.6,120,m.road[3]-m.road[2]+7.2)
 ctx.fillStyle='#c9cfda';ctx.fillRect(m.road[0],-120,m.road[1]-m.road[0],180);ctx.fillRect(-60,m.road[2],120,m.road[3]-m.road[2])
 ctx.fillStyle='#2f3644';for(const [a,c,e,f] of m.boxes)ctx.fillRect(a,c,e-a,f-c)
 ctx.restore()
}
function sceneStart(){
 if(!SC.ok){setTimeout(sceneStart,60);return}
 const m=SC.meta.camera;SCENE=SC
 home(m.hero[0],m.hero[1],m.yaw);pitch=m.pitch;dist=m.dist
 if(typeof picker!='undefined')picker.hidden=true
 const nav=document.getElementById('nav');if(nav)nav.style.display='none'
}
if(SCENE_ON){sceneInit().catch(e=>console.warn('Scène indisponible',LIEU,e));sceneStart()}
