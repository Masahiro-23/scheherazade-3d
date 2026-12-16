// Geographic mode: real open map data bundled with the app (public/geo/<id>.json, made by
// tools/geo_extract.py from Overture Maps = OpenStreetMap + Microsoft building footprints).
// Frame: metres, x = east, y = up, z = south; x = (lon-lon0)*111319.49*cos(lat0), z = (lat0-lat)*111319.49.
//
// What this file does with it:
//  - cleans the footprints (duplicates between sources, slivers), keeps track of what is measured
//    (height from the data) and what is estimated (rendering height from the place's look);
//  - turns the street segments into a continuous pedestrian ground: their corridor is carved out of
//    the collision grid, so a covered souk lane mapped inside a merged block stays walkable;
//  - checks the walk: start on the biggest walkable area, a path of 20 m or more from the start,
//    and every character reachable on foot (breadth-first search on the 0.5 m grid).

import { CELL, clearAt, seedOf } from './citymap.js';

export const GEO_LIMIT = 230;   // data clipped to +-230 m per axis
export const GEO_WALK = 150;    // radius the player may walk in (m)
export const GEO_V = 1;

// pedestrian corridor width (m) by segment class; null = not for walking
const WALK_W = { pedestrian: 4.5, footway: 2.4, living_street: 4.5, residential: 6, unclassified: 6, service: 3.4, steps: 2.4, path: 2, cycleway: 2.4, tertiary: 8, secondary: 9, primary: 10, track: 3, unknown: 3, trunk: 11, primary_link: 7, secondary_link: 7, tertiary_link: 6 };
const SUB_W = { alley: 2.6, sidewalk: 2.2, crosswalk: 3, driveway: 3, parking_aisle: 5 };
const CAR = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'trunk', 'primary_link', 'secondary_link', 'tertiary_link', 'living_street']);

function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function pointIn(p, x, z) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
function polyArea(p) { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] * p[i][1] - p[i][0] * p[j][1]); return a / 2; }

// Overture "basic_category" -> what the street shows in front of it
export function placeKind(cat) {
  if (!cat) return null;
  if (/restaurant|cafe|coffee|eatery|bar|tea|juice|bakery|dessert|ice_cream|food_court|non_alcoholic/.test(cat)) return 'cafe';
  if (/market|grocer|fruit|spice|butcher|food_and_beverage_store/.test(cat)) return 'market';
  if (/store|shop|boutique|craft|gift|souvenir|apparel|jewel|antique|art_gallery|carpet|book|florist|second_hand|shopping/.test(cat)) return 'shop';
  return null;
}

// raster helper on the shared grid layout (n x n cells of CELL m over +-R)
function rasterPoly(pts, R, n, cb) {
  let minZ = Infinity, maxZ = -Infinity;
  for (const q of pts) { if (q[1] < minZ) minZ = q[1]; if (q[1] > maxZ) maxZ = q[1]; }
  const toI = (v) => Math.floor((v + R) / CELL);
  for (let j = Math.max(0, toI(minZ)); j <= Math.min(n - 1, toI(maxZ)); j++) {
    const z = -R + (j + 0.5) * CELL, xs = [];
    for (let i = 0, k = pts.length - 1; i < pts.length; k = i++) {
      const a = pts[i], c = pts[k];
      if ((a[1] > z) !== (c[1] > z)) xs.push(a[0] + (z - a[1]) / (c[1] - a[1]) * (c[0] - a[0]));
    }
    xs.sort((u, v) => u - v);
    for (let s = 0; s + 1 < xs.length; s += 2) {
      const i0 = Math.max(0, Math.ceil((xs[s] + R) / CELL - 0.5)), i1 = Math.min(n - 1, Math.floor((xs[s + 1] + R) / CELL - 0.5));
      for (let i = i0; i <= i1; i++) cb(j * n + i);
    }
  }
}

