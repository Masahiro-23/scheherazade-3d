/* ===== V3 · Mode géographique par tuiles de 600 m (données OpenStreetMap) ===== */
const TILE=600,PAD=55,GRID={i0:-30,i1:39,j0:-33,j1:22}
function world(lon,lat){return [(lon-139.7005)*90546,(35.6595-lat)*110958]}
function gps(x,z){return [139.7005+x/90546,35.6595-z/110958]}
function tile(x,z){return [Math.floor((x+300)/600),Math.floor((z+300)/600)]}
function relative(x,z,i,j){return [x-600*i,z-600*j]}
function tkey(i,j){return i+'_'+j}
function inGrid(i,j){return i>=GRID.i0&&i<=GRID.i1&&j>=GRID.j0&&j<=GRID.j1}
function tileBounds(i,j,r=300+PAD){let [w,s]=gps(600*i-r,600*j+r),[e,n]=gps(600*i+r,600*j-r);return [w,s,e,n]}
function overpassQuery(i,j){
 let [w,s,e,n]=tileBounds(i,j),b='('+s.toFixed(8)+','+w.toFixed(8)+','+n.toFixed(8)+','+e.toFixed(8)+')'
 return '[out:json][timeout:90];('+['building','highway','railway','waterway','leisure','natural','landuse'].map(k=>'way["'+k+'"]'+b+';').join('')
 +'relation["type"="multipolygon"]["building"]'+b+';relation["type"="multipolygon"]["natural"="water"]'+b+';relation["type"="multipolygon"]["leisure"]'+b+';'
 +'node["highway"~"^(crossing|traffic_signals|street_lamp)$"]'+b+';node["amenity"~"^(vending_machine|restaurant|cafe|fast_food|bar|pub)$"]'+b+';node["shop"]'+b+';);out geom;'}
function hashStr(s){s=String(s);let h=2166136261;for(let k=0;k<s.length;k++){h^=s.charCodeAt(k);h=Math.imul(h,16777619)}return (h>>>0)%2147483645+1}
// Repères de référence (Y = gares internes, S = repères locaux). Ce ne sont ni des portes ni des entrées.
const PLACES={"Y01":["Tokyo",139.76694,35.68083],"Y02":["Kanda",139.771264,35.691731],"Y03":["Akihabara",139.77306,35.69833],"Y04":["Okachimachi",139.774847,35.707327],"Y05":["Ueno",139.776725,35.713434],"Y06":["Uguisudani",139.777851,35.722066],"Y07":["Nippori",139.770781,35.727588],"Y08":["Nishi-Nippori",139.7668,35.731926],"Y09":["Tabata",139.761254,35.737909],"Y10":["Komagome",139.746995,35.736289],"Y11":["Sugamo",139.739496,35.733345],"Y12":["Ōtsuka",139.728692,35.731438],"Y13":["Ikebukuro",139.71139,35.73028],"Y14":["Mejiro",139.70688,35.720995],"Y15":["Takadanobaba",139.70389,35.71278],"Y16":["Shin-Ōkubo",139.700228,35.701063],"Y17":["Shinjuku",139.70056,35.68944],"Y18":["Yoyogi",139.70232,35.683828],"Y19":["Harajuku",139.70269,35.670162],"Y20":["Shibuya",139.70133,35.658514],"Y21":["Ebisu",139.710045,35.646643],"Y22":["Meguro",139.716,35.633983],"Y23":["Gotanda",139.7234,35.62645],"Y24":["Ōsaki",139.72855,35.6197],"Y25":["Shinagawa",139.73917,35.62861],"Y26":["Takanawa Gateway",139.741389,35.636389],"Y27":["Tamachi",139.7477,35.645605],"Y28":["Hamamatsuchō",139.757627,35.65523],"Y29":["Shimbashi",139.758679,35.666301],"Y30":["Yūrakuchō",139.763646,35.674877],"S1":["Shibuya Crossing",139.70054,35.65949],"S2":["Hachikō",139.70063,35.65906],"S3":["Shibuya 109",139.69876,35.6596],"S4":["Dōgenzaka",139.69833,35.65794],"S5":["Udagawachō",139.6975,35.66208],"S6":["Shibuya Sky",139.70226,35.65829],"S7":["Hikarie",139.70397,35.65915],"S8":["Sakuragaokachō",139.7009,35.65563],"S9":["TOHO Cinemas",139.69888,35.65919],"S10":["PARCO",139.69877,35.66195],"S11":["Bunkamura",139.69537,35.6607]}
const YAMANOTE=Array.from({length:30},(_,k)=>'Y'+String(k+1).padStart(2,'0'))
function place(id){let p=PLACES[id];return world(p[1],p[2])}

