// Gemini Live client: real-time voice conversation over one WebSocket.
// Speech in (16 kHz PCM) -> Gemini -> speech out (24 kHz PCM) + live transcripts.

const API = 'https://generativelanguage.googleapis.com/v1beta';
let WS_BASE = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';

// Test hook: lets the automated tests point the app at a local fake server.
export function setEndpointForTests(ws, api) {
  WS_BASE = ws;
  if (api) apiBase = api;
}
let apiBase = API;

export const FALLBACK_MODELS = [
  'gemini-4-live',
  'gemini-3.8-live',
  'gemini-3.1-flash-live-preview',
  'gemini-2.5-flash-native-audio-preview-12-2025',
  'gemini-2.5-flash-native-audio-preview-09-2025',
  'gemini-live-2.5-flash-preview',
];

function versionScore(name) {
  const m = name.match(/gemini-(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : 0;
}

// Ask Google which live models this key can use, best first.
export async function listLiveModels(key) {
  const res = await fetch(`${apiBase}/models?pageSize=1000&key=${encodeURIComponent(key)}`);
  if (!res.ok) {
    let msg = '';
    try { msg = (await res.json()).error.message; } catch (_) {}
    const err = new Error(msg || 'HTTP ' + res.status);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  const live = (data.models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes('bidiGenerateContent'))
    .map((m) => m.name.replace(/^models\//, ''))
    .filter((n) => !/translate|tts|image|video/i.test(n));
  const score = (n) => {
    let s = versionScore(n) * 10;
    if (/live/.test(n)) s += 5;
    if (/native-audio/.test(n)) s += 4;
    if (/thinking/.test(n)) s -= 6;
    if (/preview|exp/.test(n)) s -= 2;
    if (/lite/.test(n)) s -= 1;
    return s;
  };
  live.sort((a, b) => score(b) - score(a));
  return live;
}

export function frenchError(reason, code) {
  const r = (reason || '').toLowerCase();
  if (/api key not valid|api_key_invalid|invalid api key|permission|unauthenticated/.test(r)) return 'Ta clé Google n’est pas valide. Vérifie-la dans les réglages.';
  if (/quota|exhausted|rate|429/.test(r)) return 'Limite gratuite de Google atteinte pour le moment. Réessaie dans quelques minutes.';
  if (/location|region|not supported in your country|user location/.test(r)) return 'Google refuse ce service depuis ta région.';
  if (/not found|not supported for bidigeneratecontent|is not found/.test(r)) return 'Modèle indisponible, j’essaie le suivant…';
  if (code === 1006) return 'Connexion coupée (réseau).';
  return reason ? 'Google : ' + reason : 'Connexion interrompue.';
}

// Silent tools: the model fills the learner's notebook and ticks the scene missions.
const TOOLS = [
  { name: 'note_correction', description: 'Record a mistake the learner just made, silently, for their notebook.', parameters: { type: 'OBJECT', properties: { said: { type: 'STRING', description: 'what the learner said' }, correct: { type: 'STRING', description: 'the correct way to say it' }, tip: { type: 'STRING', description: 'very short explanation in French' } }, required: ['said', 'correct'] } },
  { name: 'note_word', description: 'Record a new useful word or expression for the learner, silently.', parameters: { type: 'OBJECT', properties: { word: { type: 'STRING', description: 'the word or expression (with romanisation if not Latin script)' }, meaning: { type: 'STRING', description: 'its French meaning' } }, required: ['word', 'meaning'] } },
  { name: 'mission_done', description: 'The learner has just accomplished one mission of the role-play scene.', parameters: { type: 'OBJECT', properties: { number: { type: 'INTEGER', description: 'mission number, starting at 1' } }, required: ['number'] } },
  { name: 'set_emotion', description: 'Show the feeling of your character on your face, silently, when it changes (happy, surprised, thinking, neutral).', parameters: { type: 'OBJECT', properties: { emotion: { type: 'STRING', enum: ['neutral', 'happy', 'surprised', 'thinking'], description: 'the feeling to show' } }, required: ['emotion'] } },
  { name: 'scene_complete', description: 'All missions are done and the scene is over.', parameters: { type: 'OBJECT', properties: { stars: { type: 'INTEGER', description: '1 to 5' }, advice: { type: 'STRING', description: 'one short encouraging sentence in French' } }, required: ['stars'] } },
];

// What each family of models accepts (Google documentation, November 2026). An unknown model is treated like the
// newest one; if Google still refuses the setup, simpler variants are tried.
export function modelTraits(name) {
  const v = versionScore(name);
  return {
    affective: v === 2.5 && /native-audio/.test(name),         // emotional voice is a switch on 2.5 only: built in after
    asyncTools: v !== 3.1,                                     // 3.1 only knows one-at-a-time tools
    silentTools: v !== 3.1 && !/extended-thinking/.test(name), // tool answers that never make the character speak
  };
}

// The pause that means "I have finished", in ms: a beginner looks for words, a fluent speaker does not.
const PAUSE = { A1: 1000, A2: 900, B1: 750, B2: 650, C1: 550, C2: 500 };
export const pauseFor = (level) => PAUSE[level] || 800;

export class LiveSession {
  constructor(opts) {
    this.key = opts.key;
    this.models = opts.models;
    this.voice = opts.voice;
    this.system = opts.system;
    this.interrupt = opts.interrupt !== false;
    this.silenceMs = opts.silenceMs || 900;
    this.on = opts.on || {};
    this.ws = null;
    this.handle = null;
    this.ready = false;
    this.closedByUser = false;
    this.modelIdx = 0;
    // 0 = full setup with async tools, 1 = full setup with plain tools, 2 = minimal setup, 3 = modalities at top level, no tools
    this.variant = 0;
    // true: the notebook and scene tools of the app; a list: tool names of the app, or complete declarations
    this.tools = opts.tools === false ? [] : Array.isArray(opts.tools) ? opts.tools.map((t) => (typeof t === 'string' ? TOOLS.find((x) => x.name === t) : t)).filter(Boolean) : TOOLS;
    this.reconnects = 0;
  }

  get hasTools() { return this.tools.length > 0 && this.variant < 3; }
  get model() { return this.models[this.modelIdx]; }

  emit(name, ...args) { const f = this.on[name]; if (f) f(...args); }

  buildSetup() {
    const gen = {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: this.voice } } },
    };
    const setup = {
      model: 'models/' + this.model,
      systemInstruction: { parts: [{ text: this.system }] },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
    };
    const traits = modelTraits(this.model);
    if (traits.affective && this.variant === 0) gen.enableAffectiveDialog = true;
    if (this.hasTools) {
      setup.tools = [{ functionDeclarations: this.tools.map((t) => (this.variant === 0 && traits.asyncTools ? { ...t, behavior: 'NON_BLOCKING' } : t)) }];
    }
    if (this.variant === 3) {
      setup.responseModalities = gen.responseModalities;
      setup.speechConfig = gen.speechConfig;
    } else {
      setup.generationConfig = gen;
    }
    if (this.variant <= 1) {
      setup.realtimeInputConfig = {
        automaticActivityDetection: {
          startOfSpeechSensitivity: 'START_SENSITIVITY_LOW',
          endOfSpeechSensitivity: 'END_SENSITIVITY_LOW',
          prefixPaddingMs: 120,
          silenceDurationMs: this.silenceMs,
        },
        activityHandling: this.interrupt ? 'START_OF_ACTIVITY_INTERRUPTS' : 'NO_INTERRUPTION',
      };
      setup.sessionResumption = this.handle ? { handle: this.handle } : {};
      setup.contextWindowCompression = { slidingWindow: {} };
    }
    return { setup };
  }

  connect() {
    this.closedByUser = false;
    this.ready = false;
    const url = `${WS_BASE}?key=${encodeURIComponent(this.key)}`;
    const ws = new WebSocket(url);
    ws.binaryType = 'arraybuffer';
    this.ws = ws;
    const t0 = performance.now();
    if (!this.swapping) this.emit('status', 'connecting', this.model);
    ws.onopen = () => {
      ws.send(JSON.stringify(this.buildSetup()));
    };
    ws.onmessage = (ev) => {
      let msg;
      try {
        const txt = typeof ev.data === 'string' ? ev.data : new TextDecoder().decode(ev.data);
        msg = JSON.parse(txt);
      } catch (_) { return; }
      this.onMessage(msg, t0);
    };
    ws.onerror = () => {};
    ws.onclose = (ev) => {
      if (this.ws !== ws) return;
      const wasReady = this.ready;
      this.ready = false;
      this.ws = null;
      if (this.closedByUser) return;
      const reason = ev.reason || '';
      if (!wasReady) {
        const r = reason.toLowerCase();
        // A resume that fails: start a fresh conversation instead.
        if (this.handle && !/api key|api_key|quota|exhausted/.test(r)) {
          this.handle = null;
          this.swapping = false;
          this.emit('log', 'resume failed: ' + reason);
          return this.connect();
        }
        // Setup refused: try a simpler setup, then the next model.
        const fatal = /api key|api_key|unauthenticated|permission|quota|exhausted|location|region/.test(r);
        if (!fatal && (ev.code === 1007 || /invalid|unknown name|cannot find field|not supported/.test(r)) && this.variant < 3 && !/not found/.test(r)) {
          this.variant++;
          this.emit('log', `setup variant ${this.variant} after: ${reason}`);
          return this.connect();
        }
        if (!fatal && this.modelIdx < this.models.length - 1 && ev.code !== 1006) {
          this.modelIdx++;
          this.variant = 0;
          this.emit('log', `model ${this.model} after: ${reason}`);
          return this.connect();
        }
        this.emit('fatal', frenchError(reason, ev.code), reason, ev.code);
        return;
      }
      // Dropped mid-conversation: resume where we were.
      if (this.reconnects < 6) {
        this.reconnects++;
        this.emit('status', 'reconnecting');
        setTimeout(() => { if (!this.closedByUser) this.connect(); }, Math.min(400 * this.reconnects, 2500));
      } else {
        this.emit('fatal', frenchError(reason, ev.code), reason, ev.code);
      }
    };
  }

  onMessage(msg, t0) {
    if (msg.setupComplete) {
      this.ready = true;
      this.swapping = false;
      this.reconnects = 0;
      this.emit('ready', this.model, Math.round(performance.now() - t0));
      return;
    }
    if (msg.sessionResumptionUpdate) {
      const u = msg.sessionResumptionUpdate;
      if (u.resumable !== false && u.newHandle) this.handle = u.newHandle;
    }
    if (msg.goAway) {
      // Server will close soon: open a fresh connection that resumes the same conversation,
      // at the end of the current answer if she is talking.
      this.emit('log', 'goAway ' + JSON.stringify(msg.goAway));
      const left = parseFloat(String(msg.goAway.timeLeft || '10').replace('s', '')) || 10;
      if (this.handle && !this.swapTimer) {
        this.pendingSwap = true;
        this.swapTimer = setTimeout(() => this.swap(), Math.max(0, Math.min(left - 1.5, 15)) * 1000);
        if (!this.inTurn) this.swap();
      }
    }
    const sc = msg.serverContent;
    if (sc) {
      if (sc.interrupted) this.emit('interrupted');
      if (sc.inputTranscription && sc.inputTranscription.text) this.emit('userText', sc.inputTranscription.text);
      if (sc.outputTranscription && sc.outputTranscription.text) this.emit('botText', sc.outputTranscription.text);
      const parts = (sc.modelTurn && sc.modelTurn.parts) || [];
      for (const p of parts) {
        if (p.inlineData && p.inlineData.data && /audio/.test(p.inlineData.mimeType || 'audio')) this.emit('audio', p.inlineData.data);
        else if (p.text && !p.thought) this.emit('botTextPart', p.text);
      }
      if (parts.length || sc.outputTranscription) this.inTurn = true;
      if (sc.generationComplete) this.emit('generationComplete');
      if (sc.interrupted || sc.turnComplete) this.inTurn = false;
      if (sc.turnComplete) this.emit('turnComplete');
      if (!this.inTurn && this.pendingSwap) this.swap();
    }
    if (msg.toolCall) {
      const calls = msg.toolCall.functionCalls || [];
      for (const f of calls) { try { this.emit('tool', f.name, f.args || {}); } catch (_) {} }
      const responses = calls.map((f) => {
        const r = { id: f.id, name: f.name, response: { result: 'ok' } };
        if (this.variant === 0 && modelTraits(this.model).silentTools) { r.scheduling = 'SILENT'; r.response.scheduling = 'SILENT'; }
        return r;
      });
      this.send({ toolResponse: { functionResponses: responses } });
    }
    if (msg.error) this.emit('log', 'error ' + JSON.stringify(msg.error));
  }

  swap() {
    if (this.swapping) return;
    clearTimeout(this.swapTimer);
    this.swapTimer = null;
    this.pendingSwap = false;
    this.swapping = true;
    const old = this.ws;
    this.ws = null;
    this.ready = false;
    if (old) { old.onclose = null; old.onmessage = null; try { old.close(); } catch (_) {} }
    this.connect();
  }

  send(obj) {
    if (this.ws && this.ready && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify(obj));
      return true;
    }
    return false;
  }

  sendAudio(b64) {
    return this.send({ realtimeInput: { audio: { data: b64, mimeType: 'audio/pcm;rate=16000' } } });
  }

  audioStreamEnd() {
    return this.send({ realtimeInput: { audioStreamEnd: true } });
  }

  sendText(text) {
    return this.send({ realtimeInput: { text } });
  }

  close() {
    clearTimeout(this.swapTimer);
    this.closedByUser = true;
    this.ready = false;
    const ws = this.ws;
    this.ws = null;
    if (ws) try { ws.close(1000, 'bye'); } catch (_) {}
  }
}

// Short sample of a voice (Gemini text-to-speech), to choose a voice before calling.
let ttsModels = null;
export async function ttsSample(key, voice, text) {
  if (!ttsModels) {
    ttsModels = ['gemini-2.5-flash-preview-tts', 'gemini-2.5-flash-tts', 'gemini-2.5-pro-preview-tts'];
    try {
      const res = await fetch(`${apiBase}/models?pageSize=1000&key=${encodeURIComponent(key)}`);
      if (res.ok) {
        const found = ((await res.json()).models || []).map((m) => m.name.replace(/^models\//, '')).filter((n) => /tts/i.test(n));
        found.sort((a, b) => (/flash/.test(b) - /flash/.test(a)) || versionScore(b) - versionScore(a));
        if (found.length) ttsModels = found;
      }
    } catch (_) {}
  }
  let last = '';
  for (const model of ttsModels) {
    const res = await fetch(`${apiBase}/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } }),
    });
    if (res.ok) {
      const data = await res.json();
      const part = (((data.candidates || [])[0] || {}).content || {}).parts || [];
      const audio = part.find((p) => p.inlineData && p.inlineData.data);
      if (audio) return audio.inlineData.data;
      last = 'pas de son';
    } else {
      try { last = (await res.json()).error.message; } catch (_) { last = 'HTTP ' + res.status; }
      if (/api key|quota|exhausted/i.test(last)) break;
    }
  }
  throw new Error(last || 'indisponible');
}

// Short written memory of older conversations (text model, same free key). Best effort: null on any failure.
export async function summarize(key, oldSummary, turns, charName) {
  const convo = turns.map((t) => (t.r === 'u' ? 'Learner: ' : charName + ': ') + t.t).join('\n');
  const prompt = `You keep the memory of ${charName}, a language teacher, about one learner.\n` +
    `Previous memory:\n${oldSummary || '(none)'}\n\nNew conversation lines:\n${convo}\n\n` +
    'Write the updated memory in English, at most 120 words, plain text, no lists: facts about the learner (life, tastes, plans, family, work), topics already discussed, words or mistakes they worked on, and where the conversation stopped. Keep older facts that still matter.';
  const txt = await generateText(key, prompt, { temperature: 0.3, maxOutputTokens: 400 });
  return txt ? txt.slice(0, 1200) : null;
}

// One request to a text model with the same free key. Null on any failure.
let textModels = null;
export async function generateText(key, prompt, generationConfig) {
  if (!textModels) {
    textModels = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];
    try {
      const res = await fetch(`${apiBase}/models?pageSize=1000&key=${encodeURIComponent(key)}`);
      if (res.ok) {
        const found = ((await res.json()).models || [])
          .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
          .map((m) => m.name.replace(/^models\//, ''))
          .filter((n) => /flash/.test(n) && !/live|tts|image|audio|thinking|exp|embed/i.test(n));
        found.sort((a, b) => versionScore(b) - versionScore(a) || (/lite/.test(a) - /lite/.test(b)) || (/preview/.test(a) - /preview/.test(b)));
        if (found.length) textModels = found.slice(0, 3);
      }
    } catch (_) {}
  }
  for (const model of textModels) {
    try {
      const res = await fetch(`${apiBase}/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig }),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const parts = (((data.candidates || [])[0] || {}).content || {}).parts || [];
      const txt = parts.filter((p) => p.text && !p.thought).map((p) => p.text).join(' ').replace(/\s+/g, ' ').trim();
      if (txt) return txt;
    } catch (_) {}
  }
  return null;
}
