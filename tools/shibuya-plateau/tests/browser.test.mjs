// Tests dans Chromium (Playwright) : rendu WebGL2, commandes tactiles et clavier, import, serveur indisponible, GLB.
// node tests/browser.test.mjs <dossier contenant Shareaza-Tokyo-V3.html et tiles/>
import http from 'http'
import fs from 'fs'
import path from 'path'
import {createRequire} from 'module'
const {chromium}=createRequire(import.meta.url)('playwright')
import {check,assert,results} from './harness.mjs'
const root=path.resolve(process.argv[2]||'out'),shots=path.join(root,'captures');fs.mkdirSync(shots,{recursive:true})
const real=fs.existsSync(path.join(root,'tiles/0_0.geojson')),kind=real?'données réelles':'simulé'
const server=http.createServer((q,r)=>{let f=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html':'application/json'});fs.createReadStream(f).pipe(r)}).listen(0)
const url='http://127.0.0.1:'+server.address().port+'/'+(process.env.HTML||'Shareaza-Shibuya-PLATEAU.html')
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
const errors=[]
async function open(opts={},route){
 let ctx=await browser.newContext({viewport:{width:900,height:520},deviceScaleFactor:1,acceptDownloads:true,...opts}),page=await ctx.newPage()
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()=='error')errors.push(m.text())})
 if(route)await route(page)
 await page.goto(url);await page.waitForFunction(()=>typeof clock!='undefined'&&clock>=0&&last>0,null,{timeout:60000});return {ctx,page}}
const S=p=>p.evaluate(()=>({px,pz,yaw,real:!!real,spawn:GEO.spawn,pending:GEO.pending,tiles:[...GEO.tiles.values()].map(t=>[t.i+','+t.j,t.state,t.source||t.error||''])}))
async function touchStick(page,dx,dy,ms){
 let c=await page.context().newCDPSession(page),b=await page.locator('#stick').boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2
 await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
 for(let k=1;k<=5;k++)await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*k/5,y:y+dy*k/5}]})
 await page.waitForTimeout(ms);await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
async function enterGeo(page){await page.click('#mapMode');await page.click('#fetch');await page.waitForFunction(()=>GEO.spawn&&!GEO.pending,null,{timeout:240000})}

await check('quartier fictif conservé + marche tactile (joystick)',async()=>{
 let {ctx,page}=await open({viewport:{width:820,height:480},hasTouch:true,isMobile:true})
 let a=await S(page);await touchStick(page,0,-40,3500);let b=await S(page)
 await page.screenshot({path:path.join(shots,'fictif-tactile.png')});await ctx.close()
 assert(!a.real&&Math.hypot(b.px-a.px,b.pz-a.pz)>2,'le joystick ne fait pas avancer');return 'déplacement '+Math.hypot(b.px-a.px,b.pz-a.pz).toFixed(1)+' m'})
