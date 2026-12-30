import { chatJson } from './azure.mjs';
import { BRUSH, KINDS, STYLES, sanitizeNames, sanitizeOps } from '../public/paint/scene.js';

const nullable = (type, extra = {}) => ({ type: [type, 'null'], ...extra });
// What a style is known for but strokes and colour cannot show; the page says so.
const LACKS = ['立体变形', '几何构图', '勾线', '装饰花纹', '人物神态', '精细写实', '夸张造型'];

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['brush', 'missing', 'ops'],
  properties: {
    brush: {
      type: ['object', 'null'],
      additionalProperties: false,
      required: ['label', ...Object.keys(BRUSH), 'palette', 'lacks'],
      properties: {
        label: { type: 'string' },
        ...Object.fromEntries(Object.keys(BRUSH).map((k) => [k, { type: 'number' }])),
        palette: { type: 'array', items: { type: 'string' } },
        lacks: { type: ['string', 'null'], enum: [...LACKS, null] },
      },
    },
    missing: { type: 'array', items: { type: 'string' } },
    ops: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['op', 'kind', 'target', 'x', 'y', 'size', 'count', 'color', 'color2', 'style'],
        properties: {
          op: { type: 'string', enum: ['add', 'update', 'remove', 'sky', 'style', 'clear'] },
          kind: { type: ['string', 'null'], enum: [...KINDS, null] },
          target: nullable('string'),
          x: nullable('number'),
          y: nullable('number'),
          size: nullable('number'),
          count: nullable('integer'),
          color: nullable('string'),
          color2: nullable('string'),
          style: { type: ['string', 'null'], enum: [...Object.keys(STYLES), null] },
        },
      },
    },
  },
};

