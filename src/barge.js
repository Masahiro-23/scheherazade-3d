// Talking over the character, as on the phone, without the loudspeaker talking to the microphone.
// The browser already removes most of the echo. What is left is handled here: while the character's
// voice is coming out of the speaker, a chunk of microphone goes out only if it is clearly louder than
// the echo expected at that moment; otherwise silence is sent in its place. The start of the sentence is
// kept aside and sent too, so nothing the learner says is cut.
// Pure code (no browser API): tested with node, tests/barge.mjs.

export const CHUNK_MS = 40;
const PREROLL = 10;             // 400 ms kept while we decide
const TAIL = 10;                // the echo of a sound can come back up to 400 ms later (Bluetooth)
const OPEN_AFTER = 4;           // 160 ms of real voice before we believe it
const CLOSE_AFTER = 18;         // 720 ms of quiet before we doubt again
const QUIET_OUT = 0.002;        // below this the loudspeaker is silent

export class BargeGate {
  constructor() {
    this.coupling = 0.5;        // how much of the speaker comes back in the mic (learned, careful at first)
    this.noise = 0.004;         // background noise of the room (learned)
    this.reset();
  }

  reset() { this.outs = []; this.ring = []; this.hot = 0; this.cold = 0; this.open = false; this.peak = 0; }

  // pcm = Int16 buffer (40 ms), rms = its level, out = level of the loudspeaker now.
  // -> send: buffers to send; voice: the learner is speaking; barge: they have just cut in
  push(pcm, rms, out) {
    this.outs.push(out);
    if (this.outs.length > TAIL) this.outs.shift();
    const env = Math.max(...this.outs);
    if (env < QUIET_OUT) {
      // nobody but the learner: everything goes through
      this.noise += (rms - this.noise) * (rms < this.noise ? 0.2 : 0.004);
      this.noise = Math.min(0.03, Math.max(0.001, this.noise));
      this.ring = []; this.hot = 0; this.cold = 0; this.open = false;
      return { send: [pcm], voice: rms > Math.max(0.012, this.noise * 3), barge: false };
    }
    const loud = rms > Math.max(0.015, this.noise * 3, env * this.coupling * 1.8);
    if (this.open) {
      this.cold = loud ? 0 : this.cold + 1;
      if (this.cold >= CLOSE_AFTER) { this.open = false; this.hot = 0; }
      return { send: [pcm], voice: loud, barge: false };
    }
    if (env > 0.01) this.coupling += (rms / env - this.coupling) * (loud ? 0.02 : 0.06);
    this.coupling = Math.min(1.5, Math.max(0.02, this.coupling));
    this.hot = loud ? this.hot + 1 : Math.max(0, this.hot - 1);
    this.ring.push(pcm);
    if (this.ring.length > PREROLL) this.ring.shift();
    if (this.hot < OPEN_AFTER) return { send: [new ArrayBuffer(pcm.byteLength)], voice: false, barge: false };
    this.open = true; this.cold = 0; this.peak = rms / env;
    const send = this.ring; this.ring = [];
    return { send, voice: true, barge: true };
  }

  // what was "heard" was the character's own voice: be harder to convince
  wasEcho() {
    this.coupling = Math.min(1.5, Math.max(this.coupling, this.peak) * 1.3);
    this.open = false; this.hot = 0;
  }
}

const words = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u0652]/g, '').match(/[\p{L}\p{N}]+/gu) || [];

// Did the microphone pick up the character's own sentence? (same words, in the same order)
export function isEcho(heard, said) {
  const h = words(heard), s = words(said);
  if (h.join('').length < 6) return false;
  if (h.length < 3) return s.join('').includes(h.join('')) && h.join('').length >= 8;
  let at = 0, hit = 0;
  for (const w of h) { const i = s.indexOf(w, at); if (i >= 0 && i - at < 4 + (hit ? 0 : s.length)) { hit++; at = i + 1; } }
  return hit / h.length >= 0.75;
}

// Time between the learner's last word and the first sound of the answer.
export class TurnMeter {
  constructor() { this.t = 0; this.list = []; }
  voice(now) { this.t = now; }
  answer(now) {
    if (!this.t) return null;
    const ms = Math.round(now - this.t);
    if (ms < 250) return null;      // the learner is still speaking: this is the end of the previous answer
    this.t = 0;
    if (ms > 15000) return null;
    this.list.push(ms); if (this.list.length > 40) this.list.shift();
    return ms;
  }
  get median() { const l = [...this.list].sort((a, b) => a - b); return l.length ? l[l.length >> 1] : null; }
}
export const seconds = (ms) => (ms / 1000).toFixed(1).replace('.', ',') + ' s';
