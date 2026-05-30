// Pure-WebAudio synthesized SFX so we don't ship asset files.
export class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = false;
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.enabled = true;
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  _now() { return this.ctx.currentTime; }

  shoot(kind = 'rifle') {
    if (!this.enabled) return;
    const ctx = this.ctx;
    const t = this._now();

    // Noise burst
    const buf = ctx.createBuffer(1, 4096, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 1.5);
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = kind === 'pistol' ? 1400 : 900;
    bp.Q.value = 0.8;

    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.9, t + 0.005);
    ng.gain.exponentialRampToValueAtTime(0.0005, t + (kind === 'pistol' ? 0.12 : 0.18));

    noise.connect(bp); bp.connect(ng); ng.connect(this.master);
    noise.start(t);
    noise.stop(t + 0.25);

    // Low thump
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.15);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.6, t + 0.005);
    og.gain.exponentialRampToValueAtTime(0.0005, t + 0.18);
    osc.connect(og); og.connect(this.master);
    osc.start(t); osc.stop(t + 0.22);
  }

  punch() {
    if (!this.enabled) return;
    const ctx = this.ctx;
    const t = this._now();
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(60, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.14);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + 0.16);
  }

  hit() {
    if (!this.enabled) return;
    const ctx = this.ctx;
    const t = this._now();
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(60, t + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.1);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + 0.12);
  }

  zombieGrowl() {
    if (!this.enabled) return;
    const ctx = this.ctx;
    const t = this._now();
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const f = 80 + Math.random() * 40;
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.linearRampToValueAtTime(f * 0.7, t + 0.4);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 8;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 12;
    lfo.connect(lfoG); lfoG.connect(osc.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.18, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.5);
    osc.connect(g); g.connect(this.master);
    lfo.start(t); osc.start(t);
    lfo.stop(t + 0.55); osc.stop(t + 0.55);
  }

  reload() {
    if (!this.enabled) return;
    const ctx = this.ctx;
    const t = this._now();
    const click = (when, freq) => {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(0.25, when + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0005, when + 0.05);
      o.connect(g); g.connect(this.master);
      o.start(when); o.stop(when + 0.06);
    };
    click(t, 600);
    click(t + 0.25, 380);
    click(t + 1.0, 700);
  }

  empty() {
    if (!this.enabled) return;
    const ctx = this.ctx;
    const t = this._now();
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = 1100;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.05);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.06);
  }
}
