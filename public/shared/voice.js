const PRE_ROLL = 15; // 300 ms of audio kept from before speech was detected
const HANGOVER = 24; // 480 ms of silence ends an utterance
const RENEW_MS = 55 * 60_000; // the service caps a session at one hour
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Energy VAD with an adaptive noise floor. Feed 20 ms frames; returns 'start' | 'end' | null. */
export class Vad {
  noise = 0.004;
  active = false;
  loud = 0;
  quiet = 0;

  push(rms) {
    const threshold = Math.max(0.009, this.noise * 3);
    const speech = rms > (this.active ? threshold * 0.6 : threshold);
    if (!this.active) {
      if (!speech) this.noise += (Math.min(rms, 0.03) - this.noise) * 0.05;
      this.loud = speech ? this.loud + 1 : 0;
      if (this.loud >= 3) {
        this.active = true;
        this.quiet = 0;
        return 'start';
      }
    } else {
      this.quiet = speech ? 0 : this.quiet + 1;
      if (this.quiet >= HANGOVER) {
        this.active = false;
        this.loud = 0;
        return 'end';
      }
    }
    return null;
  }
}

/**
 * Events: partial{text} · final{text} · level{value} · state{value} · fault{message}
 * A partial may still be rewritten, so use it for visuals and act for real only on final.
 */
export class Voice extends EventTarget {
  state = 'idle';
  muted = false;
  #vad = new Vad();
  #pre = [];
  #ws = null;
  #ctx = null;
  #node = null;
  #mic = null;
  #retry = 0;
  #run = 0;

  constructor({ lang = 'zh', live = true } = {}) {
    super();
    this.lang = lang;
    this.live = live;
  }

  #emit(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }

