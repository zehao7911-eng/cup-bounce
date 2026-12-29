// Upbeat Sunlit Rooftop Funk-Pop Groove + Juicy Ping-Pong, Splash, Firework & Star-Medal Audio
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

export class BounceAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.started = false;
    this.onFire = false;
    this.nextBeat = 0;
    this.step = 0;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const c = this.ctx;
      this.comp = c.createDynamicsCompressor();
      this.comp.threshold.value = -12;
      this.comp.ratio.value = 4;
      this.master = c.createGain();
      this.master.gain.value = this.muted ? 0 : 0.92;
      this.master.connect(this.comp);
      this.comp.connect(c.destination);

      this.musicBus = c.createGain();
      this.musicBus.gain.value = 0.22;
      this.musicBus.connect(this.master);

      this.sfx = c.createGain();
      this.sfx.gain.value = 1.0;
      this.sfx.connect(this.master);

      const len = c.sampleRate * 1.5;
      this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.92, this.ctx.currentTime, 0.03);
    return this.muted;
  }

  setFireMode(flag) {
    this.onFire = flag;
  }

  _tone(freq, t, dur, { type = 'sine', gain = 0.18, attack = 0.004, glide = null, dest = null } = {}) {
    if (!this.ctx) return;
    const c = this.ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(25, glide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest || this.sfx);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  _noise(t, dur, { type = 'bandpass', freq = 1400, q = 1.4, gain = 0.22, sweep = null, dest = null } = {}) {
    if (!this.ctx) return;
    const c = this.ctx;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(50, sweep), t + dur);
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(dest || this.sfx);
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
  }

  startMusic() {
    if (!this.ctx || this.started) return;
    this.started = true;
    this.nextBeat = this.ctx.currentTime + 0.08;
    this.step = 0;
    this.timer = setInterval(() => this._schedule(), 40);
  }

  _schedule() {
    const c = this.ctx;
    const bpm = this.onFire ? 132 : 118;
    const spb = 60 / bpm / 2;
    const chords = [
      { bass: 48, notes: [64, 67, 71] },
      { bass: 45, notes: [60, 64, 67] },
      { bass: 41, notes: [60, 65, 69] },
      { bass: 43, notes: [62, 67, 71] },
    ];
    while (this.nextBeat < c.currentTime + 0.18) {
      const t = this.nextBeat;
      const bar = Math.floor(this.step / 8) % 4;
      const sub = this.step % 8;
      const ch = chords[bar];
      const bus = this.musicBus;

      if (sub === 0 || sub === 3 || sub === 6) {
        const b = ch.bass + (sub === 6 ? 7 : 0);
        this._tone(NOTE(b), t, spb * 1.2, { type: 'triangle', gain: 0.36, dest: bus });
      }
      if (sub === 2 || sub === 5) {
        ch.notes.forEach((n) => this._tone(NOTE(n), t, spb * 0.9, { type: 'sine', gain: 0.09, dest: bus }));
      }
      if (sub === 0 || sub === 4) {
        this._tone(92, t, 0.10, { type: 'sine', gain: 0.24, glide: 48, dest: bus });
      }
      if (sub % 2 === 1) {
        this._noise(t, 0.03, { type: 'highpass', freq: 6800, gain: 0.05, dest: bus });
      }
      this.nextBeat += spb;
      this.step++;
    }
  }

  flick(fire = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone(fire ? 300 : 350, t, 0.13, { type: 'triangle', gain: 0.28, glide: fire ? 880 : 640 });
    this._noise(t, 0.13, { type: 'bandpass', freq: fire ? 2000 : 1400, sweep: 3600, gain: 0.20 });
  }

  pingPongBounce(speed = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const g = Math.min(0.68, 0.26 + speed * 0.36);
    this._tone(1180 + Math.random() * 110, t, 0.055, { type: 'sine', gain: g, glide: 940 });
    this._tone(2380, t, 0.032, { type: 'triangle', gain: g * 0.45, glide: 1750 });
    this._noise(t, 0.025, { type: 'bandpass', freq: 3400, q: 3.5, gain: g * 0.36 });
  }

  rimClack() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone(760, t, 0.075, { type: 'triangle', gain: 0.40, glide: 420 });
    this._noise(t, 0.04, { type: 'bandpass', freq: 2400, q: 3, gain: 0.26 });
  }

  cupSplash(combo = 1, jackpot = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Ultra-juicy fizzy soda plunk + sparkling harmonic fanfare!
    this._tone(420, t, 0.16, { type: 'sine', gain: 0.44, glide: 940 });
    this._noise(t, 0.28, { type: 'bandpass', freq: 1950, sweep: 480, q: 1.2, gain: 0.38 });
    const root = 72 + Math.min(7, (combo - 1) * 2);
    const notes = jackpot ? [root, root + 4, root + 7, root + 12, root + 16] : [root, root + 4, root + 7, root + 12];
    notes.forEach((n, i) => {
      this._tone(NOTE(n), t + 0.03 + i * 0.042, 0.42, { type: 'triangle', gain: 0.18 });
      this._tone(NOTE(n + 12), t + 0.035 + i * 0.042, 0.25, { type: 'sine', gain: 0.07 });
    });
  }

  fireworkPop() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone(160, t, 0.28, { type: 'sine', gain: 0.52, glide: 52 });
    this._noise(t, 0.32, { type: 'highpass', freq: 2400, sweep: 6200, gain: 0.28 });
    [84, 88, 91].forEach((n, i) => this._tone(NOTE(n), t + 0.03 + i * 0.035, 0.38, { type: 'sine', gain: 0.10 }));
  }

  swatBlock() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone(240, t, 0.18, { type: 'triangle', gain: 0.72, glide: 760 });
    this._noise(t, 0.16, { type: 'bandpass', freq: 2400, sweep: 600, gain: 0.52 });
    [76, 83, 88, 95].forEach((n, i) => this._tone(NOTE(n), t + 0.035 + i * 0.038, 0.32, { type: 'sine', gain: 0.16 }));
  }

  starStamp(idx = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const n = [72, 76, 84][Math.min(2, idx)];
    this._tone(NOTE(n), t, 0.45, { type: 'triangle', gain: 0.26 });
    this._tone(NOTE(n + 12), t, 0.32, { type: 'sine', gain: 0.14 });
  }

  coinTick(idx = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [76, 79, 81, 84, 86, 88, 91, 93, 96];
    this._tone(NOTE(notes[Math.min(notes.length - 1, idx)]), t, 0.15, { type: 'sine', gain: 0.12 });
  }

  victory(won) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (won) {
      [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => {
        this._tone(NOTE(n), t + i * 0.06, 0.60, { type: 'triangle', gain: 0.22 });
      });
      setTimeout(() => this.fireworkPop(), 220);
      setTimeout(() => this.fireworkPop(), 560);
    } else {
      [64, 62, 60, 55].forEach((n, i) => {
        this._tone(NOTE(n), t + i * 0.15, 0.36, { type: 'triangle', gain: 0.15 });
      });
    }
  }
}
