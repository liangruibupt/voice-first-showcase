import { DRAW_MODELS, chatJson, drawStream } from './azure.mjs';
import { CAST, RELATIONS, isName, sanitizeCast } from '../public/storybook/cues.js';
import { parseShape } from '../public/storybook/shapes.js';

const KINDS = ['sky', 'back', 'mid', 'actor'];
const STOCK = Object.keys(CAST).filter((id) => KINDS.includes(CAST[id].kind));
const object = (properties) => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });
const SCHEMA = object({
  cast: { type: 'array', items: object({
    name: { type: 'string' },
    same_as: { type: ['string', 'null'], enum: [null, ...STOCK] },
    kind: { type: 'string', enum: KINDS },
    size: { type: 'number' },
    look: { type: 'string' },
    gone: { type: 'boolean' },
  }) },
  places: { type: 'array', items: object({ who: { type: 'string' }, rel: { type: 'string', enum: RELATIONS }, what: { type: 'string' } }) },
});

const CASTING = `You stage a children's pop-up book. From one spoken Chinese sentence, list what should stand on the page.
cast: every person, animal, plant, vehicle, building or object that is visibly part of the scene. Skip weather, time of day, light, the sky, the ground itself (草地, 路, 河, 海), sounds, feelings, body parts, clothes, abstract things, collective words (大家, 小动物们, 朋友) and pronouns. Empty list if there is nothing.
- name: the bare noun, copied exactly from the sentence, without number, measure word or adjective: "一只戴帽子的长颈鹿" gives 长颈鹿.
- same_as: almost always null. A stock figure only when the noun is another word for that very thing: 野兔=rabbit, 明月=moon, 渔船=boat, 松树=tree. A similar thing is not the same: giraffe, tiger, rocket, bus, bicycle, snowman are null.
- kind: sky = whatever is up in the air, always including 飞机, 火箭 and flying birds or insects; actor = characters, animals, land vehicles and small things; mid = plants, furniture, small buildings; back = very large buildings and landscape.
- size: height or length on the page, whichever is larger. rabbit 1.7, bear 2.2, bicycle 2.2, giraffe 3, train 3.4, house 2.5, castle 4.2, apple 0.9, plane 2.2.
- look: only the colour, pattern or clothing the sentence gives it (红色, 戴帽子); never an action, a place or another thing. Usually empty.
- gone: true if the sentence says it leaves or disappears.
places: only positions the sentence states, using the same nouns. ride = rides it, or sits on or in it, also a chair or swing; on = stands on top of it, behind = stands or hides behind it (passing above, below or through is not behind), down = gets off or comes out (what = what it leaves). Otherwise empty.`;

const badRequest = (message) => Object.assign(new Error(message), { status: 400 });

export async function planCast({ text }) {
  const said = String(text || '').trim().slice(0, 300);
  if (!said) throw badRequest('Empty text');
  return sanitizeCast(await chatJson([{ role: 'system', content: CASTING }, { role: 'user', content: said }], 'cast', SCHEMA), said);
}

