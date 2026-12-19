// Fabrique la carte libre d'un quartier (public/geo/<id>.json + <id>.glb) depuis OpenStreetMap (API Overpass).
// Même format que les cartes déjà livrées : x = est, y = haut, z = sud, en mètres autour de (lat0, lon0).
//
//   node tools/osm_geo.mjs <id> <lat> <lon> [rayon_m=230] "<nom affiché>"
//   ex. node tools/osm_geo.mjs daimon 35.6569 139.7537 230 "Tokyo · Daimon"
//
// Données © OpenStreetMap contributors (ODbL) : le crédit est affiché dans le jeu.
import { writeFileSync, mkdirSync } from 'node:fs';
import { ShapeUtils, Vector2 } from 'three';

const [id, latS, lonS, rS = '230', label = ''] = process.argv.slice(2);
if (!id || !latS || !lonS) { console.error('usage : node tools/osm_geo.mjs <id> <lat> <lon> [rayon] [nom]'); process.exit(1); }
const lat0 = +latS, lon0 = +lonS, LIMIT = +rS, M = 111319.49, DEG = Math.PI / 180;
const kx = M * Math.cos(lat0 * DEG);
const loc = (lat, lon) => [+((lon - lon0) * kx).toFixed(2), +((lat0 - lat) * M).toFixed(2)];
const pad = LIMIT + 60;
const bbox = [lat0 - pad / M, lon0 - pad / kx, lat0 + pad / M, lon0 + pad / kx].map((v) => v.toFixed(6)).join(',');

const query = `[out:json][timeout:120];
(
  way["building"](${bbox});
  relation["building"]["type"="multipolygon"](${bbox});
  way["highway"](${bbox});
  way["railway"~"^(rail|subway|light_rail|monorail)$"](${bbox});
  node["amenity"](${bbox}); node["shop"](${bbox}); node["tourism"](${bbox});
  way["amenity"](${bbox}); way["shop"](${bbox});
);
out body geom;`;

// serveurs Overpass publics : on essaie le suivant si l'un est surchargé
const SERVERS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
let osm = null;
for (let attempt = 0; attempt < 6 && !osm; attempt++) {
  const url = SERVERS[attempt % SERVERS.length];
  try {
    const res = await fetch(url, {
      method: 'POST', headers: { 'User-Agent': 'scheherazade-openworld-geo/1.0', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'data=' + encodeURIComponent(query),
    });
    if (!res.ok) throw new Error(res.status);
    osm = await res.json();
  } catch (e) {
    console.warn(`Overpass (${url}) : ${e.message}, nouvel essai…`);
    await new Promise((r) => setTimeout(r, 4000 * (attempt + 1)));
  }
}
if (!osm) throw new Error('Overpass indisponible');

const inside = (pts) => pts.some(([x, z]) => Math.abs(x) < LIMIT + 30 && Math.abs(z) < LIMIT + 30);
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const ring = (geom) => { const p = geom.map((g) => loc(g.lat, g.lon)); if (p.length > 1 && p[0][0] === p.at(-1)[0] && p[0][1] === p.at(-1)[1]) p.pop(); return p; };
const area = (p) => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] * p[i][1] - p[i][0] * p[j][1]); return a / 2; };

// hauteur : la vraie (height / building:levels) sinon une hauteur plausible pour Tokyo selon le type
function height(t, key) {
  const h = parseFloat(t.height || t['building:height']);
  if (h > 2) return { h, src: 'height' };
  const lv = parseFloat(t['building:levels']);
  if (lv > 0) return { h: lv * 3.3 + 1, src: 'levels' };
  const r = (hash(key) % 1000) / 1000;
  const base = { house: [6, 9], detached: [6, 9], residential: [9, 24], apartments: [18, 40], commercial: [14, 36], office: [20, 45], retail: [8, 16], temple: [8, 12], shrine: [5, 8], garage: [3, 5], roof: [3, 4] }[t.building] || [9, 22];
  return { h: +(base[0] + (base[1] - base[0]) * r).toFixed(1), src: 'estimate' };
}

