import * as esbuild from 'esbuild';
import fs from 'node:fs';
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12);
await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, format: 'esm', minify: true, sourcemap: false, target: ['chrome100', 'safari15'], outfile: 'public/app.js', legalComments: 'none', define: { __BUILD__: JSON.stringify(stamp) } });
fs.writeFileSync('public/sw.js', fs.readFileSync('src/sw.template.js', 'utf8').replace('__BUILD__', stamp));
console.log('built', stamp);
