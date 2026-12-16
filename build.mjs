import * as esbuild from 'esbuild';
import fs from 'node:fs';
import crypto from 'node:crypto';
// content fingerprints of the pictures, so the phone downloads a picture again only when it changed
const ASSETS = {};
for (const dir of ['thumbs', 'portraits', 'decors', 'sounds', 'geo']) {
  for (const f of fs.readdirSync('public/' + dir)) ASSETS[dir + '/' + f] = crypto.createHash('sha1').update(fs.readFileSync('public/' + dir + '/' + f)).digest('hex').slice(0, 10);
}
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12);
// the Google 3D city is a separate piece, downloaded only by those who turn it on
fs.rmSync('public/chunks', { recursive: true, force: true });
await esbuild.build({ entryPoints: { app: 'src/main.js' }, bundle: true, format: 'esm', splitting: true, chunkNames: 'chunks/[name]-[hash]', minify: true, sourcemap: false, target: ['chrome100', 'safari15'], outdir: 'public', legalComments: 'none', define: { __BUILD__: JSON.stringify(stamp), __ASSETS__: JSON.stringify(ASSETS) } });
fs.writeFileSync('public/sw.js', fs.readFileSync('src/sw.template.js', 'utf8').replaceAll('__BUILD__', stamp));
// index.html asks for this exact build of the code and style, so an old page never mixes with new code
const html = fs.readFileSync('public/index.html', 'utf8').replace(/(app\.js|style\.css)\?v=[^"]*/g, '$1?v=' + stamp);
fs.writeFileSync('public/index.html', html);
// the diagnostic scene for the real map data (public/diag.html)
await esbuild.build({ entryPoints: { diag: 'src/diag.js' }, bundle: true, format: 'esm', minify: true, target: ['chrome100', 'safari15'], outdir: 'public', legalComments: 'none' });
console.log('built', stamp);
