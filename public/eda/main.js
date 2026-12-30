import { mountHud } from '../shared/hud.js';
import { Sentences, bestBlock, blocks, citations, command, isEcho, speakable } from './logic.js';
import { Speaker } from './speaker.js';
import { Die } from './die.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};
const die = new Die($('die'));
const STATE = { idle: '点亮麦克风，之后全程不用动手', listen: '在听', think: '正在翻手册', speak: '在回答，说“停”可以打断', pause: '停下了，说“继续”接着讲', sleep: '休息中，说“你好手册”叫醒我' };

let mode = 'idle';
let turn = null;
let sources = [];
let open = 0;
let pinned = false;
let history = [];
const stats = { asked: 0, answered: 0, spoken: 0, commands: [], firstVoiceMs: [] };

function set(m) {
  mode = m;
  die.mode = m === 'pause' ? 'idle' : m;
  $('state').textContent = STATE[m];
}

const speaker = new Speaker({
  voice: 'zh-CN-XiaoxiaoNeural',
  onStart(item) {
    if (!turn) return;
    if (!stats.spoken++ || !turn.voiced) {
      turn.voiced = true;
      stats.firstVoiceMs.push(Math.round(performance.now() - turn.at));
    }
    set('speak');
    turn.said = item.say;
    $('answer').querySelectorAll('.now').forEach((n) => n.classList.remove('now'));
    item.node?.classList.add('now');
    item.node?.scrollIntoView({ block: 'nearest' });
    // The manual follows the voice: open the page being cited and mark the passage.
    const [n] = item.cites;
    if (n && !pinned) show(n, item.raw);
  },
  onIdle() {
    $('answer').querySelectorAll('.now').forEach((n) => n.classList.remove('now'));
    if (!turn || turn.done) settle();
    else set('think');
  },
});
const settle = () => set(voice.state === 'idle' ? 'idle' : 'listen');

/** Text only: identifiers in backticks and [n] citations are the sole markup recognised. */
function rich(node, text, cites = true) {
  for (const part of text.replace(/\*\*/g, '').split(/(`[^`]+`|\[\d+\])/)) {
    const c = part.match(/^\[(\d+)\]$/);
    if (c && cites) {
      if (+c[1] > sources.length || +c[1] < 1) continue;
      const b = el('button', 'cite', `[${c[1]}]`);
      b.setAttribute('aria-label', `查看出处 ${c[1]}`);
      b.onclick = () => ((pinned = true), show(+c[1], text));
      node.append(b);
    } else if (/^`.+`$/.test(part)) node.append(el('b', 'id', part.slice(1, -1)));
    else node.append(part);
  }
  return node;
}

function sheet(s, evidence) {
  const box = $('sheet');
  box.replaceChildren();
  box.append(el('h2', '', s.heading), el('p', '', s.manual === s.heading ? 'OpenROAD 官方手册' : s.manual));
  const list = blocks(s.text);
  const hit = evidence ? bestBlock(list, evidence, turn?.keywords) : -1;
  let mark;
  list.forEach((b, i) => {
    let n;
    if (b.kind === 'code') n = el('pre', '', b.text);
    else if (b.kind === 'row') {
      n = el('div', b.cells.length > 2 ? 'row wide' : 'row');
      for (const c of b.cells) n.append(code(el('span'), c));
    } else n = code(el(b.kind), b.text);
    if (i === hit) (mark = n).classList.add('hit');
    box.append(n);
  });
  const src = el('a', '', '在 GitHub 查看原文');
  src.href = s.url;
  src.target = '_blank';
  src.rel = 'noreferrer';
  const credit = el('p', '', '');
  credit.append(src, '　OpenROAD Project，BSD-3-Clause');
  box.append(credit);
  box.scrollTop = mark ? mark.offsetTop - box.offsetTop - box.clientHeight * 0.3 : 0;
}
function code(node, text) {
  const plain = text.replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/<\/?[a-z][^>]*>/gi, '');
  for (const part of plain.split(/(`[^`]+`)/)) node.append(/^`.+`$/.test(part) ? el('code', '', part.slice(1, -1)) : part);
  return node;
}

