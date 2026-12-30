import test from 'node:test';
import assert from 'node:assert/strict';
import { contents, index, manual, parseManual, section, tokens } from '../server/eda.mjs';
import { Sentences, bestBlock, blocks, chapterIn, citations, command, isEcho, isFiller, speakable } from '../public/eda/logic.js';
import { audit, carats, compliance, countdown, goesLive, parseNumber, prices } from '../public/jewelry/logic.js';
import { hear } from '../public/jewelry/stock.js';
import { CATALOG } from '../public/jewelry/catalog.js';

const piece = (id) => CATALOG.find((p) => p.id === id);
const ruby = piece('ruby');

test('manual: sections follow headings, but not comments inside code', () => {
  const pad = 'This sentence is long enough to be kept as a real manual section body.';
  const s = parseManual('gpl', `# Global Placement\n${pad}\n## Placement\n${pad}\n\`\`\`tcl\n# not a heading\nglobal_placement\n\`\`\`\n### Options\n${pad}`);
  assert.deepEqual(s.map((x) => x.heading), ['Global Placement', 'Placement', 'Placement: Options']);
  assert.match(s[1].text, /# not a heading/);
});

test('manual: search finds the command that owns the topic', () => {
  for (const [q, mod] of [['global_placement density', 'gpl'], ['clock_tree_synthesis buffer', 'cts'], ['repair_timing setup hold', 'rsz'], ['antenna check repair_antennas', ['ant', 'grt']]]) {
    const hits = index.search(q, 3);
    assert.ok(hits.some((h) => [mod].flat().includes(h.module)), `${q} → ${hits.map((h) => h.id)}`);
  }
  assert.deepEqual(index.search('红烧肉怎么做'), []);
  assert.equal(section('../../.env'), undefined);
  assert.deepEqual(tokens('How do I use global_placement?'), ['global_placement', 'global', 'placement']);
});

test('eda commands: only a whole utterance is a command', () => {
  assert.equal(command('停。').name, 'stop');
  assert.equal(command('好了，停一下！').name, 'stop');
  assert.deepEqual(command('打开第二条'), { name: 'source', n: 2 });
  assert.equal(command('停止条件是什么？'), null);
  assert.equal(command('下一步怎么做'), null);
  assert.equal(command('目录里的 LEF 文件怎么读'), null);
  assert.equal(command('怎么打开 GUI'), null);
});

test('eda directory: the usual ways to ask for it need no model, and "第三个" is what is on screen', () => {
  const chapters = manual.flatMap((g) => g.chapters);
  for (const t of ['帮我列一下手册目录。', '回到手册目录', '目录', '手册里都有什么？']) assert.equal(command(t)?.name, 'toc', t);
  assert.deepEqual(command('第三个', { kind: 'toc' }), { name: 'chapter', chapter: 3 });
  assert.deepEqual(command('第三个', { kind: 'chapter', chapter: 20 }), { name: 'section', chapter: 20, n: 3 });
  assert.deepEqual(command('第三个', { kind: 'source' }), { name: 'source', n: 3 });
  assert.deepEqual(command('打开第二十张', { kind: 'source' }), { name: 'chapter', chapter: 20 });
  assert.deepEqual(command('下一章', { kind: 'chapter', chapter: 20 }), { name: 'chapter', chapter: 21 });
  assert.deepEqual(command('打开时钟树综合', { kind: 'toc' }, chapters), { name: 'chapter', chapter: 20 });
  assert.equal(chapterIn('帮我翻到第二十张看看'), 20);
  assert.equal(chapterIn('时钟树那一章'), undefined);
});

test('eda directory: every chapter once, options with their command, unknown modules kept', () => {
  const chapters = manual.flatMap((g) => g.chapters);
  assert.deepEqual(chapters.map((c) => c.n), chapters.map((_, i) => i + 1));
  const ids = chapters.flatMap((c) => c.entries.flatMap((e) => e.ids));
  assert.ok(ids.length === new Set(ids).size && ids.every((id) => section(id)));
  const list = ['T', 'Run', 'Run: Options', 'Next'].map((heading, i) => ({ id: `new-${i}`, module: 'new', manual: 'T', heading }));
  const [group] = contents(list);
  assert.deepEqual(group.chapters[0].entries.map((e) => e.ids.length), [1, 2, 1]);
});

test('eda echo: the assistant does not answer itself, but can be interrupted', () => {
  const spoken = '可以用 global_placement 命令，并设置目标密度。';
  assert.ok(isEcho('并设置目标密度', spoken));
  assert.ok(!isEcho('那时钟树怎么做', spoken));
  assert.ok(isEcho('时钟树综合', '看时钟树综合这一章。') && !isEcho('打开时钟树综合', '看时钟树综合这一章。'));
  assert.ok(isFiller('嗯嗯，好的') && !isFiller('为什么'));
});

test('eda sentences: split across arbitrary chunks, code apart, citation kept', () => {
  const text = '先设密度[1]。[2]再运行：\n```tcl\nglobal_placement -density 0.6\n```\n完成。';
  for (const size of [1, 3, 200]) {
    const s = new Sentences();
    const out = [];
    for (let i = 0; i < text.length; i += size) out.push(...s.push(text.slice(i, i + size)));
    out.push(...s.end());
    assert.deepEqual(out.map((o) => o.text), ['先设密度[1]。[2]', '再运行：', 'global_placement -density 0.6', '完成。'], `chunk ${size}`);
    assert.equal(out[2].kind, 'code');
  }
});

test('eda reading: citations are bounded, speech drops markup, evidence is located', () => {
  assert.deepEqual(citations('a[1]b[9]c[1]d[2]', 3), [1, 2]);
  assert.equal(speakable('- 用 `global_placement` 的 -density[1]'), '用 global placement 的 density');
  const list = blocks('Intro text.\n\n| Switch | Meaning |\n|---|---|\n| `-density` | target density |\n| `-skip_io` | ignore pins |');
  assert.equal(list[bestBlock(list, '用 -skip_io 忽略引脚')].cells[0], '`-skip_io`');
});

test('jewelry numbers: every way a host says a price', () => {
  for (const [s, v] of [['12800', 12800], ['12,800', 12800], ['1.28万', 12800], ['1万2', 12000], ['一万两千八', 12800], ['一万两千八百', 12800], ['一万零八百', 10800], ['一万零八', 10008], ['四千五百八十', 4580], ['二点零三', 2.03], ['十八', 18]]) {
    assert.equal(parseNumber(s), v, s);
  }
});

test('jewelry prices: sizes and counts are not prices, list price is told apart', () => {
  assert.deepEqual(prices('原价一万五千八，直播价只要一万两千八百元'), [{ value: 15800, kind: 'list' }, { value: 12800, kind: 'live' }]);
  assert.deepEqual(prices('直播间已经有12000人，圈口560毫米'), []);
  assert.deepEqual(carats('主石二点零三克拉'), [2.03]);
});

test('jewelry audit: wrong claims alert, right ones pass', () => {
  const kinds = (t) => audit(t, ruby).alerts.map((a) => a.kind);
  assert.deepEqual(kinds('今天只要一万零八百元'), ['price']);
  assert.deepEqual(audit('直播价是12800元', ruby), { alerts: [], priced: true });
  assert.deepEqual(kinds('主石三克拉'), ['carat']);
  assert.deepEqual(kinds('主石两克拉'), []);
});

test('jewelry compliance: risky wording is caught, negations and ordinary words are not', () => {
  const words = (t) => compliance(t).map((c) => c.word);
  assert.deepEqual(words('这颗宝石以后一定会升值，全网最低'), ['全网最低', '升值']);
  assert.deepEqual(words('戴上能转运'), ['转运']);
  assert.deepEqual(words('我们不承诺升值'), []);
  assert.deepEqual(words('最后一件，最近刚到的第一款'), []);
});

/** What the page does with one sentence: a piece id, `!name` when it is not in stock, `a|b` when unclear, or '-'. */
const heard = (text, current = 'ruby', options = {}) => {
  const h = hear(text, CATALOG, { current: piece(current), seen: [current], ...options });
  if (h.missing) return `!${h.missing.name}`;
  return h.many?.map((p) => p.id).join('|') ?? h.item?.id ?? '-';
};

test('jewelry hand-over: the last piece named wins, by full name, short name or position', () => {
  for (const [text, want, current, options] of [
    ['红宝石看完了，接下来是翡翠手镯', 'jade'], ['最后是这条蓝宝石手链', 'sapphire'], ['那个红宝石的', 'ruby', 'jade'], ['祖母绿耳环再看一下', 'emerald'],
    ['我们来看看春水', 'jade'], ['刚才那条项链', 'pearl', 'ruby', { seen: ['pearl', 'ruby'] }], ['好，我们来看下一款', 'jade', 'diamond'], ['回到第一款', 'ruby', 'pearl'],
    ['下一款', 'jade', 'ruby', { inStock: (p) => p.id !== 'diamond' }], ['大家晚上好', '-'], ['最后一件，最近刚到的第一款', '-'],
  ]) assert.equal(heard(text, current, options), want, text);
});

test('jewelry stock: a piece that is not listed is named, never swapped for a similar one', () => {
  for (const [text, want] of [
    ['来看这条翡翠吊坠', '!翡翠吊坠'], ['有朋友问黄金戒指', '!黄金戒指'], ['有没有珍珠耳环', '!珍珠耳环'], ['看看这个和田玉手镯', '!和田玉手镯'], ['接下来是这枚胸针', '!胸针'], ['看看这条贝壳项链', '!贝壳项链'],
    ['有人问黄金戒指，我们先看翡翠手镯', 'jade'],
  ]) assert.equal(heard(text), want, text);
  assert.equal(hear('来看这条翡翠吊坠', CATALOG).missing.near.id, 'jade');
  assert.notEqual(hear('来看这条翡翠吊坠', CATALOG, { inStock: (p) => p.id !== 'jade' }).missing.near?.id, 'jade');
});

test('jewelry stock: materials, comparisons, gifts and refusals are not offers', () => {
  for (const text of ['比黄金还亮', '不像珍珠那么娇气', '送一个首饰盒', '买就送一条银手链', '跟黄金戒指一样耐戴', '戒托用的是18K白金', '你看这个钻石的火彩', '现在是黄金时间', '黄金戒指今天没有', '性价比很高', '上珍珠链接']) assert.equal(heard(text), '-', text);
});

test('jewelry stock: an unclear kind lists its candidates, and partials wait for the noun', () => {
  assert.equal(heard('看看项链'), 'diamond|pearl');
  assert.equal(heard('这条项链', 'pearl'), 'pearl');
  assert.equal(heard('再看这条珍珠', 'ruby', { final: false }), '-');
  assert.equal(heard('再看这条珍珠项链', 'ruby', { final: false }), 'pearl');
});

test('jewelry stock: a bare kind or stone is enough, unless it is said in passing', () => {
  for (const [text, want, current] of [
    ['有需要手链的吗', 'sapphire'], ['手链', 'sapphire'], ['要不要来条手链', 'sapphire'], ['有需要手练的吗', 'sapphire'], ['你们没有手链吗', 'sapphire'], ['想要珍珠的姐妹', 'pearl'],
    ['有需要胸针的吗', '!胸针'], ['项链', 'diamond|pearl'], ['项链有两条，你们想先看哪条', 'diamond|pearl'], ['珍珠项链来了，这条项链很亮', 'pearl'], ['换另一条项链看看', 'diamond', 'pearl'],
    ...['下单送手链', '搭配手链更好看', '不要手链', '我自己的手链戴了三年', '手链讲完了', '戒指、项链、手链都有', '主石是钻石', '新手练习一下'].map((t) => [t, '-']),
  ]) assert.equal(heard(text, current), want, text);
  assert.equal(heard('有需要项链的吗', 'ruby', { inStock: (p) => p.id !== 'diamond' }), 'pearl');
  assert.equal(heard('项链', 'ruby', { final: false }), '-');
});

test('jewelry stock: a short reply answers which one', () => {
  const asking = [piece('diamond'), piece('pearl')];
  for (const [text, want] of [['钻石的', 'diamond'], ['珍珠那条', 'pearl'], ['第二款', 'pearl'], ['便宜一点的', 'pearl'], ['不要钻石的，要珍珠的', 'pearl'], ['黄金的', '!黄金项链'], ['大家不要着急', '-'], ['直播价12800元', '-']]) assert.equal(heard(text, 'ruby', { asking }), want, text);
});

test('jewelry stock: a price said after an unlisted piece is not checked against the card', () => {
  const claim = (t) => hear(t, CATALOG, { current: ruby }).claim;
  assert.deepEqual(audit('来看黄金戒指，直播价八千元，还能保值', ruby, claim('来看黄金戒指，直播价八千元，还能保值')).alerts.map((a) => a.key), ['invest']);
  assert.ok(audit('直播价12800元，接下来看黄金项链', ruby, claim('直播价12800元，接下来看黄金项链')).priced);
});

test('jewelry launch: the count runs 3-2-1 and only a real call opens the order', () => {
  assert.deepEqual(['来，三', '三，二', '三，二，一', '321上链接'].map(countdown), [3, 2, 1, 1]);
  assert.equal(countdown('一万两千三'), 0);
  assert.ok(goesLive('三二一上链接'));
  assert.ok(!goesLive('还没上链接，别急'));
});