function parseLength(v){
 if(v==null||v==='')return NaN
 let s=String(v).trim().toLowerCase().replace(',','.').split(';')[0].trim()
 let fi=s.match(/^(\d+(?:\.\d+)?)\s*'\s*(?:(\d+(?:\.\d+)?)\s*")?$/);if(fi)return fi[1]*.3048+(fi[2]||0)*.0254
 let m=s.match(/^(-?\d+(?:\.\d+)?)\s*(m|meters?|metres?|ft|feet|foot|km|cm)?$/);if(!m)return NaN
 let n=parseFloat(m[1]),u=m[2]||'m'
 return /^(ft|feet|foot)$/.test(u)?n*.3048:u=='km'?n*1000:u=='cm'?n/100:n}
function buildingHeight(tags,area,key){
 let base=parseLength(tags.min_height);if(!(base>0))base=parseFloat(tags['building:min_level'])>0?parseFloat(tags['building:min_level'])*3.2:0
 let H=parseLength(tags.height),src='height'
 if(!(H>0)){let l=parseFloat(tags['building:levels']),r=parseFloat(tags['roof:levels'])
  if(l>0){H=l*3.2+(r>0?r*3.2:0);src='levels'}
  else{let s=seed;seed=hashStr(key);H=6+Math.min(22,Math.sqrt(Math.max(area,1))*.7)+rand(5);seed=s;src='estimated'}}
 return {H:Math.min(400,Math.max(H,base+2.5)),base,src}}
function yes(v){return v!=null&&v!=='no'&&v!=='0'&&v!=='false'}
function levelOf(t){let l=parseInt(t.layer);if(Number.isFinite(l))return Math.max(-5,Math.min(5,l));return yes(t.bridge)?1:(t.tunnel=='yes'||t.tunnel=='culvert')?-1:0}
function footOK(t){
 let f=t.foot,a=t.access,h=t.highway
 if(['no','private','use_sidepath'].includes(f))return false
 if(['yes','designated','permissive','destination'].includes(f))return true
 if(['no','private'].includes(a))return false
 return !['motorway','motorway_link','construction','proposed','raceway','bus_guideway','busway','abandoned','platform','corridor','elevator'].includes(h)}
const DRIVE=new Set(['motorway','motorway_link','trunk','trunk_link','primary','primary_link','secondary','secondary_link','tertiary','tertiary_link','residential','unclassified','living_street','service'])
function carOK(t){return DRIVE.has(t.highway)&&!['no','private'].includes(t.access)&&!['no','private'].includes(t.motor_vehicle)&&t.motorcar!='no'&&t.area!='yes'}
function onewayOf(t){let o=t.oneway;if(o=='yes'||o=='1'||o=='true')return 1;if(o=='-1'||o=='reverse')return -1;if(o=='no')return 0;return t.junction=='roundabout'||/^motorway/.test(t.highway)?1:0}
const WIDTH={motorway:20,motorway_link:7,trunk:18,trunk_link:7,primary:17,primary_link:7,secondary:13,secondary_link:6,tertiary:9,tertiary_link:6,residential:5,unclassified:5,living_street:4.5,service:3.4,pedestrian:6,footway:2.1,path:1.8,steps:2.2,cycleway:2,track:3}
function roadWidth(t){let w=parseLength(t.width);if(w>0)return Math.max(1,Math.min(40,w));w=WIDTH[t.highway]||2.1;let l=parseFloat(t.lanes);if(l>0&&DRIVE.has(t.highway))w=Math.max(w,Math.min(40,l*3.2));return w}
const PED=new Set(['pedestrian','footway','path','living_street','cycleway','steps','track'])

// Adaptateur : JSON Overpass brut (elements + geometry) ou GeoJSON de tuile issu d'extract.py
function assembleRings(lines){
 let pool=lines.filter(l=>l&&l.length>1).map(l=>l.slice()),rings=[],same=(p,q)=>p.lon===q.lon&&p.lat===q.lat
 while(pool.length){
  let cur=pool.shift(),grew=true
  while(grew&&!(cur.length>=4&&same(cur[0],cur.at(-1)))){
   grew=false
   for(let k=0;k<pool.length;k++){let w=pool[k],end=cur.at(-1)
    if(same(w[0],end)){cur=cur.concat(w.slice(1))}else if(same(w.at(-1),end)){cur=cur.concat(w.slice(0,-1).reverse())}
    else if(same(w.at(-1),cur[0])){cur=w.concat(cur.slice(1))}else if(same(w[0],cur[0])){cur=w.slice().reverse().concat(cur.slice(1))}else continue
    pool.splice(k,1);grew=true;break}}
  if(cur.length>=4&&same(cur[0],cur.at(-1)))rings.push(cur)}
 return rings}
function elementsOf(data){
 if(data&&Array.isArray(data.elements)){
  let out=[]
  for(let e of data.elements){
   if(!e||e.id==null)continue
   let type=e.type||'way',tags=e.tags||{}
   if(type=='node'){if(Number.isFinite(e.lon)&&Number.isFinite(e.lat))out.push({type,id:e.id,key:'node/'+e.id,tags,lon:e.lon,lat:e.lat});continue}
   if(type=='way'){if(Array.isArray(e.geometry))out.push({type,id:e.id,key:'way/'+e.id,tags,geometry:e.geometry});continue}
   if(type=='relation'&&Array.isArray(e.members)){
    let outer=e.members.filter(m=>m.type=='way'&&(m.role=='outer'||m.role=='')&&Array.isArray(m.geometry)&&m.geometry.every(p=>p&&Number.isFinite(p.lon))).map(m=>m.geometry)
    assembleRings(outer).forEach((g,k)=>out.push({type:'way',id:e.id,key:'relation/'+e.id+'/'+k,tags,geometry:g,relation:true}))}}
  return out}
 if(data&&data.type=='FeatureCollection'&&Array.isArray(data.features)){
  let out=[]
  for(let f of data.features){
   let g=f&&f.geometry,id=String(f&&f.id||''),tags=f&&f.properties&&f.properties.tags||{},[type,num]=id.split('/');if(!g||!num)continue
   let P=c=>({lon:c[0],lat:c[1]})
   if(g.type=='Point')out.push({type:'node',id:+num,key:id,tags,lon:g.coordinates[0],lat:g.coordinates[1]})
   else if(g.type=='LineString')out.push({type:'way',id:+num,key:id,tags,geometry:g.coordinates.map(P)})
   else if(g.type=='Polygon')out.push({type:'way',id:+num,key:id,tags,geometry:g.coordinates[0].map(P),holes:g.coordinates.length-1})
   else if(g.type=='MultiPolygon')g.coordinates.forEach((poly,k)=>out.push({type:'way',id:+num,key:id+'/'+k,tags,geometry:poly[0].map(P),holes:poly.length-1}))}
  return out}
 throw Error('Format non reconnu : JSON Overpass (elements + geometry) ou GeoJSON de tuile attendu.')}

function pieces(pts,max=50){let out=[];for(let k=1;k<pts.length;k++){let [a,b]=pts[k-1],[c,d]=pts[k],n=Math.max(1,Math.ceil(Math.hypot(c-a,d-b)/max));if(n>40)continue;for(let q=0;q<n;q++)out.push([a+(c-a)*q/n,b+(d-b)*q/n,a+(c-a)*(q+1)/n,b+(d-b)*(q+1)/n])}return out}
function polyArea(p){let s=0;for(let k=1;k<p.length;k++)s+=p[k-1][0]*p[k][1]-p[k][0]*p[k-1][1];return s/2}
function segDist(x,z,a,b,c,d){let u=c-a,v=d-b,f=Math.min(1,Math.max(0,((x-a)*u+(z-b)*v)/(u*u+v*v||1)));return Math.hypot(a+u*f-x,b+v*f-z)}
function lineHit(pts,x,z,r){for(let k=1;k<pts.length;k++)if(segDist(x,z,pts[k-1][0],pts[k-1][1],pts[k][0],pts[k][1])<r)return true;return false}
function wallQuad(u,y,w,h,col,tex,f){quad([u-w/2,y-h/2,0],[u+w/2,y-h/2,0],[u+w/2,y+h/2,0],[u-w/2,y+h/2,0],col,tex,f)}
function fillPoly(points,y,col,tex=63){
 let p=points.slice(0,-1),cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
 if(p.length<3||p.length>400)return false
 let n=parseInt(col,16),r=(n>>16)/255,g=(n>>8&255)/255,h=(n&255)/255,u=(tex%8+.5)/8,v=((tex>>3)+.5)/8
 if(p.reduce((s,b,i)=>s+cross([0,0],b,p[(i+1)%p.length]),0)<0)p.reverse()
 while(p.length>=3){
  let found=false
  for(let j=0;j<p.length;j++){
   let a=p[(j+p.length-1)%p.length],b=p[j],c=p[(j+1)%p.length]
   if(cross(a,b,c)<0||p.some(q=>q!==a&&q!==b&&q!==c&&cross(a,b,q)>0&&cross(b,c,q)>0&&cross(c,a,q)>0))continue
   for(let q of [a,c,b])V.push(q[0],y,q[1],r,g,h,u,v)
   p.splice(j,1);found=true;break}
  if(!found)break}
 return true}
const TINTS=['c7bee0','eecab8','c5c6e4','ddd5ce','adaabb','bac3cc','d9c8b2','a9a3b6']
function lampProp(x,z,a){frame(x,z,a);box(0,3,0,.12,6,.12,steel);box(0,5.95,.55,.1,.1,1.2,ink);box(0,5.85,1.05,.34,.12,.5,lamp);frame()}
function vendProp(x,z,a){frame(x,z,a);box(0,.9,0,1.05,1.8,.8,rand(2)?red:'2f5fae');face(0,1,.41,.9,1.5,white,56);frame()}
function signalProp(x,z,a){frame(x,z,a);box(0,2.6,0,.13,5.2,.13,steel);box(0,4.9,.5,.1,.1,1.4,ink);box(0,4.8,1.1,1.1,.42,.3,ink);for(let q=-1;q<=1;q++)orb(.34*q,4.8,1.27,.13,.13,q==1?'ff513a':'534553',6);frame()}

function polygonHit(points,x,z,r){
let inside=false
for(let i=1;i<points.length;i++){
let [a,b]=points[i-1],[c,d]=points[i],u=c-a,v=d-b
let f=Math.min(1,Math.max(0,((x-a)*u+(z-b)*v)/(u*u+v*v||1)))
if((a+u*f-x)**2+(b+v*f-z)**2<r*r)return true
if((b>z)!=(d>z)&&x<a+u*(z-b)/v)inside=!inside
}return inside}
// Blocage local à une tuile (coordonnées relatives au centre de la tuile map.i, map.j)
function geoBlock(map,x,z,r){
if(Math.abs(x)>300||Math.abs(z)>300)return true
return (map.grid.get(Math.floor(x/20)+','+Math.floor(z/20))||[]).some(p=>polygonHit(p,x,z,r))}

function generateMap(data,i=0,j=0,opt={}){
 let els=elementsOf(data)
 if(els.length>300000)throw Error('Export Overpass trop volumineux.')
 const geo=!!opt.geo,ox=600*i,oz=600*j,L=(lon,lat)=>{let [x,z]=world(lon,lat);return [x-ox,z-oz]}
 const own=(x,z)=>{if(!geo)return true;let [a,b]=tile(x+ox,z+oz);return a==i&&b==j}
 let map={i,j,grid:new Map(),buildings:[],roads:[],ways:[],solids:[],crossings:[],props:[],pois:[],groups:[],mesh:[],est:0,levels:0,heights:0,artistic:0,plateau:0,spawn:[0,0],stats:{}}
 let old=parts,oldSeed=seed,total=0;parts=[];frame();V=[]
 const cell=(g,x,z,v)=>{let k=Math.floor(x/20)+','+Math.floor(z/20);if(!g.has(k))g.set(k,[]);g.get(k).push(v)}
 const around=(g,x,z,r,fn)=>{for(let a=Math.floor((x-r)/20);a<=Math.floor((x+r)/20);a++)for(let b=Math.floor((z-r)/20);b<=Math.floor((z+r)/20);b++)for(let v of g.get(a+','+b)||[])if(fn(v))return true;return false}
 const done=(name,kind,cx,cz,r)=>{total+=V.length;if(total>40000000)throw Error('Zone trop dense pour ce lecteur.');end(name);Object.assign(parts.at(-1),{kind,cx,cz,r})}
 try{
  let seen=new Set(),roadGrid=new Map(),poiGrid=new Map(),buildingEls=[],wayEls=[],rails=[],areas=[],nodes=[]
  for(let e of els){
   if(seen.has(e.key))continue;seen.add(e.key)
   let tags=e.tags||{}
   if(e.type=='node'){let [x,z]=L(e.lon,e.lat);if(Math.abs(x)<=300+PAD&&Math.abs(z)<=300+PAD)nodes.push({key:e.key,tags,x,z,own:own(x,z)});continue}
   if(!e.geometry||e.geometry.length<2||e.geometry.length>5000||e.geometry.some(p=>!p||!Number.isFinite(p.lat)||!Number.isFinite(p.lon)))continue
   let pts=e.geometry.map(p=>L(p.lon,p.lat))
   if(pts.some(([x,z])=>Math.max(Math.abs(x),Math.abs(z))>3000))continue
   let it={key:e.key,tags,pts,ll:e.geometry.map(p=>[p.lon,p.lat]),closed:pts.length>=4&&Math.hypot(pts[0][0]-pts.at(-1)[0],pts[0][1]-pts.at(-1)[1])<.1}
   if(tags.building&&tags.building!='no'){if(it.closed)buildingEls.push(it)}
   else if(tags.highway)wayEls.push(it)
   else if(tags.railway)rails.push(it)
   else if(it.closed&&(tags.leisure||tags.natural||tags.landuse||tags.waterway))areas.push(it)}
  // Voies : niveaux, accès piéton, sens de circulation
  for(let it of wayEls){
   let t=it.tags,kind=t.highway
   if(['construction','proposed','abandoned','razed','corridor','elevator','bus_stop','platform','traffic_signals','crossing','street_lamp'].includes(kind))continue
   let area=it.closed&&(t.area=='yes'||kind=='pedestrian'&&t.area!='no')
   let w={key:it.key,ll:it.ll,pts:it.pts,kind,level:levelOf(t),width:roadWidth(t),foot:footOK(t),car:!area&&carOK(t),oneway:onewayOf(t),area,
    name:t.name||t['name:en']||'',crossing:t.footway=='crossing'||(kind=='footway'||kind=='path')&&!!t.crossing,sidewalk:t.footway=='sidewalk',passage:t.tunnel=='building_passage'||yes(t.covered),access:t.access||'',footTag:t.foot||'',bridge:yes(t.bridge),tunnel:yes(t.tunnel)&&t.tunnel!='building_passage'}
   map.ways.push(w)
   if(w.car&&w.level==0)for(let k=1;k<w.pts.length;k++){let [a,b]=w.pts[k-1],[c,d]=w.pts[k];cell(roadGrid,(a+c)/2,(b+d)/2,{a,b,c,d,w:w.width});if(Math.hypot(c-a,d-b)>20)for(let f=.25;f<1;f+=.25)cell(roadGrid,a+(c-a)*f,b+(d-b)*f,{a,b,c,d,w:w.width})}}
  const roadNear=(x,z,r)=>{let best=null,bd=r;around(roadGrid,x,z,r+10,s=>{let dd=segDist(x,z,s.a,s.b,s.c,s.d)-s.w/2;if(dd<bd){bd=dd;best=s}});return best}
  for(let n of nodes){let t=n.tags
   if(t.highway=='crossing')map.crossings.push(n)
   else if(t.highway=='traffic_signals'||t.highway=='street_lamp'||t.amenity=='vending_machine')map.props.push(n)
   else if(t.shop||t.amenity){map.pois.push(n);cell(poiGrid,n.x,n.z,n)}}
  // Sol, surfaces, voirie, voies ferrées : une couche par tuile
  if(geo)floor(0,0,0,600.04,600.04,'847a81');else floor(0,0,0,1000,1000,'847a81')
  done('Sol '+tkey(i,j),'sol',0,0,geo?425:710)
  for(let it of areas){
   let t=it.tags,water=t.natural=='water'||t.waterway=='riverbank'||['basin','reservoir'].includes(t.landuse),green=['park','garden','pitch','playground','dog_park'].includes(t.leisure)||['wood','scrub','grassland'].includes(t.natural)||['grass','forest','meadow','cemetery'].includes(t.landuse)
   if(water)map.solids.push({key:it.key,kind:'poly',ll:it.ll,r:0})
   if(!water&&!green)continue
   let xs=it.pts.map(p=>p[0]),zs=it.pts.map(p=>p[1]),cx=(Math.min(...xs)+Math.max(...xs))/2,cz=(Math.min(...zs)+Math.max(...zs))/2
   if(own(cx,cz))fillPoly(it.pts,water?.004:.003,water?'3c516c':'4e6450')}
  // Passerelles piétonnes (歩道橋) comme sur la planche : tablier d'acier, garde-corps à barreaux, escaliers latéraux
  const deckLevel=w=>w.kind=='steps'&&w.bridge?0:w.level>0?w.level*6:w.bridge&&!w.car&&w.foot&&w.kind!='steps'&&!w.area&&w.level==0?6:0
  const decks=map.ways.filter(w=>!w.car&&!w.area&&deckLevel(w)>0)
  const rail=(len,y0,y1,x)=>{tube([x,y0+1.05,-len/2],[x,y1+1.05,len/2],.035,.035,'40525c',5);tube([x,y0+.55,-len/2],[x,y1+.55,len/2],.025,.025,'40525c',4)
   for(let q=-len/2;q<=len/2+.01;q+=.5){let y=y0+(y1-y0)*(q/len+.5);box(x,y+.53,q,.035,1.06,.035,q%2==0?'34444d':'4a5c66')}}
  function footDeck(len,wd,elev,x,z,a){
   box(0,elev-.32,0,wd+.2,.64,len+.1,'5f7782');floor(0,elev+.006,0,wd,len+.1,'938c95')
   for(let s of [-1,1])rail(len,elev,elev,s*(wd/2+.05))
   for(let q of [-len/2+1.2,len/2-1.2]){if(len<8)break;let cx=x+Math.sin(a)*q,cz=z+Math.cos(a)*q;if(roadNear(cx,cz,0))continue;for(let s of [-1,1])tube([s*(wd/2-.3),0,q],[s*(wd/2-.3),elev-.6,q],.22,.2,'5a6f7a',8)}}
  function stairFlight(len,wd,h0,h1){
   let n=Math.max(2,Math.round(Math.abs(h1-h0)/.16)),t=len/n
   for(let i=0;i<n;i++){let y=h0+(h1-h0)*(h1>h0?i+1:i)/n,q=-len/2+(i+.5)*t;box(0,y-.08,q,wd,.16,t+.02,i%2?'a59e9c':'9a9392')}
   for(let s of [-1,1]){let x=s*(wd/2+.06);quad([x,h0-.45,-len/2],[x,h1-.45,len/2],[x,h1+.1,len/2],[x,h0+.1,-len/2],'587080');rail(len,h0,h1,x)}
   quad([-wd/2,h0-.45,-len/2],[wd/2,h0-.45,-len/2],[wd/2,h1-.45,len/2],[-wd/2,h1-.45,len/2],'4b5d68')}
  for(let w of map.ways){
   if(w.level<0)continue
   let elev=deckLevel(w),pts=w.pts
   if(w.kind=='steps'&&w.bridge&&pts.length>1){
    let p0=pts[0],p1=pts[pts.length-1],hi0=decks.some(d=>lineHit(d.pts,p0[0],p0[1],2.5)),hi1=decks.some(d=>lineHit(d.pts,p1[0],p1[1],2.5))
    if(hi0!=hi1){let total=0,acc=0;for(let k=1;k<pts.length;k++)total+=Math.hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1])
     for(let k=1;k<pts.length;k++){let [a,b]=pts[k-1],[c,d]=pts[k],len=Math.hypot(c-a,d-b),f0=acc/total,f1=(acc+len)/total;acc+=len
      if(len<.1||!own((a+c)/2,(b+d)/2))continue
      let h0=6*(hi1?f0:1-f0),h1=6*(hi1?f1:1-f1)
      frame((a+c)/2,(b+d)/2,Math.atan2(c-a,d-b));stairFlight(len,Math.max(1.6,w.width),h0,h1);frame()}
     continue}}
   if(w.area){let xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]);if(own((Math.min(...xs)+Math.max(...xs))/2,(Math.min(...zs)+Math.max(...zs))/2))fillPoly(pts,.02+elev,'a2978f');continue}
   for(let [a,b,c,d] of pieces(pts,geo?50:1e9)){
    let len=Math.hypot(c-a,d-b)
    if(len<.1||!own((a+c)/2,(b+d)/2)||!geo&&Math.max(Math.abs((a+c)/2),Math.abs((b+d)/2))>370+len/2)continue
    let wd=w.width;if(w.level==0)map.roads.push({a,b,c,d,w:wd,name:w.name})
    frame((a+c)/2,(b+d)/2,Math.atan2(c-a,d-b))
    if(elev&&!w.car)footDeck(len,Math.max(2.2,wd),elev,(a+c)/2,(b+d)/2,Math.atan2(c-a,d-b))
    else if(elev){box(0,elev-.35,0,wd,.7,len+.1,'55525f');for(let s of [-1,1])box(s*(wd/2-.1),elev+.45,0,.18,.9,len,'8f8a96');if(len>6)box(0,elev/2,0,1.4,elev-.7,1.4,'6a6878')}
    else if(w.crossing){for(let s=-len/2+.45;s<len/2-.2;s+=.9)floor(0,.062,s,3.6,.45,'e8e2d6')}
    else{let y=.012+wd*.0013
     floor(0,y,0,wd,len+wd*.38,wd<3?(w.sidewalk?'a36e60':'9c7c72'):'43414e')
     if(wd<3&&w.sidewalk&&len>2)floor(0,y+.003,0,.32,len,'d9a83c')
     if(wd>=8&&w.car){for(let s of [-1,1])floor(s*(wd/2-.35),y+.004,0,.105,len*.92,'d0cbbb');for(let q=-len/2+2;q<len/2-2;q+=6)floor(0,y+.004,q,.13,2.4,w.oneway?'d0cbbb':'efdfb5')}}
    frame()}}
  for(let n of map.crossings){
   if(!n.own||map.ways.some(w=>w.crossing&&w.level==0&&lineHit(w.pts,n.x,n.z,3)))continue
   let s=roadNear(n.x,n.z,4);if(!s)continue
   frame(n.x,n.z,Math.atan2(s.c-s.a,s.d-s.b));for(let k=-s.w/2+.45;k<s.w/2-.2;k+=.9)floor(k,.062,0,.45,3,'e8e2d6');frame()}
  for(let it of rails){
   let t=it.tags,kind=t.railway,level=levelOf(t)
   if(kind=='platform'){if(it.closed&&level>=0){let xs=it.pts.map(p=>p[0]),zs=it.pts.map(p=>p[1]);if(own((Math.min(...xs)+Math.max(...xs))/2,(Math.min(...zs)+Math.max(...zs))/2))fillPoly(it.pts,level>0?level*6+.05:.03,'9a9196')}continue}
   if(!['rail','light_rail','subway','monorail','narrow_gauge','tram','funicular'].includes(kind)||level<0||yes(t.tunnel))continue
   if(level==0&&kind!='tram')map.solids.push({key:it.key,kind:'line',ll:it.ll,r:1.7})
   let elev=level>0?level*6:0
   for(let [a,b,c,d] of pieces(it.pts,geo?50:1e9)){
    let len=Math.hypot(c-a,d-b);if(len<.1||!own((a+c)/2,(b+d)/2))continue
    frame((a+c)/2,(b+d)/2,Math.atan2(c-a,d-b))
    if(elev){box(0,elev-.4,0,4.2,.8,len+.1,'5d5a66');if(len>6)box(0,elev/2,0,1.5,elev-.8,1.5,'6a6878')}
    floor(0,elev+.03,0,3,len,'5f5859');for(let s of [-.72,.72])floor(s,elev+.09,0,.09,len,'9aa0ab')
    frame()}}
  done('Voirie '+tkey(i,j),'sol',0,0,geo?425:710)
  if(!geo&&(!buildingEls.length||!map.roads.length))throw Error('Les bâtiments ou les voies de Shibuya manquent dans les données.')
  // Bâtiments : hauteur réelle, sinon niveaux × 3,2 m, sinon estimation stable
  let chunks=new Map()
  for(let it of buildingEls){
   let t=it.tags,pts=it.pts,ll=it.ll
   if(t.location=='underground'||parseInt(t.layer)<0)continue
   let xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]),a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...zs),d=Math.max(...zs)
   if(a>355||b< -355||c>355||d< -355||b-a>700||d-c>700)continue
   let area=polyArea(pts);if(area>0){pts=pts.slice().reverse();ll=ll.slice().reverse()}
   let cx=(a+b)/2,cz=(c+d)/2,roof=['roof','canopy','carport'].includes(t.building),hh=buildingHeight(t,Math.abs(area),it.key)
   if(roof){let h=parseLength(t.height);hh={H:h>0?h:4,base:(h>0?h:4)-.4,src:'roof'}}
   let bl={key:it.key,pts,ll,H:hh.H,base:hh.base,src:hh.src,name:t.name||t['name:en']||'',roof,cx,cz,own:own(cx,cz),commercial:!!(t.shop||t.amenity)||['retail','commercial','kiosk','supermarket','department_store','hotel'].includes(t.building)}
   if(!roof&&bl.base<2){
    map.solids.push({key:it.key,kind:'poly',ll,r:0,name:bl.name})
    for(let q=Math.floor((a-1)/20);q<=Math.floor((b+1)/20);q++)for(let s=Math.floor((c-1)/20);s<=Math.floor((d+1)/20);s++){let k=q+','+s;if(!map.grid.has(k))map.grid.set(k,[]);map.grid.get(k).push(pts)}}
   if(!bl.own)continue
   if(opt.cover&&!roof&&plateauCovers(opt.cover,pts,cx,cz)){bl.plateau=true;map.plateau++}
   if(geo&&!roof&&opt.paint!==false)bl.painted=true
   map.buildings.push(bl);if(bl.src=='height')map.heights++;else if(bl.src=='levels')map.levels++;else if(bl.src=='estimated')map.est++
   let key=Math.floor(cx/120)+','+Math.floor(cz/120);if(!chunks.has(key))chunks.set(key,[]);chunks.get(key).push(bl)}
  const poiNear=(x,z,r)=>around(poiGrid,x,z,r,n=>Math.hypot(n.x-x,n.z-z)<r)
  for(let [key,items] of chunks){
   let [tx,tz]=key.split(',').map(n=>Number(n)*120+60),radius=85
   for(let bl of items)for(let [x,z] of bl.pts)radius=Math.max(radius,Math.hypot(x-tx,z-tz))
   for(let bl of items)facade(bl,true,roadNear,poiNear,map)
   done('Façades '+tkey(i,j)+' '+key,'near',tx,tz,radius)
   if(items.some(b=>b.painted)){V=paintedWalls(items.filter(b=>b.painted&&!b.plateau));if(V.length)done('Bâtiments peints '+tkey(i,j)+' '+key,'paint',tx,tz,radius);else V=[]}
   else{for(let bl of items)facade(bl,false,roadNear,poiNear,map)
   done('Volumes '+tkey(i,j)+' '+key,'far',tx,tz,radius)}
   map.groups.push([tx,tz,radius])}
  // Mobilier : positions OSM vérifiées, complétées par des lampadaires artistiques
  let propChunks=new Map(),addProp=(x,z,fn)=>{let k=Math.floor(x/120)+','+Math.floor(z/120);if(!propChunks.has(k))propChunks.set(k,[]);propChunks.get(k).push(fn)}
  let real={lamps:0,vending:0,signals:0},art={lamps:0}
  // Un poteau ou un lampadaire artistique ne se plante jamais sur une chaussée ni sur un passage piéton
  const crossW=map.ways.filter(w=>w.crossing&&w.level==0),offRoad=(x,z)=>!!roadNear(x,z,.3)||map.crossings.some(n=>Math.abs(n.x-x)<4.5&&Math.hypot(n.x-x,n.z-z)<4.5)||crossW.some(w=>lineHit(w.pts,x,z,2.5))
  for(let n of map.props){if(!n.own)continue
   let s=roadNear(n.x,n.z,25),ang=0,x=n.x,z=n.z
   if(s){let u=s.c-s.a,v=s.d-s.b,f=Math.min(1,Math.max(0,((x-s.a)*u+(z-s.b)*v)/(u*u+v*v||1))),rx=s.a+u*f,rz=s.b+v*f,dd=Math.hypot(rx-x,rz-z);ang=dd>.1?Math.atan2(rx-x,rz-z):Math.atan2(v,-u)
    if(n.tags.highway=='traffic_signals'&&dd<s.w/2+.7){let l=Math.hypot(u,v)||1;x=rx-v/l*(s.w/2+.7);z=rz+u/l*(s.w/2+.7);ang=Math.atan2(rx-x,rz-z)}}
   if(geoBlock(map,x,z,.3))continue
   let kind=n.tags.amenity=='vending_machine'?'vending':n.tags.highway=='street_lamp'?'lamps':'signals';real[kind]++
   seed=hashStr(n.key);addProp(x,z,kind=='vending'?()=>vendProp(x,z,ang+pi):kind=='lamps'?()=>lampProp(x,z,ang):()=>signalProp(x,z,ang))}
  for(let w of map.ways){if(!w.car||w.level!=0||w.width<8)continue
   for(let k=1;k<w.pts.length;k++){let [a,b]=w.pts[k-1],[c,d]=w.pts[k],len=Math.hypot(c-a,d-b);if(len<1)continue
    for(let s=12;s<len;s+=30){let mx=a+(c-a)*s/len,mz=b+(d-b)*s/len;if(!own(mx,mz))continue
     for(let side of [-1,1]){let nx=-(d-b)/len*side,nz=(c-a)/len*side,x=mx+nx*(w.width/2+.9),z=mz+nz*(w.width/2+.9)
      if(geoBlock(map,x,z,.4)||offRoad(x,z)||map.props.some(n=>n.tags.highway=='street_lamp'&&Math.hypot(n.x-x,n.z-z)<15))continue
      art.lamps++;map.artistic++;addProp(x,z,()=>lampProp(x,z,Math.atan2(-nx,-nz)))}}}}
  // Barrières vertes le long des trottoirs, de part et d'autre des passages piétons (planche du carrefour)
  for(let n of map.crossings){if(!n.own)continue
   let s=roadNear(n.x,n.z,4);if(!s||s.w<6)continue
   let L=Math.hypot(s.c-s.a,s.d-s.b)||1,ux=(s.c-s.a)/L,uz=(s.d-s.b)/L
   for(let side of [-1,1])for(let dir of [-1,1]){let off=s.w/2+.35,x0=n.x-uz*off*side+ux*dir*4.8,z0=n.z+ux*off*side+uz*dir*4.8,x1=x0+ux*dir*10,z1=z0+uz*dir*10
    if(geoBlock(map,x0,z0,.3)||geoBlock(map,x1,z1,.3)||(r=>r&&(r.a!=s.a||r.b!=s.b))(roadNear((x0+x1)/2,(z0+z1)/2,.2)))continue
    art.rails=(art.rails||0)+1;map.artistic++
    addProp(x0,z0,()=>{frame((x0+x1)/2,(z0+z1)/2,Math.atan2(x1-x0,z1-z0));for(let q=-5;q<=5.01;q+=2)box(0,.42,q,.07,.84,.07,'2f6b4a');for(let y of [.8,.5])tube([0,y,-5],[0,y,5],.035,.035,'3d8459',5);frame()})}}
  for(let w of map.ways){if(!w.car||w.level!=0||!['residential','unclassified','tertiary','living_street','service'].includes(w.kind))continue
   seed=hashStr(w.key);let side=rand(2)?1:-1,prev=null
   for(let [a,b,c,d] of pieces(w.pts,22)){let len=Math.hypot(c-a,d-b);if(len<4){continue}
    let f=Math.min(4,len/2)/len,nx=-(d-b)/len*side,nz=(c-a)/len*side,x=a+(c-a)*f+nx*(w.width/2+.5),z=b+(d-b)*f+nz*(w.width/2+.5)
    if(!own(x,z)||geoBlock(map,x,z,.35)||offRoad(x,z)){prev=null;continue}
    art.poles=(art.poles||0)+1;map.artistic++
    let p0=prev;addProp(x,z,()=>{frame(x,z,0);tube([0,0,0],[0,9.1,0],.16,.11,'77716e',10);box(0,8.3,0,1.6,.12,.12,'5d5754');box(.5,7.6,0,.5,.6,.45,'8c8a86');frame()
     if(p0&&Math.hypot(p0[0]-x,p0[1]-z)<30)for(let y of [8.25,7.8,7.35]){let last=[p0[0],y,p0[1]];for(let q=1;q<=4;q++){let t=q/4,np=[p0[0]+(x-p0[0])*t,y-.45*Math.sin(t*pi),p0[1]+(z-p0[1])*t];tube(last,np,.018,.018,ink,3);last=np}}})
    prev=[x,z]}}
  for(let [key,fns] of propChunks){let [tx,tz]=key.split(',').map(n=>Number(n)*120+60);for(let fn of fns)fn();done('Mobilier '+tkey(i,j)+' '+key,'props',tx,tz,90)}
  map.mesh=parts
  map.stats={plateau:map.plateau,buildings:map.buildings.length,heights:map.heights,levels:map.levels,estimated:map.est,ways:map.ways.length,crossings:map.crossings.length,pois:map.pois.length,real,artistic:{lamps:art.lamps,poles:art.poles||0,rails:art.rails||0,facades:map.artistic-art.lamps-(art.poles||0)-(art.rails||0)},solids:map.solids.length,floats:total}
  if(!geo){let [sx,sz]=place('S2');for(let t=0;t<5000;t++){let x=sx+Math.cos(t*2.4)*Math.sqrt(t),z=sz+Math.sin(t*2.4)*Math.sqrt(t);if(Math.hypot(x-sx,z-sz)>2.5&&!geoBlock(map,x,z,1)){map.spawn=[x,z];break}}}
  return map
 }finally{parts=old;seed=oldSeed;V=[];frame()}}