const SYSTEM = `You turn spoken Chinese into edits of a landscape oil painting. Return only the edits the words ask for; an empty list if they ask for none.
Canvas: x 0 (left) to 1 (right), y 0 (top) to 1 (bottom); the horizon is near y=0.6. x,y is the object's centre for sky objects (sun, moon, star, cloud, bird, balloon) and its base for ground objects.
size: 1 is normal, 0.5 small, 2 huge; mountains 0.8-1.2, stars 1. count: number of copies for trees, birds, stars, flowers, clouds.
A village is one house op with count 5 and size 0.9. Trees, houses and people stand in the foreground, y 0.72-0.95, unless spoken of as distant. Keep new objects clear of existing ones.
Ops: add (kind required, choose a balanced position when none is spoken), update (target = existing id; only the changed fields), remove (target = id, or kind to remove all of that kind), sky (color = top hex, color2 = horizon hex), style, clear (start over; every current object is gone, so add whatever is asked for and never update).
Colours are #rrggbb, saturated like oil paint; leave color null unless one is spoken (snowy mountains already have white peaks). "夕阳/黄昏/夜晚/清晨" imply a fitting sky op as well as sun or moon. A 星空 needs both an add of star and a dark sky op. sea, river and field are ground layers, so add each only once. Use one add with a count, not several adds of the same kind.
Null every field that does not apply.

missing (objects): decide this before ops. The only things you can paint are: ${KINDS.join(', ')}. A close synonym or a kind of one of these is fine (渔船 = boat, 松树 = cypress, 大雁 = bird, 向日葵 = flower, 姑娘 = person, 星空 = a star op plus a dark sky op). Anything else that is asked for (any other animal, vehicle, landmark, building, object, a famous artwork, a named person) cannot be painted: put its short Chinese name in missing and add NOTHING in its place. A lookalike is wrong: 长颈鹿 is not a person or tree, 铁塔 is not a lighthouse, 汽车 is not a house, 飞机 is not a bird, 大象 is not a whale. Still do every other edit of the sentence, including a place such as 草地 = field. Otherwise missing is empty; never list things that you do paint.

Style: change it only when the words name a painter, art style or technique. A painted subject or artwork title is not a style.
Built in, as a style op (brush stays null, never describe them as a brush): ${Object.entries(STYLES).map(([k, v]) => `${k} (${v.label})`).join(', ')}. Use these only for 梵高, 莫奈 or plain 印象派, 修拉 or 点彩, and plain 水墨 or 国画.
For every other painter (塞尚, 透纳, 齐白石, 雷诺阿, 米罗...), style or technique (水彩, 素描, 浮世绘...), even a related one, you MUST invent a brush from what you know of them: set brush, add no style op, and do not put the painter in missing. A painter named through a famous work (呐喊, 神奈川冲浪) counts as that painter when the words ask to paint like it. The picture stays the same landscape; brush only sets how strokes look:
label: the painter's or style's usual Chinese name, at most 6 characters. len: stroke length in px, 0 = dots, 60 = long lines. wid: width ${BRUSH.wid.join('-')}. hue: random hue shift per stroke in degrees, 0 = pure flat colour, 40 = broken colour. lit: random lightness shift 0-20. sat: colour strength, 0 grey, 1 as is, 1.8 vivid. alpha: opacity 0.3-1. swirl: -1 = angular facets, 0 = calm level strokes, 1 = eddies, 2 = violent waves. bristles: 1 = one flat hard-edged slab, 8 = many fine hairs. soft: 0 = crisp thick paint, 1 = edges melt away. palette: 4-6 #rrggbb colours typical of this painter, spanning dark to light and including the hue of the sky and the ground; every colour is pulled halfway to the nearest ones. lacks: what defines this painter but strokes and colour cannot show, null when light, colour, ink or brushwork is the point.
Exaggerate, so that each painter is recognisable at a glance and unlike the others. Reference points. Work out other painters from what their pictures look like; never reuse a reference's numbers or palette for someone else:
Built-in 梵高: ${JSON.stringify(STYLES.vangogh)}; 莫奈: ${JSON.stringify(STYLES.monet)}.
达芬奇: len 26, wid 15, hue 2, lit 2, sat 0.55, alpha 0.5, swirl 0, bristles 8, soft 0.9, palette #2b2115 #5e4a2a #8f7a4a #c9b27c #6f7f6a #e8d9ae, lacks null.
毕加索: len 34, wid 18, hue 4, lit 14, sat 0.9, alpha 1, swirl -1, bristles 1, soft 0, palette #1f2a38 #4f7186 #b5583a #d9a35f #8a8f7c #f0e2c4, lacks 立体变形.
葛饰北斋: len 50, wid 8, hue 0, lit 1, sat 0.95, alpha 1, swirl 0, bristles 1, soft 0, palette #12305c #2f5f93 #8fb3c4 #efe2c0 #c98a5a #f7f1de, lacks 勾线.
蒙克: len 60, wid 9, hue 10, lit 9, sat 1.3, alpha 0.85, swirl 2, bristles 4, soft 0.2, palette #1a2340 #2b5876 #c93a1e #ee7a2c #f5b25a #5b2a2a, lacks null.
克里姆特: len 0, wid 9, hue 8, lit 16, sat 1.2, alpha 1, swirl 0, bristles 1, soft 0, palette #2a1c12 #8a5a14 #d9a520 #f2cf5b #2f6b5a #7a2f4a, lacks 装饰花纹.
Hints: 塞尚 slants short flat slabs of ochre, green and blue (swirl near -0.5); 蒙德里安 is level slabs (len 50, swirl 0, bristles 1, wid 18) in #111111 #d8261c #1f4fa8 #f4c81f #f5f2e8; 齐白石 is wet black ink with a little vivid red; 伦勃朗 is nearly black with a golden glow; 水彩 is pale, transparent and soft.
Only when the name is not that of any known artist or style (an ordinary person, 张三), leave brush null and put 张三的画风 in missing.`;

export async function planPainting({ text, scene }) {
  const said = String(text || '').trim().slice(0, 400);
  if (!said) throw Object.assign(new Error('Empty text'), { status: 400 });
  const items = (Array.isArray(scene) ? scene : []).slice(0, 60);
  const { missing, brush, ops } = await chatJson([
    { role: 'system', content: SYSTEM },
    { role: 'user', content: `Current objects: ${JSON.stringify(items).slice(0, 6000)}\nSpoken: ${said}` },
  ], 'painting_edits', SCHEMA);
  const edits = brush ? [{ op: 'style', brush }, ...ops.filter((o) => o.op !== 'style')] : ops;
  // The model tends to paint a 星空 as a dark sky and forget its stars.
  if (/星空|繁星/.test(said) && !/别|不要|去掉|没有/.test(said) && ops.some((o) => o.op === 'sky') && ![...items, ...ops].some((o) => o?.kind === 'star')) edits.push({ op: 'add', kind: 'star' });
  const names = sanitizeNames(missing);
  return { ops: sanitizeOps(edits), missing: brush ? names.filter((m) => !m.includes(brush.label)) : names };
}
