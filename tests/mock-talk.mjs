// Faux serveur Gemini Live qui écoute vraiment : il détecte ta voix, se laisse couper, appelle les outils.
// node tests/mock-talk.mjs [port]   (?quota : refuse la connexion comme Google quand la limite est atteinte)
import { WebSocketServer } from 'ws';
import http from 'node:http';
const port = +process.argv[2] || 8788;
export const stats = { text: 0, setups: [], interrupts: 0, turns: 0, toolResponses: [], texts: [], speechChunks: 0 };
const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.url === '/stats') return res.end(JSON.stringify(stats));
  if (req.url.startsWith('/v1beta/models?')) return res.end(JSON.stringify({ models: [{ name: 'models/gemini-3.8-live', supportedGenerationMethods: ['bidiGenerateContent'] }] }));
  res.writeHead(404); res.end();
});
const pcm = (sec) => { const n = 24000 * sec, b = Buffer.alloc(n * 2); for (let i = 0; i < n; i++) { const t = i / 24000; b.writeInt16LE(Math.round(9000 * Math.sin(2 * Math.PI * 220 * t) * (0.3 + 0.7 * Math.abs(Math.sin(t * 9)))), i * 2); } return b; };
new WebSocketServer({ server }).on('connection', (ws, req) => {
  if (req.url.includes('quota')) { ws.on('message', () => ws.close(1011, 'You exceeded your current quota')); return; }
  const send = (o) => ws.readyState === 1 && ws.send(JSON.stringify(o));
  let iv = null, talking = false, loud = 0, quiet = 0, inSpeech = false, pause = 800;
  const speak = (text, sec) => {
    clearInterval(iv); talking = true; const a = pcm(sec), w = text.split(' '); let i = 0, k = 0;
    iv = setInterval(() => {
      if (k < w.length) send({ serverContent: { outputTranscription: { text: (k ? ' ' : '') + w[k++] } } });
      if (i < a.length) { send({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: a.subarray(i, i + 9600).toString('base64') } }] } } }); i += 9600; }
      else { clearInterval(iv); setTimeout(() => { talking = false; }, sec * 1000 - 1500); send({ serverContent: { turnComplete: true } }); }
    }, 30);
  };
  ws.on('message', (d) => {
    const m = JSON.parse(d);
    if (m.setup) { stats.setups.push(m.setup); pause = m.setup.realtimeInputConfig?.automaticActivityDetection?.silenceDurationMs || 800; return send({ setupComplete: {} }); }
    if (m.toolResponse) return stats.toolResponses.push(m.toolResponse);
    const r = m.realtimeInput || {};
    if (r.text) { stats.texts.push(r.text); return speak('Iwa, merhba bik a khouya, chouf had l-3tour zwinin, kayn kamoun, kayn ras el hanout', 8); }
    if (!r.audio) return;
    const b = Buffer.from(r.audio.data, 'base64'); let e = 0; for (let i = 0; i < b.length; i += 2) e += b.readInt16LE(i) ** 2;
    const v = Math.sqrt(e / (b.length / 2)) / 32768 > 0.02;
    if (v) { stats.speechChunks++; quiet = 0; if (++loud === 4 && !inSpeech) { inSpeech = true; if (talking) { stats.interrupts++; clearInterval(iv); talking = false; send({ serverContent: { interrupted: true } }); } send({ serverContent: { inputTranscription: { text: 'la la, bghit jouj limounat' } } }); } }
    else { loud = 0; quiet += 40; if (inSpeech && quiet >= pause) {
      inSpeech = false; stats.turns++;
      send({ toolCall: { functionCalls: [{ id: 't' + stats.turns, name: 'note_word', args: { word: 'jouj', phonetic: 'jouj', meaning: 'deux' } }, { id: 'c' + stats.turns, name: 'note_correction', args: { said: 'jouj limounat', correct: 'jouj d l-limounat', tip: 'ajoute « d »' } }, ...(stats.turns === 2 ? [{ id: 'm', name: 'mission_done', args: { how: 'x', number: 1 } }] : [])] } });
      setTimeout(() => speak('Ah, jouj? Wakha, jouj. Tnach l derhem.', 7), 300);
    } }
  });
});
server.listen(port, () => console.log('faux Gemini', port));
