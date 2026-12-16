// Writes Atlas.md: one entry per place of the walk, from the bundled real data (public/geo).
// Usage: node tools/atlas.mjs > Atlas.md
import fs from 'node:fs';
import { WORLDS, WORLD_SCENES } from '../src/worlds.js';
import { CHARACTERS } from '../src/characters.js';
import { SCENE_BY_ID } from '../src/scenarios.js';
import { geoToCity, buildGeoGrid, geoSpawn, geoPlaceNPCs, checkWalk } from '../src/geo.js';
const SC = { ...SCENE_BY_ID, ...Object.fromEntries(WORLD_SCENES.map((s) => [s.id, s])) };
const L = [];
L.push('# Atlas des lieux de la Balade', '');
L.push('Généré par `node tools/atlas.mjs` à partir de `public/geo/<id>.json` (extrait par `tools/geo_extract.py`).', '');
L.push('- **Source :** Overture Maps 2026-11-18.0, qui reprend OpenStreetMap (bâtiments, voies) et complète les zones peu cartographiées avec des emprises détectées automatiquement sur images satellite (Microsoft ML Buildings, Google Open Buildings — jeu de données ouvert, pas Google Maps —, et pour Pékin un jeu de recherche, doi:10.5281/zenodo.8174931), plus des lieux nommés (Meta/Microsoft, licence CDLA). Attribution obligatoire : « © OpenStreetMap contributors · Overture Maps Foundation ».');
L.push('- **Cadre :** mètres, X est, Y haut, Z sud. x = (lon − lon0) × 111319,49 × cos(lat0), z = (lat0 − lat) × 111319,49. Données coupées à ±230 m par axe.');
L.push('- **Ce qui est relevé :** les emprises au sol, les voies et leur classe, les lieux nommés. **Ce qui ne l’est pas :** la plupart des hauteurs (estimées pour le rendu, colonne « hauteur estimée »), la forme des toits, le relief (tout est à plat), les escaliers en volume, les passages couverts.');
L.push('- **Google Maps :** consultation seulement. Ses bâtiments, rues, tuiles 3D et photos ne sont pas extraits (conditions d’utilisation). Rien dans ces fichiers ne vient de Google.');
L.push('- **Rien n’est inventé :** les étals et terrasses du jeu sont posés devant des lieux nommés des données. Les habitants (PNJ) sont des personnages de fiction, pas des commerçants réels.', '');
L.push('| # | id | Lieu | lat0, lon0 | bâtiments (OSM / détection auto) | hauteur relevée | voies | lieux nommés | marche vérifiée |', '|---|---|---|---|---|---|---|---|---|');
const det = [];
WORLDS.forEach((w, i) => {
  const doc = JSON.parse(fs.readFileSync(`public/geo/${w.id}.json`, 'utf8'));
  const city = geoToCity(doc, w), r = city.report;
  const grid = buildGeoGrid(city), sp = geoSpawn(grid), spots = geoPlaceNPCs(grid, sp, w.npcs.length, 7), c = checkWalk(grid, sp, spots);
  const osm = r.bySource.OpenStreetMap || 0, ml = Object.entries(r.bySource).filter(([k]) => k !== 'OpenStreetMap').reduce((a, [, v]) => a + v, 0);
  const pm = Math.round(r.measured / Math.max(1, r.measured + r.estimated) * 100);
  L.push(`| ${String(i + 1).padStart(2, '0')} | \`${w.id}\` | ${w.label} | ${w.lat}, ${w.lon} | ${r.buildings} (${osm} / ${ml}) | ${pm} % | ${r.segments} | ${r.places} | ${c.ok ? 'oui' : 'NON'} |`);
  const gaps = [];
  if (pm < 20) gaps.push(`hauteurs presque toutes estimées (${pm} % relevées)`);
  if (ml > osm * 0.3) gaps.push(`${ml} emprises détectées automatiquement (${Object.keys(r.bySource).filter((k) => k !== 'OpenStreetMap').join(', ')}), moins fiables que les relevés OSM`);
  if (r.segments < 100) gaps.push(`réseau de voies peu cartographié (${r.segments} segments) : des ruelles réelles peuvent manquer`);
  if (r.places < 50) gaps.push(`peu de commerces nommés (${r.places})`);
  if (r.duplicates) gaps.push(`${r.duplicates} doublons d’emprise écartés`);
  if (r.crossed.length) gaps.push(`${r.crossed.length} emprise(s) traversée(s) par une voie publique : ${r.crossed.map((x) => (x.name || x.id.slice(0, 8)) + ' → ' + x.action).join(', ')}`);
  if (r.notWalk) gaps.push(`${r.notWalk} voie(s) en tunnel, couverte(s), intérieure(s) ou interdite(s), non praticables dans la rue 2,5D`);
  if (r.clipped) gaps.push(`${r.clipped} bâtiments coupés par la limite des 230 m`);
  det.push(`## ${String(i + 1).padStart(2, '0')} · ${w.flag} ${w.label} (\`${w.id}\`)`, '',
    `- Fichiers : \`Geo/${w.id}.json\` (données), \`Modeles/${w.id}.glb\` (volumes d’étude : sable = hauteur relevée, gris = estimée), diagnostic : \`diag.html?id=${w.id}\`.`,
    `- Langue : ${w.lang}. Habitants : ${w.npcs.map(([sid, cid]) => { const s = SC[sid]; const ch = CHARACTERS[cid || (s && s.char)]; return (ch ? ch.name : '?') + ' (' + (s ? s.title : sid) + ')'; }).join(' · ')}.`,
    `- Voies : ${Object.entries(r.byClass).map(([k, v]) => k + ' ' + v).join(', ')}.`,
    `- Marche (capsule 0,32 m) : départ (${c.spawn}), ligne droite devant ${c.straight} m, zone atteignable ${c.walkArea} m², habitants à ${c.npcs.map((n) => n.path + ' m').join(', ')} à pied.`,
    `- Lacunes : ${gaps.length ? gaps.join(' ; ') : 'rien de notable'}.`, '');
});
L.push('', ...det);
L.push('## Rôles des habitants', '', 'Les rôles, missions et mots utiles sont dans `src/worlds.js` (scènes `w-*`) et `src/scenarios.js`. Leïla (Marrakech) est la scène de référence de la boucle jouable : salut imposé « السلام، شنو بغيتي؟ », prix de deux oranges, demande de répétition lente.', '');
process.stdout.write(L.join('\n') + '\n');
