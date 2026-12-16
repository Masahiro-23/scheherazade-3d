// Study volumes: public/geo/<id>.glb, one node per kept footprint, extruded to its height.
// extras: { id, src, measured, name } so the diagnostic scene can say what is surveyed and what is not.
// Heights marked measured:false are rendering guesses, never survey data.
// Usage: node tools/geo_glb.mjs [ids...]
import fs from 'node:fs';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { geoToCity } from '../src/geo.js';
import { WORLDS } from '../src/worlds.js';

globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend && this.onloadend(); }); } readAsDataURL(b) { b.arrayBuffer().then((r) => { this.result = 'data:application/octet-stream;base64,' + Buffer.from(r).toString('base64'); this.onloadend && this.onloadend(); }); } };

const ids = process.argv.slice(2);
for (const w of WORLDS.filter((x) => !ids.length || ids.includes(x.id))) {
  const doc = JSON.parse(fs.readFileSync(`public/geo/${w.id}.json`, 'utf8'));
  const city = geoToCity(doc, w);
  const scene = new THREE.Scene(); scene.name = w.id;
  const mMeas = new THREE.MeshStandardMaterial({ color: 0xd9c7a7, name: 'measured' });
  const mEst = new THREE.MeshStandardMaterial({ color: 0xb8b8c8, name: 'estimated' });
  for (const b of city.buildings) {
    const sh = new THREE.Shape(b.pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    for (const h of b.holes || []) sh.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
    const g = new THREE.ExtrudeGeometry(sh, { depth: b.h, bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    g.deleteAttribute('uv');
    const m = new THREE.Mesh(g, b.est ? mEst : mMeas);
    m.name = b.id; m.userData = { id: b.id, src: b.src, measured: !b.est, h: +b.h.toFixed(1), name: b.name || '' };
    scene.add(m);
  }
  scene.userData = { id: w.id, lat0: doc.lat0, lon0: doc.lon0, frame: doc.frame, release: doc.release, license: doc.license, note: 'grey = estimated rendering height, sand = height from the data' };
  const buf = await new GLTFExporter().parseAsync(scene, { binary: true });
  fs.writeFileSync(`public/geo/${w.id}.glb`, Buffer.from(buf));
  console.log(w.id, city.buildings.length, 'volumes', (buf.byteLength / 1024).toFixed(0), 'KB');
}
