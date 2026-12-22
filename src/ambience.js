// Background sounds of each décor: recorded-quality loops in public/sounds (made by tools/sounds.py),
// played with Web Audio and crossfaded so the loop never clicks. If a loop cannot be downloaded
// (first launch offline), the older sounds made on the fly are used instead.
// Also plays the three small interface sounds (hologram appears, mission done, microphone opens).

// Every décor has its own loop (amb-<décor>.mp3, real field recordings mixed by tools/ambiences.py),
// plus a few sounds of that place played now and then (a temple bell, the call to prayer, a crossing signal…).
const OWN = ['tokyo', 'jp', 'ryokan', 'izakaya', 'tn', 'terrasse', 'dz', 'ma', 'souk', 'marche', 'chaouen', 'kasbah', 'desert', 'oasis',
  'fr', 'boulangerie', 'gb', 'de', 'cn', 'es', 'tapas', 'piazza', 'it', 'mx', 'in', 'aeroport', 'hotel', 'bureau', 'medecin', 'foret', 'grotte', 'temple'];
export const AMBIENCE_LABEL = {
  'mer-nuit': 'vagues et grillons', holo: 'salle d’hologramme',
  tokyo: 'carrefour de Roppongi, pachinko et signal sonore du passage piéton', jp: 'cigales d’un sanctuaire, cloche de temple et fūrin',
  ryokan: 'suikinkutsu du jardin, grillons et fūrin', izakaya: 'izakaya bondé de Tokyo', tn: 'vagues de Sidi Bou Saïd, café et mouettes, appel à la prière au loin',
  terrasse: 'café tunisien la nuit, grillons, dés et dominos', dz: 'marché d’Alger, joueurs de dominos, ville et mouettes',
  ma: 'place Jemaa el-Fna, tambours et étals', souk: 'souk de Fès, monnaie et voix, un âne de temps en temps', marche: 'marché couvert',
  chaouen: 'ruelle de la médina, fontaine et enfants', kasbah: 'hirondelles et tourterelles de la kasbah', desert: 'vent du Sahara et feu de camp',
  oasis: 'ruisseau, grenouilles et oiseaux de l’oasis', fr: 'rue de Paris et terrasse de café, un accordéon passe', boulangerie: 'boulangerie, pétrin et clochette de la porte',
  gb: 'rue de Londres, Big Ben sonne', de: 'Biergarten et fanfare bavaroise', cn: 'voix chinoises, pipa et thé versé', es: 'rue espagnole, guitare flamenca',
  tapas: 'bar à tapas et marché de Barcelone', piazza: 'piazza italienne, Vespa et cloches', it: 'trattoria animée', mx: 'mariachis et vendeur mexicain',
  in: 'oiseaux de Delhi, paon et gong du temple', aeroport: 'terminal d’aéroport et annonces', hotel: 'hall d’hôtel et sonnette de réception',
  bureau: 'open space', medecin: 'salle d’attente', foret: 'ruisseau et oiseaux de la forêt', grotte: 'gouttes d’eau dans la grotte', temple: 'feu au fond de la caverne',
};
// one-shots: [file, min s, max s between two plays]
const SPOTS = { // one signature sound per place, never the same in two places
  tokyo: [['crossing-jp', 25, 55], ['annonce-gare-jp', 70, 140]], jp: [['cloche-temple', 40, 90], ['furin', 20, 50]], ryokan: [['the-ryokan', 40, 90]],
  izakaya: [['arigato', 30, 80]], tn: [['mouettes', 25, 60], ['adhan', 240, 480]], terrasse: [['des', 20, 45], ['domino', 40, 90]],
  dz: [['mouettes-alger', 30, 70], ['adhan-dz', 200, 420]], ma: [['adhan-ma', 240, 480]], souk: [['ane', 40, 100]], chaouen: [['coq', 60, 150], ['adhan-loin', 240, 480]],
  kasbah: [['derbouka', 60, 140]], fr: [['metro-paris', 40, 100], ['accordeon', 60, 140]], boulangerie: [['clochette-porte', 25, 60], ['sac-papier', 30, 70], ['caisse', 50, 110]],
  gb: [['big-ben', 120, 300], ['bus-londres', 40, 90]], de: [['coucou', 60, 150], ['cloches-de', 150, 320], ['oompah', 90, 200]],
  cn: [['the-verse', 30, 70], ['petards', 90, 200]], es: [['flamenco', 40, 90]], tapas: [['castagnettes', 30, 80]], piazza: [['vespa', 30, 70], ['cloches-italie', 120, 300]],
  it: [['espresso', 40, 100]], mx: [['vendeur-mx', 40, 90], ['feux-mx', 120, 260]], in: [['paon', 25, 60], ['gong', 90, 200], ['rickshaw', 50, 120]],
  hotel: [['sonnette-hotel', 30, 70], ['ascenseur', 45, 110]], desert: [['chameau', 50, 130]], bureau: [['telephone', 45, 120]],
  foret: [['pic-vert', 35, 90]], aeroport: [['embarquement', 50, 120]],
};
const SYNTH_KIND = { 'mer-nuit': 'sea', holo: 'room', tn: 'sea', dz: 'sea', terrasse: 'night', ma: 'murmur', souk: 'murmur', marche: 'murmur', chaouen: 'birds',
  kasbah: 'wind', desert: 'wind', oasis: 'birds', foret: 'birds', grotte: 'cave', temple: 'fire', gb: 'rain', jp: 'birds', ryokan: 'birds' };
