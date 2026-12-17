import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

// En développement, /fallback/*.vrm = les personnages de l'appli Shérazade 3D (../public/models).
// Une fois en ligne (dossier openworld/ du site), le jeu les lit directement dans ../models/.
const fallbackModels = () => ({
  name: 'fallback-models',
  configureServer(server) {
    server.middlewares.use('/fallback', (req, res, next) => {
      const f = path.resolve(__dirname, '../public/models', path.basename(req.url.split('?')[0]));
      if (!fs.existsSync(f)) return next();
      res.setHeader('Content-Type', 'application/octet-stream');
      if (req.method === 'HEAD') { res.setHeader('Content-Length', fs.statSync(f).size); return res.end(); }
      fs.createReadStream(f).pipe(res);
    });
  },
});

export default defineConfig({
  base: './',
  plugins: [fallbackModels()],
  // costume.js (appli principale) doit utiliser le même three que le jeu
  resolve: { alias: [{ find: /^three$/, replacement: path.resolve(__dirname, 'node_modules/three/build/three.module.js') }] },
  build: {
    outDir: '../public/openworld',
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
  },
  // les tenues 3D viennent de l'appli principale (../src/costume.js)
  server: { host: true, fs: { allow: ['..'] } },
});