function facade(bl,near,roadNear,poiNear,map){
 seed=hashStr(bl.key)
 let tint=TINTS[rand(TINTS.length)],win=48+rand(8),{pts,H,base}=bl
 if(bl.roof){fillPoly(pts,H,'5d5a66');fillPoly(pts,H-.35,'3a3644');return}
 if(bl.painted&&!near)return
 for(let k=1;k<pts.length;k++){
  let [a,b]=pts[k-1],[c,d]=pts[k],l=Math.hypot(c-a,d-b);if(l<.05)continue
  let mx=(a+c)/2,mz=(b+d)/2,nx=(b-d)/l,nz=(c-a)/l,f=.8+.2*Math.abs(nx)
  frame(mx,mz,Math.atan2(b-d,c-a))
  let street=base<1&&H>3.6&&l>3&&!!roadNear(mx+nx*5,mz+nz*5,8),poi=street&&poiNear(mx+nx*3,mz+nz*3,10)
  let shop=street&&(poi||bl.commercial||rand(3)==0)
  if(!near&&!bl.painted){
   if(base>0)wallQuad(0,(base+H)/2,l,H-base,tint,63,f*.9)
   else{wallQuad(0,Math.min(H,3.6)/2,l,Math.min(H,3.6),shop?'f0b878':tint,63,shop?1:f*.75);if(H>3.6)wallQuad(0,(H+3.6)/2,l,H-3.6,tint,63,f*.9)}
   frame();continue}
  if(shop&&!poi&&!bl.commercial)map.artistic++
  let cols=Math.min(14,Math.ceil(l/9)),bottom=base>0?base:3.6,rows=Math.min(14,Math.ceil(Math.max(0,H-bottom)/6.4))
  if(!bl.painted)for(let q=0;q<cols;q++){
   let u=-l/2+(q+.5)*l/cols,w=l/cols,n=rand(15)
   if(base<=0){if(shop&&w>2.2){wallQuad(u,1.35,w,2.7,white,32+n,1);wallQuad(u,3.15,w,.9,white,n,1)}else wallQuad(u,Math.min(H,3.6)/2,w,Math.min(H,3.6),tint,63,f*.8)}
   for(let m=0;m<rows;m++){let h=(H-bottom)/rows;wallQuad(u,bottom+(m+.5)*h,w,h,tint,win,f)}}
  if(shop){
   if(!bl.painted)floor(0,.024,1.6,l*.96,2.8,'a07a58')
   if(!bl.painted)box(0,2.72,.35,l*.96,.08,.7,'53394a')
   if(H>8.5&&l>6){let n=rand(15),bw=Math.min(l*.8,9);box(0,5.5,.12,bw+.2,1.7,.2,ink);quad([-bw/2,4.75,.23],[bw/2,4.75,.23],[bw/2,6.25,.23],[-bw/2,6.25,.23],white,n)}
   if(H>7&&l>6&&rand(2)==0){let p=(rand(2)?1:-1)*(l/2-1.2),n=rand(15),top=Math.min(H-1,10.5)
    box(p,(3.9+top)/2,.85,.22,top-3.9,1.55,ink)
    for(let s of [-1,1])quad([p+s*.121,3.95,.84+s*.69],[p+s*.121,3.95,.84-s*.69],[p+s*.121,top,.84-s*.69],[p+s*.121,top,.84+s*.69],white,16+n)}
   if(rand(2)==0)for(let t of [-1,1])if(l>5){orb(t*(l/2-1),2.2,.6,.23,.37,'ff7138');box(t*(l/2-1),2.58,.6,.19,.16,.18,ink)}
   if(l>5&&rand(4)==0&&!bl.painted){let q=(rand(2)?1:-1)*(l/2-1.4);map.artistic++;box(q,.9,.55,1.05,1.8,.8,rand(2)?red:'2f5fae');quad([q-.45,.25,.96],[q+.45,.25,.96],[q+.45,1.75,.96],[q-.45,1.75,.96],white,56)}}
  frame()}
 if(!bl.painted)roof(pts,H)}
