// Diagnostic scene for the geographic mode: what the real data says, what the game makes of it.
// Orthographic view, north up (x = east to the right, z = south downwards), footprints, ways,
// places, axes, origin, the +-230 m limit, the walkable ground and the checked paths. Click = coordinates.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { WORLDS, WORLD_BY_ID } from './worlds.js';
import { geoToCity, buildGeoGrid, geoSpawn, geoPlaceNPCs, checkWalk, walkField, GEO_LIMIT } from './geo.js';
import { CELL } from './citymap.js';

const K = 111319.49;
const $ = (s) => document.querySelector(s);
const renderer = new THREE.WebGLRenderer({ antialias: true, canvas: $('#c'), preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
const scene = new THREE.Scene(); scene.background = new THREE.Color('#f4f1ea');
const ortho = new THREE.OrthographicCamera(-260, 260, 260, -260, -1000, 1000);
ortho.up.set(0, 0, -1); ortho.position.set(0, 500, 0); ortho.lookAt(0, 0, 0); // north (-z) at the top
const persp = new THREE.PerspectiveCamera(45, 1, 1, 3000); persp.position.set(160, 220, 260);
let cam = ortho;
const controls = new OrbitControls(persp, renderer.domElement); controls.enabled = false;
scene.add(new THREE.HemisphereLight('#ffffff', '#8a8070', 1.4));
const sun = new THREE.DirectionalLight('#ffffff', 1.6); sun.position.set(80, 200, 60); scene.add(sun);
let layer = new THREE.Group(); scene.add(layer);
const layers = {};
let state = null;

function resize() {
  const w = innerWidth - ($('#side').offsetWidth || 0), h = innerHeight;
  renderer.setSize(w, h, false); renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
  const a = w / h, s = state ? state.zoom : 260;
  Object.assign(ortho, { left: -s * a, right: s * a, top: s, bottom: -s }); ortho.updateProjectionMatrix();
  persp.aspect = a; persp.updateProjectionMatrix();
}

const lineMat = (c, o = 1) => new THREE.LineBasicMaterial({ color: c, transparent: o < 1, opacity: o });
function polyLines(list, mat, y) {
  const v = [];
  for (const p of list) for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; v.push(a[0], y, a[1], b[0], y, b[1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  return new THREE.LineSegments(g, mat);
}
function pathLines(list, mat, y) {
  const v = [];
  for (const p of list) for (let i = 0; i + 1 < p.length; i++) v.push(p[i][0], y, p[i][1], p[i + 1][0], y, p[i + 1][1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  return new THREE.LineSegments(g, mat);
}
function dot(x, z, r, c, y = 3) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshBasicMaterial({ color: c })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); return m; }
function text(s, x, z, c = '#222', size = 9) {
  const cv = document.createElement('canvas'); const g = cv.getContext('2d'); g.font = 'bold 40px sans-serif';
  cv.width = Math.ceil(g.measureText(s).width) + 8; cv.height = 52; g.font = 'bold 40px sans-serif'; g.fillStyle = c; g.fillText(s, 4, 40);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false }));
  sp.scale.set(size * cv.width / 52, size, 1); sp.position.set(x, 6, z); sp.renderOrder = 10; return sp;
}

async function load(id) {
  const w = WORLD_BY_ID[id];
  $('#title').textContent = w.label;
  $('#report').textContent = 'Chargement…';
  const doc = await (await fetch(`geo/${id}.json`)).json();
  const t0 = performance.now();
  const city = geoToCity(doc, w);
  const grid = buildGeoGrid(city);
  const spawn = geoSpawn(grid);
  const spots = geoPlaceNPCs(grid, spawn, w.npcs.length, 7);
  const chk = checkWalk(grid, spawn, spots);
  const field = walkField(grid, spawn, 0.32, 400);
  const ms = performance.now() - t0;
  scene.remove(layer); layer = new THREE.Group(); scene.add(layer);
  for (const k of Object.keys(layers)) delete layers[k];
  const L = GEO_LIMIT;
  const add = (name, o) => { (layers[name] || (layers[name] = new THREE.Group(), layer.add(layers[name]), layers[name])).add(o); };
  // walkable ground: green = reachable from the start, grey = free but cut off
  {
    const n = grid.n, cv = document.createElement('canvas'); cv.width = cv.height = n;
    const g = cv.getContext('2d'), im = g.createImageData(n, n);
    for (let k = 0; k < n * n; k++) {
      const o = k * 4;
      if (field.dist[k] >= 0) { const t = Math.min(1, field.dist[k] / 200); im.data.set([60 + 120 * t, 190 - 60 * t, 110, 120], o); }
      else if (field.free[k]) im.data.set([150, 150, 150, 70], o);
      if (grid.walk[k] && !grid.g[k]) im.data.set([40, 120, 220, 150], o);
    }
    g.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(n * CELL, n * CELL), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.05; add('walk', m);
  }
  // footprints: OSM (dark), machine-learnt (orange), crossed and dropped (red), measured height = thick fill
  const osm = [], ml = [], meas = [];
  for (const b of city.buildings) { (/OpenStreetMap/.test(b.src) ? osm : ml).push(b.pts); if (!b.est) meas.push(b.pts); for (const h of b.holes || []) osm.push(h); }
  add('bld', polyLines(osm, lineMat('#2b2733'), 1));
  add('bld', polyLines(ml, lineMat('#d9772b'), 1.1));
  const dropped = new Set(city.report.crossed.filter((c) => c.action === 'non rendu').map((c) => c.id));
  add('bld', polyLines(doc.buildings.filter((b) => dropped.has(b.id)).map((b) => b.pts), lineMat('#e0262b'), 1.2));
  for (const p of meas) { const s = new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, z))); const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: '#c9b48a', transparent: true, opacity: 0.55, side: THREE.DoubleSide })); m.rotation.x = Math.PI / 2; m.position.y = 0.5; add('bld', m); }
  // ways by class
  const C = { pedestrian: '#1d6fd1', footway: '#1d9bd1', living_street: '#6a4fd1', residential: '#555', service: '#999', steps: '#d11d8a' };
  const by = {};
  for (const s of doc.segments) { const u = (s.flags || []).some((f) => /tunnel|covered|indoor/.test(f)) ? 'under' : s.cls; (by[u] || (by[u] = [])).push(s.pts); }
  for (const [k, list] of Object.entries(by)) add('ways', pathLines(list, lineMat(k === 'under' ? '#e0262b' : C[k] || '#333'), 2));
  // places from the data (named, confidence >= 0.5)
  for (const p of doc.places) add('places', dot(p.x, p.z, 0.9, '#8b3fd1', 2.5));
  // axes, origin, limit, 50 m grid
  add('axes', pathLines([[[-L, 0], [L, 0]]], lineMat('#d62828'), 4)); add('axes', pathLines([[[0, -L], [0, L]]], lineMat('#2856d6'), 4));
  add('axes', text('X est →', L - 40, -6, '#d62828')); add('axes', text('Z sud ↓', 6, L - 12, '#2856d6')); add('axes', text('N ↑', 0, -L - 14, '#222', 12));
  add('axes', polyLines([[[-L, -L], [L, -L], [L, L], [-L, L]]], lineMat('#222'), 4)); add('axes', text('limite ±230 m', -L + 40, -L - 8, '#222', 7));
  const gl = []; for (let v = -200; v <= 200; v += 50) { gl.push([[v, -L], [v, L]], [[-L, v], [L, v]]); }
  add('axes', pathLines(gl, lineMat('#000', 0.08), 0.2));
  add('axes', dot(0, 0, 1.6, '#000', 4)); add('axes', text('origine (lat0, lon0)', 3, 5, '#000', 6));
  // the checked walk: start, characters, their path length
  add('check', dot(spawn[0], spawn[1], 2.2, '#00a651', 5)); add('check', text('départ', spawn[0] + 3, spawn[1] - 3, '#00733a', 7));
  chk.npcs.forEach((n, i) => { add('check', dot(n.x, n.z, 2, n.ok ? '#f2b705' : '#e0262b', 5)); add('check', text(`PNJ ${i + 1} · ${n.path} m`, n.x + 3, n.z - 3, '#7a5c00', 7)); });
  // the study volumes (GLB) for the 3D view
  try {
    const gltf = await new GLTFLoader().loadAsync(`geo/${id}.glb`);
    gltf.scene.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.85; } });
    add('glb', gltf.scene); layers.glb.visible = $('#v3d').checked;
    state = { ...state, glbNodes: gltf.scene.children.length };
  } catch (e) { console.warn('glb', e); }
  state = { ...state, id, doc, city, grid, chk, ms, zoom: state ? state.zoom : 260 };
  for (const el of document.querySelectorAll('[data-layer]')) if (layers[el.dataset.layer]) layers[el.dataset.layer].visible = el.checked;
  report();
  window.__diag = { id, report: city.report, check: chk, ms, glbNodes: state.glbNodes, carved: grid.carved };
}

