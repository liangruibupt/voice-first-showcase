import test from 'node:test';
import assert from 'node:assert/strict';
import { Duel, charging, heard } from '../public/duel/logic.js';
import { cues, forget, idOf, isNews, learn, outcome, sanitizeCast } from '../public/storybook/cues.js';
import { gather, parseShape } from '../public/storybook/shapes.js';
import { applyOps, blank, quickMissing, quickOps, sanitizeNames, sanitizeOps } from '../public/paint/scene.js';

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

const BRUSH = { label: '达芬奇', len: 26, wid: 15, hue: 2, lit: 2, sat: 0.55, alpha: 0.5, swirl: 0, bristles: 8, soft: 0.9, palette: ['#2B2115'] };

test('paint: a made-up brush is clamped, and a broken one is dropped', () => {
  const [{ brush }] = sanitizeOps([{ op: 'style', brush: { ...BRUSH, len: 9e9, wid: -1, alpha: 0, swirl: -9, bristles: 3.4, palette: ['red', '#2B2115', 'url(x)'], evil: 1 } }]);
  assert.deepEqual([brush.len, brush.wid, brush.alpha, brush.swirl, brush.bristles, brush.palette], [60, 3, 0.3, -1, 3, ['#2b2115']]);
  assert.ok(!('evil' in brush));
  assert.deepEqual(sanitizeOps([{ op: 'style', brush: { ...BRUSH, wid: NaN } }, { op: 'style', brush: { ...BRUSH, label: '' } }]), []);
  assert.deepEqual(sanitizeOps([{ op: 'style', brush: { ...BRUSH, label: '梵高风格' } }]), [{ op: 'style', style: 'vangogh' }], 'a built-in painter keeps the built-in brush');
});

test('paint: a made-up brush survives edits and clearing until another style is named', () => {
  const a = applyOps(blank(), sanitizeOps([{ op: 'style', brush: BRUSH }]));
  const b = applyOps(a, [{ op: 'add', kind: 'moon' }, { op: 'clear' }]);
  assert.equal(b.brush.label, '达芬奇');
  const c = applyOps(b, quickOps('换回梵高'));
  assert.equal(c.style, 'vangogh');
  assert.equal(c.brush, undefined);
  assert.equal(b.brush.label, '达芬奇', 'undo can go back to it');
});

test('paint: what cannot be painted is named, never swapped for something else', () => {
  for (const [text, missing] of [['画一只长颈鹿', ['长颈鹿']], ['画一座埃菲尔铁塔', ['埃菲尔铁塔']]]) {
    assert.deepEqual(quickOps(text), [], text);
    assert.deepEqual(quickMissing(text), missing, text);
  }
  for (const text of ['换成达芬奇的风格', '用毕加索的风格来画', '画一只大海龟', '不要水墨', '换成后印象派']) assert.deepEqual(quickOps(text), [], text);
  assert.deepEqual(quickOps('把水墨换成莫奈'), [{ op: 'style', style: 'monet' }]);
  assert.deepEqual(quickMissing('左边种一棵高高的柏树'), []);
  assert.deepEqual(sanitizeNames(['长颈鹿', '长颈鹿', 7, ' ']), ['长颈鹿']);
});

test('storybook: a finished sentence settles each character by its last cue', () => {
  const end = (text) => outcome(cues(text)).map((c) => `${c.type}:${c.id}`);
  assert.deepEqual(end('下雨了，后来雨停了'), ['hide:rain']);
  assert.deepEqual(end('到了晚上，月亮出来了，萤火虫也来了'), ['show:night', 'show:moon', 'show:firefly']);
});

test('storybook: only well-formed paper shapes get through', () => {
  assert.deepEqual(parseShape('ellipse #e8793b 256 404 92 90 0'), { t: 'ellipse', c: '#e8793b', x: 256, y: 404, rx: 92, ry: 90, a: 0 });
  assert.equal(parseShape('line #c98a4f 30 M134 336L130 472').w, 30);
  assert.equal(parseShape('rect #d5493f 24 150 99999 272 40').w, 612);
  const bad = ['# plan', '<svg onload=alert(1)>', 'path #fff000 M0 0"/><script>', 'path url(#a) M0 0Z', 'ellipse #e8793b 256 x 92 90', 'ellipse red 1 2 3 4', 'face 256 252', 'ring #e8793b 5 1 1', ''];
  for (const row of bad) assert.equal(parseShape(row), null, row);
});