const buildings = [], segments = [], places = [];
const KONBINI = ['Konbini 24', 'Hoshi Mart', 'Sakura Store', 'Daimon Mart', 'Tsuki 24'];
for (const e of osm.elements) {
  const t = e.tags || {};
  if (t.building && t.building !== 'no' && !t['building:part']) {
    if (t.location === 'underground' || t.layer < 0) continue;
    // portes monumentales (Daimon…) : modélisées à part dans le jeu, sinon un bloc plein barrerait la rue
    if (t.historic === 'city_gate' || t.building === 'gate' || t.building === 'roof') continue;
    let outer = null, holes = [];
    if (e.type === 'way' && e.geometry) outer = ring(e.geometry);
    else if (e.type === 'relation') {
      const outs = (e.members || []).filter((m) => m.role === 'outer' && m.geometry);
      if (!outs.length) continue;
      outer = ring(outs.sort((a, b) => b.geometry.length - a.geometry.length)[0].geometry);
      holes = (e.members || []).filter((m) => m.role === 'inner' && m.geometry).map((m) => ring(m.geometry));
    }
    if (!outer || outer.length < 3 || !inside(outer) || Math.abs(area(outer)) < 4) continue;
    if (area(outer) > 0) outer.reverse(); // sens unique pour toutes les empreintes
    const { h, src } = height(t, e.type + e.id);
    buildings.push({ id: `osm-${e.type[0]}${e.id}`, pts: outer, h, hsrc: src, cls: t.building === 'yes' ? null : t.building, roof: t['roof:shape'] || null, name: t['name:en'] || t.name || null, src: 'OpenStreetMap', holes });
  } else if (t.highway && e.type === 'way' && e.geometry) {
    if (/motorway|construction|proposed|platform|elevator|corridor/.test(t.highway) || t.tunnel === 'yes' || t.indoor === 'yes' || (t.bridge === 'yes' && (+t.layer || 0) > 1)) continue;
    const pts = e.geometry.map((g) => loc(g.lat, g.lon));
    if (!inside(pts)) continue;
    const sub = t.footway === 'sidewalk' ? 'sidewalk' : t.footway === 'crossing' ? 'crosswalk' : t.service === 'alley' ? 'alley' : null;
    const cls = t.highway.replace(/_link$/, '');
    const width = parseFloat(t.width) || null, lanes = parseInt(t.lanes) || null; // largeur réelle de la chaussée quand OSM la donne
    segments.push({ id: `osm-w${e.id}`, kind: 'road', cls, sub, pts, name: t['name:en'] || t.name || null, ...(width ? { width } : {}), ...(lanes ? { lanes } : {}) });
  } else if (t.railway && e.type === 'way' && e.geometry) {
    if (t.tunnel === 'yes') continue;
    const pts = e.geometry.map((g) => loc(g.lat, g.lon));
    if (inside(pts)) segments.push({ id: `osm-w${e.id}`, kind: 'rail', cls: t.railway, sub: null, pts });
  }
  if ((t.amenity || t.shop || t.tourism) && !t.building) {
    const c = e.type === 'node' ? e : e.bounds ? { lat: (e.bounds.minlat + e.bounds.maxlat) / 2, lon: (e.bounds.minlon + e.bounds.maxlon) / 2 } : null;
    if (!c) continue;
    const [x, z] = loc(c.lat, c.lon);
    if (Math.abs(x) > LIMIT || Math.abs(z) > LIMIT) continue;
    let cat = t.shop ? (t.shop === 'convenience' ? 'convenience_store' : t.shop + '_shop') : t.amenity || t.tourism;
    if (t.amenity === 'restaurant' && /ramen|noodle/.test(t.cuisine || '')) cat = 'ramen_restaurant';
    else if (t.amenity === 'restaurant' && t.cuisine) cat = t.cuisine.split(';')[0] + '_restaurant';
    if (t.amenity === 'vending_machine') cat = 'vending_machine' + (t.vending ? '_' + t.vending.split(';')[0] : '');
    if (/parking|bicycle_parking|waste|bench|toilets|post_box|telephone|atm/.test(cat)) continue;
    // marques déposées (FamilyMart, 7-Eleven, McDonald's…) : jamais dans le jeu, on garde la sorte de commerce
    // avec un nom inventé pour les konbini, sans nom pour les autres
    let name = t['name:en'] || t.name || '';
    if (t.brand || t['brand:wikidata'] || /family ?mart|famima|7-eleven|seven|lawson|ministop|daily yamazaki|newdays|mcdonald|starbucks|doutor|tully|yoshinoya|sukiya|matsuya|kfc|burger king|mos burger|subway|coca|suntory|kirin|asahi|dydo|ito ?en/i.test(name))
      name = cat === 'convenience_store' ? KONBINI[hash(String(e.id)) % KONBINI.length] : '';
    places.push({ x, z, cat, tax: cat, name, conf: 1 });
  }
}

