import { brushOf, drawScene, drawItem, starSpots } from './scene.js';

const make = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })];
};
const CELL = 6;

/**
 * Stroke-based renderer. The scene is drawn flat on a hidden canvas; the visible canvas only ever
 * receives brush strokes that sample it, laid first where the picture is most wrong.
 */
export class Painter {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.t = 0;
    this.age = 99;
    this.resize();
  }

  resize() {
    const dpr = Math.min(devicePixelRatio, 1.5);
    this.W = Math.round(innerWidth);
    this.H = Math.round(innerHeight);
    this.canvas.width = this.W * dpr;
    this.canvas.height = this.H * dpr;
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.g.lineCap = 'round';
    this.g.fillStyle = '#e9dfca';
    this.g.fillRect(0, 0, this.W, this.H);
    // Canvas weave, visible until paint covers it.
    this.g.globalAlpha = 0.05;
    this.g.fillStyle = '#4a3820';
    for (let y = 0; y < this.H; y += 3) this.g.fillRect(0, y, this.W, 1);
    for (let x = 0; x < this.W; x += 3) this.g.fillRect(x, 0, 1, this.H);
    this.g.globalAlpha = 1;
    [this.flat, this.fg] = make(this.W, this.H);
    [this.reg, this.rg] = make(this.W, this.H);
    this.cw = Math.ceil(this.W / CELL);
    this.ch = Math.ceil(this.H / CELL);
    this.err = new Float32Array(this.cw * this.ch).fill(255);
    this.px = null;
    if (this.scene) this.setScene(this.scene);
  }

  setScene(scene) {
    const old = this.px;
    const restyle = this.scene && JSON.stringify(brushOf(this.scene)) !== JSON.stringify(brushOf(scene));
    this.scene = scene;
    this.style = brushOf(scene);
    this.palette = (this.style.palette ?? []).map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
    drawScene(this.fg, scene, this.W, this.H);
    drawScene(this.rg, scene, this.W, this.H, true);
    this.px = this.fg.getImageData(0, 0, this.W, this.H).data;
    this.region = this.rg.getImageData(0, 0, this.W, this.H).data;
    for (let cy = 0; cy < this.ch; cy++) {
      for (let cx = 0; cx < this.cw; cx++) {
        const i = this.#at(cx * CELL + 3, cy * CELL + 3);
        const d = old ? Math.abs(old[i] - this.px[i]) + Math.abs(old[i + 1] - this.px[i + 1]) + Math.abs(old[i + 2] - this.px[i + 2]) : 255;
        const k = cy * this.cw + cx;
        if (restyle) this.err[k] = 255;
        else if (d > 6) this.err[k] = Math.min(255, 90 + d);
      }
    }
    this.lights = scene.items.filter((i) => i.kind === 'sun' || i.kind === 'moon').map((i) => [i.x * this.W, i.y * this.H, this.H * 0.26 * Math.min(1.5, i.size), 1]);
    // Two standing eddies give an empty sky the same restless motion.
    this.lights.push([this.W * 0.38, this.H * 0.26, this.H * 0.2, -0.9], [this.W * 0.56, this.H * 0.34, this.H * 0.15, 0.8]);
    if (scene.style === 'vangogh') for (const s of scene.items.filter((i) => i.kind === 'star')) starSpots(s, this.W, this.H).forEach(([x, y, r], k) => this.lights.push([x, y, r * 3, k % 2 ? 1 : -1]));
    this.orbs = [
      ...scene.items.filter((i) => i.kind === 'sun' || i.kind === 'moon').map((i) => [i.x * this.W, i.y * this.H]),
      ...scene.items.filter((i) => i.kind === 'star').flatMap((i) => starSpots(i, this.W, this.H)),
    ];
    this.age = 0;
  }

  #at(x, y) {
    return (Math.min(this.H - 1, y | 0) * this.W + Math.min(this.W - 1, x | 0)) * 4;
  }

  #angle(x, y, region) {
    const t = this.t * 0.06;
    const n = Math.sin(x * 0.006 + t) + Math.cos(y * 0.011 - t) + Math.sin((x + y) * 0.004);
    if (region === 2) return Math.sin(x * 0.02 + y * 0.05 + t * 9) * 0.16;
    if (region === 1) return (x * 0.01) % 2 > 1 ? 0.95 + n * 0.12 : -0.95 + n * 0.12;
    if (region === 3) return -0.25 + n * 0.22 + (y / this.H - 0.8) * (x / this.W - 0.5) * 5;
    if (region === 4) return Math.PI / 2 + n * 0.3;
    if (region === 5 && this.orbs.length) {
      let near = this.orbs[0];
      for (const o of this.orbs) if ((o[0] - x) ** 2 + (o[1] - y) ** 2 < (near[0] - x) ** 2 + (near[1] - y) ** 2) near = o;
      return Math.atan2(y - near[1], x - near[0]) + Math.PI / 2;
    }
    // Negative swirl: neighbouring patches lie at different fixed angles, like facets.
    if (this.style.swirl < 0) return this.style.swirl * (0.8 + (Math.abs(Math.sin(Math.floor((x + y * 0.4) / 70) * 12.99 + Math.floor((y - x * 0.3) / 55) * 78.2) * 437) % 1) * 1.6);
    let vx = 1;
    let vy = n * 0.2;
    for (const [lx, ly, r, spin] of this.lights) {
      const dx = x - lx;
      const dy = y - ly;
      if (dx * dx + dy * dy > r * r * 6) continue;
      const w = Math.exp(-(dx * dx + dy * dy) / (r * r)) * 6 * this.style.swirl * Math.min(1, (dx * dx + dy * dy) / 150);
      const d = Math.hypot(dx, dy) + 1;
      vx += (-dy / d) * w * spin;
      vy += (dx / d) * w * spin;
    }
    return Math.atan2(vy, vx);
  }

  /** Pulls a colour halfway towards the painter's palette. Crisp strokes each take one nearby colour, so mixtures stay vivid; soft ones blend. */
  #mix(...rgb) {
    if (!this.palette.length) return rgb;
    const weights = this.palette.map((p) => 1 / (p.reduce((d, v, k) => d + (v - rgb[k]) ** 2, 400)) ** 2);
    const sum = weights.reduce((a, b) => a + b);
    let dice = Math.random() * sum;
    const one = this.palette[Math.max(0, weights.findIndex((w) => (dice -= w) <= 0))];
    const soft = this.style.soft;
    return rgb.map((v, k) => {
      const all = this.palette.reduce((a, p, n) => a + (p[k] * weights[n]) / sum, 0);
      return (v + one[k] * (1 - soft) + all * soft) / 2;
    });
  }

  #stroke(x, y, coarse) {
    const s = this.style;
    const i = this.#at(x, y);
    const region = Math.round(this.region[i] / 40);
    const fine = region >= 4;
    const jitter = () => (Math.random() - 0.5) * 2;
    let [h, sat, l] = toHsl(...this.#mix(this.px[i], this.px[i + 1], this.px[i + 2]));
    h += jitter() * s.hue * (fine ? 0.5 : 1);
    sat = Math.min(100, sat * s.sat);
    l += jitter() * s.lit * (fine ? 0.6 : 1);
    const g = this.g;
    // Long strokes circle an eddy without ever covering its eye: shorten them near it and dab the very centre.
    const eddy = region !== 1 && region < 4 ? Math.min(...this.lights.map(([lx, ly]) => Math.hypot(lx - x, ly - y))) : Infinity;
    const len = s.len * (eddy < 34 ? 0.35 : 1) * (fine ? 0.38 : 1) * (0.6 + Math.random() * 0.8) * (1 + coarse * 1.4);
    const wid = s.wid * (fine ? 0.55 : 1) * (1 + coarse * 2.2);
    g.globalAlpha = s.alpha;
    // Short strokes ring the sun, moon and stars too; dab their centres as well.
    if (!s.len || eddy < 14 || (region === 5 && this.orbs.some(([ox, oy]) => Math.hypot(ox - x, oy - y) < 5))) {
      g.fillStyle = `hsl(${h} ${sat}% ${l}%)`;
      g.beginPath();
      g.arc(x, y, wid * (0.6 + Math.random() * 0.4), 0, 7);
      g.fill();
    } else {
      // Follow the flow field so long strokes curl instead of lying straight.
      const back = this.#angle(x, y, region);
      let [px, py] = [x - (Math.cos(back) * len) / 2, y - (Math.sin(back) * len) / 2];
      const pts = [[px, py]];
      const steps = 4;
      for (let k = 0; k < steps; k++) {
        const a = s.swirl < 0 ? back : this.#angle(px, py, region);
        px += (Math.cos(a) * len) / steps;
        py += (Math.sin(a) * len) / steps;
        pts.push([px, py]);
      }
      const a = Math.atan2(py - pts[0][1], px - pts[0][0]);
      const [nx, ny] = [-Math.sin(a), Math.cos(a)];
      const n = s.bristles;
      const soft = s.soft ?? 0;
      // A single bristle is a flat knife with square ends.
      g.lineCap = n === 1 ? 'butt' : 'round';
      g.lineWidth = (wid / n) * 1.7;
      for (let b = 0; b < n; b++) {
        const o = ((b + 0.5) / n - 0.5) * wid;
        // One bright and one dark edge read as ridges of thick paint.
        const ridge = (n === 1 ? 0 : b === 0 ? 7 : b === n - 1 ? -7 : jitter() * 4) * (1 - soft);
        // Soft brushes thin out towards their edges, so strokes melt into a glaze.
        g.globalAlpha = s.alpha * (1 - soft * (0.15 + 0.75 * Math.abs((2 * b + 1) / n - 1)));
        g.strokeStyle = `hsl(${h} ${sat}% ${Math.max(0, Math.min(100, l + ridge))}%)`;
        g.beginPath();
        g.moveTo(pts[0][0] + nx * o, pts[0][1] + ny * o);
        g.quadraticCurveTo(pts[2][0] + nx * o, pts[2][1] + ny * o, pts[4][0] + nx * o, pts[4][1] + ny * o);
        g.stroke();
      }
    }
    const reach = Math.max(1, Math.round((wid * 0.5 + 2) / CELL));
    const cx = (x / CELL) | 0;
    const cy = (y / CELL) | 0;
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const k = (cy + dy) * this.cw + cx + dx;
        if (cx + dx >= 0 && cx + dx < this.cw && k >= 0 && k < this.err.length) this.err[k] *= coarse > 0.2 ? 0.55 : 0.3;
      }
    }
  }

  update(dt) {
    if (!this.px) return;
    this.t += dt;
    this.age += dt;
    const coarse = Math.max(0, 1 - this.age / 0.9);
    const budget = this.age < 5 ? 620 : 190;
    const start = performance.now();
    for (let n = 0; n < budget; n++) {
      let best = -1;
      let at = 0;
      for (let k = 0; k < 7; k++) {
        const c = (Math.random() * this.err.length) | 0;
        if (this.err[c] > best) {
          best = this.err[c];
          at = c;
        }
      }
      const x = ((at % this.cw) + Math.random()) * CELL;
      const y = (Math.floor(at / this.cw) + Math.random()) * CELL;
      this.#stroke(x, y, best > 60 ? coarse : 0);
      if (n % 40 === 0 && performance.now() - start > 12) break;
    }
    this.g.globalAlpha = 1;
  }

  /** Chalk outline shown while a sentence is still provisional. */
  chalk(g, items) {
    g.clearRect(0, 0, this.W, this.H);
    if (!items.length) return;
    const [mask, m] = make(this.W, this.H);
    const ink = () => '#fffbe8';
    ink.solid = true;
    for (const it of items) drawItem(m, it, this.W, this.H, ink);
    for (let a = 0; a < 8; a++) g.drawImage(mask, Math.cos(a * 0.785) * 2.5, Math.sin(a * 0.785) * 2.5);
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(mask, 0, 0);
    g.globalCompositeOperation = 'source-over';
  }
}

function toHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return [0, 0, l * 100];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s * 100, l * 100];
}
