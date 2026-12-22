// Audio worklets for Scheherazade 3D.
// mic-capture: microphone -> 16 kHz PCM16 chunks of 40 ms (+ level)
// pcm-player: 24 kHz PCM float chunks -> speakers, with instant flush (barge-in)

class MicCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / 16000;
    this.pos = 0;
    this.sum = 0;
    this.cnt = 0;
    this.buf = new Int16Array(640);
    this.n = 0;
    this.energy = 0;
    this.on = true;
    this.port.onmessage = (e) => {
      if (e.data && e.data.type === 'enable') this.on = !!e.data.on;
    };
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    for (let i = 0; i < ch.length; i++) {
      this.sum += ch[i];
      this.cnt++;
      this.pos += 1;
      if (this.pos >= this.ratio) {
        this.pos -= this.ratio;
        let v = this.sum / this.cnt;
        this.sum = 0;
        this.cnt = 0;
        if (v > 1) v = 1; else if (v < -1) v = -1;
        this.energy += v * v;
        this.buf[this.n++] = v < 0 ? v * 0x8000 : v * 0x7fff;
        if (this.n === this.buf.length) {
          const rms = Math.sqrt(this.energy / this.n);
          if (this.on) {
            this.port.postMessage({ type: 'pcm', pcm: this.buf.buffer, rms }, [this.buf.buffer]);
            this.buf = new Int16Array(640);
          } else {
            this.port.postMessage({ type: 'level', rms });
          }
          this.n = 0;
          this.energy = 0;
        }
      }
    }
    return true;
  }
}

class PcmPlayer extends AudioWorkletProcessor {
  constructor() {
    super();
    this.q = [];
    this.cur = null;
    this.idx = 0;
    this.step = 24000 / sampleRate;
    this.playing = false;
    this.queued = 0;
    this.pushed = 0;   // total 24 kHz samples received
    this.consumed = 0; // index (in that stream) of the next sample to play
    this.blocks = 0;
    this.hold = true;  // small reserve before speaking, so that a slow network does not chop the voice
    this.held = 0;
    this.port.onmessage = (e) => {
      const d = e.data;
      if (d.type === 'push') {
        this.q.push(d.samples);
        this.queued += d.samples.length;
        this.pushed += d.samples.length;
      } else if (d.type === 'flush') {
        this.q = [];
        this.cur = null;
        this.idx = 0;
        this.queued = 0;
        this.hold = true;
        this.held = 0;
        this.consumed = this.pushed;
        this.port.postMessage({ type: 'pos', consumed: this.consumed, time: currentTime, flushed: true });
      }
    };
  }
  process(_inputs, outputs) {
    const out = outputs[0];
    const o = out[0];
    if (this.hold && this.q.length) {
      // 100 ms in reserve, or 150 ms of waiting (a very short answer)
      this.held += o.length / sampleRate;
      if (this.queued >= 2400 || this.held > 0.15) { this.hold = false; this.held = 0; }
    }
    if (this.hold) {
      for (const c of out) c.fill(0);
      if (this.playing) { this.playing = false; this.port.postMessage({ type: 'state', playing: false }); }
      return true;
    }
    // where the sound of this block starts, for the lip-sync
    if (this.cur || this.q.length) {
      if ((this.blocks++ & 1) === 0) this.port.postMessage({ type: 'pos', consumed: this.consumed + this.idx, time: currentTime });
    }
    for (let i = 0; i < o.length; i++) {
      if (!this.cur) {
        this.cur = this.q.shift() || null;
        this.idx = 0;
        if (!this.cur) { o[i] = 0; continue; }
      }
      const i0 = this.idx | 0;
      const f = this.idx - i0;
      const a = this.cur[i0];
      const b = i0 + 1 < this.cur.length ? this.cur[i0 + 1] : (this.q[0] ? this.q[0][0] : a);
      o[i] = a + (b - a) * f;
      this.idx += this.step;
      if (this.idx >= this.cur.length) {
        this.idx -= this.cur.length;
        this.queued -= this.cur.length;
        this.consumed += this.cur.length;
        this.cur = this.q.shift() || null;
        if (!this.cur) { this.idx = 0; this.hold = true; }
      }
    }
    for (let c = 1; c < out.length; c++) out[c].set(o);
    const active = !!this.cur || this.q.length > 0;
    if (active !== this.playing) {
      this.playing = active;
      this.port.postMessage({ type: 'state', playing: active });
    }
    return true;
  }
}

registerProcessor('mic-capture', MicCapture);
registerProcessor('pcm-player', PcmPlayer);
