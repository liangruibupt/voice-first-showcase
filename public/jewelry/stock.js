/** Works out which piece the host means, and notices pieces that are not in stock. Local rules only, so it can run on every partial. */

const KINDS = {
  band: '对戒|婚戒|情侣戒指?',
  ring: '戒指|指环|戒子|戒(?![指托臂圈面])',
  stud: '耳钉|耳夹',
  earring: '耳坠子?|耳环|耳饰|耳线',
  bracelet: '手链|手串|手环',
  bangle: '手镯|镯子|镯(?!子)',
  pendant: '吊坠|挂坠|坠子|挂件|平安扣|玉佩',
  necklace: '项链|颈链|锁骨链|毛衣链',
  anklet: '脚链|脚镯',
  brooch: '胸针|胸花',
  hair: '发簪|簪子|发钗|发夹',
  watch: '手表|腕表',
  cuff: '袖扣',
  crown: '皇冠',
  chain: '链子|链(?![子条接路])',
};
const NEAR = { band: ['ring'], stud: ['earring'], pendant: ['necklace'], necklace: ['pendant'], bracelet: ['bangle'], bangle: ['bracelet'], chain: ['necklace', 'bracelet'], anklet: ['bracelet'] };
const kindOf = (word) => Object.keys(KINDS).find((k) => new RegExp(`^(?:${KINDS[k]})$`).test(word));

// Materials the catalogue does not carry. The one-character ones only count when a kind follows.
const OTHERS = [
  '(?:粉|黄|紫|绿|黑|橙|彩)色?(?:红宝石|蓝宝石|宝石|钻石?|珍珠|水晶|翡翠)', '(?:培育|人造|人工)(?:钻石?|宝石)', '(?:淡水|南洋|大溪地|仿)珍珠', '海蓝宝石?', '紫罗兰翡翠',
  '和田玉', '[白青碧墨岫]玉', '蓝田玉', '玉髓', '玛瑙', '南红', '琥珀', '蜜蜡', '珊瑚', '绿?松石', '碧玺', '坦桑石', '托帕石', '石榴石', '月光石', '黑曜石', '青金石', '橄榄石', '尖晶石', '欧泊', '猫眼石?', '锆石', '莫桑[石钻]', '砗磲', '水晶',
  '沉香', '小叶紫檀', '紫檀', '檀木', '菩提', '朱砂',
  '足金', '黄金', '千足金', '白金', '铂金', '玫瑰金', '彩金', '(?:18|十八)?[Kk]金', '(?:纯|白|925)银',
];
const SHORT = ['(?<![现基资奖押定])金(?!色)', '银(?!色)', '玉'];

const UNIT = '[个款件条只枚对副串]';
const THIS = `(?:[这那][一几两]?|另外?一?|另外那)${UNIT}`;
const MOD = `(?:的|款|色|${THIS}|镶钻|圆条|大颗|单颗|四爪|简约|复古|叠戴|女[款士]|男[款士]|吊坠|[大小细粗长短])`;
const PLAIN = /漂亮|好看|精致|精美|美丽|华丽|优雅|经典|高级|小巧|闪亮|日常|通勤|百搭|显白|气质|新款|宝石|珠宝|镶钻|锁骨|特别|非常|超级|我们的?|[男女][士款]|[很真超大小细粗长短新美的]/g;
const TURN = `(?:看|讲|聊|介绍|换|切|回|轮|接下来|下面|下一${UNIT}|再来|有没有|人问)(?:看|讲|聊|一下|下|到|成|就?是|我们|咱们|的|刚才|之前|前面)*`;
const TAIL = '(?:吧|呢|吗|啊|了|有吗|有没有|有货吗|来[了啦])?';
const BREAK = /[，。！？、；：,.!?;:\s…]/;

const GIFT = new RegExp(`(?:送|赠)(?:你们?|您|大家|姐妹们?)?[一两二三\\d]?${UNIT}?$`);
const STYLING = new RegExp(`(?:配|搭)(?:上|着|了)?[一两]?${UNIT}?$`);
const COMPARED = /(?:(?<![对价百占])比(?![较如例方])|(?<!好)像(?![这是])|不如|超过|胜过|媲美|不输)[^，。]{0,8}$/;
const WITH = /[跟和与同像拿][^，。]{0,6}$/;
const LIKE = /^的?[^，。]{0,3}(?:一样|似的|那么|相比|比|差不多|搭|配|碰|混|放|一起)/;
const OWNED = /(?:(?:自己|家里|妈妈|奶奶|老公|朋友)(?:的|那)|家传|以前|结婚)[^，。问要]{0,9}$/;
const NONE = /(?<!有)(?:没有|没上|不卖|不是)[^，。]{0,3}$/;
const GONE = /^[^，。]{0,4}(?<!有)(?:没有|没货|没上|不卖)/;

const any = (list) => list.map((s) => `(?:${s})`).join('|');
const one = (list) => (list.length === 1 ? list[0] : null);