function rasterLine(pts, w, R, n, cb) {
  const r = w / 2, toI = (v) => Math.floor((v + R) / CELL);
  for (let s = 0; s + 1 < pts.length; s++) {
    const [ax, az] = pts[s], [bx, bz] = pts[s + 1];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
    const i0 = Math.max(0, toI(Math.min(ax, bx) - r)), i1 = Math.min(n - 1, toI(Math.max(ax, bx) + r));
    const j0 = Math.max(0, toI(Math.min(az, bz) - r)), j1 = Math.min(n - 1, toI(Math.max(az, bz) + r));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = -R + (i + 0.5) * CELL, z = -R + (j + 0.5) * CELL;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
      const ex = ax + dx * t - x, ez = az + dz * t - z;
      if (ex * ex + ez * ez <= r * r) cb(j * n + i);
    }
  }
}

// bundled JSON -> city { buildings, roads, pois, walks, source: 'geo' } + a report of what was changed
export function geoToCity(doc, world) {
  const R = doc.limit || GEO_LIMIT, n = Math.ceil((R * 2) / CELL);
  const rnd = mulberry(seedOf(world.id + '-geo'));
  const lv = (world.look && world.look.levels) || [2, 4];
  const rep = { buildings: doc.buildings.length, bySource: {}, measured: 0, estimated: 0, slivers: 0, duplicates: 0, clipped: 0, withHoles: 0, segments: doc.segments.length, byClass: {}, service: 0, steps: 0, tunnel: 0, covered: 0, indoor: 0, restricted: 0, levels: 0, notWalk: 0, places: doc.places.length, placesUsed: 0 };
  // 1. footprints: OpenStreetMap first, then the machine-learnt ones that do not overlap them
  const occ = new Uint8Array(n * n);
  const order = doc.buildings.map((b, i) => ({ b, i, osm: /OpenStreetMap/.test(b.src || ''), a: Math.abs(polyArea(b.pts)) }))
    .sort((p, q) => (q.osm - p.osm) || (q.a - p.a));
  const buildings = [];
  for (const { b, a } of order) {
    for (const s of String(b.src || '?').split('+')) rep.bySource[s] = (rep.bySource[s] || 0) + 1;
    if (a < 6) { rep.slivers++; continue; }
    let tot = 0, hit = 0;
    const holes = Array.isArray(b.holes) ? b.holes : [];
    rasterPoly(b.pts, R, n, (k) => { tot++; if (occ[k]) hit++; });
    if (tot && hit / tot > 0.45) { rep.duplicates++; continue; }
    rasterPoly(b.pts, R, n, (k) => { occ[k] = 1; });
    if (b.pts.some((p) => Math.abs(p[0]) > R - 0.5 || Math.abs(p[1]) > R - 0.5)) rep.clipped++;
    if (holes.length) rep.withHoles++;
    const pts = b.pts.slice();
    if (polyArea(pts) > 0) pts.reverse(); // counter-clockwise seen from above (z = south)
    let h = b.h, est = false;
    if (!(h > 2 && h < 150)) {
      est = true;
      h = /mosque|church|cathedral|temple|place_of_worship/.test(b.cls || '') ? 12 + rnd() * 6 : (lv[0] + Math.floor(rnd() * (lv[1] - lv[0] + 1))) * 3.2 + 0.8;
    }
    if (est) rep.estimated++; else rep.measured++;
    const hs = holes.map((hp) => { const q = hp.slice(); if (polyArea(q) < 0) q.reverse(); return q; }); // holes clockwise
    buildings.push({ pts, holes: hs, h, est, id: b.id, src: b.src, name: b.name, cls: b.cls, area: a });
  }
  // 2. street segments: corridors to walk on, roads to draw
  const roads = [], walks = [];
  for (const s of doc.segments) {
    if (s.kind && s.kind !== 'road') continue;
    const cls = s.cls || 'unknown';
    rep.byClass[cls] = (rep.byClass[cls] || 0) + 1;
    if (cls === 'service') rep.service++;
    if (cls === 'steps') rep.steps++;
    const fl = s.flags || [];
    if (fl.includes('is_tunnel')) rep.tunnel++;
    if (fl.includes('is_covered')) rep.covered++;
    if (fl.includes('is_indoor')) rep.indoor++;
    if ((s.level || []).some((v) => v)) rep.levels++;
    const denied = (s.access || []).includes('denied');
    if (denied) rep.restricted++;
    let w = (s.sub && SUB_W[s.sub]) || WALK_W[cls];
    const under = fl.includes('is_tunnel') || fl.includes('is_covered') || fl.includes('is_indoor') || (s.level || []).some((v) => v);
    // indoor corridors, tunnels, covered passages and other levels cannot be walked in a 2.5D street: reported, not carved
    if (!w || denied || under) { rep.notWalk++; if (!w || denied || fl.includes('is_indoor')) continue; }
    walks.push({ pts: s.pts, w, cls, sub: s.sub, under, steps: cls === 'steps' });
    roads.push({ pts: s.pts, w: Math.min(w, 11), hw: cls === 'pedestrian' || cls === 'footway' || cls === 'steps' ? cls : cls, cars: CAR.has(cls) && cls !== 'living_street' && !fl.includes('is_covered') });
  }
  // 3. shops, cafés and stalls that really are there (named places from the data)
  const pois = [];
  for (const p of doc.places) {
    const kind = placeKind(p.cat);
    if (!kind) continue;
    pois.push({ x: p.x, z: p.z, kind, name: p.name || '', real: true });
  }
  rep.placesUsed = pois.length;
  // 4. a public way running more than 3 m through a footprint: the footprint is wrong there (a market
  //    hall drawn as one block, a covered passage). It is left out rather than drawn across the street.
  rep.crossed = [];
  const kept = [];
  const samples = [];
  for (const w of walks) {
    if (w.under) continue;
    for (let s = 0; s + 1 < w.pts.length; s++) {
      const [ax, az] = w.pts[s], [bx, bz] = w.pts[s + 1], L = Math.hypot(bx - ax, bz - az);
      for (let t = 0.25; t < L; t += 0.5) samples.push(ax + (bx - ax) * t / L, az + (bz - az) * t / L);
    }
  }
  for (const b of buildings) {
    let len = 0, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const q of b.pts) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < z0) z0 = q[1]; if (q[1] > z1) z1 = q[1]; }
    for (let k = 0; k < samples.length; k += 2) {
      const x = samples[k], z = samples[k + 1];
      if (x < x0 || x > x1 || z < z0 || z > z1) continue;
      if (pointIn(b.pts, x, z) && !b.holes.some((hp) => pointIn(hp, x, z))) len += 0.5;
    }
    if (len <= 3) { kept.push(b); continue; }
    // a small unnamed footprint crossed by a public way is wrong: left out. A named or big building
    // (station, cathedral, town hall) is kept whole and the way through it stays closed.
    const drop = !b.name && b.area < 2500 && b.est;
    rep.crossed.push({ id: b.id, src: b.src, len, name: b.name || '', action: drop ? 'non rendu' : 'gardé, passage fermé' });
    if (drop) continue;
    b.solid = true;
    kept.push(b);
  }
  buildings.length = 0; buildings.push(...kept);
  return { buildings, roads, pois, walks, source: 'geo', limit: R, report: rep, attribution: doc.license, release: doc.release };
}

