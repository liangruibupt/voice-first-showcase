import { Vector3 } from 'three';
import { mountHud } from '../shared/hud.js';
import { CATALOG } from './catalog.js';
import { audit, countdown, goesLive, mentioned } from './logic.js';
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
}
$('order').onclick = () => {
  desk[product.id].stock--;
  paintPrice();
};

function tell(a) {
  alert = a;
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
  { text: '接下来看这条钻石项链，主石一克拉，你看这个火彩。', gap: 3400 },
  { text: '再看这只翡翠手镯，冰种，还带着飘绿花。', gap: 3600 },
  { text: '这条海水珍珠项链，每一颗都是正圆，光泽特别好。', gap: 3400 },
  { text: '这对祖母绿耳坠，用的是阶梯式切割。', gap: 3000 },
  { text: '最后是这条蓝宝石手链，皇家蓝，直播价一万五千八百元。', gap: 2500 },
];

const voice = await mountHud({ placeholder: '像平时直播一样讲，画面会跟着你走', demo: LINES, demoOptions: { voice: 'zh-CN-XiaoxiaoNeural' } });

voice.on('state', ({ value }) => {
  if ((value === 'listening' || value === 'demo') && !began) began = performance.now();
});
voice.on('speech', () => (lineAt = now()));
voice.on('partial', ({ text }) => {
  const p = mentioned(text, CATALOG);
  if (p) select(p);
  mention(text);
  digit(countdown(text));
});
voice.on('final', ({ text }) => {
  counted = 0;
  if (!text) return;
  // A partial may have misheard a name and changed the piece; the finished sentence decides.
  const p = mentioned(text, CATALOG) ?? settled ?? product;
  const fresh = p !== settled;
  select(p);
  settled = p;
  if (fresh) clip(`${p.name} 上场`);
  mention(text);
  const { alerts: found, priced } = audit(text, p);
  alerts.push(...found);
  for (const a of found) clip(a.title, true);
  const d = desk[p.id];
  if (priced) {
    if (!d.priced) clip(`报价 ${yuan(p.price)} 元`);
    d.priced = true;
    show.flash = 0.5;
  }
  if (goesLive(text) && !d.live) {
    if (d.priced) {
      d.live = true;
      show.burst();
      clip('上链接');
    } else found.push({ key: 'order', title: '还没报价就上链接', body: '先报出直播价，链接才会打开', basis: '上架流程' });
  }
  paintPrice();
  if (found.length) tell(found[0]);
  else if (alert && (alert.key !== 'price' || priced)) tell(null);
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
window.__demo = { desk, clips, alerts, show, get product() { return product?.id; } };
