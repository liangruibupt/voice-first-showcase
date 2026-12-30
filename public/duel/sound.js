const SCALE = [220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3];

/** Everything is synthesised; there are no audio files. Kept quiet so the microphone does not hear it. */
export class Sound {
  wake() {
    if (this.ctx) return void this.ctx.resume();
    this.ctx = new AudioContext();
    this.out = this.ctx.createGain();
    this.out.gain.value = 0.22;
    this.out.connect(this.ctx.destination);
    const n = this.ctx.sampleRate * 2;
    this.noise = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }

  #env(peak, attack, decay) {
    const g = this.ctx.createGain();
    const t = this.ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(this.out);
    return g;
  }

  tone(from, to, peak, attack, decay, type = 'sine') {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const t = this.ctx.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
    o.connect(this.#env(peak, attack, decay));
    o.start();
    o.stop(t + attack + decay + 0.05);
  }

  hiss(from, to, peak, attack, decay, q = 1) {
    if (!this.ctx) return;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    const f = this.ctx.createBiquadFilter();
    const t = this.ctx.currentTime;
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
    s.connect(f).connect(this.#env(peak, attack, decay));
    s.start();
    s.stop(t + attack + decay + 0.05);
  }

  pluck(i) {
    this.tone(SCALE[i % 8] * 2, SCALE[i % 8] * 1.99, 0.35, 0.004, 0.9, 'triangle');
  }

  cast(id) {
    if (id === 'fire') this.hiss(200, 1800, 1, 0.5, 1.6, 0.7);
    if (id === 'ice') [1, 1.5, 2, 2.67].forEach((k) => this.tone(900 * k, 880 * k, 0.2, 0.01, 1.8));
    if (id === 'bolt') this.hiss(4000, 90, 1.6, 0.4, 1.2, 0.5);
    if (id === 'shield') [1, 1.5, 2].forEach((k) => this.tone(196 * k, 197 * k, 0.4, 0.1, 2.2));
    if (id === 'dragon') {
      this.tone(60, 240, 1, 2.8, 1.6, 'sawtooth');
      this.hiss(120, 900, 1.2, 3, 1.4, 0.8);
    }
  }

  hit(power) {
    this.tone(130, 32, Math.min(2, 0.5 + power / 30), 0.005, 0.7);
    this.hiss(900, 80, 0.8, 0.005, 0.5, 0.6);
  }

  growl() {
    this.tone(70, 44, 0.8, 0.6, 2.4, 'sawtooth');
  }
}