// collision grid for the geo mode: buildings, then the pedestrian corridors carved out of them
export function buildGeoGrid(city, walkR = GEO_WALK) {
  const R = city.limit || GEO_LIMIT, n = Math.ceil((R * 2) / CELL);
  const g = new Uint8Array(n * n);
  // the pedestrian network: only a narrow core (1.6 m) wins over a footprint, enough for one person
  // without shaving the facades
  const walk = new Uint8Array(n * n);
  for (const s of city.walks || []) if (!s.under) rasterLine(s.pts, Math.min(s.w, 1.6), R, n, (k) => { walk[k] = 1; });
  let carved = 0;
  for (const b of city.buildings) {
    const h = Math.max(1, Math.min(254, Math.round(b.h)));
    const hole = new Set();
    for (const hp of b.holes || []) rasterPoly(hp, R, n, (k) => hole.add(k));
    rasterPoly(b.pts, R, n, (k) => { if (hole.has(k)) return; if (walk[k] && !b.solid) { carved++; return; } if (g[k] < h) g[k] = h; });
  }
  const toI = (v) => Math.floor((v + R) / CELL);
  return {
    n, g, walk, R, carved, walkR,
    at(x, z) { const i = toI(x), j = toI(z); if (i < 0 || j < 0 || i >= n || j >= n) return 255; if (Math.hypot(x, z) > walkR) return 255; return g[j * n + i]; },
    height(x, z) { const i = toI(x), j = toI(z); if (i < 0 || j < 0 || i >= n || j >= n) return 0; return g[j * n + i]; },
    onWalk(x, z) { const i = toI(x), j = toI(z); return i >= 0 && j >= 0 && i < n && j < n && walk[j * n + i] === 1; },
  };
}