if(real){
 let ctx,page
 await check('mode géographique : départ de la planche, Meiji-dōri face à la passerelle',async()=>{
  ({ctx,page}=await open());await enterGeo(page);let s=await S(page)
  let info=await page.evaluate(()=>{let [hx,hz]=place('P1');return {d:Math.hypot(px-hx,pz-hz),yaw:yaw,deck:[...GEO.ways.values()].some(w=>w.bridge&&!w.car&&w.level>0&&w.pts.some(([x,z])=>Math.abs(x-px)<25&&z<pz&&z>pz-80)),tower:TOWER.ok,carnet:!!CARNET&&!el('albumBtn').hidden,text:el('info').textContent}})
  await page.waitForTimeout(2500);await page.screenshot({path:path.join(shots,'passerelle-depart.png')})
  assert(info.d<1&&Math.abs(info.yaw)<1e-9&&info.deck&&info.tower&&info.carnet,JSON.stringify(info));return info.text+' · passerelle droit devant, tour de Tokyo et carnet prêts'},kind)
 await check('marche clavier dans les vraies rues (Z/W)',async()=>{
  let a=await S(page);await page.keyboard.down("KeyW");await page.waitForTimeout(6000);await page.keyboard.up('KeyW');let b=await S(page)
  await page.screenshot({path:path.join(shots,'passerelle-marche.png')});assert(Math.hypot(b.px-a.px,b.pz-a.pz)>1,'immobile');return Math.hypot(b.px-a.px,b.pz-a.pz).toFixed(1)+' m'},kind)
 await check('8 cases voisines chargées autour de la case 0,0',async()=>{
  await page.waitForFunction(()=>[...GEO.tiles.values()].filter(t=>Math.abs(t.i)<=1&&Math.abs(t.j)<=1&&!['queued','loading'].includes(t.state)).length==9,null,{timeout:240000})
  let s=await S(page),ok=s.tiles.filter(t=>t[1]=='ready').map(t=>t[0]);assert(ok.length>=9,JSON.stringify(s.tiles));return ok.join(' ')},kind)
 if(fs.existsSync(path.join(root,'plateau/bldg_0_0.glb')))await check('PLATEAU : vrais bâtiments 3D chargés autour de Hachikō, volumes OSM remplacés',async()=>{
  await page.waitForFunction(()=>[...PL.tiles.values()].filter(r=>Math.abs(r.i)<=1&&Math.abs(r.j)<=1&&r.state=='ready').length>=9,null,{timeout:300000})
  await page.waitForTimeout(1500)
  let r=await page.evaluate(()=>({n:[...PL.tiles.values()].filter(r=>r.state=='ready').length,b:[...PL.tiles.values()].reduce((s,r)=>s+(r.info&&r.info.buildings||0),0),drawn:PL.drawn,post:POST.ok,far:[...GEO.tiles.values()].some(t=>(t.parts||[]).some(p=>p.kind=='far')),cov:[...GEO.tiles.values()].reduce((s,t)=>s+(t.stats&&t.stats.plateau||0),0),credit:!el('plCredit').hidden}))
  assert(r.n>=9&&r.drawn>0&&!r.far&&r.cov>1000&&r.credit,JSON.stringify(r));return r.n+' cases PLATEAU, '+r.b+' bâtiments 3D, '+r.cov+' volumes OSM remplacés, contours '+(r.post?'actifs':'désactivés')},kind)
 await check('vue vers le carrefour, le 109 et la gare (captures)',async()=>{
  for(let [id,name] of [['S1','carrefour'],['S3','shibuya109'],['Y20','gare']]){await page.evaluate(id=>{let [x,z]=place(id);yaw=Math.atan2(x-px,-(z-pz))},id);await page.waitForTimeout(1200);await page.screenshot({path:path.join(shots,'vue-'+name+'.png')})}
  let f=await page.evaluate(()=>performance.now());return 'captures enregistrées'},kind)
 await check('export GLB téléchargé puis relu (gltf-validator)',async()=>{
  await page.click('#mapMode');let [d]=await Promise.all([page.waitForEvent('download'),page.click('#save')]);let p=path.join(root,'export-test.glb');await d.saveAs(p)
  const {validateBytes}=await import('gltf-validator');let rep=await validateBytes(new Uint8Array(fs.readFileSync(p)));assert(rep.issues.numErrors==0,JSON.stringify(rep.issues.messages.slice(0,3)))
  let size=fs.statSync(p).size;fs.unlinkSync(p);return (size/1e6).toFixed(1)+' Mo, '+rep.info.drawCallCount+' maillages, 0 erreur'},kind)
 await ctx.close()
 await check('marche tactile en mode géographique',async()=>{
  let {ctx,page}=await open({viewport:{width:820,height:480},hasTouch:true,isMobile:true});await enterGeo(page)
  let a=await S(page);await touchStick(page,0,-40,2000);let b=await S(page);await ctx.close();assert(Math.hypot(b.px-a.px,b.pz-a.pz)>1,'immobile');return Math.hypot(b.px-a.px,b.pz-a.pz).toFixed(1)+' m'},kind)
}
await check('serveur indisponible : message clair, quartier fictif toujours accessible',async()=>{
 let {ctx,page}=await open({},async p=>{await p.route('**/tiles/**',r=>r.abort());await p.route(/overpass/,r=>r.abort())})
 await page.click('#mapMode');await page.click('#fetch');await page.waitForFunction(()=>tileState(0,0)=='missing',null,{timeout:60000})
 let t=await page.evaluate(()=>el('info').textContent);await page.click('#local');let s=await S(page);await ctx.close()
 assert(/indisponibles/.test(t)&&!s.real,t);return t})
