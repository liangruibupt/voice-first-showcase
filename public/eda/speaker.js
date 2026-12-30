import { fetchSpeech } from '../shared/voice.js';

/** Speaks queued sentences back to back, synthesising the next one while the current one plays. */
export class Speaker {
  queue = [];
  playing = null;
  paused = false;
  level = 0;
  #run = 0;

  constructor({ voice, onStart, onIdle }) {
    Object.assign(this, { voice, onStart, onIdle });
  }

  add(item) {
    item.abort = new AbortController();
    item.audio = null;
    this.queue.push(item);
    this.#pump();
  }

  #fetch(item) {
    item.audio ??= fetchSpeech(item.say, this.voice, item.abort.signal).catch(() => null);
    return item.audio;
  }

  async #pump() {
    if (this.playing) {
      if (this.queue[0]) this.#fetch(this.queue[0]);
      return;
    }
    if (this.paused || !this.queue.length) return;
    const item = (this.playing = this.queue.shift());
    const run = ++this.#run;
    const audio = this.#fetch(item);
    if (this.queue[0]) this.#fetch(this.queue[0]);
    const pcm = await audio;
    if (run !== this.#run) return;
    if (pcm?.length) {
      this.ctx ??= new AudioContext();
      this.tap ??= Object.assign(this.ctx.createAnalyser(), { fftSize: 512 });
      this.tap.connect(this.ctx.destination);
      await this.ctx.resume();
      if (run !== this.#run) return;
      const buf = this.ctx.createBuffer(1, pcm.length, 16000);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 32768;
      const src = (item.src = this.ctx.createBufferSource());
      src.buffer = buf;
      src.connect(this.tap);
      this.onStart(item);
      const ended = new Promise((r) => (src.onended = r));
      src.start();
      await ended;
    }
    if (run !== this.#run) return;
    this.playing = null;
    if (this.queue.length) this.#pump();
    else this.onIdle();
  }

  /** Stops mid-sentence; resume() starts that sentence again. */
  pause() {
    this.paused = true;
    this.#run++;
    const item = this.playing;
    this.playing = null;
    if (!item) return;
    item.src?.stop();
    this.queue.unshift(item);
  }

  resume() {
    this.paused = false;
    this.#pump();
  }

  clear() {
    const all = [this.playing, ...this.queue].filter(Boolean);
    this.queue = [];
    this.#run++;
    this.playing = null;
    this.paused = false;
    for (const i of all) {
      i.abort.abort();
      i.src?.stop();
    }
  }

  /** True while there is something left to say, even if paused. */
  get held() {
    return this.busy || this.queue.length > 0;
  }

  get busy() {
    return !!this.playing;
  }

  meter() {
    if (!this.playing || !this.tap) return 0;
    const d = (this.wave ??= new Float32Array(512));
    this.tap.getFloatTimeDomainData(d);
    let s = 0;
    for (const v of d) s += v * v;
    return Math.min(1, Math.sqrt(s / 512) * 6);
  }
}
