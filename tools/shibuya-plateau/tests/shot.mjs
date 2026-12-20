// Captures du mode Shibuya réel (PLATEAU) : node tests/shot.mjs <dossier site> <sortie> [w h]
import http from 'http'
import fs from 'fs'
import path from 'path'
import {createRequire} from 'module'
const {chromium}=createRequire(import.meta.url)('playwright')
const root=path.resolve(process.argv[2]),outDir=path.resolve(process.argv[3]||'shots'),W=+(process.argv[4]||1360),H=+(process.argv[5]||765);fs.mkdirSync(outDir,{recursive:true})
const types={'.html':'text/html','.json':'application/json','.geojson':'application/json','.glb':'model/gltf-binary'}
const server=http.createServer((q,r)=>{let f=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(0)
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
const page=await (await browser.newContext({viewport:{width:W,height:H},deviceScaleFactor:1})).newPage()
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text())})
await page.goto('http://127.0.0.1:'+server.address().port+'/Shareaza-Shibuya-PLATEAU.html')
await page.waitForFunction(()=>typeof clock!='undefined'&&last>0,null,{timeout:60000})
await page.click('#mapMode');await page.click('#fetch')
await page.waitForFunction(()=>GEO.spawn&&!GEO.pending,null,{timeout:300000})
await page.waitForFunction(()=>[...PL.tiles.values()].length>=9&&[...PL.tiles.values()].every(r=>r.state!='loading'),null,{timeout:300000})
await page.evaluate(()=>{picker.hidden=true;panel.hidden=true})
const views=JSON.parse(process.env.VIEWS||'[["depart",null]]')
for(const [name,v] of views){
 if(v)await page.evaluate(v=>{if(v.place){let [x,z]=place(v.place);px=x+(v.dx||0);pz=z+(v.dz||0)}if(v.x!=null){px=v.x;pz=v.z}if(v.way){let re=new RegExp(v.way),w=[...GEO.ways.values()].filter(w=>re.test(w.name||'')&&w.pts.length>1).sort((a,b)=>Math.hypot(a.pts[0][0]-px,a.pts[0][1]-pz)-Math.hypot(b.pts[0][0]-px,b.pts[0][1]-pz))[0];if(w){let k=Math.min(w.pts.length-2,Math.floor(w.pts.length*(v.at||.5))),[a,b]=w.pts[k],[c,d]=w.pts[k+1];px=(a+c)/2;pz=(b+d)/2;yaw=Math.atan2(c-a,-(d-b))+(v.turn||0);if(v.side){px+=Math.cos(yaw)*v.side;pz+=Math.sin(yaw)*v.side}console.log('way',w.name,px,pz)}}if(v.look){let [x,z]=place(v.look);yaw=Math.atan2(x-px,-(z-pz))}if(v.yaw!=null)yaw=v.yaw;if(v.pitch!=null)pitch=v.pitch;if(v.dist!=null)dist=v.dist;if(v.ink!=null)POST.ink=v.ink;if(v.js)eval(v.js);heading=-yaw;geoFocus(px,pz)},v)
 await page.waitForTimeout(+(process.env.WAIT||4000))
 await page.screenshot({path:path.join(outDir,name+'.png')})}
const st=await page.evaluate(()=>({px,pz,yaw,drawn:PL.drawn,tris:PL.tiles.size,pl:[...PL.tiles.values()].map(r=>[r.i,r.j,r.state,r.error||'']),post:POST.ok,plateauOSM:[...GEO.tiles.values()].map(t=>t.stats&&t.stats.plateau)}))
console.log(JSON.stringify(st));console.log('erreurs',JSON.stringify(errors.slice(0,8)))
await browser.close();server.close()