await check('import manuel du JSON Overpass brut dans le mode Shibuya',async()=>{
 let f=path.join(root,real?'tiles/Shibuya-V2.json':'Shibuya-V2.json');if(!fs.existsSync(f))f=path.join(root,'tests-sample.json')
 let {ctx,page}=await open({},async p=>{await p.route('**/tiles/**',r=>r.abort());await p.route(/overpass/,r=>r.abort())})
 await page.click('#mapMode');await page.setInputFiles('#file',f);await page.waitForFunction(()=>tileState(0,0)=='ready'&&GEO.spawn,null,{timeout:120000})
 let src=await page.evaluate(()=>GEO.tiles.get('0_0').source);await ctx.close();assert(src=='import manuel',src);return path.basename(f)+' → case 0,0'},real?'données réelles':'simulé')
const off=path.join(root,(process.env.HTML_OFF||'Shareaza-Shibuya-PLATEAU-hors-ligne.html'))
if(fs.existsSync(off))await check('version hors ligne (file://, tuiles intégrées)',async()=>{
 let ctx=await browser.newContext({viewport:{width:900,height:520}}),page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message))
 await page.route(/overpass/,r=>r.abort());await page.goto('file://'+off);await page.waitForFunction(()=>last>0,null,{timeout:60000})
 await enterGeo(page);let s=await S(page);await ctx.close();let src=s.tiles.find(t=>t[0]=='0,0');assert(/intégrées/.test(src[2]),JSON.stringify(src));return src[2]},kind)
await check('carrefour de la planche en 3D (?lieu=carrefour) : cadrage, marche, collisions, circulation',async()=>{
 let ctx=await browser.newContext({viewport:{width:900,height:507},deviceScaleFactor:1}),page=await ctx.newPage()
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url+'?lieu=carrefour&heros=volume');await page.waitForFunction(()=>typeof SC!='undefined'&&SC.ok&&SCENE&&last>0,null,{timeout:60000})
 let a=await page.evaluate(()=>({px,pz,yaw,zoom:ZOOM,groups:Object.keys(SC.groups).length,eye:camera()}))
 assert(Math.abs(a.eye[1]-1.52)<.02&&Math.abs(a.pz+5.81)<.05&&a.zoom=='4.16'&&a.groups>=4,JSON.stringify(a))
 await page.keyboard.down('KeyW');await page.waitForTimeout(2500);await page.keyboard.up('KeyW')
 let b=await page.evaluate(()=>({px,pz}));assert(b.pz<a.pz-1,'marche '+JSON.stringify(b))
 let blk=await page.evaluate(()=>[blocked(-8,-30),blocked(0,-15),blocked(-2.51,-29.4)])
 assert(blk[0]&&!blk[1]&&blk[2],'collisions '+blk)
 let moved=await page.evaluate(async()=>{let z0=SC.cars.map(c=>c.z).join();await new Promise(r=>setTimeout(r,1500));return z0!=SC.cars.map(c=>c.z).join()})
 assert(moved,'circulation immobile')
 await page.screenshot({path:path.join(shots,'carrefour-planche.png')});await ctx.close()
 return 'caméra 1,52 m, '+(a.pz-b.pz).toFixed(1)+' m marchés, immeubles et poteaux bloquants, voitures en mouvement'})
await check('rue des ramens en 3D (?lieu=ramens) : cadrage, marche, vitrines reprises, collisions',async()=>{
 let ctx=await browser.newContext({viewport:{width:900,height:507},deviceScaleFactor:1}),page=await ctx.newPage()
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url+'?lieu=ramens&heros=volume');await page.waitForFunction(()=>typeof SC!='undefined'&&SC.ok&&SCENE&&last>0,null,{timeout:60000})
 let a=await page.evaluate(()=>({px,pz,yaw,zoom:ZOOM,lieu:LIEU,tiled:SC.meta.stride,groups:Object.keys(SC.groups).length,eye:camera()}))
 assert(a.lieu=='ramens'&&Math.abs(a.eye[1]-1.54)<.02&&Math.abs(Math.hypot(a.eye[0],a.eye[2]))<.05&&a.zoom=='4.16'&&a.tiled==7&&a.groups>=5,JSON.stringify(a))
 await page.keyboard.down('KeyW');await page.waitForTimeout(2500);await page.keyboard.up('KeyW')
 let b=await page.evaluate(()=>({px,pz}));assert(b.pz<a.pz-1,'marche '+JSON.stringify(b))
 let blk=await page.evaluate(()=>[blocked(-5,-20),blocked(-1.8,-20),blocked(1.5,-20),blocked(-3.72,-6.5)])
 assert(blk[0]&&!blk[1]&&blk[2]&&blk[3],'collisions '+blk)
 await page.screenshot({path:path.join(shots,'ramens-planche.png')});await ctx.close()
 return 'caméra 1,54 m, '+(a.pz-b.pz).toFixed(1)+' m marchés, façades, garde-corps et chevalet bloquants'})
