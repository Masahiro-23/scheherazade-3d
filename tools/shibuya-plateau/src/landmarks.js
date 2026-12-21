/* ===== Repères lointains : la tour de Tokyo des planches de Hakim =====
   Direction réelle depuis Shibuya (139.7454 E 35.6586 N, plein est), rapprochée pour garder la taille
   qu'elle a sur la planche « passage piéton principal » (environ un cinquième de la hauteur de l'écran).
   Dessinée après le ciel, avant la ville, avec son propre tampon de profondeur : jamais coupée au loin. */
const TOWER={x:2399,z:59,ok:false,n:0}
const tVert=`#version 300 es
layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
layout(location=2) in vec3 a;
uniform vec3 eye;
uniform vec4 view,place;
uniform float aspect,mirror;
out vec3 world,nor,att;
void main(){
 att=a;nor=n;
 world=vec3(place.x+p.x,p.y,place.y+p.z);
 vec3 d=world*vec3(1.,mirror,1.)-eye;
 float x=d.x*view.x+d.z*view.y,z=d.x*view.y-d.z*view.x;
 float depth=z*view.z-d.y*view.w;
 gl_Position=vec4(x*2.08/aspect,(d.y*view.z+z*view.w)*2.08,(depth/3000.-1.)*depth,depth);
}`
const tFrag=`#version 300 es
precision highp float;
in vec3 world,nor,att;
uniform vec3 eye;
out vec4 color;
void main(){
 float u=att.x,t=att.y,k=att.z,y=world.y;
 vec3 N=normalize(nor);
 vec3 orange=vec3(1.,.36,.1),white=vec3(1.,.86,.66);
 // bandes blanches de la tour, éclairage « landmark light » plus chaud en bas
 float band=step(94.,y)*step(y,108.)+step(178.,y)*step(y,190.)+step(214.,y)*step(y,224.)+step(262.,y)*step(y,272.)+step(298.,y)*step(y,309.);
 vec3 c=mix(orange,white,band*.75);
 if(k<.5){
  // arches entre les quatre pieds
  float arch=46.*sqrt(max(0.,1.-u*u/.56));
  if(y<arch&&abs(u)<.75)discard;
  // treillis en croix : fines lignes, fondues en densité moyenne quand elles deviennent plus fines qu'un pixel
  float s=u*.5+.5,d1=abs(fract(t+s*.5)-.5),d2=abs(fract(t-s*.5)-.5),d3=abs(fract(t)-.5);
  float lines=min(min(d1,d2),d3+.02),fw=fwidth(t)*1.5+.001,edge=smoothstep(.97,.995,abs(u));
  float lat=mix(1.-smoothstep(.06,.06+fw,.5-lines),.45,smoothstep(.08,.3,fw));
  c*=mix(.42,1.08,max(lat,edge));
  c+=vec3(.25,.12,.03)*(1.-smoothstep(0.,140.,y));
 }else if(k<1.5){
  // plateformes d'observation : bandeau sombre et rangée de fenêtres éclairées
  float win=step(.35,fract(att.y))*smoothstep(.25,.4,u)*(1.-smoothstep(.62,.78,u));
  c=mix(vec3(.2,.17,.22),vec3(1.,.9,.62),win);
 }else{
  c=mix(c,vec3(1.,.15,.1)*1.6,step(330.,y));
 }
 c*=.82+.3*max(0.,dot(N,normalize(vec3(-.6,.3,.7))));
 float dist=length(world-eye),fog=1.-exp(-dist*.00032);
 vec3 haze=mix(vec3(.99,.625,.495),vec3(.43,.43,.63),smoothstep(.01,.36,(world.y-eye.y)/dist));
 color=vec4(mix(c,haze,fog*.62),1.);
}`
const tprog=program(tVert,tFrag),TU={}
for(let k of ['eye','view','place','mirror','aspect'])TU[k]=gl.getUniformLocation(tprog,k)
function towerMesh(){
 const out=[],W=y=>44*Math.pow(Math.max(0,1-y/360),2.2)+.6
 const quad=(p0,p1,p2,p3,n,a0,a1,a2,a3)=>{for(const [p,a] of [[p0,a0],[p1,a1],[p2,a2],[p0,a0],[p2,a2],[p3,a3]])out.push(...p,...n,...a)}
 // corps en treillis : quatre faces courbes, de 0 à 250 m
 let ys=[],t=0,ts=[];for(let y=0;y<=250.01;y+=y<60?3:y<160?5:6)ys.push(y)
 for(let i=0;i<ys.length;i++){if(i)t+=(ys[i]-ys[i-1])/Math.max(3.2,W((ys[i]+ys[i-1])/2)*.95);ts.push(t)}
 for(let f=0;f<4;f++){const ang=f*Math.PI/2,ca=Math.cos(ang),sa=Math.sin(ang)
  const P=(u,y)=>{const w=W(y),lx=u*w,lz=w;return [lx*ca+lz*sa,y,lz*ca-lx*sa]}
  for(let i=1;i<ys.length;i++){const y0=ys[i-1],y1=ys[i],slope=(W(y0)-W(y1))/(y1-y0),nl=Math.hypot(1,slope)
   const n=[sa/nl,slope/nl,ca/nl]
   for(let s=0;s<6;s++){const u0=-1+s/3,u1=-1+(s+1)/3
    quad(P(u0,y0),P(u1,y0),P(u1,y1),P(u0,y1),n,[u0,ts[i-1],0],[u1,ts[i-1],0],[u1,ts[i],0],[u0,ts[i],0])}}}
 // plateformes : octogones à 145-160 m et 248-253 m
 for(const [ya,yb,grow] of [[143,160,1.22],[247,254,1.3]]){const r=W((ya+yb)/2)*grow*1.08
  for(let s=0;s<8;s++){const a0=(s+.5)*Math.PI/4,a1=(s+1.5)*Math.PI/4,am=(a0+a1)/2
   const p=(a,y)=>[Math.sin(a)*r,y,Math.cos(a)*r],n=[Math.sin(am),0,Math.cos(am)]
   for(let q=0;q<8;q++){const u0=q/8,u1=(q+1)/8,y0=ya+(yb-ya)*u0,y1=ya+(yb-ya)*u1
    quad(p(a0,y0),p(a1,y0),p(a1,y1),p(a0,y1),n,[u0,s*4,1],[u0,s*4+4,1],[u1,s*4+4,1],[u1,s*4,1])}
   quad(p(a0,yb),p(a1,yb),[0,yb,0],[0,yb,0],[0,1,0],[1,0,1],[1,0,1],[1,0,1],[1,0,1])}}
 // antenne de 250 à 333 m
 for(let f=0;f<4;f++){const ang=f*Math.PI/2,ca=Math.cos(ang),sa=Math.sin(ang)
  const P=(u,y,w)=>[u*w*ca+w*sa,y,w*ca-u*w*sa]
  for(const [y0,y1,w0,w1] of [[250,300,1.5,.9],[300,334,.9,.28]])quad(P(-1,y0,w0),P(1,y0,w0),P(1,y1,w1),P(-1,y1,w1),[sa,0,ca],[0,0,2],[0,0,2],[0,0,2],[0,0,2])}
 return new Float32Array(out)}
;(function(){try{
 const data=towerMesh(),vao=gl.createVertexArray(),b=gl.createBuffer()
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
 for(let l=0;l<3;l++){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,3,gl.FLOAT,false,36,l*12)}
 gl.bindVertexArray(null);Object.assign(TOWER,{vao,n:data.length/9,ok:true})}catch(e){console.warn('Tour de Tokyo indisponible',e)}})()
function drawLandmarks(sign,eye){
 if(!TOWER.ok)return
 gl.useProgram(tprog);gl.enable(gl.DEPTH_TEST)
 gl.uniform3f(TU.eye,eye[0],eye[1],eye[2]);gl.uniform4f(TU.view,cos(yaw),sin(yaw),cos(pitch),sin(pitch));gl.uniform1f(TU.aspect,w/h);gl.uniform1f(TU.mirror,sign)
 gl.uniform4f(TU.place,TOWER.x,TOWER.z,0,0);gl.bindVertexArray(TOWER.vao);gl.drawArrays(gl.TRIANGLES,0,TOWER.n);gl.bindVertexArray(null)
 gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST)}
