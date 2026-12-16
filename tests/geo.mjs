// Geographic mode tests.
//  node tests/geo.mjs check            -> walk check of the 13 bundled places (no browser)
//  node tests/geo.mjs play [mobile]    -> Marrakech in the browser: walk 20 m, walk towards the camera,
//                                         jump against a wall, talk to Leïla, hang up (position/camera back)
//  node tests/geo.mjs cities           -> enter and leave every place, timings, fps, errors
// Needs (play, cities): npx http-server public -p 8080 -c-1   and   node tests/mock.mjs
import fs from 'node:fs';
const mode = process.argv[2] || 'check';
const out = [];
const log = (...a) => { const s = a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' '); out.push(s); console.log(s); };

if (mode === 'check') {
  const { geoToCity, buildGeoGrid, geoSpawn, geoPlaceNPCs, checkWalk } = await import('../src/geo.js');
  const { WORLDS } = await import('../src/worlds.js');
  let bad = 0;
  for (const w of WORLDS) {
    const t0 = performance.now();
    const city = geoToCity(JSON.parse(fs.readFileSync(`public/geo/${w.id}.json`, 'utf8')), w);
    const grid = buildGeoGrid(city);
    const sp = geoSpawn(grid);
    const spots = geoPlaceNPCs(grid, sp, w.npcs.length, 7);
    const c = checkWalk(grid, sp, spots);
    if (!c.ok || c.straight < 12 || spots.length < w.npcs.length) bad++;
    log(w.id.padEnd(8), c.ok ? 'OK ' : 'BAD', `${(performance.now() - t0).toFixed(0)} ms`, `départ ${c.spawn} ligne droite ${c.straight} m, plus loin ${c.farthest} m, PNJ à pied: ${c.npcs.map((n) => n.ok ? n.path + ' m' : 'INACCESSIBLE').join(', ')}`);
  }
  log(bad ? `${bad} lieu(x) en échec` : 'tous les lieux praticables');
  process.exit(bad ? 1 : 0);
}

const { chromium } = await import('/opt/node22/lib/node_modules/playwright/index.mjs');
const mobile = process.argv[3] === 'mobile';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext(mobile ? { viewport: { width: 412, height: 860 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, permissions: ['microphone'] } : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, permissions: ['microphone'] });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall|swiftshader|favicon/i.test(m.text())) errs.push(m.text()); });
await page.route(/overpass|nominatim/, (r) => r.abort());
const base = 'http://localhost:8080/?nosw&mockws=' + encodeURIComponent('ws://localhost:8787/ws') + '&mockapi=' + encodeURIComponent('http://localhost:8787/v1beta');
await page.goto(base);
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('sz3d', JSON.stringify({ key: 'test', tourDone: true, lang: 'ma' })); indexedDB.deleteDatabase('sz3d'); });
await page.goto(base);
await page.waitForFunction(() => window.__sz && window.__sz.loaded, null, { timeout: 120000 });
const enter = async (id) => {
  const t0 = Date.now();
  await page.evaluate((id) => window.__sz.enterWorld(id), id);
  await page.waitForFunction(() => window.__sz.world.active && document.getElementById('loading').classList.contains('done'), null, { timeout: 120000 });
  return Date.now() - t0;
};
const st = () => page.evaluate(() => { const w = window.__sz.world, p = w.player.pos; return { x: +p.x.toFixed(2), z: +p.z.toFixed(2), h: +w.player.heading.toFixed(2), yaw: +w.cam.yaw.toFixed(2), pitch: +w.cam.pitch.toFixed(2), dist: +w.cam.dist.toFixed(2), mode: w.mode, steps: w.steps, fps: Math.round(window.__sz.stage.fps), y: +w.player.y.toFixed(2) }; });

