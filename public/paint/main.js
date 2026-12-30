import { mountHud } from '../shared/hud.js';
import { STYLES, applyOps, blank, quickMissing, quickOps } from './scene.js';
import { Painter } from './painter.js';

const $ = (id) => document.getElementById(id);
const painter = new Painter($('art'));
const chalk = $('chalk').getContext('2d');
let scene = blank();
const past = [];

function fit() {
  $('chalk').width = innerWidth;
  $('chalk').height = innerHeight;
}
fit();
addEventListener('resize', () => {
  fit();
  painter.resize();
});

function chip(label, op, pressed) {
  const b = document.createElement('button');
  b.textContent = label;
  b.setAttribute('aria-pressed', pressed);
  b.onclick = () => commit([op]);
  return b;
}

/** Brushes the model made up for other painters; the newest few stay in the style bar. */
const brushes = [];
const EXTRA = 3;

function show(next) {
  scene = next;
  painter.setScene(scene);
  if (scene.brush && !brushes.some((b) => b.label === scene.brush.label)) {
    brushes.push(scene.brush);
    if (brushes.length > EXTRA) brushes.shift();
  }
  $('styles').replaceChildren(
    ...Object.entries(STYLES).map(([style, s]) => chip(s.label, { op: 'style', style }, scene.style === style)),
    ...brushes.map((brush) => chip(brush.label, { op: 'style', brush }, scene.brush?.label === brush.label)),
  );
}

function commit(ops) {
  if (!ops.length) return;
  // Naming a painter again brings back the same brush rather than a slightly different one.
  ops = ops.map((o) => (o.brush ? { ...o, brush: brushes.find((b) => b.label === o.brush.label) ?? o.brush } : o));
  past.push(scene);
  if (past.length > 30) past.shift();
  show(applyOps(scene, ops));
}

function status(text) {
  $('busy').textContent = text;
  $('busy').classList.toggle('on', Boolean(text));
}

let noteTimer;
function note(text) {
  clearTimeout(noteTimer);
  if (text) $('note').textContent = text;
  $('note').classList.toggle('on', Boolean(text));
  if (text) noteTimer = setTimeout(note, 7000);
}

function explain(ops, missing, offline) {
  const brush = ops.find((o) => o.brush)?.brush;
  const lines = [];
  if (brush) lines.push(`${brush.label}：只模仿笔触和颜色${brush.lacks ? `，画不出${brush.lacks}` : ''}`);
  if (missing.length) lines.push(`还不会画${missing.join('、')}`);
  if (!ops.length && !missing.length) lines.push(offline ? '现在没有连上模型，只会左上角的四种风格' : '没听出要改什么');
  note(lines.join('。'));
}

let live = true;
// Edits are applied in spoken order: "再大一点" needs the result of the sentence before it.
let chain = Promise.resolve();
let waiting = 0;

async function edit(text) {
  note('');
  if (/^(撤销|撤回|上一步|退回)/.test(text)) {
    if (past.length) show(past.pop());
    return;
  }
  if (/保存|存下来/.test(text)) {
    const a = document.createElement('a');
    a.href = $('art').toDataURL('image/png');
    a.download = '说画.png';
    a.click();
    return;
  }
  let ops;
  let missing;
  if (live) {
    try {
      const res = await fetch('/api/paint', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, scene: scene.items }) });
      if (!res.ok) throw new Error(res.status);
      ({ ops, missing } = await res.json());
    } catch (e) {
      console.warn('paint planner unavailable, using keywords', e);
    }
  }
  const offline = !ops && /风格|画风|画法/.test(text);
  ops ??= quickOps(text, scene.items);
  missing ??= quickMissing(text);
  commit(ops);
  explain(ops, missing, offline);
}

const voice = await mountHud({
  placeholder: '描述一幅画，比如“夜晚的海边有一座灯塔”',
  demo: [
    { text: '画一片深蓝色的星空，右上角挂着一轮弯弯的月亮', gap: 3200 },
    { text: '远处有连绵的雪山，山脚下是金色的麦田', gap: 3200 },
    { text: '左边种一棵高高的柏树，再加一座亮着灯的小村庄', gap: 3400 },
    { text: '月亮再大一点，天空飞过一只红色的热气球', gap: 3400 },
    { text: '换成莫奈的风格，天空变成黄昏的粉紫色', gap: 4200 },
  ],
  demoOptions: { before: (i) => i === 0 && show({ ...blank(), items: [] }) },
});
live = voice.live;

let preview = '';
voice.on('partial', ({ text }) => {
  const ops = quickOps(text, scene.items).filter((o) => o.op === 'add');
  const key = JSON.stringify(ops);
  if (key === preview) return;
  preview = key;
  const seen = scene.items.length;
  painter.chalk(chalk, applyOps({ ...scene, seq: scene.seq }, ops).items.slice(seen));
});
voice.on('final', ({ text }) => {
  if (!text.trim()) return;
  waiting++;
  status('正在调色…');
  chain = chain.then(() => edit(text)).finally(() => {
    waiting--;
    preview = '';
    chalk.clearRect(0, 0, innerWidth, innerHeight);
    if (!waiting) status('');
  });
});

show(applyOps({ ...blank(), sky: ['#1c3f86', '#f0c987'] }, [
  { op: 'add', kind: 'sun', x: 0.68, y: 0.42 }, { op: 'add', kind: 'cloud' }, { op: 'add', kind: 'sea' }, { op: 'add', kind: 'boat', x: 0.36, size: 1.3 },
]));
let last = performance.now();
requestAnimationFrame(function loop(now) {
  painter.update(Math.min(0.05, (now - last) / 1000));
  last = now;
  requestAnimationFrame(loop);
});
window.__demo = { get scene() { return scene; }, painter };
