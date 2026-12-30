import { bestBlock, blocks } from './logic.js';

export const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};

const cache = new Map();
const load = (id) => {
  if (!cache.has(id)) {
    const page = fetch(`/api/eda/section?id=${encodeURIComponent(id)}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error('missing'))));
    page.catch(() => cache.delete(id));
    cache.set(id, page);
  }
  return cache.get(id);
};

/** Text only: manual pages can never inject markup. */
function code(node, text) {
  const plain = text.replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/<\/?[a-z][^>]*>/gi, '');
  for (const part of plain.split(/(`[^`]+`)/)) node.append(/^`.+`$/.test(part) ? el('code', '', part.slice(1, -1)) : part);
  return node;
}

/**
 * The manual. `view` is what lies open: {kind:'toc'}, {kind:'chapter', chapter}, {kind:'section', chapter, n}
 * or {kind:'source', n}. Clicks go to `onPick` with the wanted view.
 */
export class Panel {
  view = { kind: 'toc' };
  groups = [];
  chapters = [];
  sources = [];

  constructor({ tabs, sheet, onPick }) {
    Object.assign(this, { tabs, sheet, onPick });
  }

  async open() {
    const r = await fetch('/api/eda/manual').catch(() => null);
    this.groups = r?.ok ? await r.json() : [];
    this.chapters = this.groups.flatMap((g) => g.chapters);
    if (this.view.kind === 'toc') this.go(this.view);
  }

  chapter(n) {
    return this.chapters[n - 1];
  }

  /** Whether a view exists, so that "打开第四十章" gets an honest reply instead of the last page. */
  has({ kind, chapter, n }) {
    if (kind === 'source') return !!this.sources[n - 1];
    if (kind === 'section') return !!this.chapter(chapter)?.entries[n - 1];
    return kind === 'toc' || !!this.chapter(chapter);
  }

  /** The neighbouring page of the same kind, or null where there is none. */
  step(d) {
    const v = this.view;
    if (v.kind === 'toc') return null;
    const to = v.kind === 'chapter' ? { ...v, chapter: v.chapter + d } : { ...v, n: v.n + d };
    return this.has(to) ? to : null;
  }

  get parent() {
    return this.view.kind === 'section' ? { kind: 'chapter', chapter: this.view.chapter } : { kind: 'toc' };
  }

  go(view, evidence, keywords) {
    this.view = view;
    this.#bar();
    if (view.kind === 'toc') this.#toc();
    else if (view.kind === 'chapter') this.#chapter(this.chapter(view.chapter));
    else this.#page(view, evidence, keywords);
  }

  #link(text, view, cls) {
    const b = el('button', cls, text);
    b.onclick = () => this.onPick(view);
    return b;
  }

  #bar() {
    const { kind, n } = this.view;
    const toc = this.#link('目录', { kind: 'toc' }, 'toc');
    if (kind === 'toc') toc.setAttribute('aria-current', 'page');
    this.tabs.replaceChildren(toc);
    if (!this.sources.length) return;
    // Source numbers stay hidden beside a numbered directory: only one list on screen may answer to "第三个".
    if (kind !== 'source') return this.tabs.append(this.#link('回到回答的出处', { kind: 'source', n: this.last ?? 1 }, 'to-source'));
    this.last = n;
    for (const s of this.sources) {
      const b = this.#link('', { kind: 'source', n: s.n });
      b.append(el('b', '', String(s.n)), s.heading);
      b.title = `${s.manual} › ${s.heading}`;
      if (s.n === n) b.setAttribute('aria-current', 'page');
      this.tabs.append(b);
    }
    this.tabs.children[n]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  #toc() {
    const list = el('div', 'contents');
    for (const g of this.groups) {
      const part = el('section');
      part.append(el('h3', '', g.name));
      for (const c of g.chapters) {
        const b = this.#link('', { kind: 'chapter', chapter: c.n }, 'entry');
        const name = el('span', 'name', c.name);
        name.append(el('small', '', c.title));
        b.append(el('b', '', String(c.n)), name);
        part.append(b);
      }
      list.append(part);
    }
    this.sheet.replaceChildren(this.groups.length ? list : el('p', '', '目录没有加载出来，请刷新页面。'));
    this.sheet.scrollTop = 0;
  }

  #chapter(c) {
    const list = el('div', 'sections');
    c.entries.forEach((e, i) => {
      const b = this.#link('', { kind: 'section', chapter: c.n, n: i + 1 }, 'entry');
      b.append(el('b', '', String(i + 1)), el('span', 'name', e.heading));
      list.append(b);
    });
    this.sheet.replaceChildren(el('h2', '', `第 ${c.n} 章　${c.name}`), el('p', '', `${c.title}，共 ${c.entries.length} 节`), list);
    this.sheet.scrollTop = 0;
  }

  async #page(view, evidence, keywords) {
    const ch = view.kind === 'section' && this.chapter(view.chapter);
    const entry = ch && ch.entries[view.n - 1];
    const ids = entry ? entry.ids : [this.sources[view.n - 1].id];
    const parts = await Promise.all(ids.map(load)).catch(() => null);
    if (this.view !== view) return;
    if (!parts) return this.sheet.replaceChildren(el('p', '', '这一页没有加载出来，请再试一次。'));
    const box = this.sheet;
    box.replaceChildren();
    if (ch) {
      box.append(this.#link(`‹ 第 ${ch.n} 章　${ch.name}`, this.parent, 'up'), el('h2', '', `${view.n}　${entry.heading}`), el('p', '', ch.title));
    } else {
      const [s] = parts;
      box.append(el('h2', '', s.heading), el('p', '', s.manual === s.heading ? 'OpenROAD 官方手册' : s.manual));
    }
    let mark;
    parts.forEach((s, p) => {
      if (p) box.append(el('h3', '', s.heading.slice(parts[0].heading.length + 2)));
      const list = blocks(s.text);
      const hit = evidence ? bestBlock(list, evidence, keywords) : -1;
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
    });
    const src = el('a', '', '在 GitHub 查看原文');
    src.href = parts[0].url;
    src.target = '_blank';
    src.rel = 'noreferrer';
    const credit = el('p', '', '');
    credit.append(src, '　OpenROAD Project，BSD-3-Clause');
    box.append(credit);
    box.scrollTop = mark ? mark.offsetTop - box.offsetTop - box.clientHeight * 0.3 : 0;
  }
}
