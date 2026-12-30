import { mountHud } from '../shared/hud.js';
import { OncePerUtterance } from '../shared/voice.js';
import { cues, outcome } from './cues.js';
import { Book } from './book.js';

const book = new Book();
const once = new OncePerUtterance();
let told = '';
let mark = book.mark();

let heard = new Map();

function follow(text, final) {
  const seen = {};
  const found = cues(text);
  // A provisional tail often vanishes for a moment before it returns, so wait before taking anyone off stage.
  const now = performance.now();
  for (const c of found) if (c.type === 'show') heard.set(c.id, now);
  const keep = new Set([...heard].filter(([, t]) => t === now || (!final && now - t < 700)).map(([id]) => id));
  for (const id of book.retract(mark, keep)) once.reset(`show:${id}`);
  for (const c of found) {
    const key = `${c.type}:${c.id}`;
    seen[key] = (seen[key] || 0) + 1;
    if (!once.take(key, seen[key])) {
      // "三只" may arrive a moment after the noun was first guessed; top the group up.
      if (c.type === 'show' && c.n > 1 && !found.some((o) => o.type === 'hide' && o.id === c.id)) book.show(c.id, c.n);
      continue;
    }
    if (c.type === 'show') {
      book.nudge(c.id);
      book.show(c.id, c.n);
    }
    else if (c.type === 'hide') book.hide(c.id);
    else if (c.type === 'turn') {
      book.turn();
      told = '';
    } else book.excite = 1;
  }
  if (final) {
    // A misheard partial ("早上" for "晚上") may have sent someone off; each cue fires once, so settle up here.
    if (!found.some((c) => ['night', 'day', 'moon', 'star', 'sun'].includes(c.id))) book.night = mark.night;
    for (const c of outcome(found)) book[c.type](c.id, c.n);
  }
  book.write(told + text);
}

const voice = await mountHud({
  placeholder: '讲个故事吧，从“从前”开始',
  demo: [
    '从前，在一座大山脚下，有一片森林。',
    '森林里住着三只小兔子，还有一只狐狸。',
    '忽然天上飘来乌云，下雨了，大家赶紧跑回小屋。',
    '过了一会儿，雨停了，天边出现了一道彩虹。',
    '到了晚上，月亮出来了，满天都是星星，萤火虫也来了，小动物们都睡着了。',
  ],
  demoOptions: { voice: 'zh-CN-XiaoxiaoNeural', gap: 1500 },
});
voice.on('partial', ({ text }) => follow(text));
voice.on('final', ({ text }) => {
  follow(text, true);
  heard = new Map();
  told = (told + text).slice(-400);
  once.reset();
  mark = book.mark();
});

book.show('tree');
book.show('rabbit');
book.show('sun');
book.write('讲个故事吧，我来搭布景。');

let last = performance.now();
requestAnimationFrame(function loop(now) {
  book.update(Math.min(0.033, (now - last) / 1000));
  last = now;
  requestAnimationFrame(loop);
});
window.__demo = { book };