function roof(points,H){fillPoly(points,H,'615c6e')}
/* Murs peints (format PLATEAU : position, normale, uv, [hash, hauteur]) pour les bâtiments OSM absents de PLATEAU */
function paintedWalls(items){
 let out=[],keep=V
 for(let bl of items){let {pts,H,base}=bl,hs=hashStr(bl.key)/2147483647,v=(x,y,z,nx,ny,nz)=>out.push(x,y,z,nx,ny,nz,0,0,hs,H)
  for(let k=1;k<pts.length;k++){let [a,b]=pts[k-1],[c,d]=pts[k],l=Math.hypot(c-a,d-b);if(l<.05)continue;let nx=(b-d)/l,nz=(c-a)/l,y0=Math.max(0,base)-.05
   v(a,y0,b,nx,0,nz);v(c,y0,d,nx,0,nz);v(c,H,d,nx,0,nz);v(a,y0,b,nx,0,nz);v(c,H,d,nx,0,nz);v(a,H,b,nx,0,nz)}
  V=[];fillPoly(pts,H,'ffffff');for(let q=0;q<V.length;q+=8)v(V[q],V[q+1],V[q+2],0,1,0)}
 V=keep;return out}

/* PLATEAU : emprise au sol des maquettes 3D (grille 2 m, coordonnées locales de la case) */
function plateauCover(c){if(!c||!c.bits)return null;let raw=typeof c.bits=='string'?Uint8Array.from(atob(c.bits),x=>x.charCodeAt(0)):c.bits;return {cell:c.cell,origin:c.origin,n:c.n,raw}}
function coverAt(cv,x,z){let a=Math.floor((x-cv.origin)/cv.cell),b=Math.floor((z-cv.origin)/cv.cell);if(a<0||b<0||a>=cv.n||b>=cv.n)return 0;let k=b*cv.n+a;return cv.raw[k>>3]>>(k&7)&1}
function plateauCovers(cv,pts,cx,cz){
 let tests=[[cx,cz]];for(let k=0;k<pts.length-1;k+=Math.max(1,Math.floor(pts.length/12)))tests.push([pts[k][0]*.6+cx*.4,pts[k][1]*.6+cz*.4])
 let inside=tests.filter(([x,z])=>polygonHitPts(pts,x,z)),hit=inside.filter(([x,z])=>coverAt(cv,x,z)||coverAt(cv,x+1.5,z)||coverAt(cv,x-1.5,z)||coverAt(cv,x,z+1.5)||coverAt(cv,x,z-1.5)).length
 return inside.length>0&&hit/inside.length>=.6}
