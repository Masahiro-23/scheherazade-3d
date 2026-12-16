// Open world test: real-map path (Overpass answered by a fixture), walking, trigger, call, tools, exit.
// Needs: npx http-server public -p 8080 -c-1   and   node tests/mock.mjs
// usage: node tests/world.mjs [mobile|desktop] [worldId] [offline]
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const kind = process.argv[2] || 'mobile';
const wid = process.argv[3] || 'ma';
const offline = process.argv[4] === 'offline';
const W = { ma: [31.6274, -7.9882], shibuya: [35.6595, 139.7004], eiffel: [48.8552, 2.2951], jp: [35.00335, 135.77505], fr: [48.8865, 2.3408], gb: [51.5117, -0.1233] }[wid] || [31.6259, -7.9892];

// a fake neighbourhood around a square, in the Overpass "out geom" format
function fixture() {
  const kx = 111320 * Math.cos(W[0] * Math.PI / 180), kz = 110574;
  const ll = (x, z) => ({ lat: W[0] - z / kz, lon: W[1] + x / kx });
  const els = [];
  let id = 1, s = 3;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let ring = 0; ring < 5; ring++) {
    const R = 26 + ring * 22, n = 10 + ring * 6;
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2 + ring, a1 = a0 + (Math.PI * 2 / n) * 0.72;
      const r0 = R, r1 = R + 10 + r() * 6;
      const pts = [[Math.cos(a0) * r0, Math.sin(a0) * r0], [Math.cos(a1) * r0, Math.sin(a1) * r0], [Math.cos(a1) * r1, Math.sin(a1) * r1], [Math.cos(a0) * r1, Math.sin(a0) * r1]];
      pts.push(pts[0]);
      els.push({ type: 'way', id: id++, tags: { building: 'yes', 'building:levels': String(1 + Math.floor(r() * 4)) }, geometry: pts.map(([x, z]) => ll(x, z)) });
    }
  }
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; els.push({ type: 'way', id: id++, tags: { highway: k % 2 ? 'pedestrian' : 'residential' }, geometry: [ll(Math.cos(a) * 8, Math.sin(a) * 8), ll(Math.cos(a) * 140, Math.sin(a) * 140)] }); }
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.25; els.push({ type: 'node', id: id++, lat: ll(Math.cos(a) * 17, Math.sin(a) * 17).lat, lon: ll(Math.cos(a) * 17, Math.sin(a) * 17).lon, tags: k % 2 ? { amenity: 'cafe', name: 'Café ' + k } : { shop: 'greengrocer' } }); }
  return { elements: els };
}

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext(kind === 'mobile'
  ? { viewport: { width: 412, height: 860 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, permissions: ['microphone'] }
  : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, permissions: ['microphone'] });
const page = await ctx.newPage();
const logs = [];
page.on('console', (m) => { if (!/GL Driver|Password field|GPU stall|swiftshader/i.test(m.text())) logs.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
let overpassCalls = 0;
await page.route(/overpass/, (route) => { overpassCalls++; if (offline) return route.abort(); route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(fixture()) }); });
const base = 'http://localhost:8080/?nosw&mockws=' + encodeURIComponent('ws://localhost:8787/ws') + '&mockapi=' + encodeURIComponent('http://localhost:8787/v1beta');
await page.goto(base);
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('sz3d', JSON.stringify({ key: 'test', tourDone: true, lang: 'ma' })); indexedDB.deleteDatabase('sz3d'); });
await page.goto(base);
await page.waitForFunction(() => window.__sz && window.__sz.loaded, null, { timeout: 120000 });
await page.waitForTimeout(800);
await page.screenshot({ path: `/tmp/w-${kind}-0-home.png` });
await page.click('#worldBtn');
await page.waitForTimeout(400);
await page.screenshot({ path: `/tmp/w-${kind}-1-sheet.png` });
const tiles = await page.$$('#worldList button');
console.log('world tiles:', tiles.length);
await page.evaluate((id) => window.__sz.enterWorld(id), wid);
await page.waitForFunction(() => window.__sz.world.active && document.getElementById('loading').classList.contains('done'), null, { timeout: 120000 });
await page.waitForTimeout(1500);
const info = await page.evaluate(() => { const w = window.__sz.world; return { src: w.city.source, b: w.city.buildings.length, pois: (w.city.pois || []).length, life: w.lifeInfo, npcs: w.npcs.map((n) => [n.id, n.scene.id, Math.round(n.pos.distanceTo(w.player.pos))]), daily: document.getElementById('worldDaily').textContent }; });
console.log('overpass calls', overpassCalls, JSON.stringify(info));
await page.screenshot({ path: `/tmp/w-${kind}-2-start.png` });

