// Street layout for the open world: real buildings and streets from OpenStreetMap (Overpass API),
// or a generated town when the map cannot be reached (offline). Everything in metres around the centre:
// x = east, z = south (so -z is north), y = up.

export let DATA_R = 150;   // map data loaded around the centre
export let WALK_R = 95;    // how far the player may walk
// the geographic mode uses the bundled 230 m data: bigger grid, bigger walk
export function setRadii(data, walk) { DATA_R = data; WALK_R = walk; }
export const CELL = 0.5;     // collision grid resolution (m)

const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];

// lat/lon -> local metres
export function projector(lat0, lon0) {
  const kx = 111320 * Math.cos(lat0 * Math.PI / 180), kz = 110574;
  return (lat, lon) => [(lon - lon0) * kx, -(lat - lat0) * kz];
}

function polyArea(p) { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] * p[i][1] - p[i][0] * p[j][1]); return a / 2; }

function heightOf(tags, rnd, levels) {
  const h = parseFloat(tags.height);
  if (h > 2 && h < 120) return h;
  const l = parseFloat(tags['building:levels']);
  if (l > 0 && l < 40) return l * 3.2 + 0.8;
  if (tags.building === 'church' || tags.building === 'cathedral' || tags.amenity === 'place_of_worship') return 14 + rnd() * 8;
  if (/^(roof|carport|kiosk|shed|garage)$/.test(tags.building || '')) return 3;
  return (levels[0] + Math.floor(rnd() * (levels[1] - levels[0] + 1))) * 3.2 + 0.8;
}

const ROAD_W = { primary: 11, secondary: 9, tertiary: 8, residential: 6.5, unclassified: 6, living_street: 5, service: 4, pedestrian: 6, footway: 2.6, path: 2, steps: 2.4, cycleway: 2.4, trunk: 12, primary_link: 8, secondary_link: 7 };

const CAR_ROADS = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'trunk', 'primary_link', 'secondary_link', 'living_street']);

// OSM tags -> 'cafe' (terrace with tables), 'market' (fruit stalls), 'shop' (awning + display)
export function poiKind(t) {
  const a = t.amenity, s = t.shop;
  if (/^(cafe|restaurant|bar|pub|fast_food|ice_cream|biergarten)$/.test(a || '')) return 'cafe';
  if (a === 'marketplace' || /^(greengrocer|farm|spices|deli|butcher|seafood)$/.test(s || '')) return 'market';
  if (s && /^(bakery|convenience|pastry|confectionery|clothes|gift|souvenir|jewelry|books|florist|tea|coffee|shoes|bag|craft|antiques|art|fabric|carpet|beverages|kiosk|newsagent|variety_store|general)$/.test(s)) return 'shop';
  return null;
}

function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function seedOf(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; }

// Overpass JSON -> { buildings: [{ pts: [[x,z]...] (counter-clockwise), h }], roads: [{ pts, w }], source: 'osm' }
export function parseOverpass(json, world) {
  const P = projector(world.lat, world.lon);
  const rnd = mulberry(seedOf(world.id));
  const buildings = [], roads = [], pois = [];
  for (const el of json.elements || []) {
    const t = el.tags || {};
    // shops and cafés: what the street is made of (stalls, terraces)
    const kind = poiKind(t);
    if (kind) {
      let c = null;
      if (el.type === 'node' && el.lat !== undefined) c = P(el.lat, el.lon);
      else if (el.center) c = P(el.center.lat, el.center.lon);
      else if (el.geometry && el.geometry.length) { const g = el.geometry.map((q) => P(q.lat, q.lon)); c = [g.reduce((a, q) => a + q[0], 0) / g.length, g.reduce((a, q) => a + q[1], 0) / g.length]; }
      if (c && Math.hypot(c[0], c[1]) < DATA_R) pois.push({ x: c[0], z: c[1], kind, name: (t.name || '').slice(0, 40) });
      if (el.type === 'node') continue;
    }
    if (el.type !== 'way' || !el.geometry || el.geometry.length < 2) continue;
    const pts = el.geometry.map((g) => P(g.lat, g.lon));
    if (t.building || t['building:part']) {
      if (pts.length < 4) continue;
      const f = pts[0], l = pts[pts.length - 1];
      if (Math.hypot(f[0] - l[0], f[1] - l[1]) < 0.01) pts.pop();
      if (pts.length < 3) continue;
      const a = polyArea(pts);
      if (Math.abs(a) < 6) continue;
      // in this frame (z = south), a negative shoelace area is counter-clockwise seen from above
      if (a > 0) pts.reverse();
      if (pts.every((p) => Math.hypot(p[0], p[1]) > DATA_R + 30)) continue;
      buildings.push({ pts, h: heightOf(t, rnd, world.look.levels), id: el.id });
    } else if (t.highway && ROAD_W[t.highway]) {
      roads.push({ pts, w: ROAD_W[t.highway] * (t.highway === 'pedestrian' && t.area === 'yes' ? 0 : 1), hw: t.highway, cars: CAR_ROADS.has(t.highway) && t.access !== 'no' && t.motor_vehicle !== 'no' });
    }
  }
  return { buildings, roads: roads.filter((r) => r.w > 0), pois, source: 'osm' };
}

