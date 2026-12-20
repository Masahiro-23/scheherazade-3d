from extract import *
import random
for _ in range(500):
    x,z=[random.randrange(-17000,13000) for _ in range(2)]
    a,b=local(*geo(x,z));assert abs(a-x)<1e-6 and abs(b-z)<1e-6
    i,j=tile(x,z);assert -300<=x-600*i<300 and -300<=z-600*j<300
assert tile(-300,-300)==(0,0) and tile(300,300)==(1,1)
def way(uid,tag,points):return dict(type='way',id=uid,tags=tag,geometry=[dict(zip(['lon','lat'],geo(x,z))) for x,z in points])
sample=[way(1,{'building':'yes','building:levels':'3'},[(10,10),(20,10),(20,20),(10,20),(10,10)]),way(2,{'highway':'primary'},[(0,-120),(0,120)]),dict(type='node',id=1,lon=LON,lat=LAT,tags={'highway':'crossing'})]
with tempfile.TemporaryDirectory() as d:
    convert({'elements':sample+[sample[0]]},0,0,d)
    assert len(json.loads(Path(d,'0_0.geojson').read_text())['features'])==3
    assert len(json.loads(Path(d,'Shibuya-V2.json').read_text())['elements'])==2
    for page in [p for p in ['Shareaza-Tokyo-V3.html','Shareaza-Tokyo-V2.html'] if Path(p).exists()]:
        src=Path(page).read_text().split('<script>')[1].split('const canvas=document')[0]
        script=src+'\nconst m=generateMap('+Path(d,'Shibuya-V2.json').read_text()+');if(m.buildings.length!==1||m.roads.length!==1||!geoBlock(m,15,15,.2))throw Error("test");console.log("'+page+' : lecteur V2 OK");'
        subprocess.run(['node'],input=script,text=True,check=True)