await check('passerelle en 3D (?lieu=passerelle) : cadrage, marche, parapet, voitures en contrebas',async()=>{
 let ctx=await browser.newContext({viewport:{width:900,height:507},deviceScaleFactor:1}),page=await ctx.newPage()
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url+'?lieu=passerelle&heros=volume');await page.waitForFunction(()=>typeof SC!='undefined'&&SC.ok&&SCENE&&last>0,null,{timeout:60000})
 let a=await page.evaluate(()=>({px,pz,lieu:LIEU,zoom:ZOOM,lift:SC.meta.carlift,eye:camera()}))
 assert(a.lieu=='passerelle'&&Math.abs(a.eye[1]-1.62)<.02&&Math.hypot(a.eye[0],a.eye[2])<.05&&a.zoom=='4.16'&&a.lift<-5,JSON.stringify(a))
 await page.keyboard.down('KeyW');await page.waitForTimeout(2500);await page.keyboard.up('KeyW')
 let b=await page.evaluate(()=>({px,pz}));assert(b.pz<a.pz-1,'marche '+JSON.stringify(b))
 let blk=await page.evaluate(()=>[blocked(-3.5,-15),blocked(-1,-15),blocked(1.2,-15)])
 assert(blk[0]&&!blk[1]&&blk[2],'collisions '+blk)
 let moved=await page.evaluate(async()=>{let z0=SC.cars.map(c=>c.z).join();await new Promise(r=>setTimeout(r,1500));return z0!=SC.cars.map(c=>c.z).join()})
 assert(moved,'circulation immobile')
 await page.screenshot({path:path.join(shots,'passerelle-planche.png')});await ctx.close()
 return 'caméra 1,62 m, '+(a.pz-b.pz).toFixed(1)+' m marchés, garde-corps et parapet bloquants, voitures en mouvement 5,5 m plus bas'})
await check('gare en 3D (?lieu=gare) : cadrage, marche, bacs, rambarde, taxis à l\'arrêt',async()=>{
 let ctx=await browser.newContext({viewport:{width:900,height:507},deviceScaleFactor:1}),page=await ctx.newPage()
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url+'?lieu=gare&heros=volume');await page.waitForFunction(()=>typeof SC!='undefined'&&SC.ok&&SCENE&&last>0,null,{timeout:60000})
 let a=await page.evaluate(()=>({px,pz,lieu:LIEU,zoom:ZOOM,eye:camera(),n:SC.cars.length,w:SC.walkers.length}))
 assert(a.lieu=='gare'&&Math.abs(a.eye[1]-1.6)<.02&&Math.hypot(a.eye[0],a.eye[2])<.05&&a.zoom=='4.16'&&a.n==2&&a.w>=10,JSON.stringify(a))
 await page.keyboard.down('KeyW');await page.waitForTimeout(2500);await page.keyboard.up('KeyW')
 let b=await page.evaluate(()=>({px,pz}));assert(b.pz<a.pz-1,'marche '+JSON.stringify(b))
 let blk=await page.evaluate(()=>[blocked(-5,-11.5),blocked(-2,-12),blocked(.85,-14),blocked(4.7,-15.2)])
 assert(blk[0]&&!blk[1]&&blk[2]&&blk[3],'collisions '+blk)
 await page.screenshot({path:path.join(shots,'gare-planche.png')});await ctx.close()
 return 'caméra 1,6 m, '+(a.pz-b.pz).toFixed(1)+' m marchés, '+a.w+' passants, bacs, rambarde et taxis bloquants'})
await check('aucune erreur JavaScript',()=>{let e=errors.filter(m=>!/net::ERR|Failed to load resource|ERR_FAILED/.test(m));assert(!e.length,e.slice(0,3).join(' | '))})
await browser.close();server.close()
fs.writeFileSync(path.join(root,'resultats-tests-navigateur.json'),JSON.stringify(results,null,1))
let bad=results.filter(r=>!r.ok);console.log(results.length-bad.length+'/'+results.length+' tests navigateur réussis');process.exit(bad.length?1:0)