export const ambienceFor = (decorId) => (decorId === 'casbah' ? 'dz' : OWN.includes(decorId) ? decorId : decorId === 'holo' ? 'holo' : 'mer-nuit');
const fileOf = (kind) => (OWN.includes(kind) ? 'amb-' + kind : kind);

const BASE = new URL('sounds/', document.baseURI).href;
const SV = typeof __ASSETS__ !== 'undefined' ? __ASSETS__ : {};
const soundUrl = (name) => BASE + name + '.mp3' + (SV['sounds/' + name + '.mp3'] ? '?v=' + SV['sounds/' + name + '.mp3'] : '');
const FADE = 2.5; // seconds of crossfade between two copies of a loop

export class Ambience {
  constructor() {
    this.ctx = null; this.kind = null; this.vol = 0.3; this.on = true; this.duck = 1; this.sfxOn = true;
    this.buffers = new Map(); this.loop = null; this.synth = null; this.token = 0; this.spotTimers = [];
  }
  async unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0; this.master.connect(this.ctx.destination);
      this.fx = this.ctx.createGain(); this.fx.gain.value = 0.55; this.fx.connect(this.ctx.destination);
      const k = this.kind; this.kind = null; if (k) this.play(k);
      for (const n of ['sfx-holo', 'sfx-mission', 'sfx-micro']) this.load(n).catch(() => {});
    }
    if (this.ctx.state !== 'running') await this.ctx.resume().catch(() => {});
    this.level();
  }
  setVolume(v) { this.vol = v; this.level(); }
  setOn(on) { this.on = on; this.level(); }
  setDuck(d) { if (Math.abs(d - this.duck) < 0.01) return; this.duck = d; this.level(); }
  level() {
    if (!this.master) return;
    const t = this.ctx.currentTime, g = this.on ? this.vol * this.duck * 1.2 : 0;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(g, t, 0.35);
  }
  load(name) {
    if (!this.buffers.has(name)) {
      const p = fetch(soundUrl(name)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then((b) => new Promise((ok, ko) => this.ctx.decodeAudioData(b, ok, ko)));
      p.catch(() => this.buffers.delete(name));
      this.buffers.set(name, p);
    }
    return this.buffers.get(name);
  }
  play(kind) {
    if (kind === this.kind) return;
    this.kind = kind;
    if (!this.ctx) return; // starts after the first tap
    const my = ++this.token;
    this.stopLoop();
    for (const k of [...this.buffers.keys()]) if (k.startsWith('amb-') && k !== fileOf(kind)) this.buffers.delete(k);
    this.load(fileOf(kind)).then((buf) => { if (my === this.token) { this.startLoop(buf); this.startSpots(kind, my); } })
      .catch(() => { if (my === this.token) this.startSynth(kind); });
  }
  // the sounds of the place that come now and then, each from a random side
  startSpots(kind, my) {
    for (const [name, lo, hi] of SPOTS[kind] || []) {
      const next = (first) => {
        const wait = first ? lo * (0.25 + Math.random() * 0.5) : lo + Math.random() * (hi - lo);
        const t = setTimeout(() => {
          if (my !== this.token) return;
          if (this.ctx.state === 'running' && this.on) {
            this.load('spot-' + name).then((buf) => {
              if (my !== this.token || !this.loop) return;
              const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
              s.buffer = buf; g.gain.value = 0.55 + Math.random() * 0.3;
              let out = g;
              if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.random() * 1.4 - 0.7; g.connect(p); out = p; }
              s.connect(g); out.connect(this.loop.bus); s.start();
            }).catch(() => {});
          }
          next(false);
        }, wait * 1000);
        this.spotTimers.push(t);
      };
      next(true);
    }
  }
  stopLoop() {
    for (const t of this.spotTimers) clearTimeout(t);
    this.spotTimers = [];
    if (this.loop) {
      const { bus, timer, srcs } = this.loop; this.loop = null;
      clearTimeout(timer);
      bus.gain.cancelScheduledValues(this.ctx.currentTime);
      bus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
      setTimeout(() => { for (const s of srcs) { try { s.stop(); } catch (_) {} } bus.disconnect(); }, 2500);
    }
    if (this.synth) { this.synth.stopAll(); this.synth = null; }
  }
  startSynth(kind) {
    this.synth = new SynthAmbience();
    this.synth.ctx = this.ctx; this.synth.master = this.master; this.synth.on = true;
    const n = this.ctx.sampleRate * 2, b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.synth.noiseBuf = b;
    this.synth.play(SYNTH_KIND[kind] || 'room');
  }
  startLoop(buf) {
    const c = this.ctx, bus = c.createGain();
    bus.gain.value = 0; bus.gain.setTargetAtTime(1, c.currentTime, 0.8); bus.connect(this.master);
    const L = this.loop = { bus, srcs: [], timer: 0 };
    const dur = buf.duration;
    // copies overlap by FADE seconds with equal-power fades: no gap, no click, whatever the file format
    const curveIn = new Float32Array(64).map((_, i) => Math.sin((i / 63) * Math.PI / 2));
    const curveOut = curveIn.slice().reverse();
    // returns when the next copy must start
    const one = (at, offset, fadeIn) => {
      const len = dur - offset;
      const s = c.createBufferSource(); s.buffer = buf;
      const g = c.createGain(); s.connect(g); g.connect(bus);
      if (fadeIn) g.gain.setValueCurveAtTime(curveIn, at, FADE); else g.gain.setValueAtTime(1, at);
      g.gain.setValueCurveAtTime(curveOut, at + len - FADE, FADE - 0.02);
      s.start(at, offset); s.stop(at + len);
      s.onended = () => { L.srcs = L.srcs.filter((x) => x !== s); try { g.disconnect(); } catch (_) {} };
      L.srcs.push(s);
      return at + len - FADE;
    };
    // the first copy starts at a random point, so two décors with the same sound never sound identical
    let next = one(c.currentTime + 0.05, Math.random() * (dur - 3 * FADE), false);
    const tick = () => {
      if (this.loop !== L) return;
      while (next < c.currentTime + 8) next = one(next, 0, true);
      L.timer = setTimeout(tick, 2000);
    };
    tick();
  }
  sfx(name) {
    if (!this.ctx || !this.sfxOn || this.ctx.state !== 'running') return;
    this.load(name).then((buf) => {
      const s = this.ctx.createBufferSource(); s.buffer = buf; s.connect(this.fx); s.start();
    }).catch(() => {});
  }
}

class SynthAmbience {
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
