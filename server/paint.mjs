import { chatJson } from './azure.mjs';
import { KINDS, STYLES, sanitizeOps } from '../public/paint/scene.js';

const nullable = (type, extra = {}) => ({ type: [type, 'null'], ...extra });
const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['ops'],
  properties: {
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
Ops: add (kind required, choose a balanced position when none is spoken), update (target = existing id; only the changed fields), remove (target = id, or kind to remove all of that kind), sky (color = top hex, color2 = horizon hex), style, clear (start over).
Colours are #rrggbb, saturated like oil paint; leave color null unless one is spoken (snowy mountains already have white peaks). "夕阳/黄昏/夜晚/清晨" imply a fitting sky op as well as sun or moon. sea, river and field are ground layers, so add each only once.
Styles: ${Object.entries(STYLES).map(([k, v]) => `${k} (${v.label})`).join(', ')}.
Null every field that does not apply.`;

export async function planPainting({ text, scene }) {
  const said = String(text || '').trim().slice(0, 400);
  if (!said) throw Object.assign(new Error('Empty text'), { status: 400 });
  const items = (Array.isArray(scene) ? scene : []).slice(0, 60);
  const { ops } = await chatJson([
    { role: 'system', content: SYSTEM },
    { role: 'user', content: `Current objects: ${JSON.stringify(items).slice(0, 6000)}\nSpoken: ${said}` },
  ], 'painting_edits', SCHEMA);
  return { ops: sanitizeOps(ops) };
}