test('storybook: a longer name is news even when it starts like a known one', () => {
  assert.equal(isNews('一只小兔子来了', '兔子'), false);
  assert.equal(isNews('一只大熊猫来了', '大熊猫'), true);
  assert.equal(isNews('一只小龙虾来了', '小龙虾'), true);
  assert.equal(idOf('躲在大树后面', '树'), 'tree');
});

test('storybook: learnt words cue like built-in ones until they are forgotten', () => {
  const shown = (text) => cues(text).filter((c) => c.type === 'show').map((c) => [c.id, c.n]);
  try {
    learn('大熊猫', 'new:大熊猫', { kind: 'actor', h: 2 });
    learn('羊', 'new:羊', { kind: 'actor', h: 1.7 }, '来了三只羊');
    assert.deepEqual(shown('两只大熊猫来了'), [['new:大熊猫', 2]]);
    assert.deepEqual(shown('来了三只羊'), [['new:羊', 3]]);
    assert.deepEqual(shown('他穿着羊毛衫喝羊奶'), []);
    learn('火车站', 'new:火车站', { kind: 'back', h: 3 });
    assert.deepEqual(shown('火车开进了火车站'), [['train', 1], ['new:火车站', 1]], 'a decoy can still be taught');
  } finally {
    forget('new:大熊猫');
    forget('new:羊');
    forget('new:火车站');
  }
  assert.deepEqual(shown('来了三只羊'), []);
  assert.deepEqual(shown('到了火车站'), []);
  assert.deepEqual(shown('一只大熊来了'), [['bear', 1]]);
});

test('storybook: common characters are ready to walk on, counted by their measure words', () => {
  assert.deepEqual(shows('来了三匹马，两只狗，还有一头大象'), { horse: 3, dog: 2, elephant: 1 });
  assert.deepEqual(shows('池塘边有四只小青蛙和两只鸭子'), { pond: 1, frog: 4, duck: 2 });
  assert.deepEqual(shows('宇航员坐飞机，小男孩坐火车，小猪追刺猬'), { astronaut: 1, plane: 1, boy: 1, train: 1, pig: 1, hedgehog: 1 });
  assert.deepEqual(shows('一只狗熊'), { bear: 1 });
  assert.ok(cues('小马跑走了').some((c) => c.id === 'horse' && c.type === 'hide'));
});

test('storybook: words that only contain a character bring nobody on or off', () => {
  for (const text of ['他马上过了一条马路', '大马路上有人卖热狗', '小马虎去了飞机场和火车站', '这是和平的伟大象征']) assert.deepEqual(shows(text), {}, text);
  assert.ok(!cues('车从大马路开走了').some((c) => c.type === 'hide'));
  assert.equal(isNews('到了火车站', '火车站'), true);
});

test('storybook: a casting answer is checked before anyone walks on', () => {
  const text = '一架火箭、一只老虎、一只野兔和一只狐狸';
  const who = (name, same_as, kind, size = 2) => ({ name, same_as, kind, size, look: '', gone: false });
  const { cast, places } = sanitizeCast({
    cast: [who('火箭', 'boat', 'sky', 99), who('老虎', 'cat', 'actor'), who('野兔', 'rabbit', 'actor'), who('狐狸', 'fox', 'actor'), who('<b>', null, 'actor'), who('雷', null, 'weather')],
    places: [{ who: '老虎', rel: 'on', what: '火箭' }, { who: '老虎', rel: 'eats', what: '野兔' }, { who: '老虎', rel: 'on', what: '老虎' }],
  }, text);
  assert.deepEqual(cast.map((c) => [c.name, c.as]), [['火箭', null], ['老虎', null], ['野兔', 'rabbit']]);
  assert.equal(cast[0].h, 4.6);
  assert.deepEqual(places, [{ who: '老虎', rel: 'on', what: '火箭' }]);
  assert.deepEqual(sanitizeCast(null, text), { cast: [], places: [] });
});

test('storybook: a loose head is moved onto its body, attached and far-off pieces stay', () => {
  const n = 64;
  const box = (x, y, w, h) => Uint8Array.from({ length: n * n }, (_, p) => (p % n >= x && p % n < x + w && p / n >= y && p / n < y + h ? 1 : 0));
  const [body, leg, head, eye, cloud] = gather([box(20, 30, 20, 20), box(24, 48, 4, 12), box(24, 10, 12, 12), box(28, 14, 2, 2), box(0, 0, 4, 4)], n);
  assert.deepEqual([body, leg, cloud], [[0, 0], [0, 0], [0, 0]]);
  assert.deepEqual(head, eye, 'what is glued to the head moves with it');
  assert.ok(head[1] > 9 && head[1] < 13 && Math.abs(head[0]) < 3, `moved by ${head}`);
});
