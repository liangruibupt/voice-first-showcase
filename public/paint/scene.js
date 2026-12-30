// Shared by the browser and the server, so it must not touch the DOM at import time.
export const STYLES = {
  vangogh: { label: '梵高 · 星夜', len: 34, wid: 4.2, hue: 13, lit: 13, sat: 1.25, alpha: 0.95, swirl: 1, bristles: 5 },
  monet: { label: '莫奈 · 印象', len: 13, wid: 6.5, hue: 20, lit: 9, sat: 0.95, alpha: 0.78, swirl: 0.25, bristles: 3 },
  seurat: { label: '修拉 · 点彩', len: 0, wid: 5.6, hue: 34, lit: 10, sat: 1.3, alpha: 0.95, swirl: 0, bristles: 1 },
  ink: { label: '水墨 · 写意', len: 30, wid: 7, hue: 0, lit: 8, sat: 0.14, alpha: 0.4, swirl: 0.35, bristles: 4 },
};

/** Ranges for a brush invented by the model when the speaker names another painter. Negative swirl turns the flow into angular facets. */
export const BRUSH = { len: [0, 60], wid: [3, 18], hue: [0, 40], lit: [0, 20], sat: [0, 1.8], alpha: [0.3, 1], swirl: [-1, 2], bristles: [1, 8], soft: [0, 1] };
export const brushOf = (scene) => STYLES[scene.style] ?? scene.brush;

const DEF = {
  sun: [0.74, 0.27, '#ffc23a'], moon: [0.76, 0.22, '#fff0b8'], star: [0.5, 0.22, '#fff3b0', 14], cloud: [0.4, 0.22, '#f3f1ee', 3],
  bird: [0.45, 0.3, '#23222e', 6], balloon: [0.3, 0.3, '#e2543c'], mountain: [0.5, 0.62, '#4d6aa0', 1], sea: [0.5, 0.62, '#2a6fa3'],
  field: [0.5, 0.62, '#d9a92f'], river: [0.5, 0.62, '#5fa6cf'], tree: [0.2, 0.8, '#3f7f3f', 1], cypress: [0.13, 0.93, '#1f3f2c', 1],
  flower: [0.5, 0.9, '#e8607a', 22], house: [0.64, 0.76, '#e9d3a4', 1], windmill: [0.7, 0.75, '#e6dccb'], lighthouse: [0.85, 0.7, '#f4efe6'],
  boat: [0.42, 0.76, '#b5452f', 1], bridge: [0.5, 0.8, '#8d6748'], person: [0.45, 0.9, '#b83a3a', 1], whale: [0.55, 0.76, '#2c4a74'],
};
export const KINDS = Object.keys(DEF);
const GROUND = new Set(['sea', 'field', 'river']);
const HEX = /^#[0-9a-f]{6}$/i;

export const blank = () => ({ sky: ['#8fb7d9', '#f2e3c4'], style: 'vangogh', items: [], seq: 0 });

const num = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : undefined);
const hex = (v) => (HEX.test(v || '') ? v.toLowerCase() : undefined);

/** Names come from the model and end up on screen: letters and digits only, short. */
const word = (v, max) => (typeof v === 'string' ? v.replace(/[^\p{L}\p{N}·]/gu, '').slice(0, max) : '');

export function sanitizeNames(list) {
  return [...new Set((Array.isArray(list) ? list : []).map((v) => word(v, 10)).filter(Boolean))].slice(0, 4);
}

export function sanitizeBrush(b) {
  const label = word(b?.label, 12).replace(/的?(?:画风|风格|画法)$/, '').slice(0, 8);
  if (!label) return undefined;
  const out = { label };
  for (const [k, [lo, hi]] of Object.entries(BRUSH)) {
    out[k] = num(b[k], lo, hi);
    if (out[k] === undefined) return undefined;
  }
  out.bristles = Math.round(out.bristles);
  out.palette = (Array.isArray(b.palette) ? b.palette : []).map(hex).filter(Boolean).slice(0, 6);
  const lacks = word(b.lacks, 10);
  return lacks ? { ...out, lacks } : out;
}

