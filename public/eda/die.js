/** The assistant's "face": a die floorplan whose standard-cell rows react to who is talking. */
export class Die {
  constructor(canvas) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.mode = 'idle';
    this.level = 0;
    this.heat = 0;
    this.t = 0;
    this.wires = [];
    this.cells = [];
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let r = 0; r < 22; r++) for (let x = 0; x < 1; ) {
      const w = 0.016 + rnd() * 0.045;
      if (rnd() > 0.1 && !(r < 8 && x > 0.6)) this.cells.push({ r, x, w: Math.min(w, 1 - x) - 0.005, k: rnd() });
      x += w;
    }
  }

  draw(dt) {
    const S = this.c.clientWidth;
    const dpr = Math.min(devicePixelRatio, 2);
    if (this.c.width !== Math.round(S * dpr)) this.c.width = this.c.height = Math.round(S * dpr);
    const g = this.g;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.t += dt;
    this.heat += (this.level - this.heat) * (1 - Math.exp(-dt * 14));
    const { mode, t } = this;
    const dim = mode === 'sleep' ? 0.3 : 1;
    g.fillStyle = '#0c1f1a';
    g.beginPath();
    g.roundRect(0, 0, S, S, S * 0.035);
    g.fill();
    const pad = S * 0.028;
    g.fillStyle = `rgba(214,150,92,${0.85 * dim})`;
    for (let i = 0; i < 16; i++) {
      const p = S * 0.11 + (i / 15) * S * 0.75;
      for (const [x, y] of [[p, pad], [p, S - pad * 2], [pad, p], [S - pad * 2, p]]) g.fillRect(x, y, pad, pad);
    }
    const o = S * 0.105;
    const W = S - o * 2;
    const rh = W / 22;
    // Macro block, like a RAM placed in the corner.
    g.fillStyle = `rgba(78,120,190,${0.5 * dim})`;
    g.fillRect(o + W * 0.63, o, W * 0.37, rh * 7.6);
    g.strokeStyle = `rgba(150,190,240,${0.35 * dim})`;
    for (let i = 1; i < 12; i++) g.strokeRect(o + W * 0.63 + (i * W * 0.37) / 12, o + rh * 0.5, 0.01, rh * 6.6);
    for (const c of this.cells) {
      const cy = Math.abs(c.r - 10.5) / 11;
      let e = 0.13 + 0.05 * Math.sin(t * 0.9 + c.k * 20);
      if (mode === 'listen') e += Math.max(0, this.heat * 2.4 - cy - c.k * 0.35);
      if (mode === 'think') e += Math.max(0, Math.sin(t * 5 - c.x * 7 - c.r * 0.35)) ** 5 * 0.8;
      if (mode === 'speak') e += cy < 0.12 + this.heat * 1.5 * (0.45 + 0.55 * Math.abs(Math.sin(c.x * 9 + t * 5))) ? 0.85 : 0;
      e = Math.min(1, e) * dim;
      g.fillStyle = mode === 'speak' ? `rgba(255,${180 + 40 * c.k},110,${e})` : `rgba(${90 + 90 * c.k},232,${170 + 40 * c.k},${e})`;
      g.fillRect(o + c.x * W, o + c.r * rh + rh * 0.12, c.w * W, rh * 0.76);
    }
    if (mode === 'think' && this.wires.length < 14 && Math.random() < dt * 16) {
      const [a, b] = [this.cells[(Math.random() * this.cells.length) | 0], this.cells[(Math.random() * this.cells.length) | 0]];
      this.wires.push({ a, b, t: 0, hue: ['#ff8f5a', '#7fe3ff', '#e6d768'][(Math.random() * 3) | 0] });
    }
    g.lineWidth = 1.6;
    for (const w of this.wires) {
      w.t += dt * 1.6;
      const [x1, y1, x2, y2] = [o + w.a.x * W, o + (w.a.r + 0.5) * rh, o + w.b.x * W, o + (w.b.r + 0.5) * rh];
      const total = Math.abs(x2 - x1) + Math.abs(y2 - y1);
      g.globalAlpha = Math.min(1, 2.4 - w.t);
      g.strokeStyle = w.hue;
      g.setLineDash([total * Math.min(1, w.t), total]);
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y1);
      g.lineTo(x2, y2);
      g.stroke();
    }
    g.setLineDash([]);
    g.globalAlpha = 1;
    this.wires = this.wires.filter((w) => w.t < 2.35);
  }
}
