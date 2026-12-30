import { mountHud } from '../shared/hud.js';
import { Sentences, chapterIn, citations, command, isEcho, isFiller, speakable } from './logic.js';
import { Panel, el } from './panel.js';
import { Speaker } from './speaker.js';
import { Die } from './die.js';

const $ = (id) => document.getElementById(id);
const die = new Die($('die'));
const STATE = { idle: '点亮麦克风，之后全程不用动手', listen: '在听', think: '正在翻手册', speak: '在回答，说“停”可以打断', pause: '停下了，说“继续”接着讲', sleep: '休息中，说“你好手册”叫醒我' };

const TITLE = '手别离开键盘和探针，直接问';
const VOICE = 'zh-CN-XiaoxiaoNeural';

let mode = 'idle';
let turn = null;
let note = null; // a short reply or a guide to the directory, shown in place of the answer
let pending = null; // the utterance whose intent is still being worked out
let held = false; // the answer was paused by an utterance, not by the user's wish
let flash = '';
let pinned = false;
let history = [];
const stats = { asked: 0, answered: 0, spoken: 0, commands: [], firstVoiceMs: [], intentMs: [] };

function set(m, text = STATE[m]) {
  mode = m;
  die.mode = m === 'pause' ? 'idle' : m;
  $('state').textContent = flash || text;
}
const settle = () => set(voice.state === 'idle' ? 'idle' : 'listen');
/** Shows the state that follows from what is going on right now. */
function calm() {
  if (pending) return;
  if (speaker.busy || aside.busy) set('speak');
  else if (speaker.paused && speaker.held) set('pause');
  else if (turn && !turn.done) set('think');
  else settle();
}
function title() {
  $('question').className = pending ? 'live' : '';
  $('question').textContent = pending?.text ?? note?.title ?? turn?.question ?? TITLE;
}
/** A remark in the status line, for when the answer goes on and must stay on screen. */
function remark(text) {
  flash = text;
  setTimeout(() => flash === text && ((flash = ''), set(mode)), 4000);
}

const speaker = new Speaker({
  voice: VOICE,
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
    if (n && !pinned) panel.go({ kind: 'source', n }, item.raw, turn.keywords);
  },
  onIdle() {
    $('answer').querySelectorAll('.now').forEach((n) => n.classList.remove('now'));
    calm();
  },
});
// A second voice for remarks about the directory, so that a paused answer keeps its place.
const aside = new Speaker({ voice: VOICE, onStart: calm, onIdle: () => ((asideEnd = performance.now()), calm()) });
let asideEnd = -Infinity;
let asideSaid = '';
function tell(say) {
  aside.clear();
  aside.add({ say: (asideSaid = say) });
}
const spoken = () => (aside.busy || performance.now() - asideEnd < 1500 ? asideSaid : speaker.busy ? turn?.said ?? '' : '');

const panel = new Panel({ tabs: $('tabs'), sheet: $('sheet'), onPick: (view) => turnTo(view) });