/** Model output is untrusted: keep known fields only, clamped to sane ranges. */
export function sanitizeOps(ops) {
  return (Array.isArray(ops) ? ops : []).slice(0, 16).flatMap((o) => {
    const c = {
      op: o.op,
      kind: KINDS.includes(o.kind) ? o.kind : undefined,
      target: typeof o.target === 'string' ? o.target : undefined,
      x: num(o.x, 0, 1), y: num(o.y, 0, 1), size: num(o.size, 0.3, 3), count: num(o.count, 1, 40),
      color: hex(o.color), color2: hex(o.color2),
      style: Object.hasOwn(STYLES, o.style || '') ? o.style : undefined,
      brush: o.op === 'style' ? sanitizeBrush(o.brush) : undefined,
    };
    if (c.brush) {
      // A built-in painter keeps the hand-tuned brush.
      c.style = Object.keys(STYLES).find((id) => STYLES[id].label.split(' ')[0] === c.brush.label.split('·')[0]);
      if (c.style) c.brush = undefined;
    }
    for (const k in c) if (c[k] === undefined) delete c[k];
    const ok = { add: c.kind, update: c.target, remove: c.target || c.kind, sky: c.color, style: c.style || c.brush, clear: true }[c.op];
    return ok ? [c] : [];
  });
}

export function applyOps(scene, ops) {
  const s = structuredClone(scene);
  for (const o of ops) {
    if (o.op === 'clear') Object.assign(s, blank(), { seq: s.seq, style: s.style });
    else if (o.op === 'style') {
      s.style = o.brush ? 'custom' : o.style;
      if (o.brush) s.brush = o.brush;
      else delete s.brush;
    }
    else if (o.op === 'sky') s.sky = [o.color, o.color2 || o.color];
    else if (o.op === 'remove') s.items = s.items.filter((i) => (o.target ? i.id !== o.target : i.kind !== o.kind));
    else if (o.op === 'update') {
      const it = s.items.find((i) => i.id === o.target);
      if (it) for (const k of ['x', 'y', 'size', 'count', 'color']) if (o[k] !== undefined) it[k] = o[k];
    } else if (o.op === 'add') {
      const [x, y, color, count = 1] = DEF[o.kind];
      const same = GROUND.has(o.kind) && s.items.find((i) => i.kind === o.kind);
      if (same) {
        if (o.color) same.color = o.color;
        continue;
      }
      if (s.items.length >= 60) continue;
      s.items.push({ id: `${o.kind}${++s.seq}`, kind: o.kind, x: o.x ?? x, y: o.y ?? y, size: o.size ?? 1, count: o.count ?? count, color: o.color ?? color });
    }
  }
  return s;
}

const WORDS = [
  ['cypress', /柏树|松树/], ['star', /星星|星空|繁星|群星/], ['sun', /太阳(?!花|能|镜|伞|系)|夕阳|落日|朝阳/], ['moon', /月亮|明月|弯月|圆月/], ['cloud', /白云|云朵|乌云|云彩/],
  ['bird', /小鸟|飞鸟|海鸥|大雁|鸟儿|一群鸟/], ['balloon', /热气球/], ['mountain', /大山|雪山|高山|群山|山峰|远山|一座山/], ['sea', /大海(?![龟豚狮豹星螺马鸥])|海面|海洋(?!馆)/], ['river', /小河(?![马豚狸])|河流|溪流/],
  ['field', /麦田|田野|草地|草原|花田/], ['tree', /[大小]树(?![懒袋])|一棵树|树林|森林/], ['flower', /鲜花|花朵|小花|野花|花海|向日葵/], ['house', /房子|小屋|村庄|木屋/],
  ['windmill', /风车/], ['lighthouse', /灯塔/], ['boat', /小船|帆船|渔船/], ['bridge', /小桥|石桥|木桥/], ['person', /女孩|男孩|一个人(?![鱼偶形参])|旅人|少女/], ['whale', /鲸鱼|鲸/],
];
const COLORS = { 红: '#d63a34', 橙: '#f0882e', 金: '#f2b632', 黄: '#f2cf3a', 绿: '#3f8f4f', 青: '#2f9a9a', 蓝: '#2f62b8', 紫: '#6f45a8', 粉: '#ee9ab4', 白: '#f6f3ec', 黑: '#23222e' };

