import test from 'node:test';
import assert from 'node:assert/strict';
import { Duel, charging, heard } from '../public/duel/logic.js';
import { cues, outcome } from '../public/storybook/cues.js';
import { applyOps, blank, quickOps, sanitizeOps } from '../public/paint/scene.js';

const shows = (text) => Object.fromEntries(cues(text).filter((c) => c.type === 'show').map((c) => [c.id, c.n]));

test('duel: the demo line-up of chants wins exactly', () => {
  const d = new Duel();
  for (const id of ['fire', 'ice']) d.cast(id);
  const bolt = d.cast('bolt');
  assert.ok(bolt.crit, 'thunder on a frozen enemy is a critical hit');
  d.cast('shield');
  assert.equal(d.qi, 100);
  d.cast('dragon');
  assert.equal(d.over, 'win');
});

test('duel: the dragon fizzles without full qi', () => {
  const d = new Duel();
  assert.equal(d.cast('dragon').fizzle, true);
  assert.equal(d.foe, 100);
});

test('duel: a shield takes one blow, the next one lands', () => {
  const d = new Duel();
  const until = (want) => {
    for (let i = 0; i < 2000; i++) if (want.includes(d.tick(0.05))) return;
    assert.fail(`never saw ${want}`);
  };
  d.t = 5;
  d.cast('shield');
  until(['blocked']);
  assert.equal(d.hp, 100);
  until(['hit']);
  assert.equal(d.hp, 78);
});

test('duel: charging follows the chant and misheard chants still release', () => {
  assert.deepEqual(charging('天地玄'), { id: 'dragon', n: 3, total: 8 });
  assert.equal(charging('你好'), null);
  assert.deepEqual(heard('雷庭万军'), [{ id: 'bolt', count: 1 }]);
});

test('story: nouns bring actors on with the right head count', () => {
  assert.deepEqual(shows('森林里住着三只小兔子，还有一只狐狸。'), { tree: 5, rabbit: 3, fox: 1 });
  assert.deepEqual(shows('热气球飞过'), { balloon: 1 }, 'the longest word wins, once');
});

test('story: leaving phrases take them off again', () => {
  const c = cues('过了一会儿，雨停了，天边出现了一道彩虹。');
  assert.ok(c.some((x) => x.id === 'rain' && x.type === 'hide'));
  assert.ok(c.some((x) => x.id === 'rainbow' && x.type === 'show'));
  assert.ok(!cues('下雨了，大家回家。').some((x) => x.type === 'hide'));
});

test('paint: model output is clamped and unknown operations are dropped', () => {
  assert.deepEqual(sanitizeOps([
    { op: 'add', kind: 'moon', x: 9, size: -4, color: 'javascript:1', evil: 1 },
    { op: 'add', kind: 'tank' }, { op: 'update' }, { op: 'style', style: 'constructor' }, { op: 'sky', color: '#ABCDEF' },
  ]), [{ op: 'add', kind: 'moon', x: 1, size: 0.3 }, { op: 'sky', color: '#abcdef' }]);
  assert.deepEqual(sanitizeOps('nope'), []);
});

test('paint: edits hit the right item and leave the previous scene untouched', () => {
  const a = applyOps(blank(), [{ op: 'add', kind: 'moon' }, { op: 'add', kind: 'cypress' }, { op: 'add', kind: 'sea' }]);
  const b = applyOps(a, [{ op: 'update', target: a.items[0].id, size: 2 }, { op: 'remove', kind: 'cypress' }, { op: 'add', kind: 'sea', color: '#112233' }]);
  assert.equal(a.items[0].size, 1);
  assert.equal(b.items[0].size, 2);
  assert.deepEqual(b.items.map((i) => i.kind), ['moon', 'sea'], 'there is only ever one sea');
  assert.equal(b.items[1].color, '#112233');
});

test('paint: keyword fallback understands placement, edits and style', () => {
  const add = quickOps('左边种一棵高高的柏树，右边有一座灯塔');
  assert.deepEqual(add.map((o) => [o.kind, o.x]), [['cypress', 0.2], ['lighthouse', 0.8]]);
  const { items } = applyOps(blank(), [{ op: 'add', kind: 'moon' }]);
  const [grow] = quickOps('月亮再大一点', items);
  assert.equal(grow.target, items[0].id);
  assert.ok(grow.size > 1);
  assert.deepEqual(quickOps('换成莫奈的风格'), [{ op: 'style', style: 'monet' }]);
});

test('storybook: a finished sentence settles each character by its last cue', () => {
  const end = (text) => outcome(cues(text)).map((c) => `${c.type}:${c.id}`);
  assert.deepEqual(end('下雨了，后来雨停了'), ['hide:rain']);
  assert.deepEqual(end('到了晚上，月亮出来了，萤火虫也来了'), ['show:night', 'show:moon', 'show:firefly']);
});
