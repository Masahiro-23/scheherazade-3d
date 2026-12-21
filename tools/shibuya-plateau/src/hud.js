/* ===== HUD de la planche « passage piéton principal » + carnet de Tokyo dans le vrai Shibuya =====
   Boussole ronde vitrée (N, sortie, cible), bulle Parler avec étiquette « ✕ Talk », boutons Courir et Sauter.
   Carnet : les quatre cartes de la version Carnet de Hakim, rattachées à de vrais lieux de Shibuya,
   avec un guidage à pied calculé sur le graphe piéton OpenStreetMap (route physique, comme les passants). */
const HUD={jump:0,vy:0,talkOpen:false,talkUntil:0}
;(function(){
 const css=document.createElement('style');css.textContent=`
#map{width:min(26vw,172px);border:0;background:radial-gradient(circle at 35% 30%,#3a4767b8,#141a2ccc 72%);box-shadow:0 0 0 2px #ffffffb0,0 0 0 6px #ffffff22,inset 0 0 18px #000a,0 8px 26px #0008;backdrop-filter:blur(5px)}
.hudIcon{position:fixed;display:grid;place-items:center;border-radius:50%;background:#151a2bd0;border:2px solid #ffffffc8;color:#fff;font:700 15px system-ui;padding:0;box-shadow:0 3px 12px #0007;cursor:pointer;z-index:6}
#hudExit{width:34px;height:34px}#hudAim{width:30px;height:30px}
#hudN{position:fixed;color:#fff;font:800 15px system-ui;text-shadow:0 1px 4px #000c;pointer-events:none;z-index:6}
.hudRound{position:fixed;right:26px;width:76px;height:76px;border-radius:50%;padding:0;display:grid;place-items:center;background:radial-gradient(circle at 40% 35%,#ffffff40,#1a1f30d8 70%);border:2px solid #ffffffd8;box-shadow:0 0 0 5px #ffffff1c,0 6px 20px #0009;z-index:6}
.hudRound svg{width:44px;height:44px}.hudRound.on{background:radial-gradient(circle at 40% 35%,#ffe7b0,#c28a3a 75%)}
#hudTalk{right:104px;width:96px;height:96px;bottom:104px}#hudTalk svg{width:54px;height:54px}
#hudRun{bottom:22px}#hudJump{bottom:200px}
#hudTalkTag{position:fixed;right:206px;bottom:138px;background:#141a2bd8;border:1px solid #ffffff70;border-radius:16px;padding:5px 12px 5px 7px;color:#fff;font:600 14px system-ui;display:flex;gap:6px;align-items:center;pointer-events:none;z-index:6}
#hudTalkTag i{display:grid;place-items:center;width:20px;height:20px;border-radius:50%;border:1.5px solid #fff;font:700 11px system-ui;font-style:normal}
#run{display:none!important}
#book[hidden],#quest[hidden],#albumBtn[hidden],#goTrip[hidden],#bookMore[hidden]{display:none!important}
#talk.card{bottom:24px;text-align:left;width:min(88%,430px);padding:14px 18px;border:1px solid #ffffff40;border-radius:16px}
#talk.card b{color:#ffdca1;font-size:17px}#talk.card em{display:block;color:#bfe9ff;font-style:normal;margin-top:4px}
#quest{position:fixed;left:18px;top:calc(min(26vw,172px) + 40px);display:flex;align-items:center;gap:12px;padding:10px 15px;border-radius:20px;background:#151929ef;color:#fff;border:1px solid #ffffff36;box-shadow:0 6px 21px #1a162232;text-align:left;z-index:6}
#quest small{display:block;color:#ffdf9f;font-weight:700;letter-spacing:1.6px;font-size:10px;margin-bottom:3px}#quest b{font-size:14px}
#rose{display:grid;place-items:center;width:32px;height:32px;border:1px solid #ffdf9f85;color:#ffdf9f;border-radius:100%;font-size:22px}
#book{position:fixed;inset:0;background:#0b102275;backdrop-filter:blur(7px);display:grid;place-items:center;z-index:18;padding:12px}
#page{width:min(560px,100%);background:#151929ef;color:#fff;padding:19px;border-radius:24px;box-shadow:0 20px 60px #06071180;max-height:92dvh;overflow:auto;border:1px solid #ffffff36;font-family:system-ui}
#page header,#bookFoot{display:flex;align-items:center;justify-content:space-between;gap:6px}
#page header{letter-spacing:2px;color:#ffdf9f;font-size:12px}#page h2{margin:12px 0 6px;font-size:24px;letter-spacing:-.6px}
#page p{margin:6px 0 16px;line-height:1.45;color:#d2d6e5}
#picture{background-size:202% 202%;aspect-ratio:16/9;border-radius:13px;margin:12px 0}
#tabs{display:flex;gap:6px}#tabs button{padding:7px 10px}#tabs button.on{background:#ffdf9f;color:#282035}
#goTrip,#bookMore,#albumBtn{color:#282035!important;background:#ffdf9f!important;font-weight:700}
@media(pointer:coarse),(max-width:680px){.hudRound{right:14px;width:64px;height:64px}#hudTalk{right:84px;bottom:86px;width:80px;height:80px}#hudJump{bottom:166px}#hudRun{bottom:14px}#hudTalkTag{right:170px;bottom:112px;font-size:12px}#quest{top:118px;left:10px;padding:7px 10px}#quest b{font-size:12px}}
@media(max-height:500px){#picture{width:46%;float:left;margin:12px}#bookFoot{clear:both}#page h2{font-size:18px}}`
 document.head.append(css)
 const ico={
  talk:'<svg viewBox="0 0 48 48"><path d="M24 9c-9.9 0-17 6-17 13.6 0 4.3 2.3 8 6 10.5L11.5 40l8.2-4.4c1.4.3 2.8.4 4.3.4 9.9 0 17-6 17-13.4S33.9 9 24 9z" fill="#fff" stroke="#1b2033" stroke-width="2"/><circle cx="16.5" cy="22.6" r="2.6" fill="#1b2033"/><circle cx="24" cy="22.6" r="2.6" fill="#1b2033"/><circle cx="31.5" cy="22.6" r="2.6" fill="#1b2033"/></svg>',
  run:'<svg viewBox="0 0 48 48" fill="#fff"><circle cx="30" cy="9" r="4.2"/><path d="M27 15l-8 3-4 7 3 1.5 3-5 3-1-3 9-7 6-5 1 1 3.4 7-1.3 6-5 3 6-2 9 3.5 1 3-11-3.5-6.5 2.5-6 2 4 7 3 .8-3-5-1.5-3-6c-.8-1.6-2.4-2.5-4-2z"/><path d="M4 22h9M2 28h9M5 34h8" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>',
  jump:'<svg viewBox="0 0 48 48" fill="#fff"><circle cx="27" cy="8" r="4.2"/><path d="M24 14l-7 5 1.5 7 3.4-.6-1-4.6 3-2-2 9 5 6-4 9 3.6 1.4 5-11-4-5 2-6 3 4 6 1 .6-3.4-4.6-1-3.5-6.5c-.9-1.5-2.6-2.2-4-1.6z"/><path d="M12 30l-4-8 4 2" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>'}
 const add=(tag,id,cls,html,parent=document.body)=>{const e=document.createElement(tag);e.id=id;if(cls)e.className=cls;e.innerHTML=html;parent.append(e);return e}
 add('button','hudExit','hudIcon','<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h5v16h-5"/><path d="M10 8l-4 4 4 4M6 12h9"/></svg>').title='Revenir au départ'
 add('button','hudAim','hudIcon','<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#fff" stroke-width="2"><circle cx="12" cy="12" r="6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></svg>').title='Carnet : lieu suivant'
 add('div','hudN','','N')
 add('button','hudJump','hudRound',ico.jump).title='Sauter (Espace)'
 add('button','hudTalk','hudRound',ico.talk).title='Parler (F)'
 add('button','hudRun','hudRound',ico.run).title='Courir (Maj)'
 add('div','hudTalkTag','','<i>✕</i>Talk')
 add('button','quest','','<span id="rose">↑</span><span><small id="questCount"></small><b id="questTarget"></b></span>').hidden=true
 const book=add('div','book','','<section id="page" role="dialog" aria-label="Carnet de Tokyo"><header>東京　 CARNET DE TOKYO <button id="closebook" aria-label="Fermer">✕</button></header><div id="picture"></div><div id="tabs"></div><h2 id="titlePlace"></h2><p id="about"></p><div id="bookFoot"><button id="bookFree">Balade libre</button><button id="goTrip">Y aller à pied</button><button id="bookMore" hidden>Étape suivante</button></div></section>')
 book.hidden=true
 const pc=document.getElementById('carnet-img');if(pc)el('picture').style.backgroundImage='url('+pc.src+')'
 const albumBtn=document.createElement('button');albumBtn.id='albumBtn';albumBtn.textContent='Carnet';albumBtn.hidden=true;el('nav').prepend(albumBtn)
 function layout(){const m=el('map').getBoundingClientRect(),s=(id,x,y)=>{const e=el(id);e.style.left=x+'px';e.style.top=y+'px'}
  s('hudExit',m.left-6,m.top-4);s('hudAim',m.right-14,m.top+m.height/2-15);s('hudN',m.left+m.width/2-5,m.top-1)}
 addEventListener('resize',layout);setTimeout(layout,50);setInterval(layout,1500)
 el('hudRun').onclick=()=>{fast=!fast;el('hudRun').classList.toggle('on',fast)}
 el('hudJump').onclick=()=>hudJump()
 el('hudTalk').onclick=()=>hudTalk()
 el('hudExit').onclick=()=>{CARNET.stop();real?geoHome():home(0,10.6)}
 el('hudAim').onclick=()=>real?CARNET.show():null
 addEventListener('keydown',e=>{if(e.repeat||e.target.tagName=='INPUT')return
  if(e.code=='Space'){e.preventDefault();hudJump()}else if(e.code=='KeyF')hudTalk();else if(e.code=='KeyC'&&real)CARNET.book.hidden?CARNET.show():CARNET.close()})
})()
function hudJump(){if(HUD.jump>0||!panel.hidden||!picker.hidden)return;HUD.jump=1e-3;HUD.vy=2.6}
/* Parler : phrase utile selon le lieu le plus proche (carte du carnet, sinon commerce OpenStreetMap à moins de 25 m) */
const PHRASES=[
 [/ramen|noodle|ラーメン|らーめん/i,'ラーメンを一つください','Rāmen o hitotsu kudasai','Un ramen, s’il vous plaît.'],
 [/convenience|コンビニ|7-eleven|セブン|lawson|ファミリーマート|familymart/i,'袋はいりません','Fukuro wa irimasen','Je n’ai pas besoin de sac.'],
 [/cafe|coffee|珈琲|カフェ/i,'コーヒーを一つください','Kōhī o hitotsu kudasai','Un café, s’il vous plaît.'],
 [/station|駅/i,'駅はどこですか','Eki wa doko desu ka ?','Où est la gare ?'],
 [/restaurant|food|食/i,'おすすめは何ですか','Osusume wa nan desu ka ?','Que me conseillez-vous ?'],
 [/shop|store|店/i,'これはいくらですか','Kore wa ikura desu ka ?','Combien ça coûte ?']]