/** Keyword reading used for the chalk preview while the sentence is still being spoken, and offline. */
export function quickOps(text, items = []) {
  const ops = [];
  if (/重新开始|清空|擦掉重来/.test(text)) ops.push({ op: 'clear' });
  // Only the style being asked for counts: not the one in 不要水墨 or in 把梵高换成….
  const wanted = text.replace(/(?:不要|别用|不用|不是|不喜欢).*?(?=换|改|[，。,]|$)|(?:把|从)[^，。,]*?(?=换|改)/g, '');
  if (/梵高/.test(wanted)) ops.push({ op: 'style', style: 'vangogh' });
  if (/莫奈|(?<![后新的])印象派/.test(wanted)) ops.push({ op: 'style', style: 'monet' });
  if (/点彩|修拉/.test(wanted)) ops.push({ op: 'style', style: 'seurat' });
  if (/水墨/.test(wanted)) ops.push({ op: 'style', style: 'ink' });
  if (/夜晚|夜空|星空|深夜/.test(text)) ops.push({ op: 'sky', color: '#0d1b4c', color2: '#3f6fa8' });
  else if (/夕阳|黄昏|落日|傍晚/.test(text)) ops.push({ op: 'sky', color: '#5b3a86', color2: '#ff9a4a' });
  const sky = text.match(/天空.{0,4}([红橙金黄绿青蓝紫粉白黑])/);
  if (sky) ops.push({ op: 'sky', color: COLORS[sky[1]], color2: '#f4dcc0' });
  for (const clause of text.split(/[，。,.！!；;、]/)) {
    for (const [kind, re] of WORDS) {
      if (!re.test(clause)) continue;
      const old = items.findLast((i) => i.kind === kind);
      if (/去掉|擦掉|删掉|不要/.test(clause)) {
        ops.push({ op: 'remove', kind });
        continue;
      }
      if (old && /再?(?:大|小|高)一点|变成|变大|变小|换成|移到|挪到/.test(clause)) {
        const tint = clause.match(/([红橙金黄绿青蓝紫粉白黑])/);
        ops.push({
          op: 'update', target: old.id,
          size: /大|高/.test(clause) ? old.size * 1.4 : /小一点|变小/.test(clause) ? old.size * 0.7 : undefined,
          color: tint && COLORS[tint[1]], x: /左/.test(clause) ? 0.2 : /右/.test(clause) ? 0.8 : undefined,
        });
        continue;
      }
      const o = { op: 'add', kind };
      if (/左/.test(clause)) o.x = 0.2;
      else if (/右/.test(clause)) o.x = 0.8;
      else if (/中间|中央/.test(clause)) o.x = 0.5;
      if (/巨大|很大|大大/.test(clause)) o.size = 1.8;
      const c = clause.match(/([红橙金黄绿青蓝紫粉白黑])色/);
      if (c && !sky) o.color = COLORS[c[1]];
      ops.push(o);
    }
  }
  return sanitizeOps(ops);
}

/** Things the keyword reading heard but has no picture for. It stays silent when unsure. */
export function quickMissing(text) {
  return sanitizeNames([...text.matchAll(/[一两三几][只头匹辆架台座幅]([^，。,！!；;、和]+)/g)].flatMap(([, phrase]) => {
    const noun = phrase.split('的').at(-1).split(/[在从正]/)[0];
    return noun.length < 2 || noun.length > 6 || /[画山河海树桥船花云鸟屋边]$/.test(noun) || WORDS.some(([, re]) => re.test(phrase)) ? [] : [noun];
  }));
}

// Region codes steer brush direction: 0 sky, 1 mountain, 2 water, 3 land, 4 upright object, 5 light source.
const rng = (seed) => {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5;
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
  };
};

export function shade(hexColor, k) {
  const n = parseInt(hexColor.slice(1), 16);
  const f = (v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

const poly = (g, pts) => {
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.fill();
};
const ell = (g, x, y, rx, ry = rx, a = 0) => {
  g.beginPath();
  g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), a, 0, 7);
  g.fill();
};

/** Halos only tint the sky: they carry no region of their own, so sky strokes sweep straight through them. */
function halo(g, ink, x, y, r, css) {
  if (ink.solid || ink.region) return;
  const n = parseInt(css.slice(1), 16);
  const rgb = `${n >> 16},${(n >> 8) & 255},${n & 255}`;
  const h = g.createRadialGradient(x, y, 0, x, y, r);
  h.addColorStop(0, `rgba(${rgb},1)`);
  h.addColorStop(0.36, `rgba(${rgb},.85)`);
  // On a dark sky the outer ring leans turquoise; yellow over blue would turn to mud.
  h.addColorStop(0.62, ink.dark ? 'rgba(112,196,204,.55)' : `rgba(${rgb},.4)`);
  h.addColorStop(1, ink.dark ? 'rgba(80,150,220,0)' : `rgba(${rgb},0)`);
  g.fillStyle = h;
  ell(g, x, y, r);
}