function polygonHitPts(pts,x,z){let c=false;for(let k=0,l=pts.length-1;k<pts.length;l=k++){let [a,b]=pts[k],[d,e]=pts[l];if((b>z)!=(e>z)&&x<(d-a)*(z-b)/(e-b)+a)c=!c}return c}
/* ----- Registre global : tuiles chargées, collisions dédupliquées, graphe piéton ----- */
const GEO={on:false,tiles:new Map(),objects:new Map(),cells:new Map(),ways:new Map(),graph:null,dirty:true,queue:[],busy:false,spawn:null,pending:null,walkers:[],t:0,
 sources:{embedded:{},imported:new Map(),base:'tiles/',plateau:'plateau/',plateauEmbedded:{},online:true,overpass:['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter']},
 hooks:{upload(){},free(){},status(){},ready(){},added(){},removed(){}},fetch:null,timeout:80000}
function tileState(i,j){let t=GEO.tiles.get(tkey(i,j));return t?t.state:'absent'}
function tileReady(x,z){let [i,j]=tile(x,z),t=GEO.tiles.get(tkey(i,j));return !!t&&t.state=='ready'}
function objCells(o,fn){let [a,b,c,d]=o.box;for(let q=Math.floor((a-1)/20);q<=Math.floor((b+1)/20);q++)for(let s=Math.floor((c-1)/20);s<=Math.floor((d+1)/20);s++)fn(q+','+s)}
function addTile(i,j,map,source){
 let key=tkey(i,j),old=GEO.tiles.get(key)
 if(old&&old.map)removeTile(i,j)
 let t={i,j,state:'ready',map,parts:map.mesh,source,stats:map.stats}
 for(let p of t.parts)GEO.hooks.upload(p)
 for(let s of map.solids){
  let o=GEO.objects.get(s.key)
  if(!o){let pts=s.ll.map(([lon,lat])=>world(lon,lat)),xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1])
   o={key:s.key,kind:s.kind,r:s.r,pts,name:s.name||'',refs:new Set(),box:[Math.min(...xs)-s.r,Math.max(...xs)+s.r,Math.min(...zs)-s.r,Math.max(...zs)+s.r]}
   GEO.objects.set(s.key,o);objCells(o,k=>{if(!GEO.cells.has(k))GEO.cells.set(k,new Set());GEO.cells.get(k).add(o)})}
  o.refs.add(key)}
 for(let w of map.ways){
  let o=GEO.ways.get(w.key)
  if(!o){let pts=w.ll.map(([lon,lat])=>world(lon,lat)),xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]);o={...w,pts,refs:new Set(),box:[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)]};GEO.ways.set(w.key,o)}
  o.refs.add(key)}
 GEO.tiles.set(key,t);GEO.dirty=true;GEO.hooks.status();GEO.hooks.added(t);return t}