function report() {
  const { city, chk, doc, ms, grid } = state, r = city.report;
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0) + ' %';
  $('#report').innerHTML = `
<b>Source</b> ${doc.release}<br><small>${doc.license}</small><br>
<b>Origine</b> lat ${doc.lat0}, lon ${doc.lon0} · cadre X est, Y haut, Z sud · ±${doc.limit} m<br>
<b>Bâtiments</b> ${r.buildings} reçus : ${Object.entries(r.bySource).map(([k, v]) => k + ' ' + v).join(', ')}<br>
· ${r.duplicates} doublons écartés (recouvrement > 45 %), ${r.slivers} éclats &lt; 6 m²<br>
· ${r.clipped} coupés par la limite (incomplets), ${r.withHoles} avec cour intérieure<br>
· hauteur relevée dans les données : ${r.measured} (${pct(r.measured, r.measured + r.estimated)}) · <b>estimée pour le rendu : ${r.estimated}</b><br>
· traversés par une voie publique : ${r.crossed.length ? r.crossed.map((c) => `${c.name || c.id.slice(0, 8)} ${c.len} m → ${c.action}`).join(' ; ') : 'aucun'}<br>
<b>Voies</b> ${r.segments} : ${Object.entries(r.byClass).map(([k, v]) => k + ' ' + v).join(', ')}<br>
· service ${r.service} · escaliers ${r.steps} · tunnel ${r.tunnel} · couvert ${r.covered} · intérieur ${r.indoor} · accès interdit ${r.restricted} · autre niveau ${r.levels}<br>
· non praticables en 2,5D (tunnel, couvert, intérieur, interdit) : ${r.notWalk}<br>
<b>Lieux nommés</b> ${r.places} (confiance ≥ 0,5), ${r.placesUsed} utilisés pour les étals et terrasses<br>
<b>Sol piéton</b> ${grid.carved} cellules de 0,5 m rendues au passage (noyau 1,6 m des voies)<br>
<b>Marche vérifiée</b> (capsule r 0,32 m) : zone atteignable ${chk.walkArea} m², point le plus loin ${chk.farthest} m, trajet ≥ 20 m : ${chk.path20 ? 'oui' : 'NON'}<br>
${chk.npcs.map((n, i) => `· PNJ ${i + 1} (${n.x}, ${n.z}) : ${n.ok ? 'atteignable, ' + n.path + ' m à pied' : '<b>INACCESSIBLE</b>'}`).join('<br>')}<br>
<b>Résultat</b> ${chk.ok ? '✅ praticable' : '❌ à corriger'} · calcul ${ms.toFixed(0)} ms · volumes GLB ${state.glbNodes || '?'}<br>
<small>Les hauteurs estimées et les toits plats ne sont pas des relevés. Aucune rue ni boutique n'est ajoutée : seules les données ouvertes sont tracées.</small>`;
}

