import { Vector3 } from 'three';
import { mountHud } from '../shared/hud.js';
import { CATALOG } from './catalog.js';
import { audit, carats, countdown, goesLive, prices } from './logic.js';
import { hear } from './stock.js';
import { Showcase } from './showcase.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};
const yuan = (n) => n.toLocaleString('en-US');

const show = new Showcase($('scene'), CATALOG);
const desk = Object.fromEntries(CATALOG.map((p) => [p.id, { said: new Set(), priced: false, live: false, stock: p.stock }]));
const clips = [];
const alerts = [];
let product = null;
let settled = null; // the product confirmed by the last finished sentence
let alert = null;
let began = 0;
let lineAt = 0;
let counted = 0;
let early = false; // a partial already raised the message; the final may take it back
let held = null; // what the host is talking about instead of the card; prices are not taken until a listed piece is named
let asking = null; // the pieces to choose from while 哪一款 has no answer yet
const seen = [];
const missed = [];
const turns = [];

const now = () => (began ? (performance.now() - began) / 1000 : 0);
const stamp = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function select(p) {
  if (product === p) return;
  product = p;
  $('name').textContent = p.name;
  $('type').textContent = p.type;
  queue = [];
  point = null;
  show.show(p.id);
  $('facts').replaceChildren(...p.points.map((f) => {
    const li = el('li', desk[p.id].said.has(f.id) ? 'said' : '');
    li.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8"/><path d="M4 10.5l4 4 8-9"/></svg>';
    li.append(f.title);
    li.dataset.id = f.id;
    return li;
  }));
  paintPrice();
}

const rows = Object.fromEntries(CATALOG.map((p, i) => {
  const b = el('button');
  const words = el('span');
  words.append(el('b', '', p.type), el('small'));
  b.append(show.stills[p.id], words);
  b.dataset.n = i + 1;
  b.title = `${i + 1} 号：${p.name}`;
  b.onclick = () => choose(p);
  const li = el('li');
  li.append(b);
  $('shelf').append(li);
  return [p.id, b];
}));

function paintShelf(maybe = []) {
  for (const p of CATALOG) {
    const { stock } = desk[p.id];
    const b = rows[p.id];
    b.className = [p === product && 'now', maybe.includes(p) && 'maybe', !stock && 'sold'].filter(Boolean).join(' ');
    b.setAttribute('aria-pressed', p === product);
    b.querySelector('small').textContent = `¥${yuan(p.price)} · ${stock ? `剩 ${stock}` : '售罄'}`;
  }
  $('tip').textContent = held ? '先说名字，再报价' : '说出名字就切换';
  $('tip').className = held ? 'held' : '';
}

let noticeTimer = 0;
/** A short message for the host; `offers` are pieces to say or tap instead. */
function notify(title, body, offers = [], maybe = [], stay = 8000) {
  clearTimeout(noticeTimer);
  const picks = el('div');
  picks.append(...new Set(offers.filter(Boolean)).values().map((p) => {
    const b = el('button', '', asking ? `继续讲${p.type}` : p.type);
    b.onclick = () => choose(p);
    if (!asking?.includes(p)) return b;
    const from = show.stills[p.id];
    const still = el('canvas');
    still.width = from.width;
    still.height = from.height;
    still.getContext('2d').drawImage(from, 0, 0);
    const words = el('span');
    words.append(el('b', '', p.type), el('small', '', `第 ${asking.indexOf(p) + 1} 款 · ¥${yuan(p.price)}`));
    b.className = 'pick';
    b.replaceChildren(still, words);
    return b;
  }));
  $('notice').replaceChildren(el('strong', '', title), el('p', '', body), picks);
  $('notice').hidden = false;
  $('alert').hidden = !alert;
  paintShelf(maybe);
  noticeTimer = setTimeout(hush, stay);
}
function hush() {
  clearTimeout(noticeTimer);
  $('notice').hidden = true;
  $('alert').hidden = false;
  paintShelf();
}
const ask = (body, extra = []) => notify(`${held}有 ${asking.length} 款，说哪一款？`, body, [...asking, ...extra], asking, 20000);
const tellSold = (p) => notify(`${p.type}已售罄`, '卡片已标出售罄，不能再下单。', [CATALOG.find((q) => q !== p && desk[q.id].stock)]);

