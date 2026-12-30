import test from 'node:test';
import assert from 'node:assert/strict';
import { index, parseManual, section, tokens } from '../server/eda.mjs';
import { Sentences, bestBlock, blocks, citations, command, isEcho, speakable } from '../public/eda/logic.js';
import { audit, carats, compliance, countdown, goesLive, mentioned, parseNumber, prices } from '../public/jewelry/logic.js';
import { CATALOG } from '../public/jewelry/catalog.js';

const ruby = CATALOG.find((p) => p.id === 'ruby');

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
  assert.deepEqual(command('打开第二条'), { name: 'open', n: 2 });
  assert.equal(command('停止条件是什么？'), null);
  assert.equal(command('下一步怎么做'), null);
});

test('eda echo: the assistant does not answer itself, but can be interrupted', () => {
  const spoken = '可以用 global_placement 命令，并设置目标密度。';
  assert.ok(isEcho('并设置目标密度', spoken));
  assert.ok(!isEcho('那时钟树怎么做', spoken));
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

test('jewelry hand-over: the last piece named wins; sapphire is not mistaken', () => {
  assert.equal(mentioned('红宝石看完了，接下来是翡翠手镯', CATALOG).id, 'jade');
  assert.equal(mentioned('最后是这条蓝宝石手链', CATALOG).id, 'sapphire');
  assert.equal(mentioned('大家晚上好', CATALOG), null);
});

test('jewelry launch: the count runs 3-2-1 and only a real call opens the order', () => {
  assert.deepEqual(['来，三', '三，二', '三，二，一', '321上链接'].map(countdown), [3, 2, 1, 1]);
  assert.equal(countdown('一万两千三'), 0);
  assert.ok(goesLive('三二一上链接'));
  assert.ok(!goesLive('还没上链接，别急'));
});
