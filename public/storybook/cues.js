/** kind: sky hangs from strings · back/mid/actor stand on the page · weather and light change the whole scene */
export const CAST = {
  mountain: { kind: 'back', words: ['大山', '雪山', '高山', '山坡', '山谷', '山上', '山脚'] },
  castle: { kind: 'back', words: ['城堡', '宫殿'] },
  rainbow: { kind: 'back', words: ['彩虹'] },
  tree: { kind: 'mid', words: ['森林', '树林', '大树', '小树', '一棵树', '树下', '树上'], many: { 森林: 5, 树林: 4 } },
  house: { kind: 'mid', words: ['房子', '小屋', '木屋', '家里', '回家', '村庄', '村子'] },
  flower: { kind: 'mid', words: ['花朵', '鲜花', '小花', '开花', '花园', '花儿'], many: { 花园: 4, 花儿: 3 } },
  mushroom: { kind: 'mid', words: ['蘑菇'] },
  boat: { kind: 'mid', words: ['小船', '帆船', '大船'] },
  rabbit: { kind: 'actor', words: ['兔子', '小兔', '白兔'] },
  fox: { kind: 'actor', words: ['狐狸'] },
  bear: { kind: 'actor', words: ['小熊', '大熊', '棕熊', '狗熊'] },
  girl: { kind: 'actor', words: ['小女孩', '女孩', '小姑娘', '公主'] },
  cat: { kind: 'actor', words: ['小猫', '猫咪', '花猫'] },
  dragon: { kind: 'actor', words: ['恐龙', '小龙', '巨龙'] },
  whale: { kind: 'actor', words: ['鲸鱼', '大鱼'] },
  turtle: { kind: 'actor', words: ['乌龟'] },
  horse: { kind: 'actor', words: ['小马驹', '小马', '大马', '白马', '黑马', '骏马', '马儿', '匹马', '骑马'] },
  dog: { kind: 'actor', words: ['狗狗', '小狗', '大狗', '黄狗', '黑狗', '白狗', '花狗', '只狗', '条狗'] },
  frog: { kind: 'actor', words: ['青蛙', '小蛙'] },
  hedgehog: { kind: 'actor', words: ['刺猬'] },
  duck: { kind: 'actor', words: ['鸭子', '小鸭', '鸭鸭', '黄鸭', '只鸭'] },
  pig: { kind: 'actor', words: ['小猪', '猪猪', '大猪', '胖猪', '只猪', '头猪'] },
  elephant: { kind: 'actor', words: ['大象', '小象'] },
  boy: { kind: 'actor', words: ['小男孩', '男孩'] },
  astronaut: { kind: 'actor', words: ['宇航员', '航天员', '太空人'] },
  train: { kind: 'actor', words: ['火车', '列车'] },
  pond: { kind: 'mid', words: ['池塘', '水池', '水塘', '荷塘', '鱼塘'] },
  plane: { kind: 'sky', words: ['飞机', '客机'] },
  sun: { kind: 'sky', words: ['太阳', '阳光'] },
  moon: { kind: 'sky', words: ['月亮', '月光'] },
  star: { kind: 'sky', words: ['星星', '星空', '繁星'], many: { 星星: 5, 星空: 7, 繁星: 7 } },
  cloud: { kind: 'sky', words: ['白云', '云朵', '乌云', '云彩'] },
  bird: { kind: 'sky', words: ['小鸟', '鸟儿'] },
  balloon: { kind: 'sky', words: ['气球', '热气球'] },
  rain: { kind: 'weather', words: ['下雨', '大雨', '小雨', '雨点', '雨水'] },
  snow: { kind: 'weather', words: ['下雪', '大雪', '雪花'] },
  wind: { kind: 'weather', words: ['刮风', '大风', '风吹', '落叶'] },
  firefly: { kind: 'weather', words: ['萤火虫'] },
  night: { kind: 'light', words: ['晚上', '夜晚', '天黑', '夜里', '深夜', '睡觉', '睡着'] },
  day: { kind: 'light', words: ['早上', '早晨', '清晨', '天亮', '第二天'] },
};

/** Longer words that merely contain a cue: 大马路 is no 大马. They show nothing, unless the storyteller teaches them. */
const DECOYS = ['大马路', '小马路', '小马虎', '小马达', '大马桶', '小马桶', '小马甲', '小马扎', '大马蜂', '小马蜂', '白马王子', '青蛙王子', '飞机场', '飞机票', '直升飞机', '火车站', '火车票', '列车员', '列车长', '喷水池', '大象征', '大象棋', '小象棋', '大猪蹄', '小猪蹄', '小鸭梨'];

const LEAVING = '(?:不见|消失|走了|离开|落下|落山|下山|飞走|停了|融化|躲(?:起来|开|走))';
const DIGIT = { 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 几: 3 };
const MEASURES = '只个棵座朵条艘位片颗头匹辆架台张把列块';
const COUNTED = new RegExp(`([${Object.keys(DIGIT).join('')}])[${MEASURES}][^，。！？,.!?]{0,3}$`);
const HIDE_ALIAS = { rain: ['雨'], snow: ['雪'], wind: ['风'], sun: ['太阳'], moon: ['月亮'] };
const BUILT_IN = new Set(Object.values(CAST).flatMap((c) => c.words));
const words = () => Object.entries(CAST)
  .flatMap(([id, c]) => c.words.map((w) => ({ id, w, learned: !BUILT_IN.has(w) })))
  .concat(DECOYS.map((w) => ({ w, learned: false })))
  .sort((a, b) => b.w.length - a.w.length || b.learned - a.learned);
