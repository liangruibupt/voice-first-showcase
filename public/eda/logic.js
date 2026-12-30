const NUM = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 };
const COMMANDS = [
  ['wake', /^(?:你好|嗨|喂)?手册(?:助手)?(?:醒醒|你好)?$|^醒醒$/],
  ['stop', /^(?:好了?|行了?)?(?:停|停停|停一下|停下|停下来|暂停|暂停一下|等一下|等等|别说了|先别说|打住|安静)(?:吧)?$/],
  ['resume', /^(?:请)?(?:继续|接着)(?:说|讲|念)?(?:吧)?$/],
  ['again', /^(?:请)?(?:再说一遍|再讲一遍|重复一遍|再来一遍|没听清|没听清楚)$/],
  ['next', /^(?:看)?(?:下一条|下一个|下一节)$/],
  ['prev', /^(?:看)?(?:上一条|上一个|上一节)$/],
  ['down', /^(?:往|向)下(?:翻|滚|滑)(?:一点|一页)?$/],
  ['up', /^(?:往|向)上(?:翻|滚|滑)(?:一点|一页)?$/],
  ['fresh', /^(?:新话题|换个话题|重新开始|清空)$/],
  ['sleep', /^(?:你)?(?:休息一下|休息吧|先休息|待命|睡觉吧)$/],
];
const bare = (s) => s.replace(/[\s，。！？、,.!?~…]/g, '');

/** Only a whole utterance counts as a command: "停" stops, "停止条件是什么" is a question. */
export function command(text) {
  const t = bare(text);
  const open = t.match(/^(?:请)?(?:打开|看看|看|显示|翻到)?第([一二两三四五1-5])(?:条|个|节)$/);
  if (open) return { name: 'open', n: NUM[open[1]] };
  const hit = COMMANDS.find(([, re]) => re.test(t));
  return hit ? { name: hit[0] } : null;
}

/** True when what the microphone heard is mostly the assistant's own voice leaking back in. */
export function isEcho(heard, spoken) {
  const a = bare(heard).toLowerCase();
  const b = bare(spoken).toLowerCase();
  if (a.length < 2) return true;
  let hit = 0;
  for (let i = 0; i < a.length - 1; i++) if (b.includes(a.slice(i, i + 2))) hit++;
  return hit / (a.length - 1) > 0.55;
}

/** Cuts a streamed Markdown answer into speakable sentences and code blocks as soon as each is complete. */
export class Sentences {
  #buf = '';
  #code = false;

  push(delta) {
    this.#buf += delta;
    const out = [];
    for (;;) {
      if (this.#code) {
        const end = this.#buf.indexOf('```');
        if (end < 0) break;
        out.push({ kind: 'code', text: this.#buf.slice(0, end).replace(/^[a-z]*\n/i, '').trim() });
        this.#buf = this.#buf.slice(end + 3);
        this.#code = false;
        continue;
      }
      const fence = this.#buf.indexOf('```');
      // Keep a trailing citation such as [2] with its sentence, so wait for the character after the stop.
      const m = this.#buf.match(/[。！？；](?:\s*\[\d+\])*(?=[^\s[])|\n+/);
      const cut = m ? m.index + m[0].length : -1;
      if (fence >= 0 && (cut < 0 || fence < cut)) {
        this.#text(out, this.#buf.slice(0, fence));
        this.#buf = this.#buf.slice(fence + 3);
        this.#code = true;
      } else if (cut > 0) {
        this.#text(out, this.#buf.slice(0, cut));
        this.#buf = this.#buf.slice(cut);
      } else break;
    }
    return out;
  }

  #text(out, raw) {
    const text = raw.trim();
    if (/[\p{L}\p{N}]/u.test(text)) out.push({ kind: 'text', text, br: /\n$/.test(raw) });
  }

  end() {
    const out = [];
    if (this.#code) out.push({ kind: 'code', text: this.#buf.replace(/^[a-z]*\n/i, '').trim() });
    else this.#text(out, this.#buf);
    this.#buf = '';
    this.#code = false;
    return out;
  }

  get pending() {
    return this.#code ? '' : this.#buf.split('```')[0];
  }
}

export const citations = (text, max) => [...new Set([...text.matchAll(/\[(\d+)\]/g)].map((m) => +m[1]))].filter((n) => n >= 1 && n <= max);

/** What gets read aloud: no citation numbers, no Markdown, and identifiers a voice can pronounce. */
export const speakable = (text) =>
  text.replace(/\[\d+\]/g, '').replace(/^\s*(?:[-*•]|\d+[.、])\s*/, '').replace(/[`*]/g, '').replace(/(\w)_(?=\w)/g, '$1 ').replace(/(^|\s)-(?=[a-z])/gi, '$1').trim();

/** Splits manual Markdown into blocks; rendering stays text-only so page content cannot inject markup. */
export function blocks(md) {
  const out = [];
  let para = [];
  const flush = () => {
    if (para.length) out.push({ kind: 'p', text: para.join(' ') });
    para = [];
  };
  let code = null;
  for (const line of md.split('\n')) {
    if (/^\s*```/.test(line)) {
      if (code) out.push({ kind: 'code', text: code.join('\n') });
      else flush();
      code = code ? null : [];
    } else if (code) code.push(line);
    else if (/^\s*\|/.test(line)) {
      flush();
      const cells = line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
      if (!cells.every((c) => /^:?-+:?$/.test(c))) out.push({ kind: 'row', cells });
    } else if (/^\s*[-*]\s+/.test(line)) {
      flush();
      out.push({ kind: 'li', text: line.replace(/^\s*[-*]\s+/, '') });
    } else if (!line.trim()) flush();
    else para.push(line.trim());
  }
  if (code) out.push({ kind: 'code', text: code.join('\n') });
  flush();
  return out;
}

/** Index of the block that best supports a sentence, judged by shared identifiers and numbers. */
export function bestBlock(list, sentence, keywords = '') {
  const words = (s) => new Set(s.toLowerCase().match(/[a-z][a-z0-9_]{2,}|\d+(?:\.\d+)?/g) || []);
  const strong = words(speakableIds(sentence));
  const weak = words(keywords);
  let best = -1;
  let top = 0;
  list.forEach((b, i) => {
    const w = words(b.text ?? b.cells.join(' '));
    let score = 0;
    for (const t of strong) if (w.has(t)) score += t.includes('_') ? 3 : 2;
    for (const t of weak) if (w.has(t)) score += 0.5;
    score /= 1 + Math.log2(1 + w.size / 12);
    if (score > top) [top, best] = [score, i];
  });
  return best;
}
const speakableIds = (s) => s.replace(/\[\d+\]/g, '').replace(/(^|[\s`])-/g, '$1');
