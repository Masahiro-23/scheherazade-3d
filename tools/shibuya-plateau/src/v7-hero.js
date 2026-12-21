const COURSE_CALE=.12
function createV7(meta,bytes){
 const {nv,ni,nb,nf,clips}=meta
 let o=0
 const take=(T,n,size)=>{let a=new T(bytes,o,n);o+=n*size;return a}
 const P=take(Float32Array,nv*3,4),N=take(Float32Array,nv*3,4),UV=take(Float32Array,nv*2,4),W=take(Float32Array,nv*4,4)
 const index=take(Uint32Array,ni,4),M=take(Float32Array,nf*nb*12,4),J=take(Uint8Array,nv*4,1)
 if(index.some(i=>i>=nv))throw Error('V7 : indices invalides')
 for(const k of ['Repos','Marche','Course'])if(!clips[k]||clips[k][1]<2)throw Error('V7 : clip manquant '+k)
 const out=new Float32Array(nv*8),mix=new Float32Array(nb*12)
 for(let i=0;i<nv;i++){out[i*8+6]=6+UV[i*2];out[i*8+7]=UV[i*2+1]}
 const audit={source:meta.source,vertices:nv,triangles:ni/3,bones:nb,poses:0,draws:0,walk:false,run:false}
 function sample(name,f,w){
  if(w<=1e-4)return
  let [base,n]=clips[name],q=(f-Math.floor(f))*n,l=Math.floor(q)%n,u=q-Math.floor(q)
  let a=(base+l)*nb*12,b=(base+(l+1)%n)*nb*12,wa=w*(1-u),wb=w*u
  for(let j=0;j<nb*12;j++)mix[j]+=wa*M[a+j]+wb*M[b+j]
 }
 function pose(t,m,r,time,turn=0){
  m=Math.max(0,Math.min(1,m));r=Math.max(0,Math.min(1,r));mix.fill(0)
  sample('Repos',time/clips.Repos[2],1-m)
  sample('Marche',t/(2*Math.PI),m*(1-r))
  sample('Course',t/(2*Math.PI)+COURSE_CALE,m*r)
  // léger roulis dans les virages (rotation autour de l'axe avant)
  let cr=Math.cos(turn*.6),sr=Math.sin(turn*.6)
  for(let i=0;i<nv;i++){
   let x=0,y=0,z=0,nx=0,ny=0,nz=0,px=P[i*3],py=P[i*3+1],pz=P[i*3+2],qx=N[i*3],qy=N[i*3+1],qz=N[i*3+2]
   for(let k=0;k<4;k++){
    let w=W[i*4+k];if(w===0)continue
    let b=J[i*4+k]*12
    x+=w*(mix[b]*px+mix[b+3]*py+mix[b+6]*pz+mix[b+9]);y+=w*(mix[b+1]*px+mix[b+4]*py+mix[b+7]*pz+mix[b+10]);z+=w*(mix[b+2]*px+mix[b+5]*py+mix[b+8]*pz+mix[b+11])
    nx+=w*(mix[b]*qx+mix[b+3]*qy+mix[b+6]*qz);ny+=w*(mix[b+1]*qx+mix[b+4]*qy+mix[b+7]*qz);nz+=w*(mix[b+2]*qx+mix[b+5]*qy+mix[b+8]*qz)
   }
   let o8=i*8,X=x*cr-y*sr,Y=x*sr+y*cr,NX=nx*cr-ny*sr,NY=nx*sr+ny*cr,l=Math.hypot(NX,NY,nz)||1
   out[o8]=X;out[o8+1]=Y;out[o8+2]=z;out[o8+3]=NX/l;out[o8+4]=NY/l;out[o8+5]=nz/l
  }
  audit.poses++;if(m>.75&&r<.2)audit.walk=true;if(m>.75&&r>.8)audit.run=true
  return out
 }
 return {pose,index,audit,v7:true}
}
// --- Intégration Shibuya PLATEAU : le voyageur V7 remplace le personnage dessiné ---
let V7=null
try{V7=createV7(V7_META,Uint8Array.from(atob(V7_DATA),c=>c.charCodeAt(0)).buffer);globalThis.shareazaAudit=V7.audit}
catch(e){globalThis.shareazaAudit={source:'ERREUR',error:String(e)};console.error('Voyageur V7',e)}
let mvx=0,mvz=0,turnRate=0
const v7s={phase:0,m:0,r:0,lx:null,lz:null,lt:0,tex:null}
function v7State(){
 let dt=Math.max(1e-3,Math.min(.1,clock-v7s.lt));v7s.lt=clock
 let d=v7s.lx===null?0:Math.hypot(px-v7s.lx,pz-v7s.lz);v7s.lx=px;v7s.lz=pz
 if(d>2.5)d=0
 let sp=d/dt
 v7s.m+=(Math.min(1,sp/1.3)-v7s.m)*(1-Math.exp(-dt*12))
 v7s.r+=(Math.max(0,Math.min(1,(sp-1.9)/2.4))-v7s.r)*(1-Math.exp(-dt*8))
 v7s.phase=(v7s.phase+d*2*Math.PI/(1.64+3.01*v7s.r))%(2*Math.PI)
}
function v7Hero(){
 v7State()
 return V7.pose(v7s.phase,v7s.m,v7s.r,clock,Math.max(-.25,Math.min(.25,-turnRate*.06)))
}
function v7Texture(){
 if(v7s.tex)return v7s.tex
 let t=gl.createTexture();v7s.tex=t;let im=new Image()
 im.onload=()=>{gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.activeTexture(gl.TEXTURE0)}
 im.src=V7_ATLAS;return t
}
