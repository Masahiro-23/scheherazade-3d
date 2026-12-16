// Street life previews: stalls, terraces, passers-by, cars, minimap; and a landmark world.
// usage: node tests/life.mjs [mobile|desktop] [worldId] [offline]
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const kind = process.argv[2] || 'mobile', wid = process.argv[3] || 'ma', offline = process.argv[4] === 'offline';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext(kind === 'mobile' ? { viewport: { width: 412, height: 860 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const logs = [];
page.on('console', (m) => { if (!/GL Driver|Password field|GPU stall|swiftshader|generativelanguage|400/i.test(m.text())) logs.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.route(/overpass|nominatim/, (r) => r.abort());
const base = 'http://localhost:8080/?nosw' + (offline ? '&offlinemap' : '');
await page.goto(base);
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('sz3d', JSON.stringify({ key: 'test', tourDone: true, lang: 'fr' })); indexedDB.deleteDatabase('sz3d'); });
await page.goto(base);
await page.waitForFunction(() => window.__sz && window.__sz.loaded, null, { timeout: 120000 });
await page.evaluate((id) => window.__sz.enterWorld(id), wid);
await page.waitForFunction(() => window.__sz.world.active && document.getElementById('loading').classList.contains('done'), null, { timeout: 120000 });
await page.waitForTimeout(1500);
console.log(JSON.stringify(await page.evaluate(() => { const w = window.__sz.world; return { src: w.city.source, life: w.lifeInfo, anchors: w.life.anchors.map((a) => a.kind), mats: [...new Set(w.avatar.materials.map((m) => m.name))] }; })));
const shot = async (name, fn, arg) => {
  await page.evaluate(fn, arg);
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `/tmp/sz/life-${wid}-${kind}-${name}.png` });
};
// in front of a terrace and a stall, looking at it
const look = (k) => { const w = window.__sz.world, a = w.life.anchors.find((x) => x.kind === k) || w.life.anchors[0]; if (!a) return; const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw); w.player.pos.set(a.x + fx * 5, 0, a.z + fz * 5); w.player.heading = Math.atan2(-fx, -fz); w.cam.yawG = w.cam.yaw = w.player.heading + 0.5; w.cam.dragAt = w.time + 5; };
await shot('cafe', look, 'cafe');
await shot('market', look, 'market');
await shot('car', () => { const w = window.__sz.world, c = w.life.cars[0]; if (!c) return; c.vmax = 0; c.v = 0; w.player.pos.set(c.x + 6, 0, c.z + 6); w.player.heading = Math.atan2(-6, -6); w.cam.yawG = w.cam.yaw = w.player.heading; w.cam.pitchG = 0.18; w.cam.dragAt = w.time + 5; });
await shot('north', () => { const w = window.__sz.world; w.cam.yawG = w.cam.yaw = w.player.heading = Math.PI; w.cam.pitchG = 0.05; w.cam.dragAt = w.time + 5; });
await shot('sky', () => { const w = window.__sz.world; w.player.pos.set(0, 0, 0); w.cam.yawG = w.cam.yaw = w.player.heading = Math.PI; w.cam.pitchG = 0.02; w.cam.distG = 3; w.cam.dragAt = w.time + 5; });
console.log('fps', await page.evaluate(() => Math.round(window.__sz.stage.fps)));
console.log('LOGS:\n' + logs.join('\n'));
await browser.close();