if (mode === 'play') {
  const ms = await enter('ma');
  const info = await page.evaluate(() => { const w = window.__sz.world; return { src: w.city.source, b: w.city.buildings.length, check: w.geoCheck, npcs: w.npcs.map((n) => [n.id, n.av ? '3D' : 'image', +n.pos.x.toFixed(1), +n.pos.z.toFixed(1)]) }; });
  log('Marrakech chargé en', ms, 'ms', info);
  await page.screenshot({ path: `/tmp/geo-${mobile ? 'm' : 'd'}-1-start.png` });
  // 1. straight down the street for 12 s of game time (steps are fixed at 1/60 s: count them)
  const a = await st();
  if (mobile) {
    const cdp = await ctx.newCDPSession(page);
    const tp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    await tp('touchStart', 100, 700);
    for (let i = 1; i <= 8; i++) { await tp('touchMove', 100, 700 - i * 6); await page.waitForTimeout(30); }
    await page.waitForFunction((s0) => window.__sz.world.steps - s0 > 60 * 8, a.steps, { timeout: 120000 });
    await page.screenshot({ path: '/tmp/geo-m-2-walk.png' });
    await tp('touchEnd');
  } else {
    await page.keyboard.down('z');
    await page.waitForFunction((s0) => window.__sz.world.steps - s0 > 60 * 8, a.steps, { timeout: 120000 });
    await page.screenshot({ path: '/tmp/geo-d-2-walk.png' });
    await page.keyboard.up('z');
  }
  await page.waitForTimeout(600);
  const b = await st();
  const walked = Math.hypot(b.x - a.x, b.z - a.z);
  log('marche 8 s de jeu :', walked.toFixed(1), 'm (attendu ≈ 13 m à 1,65 m/s), pas physiques', b.steps - a.steps, 'fps rendu', b.fps);
  // 2. walk towards the camera: the camera must not swing round
  const c0 = await st();
  await page.keyboard.down('s');
  await page.waitForFunction((s0) => window.__sz.world.steps - s0 > 60 * 3, c0.steps, { timeout: 60000 });
  await page.screenshot({ path: `/tmp/geo-${mobile ? 'm' : 'd'}-3-towards-camera.png` });
  await page.keyboard.up('s');
  await page.waitForTimeout(300);
  const c1 = await st();
  const dyaw = Math.abs(((c1.yaw - c0.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  log('marche vers la caméra : déplacement', Math.hypot(c1.x - c0.x, c1.z - c0.z).toFixed(1), 'm, rotation caméra', dyaw.toFixed(2), 'rad (doit rester < 0,3)');
  // 3. diagonal run (Z + D + Shift), from the start, the street ahead
  await page.evaluate(() => { const w = window.__sz.world; w.player.pos.set(w.spawn[0], 0, w.spawn[1]); w.prevPos = w.player.pos.clone(); w.player.heading = w.cam.yaw = w.cam.yawG = w.spawn.heading + 0.6; });
  await page.waitForTimeout(200);
  const r0 = await st();
  await page.keyboard.down('Shift'); await page.keyboard.down('z'); await page.keyboard.down('d');
  await page.waitForFunction((s0) => window.__sz.world.steps - s0 > 60 * 2, r0.steps, { timeout: 60000 });
  const rs = await page.evaluate(() => window.__sz.world.player.speed);
  await page.keyboard.up('d'); await page.keyboard.up('z'); await page.keyboard.up('Shift');
  log('course diagonale : vitesse', rs.toFixed(2), 'm/s (course 4,8)');
  // 4. jump against a wall: walk into the nearest wall, jump, must stay out of the building
  const wall = await page.evaluate(() => {
    const w = window.__sz.world, P = w.player.pos;
    let best = null;
    for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2; for (let t = 0; t < 12; t += 0.25) { if (w.grid.at(P.x + Math.sin(a) * t, P.z + Math.cos(a) * t)) { if (!best || t < best.t) best = { a, t }; break; } } }
    if (best) { w.cam.yawG = w.cam.yaw = best.a; w.player.heading = best.a; }
    return best;
  });
  await page.keyboard.down('z');
  for (let i = 0; i < 4; i++) { await page.waitForTimeout(700); await page.keyboard.press('Space'); }
  await page.waitForTimeout(1500);
  await page.keyboard.up('z');
  const j = await page.evaluate(() => { const w = window.__sz.world, P = w.player.pos; return { inside: w.grid.at(P.x, P.z), blocked: w.blockedAt(P.x, P.z), y: w.player.y }; });
  log('saut contre un mur (mur à', wall && wall.t, 'm) : dans un bâtiment =', !!j.inside, ', capsule en collision =', j.blocked);
  await page.screenshot({ path: `/tmp/geo-${mobile ? 'm' : 'd'}-4-wall.png` });
  // 5. go to Leïla, talk, hang up: controls, camera and position come back at once
  await page.evaluate(() => { const w = window.__sz.world, n = w.npcs.find((x) => x.id === 'leila'); const d = w.player.pos.clone().sub(n.pos).setY(0).normalize(); w.player.pos.copy(n.pos).addScaledVector(d, 2.2); w.prevPos = w.player.pos.clone(); });
  await page.waitForTimeout(800);
  const before = await st();
  const near = await page.evaluate(() => document.getElementById('talkName').textContent);
  if (mobile) await page.tap('#talkBtn'); else await page.keyboard.press('e');
  await page.waitForTimeout(3500);
  const talk = await page.evaluate(() => ({ mode: window.__sz.world.mode, name: document.getElementById('charName').textContent, status: document.getElementById('statusText').textContent, duck: window.__sz.amb.duck }));
  log('bouton Parler :', near, '→', talk);
  await page.screenshot({ path: `/tmp/geo-${mobile ? 'm' : 'd'}-5-leila.png` });
  const setup = fs.readdirSync('/tmp').filter((f) => f.startsWith('mock-setup-')).map((f) => ['/tmp/' + f, fs.statSync('/tmp/' + f).mtimeMs]).sort((p, q) => q[1] - p[1])[0];
  const prompt = setup ? fs.readFileSync(setup[0], 'utf8') : '';
  log('consigne envoyée au modèle : salut exact =', prompt.includes('«السلام، شنو بغيتي؟»'), ', répéter plus lentement =', /more slowly/.test(prompt), ', se taire quand il parle =', /stop and listen/.test(prompt));
  await page.click('#callBtn');
  await page.waitForTimeout(150);
  const after = await st();
  log('raccroché (150 ms après) :', { mode: after.mode, position: [after.x, after.z], avant: [before.x, before.z], camera: [after.yaw, after.pitch, after.dist], cameraAvant: [before.yaw, before.pitch, before.dist] });
  await page.click('#closeReport').catch(() => {});
  const m0 = await st();
  await page.keyboard.down('s');
  await page.waitForFunction((s0) => window.__sz.world.steps - s0 > 60, m0.steps, { timeout: 60000 });
  log('pendant la touche :', await page.evaluate(() => { const w = window.__sz.world; return { active: w.active, mode: w.mode, keys: [...w.keys], v: w.player.vel && [w.player.vel.x, w.player.vel.z], blocked: w.blockedAt(w.player.pos.x, w.player.pos.z), runLock: w.runLock }; }));
  await page.keyboard.up('s');
  const moved = await st();
  log('état après raccrochage :', await page.evaluate(() => ({ focus: document.activeElement && (document.activeElement.id || document.activeElement.tagName), keys: [...window.__sz.world.keys], acc: window.__sz.world.acc, frozen: window.__sz.world.player.frozen, report: !document.getElementById('report').hidden })));
  log('commandes rendues : déplacement après raccrochage', Math.hypot(moved.x - after.x, moved.z - after.z).toFixed(2), 'm');
  await page.screenshot({ path: `/tmp/geo-${mobile ? 'm' : 'd'}-6-back.png` });
}

if (mode === 'cities') {
  const { WORLDS } = await import('../src/worlds.js');
  for (const w of WORLDS) {
    const ms = await enter(w.id);
    await page.keyboard.down('z'); await page.waitForTimeout(1500); await page.keyboard.up('z');
    const s = await st();
    const i = await page.evaluate(() => { const w = window.__sz.world; return { src: w.city.source, b: w.city.buildings.length, ok: w.geoCheck && w.geoCheck.ok, npcs: w.npcs.length, mem: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null }; });
    log(w.id.padEnd(8), ms + ' ms', i, 'fps', s.fps);
    await page.screenshot({ path: `/tmp/geo-city-${w.id}.png` });
  }
  await page.click('#worldExit');
  await page.waitForTimeout(800);
  log('retour à l’accueil :', await page.evaluate(() => !window.__sz.world.active));
}
log('erreurs :', errs.length ? errs : 'aucune');
fs.writeFileSync(`/tmp/geo-${mode}${mobile ? '-mobile' : ''}.log`, out.join('\n'));
await browser.close();