const DRAWING = `You are a paper-cut illustrator for a children's pop-up book. Build the requested subject from flat coloured paper shapes, glued back to front.
Canvas: 512 x 512, x to the right, y DOWN. The subject fills the canvas, is centred on x=256 and stands on y=492.

First write one plan line starting with #: the view, then where each main part goes. Then one shape per line, with a short # label before each group. Nothing else.
ellipse #rrggbb cx cy rx ry angleDegrees
rect #rrggbb x y width height cornerRadius
line #rrggbb width M... (stroked path with round ends: legs, arms, necks, trunks, tails, frames)
ring #rrggbb width cx cy r (a circle outline: open wheels)
path #rrggbb M... (filled path in absolute coordinates, ends in Z: ears, roofs, wings, clothes)
face x y gap r (two shiny eyes at x-gap and x+gap plus rosy cheeks: a head seen from the front, r 8 to 11)
eye x y r (one shiny eye: a head seen from the side)

Rules:
- A small child must name it at once. Pick the most typical view: animals with a long neck, trunk, hooves or a long body from the side; round animals and people from the front; vehicles from the side.
- Draw every feature that identifies it (stripes, spots, trunk, wings, wheels, windows, candles) in its real colours, never all brown or all grey.
- Simple solid parts: mostly ellipses, rects and thick lines. Keep paths short, with 3 to 6 points.
- Mind the proportions: ears sit on top of or beside the head, a dog's ears hang down; a table or bed is wider than tall; a plane has one large wing across its body and a tail fin; four-legged animals have two near and two far legs, well apart.
- A living thing seen from the front is built like the fox below. Glue order: tail, body, belly, legs or arms, feet, ears, head, muzzle, and the face last of all, so nothing ever covers the eyes. The body starts under the chin and is no wider than the head; two short feet, never four legs.
- Every part overlaps the part it is attached to: wings, limbs and tails start inside the body. Neighbouring parts differ in colour, so they can be told apart.
- 14 to 32 shapes. Far limbs are darker, bellies lighter. Living things have a big head; only they have a face or an eye.
- No background, ground, shadow, text or second subject. A vehicle, a mount or a seat asked for alone is empty: nobody on it.
- "one picture" asks for a rider together with what it rides or sits in, as a single drawing of 24 to 44 shapes. What it rides is seen from the side, facing right; the rider sits upright on it with its head turned to us, so it keeps the large front-view head, face, hat, hood, helmet or ears that make it recognisable, drawn last. The head rests on the shoulders with no gap. Plan the seat first: the hips overlap the seat or back, the near leg comes down in front of it. Animal mount: like the example, never hiding the mount's head. An elephant's head joins its body directly, with a big round ear over the join and the trunk hanging from the front. Bicycle: two big wheels low in the box, the frame between them, the near leg bent down to the pedal, an arm or front leg reaching the handlebar. Chair or swing: seat, back and all its legs in full; the rider, animals too, sits up like a person with an upright body, thighs forward along the seat, lower legs hanging down. Boat, car or basket: draw the rider first, without legs, then the side of the vehicle over its lower half. Keep the features and colours given for each.

Example: 狐狸
# front view; ears 100-240, head at 256 250 r 110, body at 256 404, tail on the right, feet on 482
# tail
path #e8793b M330 440C450 460 480 350 440 280C430 340 380 350 330 370Z
path #fff3e2 M452 330C460 310 452 290 440 280C436 306 426 320 412 332Z
# body and belly
ellipse #e8793b 256 404 92 90 0
ellipse #fff3e2 256 424 52 62 0
# ears
path #e8793b M150 100L160 240L250 190Z
path #e8793b M362 100L352 240L262 190Z
path #4a3038 M162 128L170 206L214 184Z
path #4a3038 M350 128L342 206L298 184Z
# head
path #e8793b M140 236C170 166 342 166 372 236C362 296 302 342 256 348C210 342 150 296 140 236Z
path #fff3e2 M142 246C192 246 232 276 256 346C206 338 152 290 142 246Z
path #fff3e2 M370 246C320 246 280 276 256 346C306 338 360 290 370 246Z
face 256 252 46 9
ellipse #2b2230 256 336 14 11 0
# feet
ellipse #4a3038 210 482 36 17 0
ellipse #4a3038 302 482 36 17 0

Example: 小鹿
# side view facing right; body at 220 320, four legs 340-480, neck from 310 290 up to 370 180, head at 390 150, antlers up to 30
# far legs
line #96602f 28 M176 340L180 476
line #96602f 28 M304 340L300 476
# tail
ellipse #fff3e2 92 286 26 16 -35
# body
ellipse #c98a4f 218 316 128 66 0
ellipse #f3dcb8 224 354 88 24 0
# near legs and hooves
line #c98a4f 30 M134 336L130 472
line #c98a4f 30 M264 340L262 472
ellipse #4a3038 130 480 20 12 0
ellipse #4a3038 180 480 18 12 0
ellipse #4a3038 262 480 20 12 0
ellipse #4a3038 300 480 18 12 0
# neck
line #c98a4f 60 M310 296L368 176
# spots
ellipse #fff3e2 150 292 13 10 0
ellipse #fff3e2 196 278 13 10 0
ellipse #fff3e2 244 290 13 10 0
# antlers and ear
line #7b4a34 12 M362 118L340 40M352 82L316 66
line #7b4a34 12 M392 116L412 40M402 80L436 62
ellipse #c98a4f 326 132 34 15 20
# head
ellipse #c98a4f 386 156 58 46 10
ellipse #f3dcb8 430 174 30 22 10
ellipse #2b2230 452 166 11 9 0
eye 392 146 10
ellipse #ee9a86 376 176 14 9 0

Example: 厨师
# front view; tall hat 24-130, head at 256 176, jacket 250-410, arms at the sides, legs 400-476, shoes on 482
# legs and shoes
line #4b5a78 40 M224 400L222 466
line #4b5a78 40 M288 400L290 466
ellipse #3a2f38 214 480 34 14 0
ellipse #3a2f38 298 480 34 14 0
# arms and hands
line #e9e2d6 38 M190 280L148 362
line #e9e2d6 38 M322 280L364 362
ellipse #f6cfa9 144 374 21 21 0
ellipse #f6cfa9 368 374 21 21 0
# jacket
path #fffaf0 M200 250L312 250L336 416L176 416Z
ellipse #d5493f 236 306 8 8 0
ellipse #d5493f 276 306 8 8 0
ellipse #d5493f 236 346 8 8 0
ellipse #d5493f 276 346 8 8 0
path #d5493f M206 246L306 246L256 292Z
# head
ellipse #6b4431 256 172 86 74 0
ellipse #f9d9b9 256 184 78 72 0
face 256 182 32 9
line #b0504a 5 M240 214Q256 228 272 214
# hat
rect #e9e2d6 184 92 144 40 8
ellipse #fffaf0 202 68 44 38 0
ellipse #fffaf0 310 68 44 38 0
ellipse #fffaf0 256 54 52 42 0

Example: one picture: 小男孩 骑着 马
# side view facing right; horse body at 226 356, neck up to 384 226, head at 410 196; the boy's hips on the back at 210 300, his head at 206 96
# far legs
line #8f5930 28 M178 380L172 478
line #8f5930 28 M310 380L318 478
# horse tail
path #5a3427 M118 326C60 330 56 400 40 452C78 452 104 410 132 366Z
# neck and body
path #bb7a42 M266 330C320 300 336 250 352 196L432 216C410 270 386 340 336 386Z
ellipse #bb7a42 226 356 124 58 0
# near legs and hooves
line #bb7a42 32 M142 376L134 476
line #bb7a42 32 M286 380L282 476
rect #4a3038 114 470 40 22 8
rect #4a3038 262 470 40 22 8
rect #4a3038 154 472 36 20 8
rect #4a3038 300 472 36 20 8
# horse head: ears, mane, muzzle
path #8f5930 M388 162L402 112L420 160Z
path #bb7a42 M364 166L374 112L398 156Z
ellipse #bb7a42 402 194 54 42 24
ellipse #f0d3ac 438 216 34 28 24
ellipse #5a3427 452 210 5 7 0
eye 408 182 9
ellipse #ee9a86 392 206 13 9 0
path #5a3427 M382 146C340 160 330 220 292 300C330 304 352 262 360 226C364 200 372 172 390 158Z
# rider: trousers and near leg over the horse's side, shoe
ellipse #4a7fae 212 296 44 30 0
line #4a7fae 36 M218 302L252 368
ellipse #d5453c 262 390 26 14 10
# shirt, arm to the horse's neck
path #f7c948 M178 162L238 162L254 300L168 300Z
line #e0ac2e 26 M216 206L286 250
ellipse #f9d9b9 298 256 15 15 0
# head: hair behind, face, fringe over the forehead
ellipse #6b4431 204 96 74 72 0
ellipse #f9d9b9 212 110 64 62 0
path #6b4431 M136 96C140 20 270 10 276 88C240 86 220 70 200 66C180 84 160 92 136 96Z
ellipse #f9d9b9 150 116 14 16 0
face 226 114 26 8
line #b0504a 5 M214 142Q226 152 238 142

Example: 公共汽车
# side view facing right; body 24-488 x 150-420, windows in one row, two wheels touching 492
rect #d5493f 24 150 464 272 40
rect #f6e3c0 24 330 464 34 0
rect #fffaf0 60 134 300 26 10
# windows and door
rect #bfe3ee 52 196 84 92 12
rect #bfe3ee 152 196 84 92 12
rect #bfe3ee 252 196 84 92 12
rect #7fb6cc 356 190 68 220 10
line #fffaf0 6 M390 196L390 404
rect #bfe3ee 440 196 48 92 12
# lamp
ellipse #f7c948 474 388 14 16 0
# wheels
ellipse #3a2f38 136 432 60 60 0
ellipse #d9cdb8 136 432 26 26 0
ellipse #3a2f38 372 432 60 60 0
ellipse #d9cdb8 372 432 26 26 0

Example: 茶壶
# side view; round pot at 246 340, spout to the right, handle to the left, lid on top
line #3f7f8c 26 M140 270C40 250 40 430 150 420
path #4f9aa8 M330 390L330 300C390 300 390 210 450 190L484 210C450 260 440 380 330 400Z
ellipse #4f9aa8 246 350 144 132 0
rect #3f7f8c 166 462 160 30 12
ellipse #7cc0c8 200 310 40 56 25
ellipse #3f7f8c 246 226 84 22 0
ellipse #4f9aa8 246 208 66 26 0
ellipse #f2b84b 246 172 24 24 0
ellipse #fff3e2 246 366 26 26 0
ellipse #ee7f98 246 332 18 18 0
ellipse #ee7f98 246 400 18 18 0
ellipse #ee7f98 212 366 18 18 0
ellipse #ee7f98 280 366 18 18 0`;