function nearestPoi(r=25){let best=null,bd=r
 for(const t of GEO.tiles.values()){if(t.state!='ready'||!t.map)continue;const ox=600*t.i,oz=600*t.j
  for(const n of t.map.pois){const d=Math.hypot(n.x+ox-px,n.z+oz-pz);if(d<bd){bd=d;best=n}}}
 return best}
function hudTalk(){
 if(HUD.talkOpen){HUD.talkOpen=false;return}
 let s=real&&CARNET.nearSite(14)
 let line
 if(s>=0){const v=CARNET.sites[s];line=[v[3],v[6],v[7]]}
 else if(real){const n=nearestPoi(),t=n&&n.tags||{},key=[t.name,t['name:en'],t.amenity,t.shop,t.cuisine].filter(Boolean).join(' ')
  const p=PHRASES.find(p=>p[0].test(key))||(n?PHRASES[5]:null)
  line=p?[(t.name||t['name:en']||'Commerce')+' · '+p[1],p[2],p[3]]:['交差点 · Kōsaten','Sumimasen, doko de wataremasu ka ?','Pardon, où puis-je traverser ?']}
 else line=['こんにちは · Konnichiwa','Konnichiwa !','Bonjour !']
 HUD.talkOpen=true;HUD.talkLine=line;HUD.talkUntil=clock+9}
