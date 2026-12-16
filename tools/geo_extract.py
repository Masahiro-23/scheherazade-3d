#!/usr/bin/env python3
"""Extract real open map data (Overture Maps, built on OpenStreetMap) around each Balade place.

Writes public/geo/<id>.json in local metres: x = east, z = south, y = up, with
x = (lon - lon0) * 111319.49 * cos(lat0), z = (lat0 - lat) * 111319.49, clipped to +-230 m.
Only reads parquet footers + matching row groups from the public S3 bucket (no API key).
Usage: python3 tools/geo_extract.py [ids...]
"""
import json, math, os, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import pyarrow.fs as pafs, pyarrow.parquet as pq
from shapely import wkb

RELEASE = '2026-11-18.0'
BUCKET = 'overturemaps-us-west-2'
LIM = 230.0
K = 111319.49
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'public', 'geo')

def places():
    src = open(os.path.join(HERE, '..', 'src', 'worlds.js'), encoding='utf-8').read()
    out = []
    for m in re.finditer(r"id: '([a-z]+)', label: '([^']+)'.*?lat: ([\d.-]+), lon: ([\d.-]+)", src):
        out.append(dict(id=m[1], label=m[2], lat=float(m[3]), lon=float(m[4])))
    return out

def s3():
    os.environ.setdefault('AWS_CA_BUNDLE', os.path.expanduser('~/.ccr/ca-bundle.crt'))
    p = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
    return pafs.S3FileSystem(anonymous=True, region='us-west-2', **({'proxy_options': p} if p else {}))

def keys(prefix):
    out, tok = [], None
    while True:
        u = f'https://{BUCKET}.s3.amazonaws.com/?list-type=2&prefix={prefix}' + (f'&continuation-token={urllib.parse.quote(tok)}' if tok else '')
        x = urllib.request.urlopen(u, timeout=60).read().decode()
        out += [k for k in re.findall('<Key>([^<]*)', x) if k.endswith('.parquet')]
        m = re.search('<NextContinuationToken>([^<]*)', x)
        if not m: return out
        tok = m[1]

def bbox_of(pl, pad=12):
    r = LIM + pad
    dlat = r / K; dlon = r / (K * math.cos(math.radians(pl['lat'])))
    return (pl['lon'] - dlon, pl['lat'] - dlat, pl['lon'] + dlon, pl['lat'] + dlat)

def rg_index(fs, key):
    """row groups of one file with their bbox stats"""
    f = pq.ParquetFile(f'{BUCKET}/{key}', filesystem=fs)
    md = f.metadata
    names = [md.schema.column(i).path for i in range(md.num_columns)]
    ix = {n: names.index(n) for n in ('bbox.xmin', 'bbox.xmax', 'bbox.ymin', 'bbox.ymax')}
    rgs = []
    for g in range(md.num_row_groups):
        rg = md.row_group(g)
        st = {n: rg.column(i).statistics for n, i in ix.items()}
        if any(s is None or not s.has_min_max for s in st.values()): rgs.append((g, None)); continue
        rgs.append((g, (st['bbox.xmin'].min, st['bbox.ymin'].min, st['bbox.xmax'].max, st['bbox.ymax'].max)))
    return key, rgs

def hit(a, b): return a is None or (a[0] < b[2] and a[2] > b[0] and a[1] < b[3] and a[3] > b[1])

def fetch(fs, prefix, boxes, cols):
    ks = keys(prefix)
    print(f'  {prefix}: {len(ks)} files', file=sys.stderr)
    with ThreadPoolExecutor(32) as ex: idx = list(ex.map(lambda k: rg_index(fs, k), ks))
    jobs = {}
    for key, rgs in idx:
        for g, bb in rgs:
            for pid, box in boxes.items():
                if hit(bb, box): jobs.setdefault((key, g), set()).add(pid)
    print(f'  {len(jobs)} row groups to read', file=sys.stderr)
    def read(job):
        (key, g), pids = job
        t = pq.ParquetFile(f'{BUCKET}/{key}', filesystem=fs).read_row_group(g, columns=cols)
        rows = t.to_pylist(); res = {p: [] for p in pids}
        for r in rows:
            b = r['bbox']
            for p in pids:
                if hit((b['xmin'], b['ymin'], b['xmax'], b['ymax']), boxes[p]): res[p].append(r)
        return res
    out = {p: [] for p in boxes}
    with ThreadPoolExecutor(16) as ex:
        for res in ex.map(read, jobs.items()):
            for p, rows in res.items(): out[p] += rows
    return out

def proj(pl):
    c = math.cos(math.radians(pl['lat']))
    return lambda lon, lat: (round((lon - pl['lon']) * K * c, 2), round((pl['lat'] - lat) * K, 2))

def src_of(r):
    ds = sorted({(s or {}).get('dataset') or '?' for s in (r.get('sources') or [])})
    return '+'.join(ds)