/** Text only: identifiers in backticks and [n] citations are the sole markup recognised. */
function rich(node, text, cites = true) {
  for (const part of text.replace(/\*\*/g, '').split(/(`[^`]+`|\[\d+\])/)) {
    const c = part.match(/^\[(\d+)\]$/);
    if (c && cites) {
      if (+c[1] > panel.sources.length || +c[1] < 1) continue;
      const b = el('button', 'cite', `[${c[1]}]`);
      b.setAttribute('aria-label', `查看出处 ${c[1]}`);
      b.onclick = () => turnTo({ kind: 'source', n: +c[1] }, false, text);
      node.append(b);
    } else if (/^`.+`$/.test(part)) node.append(el('b', 'id', part.slice(1, -1)));
    else node.append(part);
  }
  return node;
}

/** Opens a page of the manual. Asked for aloud, the left column explains what can be said next. */
function turnTo(view, aloud = false, evidence = turn?.text) {
  pinned = true;
  if (view.kind === 'source') {
    panel.go(view, evidence, turn?.keywords);
    closeNote();
  } else {
    panel.go(view);
    if (aloud || note || !turn) guide(view, aloud);
  }
  if (aloud && matchMedia('(max-width: 860px)').matches) $('sheet').parentElement.scrollIntoView({ block: 'end', behavior: 'smooth' });
}

function guide(view, aloud) {
  const c = panel.chapter(view.chapter);
  if (view.kind === 'toc') {
    const say = `手册一共 ${panel.chapters.length} 章，说打开第几章就能翻开。`;
    openNote({ title: '手册目录', text: `一共 ${panel.chapters.length} 章，按芯片设计的流程排好了。`, tips: ['打开第十七章', '看看布线那部分', '跳到时钟树综合'], say }, aloud);
  } else if (view.kind === 'chapter') {
    const say = `第 ${c.n} 章，${c.name}，有 ${c.entries.length} 节。`;
    openNote({ title: `第 ${c.n} 章　${c.name}`, text: `这一章有 ${c.entries.length} 节。`, tips: [`打开第${c.entries.length > 2 ? '三' : '一'}节`, '下一章', '回到目录'], say }, aloud);
  } else openNote({ title: `第 ${c.n} 章　${c.name}`, text: `翻到第 ${view.n} 节。看不懂的地方可以直接问。`, tips: ['往下翻', '下一节', '返回'] });
}
function openNote(n, aloud) {
  note = n;
  const kept = [el('p', '', n.text)];
  if (n.tips) {
    const ul = el('ul');
    for (const t of n.tips) ul.append(quote(t));
    kept.push(ul);
  }
  if (speaker.paused && (speaker.held || (turn && !turn.done))) kept.push(el('p', 'tail', '刚才的回答还留着，说“继续”接着听。'));
  $('note').replaceChildren(...kept);
  $('note').hidden = false;
  $('answer').hidden = true;
  title();
  if (aloud && n.say) tell(n.say);
}
function closeNote() {
  note = null;
  $('note').hidden = true;
  $('answer').hidden = false;
  title();
}
function quote(text) {
  const li = el('li');
  li.append(el('q', '', text));
  return li;
}

/** Holds the answer while somebody is talking. `held` remembers that it may go on by itself. */
function hold() {
  aside.clear();
  if (speaker.paused || !(speaker.held || (turn && !turn.done))) return;
  speaker.pause();
  held = true;
}
function goOn() {
  if (speaker.held || (turn && !turn.done)) closeNote();
  speaker.resume();
}

/** Speaks and shows a short reply; an interrupted answer simply goes on with the reply in the status line. */
function reply(heard, text, aloud = true) {
  if (held || speaker.busy) remark(text);
  else openNote({ title: heard, text, say: text }, aloud);
}

function begin(plan, abort, at) {
  turn?.abort.abort();
  speaker.clear();
  held = false;
  pinned = false;
  turn = { abort, at, question: plan.question.replace(/`/g, ''), keywords: plan.keywords, text: '', done: false };
  stats.asked++;
  $('answer').replaceChildren();
  closeNote();
  set('think');
  return turn;
}

