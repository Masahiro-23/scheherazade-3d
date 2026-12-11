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
    this.variant = 0; // 0 = full setup, 1 = minimal setup, 2 = modalities at top level
    this.reconnects = 0;
  }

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
    if (this.variant === 2) {
      setup.responseModalities = gen.responseModalities;
      setup.speechConfig = gen.speechConfig;
    } else {
      setup.generationConfig = gen;
    }
    if (this.variant === 0) {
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
        if (!fatal && (ev.code === 1007 || /invalid|unknown name|cannot find field|not supported/.test(r)) && this.variant < 2 && !/not found/.test(r)) {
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
      const responses = (msg.toolCall.functionCalls || []).map((f) => ({ id: f.id, name: f.name, response: { result: 'ok' } }));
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