// walk: keyboard on desktop, joystick drag on mobile
if (kind === 'desktop') {
  await page.keyboard.down('z'); await page.waitForTimeout(1200); await page.keyboard.up('z');
  await page.keyboard.down('d'); await page.waitForTimeout(600); await page.keyboard.up('d');
} else {
  const cdp = await ctx.newCDPSession(page);
  const tp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await tp('touchStart', 100, 700);
  for (let i = 1; i <= 8; i++) { await tp('touchMove', 100, 700 - i * 7); await page.waitForTimeout(40); }
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `/tmp/w-${kind}-3-joystick.png` });
  await tp('touchEnd');
}
const moved = await page.evaluate(() => { const p = window.__sz.world.player.pos; return [p.x.toFixed(2), p.z.toFixed(2)]; });
console.log('player after walking:', moved);
await page.screenshot({ path: `/tmp/w-${kind}-4-walked.png` });

// go to the first character (teleport next to them, then step in)
await page.evaluate(() => { const w = window.__sz.world, n = w.npcs[0]; const d = w.player.pos.clone().sub(n.pos).setY(0).normalize(); w.player.pos.copy(n.pos).addScaledVector(d, 3.2); w.player.heading = Math.atan2(-d.x, -d.z); w.cam.yawG = w.cam.yaw = w.player.heading; });
await page.waitForTimeout(500);
await page.screenshot({ path: `/tmp/w-${kind}-5-near.png` });
await page.evaluate(() => { const w = window.__sz.world, n = w.npcs[0]; const d = w.player.pos.clone().sub(n.pos).setY(0).normalize(); w.player.pos.copy(n.pos).addScaledVector(d, 2.0); });
await page.waitForTimeout(600);
const btn = await page.evaluate(() => ({ shown: !document.getElementById('talkBtn').hidden, name: document.getElementById('talkName').textContent, mode: window.__sz.world.mode }));
console.log('talk button near the character (must be shown, still walking):', JSON.stringify(btn));
await page.screenshot({ path: `/tmp/w-${kind}-5b-button.png` });
if (kind === 'desktop') await page.keyboard.press('e'); else await page.tap('#talkBtn');
await page.waitForTimeout(3500);
const talk = await page.evaluate(() => ({ mode: window.__sz.world.mode, incall: document.body.classList.contains('incall'), name: document.getElementById('charName').textContent, missions: !document.getElementById('missions').hidden, status: document.getElementById('statusText').textContent, bot: document.getElementById('botLine').textContent, amb: window.__sz.amb.duck }));
console.log('talk:', JSON.stringify(talk));
await page.screenshot({ path: `/tmp/w-${kind}-6-talk.png` });
// tools coming from the model
await page.evaluate(() => { const t = window.__sz.onTool; t('set_emotion', { emotion: 'happy' }); t('note_word', { word: 'bghit', meaning: 'je veux' }); t('mission_done', { number: 1 }); });
await page.waitForTimeout(2500);
await page.screenshot({ path: `/tmp/w-${kind}-7-tools.png` });
const nb = await page.evaluate(() => JSON.parse(localStorage.getItem('sz3d-notebook') || '{}').words);
console.log('notebook words:', JSON.stringify(nb), 'missions done:', await page.evaluate(() => window.__sz.call && [...window.__sz.call.missions]));
// complete the daily scene if this is the daily character
await page.evaluate(() => { const w = window.__sz.world; window.__sz.onTool('scene_complete', { stars: 4, advice: 'Très bien !' }); });
await page.waitForTimeout(500);
await page.click('#callBtn');
await page.waitForTimeout(1200);
const after = await page.evaluate(() => ({ mode: window.__sz.world.mode, incall: document.body.classList.contains('incall'), report: !document.getElementById('report').hidden, daily: document.getElementById('worldDaily').textContent, rep: document.getElementById('repAgain') && document.getElementById('repAgain').textContent }));
console.log('after hang up:', JSON.stringify(after));
await page.screenshot({ path: `/tmp/w-${kind}-8-report.png` });
await page.click('#closeReport').catch(() => {});
await page.waitForTimeout(1500);
const again = await page.evaluate(() => window.__sz.world.mode);
console.log('mode right after (must stay walk, no re-trigger):', again);
await page.screenshot({ path: `/tmp/w-${kind}-9-back.png` });
await page.click('#worldExit');
await page.waitForTimeout(1200);
console.log('exit ok:', await page.evaluate(() => !window.__sz.world.active && !document.body.classList.contains('inworld')));
await page.screenshot({ path: `/tmp/w-${kind}-10-exit.png` });
console.log('fps:', await page.evaluate(() => Math.round(window.__sz.stage.fps)));
console.log('LOGS:\n' + logs.join('\n'));
await browser.close();