/** Everything that is not an instant command: the model decides what was meant, then answers if it was a question. */
async function hear(text) {
  pending?.abort.abort();
  const at = performance.now();
  const abort = new AbortController();
  const talking = held || (!speaker.paused && speaker.held);
  const context = { ...panel.view, panel: panel.view.kind, voice: talking ? 'speaking' : speaker.held ? 'paused' : 'none', sources: panel.sources.map((s) => s.id) };
  hold();
  pending = { abort, text };
  title();
  set('think', '正在理解');
  let t = null;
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
    if (say) speaker.add({ say, raw: seg.text, node, cites: citations(seg.text, panel.sources.length) });
  };
  try {
    const res = await fetch('/api/eda/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question: text, history, context }), signal: abort.signal });
    if (!res.ok) throw new Error('问答服务暂时不可用');
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done || abort.signal.aborted) break;
      const lines = (buf += value).split('\n');
      buf = lines.pop();
      for (const m of lines.filter(Boolean).map((l) => JSON.parse(l))) {
        if (m.type === 'intent') {
          stats.intentMs.push(Math.round(performance.now() - at));
          pending = null;
          if (m.intent !== 'question') return run({ name: m.intent, chapter: chapterIn(text) ?? m.chapter, n: m.n }, text);
          t = begin(m, abort, at);
        } else if (m.type === 'sources') {
          panel.sources = m.sources;
          // Somebody who opened the directory while waiting keeps it.
          if (pinned && panel.view.kind !== 'source') panel.go(panel.view);
          else if (m.sources.length) panel.go({ kind: 'source', n: 1 }, t.keywords, t.keywords);
          else panel.go({ kind: 'toc' });
        } else if (m.type === 'text') {
          t.text += m.delta;
          tail.remove();
          cut.push(m.delta).forEach(put);
          tail.textContent = cut.pending.trimStart().replace(/^[-*•]\s+/, '');
          (para ?? $('answer')).append(tail);
        } else if (m.type === 'error') throw new Error(m.message);
      }
    }
    if (abort.signal.aborted) return;
    if (!t) throw new Error('问答服务暂时不可用');
    tail.remove();
    cut.end().forEach(put);
    history = [...history, { q: t.question, a: t.text }].slice(-3);
    stats.answered++;
  } catch (e) {
    if (abort.signal.aborted) return;
    if (!t) {
      pending = null;
      const message = e instanceof TypeError ? '问答服务暂时不可用' : e.message;
      reply(text, message, false);
      release();
      return calm();
    }
    $('answer').append(el('p', '', e.message));
  }
  t.done = true;
  calm();
}
function release() {
  if (held) goOn();
  held = false;
}

const HINT = '可以直接问芯片设计的问题，或者说“手册目录”。';
const REPLIES = { smalltalk: `我在。${HINT}`, offtopic: `这个手册里没有，我只懂 OpenROAD 手册。${HINT}`, unclear: `没听明白。${HINT}` };
const END = { source: '条出处', section: '节', chapter: '章' };

/** Turns the page if it exists; otherwise says so. Directory pages leave the answer paused, sources let it go on. */
function flip(view, heard) {
  if (view.kind === 'source' && !panel.sources.length) return reply(heard, '还没有出处，先问一个问题吧。');
  if (!panel.has(view)) {
    const total = { source: panel.sources.length, chapter: panel.chapters.length, section: panel.chapter(view.chapter)?.entries.length }[view.kind];
    return reply(heard, total ? `只有 ${total} ${END[view.kind]}，换一个试试。` : '没有找到这一页，可以说“手册目录”。');
  }
  if (view.kind !== 'source') {
    hold();
    held = false;
  }
  turnTo(view, true);
}
function scroll(d) {
  pinned = true;
  $('sheet').scrollBy({ top: d * 0.75 * $('sheet').clientHeight, behavior: 'smooth' });
}
function step(d, heard) {
  if (panel.view.kind === 'toc') return scroll(d);
  const to = panel.step(d);
  if (to) flip(to, heard);
  else reply(heard, d > 0 ? '已经是最后一页了。' : '已经是第一页了。');
}