/** The piece the host is now talking about, whether named or tapped. */
function settle(p) {
  const fresh = p !== settled;
  select(p);
  settled = p;
  if (!fresh) return;
  seen.push(p.id);
  clip(`${p.name} 上场`);
}
function choose(p) {
  held = asking = null;
  hush();
  if (began) {
    lineAt = now();
    settle(p);
  } else select(p);
  paintShelf();
  if (!desk[p.id].stock) tellSold(p);
}

function paintPrice() {
  const d = desk[product.id];
  const box = $('price');
  box.className = d.priced ? 'on' : '';
  if (d.priced) box.replaceChildren(el('s', '', `原价 ${yuan(product.list)}`), el('b', '', `¥${yuan(product.price)}`));
  else box.replaceChildren(el('span', 'hid', '价格等主播报出'));
  const o = $('order');
  o.className = d.live ? 'on' : '';
  o.disabled = d.stock === 0;
  o.textContent = d.stock ? `模拟下单，剩 ${d.stock} 件` : '已售罄';
  $('sold').hidden = d.stock > 0;
  paintShelf();
}
$('order').onclick = () => {
  desk[product.id].stock--;
  paintPrice();
};

function tell(a) {
  alert = a;
  $('alert').hidden = !a && !$('notice').hidden;
  const box = $('alert');
  box.className = a ? 'bad' : '';
  box.replaceChildren(...(a ? [el('strong', '', a.title), el('p', '', a.body), el('small', '', a.basis)] : [el('strong', '', '目前没有问题'), el('p', '', '报错价格、克拉数或说到敏感词，这里会马上提醒。')]));
}