let lookup = words();

export const RELATIONS = ['ride', 'on', 'behind', 'down'];
export const isName = (s) => typeof s === 'string' && /^[\p{L}\p{N}]{1,12}$/u.test(s);

/** Adds a word the storyteller used; from then on it cues instantly, like the built-in ones. */
export function learn(name, id, look, text = '') {
  CAST[id] ??= { ...look, words: [] };
  // A bare 马 would also match 马上, so a single character needs a companion: 小马, or the 匹马 of this very sentence.
  const forms = name.length > 1 ? [name] : ['小', '大', '老', ...MEASURES].map((c) => c + name).filter((w, i) => i < 3 || text.includes(w));
  CAST[id].words.push(...forms.filter((w) => !BUILT_IN.has(w) && !CAST[id].words.includes(w)));
  lookup = words();
}

export function forget(id) {
  delete CAST[id];
  lookup = words();
}

/** False when every mention of the name was already understood: 小兔子 ends in 兔子, but 大熊猫 does not end in 大熊. */
export function isNews(text, name) {
  return mentions(text, name).includes(undefined);
}

/** Who a name in this sentence stands for: in 躲在大树后面 the name 树 is the tree. */
export const idOf = (text, name) => mentions(text, name).find(Boolean)?.id;

function mentions(text, name) {
  const known = cues(text).filter((c) => c.type === 'show');
  const out = [];
  for (let i = text.indexOf(name); i >= 0; i = text.indexOf(name, i + 1)) {
    const end = i + name.length;
    out.push(known.find((c) => c.at + c.w.length >= end && c.at < end && (c.at <= i || c.at + c.w.length === end)));
  }
  return out;
}

/** "三只", "两匹高大的" or "一群" just before position i. */
export function headcount(text, i, one = 1) {
  const lead = text.slice(Math.max(0, i - 6), i);
  const m = lead.match(COUNTED);
  return Math.min(7, m ? DIGIT[m[1]] : /(?:许多|好多|很多|一群|满天)[^，。！？]{0,3}$/.test(lead) ? 5 : one);
}

const KINDS = new Set(['sky', 'back', 'mid', 'actor']);

/**
 * The model tends to call a dog a cat. Accept "the same figure" only when the noun ends like one of its words (野兔 as 兔子, but not 小狗 as 小猫)
 * and both hang in the sky or both stand on the page. Refusing is safe: the thing is simply drawn anew.
 */
function alias(id, { name, kind }) {
  const c = Object.hasOwn(CAST, id ?? '') && CAST[id];
  if (!c || !KINDS.has(c.kind) || (kind === 'sky') !== (c.kind === 'sky')) return null;
  return c.words.join('').replace(/[小大花车]/g, '').includes(name.at(-1)) ? id : null;
}

export function sanitizeCast(raw, text) {
  const list = (v) => (Array.isArray(v) ? v : []);
  const cast = list(raw?.cast)
    .filter((c) => isName(c?.name) && KINDS.has(c.kind) && isNews(text, c.name))
    .slice(0, 4)
    .map((c) => ({
      name: c.name,
      as: alias(c.same_as, c),
      kind: c.kind,
      h: Math.min(4.6, Math.max(0.7, Number(c.size) || 2)),
      look: String(c.look ?? '').slice(0, 60),
      gone: c.gone === true,
    }));
  const places = list(raw?.places).filter((p) => isName(p?.who) && isName(p.what) && p.who !== p.what && RELATIONS.includes(p.rel)).slice(0, 4);
  return { cast, places };
}

/** Everything the narration has called for so far, in spoken order. */
export function cues(text) {
  const used = new Array(text.length).fill(false);
  const out = [];
  let plain = text;
  for (const { id, w } of lookup) {
    for (let i = text.indexOf(w); i >= 0; i = text.indexOf(w, i + w.length)) {
      if (used.slice(i, i + w.length).some(Boolean)) continue;
      used.fill(true, i, i + w.length);
      if (!id) {
        plain = plain.slice(0, i) + '□'.repeat(w.length) + plain.slice(i + w.length);
        continue;
      }
      // In 匹马 the measure word belongs to the count: 三匹马.
      const own = w.length === 2 && MEASURES.includes(w[0]) ? 1 : 0;
      const n = headcount(text, i + own, CAST[id].many?.[w]);
      out.push({ id, at: i, w, type: 'show', n });
    }
  }
  for (const [id, c] of Object.entries(CAST)) {
    if (c.kind === 'light') continue;
    const m = plain.match(new RegExp(`(?:${[...c.words, ...(HIDE_ALIAS[id] || [])].join('|')})[^，。！？,.!?]{0,4}${LEAVING}`));
    if (m) out.push({ id, at: m.index + m[0].length, type: 'hide', n: 1 });
  }
  const turn = text.match(/翻页|下一页|从前|很久以前/);
  if (turn) out.push({ id: 'page', at: turn.index, type: 'turn', n: 1 });
  const act = text.match(/跑|跳|追|飞奔|开心/);
  if (act) out.push({ id: 'run', at: act.index, type: 'act', n: 1 });
  return out.sort((a, b) => a.at - b.at);
}

/** Where each character ends up once a sentence is final: its last cue only, in spoken order. */
export function outcome(found) {
  const last = new Map();
  for (const c of found) if (c.type === 'show' || c.type === 'hide') last.set(c.id, c);
  return [...last.values()].sort((a, b) => a.at - b.at);
}