export function starSpots(it, W, H) {
  const R = rng(it.id);
  return Array.from({ length: it.count }, () => [(0.04 + R() * 0.92) * W, (0.04 + R() * 0.42) * H, H * 0.1 * Math.min(1.3, it.size) * (0.17 + R() * 0.2)]);
}

/** `ink(css, region)` picks the fill, letting one drawing serve colour, region and silhouette passes. */
export function drawItem(g, it, W, H, ink) {
  const R = rng(it.id);
  const u = H * 0.1 * it.size;
  const X = it.x * W;
  const Y = it.y * H;
  // White peaks would shade to plain grey, so white rock is rendered in cool blue.
  const c = it.kind === 'mountain' && parseInt(it.color.slice(1, 3), 16) > 200 ? '#7f97cc' : it.color;
  const set = (k, region) => (g.fillStyle = ink(shade(c, k), region));
  const raw = (css, region) => (g.fillStyle = ink(css, region));
  const each = (spread, fn) => {
    for (let i = 0; i < it.count; i++) {
      const off = i ? (R() - 0.5) * spread : 0;
      fn(X + off * W, i, it.count > 1 && i ? 0.65 + R() * 0.5 : 1);
    }
  };
  switch (it.kind) {
    case 'sun':
      halo(g, ink, X, Y, u * 2.6, '#ffd65c');
      set(0.3, 5);
      ell(g, X, Y, u * 0.75);
      break;
    case 'moon':
      halo(g, ink, X, Y, u * 2.3, '#f3cf5e');
      set(0.45, 5);
      g.beginPath();
      g.arc(X, Y, u * 0.72, 0.6, 4.9);
      g.arc(X + u * 0.34, Y - u * 0.2, u * 0.56, 4.5, 1, true);
      g.fill();
      break;
    case 'star':
      for (const [x, y, r] of starSpots(it, W, H)) {
        halo(g, ink, x, y, r * 3.6, '#f5d76a');
        set(0.35, 5);
        ell(g, x, y, r);
      }
      break;
    case 'cloud':
      each(0.8, (x, i, k) => {
        const y = Y + (i ? (R() - 0.5) * H * 0.18 : 0);
        for (const [dx, dy, r, l] of [[-0.9, 0.12, 0.5, -0.12], [0.9, 0.12, 0.46, -0.12], [0, 0.16, 0.8, -0.1], [-0.35, -0.12, 0.6, 0.3], [0.42, -0.06, 0.52, 0.4]]) {
          set(l, 0);
          ell(g, x + dx * u * k, y + dy * u * k, r * u * k * 1.25, r * u * k * 0.62);
        }
      });
      break;
    case 'bird':
      for (let i = 0; i < it.count; i++) {
        const x = X + (i ? (R() - 0.5) * W * 0.34 : 0);
        const y = Y + (i ? (R() - 0.5) * H * 0.16 : 0);
        const s = u * (0.22 + R() * 0.16);
        set(0, 4);
        poly(g, [x, y, x - s, y - s * 0.62, x - s * 1.8, y - s * 0.15, x - s, y - s * 0.32, x, y + s * 0.3, x + s, y - s * 0.32, x + s * 1.8, y - s * 0.15, x + s, y - s * 0.62]);
      }
      break;
    case 'balloon':
      set(0, 4);
      ell(g, X, Y, u * 0.82, u * 0.95);
      set(0.55, 4);
      ell(g, X, Y, u * 0.46, u * 0.95);
      set(-0.12, 4);
      ell(g, X, Y, u * 0.16, u * 0.95);
      set(-0.1, 4);
      poly(g, [X - u * 0.5, Y + u * 0.72, X + u * 0.5, Y + u * 0.72, X + u * 0.17, Y + u * 1.25, X - u * 0.17, Y + u * 1.25]);
      raw('#6b4427', 4);
      g.fillRect(X - u * 0.2, Y + u * 1.32, u * 0.4, u * 0.3);
      break;
    case 'mountain': {
      const base = Math.max(Y, H * 0.635);
      const peaks = [[-0.36, 1.7, 0.25], [0.34, 2, 0.2], [0, 2.9, 0]];
      for (const [dx, h, l] of peaks) {
        const x = X + dx * W * it.size;
        const top = base - h * u;
        const w = h * u * 1.25;
        set(l, 1);
        poly(g, [x - w, base, x - w * 0.45, base - h * u * 0.52, x - w * 0.3, base - h * u * 0.62, x, top, x + w * 0.36, base - h * u * 0.58, x + w * 0.55, base - h * u * 0.5, x + w, base]);
        set(l - 0.3, 1);
        poly(g, [x, top, x + w * 0.36, base - h * u * 0.58, x + w * 0.55, base - h * u * 0.5, x + w, base, x + w * 0.12, base, x + w * 0.16, base - h * u * 0.45]);
        raw('#f7f4f0', 1);
        poly(g, [x, top, x - w * 0.19, base - h * u * 0.75, x - w * 0.07, base - h * u * 0.7, x + w * 0.03, base - h * u * 0.78, x + w * 0.13, base - h * u * 0.7, x + w * 0.21, base - h * u * 0.76]);
      }
      break;
    }
    case 'sea':
      for (let i = 0; i < 9; i++) {
        const y = H * (0.615 + i * 0.043);
        set(0.32 - i * 0.075, 2);
        g.fillRect(0, y, W, H - y);
      }
      for (let i = 0; i < 46; i++) {
        const k = R();
        set(0.45 + R() * 0.3, 2);
        ell(g, R() * W, H * (0.63 + k * 0.36), W * (0.012 + k * 0.03), H * 0.0035);
      }
      break;
    case 'field':
      for (let i = 0; i < 9; i++) {
        const y = H * (0.615 + i * 0.043);
        set(0.22 - i * 0.05 + (i % 2) * 0.09, 3);
        g.beginPath();
        g.moveTo(0, H);
        for (let k = 0; k <= 16; k++) g.lineTo((k / 16) * W, y + Math.sin(k * 0.7 + i * 1.9) * H * 0.012);
        g.lineTo(W, H);
        g.fill();
      }
      break;
    case 'river':
      for (const [w, l] of [[1.15, -0.2], [1, 0], [0.45, 0.35]]) {
        set(l, 2);
        g.beginPath();
        const side = (s) => Array.from({ length: 21 }, (_, i) => {
          const k = i / 20;
          return [X + Math.sin(k * 5) * W * 0.13 * k + s * w * W * (0.012 + 0.15 * k * k) * it.size, H * (0.617 + k * 0.39)];
        });
        [...side(-1), ...side(1).reverse()].forEach(([x, y]) => g.lineTo(x, y));
        g.fill();
      }
      break;
    case 'tree':
      each(0.75, (x, i, k) => {
        const s = u * 1.5 * k;
        raw('#5a3b26', 4);
        poly(g, [x - s * 0.12, Y, x + s * 0.12, Y, x + s * 0.06, Y - s, x - s * 0.06, Y - s]);
        for (const [dx, dy, r, l] of [[-0.42, 0.95, 0.44, -0.3], [0.42, 0.98, 0.42, -0.25], [0, 1.1, 0.55, -0.1], [-0.2, 1.45, 0.44, 0.08], [0.24, 1.42, 0.38, 0.22]]) {
          set(l, 4);
          ell(g, x + dx * s, Y - dy * s, r * s);
        }
      });
      break;
    case 'cypress':
      each(0.6, (x, i, k) => {
        const h = u * 5.4 * k;
        for (const [w, l, d] of [[0.17, -0.25, 0], [0.11, 0.05, -0.03], [0.045, 0.12, 0.02]]) {
          set(l, 4);
          g.beginPath();
          g.moveTo(x, Y - h);
          g.bezierCurveTo(x + h * w * 0.6, Y - h * 0.7, x + h * (w + d), Y - h * 0.35, x + h * w * 0.7, Y);
          g.lineTo(x - h * w * 0.7, Y);
          g.bezierCurveTo(x - h * (w - d), Y - h * 0.4, x - h * w * 0.3, Y - h * 0.65, x, Y - h);
          g.fill();
        }
      });
      break;
    case 'flower':
      for (let i = 0; i < it.count; i++) {
        const x = (i ? (X / W + (R() - 0.5) * 1.05) : X / W) * W;
        const k = R();
        const y = Y - H * 0.09 + k * H * 0.17;
        const r = u * (0.12 + k * 0.15);
        raw('#3e7040', 4);
        g.fillRect(x - r * 0.12, y, r * 0.25, r * 2.6);
        set(R() * 0.4 - 0.1, 4);
        for (let p = 0; p < 6; p++) ell(g, x + Math.cos(p * 1.047) * r * 0.7, y + Math.sin(p * 1.047) * r * 0.7, r * 0.5);
        raw('#7a4a1c', 4);
        ell(g, x, y, r * 0.42);
      }
      break;
    case 'house':
      each(0.36, (x, i, k) => {
        const s = u * k;
        set(0, 4);
        g.fillRect(x - s * 0.8, Y - s * 0.95, s * 1.6, s * 0.95);
        set(-0.25, 4);
        g.fillRect(x + s * 0.28, Y - s * 0.95, s * 0.52, s * 0.95);
        raw('#a8432f', 4);
        poly(g, [x - s, Y - s * 0.9, x - s * 0.5, Y - s * 1.65, x + s * 0.6, Y - s * 1.65, x + s, Y - s * 0.9]);
        raw('#ffd257', 4);
        g.fillRect(x - s * 0.6, Y - s * 0.7, s * 0.3, s * 0.32);
        g.fillRect(x + s * 0.4, Y - s * 0.7, s * 0.26, s * 0.32);
        raw('#5a3522', 4);
        g.fillRect(x - s * 0.14, Y - s * 0.58, s * 0.3, s * 0.58);
      });
      break;
    case 'windmill':
      set(0, 4);
      poly(g, [X - u * 0.55, Y, X + u * 0.55, Y, X + u * 0.32, Y - u * 1.8, X - u * 0.32, Y - u * 1.8]);
      set(-0.25, 4);
      poly(g, [X + u * 0.1, Y, X + u * 0.55, Y, X + u * 0.32, Y - u * 1.8, X + u * 0.1, Y - u * 1.8]);
      raw('#7c3b2a', 4);
      poly(g, [X - u * 0.42, Y - u * 1.75, X, Y - u * 2.35, X + u * 0.42, Y - u * 1.75]);
      for (let i = 0; i < 4; i++) {
        g.save();
        g.translate(X, Y - u * 1.85);
        g.rotate(i * Math.PI / 2 + 0.45);
        raw('#3b2a22', 4);
        g.fillRect(-u * 0.05, -u * 1.5, u * 0.1, u * 1.5);
        raw('#f2e6cf', 4);
        g.fillRect(u * 0.05, -u * 1.5, u * 0.3, u * 1.15);
        g.restore();
      }
      break;
    case 'lighthouse':
      if (!ink.solid && !ink.region) {
        g.globalAlpha = 0.35;
        raw('#ffe08a', 0);
        poly(g, [X, Y - u * 2.75, X - u * 6, Y - u * 3.7, X - u * 6, Y - u * 2.1]);
        g.globalAlpha = 1;
      }
      raw('#5d564f', 3);
      ell(g, X, Y + u * 0.08, u * 1.3, u * 0.35);
      for (let i = 0; i < 5; i++) {
        const w = (k) => u * (0.46 - k * 0.04);
        i % 2 ? raw('#c8402f', 4) : set(0, 4);
        poly(g, [X - w(i), Y - i * u * 0.5, X + w(i), Y - i * u * 0.5, X + w(i + 1), Y - (i + 1) * u * 0.5, X - w(i + 1), Y - (i + 1) * u * 0.5]);
      }
      raw('#ffdf6b', 5);
      g.fillRect(X - u * 0.2, Y - u * 2.92, u * 0.4, u * 0.42);
      raw('#8f2d22', 4);
      poly(g, [X - u * 0.34, Y - u * 2.9, X, Y - u * 3.3, X + u * 0.34, Y - u * 2.9]);
      break;
    case 'boat':
      each(0.6, (x, i, k) => {
        const s = u * k;
        raw('#f7efdf', 4);
        poly(g, [x + s * 0.04, Y - s * 2, x + s * 0.95, Y - s * 0.45, x + s * 0.04, Y - s * 0.45]);
        raw('#dfcfae', 4);
        poly(g, [x - s * 0.06, Y - s * 1.75, x - s * 0.72, Y - s * 0.45, x - s * 0.06, Y - s * 0.45]);
        set(0, 4);
        poly(g, [x - s * 1.05, Y - s * 0.34, x + s * 1.15, Y - s * 0.34, x + s * 0.72, Y + s * 0.12, x - s * 0.7, Y + s * 0.12]);
        set(-0.35, 2);
        ell(g, x, Y + s * 0.2, s * 0.9, s * 0.09);
      });
      break;
    case 'bridge':
      set(0, 4);
      g.beginPath();
      g.ellipse(X, Y, u * 2.3, u * 0.95, 0, Math.PI, 0);
      g.ellipse(X, Y, u * 1.75, u * 0.55, 0, 0, Math.PI, true);
      g.fill();
      set(0.35, 4);
      for (let i = -4; i <= 4; i++) g.fillRect(X + i * u * 0.45, Y - u * (1.28 - i * i * 0.045), u * 0.08, u * 0.42);
      break;
    case 'person':
      each(0.4, (x, i, k) => {
        const s = u * k * 1.1;
        set(0, 4);
        poly(g, [x - s * 0.13, Y - s * 0.98, x + s * 0.13, Y - s * 0.98, x + s * 0.36, Y - s * 0.12, x - s * 0.36, Y - s * 0.12]);
        raw('#3a2a24', 4);
        g.fillRect(x - s * 0.12, Y - s * 0.14, s * 0.08, s * 0.16);
        g.fillRect(x + s * 0.05, Y - s * 0.14, s * 0.08, s * 0.16);
        raw('#f0c9a6', 4);
        ell(g, x, Y - s * 1.12, s * 0.14);
        raw('#e8c65a', 4);
        ell(g, x, Y - s * 1.22, s * 0.28, s * 0.07);
        ell(g, x, Y - s * 1.27, s * 0.14, s * 0.1);
      });
      break;
    case 'whale':
      set(0, 4);
      g.beginPath();
      g.moveTo(X - u * 1.9, Y);
      g.bezierCurveTo(X - u * 1.8, Y - u * 1.3, X + u * 0.6, Y - u * 1.3, X + u * 1.5, Y - u * 0.3);
      g.quadraticCurveTo(X + u * 1.9, Y - u * 0.4, X + u * 2, Y - u * 1.05);
      g.quadraticCurveTo(X + u * 2.5, Y - u * 0.75, X + u * 2.1, Y);
      g.fill();
      set(0.6, 4);
      ell(g, X - u * 0.9, Y - u * 0.12, u * 0.8, u * 0.14);
      raw('#eaf6ff', 0);
      for (let i = -3; i <= 3; i++) ell(g, X - u * 0.7 + i * u * 0.16, Y - u * (1.75 - i * i * 0.08), u * 0.08, u * 0.24, i * 0.25);
      break;
  }
}