function clauses(text) {
  const start = (i) => {
    while (i > 0 && !BREAK.test(text[i - 1])) i--;
    return i;
  };
  const end = (i) => {
    while (i < text.length && !BREAK.test(text[i])) i++;
    return i;
  };
  return (from, to) => [text.slice(start(from), from), text.slice(to, end(to)), end(to) === text.length];
}

/** The best piece to offer instead: the same stone first, then the same kind, then a similar kind. */
function closest(gem, kind, catalog, inStock) {
  const left = catalog.filter(inStock);
  const base = gem.replace(/^(?:粉|黄|紫罗兰|紫|黑|橙|彩|淡水|南洋|大溪地|仿|培育|人造|人工)色?/, '');
  return left.find((p) => new RegExp(`^(?:${p.gem})$`).test(base)) ?? left.find((p) => p.kinds.includes(kind)) ?? left.find((p) => NEAR[kind]?.some((k) => p.kinds.includes(k))) ?? null;
}

/**
 * Reads one utterance. Returns
 *   item     the piece named last, or null
 *   missing  { name, near } when the last thing named is not in the catalogue
 *   many     the candidates when the last thing named fits several pieces
 *   closed   the host said that something is not for sale, so the talk is back on the current piece
 *   claim    the part of the text that is about the piece on the card
 * `seen` lists ids already shown, latest last. A partial (`final: false`) only settles what later words cannot change.
 */
export function hear(text, catalog, { current = null, seen = [], final = true, inStock = (p) => p.stock > 0 } = {}) {
  const hits = [];
  let closed = false;
  const around = clauses(text);
  const taken = [...text];
  const settled = (to) => final || text.length - to >= 3;
  const missing = (at, to, name, gem, kind) => settled(to) && hits.push({ at, missing: { name, near: closest(gem, kind, catalog, inStock) } });
  const aside = (before, after) => GIFT.test(before) || STYLING.test(before) || COMPARED.test(before) || (WITH.test(before) && LIKE.test(after));
  /** True when an unlisted thing is only talked about, not offered. */
  const idle = (before, after) => {
    if (NONE.test(before) || GONE.test(after)) return (closed = true);
    return aside(before, after) || OWNED.test(before);
  };

  // 1. Stone + kind: 红宝石戒指, 翡翠吊坠.
  const gems = any([...OTHERS, ...catalog.map((p) => p.gem), ...SHORT]);
  const full = new RegExp(`(${gems})(${MOD}{0,3})(${any(Object.values(KINDS))})(?![盒架袋])`, 'g');
  for (const m of text.matchAll(full)) {
    const [all, gem, , word] = m;
    const to = m.index + all.length;
    taken.fill('·', m.index, to);
    const [before, after] = around(m.index, to);
    if (word === '链' && !final && to === text.length) continue; // may still become 链接
    const kind = kindOf(word);
    const fits = (p, g) => p.kinds.includes(kind) && new RegExp(`^(?:${p.gem})$`).test(g);
    // Lookarounds in `gem` need the real text, so 玉 before 镯 is read with its kind attached.
    const item = catalog.find((p) => p.kinds.includes(kind) && new RegExp(`^(?:${p.gem})${MOD}{0,3}(?:${KINDS[kind]})$`).test(all))
      ?? catalog.find((p) => before.match(/([^和跟与配加]+)[和跟与配加]$/) && fits(p, before.match(new RegExp(`(${p.gem})[和跟与配加]$`))?.[1] ?? ''));
    if (item) {
      if (!aside(before, after) && !NONE.test(before)) hits.push({ at: m.index, item });
    } else if (current?.metal?.test(gem) && current.kinds.includes(kind)) hits.push({ at: m.index, item: current });
    else if (!idle(before, after)) missing(m.index, to, all.replace(/的/g, ''), gem, kind);
  }
  const rest = taken.join('');

  // 2. The stone alone, when the sentence is clearly turning to it: 那个红宝石的, 接下来是翡翠.
  const lead = new RegExp(`(?:${TURN}(?:${THIS}|[一这那])?|${THIS})$`);
  const unit = new RegExp(`(?:${THIS}|[这那一][条款只枚对件副串])$`);
  const done = new RegExp(`^的?${TAIL}$`);
  const pointed = new RegExp(`^(?:[这那]${UNIT}|来[了啦]|[上登]场)`);
  for (const m of rest.matchAll(new RegExp(any([...OTHERS, ...catalog.map((p) => p.gem)]), 'g'))) {
    const to = m.index + m[0].length;
    const [before, after, last] = around(m.index, to);
    if (/^切/.test(after) || aside(before, after)) continue;
    const ends = done.test(after) && (final || !last);
    const led = lead.test(before);
    const item = catalog.find((p) => new RegExp(`^(?:${p.gem})$`).test(m[0]));
    if (!item) {
      if (led && ends && !current?.metal?.test(m[0]) && !idle(before, after)) missing(m.index, to, m[0], m[0]);
      continue;
    }
    if (NONE.test(before) || !settled(to)) continue;
    const measured = unit.test(before) && !/个$/.test(before);
    if (pointed.test(after) || (led && (measured || (ends && (!item.accent || /^的/.test(after)))))) hits.push({ at: m.index, item });
  }

  // 3. The piece's own name: 看看春水.
  for (const p of catalog) for (const m of rest.matchAll(new RegExp(p.alias, 'g'))) {
    const [before, after] = around(m.index, m.index + m[0].length);
    if (!aside(before, after) && (lead.test(before) || pointed.test(after) || (!before && done.test(after)))) hits.push({ at: m.index, item: p });
  }

  // 4. The kind alone: 刚才那条项链, 看看戒指.
  const alone = any(Object.entries(KINDS).filter(([k]) => k !== 'chain').map(([, s]) => s));
  for (const m of rest.matchAll(new RegExp(`(?:${alone})(?![盒架袋])`, 'g'))) {
    const to = m.index + m[0].length;
    const [before, after, last] = around(m.index, to);
    const kind = kindOf(m[0]);
    const lastCue = [...before.matchAll(new RegExp(`(?:${TURN})(?:${THIS}|一${UNIT})?|刚才的?(?:${THIS})?|${THIS}`, 'g'))].at(-1);
    const words = lastCue ? before.slice(lastCue.index + lastCue[0].length) : before;
    const bare = !before && done.test(after) && (final || !last);
    if ((!lastCue && !bare) || words.length > 6 || !settled(to) || m[0].length < 2) continue;
    if (aside(before, after)) continue;
    const measured = new RegExp(`(?:${THIS}|一${UNIT})$`).test(lastCue?.[0] ?? '');
    const kinds = catalog.filter((p) => p.kinds.includes(kind));
    const extra = words.replace(PLAIN, '').replace(/色$/, '');
    let fit = kinds;
    if (extra) {
      fit = kinds.filter((p) => p.tone.test(extra) && extra.length <= 2);
      if (!fit.length) {
        const turning = /再|接下来|下一|下面|换/.test(before);
        const describes = kinds.includes(current) && !turning;
        // Only a noun placed right before the kind makes a name; 这条我最爱的项链 does not.
        if (measured && !describes && !/的$/.test(words) && words.length >= 2 && !idle(before, after)) missing(m.index - words.length, to, words + m[0], '', kind);
        continue;
      }
    }
    if (!fit.length) {
      if ((measured || kind !== 'watch') && !idle(before, after)) missing(m.index, to, m[0], '', kind);
      continue;
    }
    if (NONE.test(before)) continue;
    const far = /那|刚才|另|之前|前面|回/.test(lastCue?.[0] ?? '');
    const others = fit.filter((p) => p !== current);
    const earlier = far && seen.findLast((id) => others.some((p) => p.id === id));
    const item = (!far && fit.includes(current) && current) || others.find((p) => p.id === earlier) || (/另/.test(lastCue?.[0] ?? '') && one(others)) || one(fit);
    hits.push(item ? { at: m.index, item } : { at: m.index, many: fit });
  }

  hits.sort((a, b) => a.at - b.at);
  let top = hits.at(-1);
  if (!top && final) top = step(text, catalog, { current, seen, inStock });
  const item = hits.findLast((h) => h.item) ?? (top?.item && top);
  const open = top && !top.item ? top : null;
  // Prices next to an unlisted piece are not about the card.
  const from = item && hits.some((h) => h.at < item.at && !h.item) ? item.at : 0;
  return { item: item?.item ?? null, missing: open?.missing ?? null, many: open?.many ?? null, end: Boolean(top?.end), closed: closed && !open, claim: text.slice(from, open?.at ?? text.length) };
}

