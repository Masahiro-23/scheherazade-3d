// Conversation complète avec le faux serveur : node tests/talk.mjs app|jeu|jeu-quota|jeu-sans-cle
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const mode = process.argv[2] || 'app', port = process.argv[3] || 8788, game = mode.startsWith('jeu');
// micro : 4,5 s de silence puis 2 s de voix, en boucle
const sr = 48000, N = sr * 6.5, w = Buffer.alloc(44 + N * 2);
w.write('RIFF', 0); w.writeUInt32LE(36 + N * 2, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(1, 22); w.writeUInt32LE(sr, 24); w.writeUInt32LE(sr * 2, 28); w.writeUInt16LE(2, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(N * 2, 40);
for (let i = sr * 4.5; i < N; i++) { const t = i / sr; let v = 0; for (let h = 1; h < 12; h++) v += Math.sin(2 * Math.PI * 140 * h * t) / h; w.writeInt16LE(Math.round(9000 * v * (0.4 + 0.6 * Math.abs(Math.sin(t * 12)))), 44 + i * 2); }
fs.writeFileSync('/tmp/mic.wav', w);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=/tmp/mic.wav', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: 412, height: 780 }, permissions: ['microphone'] });
await ctx.addInitScript(({ game, mode }) => {
  localStorage.setItem('sz3d', JSON.stringify({ ...(mode === 'jeu-sans-cle' ? {} : { key: 'test' }), tourDone: true, lang: 'ma', character: 'karim', g3d: false, owStyle: 'dessin' }));
  window.__robot = 0; if (window.speechSynthesis) speechSynthesis.speak = () => { window.__robot++; };
}, { game, mode });
const page = await ctx.newPage(); const errs = []; let textCalls = 0;
page.on('pageerror', (e) => errs.push(e.message));
await page.route('**/*:generateContent*', (r) => { textCalls++; r.fulfill({ json: { candidates: [{ content: { parts: [{ text: JSON.stringify({ reply: 'Salam', phonetic: 'salam', translation: 'Bonjour (traduit)', mission_done: false, new_words: [] }) }] } }] } }); });
const q = `?nosw&mockws=${encodeURIComponent(`ws://localhost:${port}/${mode === 'jeu-quota' ? 'quota' : 'ws'}`)}&mockapi=${encodeURIComponent(`http://localhost:${port}/v1beta`)}`;
await page.goto(`http://localhost:8080/${game ? 'openworld/' : ''}${q}${game ? '#marrakech' : ''}`);
const T = (id) => page.evaluate((i) => document.getElementById(i)?.textContent, id);
if (game) {
  await page.waitForFunction(() => window.__game?.npcs?.length && !window.__game.loading, null, { timeout: 240000 });
  await page.evaluate(() => { const n = __game.npcs.find((x) => x.info.name === 'Brahim'); __dialogue.start(n, __game.city); });
} else {
  await page.waitForFunction(() => window.__sz?.loaded, null, { timeout: 120000 });
  await page.click('#callBtn');
}
for (let i = 0; i < (mode.length > 3 ? 14 : game ? 16 : 24); i++) {
  await page.waitForTimeout(1000);
  console.log(i, game ? [await T('dlgLine'), await T('dlgYou'), await T('dlgStatus'), await T('dlgWords')].join(' | ') : [await T('statusText'), await T('botLine'), await T('meLine')].join(' | '));
}
console.log('requêtes texte pendant la conversation :', textCalls, '· voix du navigateur :', await page.evaluate(() => window.__robot));
if (mode === 'jeu') {
  await page.click('#trBtn');
  const ok = await page.waitForFunction(() => /traduit/.test(document.getElementById('dlgTr').textContent), null, { timeout: 30000 }).then(() => true, () => false); console.log('traduction affichée :', ok);
  console.log('après « Traduire » :', textCalls, '|', await T('dlgLine'), '|', await T('dlgTr'), '|', await T('dlgMission'));
  console.log('carnet', await page.evaluate(() => localStorage.getItem('sz3d-ow-notebook')));
}
if (!game) console.log('diag', await T('diag'), '| carnet', (await page.evaluate(() => localStorage.getItem('sz3d-notebook')) || '').slice(0, 200));
await page.screenshot({ path: `/tmp/talk-${mode}.png` });
const st = await (await fetch(`http://localhost:${port}/stats`)).json();
console.log({ interruptions: st.interrupts, tours: st.turns, outils: st.toolResponses.length, voix: st.setups.at(-1)?.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, coupure: st.setups.at(-1)?.realtimeInputConfig.activityHandling, pause: st.setups.at(-1)?.realtimeInputConfig.automaticActivityDetection.silenceDurationMs });
console.log('erreurs', errs); await b.close();
