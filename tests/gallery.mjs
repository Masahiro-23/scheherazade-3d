// node gallery.mjs out.png "char:outfit:decor" ... ; env FRAMING=full|bust HOLO=0|1
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const out = process.argv[2];
const items = process.argv.slice(3);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const logs = [];
page.on('console', (m) => { if (m.type() !== 'log' && m.type() !== 'info') logs.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
const framing = process.env.FRAMING || 'full';
const holo = process.env.HOLO !== '0';
await page.addInitScript(([framing, holo]) => { localStorage.setItem('sz3d', JSON.stringify({ walk: false, framing, holo, decor: 'nuit' })); }, [framing, holo]);
await page.goto('http://localhost:8080/?nokey&nosw');
await page.waitForFunction(() => window.__sz && window.__sz.loaded, null, { timeout: 120000 });
const shots = [];
for (const it of items) {
  const [c, o, d] = it.split(':');
  await page.evaluate(([c, o, d]) => window.__sz.show(c, o || null, d || null), [c, o, d]);
  await page.evaluate(() => { const a = window.__sz.stage.avatar; a.idleTime = 0; a.canWalk = false; a.gesture = null; a.userYaw = +(new URLSearchParams(location.search).get('yaw') || 0); });
  if (process.env.YAW) await page.evaluate((y) => { window.__sz.stage.avatar.userYaw = y; window.__sz.stage.dragging = true; }, +process.env.YAW);
  await page.waitForTimeout(+(process.env.WAIT || 1800));
  const f = `/tmp/g_${shots.length}.png`;
  await page.screenshot({ path: f });
  shots.push(f);
}
console.log(logs.slice(0, 30).join('\n'));
await browser.close();
import { execFileSync } from 'child_process';
execFileSync('python3', ['-c', `
import sys
from PIL import Image
fs=sys.argv[2:]; ims=[Image.open(f) for f in fs]
w,h=ims[0].size; cols=min(4,len(ims)); rows=(len(ims)+cols-1)//cols
s=Image.new('RGB',(w*cols,h*rows))
for i,im in enumerate(ims): s.paste(im,((i%cols)*w,(i//cols)*h))
s.thumbnail((1600,1600)); s.save(sys.argv[1])
`, out, ...shots]);