const MAX_SHAPES = 70;
// A drawing that has not begun by then goes to the next model.
const PATIENCE = 15_000;
const missing = new Set();

const note = (look) => (look ? ` (${String(look).slice(0, 160)})` : '');
function brief({ name, look, kind, ride }) {
  const subject = ride
    ? `one picture: ${name}${note(look)} ${ride.verb === '骑' ? '骑着' : '坐在'} ${ride.name}${note(ride.look)}`
    : `${name}${note(look)}`;
  return subject + (kind === 'sky' ? '; up in the air, side view, no stand' : '');
}

/** Streams each paper shape as soon as the model has finished writing it, as NDJSON closed by {"done":true}. */
export async function drawCutout(order, res) {
  if (!isName(order.name) || (order.ride && !isName(order.ride.name))) throw badRequest('Bad name');
  const quit = new AbortController();
  res.on('close', () => quit.abort());
  let n = 0;
  const flush = (rows) => {
    for (const row of rows) {
      const shape = n < MAX_SHAPES && parseShape(row);
      if (!shape) continue;
      if (!n++) res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8' });
      res.write(JSON.stringify(shape) + '\n');
    }
  };
  const models = DRAW_MODELS.filter((m) => !missing.has(m));
  for (const [i, model] of models.entries()) {
    const late = new AbortController();
    const timer = i < models.length - 1 && setTimeout(() => late.abort(), PATIENCE);
    let buf = '';
    try {
      for await (const piece of drawStream(model, DRAWING, brief(order), AbortSignal.any([quit.signal, late.signal]), 6000)) {
        const rows = (buf + piece).split('\n');
        buf = rows.pop();
        flush(rows);
        if (n) clearTimeout(timer);
      }
      flush([buf]);
      if (n) break;
    } catch (e) {
      if (quit.signal.aborted) return;
      if (e.azure === 404) missing.add(model);
      // Half a drawing cannot be continued in another hand.
      if (n || i === models.length - 1) throw e;
      console.warn(`${model} did not draw, trying ${models[i + 1]}:`, e.message);
    } finally {
      clearTimeout(timer);
    }
  }
  if (n < 4) throw Object.assign(new Error('The model drew nothing usable'), { status: 502 });
  res.end('{"done":true}\n');
}