function removeTile(i,j){
 let key=tkey(i,j),t=GEO.tiles.get(key);if(!t)return
 for(let p of t.parts||[])GEO.hooks.free(p)
 GEO.hooks.removed(t)
 for(let [k,o] of GEO.objects){if(o.refs.delete(key)&&!o.refs.size){objCells(o,c=>{let s=GEO.cells.get(c);if(s){s.delete(o);if(!s.size)GEO.cells.delete(c)}});GEO.objects.delete(k)}}
 for(let [k,o] of GEO.ways)if(o.refs.delete(key)&&!o.refs.size)GEO.ways.delete(k)
 GEO.tiles.delete(key);GEO.dirty=true;GEO.hooks.status()}
function worldBlock(x,z,r=.29){
 if(!tileReady(x,z))return true
 let c=GEO.cells.get(Math.floor(x/20)+','+Math.floor(z/20));if(!c)return false
 for(let o of c)if(o.kind=='poly'?polygonHit(o.pts,x,z,r):lineHit(o.pts,x,z,r+o.r))return true
 return false}
function namedNear(x,z,r=14){let best=null,bd=r;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let o of GEO.cells.get((Math.floor(x/20)+a)+','+(Math.floor(z/20)+b))||[]){if(!o.name)continue;let d=polygonHit(o.pts,x,z,0)?0:Math.min(...o.pts.slice(1).map((p,k)=>segDist(x,z,o.pts[k][0],o.pts[k][1],p[0],p[1])));if(d<bd){bd=d;best=o}}return best}
// Graphe : noeuds = coordonnées OSM partagées par niveau. Deux voies de niveaux différents ne sont reliées
// que si l'une se termine sur ce noeud (rampe, escalier) ; un croisement géométrique ne crée jamais de liaison.
function buildGraph(){
 if(!GEO.dirty&&GEO.graph)return GEO.graph
 let nodes=new Map(),edges=[],coords=new Map()
 const node=(lon,lat,level,x,z)=>{let k=lon.toFixed(7)+','+lat.toFixed(7)+'|'+level;let n=nodes.get(k);if(!n){n={k,x,z,level,adj:[]};nodes.set(k,n)}return n}
 for(let w of GEO.ways.values()){
  let ll=w.ll
  for(let q=0;q<ll.length;q++){let c=ll[q][0].toFixed(7)+','+ll[q][1].toFixed(7);if(!coords.has(c))coords.set(c,[]);coords.get(c).push({level:w.level,end:q==0||q==ll.length-1,x:w.pts[q][0],z:w.pts[q][1]})}
  for(let q=1;q<ll.length;q++){
   let a=node(ll[q-1][0],ll[q-1][1],w.level,...w.pts[q-1]),b=node(ll[q][0],ll[q][1],w.level,...w.pts[q])
   if(a===b)continue
   let e={a,b,len:Math.hypot(a.x-b.x,a.z-b.z),way:w,foot:w.foot,car:w.car,dir:w.oneway,level:w.level,phys:null}
   a.adj.push(e);b.adj.push(e);edges.push(e)}}
 for(let [c,list] of coords){let levels=[...new Set(list.map(v=>v.level))];if(levels.length<2)continue
  for(let p=0;p<levels.length;p++)for(let q=p+1;q<levels.length;q++){
   if(!list.some(v=>v.end&&(v.level==levels[p]||v.level==levels[q])))continue
   let a=nodes.get(c+'|'+levels[p]),b=nodes.get(c+'|'+levels[q]);if(!a||!b)continue
   let e={a,b,len:0,way:{key:'link',kind:'link',level:Math.min(levels[p],levels[q])},foot:true,car:true,dir:0,level:Math.min(levels[p],levels[q]),link:true,phys:true};a.adj.push(e);b.adj.push(e);edges.push(e)}}
 let cells=new Map();for(let n of nodes.values()){let k=Math.floor(n.x/25)+','+Math.floor(n.z/25);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(n)}
 GEO.graph={nodes,edges,cells};GEO.dirty=false;return GEO.graph}
function edgeLoaded(e){return tileReady(e.a.x,e.a.z)&&tileReady(e.b.x,e.b.z)}
function edgePhysical(e){
 if(e.phys!=null)return e.phys
 if(e.level!=0||e.way.tunnel){e.phys=false;return false}
 let n=Math.max(1,Math.ceil(e.len/.8));e.phys=true
 for(let s=0;s<=n;s++){let x=e.a.x+(e.b.x-e.a.x)*s/n,z=e.a.z+(e.b.z-e.a.z)*s/n;if(worldBlock(x,z,.31)){e.phys=false;break}}
 return e.phys}
