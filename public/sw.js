// Offline cache: the app opens instantly, the 3D characters are downloaded only once.
const VERSION = 'sz3d-202612172026';
const SHELL = ['./', 'index.html', 'app.js?v=202612172026', 'style.css?v=202612172026', 'worklets.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'models/scheherazade.vrm'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== 'sz3d-models').map((k) => caches.delete(k))))
    // pictures saved by older versions without a fingerprint could be out of date: forget them
    .then(() => caches.open('sz3d-models')).then((c) => c.keys().then((reqs) => Promise.all(reqs.filter((r) => /\/(thumbs|portraits|decors|sounds)\//.test(r.url) && !/[?&]v=/.test(r.url)).map((r) => c.delete(r)))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // Google API calls go straight to the network
  if (url.pathname.includes('/openworld/')) return; // le jeu Open-World a ses propres fichiers
  if (/\.(vrm|glb)$/.test(url.pathname) || /\/(thumbs|portraits|decors|sounds)\//.test(url.pathname)) {
    // characters, portraits and scenery: cache first, they never change for a given name
    e.respondWith(caches.open('sz3d-models').then(async (c) => {
      const hit = await c.match(req) || await caches.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }
  // app files: answer from cache instantly, refresh it in the background
  e.respondWith(caches.open(VERSION).then(async (c) => {
    const page = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('index.html');
    const key = page ? './' : req;
    const hit = await c.match(key, { ignoreSearch: page });
    const net = fetch(req, { cache: 'no-cache' }).then((res) => { if (res.ok) c.put(key, res.clone()); return res; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || new Response('Hors ligne', { status: 503 });
  }));
});