// ---- GLB : chaque bâtiment extrudé (murs + toit triangulé), nommé d'après son id ----
const meshes = [];
for (const b of buildings) {
  const pos = [], nor = [];
  const tri = (a, c, d, n) => { pos.push(...a, ...c, ...d); for (let k = 0; k < 3; k++) nor.push(...n); };
  for (const ringPts of [b.pts, ...b.holes]) {
    const n = ringPts.length;
    // sens des murs : vers l'extérieur pour l'empreinte, vers l'intérieur de la cour pour les trous
    const sign = (area(ringPts) < 0 ? 1 : -1) * (ringPts === b.pts ? 1 : -1);
    for (let i = 0; i < n; i++) {
      const [ax, az] = ringPts[i], [bx, bz] = ringPts[(i + 1) % n];
      const L = Math.hypot(bx - ax, bz - az) || 1;
      // normale extérieure d'un anneau horaire (x est, z sud, vu de dessus)
      const nx = -(bz - az) / L * sign, nz = (bx - ax) / L * sign;
      const A0 = [ax, 0, az], B0 = [bx, 0, bz], A1 = [ax, b.h, az], B1 = [bx, b.h, bz];
      const nrm = [nx, 0, nz];
      // ordre des sommets cohérent avec la normale
      const cr = (u, v, w) => { const e1 = [v[0] - u[0], v[1] - u[1], v[2] - u[2]], e2 = [w[0] - u[0], w[1] - u[1], w[2] - u[2]]; return [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; };
      const c = cr(A0, B0, B1);
      if (c[0] * nx + c[2] * nz >= 0) { tri(A0, B0, B1, nrm); tri(A0, B1, A1, nrm); }
      else { tri(A0, B1, B0, nrm); tri(A0, A1, B1, nrm); }
    }
  }
  // toit : triangulation de l'empreinte (avec cours intérieures), face vers le haut
  const contour = b.pts.map(([x, z]) => new Vector2(x, z));
  const holes = b.holes.filter((h) => h.length >= 3).map((h) => h.map(([x, z]) => new Vector2(x, z)));
  const flat = [...contour, ...holes.flat()];
  for (const [i, j, k] of ShapeUtils.triangulateShape(contour, holes)) {
    const a = flat[i], c = flat[j], d = flat[k];
    // y vers le haut : (c - a) x (d - a) doit avoir une composante y positive
    const up = (d.x - a.x) * (c.y - a.y) - (c.x - a.x) * (d.y - a.y);
    const A = [a.x, b.h, a.y], C = [c.x, b.h, c.y], D = [d.x, b.h, d.y];
    if (up >= 0) tri(A, C, D, [0, 1, 0]); else tri(A, D, C, [0, 1, 0]);
  }
  if (pos.length) meshes.push({ name: b.id, pos: new Float32Array(pos), nor: new Float32Array(nor) });
}

function glb(meshes, sceneName) {
  const views = [], accessors = [], gMeshes = [], nodes = [], chunks = [];
  let off = 0;
  const addView = (arr) => { const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); views.push({ buffer: 0, byteOffset: off, byteLength: buf.length, target: 34962 }); chunks.push(buf); off += buf.length; const padLen = (4 - (off % 4)) % 4; if (padLen) { chunks.push(Buffer.alloc(padLen)); off += padLen; } return views.length - 1; };
  meshes.forEach((m, i) => {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let k = 0; k < m.pos.length; k++) { const a = k % 3; if (m.pos[k] < min[a]) min[a] = m.pos[k]; if (m.pos[k] > max[a]) max[a] = m.pos[k]; }
    const vp = addView(m.pos), vn = addView(m.nor);
    accessors.push({ bufferView: vp, componentType: 5126, count: m.pos.length / 3, type: 'VEC3', min, max });
    accessors.push({ bufferView: vn, componentType: 5126, count: m.nor.length / 3, type: 'VEC3' });
    gMeshes.push({ name: m.name, primitives: [{ attributes: { POSITION: accessors.length - 2, NORMAL: accessors.length - 1 } }] });
    nodes.push({ name: m.name, mesh: i });
  });
  const bin = Buffer.concat(chunks);
  const json = { asset: { version: '2.0', generator: 'scheherazade osm_geo.mjs' }, scenes: [{ name: sceneName, nodes: nodes.map((_, i) => i) }], scene: 0, nodes, meshes: gMeshes, accessors, bufferViews: views, buffers: [{ byteLength: bin.length }] };
  let js = Buffer.from(JSON.stringify(json));
  js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  const header = Buffer.alloc(12); header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
  const h1 = Buffer.alloc(8); h1.writeUInt32LE(js.length, 0); h1.writeUInt32LE(0x4e4f534a, 4);
  const h2 = Buffer.alloc(8); h2.writeUInt32LE(bin.length, 0); h2.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([header, h1, js, h2, bin]);
}

const out = new URL('../public/geo/', import.meta.url);
mkdirSync(out, { recursive: true });
const doc = {
  id, label: label || id, lat0, lon0, limit: LIMIT,
  frame: 'x=east y=up z=south, metres; x=(lon-lon0)*111319.49*cos(lat0), z=(lat0-lat)*111319.49',
  release: 'OpenStreetMap (Overpass API) ' + new Date().toISOString().slice(0, 10),
  license: 'ODbL, © OpenStreetMap contributors',
  buildings, segments, places,
};
writeFileSync(new URL(id + '.json', out), JSON.stringify(doc));
writeFileSync(new URL(id + '.glb', out), glb(meshes, id));
console.log(`${id} : ${buildings.length} bâtiments, ${segments.length} rues / voies, ${places.length} lieux`);