const DIGIT = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const GO = '(?:好的?|来|那|我们|咱们|接下来|现在|再|请|直接|看看?|讲讲?|回到?|换到?|切到?|到|上|进入|继续|一下|是)*';
const GOODS = `(?:商品|产品|宝贝|珠宝)?${TAIL}`;

/** 下一款, 上一款, 第三款, 三号链接, 最后一款: only as a whole clause, since 最近刚到的第一款 is not an instruction. */
function step(text, catalog, { current, seen, inStock }) {
  let out = null;
  for (const c of text.split(BREAK)) {
    const is = (s) => c.match(new RegExp(`^${GO}${s}$`));
    let m;
    if (is(`下一[款件个]${GOODS}`)) {
      const item = catalog.slice(catalog.indexOf(current) + 1).find(inStock);
      out = item ? { at: 0, item } : { at: 0, end: true };
    } else if (is(`(?:上一[款件个]|刚才(?:的|那[款件个]))${GOODS}`)) {
      const id = seen.findLast((x) => x !== current?.id);
      const item = catalog.find((p) => p.id === id) ?? catalog[catalog.indexOf(current) - 1];
      if (item) out = { at: 0, item };
    } else if ((m = is(`(?:第([一二三四五六七八九\\d])[款件个]${GOODS}|([一二三四五六七八九\\d])号(?:链接|商品|宝贝)${TAIL})`))) {
      const n = m[1] ?? m[2];
      const item = catalog[(DIGIT[n] ?? Number(n)) - 1];
      if (item) out = { at: 0, item };
    } else if (/看|讲|到|来/.test(c) && is(`最后一款${GOODS}`)) out = { at: 0, item: catalog.at(-1) };
  }
  return out;
}
