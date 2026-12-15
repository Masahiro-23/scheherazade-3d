// Locomotion test in the open world: inertia, walk -> run blend, jump, landing, mobile buttons.
// Needs the same servers as tests/world.mjs.  usage: node tests/loco.mjs [desktop|mobile]
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const kind = process.argv[2] || 'desktop';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext(kind === 'mobile' ? { viewport: { width: 412, height: 860 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage(); const logs = [];
page.on('console', (m) => { if (!/GL Driver|GPU stall|Password/.test(m.text())) logs.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
page.on('response', (r) => { if (r.status() >= 400) logs.push('HTTP ' + r.status() + ' ' + r.url().slice(0, 120)); });
await page.route(/overpass/, (r) => r.abort());
const base = 'http://localhost:8080/?nosw&offlinemap';
await page.goto(base); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('sz3d', JSON.stringify({ key: 'test', tourDone: true, lang: 'fr' })); }); await page.goto(base);
await page.waitForFunction(() => window.__sz && window.__sz.loaded, null, { timeout: 120000 });
await page.evaluate(() => window.__sz.enterWorld('fr'));
await page.waitForFunction(() => window.__sz.world.active && document.getElementById('loading').classList.contains('done'), null, { timeout: 120000 });
// move the characters away so nobody starts talking during the test
await page.evaluate(() => { for (const n of window.__sz.world.npcs) n.armed = false; });
const st = () => page.evaluate(() => { const P = window.__sz.world.player, a = window.__sz.world.avatar; return { speed: +P.speed.toFixed(2), run: +(P.run || 0).toFixed(2), y: +(P.y || 0).toFixed(2), air: +(P.air || 0).toFixed(2), phase: +a.walkPhase.toFixed(2), x: +P.pos.x.toFixed(2), z: +P.pos.z.toFixed(2) }; });
const samples = [];
if (kind === 'desktop') {
  await page.keyboard.down('z');
  for (let i = 0; i < 6; i++) { await page.waitForTimeout(150); samples.push(['walk', await st()]); }
  await page.screenshot({ path: '/tmp/l-walk.png' });
  await page.keyboard.down('Shift');
  for (let i = 0; i < 6; i++) { await page.waitForTimeout(150); samples.push(['run', await st()]); }
  await page.screenshot({ path: '/tmp/l-run.png' });
  await page.keyboard.press('Space');
  await page.waitForTimeout(250); samples.push(['jump', await st()]);
  await page.screenshot({ path: '/tmp/l-jump.png' });
  await page.waitForTimeout(500); samples.push(['landed', await st()]);
  await page.keyboard.up('Shift'); await page.keyboard.up('z');
  for (let i = 0; i < 5; i++) { await page.waitForTimeout(100); samples.push(['stop', await st()]); }
} else {
  await page.click('#runBtn');
  const cdp = await ctx.newCDPSession(page);
  const tp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await tp('touchStart', 100, 700); for (let i = 1; i <= 6; i++) { await tp('touchMove', 100, 700 - i * 5); await page.waitForTimeout(30); }
  for (let i = 0; i < 6; i++) { await page.waitForTimeout(150); samples.push(['run(lock)', await st()]); }
  await page.screenshot({ path: '/tmp/l-m-run.png' });
  await page.tap('#jumpBtn').catch(async () => { await page.dispatchEvent('#jumpBtn', 'pointerdown'); });
  await page.waitForTimeout(250); samples.push(['jump', await st()]);
  await page.screenshot({ path: '/tmp/l-m-jump.png' });
  await tp('touchEnd');
  await page.waitForTimeout(800); samples.push(['stop', await st()]);
}
for (const [k, v] of samples) console.log(k.padEnd(10), JSON.stringify(v));
console.log('LOGS:\n' + logs.join('\n'));
await browser.close();
