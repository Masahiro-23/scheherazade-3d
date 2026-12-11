// Background sounds made on the fly with Web Audio (no files to download):
// sea waves, desert wind, night crickets, fire, forest birds and stream, café murmur, room tone.

const KIND_BY_DECOR = {
  nuit: 'night', holo: 'room', tn: 'sea', dz: 'sea', terrasse: 'night', ma: 'murmur', souk: 'murmur', marche: 'murmur',
  desert: 'fire', oasis: 'wind', kasbah: 'wind', chaouen: 'birds', fr: 'murmur', boulangerie: 'murmur', gb: 'rain',
  de: 'birds', jp: 'birds', tokyo: 'rain', izakaya: 'murmur', ryokan: 'night', cn: 'murmur', es: 'murmur', tapas: 'murmur',
  piazza: 'murmur', it: 'murmur', mx: 'murmur', in: 'night', aeroport: 'room', hotel: 'room', bureau: 'room', medecin: 'room',
  foret: 'birds', grotte: 'cave', temple: 'fire',
};
export const AMBIENCE_LABEL = {
  sea: 'vagues', wind: 'vent', night: 'grillons', fire: 'feu de camp', birds: 'oiseaux', murmur: 'brouhaha', room: 'salle calme', rain: 'pluie', cave: 'gouttes d’eau',
};
export const ambienceFor = (decorId) => KIND_BY_DECOR[decorId] || 'night';

export class Ambience {
  constructor() { this.ctx = null; this.kind = null; this.vol = 0.35; this.on = true; this.duck = 1; this.nodes = []; this.timers = []; }
  async unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.ctx.destination);
      const n = this.ctx.sampleRate * 2, b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = b;
      const k = this.kind; this.kind = null; if (k) this.play(k);
    }
    if (this.ctx.state !== 'running') await this.ctx.resume().catch(() => {});
    this.level();
  }
  setVolume(v) { this.vol = v; this.level(); }
  setOn(on) { this.on = on; this.level(); }
  setDuck(d) { this.duck = d; this.level(); }
  level() {
    if (!this.master) return;
    const t = this.ctx.currentTime, g = this.on ? this.vol * this.duck * 0.5 : 0;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(g, t, 0.4);
  }
  stopAll() {
    for (const t of this.timers) clearInterval(t);
    this.timers = [];
    const old = this.nodes; this.nodes = [];
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const n of old) { try { if (n.gain) n.gain.setTargetAtTime(0, t, 0.3); } catch (_) {} }
    setTimeout(() => { for (const n of old) { try { n.stop && n.stop(); } catch (_) {} try { n.disconnect(); } catch (_) {} } }, 1500);
  }
  play(kind) {
    if (kind === this.kind) return;
    this.kind = kind;
    if (!this.ctx) return; // starts after the first tap
    this.stopAll();
    const c = this.ctx;
    const bus = c.createGain(); bus.gain.value = 0; bus.gain.setTargetAtTime(1, c.currentTime, 0.8); bus.connect(this.master);
    this.nodes.push(bus);
    const noise = (type, freq, q, gain) => {
      const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; s.loopStart = Math.random();
      const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = c.createGain(); g.gain.value = gain;
      s.connect(f); f.connect(g); g.connect(bus); s.start();
      this.nodes.push(s, f, g);
      return { s, f, g };
    };
    const lfo = (param, rate, depth, base) => {
      const o = c.createOscillator(); o.frequency.value = rate;
      const g = c.createGain(); g.gain.value = depth; param.value = base;
      o.connect(g); g.connect(param); o.start(); this.nodes.push(o, g);
    };
    const every = (ms, fn) => this.timers.push(setInterval(() => { if (c.state === 'running' && this.on) fn(c.currentTime); }, ms));
    const chirp = (t, f0, f1, dur, vol) => {
      const o = c.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05);
    };
    if (kind === 'sea') {
      const w = noise('lowpass', 500, 0.6, 0.9); lfo(w.g.gain, 0.09, 0.55, 0.6); lfo(w.f.frequency, 0.09, 350, 650);
      noise('highpass', 3000, 0.5, 0.05);
    } else if (kind === 'wind') {
      const w = noise('bandpass', 400, 1.2, 0.9); lfo(w.f.frequency, 0.07, 250, 450); lfo(w.g.gain, 0.05, 0.4, 0.6);
      noise('lowpass', 150, 0.7, 0.5);
    } else if (kind === 'night') {
      noise('lowpass', 300, 0.5, 0.12);
      every(170, (t) => { if (Math.random() < 0.55) { for (let i = 0; i < 3; i++) chirp(t + i * 0.045, 4300, 4200, 0.03, 0.035); } });
    } else if (kind === 'fire') {
      noise('lowpass', 600, 0.5, 0.35);
      every(60, (t) => { if (Math.random() < 0.35) { const s = c.createBufferSource(); s.buffer = this.noiseBuf; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500 + Math.random() * 3000; f.Q.value = 3; const g = c.createGain(); g.gain.setValueAtTime(0.5 * Math.random(), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.03); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + 0.05); } });
    } else if (kind === 'birds') {
      const st = noise('bandpass', 1200, 0.4, 0.12); lfo(st.g.gain, 0.3, 0.03, 0.12);
      every(900, (t) => { if (Math.random() < 0.6) { const base = 2200 + Math.random() * 2200, n = 2 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) chirp(t + i * 0.12, base * (1 + Math.random() * 0.3), base * (0.7 + Math.random() * 0.2), 0.09, 0.05); } });
    } else if (kind === 'murmur') {
      for (const fr of [350, 550, 800]) { const m = noise('bandpass', fr, 2.5, 0.35); lfo(m.g.gain, 2 + Math.random() * 3, 0.2, 0.3); }
      every(1400, (t) => { if (Math.random() < 0.25) chirp(t, 3500, 3400, 0.05, 0.02); }); // a spoon on a cup
    } else if (kind === 'rain') {
      noise('highpass', 1200, 0.3, 0.35); noise('lowpass', 400, 0.5, 0.25);
    } else if (kind === 'cave') {
      noise('lowpass', 200, 0.5, 0.2);
      every(700, (t) => { if (Math.random() < 0.5) chirp(t, 1400 + Math.random() * 900, 700, 0.12, 0.08); });
    } else { // room
      const h = noise('lowpass', 180, 0.8, 0.35); lfo(h.g.gain, 0.05, 0.05, 0.35);
    }
  }
}