function nodesNear(x,z,r){let g=buildGraph(),out=[];for(let a=Math.floor((x-r)/25);a<=Math.floor((x+r)/25);a++)for(let b=Math.floor((z-r)/25);b<=Math.floor((z+r)/25);b++)for(let n of g.cells.get(a+','+b)||[])if(Math.hypot(n.x-x,n.z-z)<=r)out.push(n);return out}
function footEdgeOK(e,physical){return e.foot&&edgeLoaded(e)&&(!physical||e.link||edgePhysical(e))}
function nearestNode(x,z,{level=0,physical=false,r=60}={}){
 let best=null,bd=Infinity
 for(let n of nodesNear(x,z,r)){if(n.level!=level||!n.adj.some(e=>footEdgeOK(e,physical)))continue;let d=Math.hypot(n.x-x,n.z-z);if(d<bd){bd=d;best=n}}
 return best}
function astar(s,g,physical){
 let open=new Map([[s.k,{n:s,g:0,f:Math.hypot(s.x-g.x,s.z-g.z),prev:null}]]),closed=new Map(),steps=0
 while(open.size&&steps++<200000){
  let cur=null;for(let v of open.values())if(!cur||v.f<cur.f)cur=v
  open.delete(cur.n.k);closed.set(cur.n.k,cur)
  if(cur.n===g)return cur
  for(let e of cur.n.adj){
   if(!footEdgeOK(e,physical))continue
   let m=e.a===cur.n?e.b:e.a;if(closed.has(m.k))continue
   let gs=cur.g+e.len,o=open.get(m.k)
   if(!o||gs<o.g)open.set(m.k,{n:m,g:gs,f:gs+Math.hypot(m.x-g.x,m.z-g.z),prev:cur,e})}}
 return null}
function route(from,to,opt={}){
 // départ : noeud accessible le plus proche ; arrivée : le noeud accessible le plus proche du repère qui soit relié au départ
 let s=nearestNode(from[0],from[1],opt),gl=opt.toLevel!=null?opt.toLevel:opt.level||0,R=opt.r||60
 let goals=nodesNear(to[0],to[1],R).filter(n=>n.level==gl&&n.adj.some(e=>footEdgeOK(e,opt.physical))).sort((p,q)=>Math.hypot(p.x-to[0],p.z-to[1])-Math.hypot(q.x-to[0],q.z-to[1]))
 if(!s||!goals.length)return {ok:false,reason:!s?'départ hors graphe':'arrivée hors graphe ou zone absente'}
 let seen=new Set([s]),stack=[s];while(stack.length){let c=stack.pop();for(let e of c.adj){if(!footEdgeOK(e,opt.physical))continue;let m=e.a===c?e.b:e.a;if(!seen.has(m)){seen.add(m);stack.push(m)}}}
 for(let g of goals){
  if(!seen.has(g))continue
  let cur=astar(s,g,opt.physical);if(!cur)continue
  let path=[],levels=new Set(),tiles=new Set(),ways=[];for(let v=cur;v;v=v.prev){path.push([v.n.x,v.n.z]);levels.add(v.n.level);tiles.add(tile(v.n.x,v.n.z).join(','));if(v.e&&v.e.way.key!=ways.at(-1))ways.push(v.e.way.key)}
  return {ok:true,len:cur.g,path:path.reverse(),levels:[...levels],tiles:[...tiles],ways:ways.reverse(),start:[s.x,s.z],goal:[g.x,g.z]}}
 return {ok:false,reason:'aucun chemin autorisé dans les tuiles chargées'}}
function onCarriageway(x,z,m=.35){
 for(let n of nodesNear(x,z,45))for(let e of n.adj)if(e.car&&e.level==0&&segDist(x,z,e.a.x,e.a.z,e.b.x,e.b.z)<e.way.width/2+m)return true
 return false}
// Point d'apparition : espace public piéton validé par les données, hors obstacle et hors chaussée
function findSpawn(id,{avoid=2.5,maxR=90}={}){
 let [tx,tz]=place(id),cands=[]
 for(let w of GEO.ways.values()){
  if(w.level!=0||!w.foot||w.tunnel||w.crossing||w.kind=='steps'||!(PED.has(w.kind)||w.area))continue
  if(w.box[0]>tx+maxR||w.box[1]<tx-maxR||w.box[2]>tz+maxR||w.box[3]<tz-maxR)continue
  if(w.area){for(let x=Math.ceil(w.box[0]);x<=w.box[1];x+=1.5)for(let z=Math.ceil(w.box[2]);z<=w.box[3];z+=1.5)if(Math.hypot(x-tx,z-tz)<maxR&&polygonHit(w.pts,x,z,0))cands.push([x,z,w])}
  for(let k=1;k<w.pts.length;k++){let [a,b]=w.pts[k-1],[c,d]=w.pts[k],l=Math.hypot(c-a,d-b);for(let s=0;s<=l;s+=1)cands.push([a+(c-a)*s/(l||1),b+(d-b)*s/(l||1),w])}}
 cands=cands.map(c=>[...c,Math.hypot(c[0]-tx,c[1]-tz)]).filter(c=>c[3]>=avoid&&c[3]<maxR).sort((p,q)=>p[3]-q[3])
 for(let [x,z,w,d] of cands)if(tileReady(x,z)&&!worldBlock(x,z,.45)&&!onCarriageway(x,z))return {x,z,way:w.key,kind:w.area?'pedestrian area':w.kind,dist:d}
 return null}
function yawTo(x,z,id){let [tx,tz]=place(id);return Math.atan2(tx-x,-(tz-z))}

/* ----- Chargement des tuiles : intégrées, dossier tiles/, Overpass, import manuel ----- */
function geoFetch(url,ms,init={}){let f=GEO.fetch||fetch,ctl=typeof AbortController!='undefined'?new AbortController():null,timer=ctl&&setTimeout(()=>ctl.abort(),ms);return f(url,{...init,signal:ctl&&ctl.signal}).finally(()=>clearTimeout(timer))}
async function loadTileData(i,j){
 let k=tkey(i,j),errs=[]
 if(GEO.sources.imported.has(k))return {data:GEO.sources.imported.get(k),source:'import manuel'}
 if(GEO.sources.embedded[k])return {data:await GEO.sources.embedded[k](),source:'données intégrées'}
 if(GEO.sources.base){try{let r=await geoFetch(GEO.sources.base+k+'.geojson',15000);if(r.ok)return {data:await r.json(),source:'fichier '+GEO.sources.base+k+'.geojson'};errs.push(GEO.sources.base+' HTTP '+r.status)}catch(e){errs.push(GEO.sources.base+' '+e.message)}}
 if(GEO.sources.online)for(let url of GEO.sources.overpass){
  try{let r=await geoFetch(url,GEO.timeout,{method:'POST',body:'data='+encodeURIComponent(overpassQuery(i,j)),headers:{'Content-Type':'application/x-www-form-urlencoded'}})
   if(!r.ok)throw Error('HTTP '+r.status);let d=await r.json();if(d.remark&&!(d.elements||[]).length)throw Error(d.remark);return {data:d,source:'Overpass '+url.split('/')[2]}}
  catch(e){errs.push(url.split('/')[2]+' '+e.message)}}
 let e=Error(errs.join(' · ')||'aucune source de données');e.missing=true;throw e}
async function loadCover(i,j){
 let k=tkey(i,j),src=GEO.sources
 try{if(src.plateauEmbedded[k])return plateauCover(src.plateauEmbedded[k].cover)
  if(!src.plateau)return null
  let r=await geoFetch(src.plateau+'bldg_'+k+'.json',8000);if(!r.ok)return null;let j=await r.json();return plateauCover(j.cover)}catch(e){return null}}
function requestTile(i,j){
 let k=tkey(i,j),t=GEO.tiles.get(k)
 if(t)return t
 t={i,j,state:inGrid(i,j)?'queued':'outside',parts:[]};GEO.tiles.set(k,t)
 if(t.state=='queued')GEO.queue.push(t)
 return t}
function pump(){
 if(GEO.busy||!GEO.queue.length)return
 let [ci,cj]=GEO.focus||[0,0];GEO.queue.sort((a,b)=>Math.hypot(a.i-ci,a.j-cj)-Math.hypot(b.i-ci,b.j-cj))
 let t=GEO.queue.shift();if(GEO.tiles.get(tkey(t.i,t.j))!==t)return pump()
 GEO.busy=true;t.state='loading';GEO.hooks.status()
 return loadTileData(t.i,t.j).then(async({data,source})=>{t.cover=await loadCover(t.i,t.j);return {data,source}}).then(({data,source})=>new Promise(res=>setTimeout(res,0)).then(()=>{
  if(GEO.tiles.get(tkey(t.i,t.j))!==t)return
  let map=generateMap(data,t.i,t.j,{geo:true,cover:t.cover})
  if(!map.ways.length&&!map.solids.length&&!map.buildings.length){t.state='empty';t.source=source;GEO.hooks.status();return}
  addTile(t.i,t.j,map,source)})).catch(e=>{if(GEO.tiles.get(tkey(t.i,t.j))===t){t.state=e.missing?'missing':'error';t.error=e.message;GEO.hooks.status()}})
 .finally(()=>{GEO.busy=false;GEO.hooks.ready();return pump()})}