function clip(title, bad = false, start = lineAt) {
  clips.push({ start: +start.toFixed(1), end: +now().toFixed(1), product: product.name, title, alert: bad });
  const li = el('li', bad ? 'bad' : '');
  li.append(el('time', '', stamp(start)), el('span', '', title));
  $('clips').append(li);
  $('clips').scrollTop = 1e6;
  $('export').disabled = false;
}
$('export').onclick = () => {
  const a = el('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ clips }, null, 2)], { type: 'application/json' }));
  a.download = 'live-clips.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

let queue = [];
let point = null;
let pointAt = 0;
function mention(text) {
  for (const f of product.points) {
    const d = desk[product.id];
    if (!f.heard.test(text) || d.said.has(f.id)) continue;
    d.said.add(f.id);
    $('facts').querySelector(`[data-id=${f.id}]`).className = 'said';
    queue.push(f);
  }
}
function advance() {
  const age = performance.now() - pointAt;
  if (point && age < (queue.length ? 1900 : 5200)) return;
  point = queue.shift() ?? null;
  pointAt = performance.now();
  show.look(point);
  if (point) {
    $('note').querySelector('b').textContent = point.title;
    $('note').querySelector('span').textContent = point.note;
  }
}

function digit(n) {
  if (n <= counted) return;
  // A partial may jump straight from "三" to "三二一"; still show every beat.
  for (let k = counted + 1; k <= n; k++) setTimeout(() => {
    const s = el('span', '', String(4 - k));
    $('count').append(s);
    s.onanimationend = () => s.remove();
  }, (k - counted - 1) * 260);
  counted = n;
}

const LINES = [
  { text: '欢迎来到直播间！先看这枚红宝石戒指，颜色是鸽血红，主石两克拉。', gap: 2200 },
  { text: '旁边一圈小钻围镶，戒托用的是18K白金。', gap: 2600 },
  { text: '这颗宝石以后一定会升值。', gap: 1500 },
  { text: '今天直播间只要一万零八百元！', gap: 1500 },
  { text: '说错了，直播价是一万两千八百元。', gap: 1500 },
  { text: '来，三，二，一，上链接！', gap: 2600 },
  { text: '有想看项链的吗？', gap: 2600 },
  { text: '先看这条钻石项链，主石一克拉，你看这个火彩。', gap: 3400 },
  { text: '再看这只翡翠手镯，冰种，还带着飘绿花。', gap: 3600 },
  { text: '有姐妹问，黄金戒指有吗？', gap: 3000 },
  { text: '今天没有，不过这条海水珍珠项链，每一颗都是正圆，光泽特别好。', gap: 3400 },
  { text: '这对祖母绿耳坠，用的是阶梯式切割。', gap: 3000 },
  { text: '有需要手链的吗？', gap: 2600 },
  { text: '这条蓝宝石手链，皇家蓝，直播价一万五千八百元。', gap: 2500 },
];

const voice = await mountHud({ placeholder: '像平时直播一样讲，画面会跟着你走', demo: LINES, demoOptions: { voice: 'zh-CN-XiaoxiaoNeural' } });

voice.on('state', ({ value }) => {
  if ((value === 'listening' || value === 'demo') && !began) began = performance.now();
});
voice.on('speech', () => (lineAt = now()));
const listen = (text, final) => hear(text, CATALOG, { current: settled ?? product, seen, final, asking, inStock: (p) => desk[p.id].stock > 0 });
const lost = ({ missing: m }) => notify(`没有上架：${m.name}`, m.near ? '卡片没换，价格先不记。可以说：' : '卡片没换，价格先不记。', [m.near, settled ?? product]);

voice.on('partial', ({ text }) => {
  const h = listen(text, false);
  if (h.item) select(h.item);
  if (h.missing) {
    early = true;
    return lost(h);
  }
  if (held && !h.item) return;
  mention(h.claim);
  digit(countdown(text));
});
voice.on('final', ({ text }) => {
  counted = 0;
  if (!text) return;
  // A partial may have misheard a name and changed the piece; the finished sentence decides.
  const h = listen(text, true);
  const p = h.item ?? settled ?? product;
  if (h.item || h.closed || h.missing) held = asking = null;
  const blocked = held;
  settle(p);
  const claim = blocked ? '' : h.claim;
  mention(claim);
  const { alerts: found, priced } = audit(text, p, claim);
  alerts.push(...found);
  for (const a of found) clip(a.title, true);
  const d = desk[p.id];
  if (priced) {
    if (!d.priced) clip(`报价 ${yuan(p.price)} 元`);
    d.priced = true;
    show.flash = 0.5;
  }
  if (goesLive(claim) && !d.live) {
    if (!d.stock) found.push({ key: 'order', title: `${p.type}已售罄`, body: '没有库存，链接不会打开', basis: '货盘核对' });
    else if (d.priced) {
      d.live = true;
      show.burst();
      clip('上链接');
    } else found.push({ key: 'order', title: '还没报价就上链接', body: '先报出直播价，链接才会打开', basis: '上架流程' });
  }
  if (h.missing) {
    held = h.missing.name;
    missed.push({ name: held, card: p.id });
  } else if (h.many) {
    held = h.many[0].type.slice(-2);
    asking = h.many;
  }
  turns.push({ text, card: p.id, asking: asking?.map((x) => x.id) ?? null });
  paintPrice();
  if (found.length) tell(found[0]);
  else if (alert && (alert.key !== 'price' || priced)) tell(null);

  if (h.missing) lost(h);
  else if (h.many) ask(`说“${asking[0].type.slice(0, -2)}的”或“第一款”，也可以点。`);
  else if (h.also) notify(`正在讲${p.type}`, '想换一款，说名字或点一下：', h.also, h.also);
  else if (h.end) notify('已经是最后一款', '说名字可以回到前面的商品。');
  else if (blocked && (prices(text).length || carats(text).length || goesLive(text))) asking ? ask('刚才的话没有记到卡片上，先选一款。', [p]) : notify('这句没有记到卡片上', `刚才说的是${blocked}。要接着讲，先说：`, [p]);
  else if (h.item && !d.stock) tellSold(p);
  else if (h.item || h.closed || early) hush();
  early = false;
});

tell(null);
select(CATALOG[0]);

const spot = new Vector3();
let last = performance.now();
requestAnimationFrame(function loop(t) {
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  advance();
  show.draw(dt);
  $('note').className = point ? 'on' : '';
  $('leader').setAttribute('class', point ? 'on' : '');
  if (point) {
    show.anchor(point.at, spot);
    const narrow = show.w < 700;
    const nx = narrow ? show.w - 178 : Math.min(show.w - 285, show.w * 0.71);
    const ny = narrow ? show.h * 0.2 : show.h * 0.24;
    $('note').style.transform = `translate(${nx}px, ${ny}px)`;
    const y = ny + (narrow ? 82 : 96);
    $('leader').querySelector('path').setAttribute('d', `M${spot.x} ${spot.y}L${nx - 26} ${y}H${nx + (narrow ? 160 : 230)}`);
    $('leader').querySelector('circle').setAttribute('cx', spot.x);
    $('leader').querySelector('circle').setAttribute('cy', spot.y);
  }
  requestAnimationFrame(loop);
});
window.__demo = { desk, clips, alerts, missed, turns, show, get product() { return product?.id; } };