// click: local coordinates, lat/lon, what is there
renderer.domElement.addEventListener('click', (e) => {
  if (!state || cam !== ortho) return;
  const r = renderer.domElement.getBoundingClientRect();
  const nx = ((e.clientX - r.left) / r.width) * 2 - 1, ny = -((e.clientY - r.top) / r.height) * 2 + 1;
  const x = THREE.MathUtils.lerp(ortho.left, ortho.right, (nx + 1) / 2) + ortho.position.x;
  const z = -THREE.MathUtils.lerp(ortho.bottom, ortho.top, (ny + 1) / 2) + ortho.position.z;
  const { doc, grid } = state;
  const lat = doc.lat0 - z / K, lon = doc.lon0 + x / (K * Math.cos(doc.lat0 * Math.PI / 180));
  const inP = (p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const b = state.city.buildings.find((q) => inP(q.pts));
  $('#click').innerHTML = `x ${x.toFixed(1)} m · z ${z.toFixed(1)} m<br>lat ${lat.toFixed(6)} · lon ${lon.toFixed(6)}<br>sol : ${grid.at(x, z) === 255 ? 'hors zone de marche' : grid.height(x, z) ? 'bâtiment ' + grid.height(x, z) + ' m' : 'praticable'}${b ? `<br>${b.name || b.id} · ${b.src} · ${b.h.toFixed(1)} m ${b.est ? '(estimé)' : '(donnée)'}` : ''}`;
  const m = dot(x, z, 1.2, '#000', 6); layer.add(m); setTimeout(() => layer.remove(m), 1500);
});
renderer.domElement.addEventListener('wheel', (e) => { if (cam !== ortho || !state) return; e.preventDefault(); state.zoom = THREE.MathUtils.clamp(state.zoom * Math.exp(e.deltaY * 0.001), 20, 300); resize(); }, { passive: false });
let drag = null;
renderer.domElement.addEventListener('pointerdown', (e) => { if (cam === ortho) drag = { x: e.clientX, y: e.clientY, px: ortho.position.x, pz: ortho.position.z }; });
addEventListener('pointerup', () => { drag = null; });
addEventListener('pointermove', (e) => { if (!drag) return; const s = (ortho.top - ortho.bottom) / renderer.domElement.clientHeight; ortho.position.x = drag.px - (e.clientX - drag.x) * s; ortho.position.z = drag.pz - (e.clientY - drag.y) * s; });

const sel = $('#place');
for (const w of WORLDS) { const o = document.createElement('option'); o.value = w.id; o.textContent = w.flag + ' ' + w.label; sel.appendChild(o); }
const q = new URLSearchParams(location.search);
sel.value = q.get('id') || 'ma';
sel.onchange = () => { history.replaceState(null, '', '?id=' + sel.value); load(sel.value); };
for (const el of document.querySelectorAll('[data-layer]')) el.onchange = () => { if (layers[el.dataset.layer]) layers[el.dataset.layer].visible = el.checked; };
$('#v3d').onchange = () => { const on = $('#v3d').checked; cam = on ? persp : ortho; controls.enabled = on; if (layers.glb) layers.glb.visible = on; if (layers.walk) layers.walk.visible = !on && $('[data-layer=walk]').checked; };
addEventListener('resize', resize);
resize();
load(sel.value);
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, cam); });