function geoFocus(x,z){
 let [ci,cj]=tile(x,z);GEO.focus=[ci,cj]
 for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++)requestTile(ci+di,cj+dj)
 for(let t of [...GEO.tiles.values()])if(Math.max(Math.abs(t.i-ci),Math.abs(t.j-cj))>2&&t.state!='loading'){if(t.state=='queued')GEO.queue=GEO.queue.filter(q=>q!==t);removeTile(t.i,t.j)}
 return pump()}
function geoReset(){for(let t of [...GEO.tiles.values()])removeTile(t.i,t.j);GEO.queue=[];GEO.walkers=[];GEO.graph=null;GEO.dirty=true}
function importTile(data,name=''){
 let m=String(name).match(/(-?\d+)_(-?\d+)/),ij=m?[+m[1],+m[2]]:Array.isArray(data&&data.tile)?data.tile:null
 if(!ij){let els=elementsOf(data),sx=0,sz=0,n=0;for(let e of els){let p=e.type=='node'?e:e.geometry&&e.geometry[0];if(p){let [x,z]=world(p.lon,p.lat);sx+=x;sz+=z;n++}}if(!n)throw Error('Aucune géométrie dans le fichier.');ij=tile(sx/n,sz/n)}
 elementsOf(data);GEO.sources.imported.set(tkey(...ij),data)
 let t=GEO.tiles.get(tkey(...ij));if(t){if(t.state=='queued')GEO.queue=GEO.queue.filter(q=>q!==t);if(t.state!='loading')removeTile(...ij)}
 return ij}
// Piétons et taxis : uniquement sur des arêtes validées (accès, niveau 0, hors bâtiment, tuiles chargées)
function carVariant(){let r=Math.random(),c=0,W=typeof CARS!='undefined'?CARS.weights:[.42,.16,.14,.28];for(let k=0;k<W.length;k++){c+=W[k];if(r<c)return k}return 0}
function geoActors(px,pz,dt,ped,car){
 let g=buildGraph(),W=GEO.walkers
 for(let k=W.length-1;k>=0;k--){let w=W[k];if(!GEO.graph.edges.includes(w.e)||Math.hypot(w.x-px,w.z-pz)>170)W.splice(k,1)}
 if(W.length<34){
  let cand=nodesNear(px,pz,110).filter(n=>n.level==0&&Math.hypot(n.x-px,n.z-pz)>22)
  for(let tries=0;tries<8&&cand.length&&W.length<34;tries++){
   let n=cand[(Math.random()*cand.length)|0],isCar=W.filter(w=>w.car).length<11&&Math.random()<.45
   let opts=n.adj.filter(e=>isCar?e.car&&!e.link&&edgeLoaded(e)&&e.level==0&&(e.dir==0||(e.a===n?e.dir>0:e.dir<0)):footEdgeOK(e,true)&&!e.link&&e.len>1)
   if(!opts.length)continue
   let e=opts[(Math.random()*opts.length)|0]
   W.push({e,from:n,t:0,car:isCar,speed:isCar?7+Math.random()*3:1.1+Math.random()*.5,side:isCar?-1:(Math.random()<.5?-1:1)*Math.random(),part:isCar?car:ped+((Math.random()*4)|0),x:n.x,z:n.z,a:0,variant:isCar?carVariant():0})}}
 let out=[]
 for(let w of W){
  let e=w.e,to=e.a===w.from?e.b:e.a
  // voiture : s'arrête si le joueur est devant elle dans sa voie
  let go=1;if(w.car&&w.sx!=null){let f=[-Math.sin(w.sa),-Math.cos(w.sa)],rx=px-w.sx,rz=pz-w.sz,al=rx*f[0]+rz*f[1],lat=Math.abs(rx*f[1]-rz*f[0]);if(al>0&&al<8.5&&lat<2.1)go=0}
  w.t+=w.speed*go*dt/(e.len||1)
  if(w.t>=1){
   let next=to.adj.filter(q=>q!==e&&!q.link&&(w.car?q.car&&edgeLoaded(q)&&q.level==0&&(q.dir==0||(q.a===to?q.dir>0:q.dir<0)):footEdgeOK(q,true)))
   if(next.length){w.e=next[(Math.random()*next.length)|0];w.from=to}else if(!w.car||e.dir==0){w.from=to}else{w.dead=true}
   w.t=0;e=w.e;to=e.a===w.from?e.b:e.a}
  let dx=to.x-w.from.x,dz=to.z-w.from.z,l=Math.hypot(dx,dz)||1,off=w.car?e.way.width/4:(e.way.width||2)*.3*w.side
  w.x=w.from.x+dx*w.t+dz/l*off;w.z=w.from.z+dz*w.t-dx/l*off;w.a=Math.atan2(-dx,-dz)
  // trajectoire lissée (virages en courbe, pas de rotation instantanée)
  if(w.car){if(w.sx==null){w.sx=w.x;w.sz=w.z;w.sa=w.a}else{let k=1-Math.exp(-dt/.45),ox=w.sx,oz=w.sz;w.sx+=(w.x-w.sx)*k;w.sz+=(w.z-w.sz)*k;let mx=w.sx-ox,mz=w.sz-oz
   if(Math.hypot(mx,mz)>1e-3){let ta=Math.atan2(-mx,-mz),da=Math.atan2(Math.sin(ta-w.sa),Math.cos(ta-w.sa));w.sa+=da*(1-Math.exp(-dt/.18))}}}
  let ox=w.car?w.sx:w.x,oz=w.car?w.sz:w.z
  if(!w.dead&&Math.hypot(ox-px,oz-pz)<(w.car?140:70)&&Math.hypot(ox-px,oz-pz)>(w.car?2.4:.9))out.push(w.car?[w.part,ox,oz,w.sa,w.variant]:[w.part,w.x,w.z,w.a])}
 GEO.walkers=W.filter(w=>!w.dead)
 return out}

/* ----- Export GLB : sommets locaux à chaque tuile, décalage porté une seule fois par le noeud ----- */
function buildGLB(items,png,extras={}){
 let enc=s=>new TextEncoder().encode(s),buffers=[],size=0
 let json={asset:{version:"2.0",generator:"Shareaza Tokyo V3",copyright:"© OpenStreetMap contributors | ODbL 1.0 | https://www.openstreetmap.org/copyright",extras},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],accessors:[],bufferViews:[],materials:[{name:'Crépuscule',doubleSided:true,extensions:{KHR_materials_unlit:{}},pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:1}}],textures:[{source:0}],extensionsUsed:['KHR_materials_unlit']}
 function add(b,stride){let o={buffer:0,byteOffset:size,byteLength:b.length};if(stride)o.byteStride=stride;let i=json.bufferViews.push(o)-1;buffers.push(b);size+=b.length;let n=(4-size%4)%4;buffers.push(new Uint8Array(n));size+=n;return i}
 for(let {name,data,translation} of items){
  if(!data.length)continue
  let id=add(new Uint8Array(data.buffer,data.byteOffset,data.byteLength),32),min=[Infinity,Infinity,Infinity],max=min.map(x=>-x)
  for(let j=0;j<data.length;j+=8)for(let k=0;k<3;k++){min[k]=Math.min(min[k],data[j+k]);max[k]=Math.max(max[k],data[j+k])}
  let attr=(offset,type,o={})=>json.accessors.push({bufferView:id,byteOffset:offset,componentType:5126,count:data.length/8,type,...o})-1
  let node={name,mesh:json.meshes.length};if(translation&&(translation[0]||translation[2]))node.translation=translation
  json.scenes[0].nodes.push(json.nodes.length);json.nodes.push(node);json.meshes.push({name,primitives:[{attributes:{POSITION:attr(0,'VEC3',{min,max}),COLOR_0:attr(12,'VEC3'),TEXCOORD_0:attr(24,'VEC2')},material:0}]})}
 json.images=[{bufferView:add(png),mimeType:'image/png'}];json.buffers=[{byteLength:size}]
 let s=enc(JSON.stringify(json)),l=Math.ceil(s.length/4)*4,head=new Uint32Array([0x46546c67,2,28+l+size,l,0x4e4f534a]),mid=new Uint32Array([size,0x004e4942])
 let out=new Uint8Array(28+l+size),o=0,put=b=>{out.set(b,o);o+=b.length}
 put(new Uint8Array(head.buffer));put(s);put(new Uint8Array(l-s.length).fill(32));put(new Uint8Array(mid.buffer));for(let b of buffers)put(b)
 return out}
function geoExportItems(){let items=[];for(let t of GEO.tiles.values())if(t.state=='ready')for(let p of t.parts)if(p.kind!='far'&&p.kind!='paint')items.push({name:p.name,data:p.data,translation:[600*t.i,0,600*t.j]});return items}
