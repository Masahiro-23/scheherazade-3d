// Audio engine: microphone capture (16 kHz PCM16) and streamed playback (24 kHz PCM16),
// plus lip-sync: her voice is cut into 20 ms frames, each turned into a mouth shape,
// and the frame shown is the one coming out of the speaker at that very moment.

import { BargeGate } from './barge.js';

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

// ---- lip-sync analysis, done ahead of time on her voice (24 kHz) ----
const FRAME = 480;              // 20 ms per mouth frame
const NFFT = 512;
const RING = 4096;              // ~80 s of frames
const HANN = new Float32Array(FRAME).map((_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (FRAME - 1)));
const re = new Float32Array(NFFT), im = new Float32Array(NFFT);

function fft(r, m) {
  const n = r.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = r[i]; r[i] = r[j]; r[j] = t; t = m[i]; m[i] = m[j]; m[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const xr = r[b] * cr - m[b] * ci, xi = r[b] * ci + m[b] * cr;
        r[b] = r[a] - xr; m[b] = m[a] - xi; r[a] += xr; m[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

// Vowel prototypes (F1, F2 in Hz, a voice between female and male): the mouth shape of each vowel
const VOWELS = [
  // [F1, F2, aa, ih, ou, ee, oh]
  [800, 1450, 1, 0, 0, 0, 0],      // a
  [560, 1950, 0.3, 0, 0, 0.8, 0],  // e / è
  [340, 2350, 0, 0.5, 0, 0.7, 0],  // i
  [560, 1000, 0.15, 0, 0, 0, 1],   // o
  [360, 850, 0, 0, 1, 0, 0.3],     // ou / u
  [480, 1550, 0.4, 0.4, 0, 0, 0],  // neutral "euh"
];
let refDb = -30;                    // loudness of her recent voice: the mouth opens relative to it

// One 20 ms frame of voice -> mouth shape [open, aa, ih, ou, ee, oh]
function analyseFrame(x, out, o) {
  let e = 0;
  for (let i = 0; i < FRAME; i++) { e += x[i] * x[i]; re[i] = x[i] * HANN[i]; im[i] = 0; }
  for (let i = FRAME; i < NFFT; i++) { re[i] = 0; im[i] = 0; }
  const rms = Math.sqrt(e / FRAME);
  const db = 20 * Math.log10(rms + 1e-6);
  // automatic level: a quiet voice opens the mouth as much as a loud one
  refDb = db > refDb ? refDb + (db - refDb) * 0.3 : Math.max(-42, refDb - 0.04);
  let open = (db - (refDb - 22)) / 19;
  if (db < -52) open = 0;
  open = open < 0 ? 0 : open > 1 ? 1 : open;
  if (open > 0) {
    fft(re, im);
    const hz = 24000 / NFFT;
    // energy in bands, and the two first formants as power-weighted centroids
    let lo = 0, mid = 0, hi = 0, s1 = 0, w1 = 0, s2 = 0, w2 = 0;
    for (let k = 4; k < NFFT / 2; k++) {
      const f = k * hz, p = re[k] * re[k] + im[k] * im[k];
      if (f < 1000) { lo += p; if (f > 220) { s1 += f * p; w1 += p; } }
      else if (f < 3000) { mid += p; s2 += f * p; w2 += p; }
      else if (f < 9000) hi += p;
      if (f >= 800 && f < 1000) { s2 += f * p * 0.5; w2 += p * 0.5; }
    }
    const tot = lo + mid + hi + 1e-12;
    const F1 = w1 > 0 ? s1 / w1 : 500, F2 = w2 > 0 ? s2 / w2 : 1500;
    const fric = hi / tot;                       // s, f, ch, z: teeth almost closed
    const nasal = lo / tot > 0.93 && F1 < 330;   // m, n: lips together, a hum
    let aa = 0, ih = 0, ou = 0, ee = 0, oh = 0, wsum = 1e-9;
    for (const P of VOWELS) {
      const d1 = (F1 - P[0]) / 170, d2 = (F2 - P[1]) / 380;
      const w = Math.exp(-(d1 * d1 + d2 * d2));
      aa += P[2] * w; ih += P[3] * w; ou += P[4] * w; ee += P[5] * w; oh += P[6] * w; wsum += w;
    }
    let k = 1 / wsum;
    if (fric > 0.45) { open *= 0.45; k *= 0.6; ih += 0.6 * wsum; }
    if (nasal) open *= 0.25;
    out[o] = open; out[o + 1] = aa * k * open; out[o + 2] = ih * k * open; out[o + 3] = ou * k * open; out[o + 4] = ee * k * open; out[o + 5] = oh * k * open;
  } else {
    for (let i = 0; i < 6; i++) out[o + i] = 0;
  }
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
    this.onVoice = () => {};          // the learner is speaking right now
    this.onBarge = () => {};          // the learner has just cut in
    this.gate = new BargeGate();
    this.vis = { aa: 0, ih: 0, ou: 0, ee: 0, oh: 0, open: 0 };
    this.micLevel = 0;
    this.lastPush = 0;
    this.lookahead = 0.035;           // open the mouth ~35 ms before the sound, like animators do
    this.frames = new Float32Array(RING * 6);
    this.pushed = 0;                  // samples (24 kHz) handed to the player
    this.carry = new Float32Array(FRAME);
    this.carryN = 0;
    this.pos = { consumed: 0, time: 0 };
  }

  // Cut her voice into 20 ms frames and store a mouth shape for each one.
  analyse(samples) {
    let i = 0;
    while (i < samples.length) {
      const take = Math.min(FRAME - this.carryN, samples.length - i);
      this.carry.set(samples.subarray(i, i + take), this.carryN);
      this.carryN += take; i += take;
      if (this.carryN === FRAME) {
        const frame = Math.floor((this.pushed + i - FRAME) / FRAME);
        analyseFrame(this.carry, this.frames, (((frame % RING) + RING) % RING) * 6);
        this.carryN = 0;
      }
    }
    this.pushed += samples.length;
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
    this.out = this.ctx.createGain();
    this.player.connect(this.out);
    this.out.connect(this.ctx.destination);
    this.meter = this.ctx.createAnalyser();   // level really sent to the loudspeaker
    this.meter.fftSize = 2048;
    this.meterBuf = new Float32Array(2048);
    this.out.connect(this.meter);
    this.player.port.onmessage = (e) => {
      const d = e.data;
      if (d.type === 'pos') {
        this.pos.consumed = d.consumed;
        this.pos.time = d.time;
      } else if (d.type === 'state') {
        this.playing = d.playing;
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
      if (d.type !== 'pcm') return;
      const g = this.gate.push(d.pcm, d.rms, this.outLevel());
      if (g.barge) { this.duckVoice(); this.onBarge(); }
      if (g.voice) this.onVoice();
      for (const pcm of g.send) this.onChunk(pcm);
    };
  }

  outLevel() {
    if (!this.meter) return 0;
    this.meter.getFloatTimeDomainData(this.meterBuf);
    let e = 0;
    for (const v of this.meterBuf) e += v * v;
    return Math.sqrt(e / this.meterBuf.length);
  }

  // Someone cuts in: the voice drops at once, as a person's would, until Google confirms the interruption
  // (flush) or it turns out to be nothing (the voice comes back).
  duckVoice() {
    const g = this.out.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0.25, t, 0.03);
    g.setTargetAtTime(1, t + 1.1, 0.08);
  }
  unduckVoice() {
    if (!this.out) return;
    const g = this.out.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(1, t, 0.02);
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
    this.gate.reset();
  }

  play(b64) {
    if (!this.player) return;
    const samples = pcm16B64ToFloat(b64);
    this.analyse(samples);
    this.player.port.postMessage({ type: 'push', samples }, [samples.buffer]);
    this.lastPush = performance.now();
  }

  playFloat(samples) {
    if (!this.player) return;
    this.analyse(samples);
    this.player.port.postMessage({ type: 'push', samples }, [samples.buffer]);
    this.lastPush = performance.now();
  }

  flush() {
    if (this.player) this.player.port.postMessage({ type: 'flush' });
    this.unduckVoice();
    // the player now waits at sample 'pushed': keep frames aligned on 20 ms from there
    this.carryN = this.pushed % FRAME;
    this.carry.fill(0, 0, this.carryN);
  }

  // Context time of the sound coming out of the speaker right now.
  heardTime() {
    const c = this.ctx;
    if (c.getOutputTimestamp) {
      const ts = c.getOutputTimestamp();
      if (ts && ts.contextTime > 0 && ts.performanceTime > 0) {
        // move the timestamp to "now"
        return ts.contextTime + (performance.now() - ts.performanceTime) / 1000;
      }
    }
    return c.currentTime - (c.outputLatency || 0) - (c.baseLatency || 0);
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

  // Mouth shape for the exact bit of voice you are hearing now.
  visemes() {
    const v = this.vis;
    v.aa = v.ih = v.ou = v.ee = v.oh = v.open = 0;
    if (!this.ctx || this.pos.time <= 0) return v;
    const heard = this.heardTime() + this.lookahead;
    let idx = this.pos.consumed + (heard - this.pos.time) * 24000;
    // never run ahead of what has really been played, nor past what was received
    const maxIdx = this.pos.consumed + (this.ctx.currentTime - this.pos.time) * 24000 + this.lookahead * 24000;
    if (idx > maxIdx) idx = maxIdx;
    if (idx < 0) return v;
    const f = idx / FRAME - 0.5;
    const f0 = Math.floor(f), t = f - f0;
    const last = Math.floor((this.pushed - this.carryN) / FRAME) - 1;
    if (f0 < 0 || f0 > last) return v;
    const a = ((f0 % RING) + RING) % RING * 6;
    const b = (((Math.min(f0 + 1, last)) % RING) + RING) % RING * 6;
    const F = this.frames;
    v.open = F[a] + (F[b] - F[a]) * t;
    v.aa = F[a + 1] + (F[b + 1] - F[a + 1]) * t;
    v.ih = F[a + 2] + (F[b + 2] - F[a + 2]) * t;
    v.ou = F[a + 3] + (F[b + 3] - F[a + 3]) * t;
    v.ee = F[a + 4] + (F[b + 4] - F[a + 4]) * t;
    v.oh = F[a + 5] + (F[b + 5] - F[a + 5]) * t;
    return v;
  }
}