const cache = new Map();
const load = (id) => {
  if (!cache.has(id)) cache.set(id, fetch(`/api/eda/section?id=${encodeURIComponent(id)}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error('missing')))));
  return cache.get(id);
};
async function show(n, evidence) {
  const s = sources[n - 1];
  if (!s) return;
  open = n;
  [...$('tabs').children].forEach((t, i) => t.setAttribute('aria-selected', i === n - 1));
  $('tabs').children[n - 1].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const data = await load(s.id).catch(() => null);
  if (data && open === n && sources[n - 1] === s) sheet(data, evidence);
}
function tabs() {
  $('tabs').replaceChildren(...sources.map((s) => {
    const b = el('button');
    b.role = 'tab';
    b.append(el('b', '', String(s.n)), s.heading);
    b.title = `${s.manual} › ${s.heading}`;
    b.onclick = () => ((pinned = true), show(s.n, turn?.text));
    return b;
  }));
}

async function ask(question) {
  turn?.abort.abort();
  speaker.clear();
  const t = (turn = { abort: new AbortController(), at: performance.now(), text: '', keywords: '', done: false });
  stats.asked++;
  pinned = false;
  $('question').textContent = question;
  $('question').className = '';
  $('answer').replaceChildren();
  set('think');
  const cut = new Sentences();
  let para = null;
  const tail = el('span', 'tail');
  const put = (seg) => {
    if (seg.kind === 'code') {
      $('answer').append(el('pre', '', seg.text));
      para = null;
      return;
    }
    const item = /^[-*•]\s+/.test(seg.text);
    if (item) para = null;
    if (!para) $('answer').append((para = el('p', item ? 'item' : '')));
    const node = rich(el('span'), seg.text.replace(/^[-*•]\s+/, ''));
    para.append(node);
    if (seg.br) para = null;
    const say = speakable(seg.text);
    if (say) speaker.add({ say, raw: seg.text, node, cites: citations(seg.text, sources.length) });
  };
  try {
    const res = await fetch('/api/eda/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question, history }), signal: t.abort.signal });
    if (!res.ok) throw new Error('问答服务暂时不可用');
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done || turn !== t) break;
      const lines = (buf += value).split('\n');
      buf = lines.pop();
      for (const m of lines.filter(Boolean).map((l) => JSON.parse(l))) {
        if (m.type === 'plan') {
          t.keywords = m.keywords;
          t.question = m.question;
          $('question').textContent = m.question;
        } else if (m.type === 'sources') {
          sources = m.sources;
          tabs();
          if (sources.length) show(1, t.keywords);
          else $('sheet').replaceChildren(el('p', '', '手册里没有相关章节。'));
        } else if (m.type === 'text') {
          t.text += m.delta;
          tail.remove();
          cut.push(m.delta).forEach(put);
          tail.textContent = cut.pending.trimStart().replace(/^[-*•]\s+/, '');
          (para ?? $('answer')).append(tail);
        } else if (m.type === 'error') throw new Error(m.message);
      }
    }
    if (turn !== t) return;
    tail.remove();
    cut.end().forEach(put);
    history = [...history, { q: t.question || question, a: t.text }].slice(-3);
    stats.answered++;
  } catch (e) {
    if (turn !== t || t.abort.signal.aborted) return;
    $('answer').append(el('p', '', e.message));
  }
  t.done = true;
  if (!speaker.busy && !speaker.queue.length && !speaker.paused) settle();
}

function run(c) {
  stats.commands.push(c.name);
  if (c.name === 'stop') {
    if (speaker.busy || speaker.queue.length) {
      speaker.pause();
      set('pause');
    } else if (turn && !turn.done) {
      turn.abort.abort();
      turn.done = true;
      settle();
    }
  } else if (c.name === 'resume') speaker.resume();
  else if (c.name === 'again' && turn) {
    speaker.clear();
    for (const node of $('answer').querySelectorAll('p > span')) {
      const raw = node.textContent;
      const say = speakable(raw);
      if (say) speaker.add({ say, raw, node, cites: citations(raw, sources.length) });
    }
  } else if (c.name === 'open' || c.name === 'next' || c.name === 'prev') {
    const n = c.name === 'open' ? c.n : open + (c.name === 'next' ? 1 : -1);
    pinned = true;
    show(Math.max(1, Math.min(sources.length, n)), turn?.text);
  } else if (c.name === 'down' || c.name === 'up') $('sheet').scrollBy({ top: (c.name === 'down' ? 0.75 : -0.75) * $('sheet').clientHeight, behavior: 'smooth' });
  else if (c.name === 'fresh') {
    history = [];
    turn?.abort.abort();
    turn = null;
    speaker.clear();
    intro();
    settle();
  } else if (c.name === 'sleep') {
    turn?.abort.abort();
    if (turn) turn.done = true;
    speaker.clear();
    set('sleep');
  } else if (c.name === 'wake') settle();
}

function intro() {
  $('question').className = '';
  $('question').textContent = '手别离开键盘和探针，直接问';
  const ul = el('ul');
  for (const q of ['全局布局的密度参数怎么设？', '时钟树综合之后，怎么修建立时间违例？', '电源网络的压降在哪里分析？']) {
    const li = el('li');
    li.append(el('q', '', q));
    ul.append(li);
  }
  $('answer').replaceChildren(ul, el('p', 'tail', '听完可以接着追问，也可以说停、继续、再说一遍、打开第二条、往下翻、休息一下。'));
}

const LINES = [
  { text: '全局布局的密度参数应该怎么设置？', voice: 'zh-CN-YunyangNeural' },
  { text: '停一下。', voice: 'zh-CN-YunyangNeural', gap: 1600 },
  { text: '打开第二条。', voice: 'zh-CN-YunyangNeural', gap: 2200 },
  { text: '做完 CTS 之后，怎么用 repair timing 修 setup 违例？', voice: 'zh-CN-YunyangNeural' },
];
const until = (ok, ms) => new Promise((resolve) => {
  const end = performance.now() + ms;
  const id = setInterval(() => (ok() || performance.now() > end) && (clearInterval(id), resolve()), 80);
});
const spokenOut = () => turn?.done && !speaker.busy && !speaker.queue.length;
const voice = await mountHud({
  placeholder: '直接开口问 OpenROAD 手册',
  demo: LINES,
  demoOptions: {
    async before(i) {
      // Interrupt the first answer in the middle of its second sentence, as a person would.
      if (i === 1) {
        const from = stats.spoken;
        await until(() => stats.spoken >= from + 2 || spokenOut(), 25_000);
        await new Promise((r) => setTimeout(r, 900));
      }
    },
  },
});

voice.on('partial', ({ text }) => {
  if (mode === 'sleep') return;
  const c = command(text);
  if (c?.name === 'stop' && (mode === 'speak' || mode === 'think')) return run(c);
  if (mode === 'listen' || mode === 'pause') {
    $('question').textContent = text;
    $('question').className = 'live';
  }
});
voice.on('final', ({ text }) => {
  const c = command(text);
  if (mode === 'sleep') return c?.name === 'wake' && run(c);
  // The partial may already have stopped the voice; stopping twice is harmless.
  if (c) {
    if (turn) $('question').textContent = turn.question ?? $('question').textContent;
    $('question').className = '';
    return run(c);
  }
  if (speaker.busy && isEcho(text, turn?.said ?? '')) return;
  if (text.replace(/[^\p{L}\p{N}]/gu, '').length < 4) return;
  ask(text);
});
voice.on('state', ({ value }) => {
  if (value === 'listening' || value === 'demo') set('listen');
  if (value === 'idle' && !speaker.busy && (!turn || turn.done)) set('idle');
});
let mic = 0;
voice.on('level', ({ value }) => (mic = value));

set('idle');
intro();
sources = [];
load('gpl-0').then((s) => sheet(s), () => {});

let last = performance.now();
requestAnimationFrame(function loop(now) {
  die.level = mode === 'speak' ? speaker.meter() : mic;
  die.draw(Math.min(0.05, (now - last) / 1000));
  last = now;
  requestAnimationFrame(loop);
});
window.__demo = { stats, speaker, get mode() { return mode; }, get sources() { return sources; }, get turn() { return turn; }, get open() { return open; } };