const ACT = {
  stop() {
    held = false;
    aside.clear();
    if (speaker.held) speaker.pause();
    else if (turn && !turn.done) {
      turn.abort.abort();
      turn.done = true;
      speaker.clear();
    }
  },
  resume() {
    held = false;
    aside.clear();
    if (panel.view.kind !== 'source') pinned = false;
    goOn();
  },
  again() {
    held = false;
    if (note?.say) return tell(note.say);
    if (!turn) return;
    closeNote();
    speaker.clear();
    for (const node of $('answer').querySelectorAll('p > span:not(.tail)')) {
      const raw = node.textContent;
      const say = speakable(raw);
      if (say) speaker.add({ say, raw, node, cites: citations(raw, panel.sources.length) });
    }
  },
  toc: (c, heard) => flip({ kind: 'toc' }, heard),
  chapter: (c, heard) => flip({ kind: 'chapter', chapter: c.chapter }, heard),
  section: (c, heard) => flip({ kind: 'section', chapter: c.chapter ?? panel.view.chapter, n: c.n }, heard),
  source: (c, heard) => flip({ kind: 'source', n: c.n ?? panel.last ?? 1 }, heard),
  back: (c, heard) => flip(panel.parent, heard),
  next: (c, heard) => step(1, heard),
  prev: (c, heard) => step(-1, heard),
  down: () => scroll(1),
  up: () => scroll(-1),
  help() {
    hold();
    held = false;
    openNote({ title: '可以这样说', text: '直接问问题，或者翻手册：', tips: ['全局布局的密度参数怎么设？', '手册目录', '打开第三个', '停、继续、再说一遍', '换个话题'], say: '直接问芯片设计的问题，也可以让我翻目录、打开某一章，或者停下来。' }, true);
  },
  fresh() {
    held = false;
    history = [];
    turn?.abort.abort();
    turn = null;
    speaker.clear();
    aside.clear();
    panel.sources = [];
    panel.last = undefined;
    panel.go({ kind: 'toc' });
    intro();
  },
  sleep() {
    held = false;
    turn?.abort.abort();
    if (turn) turn.done = true;
    speaker.clear();
    aside.clear();
  },
};
function run(c, heard) {
  pending?.abort.abort();
  pending = null;
  stats.commands.push(c.name);
  if (REPLIES[c.name]) reply(heard, REPLIES[c.name]);
  else ACT[c.name]?.(c, heard);
  release();
  title();
  if (c.name === 'sleep') set('sleep');
  else calm();
}

function intro() {
  const ul = el('ul');
  for (const q of ['全局布局的密度参数怎么设？', '时钟树综合之后，怎么修建立时间违例？', '帮我列一下手册目录']) ul.append(quote(q));
  $('answer').replaceChildren(ul, el('p', 'tail', '听完可以接着追问，也可以说停、继续、再说一遍、打开第二条、回到目录、往下翻、休息一下。'));
  closeNote();
}

const LINES = [
  { text: '全局布局的密度参数应该怎么设置？', voice: 'zh-CN-YunyangNeural' },
  { text: '停一下。', voice: 'zh-CN-YunyangNeural', gap: 1600 },
  { text: '打开第二条。', voice: 'zh-CN-YunyangNeural', gap: 2200 },
  { text: '帮我列一下手册目录。', voice: 'zh-CN-YunyangNeural', gap: 3600 },
  { text: '看看时钟树那一章。', voice: 'zh-CN-YunyangNeural', gap: 3600 },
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
  if (command(text)?.name === 'stop' && (mode === 'speak' || mode === 'think')) return run({ name: 'stop' });
  if (mode === 'listen' || mode === 'pause') {
    $('question').textContent = text;
    $('question').className = 'live';
  }
});
voice.on('final', ({ text }) => {
  const c = command(text, panel.view, panel.chapters);
  if (mode === 'sleep') return c?.name === 'wake' && run(c);
  // The partial may already have stopped the voice; stopping twice is harmless.
  if (c) return run(c, text);
  if (isFiller(text) || (spoken() && isEcho(text, spoken()))) return title();
  hear(text);
});
voice.on('state', ({ value }) => {
  if (value !== 'connecting') calm();
});
let mic = 0;
voice.on('level', ({ value }) => (mic = value));

set('idle');
intro();
panel.open();

let last = performance.now();
requestAnimationFrame(function loop(now) {
  die.level = mode === 'speak' ? Math.max(speaker.meter(), aside.meter()) : mic;
  die.draw(Math.min(0.05, (now - last) / 1000));
  last = now;
  requestAnimationFrame(loop);
});
window.__demo = { stats, speaker, aside, panel, get mode() { return mode; }, get note() { return note; }, get sources() { return panel.sources; }, get turn() { return turn; }, get open() { return panel.last ?? 0; } };
