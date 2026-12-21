// --- Voyageur « Dessin » : les planches de Hakim, 8 directions, cycles marche/course dessinés (repris de Shareaza-Tokyo-Encre) ---
// Le dessin est une carte verticale placée dans le tampon de profondeur de la ville et tournée vers la caméra.
const inkPlates={},inkPart={data:new Float32Array(48)},inkAudit={frames:0,last:null}
let inkReady=false,inkSector=0
const inkBrowser=typeof document!=='undefined'
// Par défaut : le voyageur en volume (squelette animé, mouvements continus). Le dessin reste disponible avec V ou ?heros=dessin.
let illustrated=inkBrowser&&(/heros=dessin/.test(location.search)||!/heros=volume/.test(location.search)&&localStorage.getItem('szHeros2')==='dessin')
function toggleHero(){illustrated=!illustrated;localStorage.setItem('szHeros2',illustrated?'dessin':'volume');return illustrated?'Dessin':'Volume'}
if(inkBrowser)addEventListener('keydown',e=>{if(e.code==='KeyV'&&!e.repeat&&!/INPUT|TEXTAREA/.test((e.target&&e.target.tagName)||''))toggleHero()})
async function prepareInk(){
 for(const [name,url] of Object.entries(INK_FILES)){
  let im=new Image();im.src=url;await im.decode()
  let t=gl.createTexture();gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,t)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  t.wh=[im.width,im.height];inkPlates[name]=t
 }
 gl.activeTexture(gl.TEXTURE0);inkReady=true
}
if(inkBrowser)prepareInk().catch(e=>{console.warn('Dessin du voyageur indisponible',e);illustrated=false})
function inkPairs(k,s){return s.map(n=>[n>=8?k+'2':k,n%8])}
const inkWalks=[inkPairs('rear',[3,0,2,1,11,8,9,1]),inkPairs('diagB',[1,1,2,2,3,3,0,0]),inkPairs('side',[0,0,3,3,2,2,1,1]),inkPairs('diagF',[1,1,2,2,3,3,0,0]),inkPairs('front',[2,0,2,1,3,8,10,1])]
const inkRuns=[inkPairs('rear',[5,7,4,6,15,14,13,12]),inkPairs('diagB',[4,4,5,5,6,6,7,7]),inkPairs('side',[4,4,5,5,6,6,7,7]),inkPairs('diagF',[4,4,5,5,6,6,7,7]),inkPairs('front',[4,6,4,6,5,13,7,15])]
// a : orientation du voyageur, rot : orientation de la caméra
function inkFrame(a,rot,lift0){
 v7State()
 let m=v7s.m,r=v7s.r,pi=Math.PI
 let angle=(a+rot)/(pi/4)
 if(Math.abs(angle-inkSector-8*Math.round((angle-inkSector)/8))>.555)inkSector=Math.round(angle)
 let dir=((inkSector%8)+8)%8,j=Math.min(dir,8-dir)
 let running=r>.52,moving=m>.17
 let cycle=moving?v7s.phase/(2*pi):clock*.82
 let u=(cycle%1+1)%1,step=Math.floor(u*8)
 let key=['Modele','diagB','Modele','diagF','Modele'][j],n=[0,0,1,0,2][j],rev=dir>4
 if(!moving&&dir===6){key='Droite';n=0;rev=false}
 if(moving){
  [key,n]=(running?inkRuns:inkWalks)[j][step]
  if(dir===6){key='Mouvement';n=(running?[4,4,5,5,6,6,7,7]:[0,0,1,1,2,2,1,1])[step];rev=false}
 }
 let [left,top,W,H,cx]=INK_AREAS[key][n],t=inkPlates[key],[tw,th]=t.wh
 let size=1.728
 if(moving){
  size+=running?-.048-.014*Math.cos(4*pi*u):-.014-.013*Math.cos(4*pi*u)
  if(j===2&&running)size-=dir===6?.21:.12
 }else size+=.004*Math.sin(2.5*clock)
 let lift=moving&&running?.056*Math.max(0,Math.cos(4*pi*u)):0
 let y=lift0+lift,centre=j===2?cx:cx*.4+W*.3,d=inkPart.data
 for(let [i,p] of [[0,0],[1,1],[2,2],[3,0],[4,2],[5,3]]){
  let b=p===1||p===2?1:0,f=p>1?1:0
  let dx=(W*b-centre)*size/H*(rev?-1:1)
  d.set([dx,y+size*(1-f),0,0,1,0,8+(left+b*(W-1)+.5)/tw,(top+f*(H-1)+.5)/th],8*i)
 }
 inkPart.tex=t;inkAudit.frames++;inkAudit.last=[dir,key,n];globalThis.inkAudit=inkAudit
 return inkPart
}
