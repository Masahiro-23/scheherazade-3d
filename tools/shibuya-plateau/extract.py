"""Python 3.9+. Shareaza Tokyo V3 · extraction d'une ou plusieurs tuiles de 600 m.
python3 extract.py 0 0 online                 une tuile via Overpass (requête unique, polie)
python3 extract.py -1:1 -1:1 online           les 9 cases autour de Shibuya, une requête toutes les 8 s
python3 extract.py 0 0 reponse.json           réponse Overpass déjà téléchargée (elements + geometry)
python3 extract.py 1 0 kanto-latest.osm.pbf   extrait Geofabrik local avec osmium-tool (traitement en série)
Sorties : tiles/I_J.geojson (enrichi) et tiles/Shibuya-V2.json (lecteur V2, case 0,0 seulement)."""
import json, math, sys, time, urllib.request, urllib.parse, urllib.error, tempfile, subprocess, xml.etree.ElementTree as ET
from pathlib import Path
LAT,LON=35.6595,139.7005
PAD=55
SERVERS=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter']
NODE_TAGS={'highway':{'crossing','traffic_signals','street_lamp'},'amenity':{'vending_machine','restaurant','cafe','fast_food','bar','pub'}}
def geo(x,z):return [LON+x/90546,LAT-z/110958]
def local(lon,lat):return [(lon-LON)*90546,(LAT-lat)*110958]
def tile(x,z):return math.floor((x+300)/600),math.floor((z+300)/600)
def bounds(i,j,r=300+PAD):
    west,south=geo(600*i-r,600*j+r);east,north=geo(600*i+r,600*j-r)
    return [west,south,east,north]
def query(i,j):
    w,s,e,n=bounds(i,j)
    b=f'({s:.8f},{w:.8f},{n:.8f},{e:.8f})'
    return ('[out:json][timeout:90];('+''.join('way["'+k+'"]'+b+';' for k in ['building','highway','railway','waterway','leisure','natural','landuse'])
        +'relation["type"="multipolygon"]["building"]'+b+';relation["type"="multipolygon"]["natural"="water"]'+b+';relation["type"="multipolygon"]["leisure"]'+b+';'
        +'node["highway"~"^(crossing|traffic_signals|street_lamp)$"]'+b+';node["amenity"~"^(vending_machine|restaurant|cafe|fast_food|bar|pub)$"]'+b+';node["shop"]'+b+';);out geom;')
def wanted_node(tags):return any(tags.get(k) in v for k,v in NODE_TAGS.items()) or 'shop' in tags
def node_layer(tags):
    if tags.get('highway') in NODE_TAGS['highway']:return tags['highway']
    if tags.get('amenity')=='vending_machine':return 'vending_machine'
    return 'poi'
def rings(lines):
    """Assemble les membres « outer » d'un multipolygone en anneaux fermés (les trous sont ignorés)."""
    pool=[l[:] for l in lines if len(l)>1];out=[]
    while pool:
        cur=pool.pop(0);grew=True
        while grew and not (len(cur)>=4 and cur[0]==cur[-1]):
            grew=False
            for k,w in enumerate(pool):
                if w[0]==cur[-1]:cur=cur+w[1:]
                elif w[-1]==cur[-1]:cur=cur+w[-2::-1]
                elif w[-1]==cur[0]:cur=w+cur[1:]
                elif w[0]==cur[0]:cur=w[::-1]+cur[1:]
                else:continue
                pool.pop(k);grew=True;break
        if len(cur)>=4 and cur[0]==cur[-1]:out.append(cur)
    return out
def xml(path):
    root=ET.parse(path).getroot()
    nodes={n.get('id'):dict(lon=float(n.get('lon')),lat=float(n.get('lat'))) for n in root.findall('node')}
    ways={};result=[]
    for el in root:
        tags={t.get('k'):t.get('v') for t in el.findall('tag')}
        if el.tag=='node' and wanted_node(tags):result.append(dict(type='node',id=int(el.get('id')),tags=tags,**nodes[el.get('id')]))
        if el.tag=='way':
            pts=[nodes.get(a.get('ref')) for a in el.findall('nd')]
            if len(pts)>1 and None not in pts:
                ways[el.get('id')]=pts
                if tags:result.append(dict(type='way',id=int(el.get('id')),tags=tags,geometry=pts))
        if el.tag=='relation' and tags.get('type')=='multipolygon':
            members=[dict(type='way',role=m.get('role'),geometry=ways.get(m.get('ref'))) for m in el.findall('member') if m.get('type')=='way']
            result.append(dict(type='relation',id=int(el.get('id')),tags=tags,members=[m for m in members if m['geometry']]))
    return dict(elements=result)