  #set(value) {
    if (this.state !== value) {
      this.state = value;
      this.#emit('state', { value });
    }
  }

  on(type, fn) {
    this.addEventListener(type, (e) => fn(e.detail));
    return this;
  }

  async #connect() {
    const ws = new WebSocket(`${location.origin.replace('http', 'ws')}/ws/transcribe?lang=${this.lang}`);
    ws.binaryType = 'arraybuffer';
    await new Promise((resolve, reject) => {
      let reason = '无法连接语音服务';
      ws.onmessage = ({ data }) => {
        const m = JSON.parse(data);
        if (m.type === 'ready') resolve();
        else if (m.type === 'error') reason = m.message;
      };
      ws.onclose = () => reject(new Error(reason));
    });
    ws.onmessage = ({ data }) => {
      const m = JSON.parse(data);
      if (m.type === 'error') this.#emit('fault', { message: m.message });
      else if (m.text !== undefined) this.#emit(m.type, { text: m.text });
    };
    ws.onclose = () => {
      if (this.#ws === ws) {
        this.#ws = null;
        this.#recover();
      }
    };
    const old = this.#ws;
    this.#ws = ws;
    this.openedAt = Date.now();
    this.#retry = 0;
    old?.close();
  }

  async #recover() {
    if (this.state === 'idle') return;
    if (this.#retry >= 4) {
      this.#emit('fault', { message: '语音服务已断开，请重新点击麦克风' });
      return this.stop();
    }
    await wait(400 * 2 ** this.#retry++);
    if (this.state === 'idle' || this.#ws) return;
    await this.#connect().catch(() => this.#recover());
  }

  async #open() {
    if (!this.#ctx) {
      this.#ctx = new AudioContext();
      await this.#ctx.audioWorklet.addModule('/shared/capture-worklet.js');
      this.#node = new AudioWorkletNode(this.#ctx, 'capture', { numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' });
      this.#node.port.onmessage = ({ data }) => this.#frame(data);
      this.#node.connect(this.#ctx.destination);
    }
    await this.#ctx.resume();
    if (!this.#ws) await this.#connect();
  }

  #frame({ pcm, rms }) {
    if (this.state === 'idle') return;
    this.#emit('level', { value: Math.min(1, rms * 7) });
    if (this.muted) return;
    const edge = this.#vad.push(rms);
    const sock = this.#ws?.readyState === 1 ? this.#ws : null;
    if (edge === 'start') {
      this.#emit('speech', {});
      this.#pre.forEach((f) => sock?.send(f));
      this.#pre = [];
    }
    if (this.#vad.active || edge === 'end') {
      sock?.send(pcm);
      if (edge === 'end') {
        sock?.send('{"type":"commit"}');
        if (Date.now() - this.openedAt > RENEW_MS) setTimeout(() => this.#connect().catch(() => {}), 1500);
      }
    } else {
      this.#pre.push(pcm);
      if (this.#pre.length > PRE_ROLL) this.#pre.shift();
    }
  }

  async startMic() {
    this.#set('connecting');
    try {
      this.#mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      await this.#open();
      this.#ctx.createMediaStreamSource(this.#mic).connect(this.#node);
      this.#set('listening');
    } catch (e) {
      this.stop();
      this.#emit('fault', { message: e.name === 'NotAllowedError' ? '需要麦克风权限才能开始' : e.message });
    }
  }

  stop() {
    this.#run++;
    this.#mic?.getTracks().forEach((t) => t.stop());
    this.#mic = null;
    this.#vad = new Vad();
    this.#pre = [];
    this.#set('idle');
    const ws = this.#ws;
    this.#ws = null;
    ws?.close();
    this.#ctx?.close();
    this.#ctx = this.#node = null;
    this.#emit('level', { value: 0 });
  }

  /** Synthesises each line and streams it through the same pipeline as the microphone. */
  async perform(lines, { voice, gap = 900, before } = {}) {
    this.stop();
    const run = this.#run;
    const alive = () => run === this.#run;
    this.#set('connecting');
    try {
      const clips = this.live ? lines.map((l) => fetchSpeech(l.text ?? l, l.voice ?? voice)) : [];
      clips.forEach((c) => c.catch(() => {}));
      if (this.live) await this.#open();
      if (!alive()) return;
      this.#set('demo');
      for (let i = 0; i < lines.length && alive(); i++) {
        const text = lines[i].text ?? lines[i];
        await before?.(i, text);
        if (!alive()) return;
        if (this.live) {
          const pcm = await clips[i];
          if (!alive()) return;
          const heard = new Promise((r) => this.addEventListener('final', r, { once: true }));
          await this.#play(pcm);
          await Promise.race([heard, wait(4000)]);
        } else {
          await this.simulate(text, alive);
        }
        await wait(lines[i].gap ?? gap);
      }
      if (alive()) this.stop();
    } catch (e) {
      if (!alive()) return;
      this.stop();
      this.#emit('fault', { message: e.message });
    }
  }

  #play(pcm) {
    const buf = this.#ctx.createBuffer(1, pcm.length, 16000);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 32768;
    const src = this.#ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.#node);
    src.connect(this.#ctx.destination);
    src.start();
    return new Promise((r) => (src.onended = r));
  }

  /** Offline stand-in for the model: types the text out as partials, then finalises it. */
  async simulate(text, alive = () => true) {
    for (let i = 1; i <= text.length && alive(); i++) {
      this.#emit('partial', { text: text.slice(0, i) });
      this.#emit('level', { value: 0.3 + Math.random() * 0.5 });
      await wait(110);
    }
    if (alive()) this.#emit('final', { text });
    this.#emit('level', { value: 0 });
  }
}

export async function fetchSpeech(text, voice, signal) {
  const res = await fetch('/api/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, voice }), signal });
  if (!res.ok) throw new Error('语音合成失败');
  return new Int16Array(await res.arrayBuffer());
}

/** Fires each key once per spoken occurrence, although partials repeat the same text many times. */
export class OncePerUtterance {
  #fired = new Map();

  take(key, count = 1) {
    const before = this.#fired.get(key) || 0;
    if (count <= before) return 0;
    this.#fired.set(key, count);
    return count - before;
  }

  reset(key) {
    if (key === undefined) this.#fired.clear();
    else this.#fired.delete(key);
  }
}
