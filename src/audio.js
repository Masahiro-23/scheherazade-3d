// Audio engine: microphone capture (16 kHz PCM16) and streamed playback (24 kHz PCM16),
// plus a spectral analyser that turns her voice into mouth shapes (visemes).

export function b64FromBuffer(buf) {
  const u = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}

export function pcm16B64ToFloat(b64) {
  const bin = atob(b64);
  const n = bin.length >> 1;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8);
    if (v >= 0x8000) v -= 0x10000;
    out[i] = v / 32768;
  }
  return out;
}

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.player = null;
    this.mic = null;
    this.stream = null;
    this.playing = false;
    this.onPlaying = () => {};
    this.onChunk = () => {};
    this.onLevel = () => {};
    this.vis = { aa: 0, ih: 0, ou: 0, ee: 0, oh: 0, open: 0 };
    this.micLevel = 0;
    this.lastPush = 0;
  }

  get ready() { return !!this.ctx; }

  // Must be called from a tap (browser autoplay rules).
  async init() {
    if (this.ctx) { if (this.ctx.state !== 'running') await this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC({ latencyHint: 'interactive' });
    const resumed = this.ctx.resume().catch(() => {});
    await this.ctx.audioWorklet.addModule('worklets.js');
    await resumed;
    this.player = new AudioWorkletNode(this.ctx, 'pcm-player', { numberOfInputs: 0, outputChannelCount: [1] });
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.35;
    this.out = this.ctx.createGain();
    this.player.connect(this.analyser);
    this.analyser.connect(this.out);
    this.out.connect(this.ctx.destination);
    this.freq = new Float32Array(this.analyser.frequencyBinCount);
    this.time = new Float32Array(this.analyser.fftSize);
    this.player.port.onmessage = (e) => {
      if (e.data.type === 'state') {
        this.playing = e.data.playing;
        this.onPlaying(this.playing);
      }
    };
  }

  async startMic() {
    if (this.stream) return;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
    });
    this.stream = stream;
    this.src = this.ctx.createMediaStreamSource(stream);
    this.mic = new AudioWorkletNode(this.ctx, 'mic-capture', { numberOfOutputs: 1, outputChannelCount: [1] });
    this.sink = this.ctx.createGain();
    this.sink.gain.value = 0;
    this.src.connect(this.mic);
    this.mic.connect(this.sink);
    this.sink.connect(this.ctx.destination);
    this.mic.port.onmessage = (e) => {
      const d = e.data;
      this.micLevel = this.micLevel * 0.6 + d.rms * 0.4;
      this.onLevel(d.rms);
      if (d.type === 'pcm') this.onChunk(d.pcm);
    };
  }

  setMicSending(on) {
    if (this.mic) this.mic.port.postMessage({ type: 'enable', on });
  }

  stopMic() {
    if (!this.stream) return;
    try { this.src.disconnect(); this.mic.disconnect(); this.sink.disconnect(); } catch (_) {}
    this.stream.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.mic = null;
    this.micLevel = 0;
  }

  play(b64) {
    if (!this.player) return;
    const samples = pcm16B64ToFloat(b64);
    this.player.port.postMessage({ type: 'push', samples }, [samples.buffer]);
    this.lastPush = performance.now();
  }

  playFloat(samples) {
    if (!this.player) return;
    this.player.port.postMessage({ type: 'push', samples }, [samples.buffer]);
    this.lastPush = performance.now();
  }

  flush() {
    if (this.player) this.player.port.postMessage({ type: 'flush' });
  }

  beep(freq = 880, ms = 120, vol = 0.12) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, this.ctx.currentTime);
    g.gain.linearRampToValueAtTime(vol, this.ctx.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + ms / 1000);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(); o.stop(this.ctx.currentTime + ms / 1000 + 0.02);
  }

  // Mouth shapes from the voice that is playing right now.
  visemes() {
    const v = this.vis;
    if (!this.analyser || !this.playing) {
      v.aa = v.ih = v.ou = v.ee = v.oh = v.open = 0;
      return v;
    }
    this.analyser.getFloatTimeDomainData(this.time);
    let s = 0;
    for (let i = 0; i < this.time.length; i++) s += this.time[i] * this.time[i];
    const rms = Math.sqrt(s / this.time.length);
    const db = 20 * Math.log10(rms + 1e-6);
    let open = (db + 48) / 30;
    open = open < 0 ? 0 : open > 1 ? 1 : open;
    this.analyser.getFloatFrequencyData(this.freq);
    const hz = this.ctx.sampleRate / this.analyser.fftSize;
    let b1 = 0, b2 = 0, b3 = 0, b4 = 0;
    for (let i = 1; i < this.freq.length; i++) {
      const f = i * hz;
      const m = Math.pow(10, this.freq[i] / 20);
      if (f < 150) continue;
      if (f < 700) b1 += m; else if (f < 1800) b2 += m; else if (f < 4000) b3 += m; else if (f < 8000) b4 += m * 0.7;
    }
    const e = b1 + b2 + b3 + b4 + 1e-9;
    const r1 = b1 / e, r2 = b2 / e, r3 = b3 / e, r4 = b4 / e;
    let waa = r2 * 1.3 + 0.25;
    let woh = r1 * 0.9;
    let wou = Math.max(0, r1 - 0.5) * 2.2;
    let wee = r3 * 1.4;
    let wih = r3 * 0.5 + r4 * 0.9;
    const sum = waa + woh + wou + wee + wih;
    // fricatives (s, f, ch): nearly closed mouth
    const fric = r4 > 0.35 ? 0.55 : 1;
    const k = (open * fric) / sum;
    v.aa = waa * k * 1.25;
    v.oh = woh * k;
    v.ou = wou * k;
    v.ee = wee * k;
    v.ih = wih * k;
    v.open = open * fric;
    return v;
  }
}