export async function fetchOSM(world, opts = {}) {
  const A = `(around:${DATA_R},${world.lat},${world.lon})`;
  const q = `[out:json][timeout:25];(way["building"]${A};way["building:part"]${A};way["highway"]${A};node["amenity"~"^(cafe|restaurant|bar|pub|fast_food|ice_cream|marketplace)$"]${A};way["amenity"="marketplace"]${A};node["shop"]${A};);out geom;`;
  let lastErr = null;
  for (const url of opts.endpoints || OVERPASS) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), opts.timeout || 14000);
    try {
      const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctl.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const json = await r.json();
      const city = parseOverpass(json, world);
      if (city.buildings.length < 5) throw new Error('trop peu de bâtiments');
      return city;
    } catch (e) { lastErr = e; } finally { clearTimeout(timer); }
  }
  throw lastErr || new Error('carte indisponible');
}

// A generated little town around a central square, when the real map is not available.
export function proceduralCity(world) {
  const rnd = mulberry(seedOf(world.id + '-town'));
  const buildings = [], roads = [];
  const lv = world.look.levels;
  const block = 34, street = 9, half = block / 2;
  for (let gx = -4; gx <= 4; gx++) {
    for (let gz = -4; gz <= 4; gz++) {
      if (Math.abs(gx) <= 0 && Math.abs(gz) <= 0) continue; // the square
      const cx = gx * (block + street), cz = gz * (block + street);
      if (Math.hypot(cx, cz) > DATA_R + 20) continue;
      // a block = a ring of buildings of different widths around a courtyard
      const inner = half - street / 2;
      const sides = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (const [sx, sz] of sides) {
        let u = -inner;
        while (u < inner - 3) {
          const w = Math.min(inner - u, 6 + rnd() * 8);
          const d = 9 + rnd() * 4;
          const h = (lv[0] + Math.floor(rnd() * (lv[1] - lv[0] + 1))) * 3.2 + 0.8;
          let x0, x1, z0, z1;
          if (sx) { x0 = sx > 0 ? inner - d : -inner; x1 = x0 + d; z0 = u; z1 = u + w; }
          else { z0 = sz > 0 ? inner - d : -inner; z1 = z0 + d; x0 = u; x1 = u + w; }
          if (sx === 0 && (x0 < -inner + d - 0.01 || x1 > inner - d + 0.01)) { x0 = Math.max(x0, -inner + d); x1 = Math.min(x1, inner - d); }
          if (x1 - x0 > 2 && z1 - z0 > 2) buildings.push({ pts: [[cx + x0, cz + z0], [cx + x0, cz + z1], [cx + x1, cz + z1], [cx + x1, cz + z0]], h });
          u += w;
        }
      }
    }
  }
  const L = DATA_R + 40;
  for (let g = -4; g <= 4; g++) {
    const c = g * (block + street) + (block + street) / 2;
    roads.push({ pts: [[c, -L], [c, L]], w: street - 1 });
    roads.push({ pts: [[-L, c], [L, c]], w: street - 1 });
  }
  // a market in the square, cafés and shops at the street corners
  const pois = [];
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + 0.3; pois.push({ x: Math.cos(a) * 9, z: Math.sin(a) * 9, kind: 'market', name: '' }); }
  for (let gx = -2; gx <= 2; gx++) for (let gz = -2; gz <= 2; gz++) {
    if (!gx && !gz) continue;
    const c = (block + street);
    const x = gx * c + (rnd() < 0.5 ? -1 : 1) * (half - 3), z = gz * c + c / 2 - street / 2 - 2.5;
    pois.push({ x, z, kind: rnd() < 0.55 ? 'cafe' : 'shop', name: '' });
  }
  return { buildings, roads: roads.map((r) => ({ ...r, hw: 'residential', cars: true })), pois, source: 'gen' };
}

