// Fake Gemini Live server for end-to-end tests.
import { WebSocketServer } from 'ws';
import http from 'node:http';
import fs from 'node:fs';
const log = (...a) => console.log('[mock]', ...a);
const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Headers': '*' }); res.end(); return; }
  if (req.url.startsWith('/v1beta/models') && !/:generateContent/.test(req.url)) {
    const key = new URL(req.url, 'http://x').searchParams.get('key');
    if (key === 'bad') { res.writeHead(400, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message: 'API key not valid. Please pass a valid API key.' } })); return; }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ models: [
      { name: 'models/gemini-2.0-flash', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-old-live', supportedGenerationMethods: ['bidiGenerateContent'] },
      { name: 'models/gemini-9.0-live', supportedGenerationMethods: ['bidiGenerateContent'] },
    ] }));
    return;
  }
  if (/:generateContent/.test(req.url)) { // final report of a scene; DEBRIEF=fail answers like an exhausted quota
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => {
      fs.writeFileSync('/tmp/mock-text.json', body);
      if (process.env.DEBRIEF === 'fail') { res.writeHead(429, { 'content-type': 'application/json' }); res.end('{"error":{"message":"quota"}}'); return; }
      const report = { strong: 'Tu as salué Karim et demandé le prix sans hésiter.', improve: 'Donne une raison quand tu proposes un prix.', phrases: [{ said: 'I am fine, thank you.', better: 'labas, l7amdollah', why: 'réponse habituelle à labas' }], scores: [4, 3, 2], next: 'Propose un prix plus bas et fais semblant de partir.' };
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(report) }] } }] }));
    });
    return;
  }
    res.writeHead(404); res.end();
});
const wss = new WebSocketServer({ server });
function speech(sec) {
  const sr = 24000, n = Math.round(sr * sec), b = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) { const t = i / sr; const env = Math.max(0, Math.sin(t * Math.PI * 4)); const v = (Math.sin(2 * Math.PI * 200 * t) + 0.5 * Math.sin(2 * Math.PI * 800 * t)) * 0.25 * env; b.writeInt16LE(Math.round(v * 32767), i * 2); }
  return b;
}
let conn = 0;
wss.on('connection', (ws, req) => {
  conn++;
  const id = conn;
  log('connect', id, req.url.replace(/key=[^&]+/, 'key=***'));
  let audioChunks = 0, bytes = 0, replied = false, speaking = false, setup = null;
  const send = (o) => ws.send(Buffer.from(JSON.stringify(o))); // binary frames like Google
  const reply = (text) => {
    speaking = true;
    const words = text.split(' ');
    const pcm = speech(2.0);
    const chunk = 4800; let i = 0, w = 0;
    const iv = setInterval(() => {
      if (ws.readyState !== 1) return clearInterval(iv);
      if (i < pcm.length) { send({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: pcm.subarray(i, i + chunk).toString('base64') } }] } } }); i += chunk; }
      if (w < words.length) { send({ serverContent: { outputTranscription: { text: (w ? ' ' : '') + words[w] } } }); w++; }
      if (i >= pcm.length && w >= words.length) { clearInterval(iv); send({ serverContent: { generationComplete: true } }); send({ serverContent: { turnComplete: true } }); speaking = false; }
    }, 60);
  };
  ws.on('message', (data) => {
    const msg = JSON.parse(data.toString());
    if (msg.setup) {
      setup = msg.setup;
      fs.writeFileSync('/tmp/mock-setup-' + id + '.txt', setup.systemInstruction.parts[0].text);
      log('setup', id, JSON.stringify({ model: setup.model, voice: setup.generationConfig?.speechConfig?.voiceConfig?.prebuiltVoiceConfig?.voiceName, hasRealtimeCfg: !!setup.realtimeInputConfig, handle: setup.sessionResumption?.handle || null, promptStart: setup.systemInstruction.parts[0].text.slice(0, 60) }));
      if (setup.model.includes('9.0') && id === 1) { ws.close(1008, 'models/gemini-9.0-live is not found for API version v1beta, or is not supported for bidiGenerateContent.'); return; }
      send({ setupComplete: {} });
      send({ sessionResumptionUpdate: { newHandle: 'handle-' + id, resumable: true } });
      return;
    }
    if (msg.realtimeInput?.text) { log('text', id, msg.realtimeInput.text);
      const tick = msg.realtimeInput.text.match(/^tick ([\d ]+)(!?)$/); // "tick 1 2 3!" ticks missions, "!" also ends the scene
      if (tick) send({ toolCall: { functionCalls: [...tick[1].trim().split(' ').map((n, i) => ({ id: 'm' + i, name: 'mission_done', args: { number: +n } })), ...(tick[2] ? [{ id: 'end', name: 'scene_complete', args: { stars: 4, advice: 'Très bien, continue !' } }] : [])] } });
      reply(replied ? 'Great! What did you eat?' : 'Hello Hakim! How are you today?'); replied = true; return; }
    if (msg.realtimeInput?.audio) {
      audioChunks++; bytes += Buffer.from(msg.realtimeInput.audio.data, 'base64').length;
      if (audioChunks === 1) log('first audio chunk', id, msg.realtimeInput.audio.mimeType, Buffer.from(msg.realtimeInput.audio.data, 'base64').length, 'bytes');
      if (audioChunks === 60 && !speaking) {
        send({ serverContent: { inputTranscription: { text: 'I am fine,' } } });
        send({ serverContent: { inputTranscription: { text: ' thank you.' } } });
        reply('Wonderful! Tell me about your day?');
      }
      if (audioChunks === 120 && id === 2) { log('sending goAway'); send({ goAway: { timeLeft: '1s' } }); }
      if (audioChunks === 150 && speaking) { log('interrupt'); send({ serverContent: { interrupted: true } }); }
      if (audioChunks % 100 === 0) log('audio chunks', id, audioChunks, 'bytes', bytes);
    }
  });
  ws.on('close', (c, r) => log('close', id, c, r.toString()));
});
server.listen(8787, () => log('listening 8787'));