// breadth-first distances (in metres, 8-neighbour approximation) over cells where a capsule of radius r fits
export function walkField(grid, from, r = 0.32, maxD = 400) {
  const { n, R } = grid;
  const toI = (v) => Math.floor((v + R) / CELL);
  // a cell is free when the capsule centred there touches no wall: erode the walls by r
  const free = new Uint8Array(n * n);
  const rr = Math.ceil(r / CELL);
  const off = [];
  for (let dj = -rr; dj <= rr; dj++) for (let di = -rr; di <= rr; di++) if ((di * di + dj * dj) * CELL * CELL <= r * r + 1e-6) off.push([di, dj]);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -R + (i + 0.5) * CELL, z = -R + (j + 0.5) * CELL;
    if (Math.hypot(x, z) > grid.walkR) continue;
    let ok = 1;
    for (const [di, dj] of off) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= n || b >= n || grid.g[b * n + a]) { ok = 0; break; } }
    free[j * n + i] = ok;
  }
  const dist = new Float32Array(n * n).fill(-1);
  const s = toI(from[1]) * n + toI(from[0]);
  if (!free[s]) return { free, dist, reached: 0, far: 0 };
  // Dijkstra-light: two queues (straight 0.5 m, diagonal 0.707 m) processed by a bucketed frontier
  const buckets = [[s]]; dist[s] = 0;
  let reached = 0, far = 0;
  const N8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
  for (let b = 0; b < buckets.length; b++) {
    const q = buckets[b]; if (!q) continue;
    for (let t = 0; t < q.length; t++) {
      const k = q[t], d = dist[k];
      if (Math.floor(d / CELL * 2) !== b) continue; // stale
      reached++; if (d > far) far = d;
      if (d > maxD) continue;
      const i = k % n, j = (k - i) / n;
      for (const [di, dj, c] of N8) {
        const a = i + di, bb = j + dj;
        if (a < 0 || bb < 0 || a >= n || bb >= n) continue;
        const m = bb * n + a;
        if (!free[m]) continue;
        if (di && dj && (!free[j * n + a] || !free[bb * n + i])) continue; // no corner cutting
        const nd = d + c * CELL;
        if (dist[m] >= 0 && dist[m] <= nd) continue;
        dist[m] = nd;
        const nb = Math.floor(nd / CELL * 2);
        (buckets[nb] || (buckets[nb] = [])).push(m);
      }
    }
    buckets[b] = null;
  }
  reached = 0; for (let k = 0; k < n * n; k++) if (dist[k] >= 0) reached++;
  return { free, dist, reached, far, at(x, z) { const i = toI(x), j = toI(z); if (i < 0 || j < 0 || i >= n || j >= n) return -1; return dist[j * n + i]; } };
}

// how far a 0.32 m capsule can walk in a straight line from (x, z) towards angle a (0 = south, like heading)
export function rayFree(grid, x, z, a, max = 40, r = 0.32) {
  const dx = Math.sin(a), dz = Math.cos(a);
  for (let t = 0; t <= max; t += 0.25) {
    const px = x + dx * t, pz = z + dz * t;
    if (grid.at(px, pz)) return Math.max(0, t - 0.25);
    for (let k = 0; k < 8; k++) if (grid.at(px + Math.cos(k * Math.PI / 4) * r, pz + Math.sin(k * Math.PI / 4) * r)) return Math.max(0, t - 0.25);
  }
  return max;
}

// best direction to start in: the longest clear line of sight along the street
export function bestHeading(grid, x, z) {
  let best = 0, bl = -1;
  for (let k = 0; k < 32; k++) { const a = (k / 32) * Math.PI * 2, l = rayFree(grid, x, z, a, 40); if (l > bl) { bl = l; best = a; } }
  return { heading: best, ray: bl };
}

