import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const key = process.argv[2] || 'test';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, permissions: ['microphone'] });
const page = await ctx.newPage();
const logs = [];
page.on('console', (m) => { if (!/GL Driver|Password field/.test(m.text())) logs.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
const base = 'http://localhost:8080/?nosw&mockws=' + encodeURIComponent('ws://localhost:8787/ws') + '&mockapi=' + encodeURIComponent('http://localhost:8787/v1beta');
await page.goto(base);
await page.evaluate(() => localStorage.clear());
await page.goto(base);
await page.waitForFunction(() => document.getElementById('loading').classList.contains('done'), null, { timeout: 120000 });
// onboarding should be open (no key yet)
await page.waitForTimeout(1200);
console.log('onboard visible:', await page.isVisible('#onboard'));
await page.fill('#keyInput', key);
await page.click('#saveKey');
await page.waitForTimeout(1500);
console.log('keyMsg:', await page.textContent('#keyMsg'), '| onboard visible:', await page.isVisible('#onboard'));
if (key === 'bad') { await browser.close(); process.exit(0); }
await page.click('#callBtn');
const samples = [];
for (let i = 0; i < 16; i++) {
  await page.waitForTimeout(1000);
  samples.push(await page.evaluate(() => [document.getElementById('statusText').textContent, document.getElementById('botLine').textContent, document.getElementById('meLine').textContent, window.__sz.audio.playing, document.body.classList.contains('incall')].join(' | ')));
  if (i === 2) await page.screenshot({ path: '/tmp/e2e-speaking.png' });
}
console.log(samples.join('\n'));
// typed message
await page.click('#keyboardBtn');
await page.fill('#typeInput', 'I ate couscous');
await page.press('#typeInput', 'Enter');
await page.waitForTimeout(2500);
console.log('after typing:', await page.evaluate(() => [document.getElementById('botLine').textContent, document.getElementById('meLine').textContent].join(' | ')));
await page.screenshot({ path: '/tmp/e2e-typed.png' });
await page.click('#callBtn');
await page.waitForTimeout(500);
console.log('after hangup:', await page.textContent('#statusText'), 'incall', await page.evaluate(() => document.body.classList.contains('incall')));
console.log('history:', await page.evaluate(() => localStorage.getItem('sz3d-history')));
console.log('diag:', await page.textContent('#diag'));
console.log(logs.join('\n'));
await browser.close();
