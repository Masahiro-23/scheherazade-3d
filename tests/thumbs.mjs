import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const ids = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.addInitScript(() => localStorage.setItem('sz3d', JSON.stringify({ walk: false, framing: 'bust', holo: true, keep: 55, decor: 'nuit' })));
await page.goto('http://localhost:8080/?nokey&nosw');
await page.waitForFunction(() => window.__sz && window.__sz.loaded, null, { timeout: 120000 });
await page.addStyleTag({ content: '.top,.dock,.hint,.subs,#toast{display:none!important}' });
for (const id of ids) {
  await page.evaluate((id) => window.__sz.show(id), id);
  await page.evaluate(() => { const a = window.__sz.stage.avatar; a.canWalk = false; a.gesture = null; a.blinkT = 99; });
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `/tmp/th_${id}.png`, clip: { x: 46, y: 40, width: 320, height: 400 } });
}
await browser.close();