def overpass(i,j):
    err=[]
    for url in SERVERS:
        for attempt in range(8):
            try:
                req=urllib.request.Request(url,data=urllib.parse.urlencode({'data':query(i,j)}).encode(),headers={'User-Agent':'ShareazaCarto/1.0'})
                with urllib.request.urlopen(req,timeout=180) as response:body=response.read()
                try:return json.loads(body)
                except ValueError:  # page HTML d'erreur renvoyée par un serveur surchargé : nouvel essai
                    err.append(f'{url} réponse non JSON');time.sleep(4+4*attempt);continue
            except urllib.error.HTTPError as e:
                err.append(f'{url} HTTP {e.code}')
                if e.code in (429,502,503,504):time.sleep(15*(attempt+1));continue
                break
            except Exception as e:
                err.append(f'{url} {e}');break
    raise RuntimeError('Overpass indisponible : '+' · '.join(err))
def load(src,i,j):
    if src=='online':return overpass(i,j)
    if src.endswith('.pbf'):
        with tempfile.TemporaryDirectory() as d:
            f=d+'/tile.osm.pbf';o=d+'/tile.osm'
            subprocess.run(['osmium','extract','-b',','.join(map(str,bounds(i,j))),'-s','smart',src,'-o',f],check=True)
            subprocess.run(['osmium','tags-filter',f,'w/building','w/highway','w/railway','w/waterway','w/leisure','w/natural','w/landuse','r/building','r/natural=water','r/leisure',
                'n/highway=crossing,traffic_signals,street_lamp','n/amenity=vending_machine,restaurant,cafe,fast_food,bar,pub','n/shop','-o',o],check=True)
            return xml(o)
    if src.endswith('.osm'):return xml(src)
    return json.loads(Path(src).read_text(encoding='utf8'))
def save(path,data):Path(path).write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
def convert(data,i,j,out,source=''):
    if data.get('remark') and not data.get('elements'):raise ValueError(data['remark'])
    if not isinstance(data.get('elements'),list):raise ValueError('Réponse vide ou format non reconnu')
    features=[];seen=set();v2=[];holes=0
    for el in data['elements']:
        typ=el.get('type','way');tags=el.get('tags',{});key=typ+'/'+str(el['id'])
        if key in seen:continue
        if typ=='node':
            if not wanted_node(tags) or 'lon' not in el:continue
            g=dict(type='Point',coordinates=[el['lon'],el['lat']]);layer=node_layer(tags)
        elif typ=='way':
            pts=[[p['lon'],p['lat']] for p in el.get('geometry',[]) if p]
            if len(pts)<2 or len(pts)!=len(el.get('geometry',[])):continue
            closed=len(pts)>=4 and pts[0]==pts[-1]
            layer=next((k for k in ['building','highway','railway','waterway','natural','leisure','landuse'] if k in tags),'other')
            if layer=='building' and tags['building']=='no':continue
            area=closed and (layer in ['building','landuse','leisure'] or tags.get('natural')=='water' or tags.get('area')=='yes' or (tags.get('highway')=='pedestrian' and tags.get('area')!='no'))
            g=dict(type='Polygon' if area else 'LineString',coordinates=[pts] if area else pts)
            if layer in ('building','highway'):v2.append(el)
        elif typ=='relation':
            outer=[[[p['lon'],p['lat']] for p in m['geometry']] for m in el.get('members',[]) if m.get('type')=='way' and m.get('role') in ('outer','') and m.get('geometry') and all(m['geometry'])]
            holes+=sum(1 for m in el.get('members',[]) if m.get('role')=='inner')
            rr=rings(outer)
            if not rr:continue
            layer=next((k for k in ['building','natural','leisure','landuse'] if k in tags),'other')
            g=dict(type='MultiPolygon',coordinates=[[r] for r in rr])
        else:continue
        seen.add(key);features.append(dict(type='Feature',id=key,properties={'layer':layer,'tags':tags},geometry=g))
    if not features:raise ValueError('Aucune géométrie exploitable.')
    out=Path(out);out.mkdir(exist_ok=True,parents=True)
    meta=dict(tile=[i,j],bbox=bounds(i,j),tileSize=600,pad=PAD,origin=[LON,LAT],source=source,osmBase=(data.get('osm3s') or {}).get('timestamp_osm_base'),generated=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),innerRingsIgnored=holes)
    save(out/f'{i}_{j}.geojson',dict(type='FeatureCollection',attribution='© OpenStreetMap contributors, ODbL 1.0, https://www.openstreetmap.org/copyright',**meta,features=features))
    if i==j==0 and v2:save(out/'Shibuya-V2.json',dict(elements=v2))
    print(len(features),'géométries dans',out/f'{i}_{j}.geojson')
    return len(features)
def span(s):
    a,_,b=s.partition(':');return range(int(a),int(b or a)+1)
if __name__=='__main__':
    if len(sys.argv)!=4:sys.exit(__doc__)
    cells=[(i,j) for j in span(sys.argv[2]) for i in span(sys.argv[1])]
    for n,(i,j) in enumerate(cells):
        if n and sys.argv[3]=='online':time.sleep(8)
        try:convert(load(sys.argv[3],i,j),i,j,'tiles',source=sys.argv[3] if sys.argv[3]!='online' else 'Overpass API')
        except Exception as e:print(f'Case {i},{j} indisponible : {e}',file=sys.stderr)