// start: near the centre, on the pedestrian network, inside the biggest walkable area, with a clear
// straight walk ahead (aim: 20 m) and a path of 20 m or more
export function geoSpawn(grid) {
  const cands = [];
  for (let r = 0; r < 90; r += 1.5) {
    const steps = Math.max(1, Math.round(r * 2));
    for (let k = 0; k < steps; k++) {
      const a = (k / steps) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (!clearAt(grid, x, z, 1.0)) continue;
      cands.push([x, z, r * 0.25 + (grid.onWalk(x, z) ? 0 : 6)]);
    }
  }
  // the long straight-line test only on the 50 best placed spots (fast enough for a phone)
  cands.sort((p, q) => p[2] - q[2]);
  cands.length = Math.min(cands.length, 50);
  for (const c of cands) { c[3] = bestHeading(grid, c[0], c[1]); c[2] -= Math.min(c[3].ray, 25) * 0.6; }
  cands.sort((p, q) => p[2] - q[2]);
  let best = null;
  for (const c of cands.slice(0, 16)) {
    const f = walkField(grid, c, 0.32, 60);
    const area = f.reached * CELL * CELL;
    const ok = f.far >= 20 && c[3].ray >= 12;
    if (!best || (ok && !best.ok) || (ok === best.ok && area > best.area * 1.5)) best = { pos: [c[0], c[1]], far: f.far, area, ok, h: c[3] };
    if (best.ok && best.area > 1500) break;
  }
  if (!best) return Object.assign([0, 0], { heading: 0, ray: 0 });
  return Object.assign(best.pos, { heading: best.h.heading, ray: best.h.ray });
}

// characters: on the pedestrian network, reachable from the start, spread around (8 to 40 m away)
export function geoPlaceNPCs(grid, spawn, count = 3, seed = 1) {
  const f = walkField(grid, spawn, 0.32, 90);
  const { n, R } = grid;
  const cand = [];
  for (let j = 0; j < n; j += 2) for (let i = 0; i < n; i += 2) {
    const d = f.dist[j * n + i];
    if (d < 8 || d > 42) continue;
    const x = -R + (i + 0.5) * CELL, z = -R + (j + 0.5) * CELL;
    if (!clearAt(grid, x, z, 1.1)) continue;
    cand.push([x, z, d, grid.onWalk(x, z)]);
  }
  const rnd = mulberry(seed), out = [];
  const base = rnd() * Math.PI * 2;
  for (let s = 0; s < count; s++) {
    const want = base + (s / count) * Math.PI * 2;
    let best = null, bs = -Infinity;
    for (const c of cand) {
      if (out.some((o) => Math.hypot(o[0] - c[0], o[1] - c[1]) < 9)) continue;
      const a = Math.atan2(c[1] - spawn[1], c[0] - spawn[0]);
      const da = Math.abs(((a - want + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      const sc = -da * 6 - Math.abs(c[2] - 18) * 0.3 + (c[3] ? 2 : 0) + rnd() * 0.5;
      if (sc > bs) { bs = sc; best = c; }
    }
    if (best) out.push([best[0], best[1], best[2]]);
  }
  return out;
}

// the check written in the report and asserted by tests/geo.mjs
export function checkWalk(grid, spawn, spots) {
  const f = walkField(grid, spawn, 0.32, 400);
  const npc = spots.map((s) => {
    // a character is reachable when you can stand within talking distance (2 m) of them
    let best = -1;
    for (let a = 0; a < 16; a++) for (const r of [0.9, 1.4, 2]) {
      const d = f.at(s[0] + Math.cos(a / 16 * Math.PI * 2) * r, s[1] + Math.sin(a / 16 * Math.PI * 2) * r);
      if (d >= 0 && (best < 0 || d < best)) best = d;
    }
    return { x: +s[0].toFixed(1), z: +s[1].toFixed(1), path: +best.toFixed(1), ok: best >= 0 };
  });
  return { spawn: [+spawn[0].toFixed(1), +spawn[1].toFixed(1)], straight: spawn.ray !== undefined ? +spawn.ray.toFixed(1) : null, walkArea: Math.round(f.reached * CELL * CELL), farthest: +f.far.toFixed(1), path20: f.far >= 20, npcs: npc, ok: f.far >= 20 && npc.every((x) => x.ok) };
}