function hudTick(dt){
 if(HUD.jump>0){HUD.vy-=11*dt;HUD.jump=Math.max(0,HUD.jump+HUD.vy*dt);if(HUD.jump<=0){HUD.jump=0;HUD.vy=0}}
 if(real)py=HUD.jump
 el('hudRun').classList.toggle('on',!!fast)
 if(HUD.talkOpen&&clock>HUD.talkUntil)HUD.talkOpen=false
 el('hudTalkTag').style.opacity=HUD.talkOpen?.55:1
 CARNET.tick(dt)}
function hudMessage(msg){
 if(HUD.talkOpen){talk.classList.add('card');talk.hidden=false;talk.innerHTML='';const [a,b,c]=HUD.talkLine,B=document.createElement('b'),E=document.createElement('em'),D=document.createElement('div');B.textContent=a;E.textContent=b;D.textContent=c;talk.append(B,E,D);return true}
 talk.classList.remove('card');return false}

/* ----- Carnet de Tokyo ----- */
const CARNET={
 sites:[
  // [x, z, titre, sous-titre japonais, consigne, leçon, (rempli à l'exécution)]
  ['S1',null,'Le grand passage','交差点 · Kōsaten','Retrouve les bandes blanches du grand carrefour de Shibuya, devant la gare.','Un carrefour. Pour demander où traverser, essaie « Doko de wataremasu ka ? »','Doko de wataremasu ka ?','Où puis-je traverser ?'],
  [[44,-181],null,'Les lanternes','ラーメン · Rāmen','Suis les lanternes jusqu’au restaurant de ramen Ichiran, dans la rue à l’ouest de Meiji-dōri.','Un bol de ramen. Pour commander, dis « Rāmen o hitotsu kudasai » (un ramen, s’il vous plaît).','Rāmen o hitotsu kudasai','Un ramen, s’il vous plaît.'],
  [[149,-199],null,'La passerelle','歩道橋 · Hodōkyō','Rejoins le pied de l’escalier de la passerelle qui enjambe Meiji-dōri.','Une passerelle pour piétons. « Kirei desu ne » signifie « C’est beau, n’est-ce pas ? ».','Kirei desu ne','C’est beau, n’est-ce pas ?'],
  ['Y20',null,'Vers la gare','駅 · Eki','Suis les rues jusqu’à la gare de Shibuya.','La gare. « Eki wa doko desu ka ? » signifie « Où est la gare ? ».','Eki wa doko desu ka ?','Où est la gare ?']],
 key:'shareaza.shibuya.carnet.1',stamps:0,sel:0,route:[],last:null,stuck:0,free:true,
 get book(){return el('book')},
 pos(i){const s=this.sites[i][0];return typeof s=='string'?place(s):s},
 dist(i){const [x,z]=this.pos(i);return Math.hypot(px-x,pz-z)},
 nearSite(r){for(let i=0;i<4;i++)if(this.dist(i)<r)return i;return -1},
 remaining(){return this.sites.findIndex((_,i)=>!(this.stamps&(1<<i)))},
 stop(){this.route=[];this.last=null;this.stuck=0},
 reset(){this.stop();this.goal=null},
 close(){this.book.hidden=true;onblur()},
 show(i=this.sel){
  if(!real)return
  this.stop();onblur();panel.hidden=picker.hidden=true;this.book.hidden=false
  this.sel=i;const done=this.stamps&(1<<i),s=this.sites[i]
  el('picture').style.backgroundPosition=(i%2?'right':'left')+' '+(i<2?'top':'bottom')
  el('picture').style.filter=done?'none':'saturate(.45) brightness(.75)'
  el('tabs').replaceChildren()
  this.sites.forEach((v,j)=>{const b=document.createElement('button');b.textContent=(this.stamps&(1<<j)?'✓ ':'')+'0'+(j+1);b.className=i===j?'on':'';b.onclick=()=>this.show(j);el('tabs').append(b)})
  el('titlePlace').textContent=done?s[3]:s[2]
  el('about').textContent=done?s[5]+(this.stamps===15?' Tu as réuni les quatre cartes de Tokyo !':''):s[4]+' · '+Math.round(this.dist(i))+' m'
  el('goTrip').hidden=!!done&&this.dist(i)<3
  el('bookMore').hidden=!done||this.stamps===15
  el('bookFree').textContent=this.stamps===15?'Continuer la balade':'Balade libre'},
 travel(){
  const [tx,tz]=this.pos(this.sel)
  let r=route([px,pz],[tx,tz],{physical:true,r:40});if(!r.ok)r=route([px,pz],[tx,tz],{physical:true,r:90})
  if(!r.ok){this.stop();talk.hidden=false;talk.textContent='Guidage impossible ici : approche-toi d’une rue puis relance.';return false}
  this.route=r.path.slice(1);if(!this.route.length)this.route=[r.goal];this.goal=r.goal;this.last=[px,pz];this.stuck=0;return true},
 tick(dt){
  const busy=keys.KeyW||keys.KeyS||keys.KeyA||keys.KeyD||keys.ArrowUp||keys.ArrowDown||keys.ArrowLeft||keys.ArrowRight||Math.hypot(joyX,joyY)>.2
  if(this.route.length&&busy){this.stop();talk.textContent='Guidage arrêté'}
  if(this.route.length&&panel.hidden&&picker.hidden&&this.book.hidden){
   while(this.route.length>1&&Math.hypot(px-this.route[0][0],pz-this.route[0][1])<1.1)this.route.shift()
   const [x,z]=this.route[0],dx=x-px,dz=z-pz,d=Math.hypot(dx,dz)
   if(d>.3){const want=Math.atan2(dx,-dz);yaw+=Math.atan2(Math.sin(want-yaw),Math.cos(want-yaw))*(1-Math.exp(-dt*5));pitch+=(.11-pitch)*(1-Math.exp(-dt*3))
    const run=fast||keys.ShiftLeft||keys.ShiftRight,sp=Math.min(1,d/(run?1.4:.5))
    step(sp*(dx*Math.cos(yaw)+dz*Math.sin(yaw))/d,sp*(dx*Math.sin(yaw)-dz*Math.cos(yaw))/d,dt,run)}
   else if(this.route.length==1)this.route=[]
   this.stuck+=dt;if(Math.hypot(px-this.last[0],pz-this.last[1])>.5){this.last=[px,pz];this.stuck=0}
   if(this.stuck>2.5)this.travel()}
  const q=el('quest'),show=!!real&&!this.free&&this.book.hidden&&picker.hidden&&panel.hidden
  el('albumBtn').hidden=!real;q.hidden=!show
  if(this.book.hidden&&real&&(this.dist(this.sel)<7||this.goal&&!this.route.length&&Math.hypot(px-this.goal[0],pz-this.goal[1])<2.5)&&!(this.stamps&(1<<this.sel))&&!this.free){
   this.reset();this.stamps|=1<<this.sel;try{localStorage.setItem(this.key,this.stamps)}catch{};this.show()}
  if(!show)return
  const [x,z]=this.route[0]||this.pos(this.sel)
  el('rose').style.transform='rotate('+(Math.atan2(x-px,pz-z)-yaw)+'rad)'
  el('questCount').textContent=this.route.length?'EN ROUTE · STOP':'CARNET　'+(this.stamps.toString(2).split('1').length-1)+' / 4'
  el('questTarget').textContent=this.sites[this.sel][2]+' · '+Math.ceil(this.dist(this.sel))+' m'},
 map(){
  if(!real)return
  const scale=big?.42:2.55
  ctx.save();ctx.translate(160,160);ctx.scale(scale,scale);ctx.translate(-px,-pz)
  if(this.route.length){ctx.strokeStyle='#ffdc96';ctx.lineWidth=3/scale;ctx.beginPath();ctx.moveTo(px,pz);for(const p of this.route)ctx.lineTo(p[0],p[1]);ctx.stroke()}
  for(let i=0;i<4;i++){const [x,z]=this.pos(i);ctx.beginPath();ctx.arc(x,z,(i==this.sel?10:6)/scale,0,7);ctx.fillStyle=this.stamps&(1<<i)?'#8ce8ce':'#ffbc63';ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=2.5/scale;ctx.stroke()}
  ctx.restore()}}
try{CARNET.stamps=Number(localStorage.getItem(CARNET.key))&15}catch{}
CARNET.sel=Math.max(0,CARNET.remaining())
el('albumBtn').onclick=()=>CARNET.show()
el('quest').onclick=()=>{if(CARNET.route.length){CARNET.stop();talk.textContent='Guidage arrêté'}else CARNET.show()}
el('bookFree').onclick=()=>{CARNET.free=true;CARNET.close()}
el('closebook').onclick=()=>{CARNET.free=CARNET.stamps===15;if(CARNET.stamps&(1<<CARNET.sel)&&!CARNET.free)CARNET.sel=Math.max(0,CARNET.remaining());CARNET.close()}
el('bookMore').onclick=()=>{CARNET.free=false;CARNET.show(CARNET.remaining())}
el('goTrip').onclick=()=>{CARNET.free=false;CARNET.close();CARNET.travel()}
{const _dg=drawGeo;drawGeo=function(){_dg();CARNET.map()}}
