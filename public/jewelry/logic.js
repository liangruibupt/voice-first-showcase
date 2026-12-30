const CN = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const UNIT = { 十: 10, 百: 100, 千: 1000 };
const NUMBER = /(?:\d[\d,]*(?:\.\d+)?|[零〇一二两三四五六七八九十百千万]|点(?=[零一二三四五六七八九]))+/g;

/** Reads 12800, 12,800, 1.28万, 1万2, 一万两千八 and 一万零八百 alike. */
export function parseNumber(raw) {
  const s = raw.replace(/,/g, '');
  const dot = s.match(/^([^点]+)点([零〇一二两三四五六七八九]+)$/);
  if (dot) return parseNumber(dot[1]) + Number(`0.${[...dot[2]].map((c) => CN[c]).join('')}`);
  if (/^[零〇一二两三四五六七八九]{2,}$/.test(s)) return Number([...s].map((c) => CN[c]).join(''));
  let total = 0;
  let part = 0;
  let num = null;
  let unit = 0;
  let zero = false;
  for (const tok of s.match(/\d+(?:\.\d+)?|./g) || []) {
    if (tok in UNIT) {
      part += (num ?? 1) * UNIT[tok];
      [num, unit, zero] = [null, UNIT[tok], false];
    } else if (tok === '万') {
      total += (part + (num ?? 0)) * 10000;
      [part, num, unit, zero] = [0, null, 10000, false];
    } else {
      num = tok in CN ? CN[tok] : Number(tok);
      if (num === 0) zero = true;
    }
  }
  // Spoken shorthand: the 八 in 两千八 means 八百.
  if (num !== null) part += unit >= 100 && num < 10 && !zero ? (num * unit) / 10 : num;
  return Math.round((total + part) * 100) / 100;
}

export function prices(text) {
  const out = [];
  for (const m of text.matchAll(NUMBER)) {
    const value = parseNumber(m[0]);
    const before = text.slice(Math.max(0, m.index - 8), m.index);
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 3);
    if (!(value >= 100) || /^\s*(?:克拉|颗|毫米|件|人|单|年|[Kk])/.test(after)) continue;
    if (/^\s*(?:元|块|人民币)/.test(after) || /价|只要|只需|到手|卖|给到|¥/.test(before)) out.push({ value, kind: /原价|专柜|市场价|平时/.test(before) ? 'list' : 'live' });
  }
  return out;
}

export const carats = (text) => [...text.matchAll(new RegExp(`(${NUMBER.source})\\s*克拉`, 'g'))].map((m) => parseNumber(m[1])).filter((v) => v > 0);

/** The product mentioned last wins, since a host names the next piece at the end of a hand-over. */
export function mentioned(text, catalog) {
  let best = null;
  let at = -1;
  for (const p of catalog) for (const m of text.matchAll(p.heard)) if (m.index > at) [at, best] = [m.index, p];
  return best;
}

const RULES = [
  { id: 'absolute', law: '绝对化用语', basis: '参考《广告法》第九条', re: /全网最低|史上最低|最(?:好|美|便宜|低价|低|高级|佳|顶级|大|强|贵|纯|优)|第一品牌|全国第一|国家级|独一无二|绝无仅有|顶级|极品/g, say: '换成可以核实的说法，比如“附鉴定证书”' },
  { id: 'invest', law: '升值承诺', basis: '收益承诺风险', re: /保值|升值|增值|稳赚|只涨不跌|包赚|投资首选/g, say: '不谈回报，改说工艺和佩戴场景' },
  { id: 'medical', law: '功效宣称', basis: '参考《广告法》第十七条', re: /治病|治疗|降血压|改善睡眠|养生|排毒|增强免疫/g, say: '珠宝不能宣称疗效，改说佩戴感受' },
  { id: 'magic', law: '迷信宣传', basis: '参考《广告法》第九条', re: /辟邪|避邪|转运|招财|改运|开光|旺夫/g, say: '改说纹样寓意，不承诺效果' },
];

export function compliance(text) {
  const out = [];
  for (const r of RULES) for (const m of text.matchAll(r.re)) {
    const lead = text.slice(Math.max(0, m.index - 5), m.index).split(/[，。！？,]/).at(-1);
    if (/不|没|别|非/.test(lead)) continue;
    out.push({ rule: r.id, law: r.law, basis: r.basis, say: r.say, word: m[0] });
  }
  return out;
}

/** The digit just reached in a spoken 3-2-1 count, or 0 when nobody is counting. */
export function countdown(text) {
  const t = text.replace(/[\s，、,.。！!…]/g, '').replace(/三/g, '3').replace(/二/g, '2').replace(/一/g, '1');
  const m = t.match(/(?:321|32|(?<![\d万千百十两])3)(?=(?:上(?:链接?)?)?$)/);
  return m ? 4 - m[0].length : 0;
}

export const goesLive = (text) => /上(?:链接|连接|车)|开(?:抢|拍)/.test(text) && !/(?:没|不|别)[^，。]{0,2}上(?:链接|连接)/.test(text);

/** Checks one finished sentence against the piece on screen. */
export function audit(text, product) {
  const alerts = [];
  for (const c of compliance(text)) if (!alerts.some((a) => a.key === c.rule)) alerts.push({ kind: 'word', key: c.rule, title: `“${c.word}”属于${c.law}`, body: c.say, basis: c.basis });
  let priced = false;
  for (const p of prices(text)) {
    const right = p.kind === 'list' ? product.list : product.price;
    if (p.value === right) priced ||= p.kind === 'live';
    else alerts.push({ kind: 'price', key: 'price', title: `价格说成了 ${p.value.toLocaleString('en-US')}`, body: `货盘上${p.kind === 'list' ? '原价' : '直播价'}是 ${right.toLocaleString('en-US')} 元，请更正`, basis: '货盘核对' });
  }
  if (product.carat) for (const c of carats(text)) if (Math.abs(c - product.carat) > 0.1) alerts.push({ kind: 'carat', key: 'carat', title: `克拉数说成了 ${c}`, body: `证书上是 ${product.carat.toFixed(2)} 克拉，请更正`, basis: '货盘核对' });
  return { alerts, priced };
}
