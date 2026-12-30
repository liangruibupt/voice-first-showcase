import { mountHud } from '../shared/hud.js';
import { OncePerUtterance } from '../shared/voice.js';
import { SPELLS, Duel, charging, heard } from './logic.js';
import { Stage } from './stage.js';
import { Sound } from './sound.js';

const $ = (id) => document.getElementById(id);
const css = (hex) => `#${hex.toString(16).padStart(6, '0')}`;
const duel = new Duel();
const stage = new Stage();
const sound = new Sound();
const once = new OncePerUtterance();
let groups = [];
let charge = null;
let staleTimer = 0;

$('book').innerHTML = Object.entries(SPELLS)
  .map(([id, s]) => `<li data-id="${id}" style="--c:${css(s.color)}"><span class="kai">${[...s.chant].map((c, i) => `<span>${c}</span>${i === 3 && s.chant.length > 4 ? '<br>' : ''}`).join('')}</span><small>${s.hint}</small></li>`)
  .join('');

function light(id, n) {
  for (const li of $('book').children) {
    const on = li.dataset.id === id;
    li.classList.toggle('on', on);
    [...li.querySelectorAll('.kai span')].forEach((s, i) => s.classList.toggle('lit', on && i < n));
  }
}

function shout(text, color) {
  $('shout').textContent = text;
  $('shout').style.color = color;
  $('shout').animate([{ opacity: 0, transform: 'scale(1.5)' }, { opacity: 1, transform: 'scale(1)', offset: 0.15 }, { opacity: 1, offset: 0.6 }, { opacity: 0, transform: 'scale(.96)' }], { duration: 1300 });
}

function setCharge(next) {
  if (next && next.id === charge?.id && next.n >= charge.n) {
    for (let i = charge.n; i < next.n; i++) addGlyph(next, i);
  } else {
    stage.dissolve(groups);
    groups = [];
    for (let i = 0; i < (next?.n ?? 0); i++) addGlyph(next, i);
  }
  charge = next;
  light(next?.id, next?.n);
  clearTimeout(staleTimer);
  if (next) staleTimer = setTimeout(() => setCharge(null), 3500);
}

function addGlyph(c, i) {
  groups.push(stage.glyph(SPELLS[c.id].chant[i], i, c.total, SPELLS[c.id].color));
  sound.pluck(i);
}

function release(id) {
  const spell = SPELLS[id];
  const missing = groups.length && charge?.id === id ? groups.length : 0;
  if (!missing) {
    stage.dissolve(groups);
    groups = [];
  }
  for (let i = missing; i < spell.chant.length; i++) addGlyph({ id, total: spell.chant.length }, i);
  const mine = groups;
  groups = [];
  charge = null;
  clearTimeout(staleTimer);
  light(id, spell.chant.length);
  setTimeout(() => light(null, 0), 900);

  const result = duel.cast(id);
  if (!result || result.fizzle) {
    stage.dissolve(mine);
    if (result) shout('灵力不足', '#a9a4b8');
    return;
  }
  // The characters hang in the air for a beat so the speaker can see what they just said.
  stage.later(0.28, () => {
    stage.cast(id, mine, result.crit, spell.color);
    sound.cast(id);
    if (result.crit) shout('碎冰暴击', '#d9ccff');
  });
  const impact = { dragon: 3.5, bolt: 0.7, shield: 0.3 }[id] ?? 1.2;
  stage.later(impact, () => {
    paintBars();
    if (id !== 'shield') sound.hit(result.damage);
    if (duel.over) finish();
  });
}

function paintBars() {
  $('foehp').style.transform = `scaleX(${duel.foe / 100})`;
  $('hp').style.transform = `scaleX(${duel.hp / 100})`;
  $('qi').style.transform = `scaleX(${duel.qi / 100})`;
}

function finish() {
  stage.later(duel.over === 'win' ? 1.6 : 0.8, () => {
    $('end').querySelector('h2').textContent = duel.over === 'win' ? '言出法随' : '魂归墨海';
    $('end').classList.add('show');
  });
}

function restart() {
  duel.reset();
  stage.foeU.birth.value = 0;
  stage.foeU.death.value = 0;
  $('end').classList.remove('show');
  setCharge(null);
  paintBars();
}
$('end').querySelector('button').onclick = restart;

const voice = await mountHud({
  placeholder: '念出右侧的咒语，字会变成武器',
  demo: [
    { text: '烈焰焚天！', gap: 3000 }, { text: '冰封万里！', gap: 2600 }, { text: '雷霆万钧！', gap: 2800 },
    { text: '金光护体！', gap: 1800 }, { text: '天地玄黄，宇宙洪荒！', gap: 6000 },
  ],
  demoOptions: { voice: 'zh-CN-YunjianNeural', before: (i) => i === 0 && restart() },
});

function listen(text) {
  if (duel.over) return;
  for (const h of heard(text)) if (once.take(h.id, h.count)) release(h.id);
  const c = charging(text);
  // A finished chant has just been released, so only an unfinished one is still charging.
  if (c && c.n < c.total) {
    if (c.id !== charge?.id || c.n !== charge.n) setCharge(c);
  } else if (!c && charge) setCharge(null);
}
voice.on('partial', ({ text }) => listen(text));
voice.on('final', ({ text }) => {
  listen(text);
  once.reset();
  if (/再来一次|再战/.test(text) && duel.over) restart();
});
voice.on('state', ({ value }) => value !== 'idle' && sound.wake());

paintBars();
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (voice.state !== 'idle' || duel.t > 0) {
    const act = voice.state === 'idle' ? null : duel.tick(dt);
    if (act === 'windup') sound.growl();
    if (act === 'hit' || act === 'blocked') {
      stage.foeAttack(act === 'blocked');
      sound.hit(act === 'hit' ? 30 : 8);
      stage.later(0.75, () => {
        paintBars();
        if (act === 'blocked' && !duel.over) shout('格挡', '#ffd76a');
        if (duel.over) finish();
      });
    }
  }
  stage.update(dt, {
    frozen: duel.frozen > duel.t && !duel.over,
    windup: duel.windup,
    shield: duel.shield > duel.t,
    dead: $('end').classList.contains('show') && duel.over === 'win',
    charge: charge ? charge.n / charge.total : 0,
    chargeColor: charge ? SPELLS[charge.id].color : null,
  });
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
window.__demo = { duel, stage };
