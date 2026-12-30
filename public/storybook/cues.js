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
  bear: { kind: 'actor', words: ['小熊', '大熊', '棕熊'] },
  girl: { kind: 'actor', words: ['小女孩', '女孩', '小姑娘', '公主'] },
  cat: { kind: 'actor', words: ['小猫', '猫咪', '花猫'] },
  dragon: { kind: 'actor', words: ['恐龙', '小龙', '巨龙'] },
  whale: { kind: 'actor', words: ['鲸鱼', '大鱼'] },
  turtle: { kind: 'actor', words: ['乌龟'] },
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

const LEAVING = '(?:不见|消失|走了|离开|落下|落山|下山|飞走|停了|融化|躲)';
const DIGIT = { 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 几: 3 };
const HIDE_ALIAS = { rain: ['雨'], snow: ['雪'], wind: ['风'], sun: ['太阳'], moon: ['月亮'] };
const LOOKUP = Object.entries(CAST)
  .flatMap(([id, c]) => c.words.map((w) => ({ id, w })))
  .sort((a, b) => b.w.length - a.w.length);

/** Everything the narration has called for so far, in spoken order. */
export function cues(text) {
  const used = new Array(text.length).fill(false);
  const out = [];
  for (const { id, w } of LOOKUP) {
    for (let i = text.indexOf(w); i >= 0; i = text.indexOf(w, i + w.length)) {
      if (used.slice(i, i + w.length).some(Boolean)) continue;
      used.fill(true, i, i + w.length);
      const lead = text.slice(Math.max(0, i - 6), i);
      const m = lead.match(/([一两二三四五六七八九十几])[只个棵座朵条艘位片颗头匹][^，。！？,.!?]{0,3}$/);
      const crowd = /(?:许多|好多|很多|一群|满天)[^，。！？]{0,3}$/.test(lead) ? 5 : 0;
      const n = Math.min(7, m ? DIGIT[m[1]] : crowd || CAST[id].many?.[w] || 1);
      out.push({ id, at: i, type: 'show', n });
    }
  }
  for (const [id, c] of Object.entries(CAST)) {
    if (c.kind === 'light') continue;
    const m = text.match(new RegExp(`(?:${[...c.words, ...(HIDE_ALIAS[id] || [])].join('|')})[^，。！？,.!?]{0,4}${LEAVING}`));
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