const ORDER = ['star', 'sun', 'moon', 'cloud', 'mountain', 'sea', 'field', 'river'];
const rank = (i) => (ORDER.includes(i.kind) ? ORDER.indexOf(i.kind) : 20 + i.y);

export function drawScene(g, scene, W, H, region = false) {
  g.globalAlpha = 1;
  if (region) {
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
  } else {
    const sky = g.createLinearGradient(0, 0, 0, H * 0.66);
    sky.addColorStop(0, scene.sky[0]);
    sky.addColorStop(1, scene.sky[1]);
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
  }
  const hasGround = scene.items.some((i) => i.kind === 'sea' || i.kind === 'field');
  const items = [...scene.items];
  if (!hasGround && items.some((i) => rank(i) >= 7 || i.kind === 'mountain')) items.push({ id: 'ground', kind: 'field', x: 0.5, y: 0.62, size: 1, count: 1, color: '#7f9a56' });
  items.sort((a, b) => rank(a) - rank(b));
  const ink = region ? (_, r = 0) => `rgb(${r * 40},0,0)` : (css) => css;
  ink.region = region;
  ink.dark = parseInt(scene.sky[0].slice(1, 3), 16) + parseInt(scene.sky[0].slice(3, 5), 16) < 190;
  for (const it of items) {
    drawItem(g, it, W, H, ink);
    g.globalAlpha = 1;
  }
}