// Collision grid: 0 = free ground, >0 = building (its height in metres), 255 = outside the walk.
export function buildGrid(city) {
  const n = Math.ceil((DATA_R * 2) / CELL);
  const g = new Uint8Array(n * n);
  const toI = (v) => Math.floor((v + DATA_R) / CELL);
  for (const b of city.buildings) {
    const p = b.pts;
    let minZ = Infinity, maxZ = -Infinity;
    for (const q of p) { minZ = Math.min(minZ, q[1]); maxZ = Math.max(maxZ, q[1]); }
    const h = Math.max(1, Math.min(254, Math.round(b.h)));
    for (let j = Math.max(0, toI(minZ)); j <= Math.min(n - 1, toI(maxZ)); j++) {
      const z = -DATA_R + (j + 0.5) * CELL;
      const xs = [];
      for (let i = 0, k = p.length - 1; i < p.length; k = i++) {
        const a = p[i], c = p[k];
        if ((a[1] > z) !== (c[1] > z)) xs.push(a[0] + (z - a[1]) / (c[1] - a[1]) * (c[0] - a[0]));
      }
      xs.sort((u, v) => u - v);
      for (let s = 0; s + 1 < xs.length; s += 2) {
        for (let i = Math.max(0, toI(xs[s]) ); i <= Math.min(n - 1, toI(xs[s + 1])); i++) {
          const x = -DATA_R + (i + 0.5) * CELL;
          if (x >= xs[s] - CELL * 0.5 && x <= xs[s + 1] + CELL * 0.5 && g[j * n + i] < h) g[j * n + i] = h;
        }
      }
    }
  }
  return { n, g, at(x, z) { const i = toI(x), j = toI(z); if (i < 0 || j < 0 || i >= n || j >= n) return 255; if (Math.hypot(x, z) > WALK_R) return 255; return g[j * n + i]; }, height(x, z) { const i = toI(x), j = toI(z); if (i < 0 || j < 0 || i >= n || j >= n) return 0; return g[j * n + i]; } };
}

// free spot with some room around it
export function clearAt(grid, x, z, r = 0.6) {
  for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, r * 0.7], [r * 0.7, -r * 0.7], [-r * 0.7, -r * 0.7]]) if (grid.at(x + dx, z + dz)) return false;
  return true;
}

export function findSpawn(grid) {
  for (let r = 0; r < 60; r += 0.5) {
    const steps = Math.max(1, Math.round(r * 4));
    for (let k = 0; k < steps; k++) {
      const a = (k / steps) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (clearAt(grid, x, z, 1.2)) return [x, z];
    }
  }
  return [0, 0];
}

// three places for the characters: reachable on foot from the start, spread around, not too far
export function placeNPCs(grid, spawn, count = 3, seed = 1) {
  const n = grid.n, S = 1; // BFS on a 1 m lattice
  const key = (i, j) => i * 10000 + j;
  const seen = new Map();
  const q = [[0, 0]];
  seen.set(key(0, 0), 0);
  const cand = [];
  while (q.length) {
    const [i, j] = q.shift();
    const d = seen.get(key(i, j));
    const x = spawn[0] + i * S, z = spawn[1] + j * S;
    if (d > 6 && d < 42 && clearAt(grid, x, z, 1.4)) cand.push([x, z, d]);
    if (d > 60) continue;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = key(i + di, j + dj);
      if (seen.has(k)) continue;
      const nx = spawn[0] + (i + di) * S, nz = spawn[1] + (j + dj) * S;
      if (!clearAt(grid, nx, nz, 0.45)) continue;
      seen.set(k, d + 1);
      q.push([i + di, j + dj]);
    }
  }
  void n;
  const rnd = mulberry(seed);
  const out = [];
  const base = rnd() * Math.PI * 2;
  for (let s = 0; s < count; s++) {
    const want = base + (s / count) * Math.PI * 2;
    let best = null, bestScore = -Infinity;
    for (const c of cand) {
      const a = Math.atan2(c[1] - spawn[1], c[0] - spawn[0]);
      let da = Math.abs(((a - want + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      const dist = Math.hypot(c[0] - spawn[0], c[1] - spawn[1]);
      if (out.some((o) => Math.hypot(o[0] - c[0], o[1] - c[1]) < 9)) continue;
      const score = -da * 8 - Math.abs(dist - 16) * 0.35 + rnd() * 0.5;
      if (score > bestScore) { bestScore = score; best = c; }
    }
    if (best) out.push([best[0], best[1]]);
  }
  // not enough room (very narrow streets): line them up in front of the start
  while (out.length < count) {
    const k = out.length;
    let x = spawn[0] + (k - 1) * 4, z = spawn[1] - 7;
    for (let t = 0; t < 40 && !clearAt(grid, x, z, 0.8); t++) z += 0.5;
    out.push([x, z]);
  }
  return out;
}
