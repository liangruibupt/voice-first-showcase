import { mountHud } from '../shared/hud.js';
import { OncePerUtterance } from '../shared/voice.js';
import { CAST, cues, forget, headcount, idOf, learn, outcome } from './cues.js';
import { Book } from './book.js';
import { LOOKS } from './looks.js';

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

/** New characters: once a sentence is final, ask who else is in it and have them drawn while the story goes on. */
let casting = Promise.resolve();
const known = (id) => Object.hasOwn(CAST, id);
const post = async (path, body) => {
  const res = await fetch(`/api/storybook/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error((await res.json()).error);
  return res;
};
const complain = (message) => voice.dispatchEvent(new CustomEvent('fault', { detail: { message } }));

/** What to draw for each figure without a ready-made cut-out: id → { label, order }. */
const roster = new Map();

/** Resolves to whether the drawing was finished. */
async function draw(id) {
  const { label, order } = roster.get(id);
  const sheet = book.sketch(id, label);
  try {
    const res = await post('draw', order);
    let done = false;
    let buf = '';
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    for (let r = await reader.read(); !r.done; r = await reader.read()) {
      const rows = (buf + r.value).split('\n');
      buf = rows.pop();
      for (const shape of rows.map((row) => JSON.parse(row))) {
        if (shape.done) done = true;
        else {
          sheet.glue(shape);
          // The model's output arrives in bursts; the gluing should still be seen.
          await new Promise((go) => setTimeout(go, 35));
        }
      }
    }
    if (!done) throw new Error('Drawing was cut short');
    sheet.finish();
    return true;
  } catch (e) {
    console.warn(label, e.message);
    sheet.drop();
    return false;
  }
}

// Drawing starts when a figure first steps on stage: whoever only ever appears riding is never drawn alone.
book.onblank = async (id) => {
  if (await draw(id) || book.poses.has(id)) return;
  forget(id);
  complain(`“${roster.get(id).label}”没画出来，再说一次试试`);
};

/** Colours and clothes, so that a figure looks the same alone and in a picture with others. */
const looks = (id) => LOOKS[id] ?? [roster.get(id)?.order.look, book.colours.has(id) && `colours ${book.colours.get(id).join(' ')}`].filter(Boolean).join(', ');

/** Riding only looks right as one picture. While it is drawn, figures that exist already sit on each other as they are. */
async function ride(a, b, { who, what }, text, born) {
  const together = () => {
    book.show(a, 1, born);
    book.show(b, 1, born);
    book.place(a, 'ride', b);
  };
  const id = book.pose(a, b);
  if (!id) return together();
  if (book.ready(id)) return book.unite(id, born);
  const verb = text.includes('骑') ? '骑' : '坐';
  roster.set(id, { label: `${who}${verb}${what}`, order: { name: who, look: looks(a), kind: book.poses.get(id).kind, ride: { verb, name: what, look: looks(b) } } });
  if (!book.ready(a) || !book.ready(b)) return book.unite(id, born);
  together();
  if (!book.textures.has(id) && await draw(id) && book.rides(a, b)) book.unite(id, born);
}

/** `cued`: who the words already brought on; `was`: the scene before this sentence. */
async function invite(text, { cued, was, pageNo }) {
  const born = was.scene + 1;
  const { cast, places } = await (await post('cast', { text })).json();
  const ids = new Map();
  for (const c of cast) {
    const id = c.as ?? `new:${c.name}`;
    ids.set(c.name, id);
    if (c.gone && !known(id)) continue;
    const fresh = !known(id);
    learn(c.name, id, { kind: c.kind, h: c.h }, text);
    if (fresh) roster.set(id, { label: c.name, order: { name: c.name, look: c.look, kind: c.kind } });
  }
  // The story has moved on to another page: the words are learnt, but nobody walks in late.
  if (book.pageNo !== pageNo) return;
  const now = cues(text);
  const end = new Map(outcome(now).map((c) => [c.id, c]));
  // 大熊猫 first sounded like 大熊; send that bear away again.
  for (const id of cued) {
    if (now.some((c) => c.type === 'show' && c.id === id)) continue;
    if (id in book.fx) book.weather[id] = was.weather[id];
    else book.hide(id, born);
  }
  const who = (name) => ids.get(name) ?? idOf(text, name);
  const off = (id) => end.get(id)?.type === 'hide' || cast.some((c) => c.gone && ids.get(c.name) === id);
  const count = (id, name) => end.get(id)?.n ?? headcount(text, text.indexOf(name));
  const rides = places.filter((p) => p.rel === 'ride').map((p) => ({ p, a: who(p.who), b: who(p.what) }));
  const couples = rides.filter(({ p, a, b }) => a && b && !off(a) && !off(b) && count(a, p.who) === 1 && count(b, p.what) === 1
    && rides.every((o) => o.p === p || ![o.a, o.b].some((id) => id === a || id === b)));
  const coupled = new Set(couples.flatMap(({ a, b }) => [a, b]));
  for (const c of cast) {
    const id = ids.get(c.name);
    if (coupled.has(id)) continue;
    // Cued words were acted on as they were spoken, and a newer sentence may have moved on since.
    if (cued.has(id)) continue;
    if (off(id)) book.hide(id);
    else book.show(id, count(id, c.name), born);
  }
  for (const { p, a, b } of couples) ride(a, b, p, text, born);
  for (const p of places) {
    if (couples.some((c) => c.p === p)) continue;
    const [a, b] = [who(p.who), who(p.what)];
    if (!a || !b) continue;
    // 躲起来 sends the rabbit off, but 躲在大树后面 says where it went.
    if (p.rel === 'behind' && end.get(a)?.type === 'hide') book.show(a, 1, born);
    book.place(a, p.rel, b);
  }
}

const voice = await mountHud({
  placeholder: '讲个故事吧，从“从前”开始',
  demo: [
    '从前，在一座大山脚下，有一片森林。',
    '森林里住着三只小兔子，还有一只狐狸。',
    '忽然天上飘来乌云，下雨了，大家赶紧跑回小屋。',
    '过了一会儿，雨停了，天边出现了一道彩虹。',
    { text: '这时候，一只长颈鹿骑着一辆红色的自行车，从彩虹下面经过。', gap: 9000 },
    '到了晚上，月亮出来了，满天都是星星，萤火虫也来了，小动物们都睡着了。',
  ],
  demoOptions: { voice: 'zh-CN-XiaoxiaoNeural', gap: 1500 },
});
voice.on('partial', ({ text }) => follow(text));
voice.on('final', ({ text }) => {
  follow(text, true);
  if (voice.live && text.trim()) {
    const at = { cued: new Set(cues(text).filter((c) => c.type === 'show').map((c) => c.id)), was: mark, pageNo: book.pageNo };
    casting = casting.then(() => invite(text, at)).catch((e) => {
      console.warn('cast', e.message);
      complain('新角色暂时来不了，其他角色照常出场');
    });
  }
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