def main():
    want = set(sys.argv[1:])
    pls = [p for p in places() if not want or p['id'] in want]
    boxes = {p['id']: bbox_of(p) for p in pls}
    fs = s3()
    print('buildings…', file=sys.stderr)
    B = fetch(fs, f'release/{RELEASE}/theme=buildings/type=building/', boxes,
              ['id', 'geometry', 'bbox', 'height', 'num_floors', 'roof_shape', 'class', 'subtype', 'names', 'sources', 'is_underground', 'has_parts'])
    print('segments…', file=sys.stderr)
    S = fetch(fs, f'release/{RELEASE}/theme=transportation/type=segment/', boxes,
              ['id', 'geometry', 'bbox', 'subtype', 'class', 'subclass', 'road_flags', 'access_restrictions', 'level_rules', 'road_surface', 'names', 'sources'])
    print('places…', file=sys.stderr)
    P = fetch(fs, f'release/{RELEASE}/theme=places/type=place/', boxes, ['id', 'geometry', 'bbox', 'basic_category', 'taxonomy', 'names', 'confidence', 'operating_status'])
    os.makedirs(OUT, exist_ok=True)
    for pl in pls:
        T = proj(pl); pid = pl['id']
        inside = lambda pts: any(abs(x) <= LIM and abs(z) <= LIM for x, z in pts)
        blds = []
        for r in B[pid]:
            if r.get('is_underground'): continue
            g = wkb.loads(r['geometry'])
            polys = list(g.geoms) if g.geom_type == 'MultiPolygon' else [g] if g.geom_type == 'Polygon' else []
            for poly in polys:
                pts = [T(*c) for c in list(poly.exterior.coords)[:-1]]
                if len(pts) < 3 or not inside(pts): continue
                h, hs = r.get('height'), 'height'
                if not h and r.get('num_floors'): h, hs = r['num_floors'] * 3.2 + 0.8, 'floors'
                if not h: h, hs = None, 'none'
                blds.append({'id': r['id'][:16], 'pts': pts, 'h': round(h, 1) if h else None, 'hsrc': hs,
                             'cls': r.get('class') or r.get('subtype'), 'roof': r.get('roof_shape'),
                             'name': ((r.get('names') or {}).get('primary') or '')[:40], 'src': src_of(r), 'holes': [[T(*c) for c in list(h.coords)[:-1]] for h in poly.interiors if len(h.coords) > 3]})
        segs = []
        for r in S[pid]:
            g = wkb.loads(r['geometry'])
            lines = list(g.geoms) if g.geom_type == 'MultiLineString' else [g]
            for ln in lines:
                pts = [T(*c) for c in ln.coords]
                if len(pts) < 2 or not inside(pts): continue
                fl = sorted({f for rf in (r.get('road_flags') or []) for f in (rf.get('values') or [])})
                acc = [a.get('access_type') for a in (r.get('access_restrictions') or []) if not a.get('when')]
                lvl = sorted({lr.get('value') for lr in (r.get('level_rules') or []) if lr.get('value') is not None})
                segs.append({'id': r['id'][:16], 'kind': r.get('subtype'), 'cls': r.get('class'), 'sub': r.get('subclass'),
                             'pts': pts, 'flags': fl, 'access': acc, 'level': lvl, 'name': ((r.get('names') or {}).get('primary') or '')[:40]})
        pois = []
        for r in P[pid]:
            g = wkb.loads(r['geometry']); x, z = T(g.x, g.y)
            if abs(x) > LIM or abs(z) > LIM or (r.get('confidence') or 0) < 0.5: continue
            if r.get('operating_status') not in (None, 'open'): continue
            tx = r.get('taxonomy') or {}
            pois.append({'x': x, 'z': z, 'cat': r.get('basic_category') or tx.get('primary'), 'tax': tx.get('primary'), 'name': ((r.get('names') or {}).get('primary') or '')[:40], 'conf': round(r.get('confidence') or 0, 2)})
        doc = {'id': pid, 'label': pl['label'], 'lat0': pl['lat'], 'lon0': pl['lon'], 'limit': LIM,
               'frame': 'x=east y=up z=south, metres; x=(lon-lon0)*111319.49*cos(lat0), z=(lat0-lat)*111319.49',
               'release': f'Overture Maps {RELEASE}',
               'license': 'Buildings & segments: ODbL (© OpenStreetMap contributors, Overture Maps Foundation); other building sources and places: CDLA-Permissive-2.0 / Apache-2.0, see overturemaps.org/attribution',
               'buildings': blds, 'segments': segs, 'places': pois}
        with open(os.path.join(OUT, f'{pid}.json'), 'w', encoding='utf-8') as f: json.dump(doc, f, ensure_ascii=False, separators=(',', ':'))
        print(f'{pid}: {len(blds)} buildings, {len(segs)} segments, {len(pois)} places', file=sys.stderr)

if __name__ == '__main__':
    import urllib.parse
    main()
