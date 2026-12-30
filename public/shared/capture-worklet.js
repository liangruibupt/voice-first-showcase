// Downsamples whatever the AudioContext runs at to 16 kHz PCM16, in 20 ms frames.
class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / 16000;
    this.acc = 0;
    this.n = 0;
    this.pos = 0;
    this.frame = new Int16Array(320);
    this.fill = 0;
    this.energy = 0;
  }

  process([input]) {
    const ch = input[0];
    const len = ch ? ch.length : 128;
    for (let i = 0; i < len; i++) {
      this.acc += ch ? ch[i] : 0;
      this.n++;
      if (++this.pos >= this.ratio) {
        this.pos -= this.ratio;
        const v = Math.max(-1, Math.min(1, this.acc / this.n));
        this.acc = this.n = 0;
        this.energy += v * v;
        this.frame[this.fill++] = v * 32767;
        if (this.fill === 320) {
          const pcm = this.frame.slice().buffer;
          this.port.postMessage({ pcm, rms: Math.sqrt(this.energy / 320) }, [pcm]);
          this.fill = this.energy = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor('capture', Capture);
