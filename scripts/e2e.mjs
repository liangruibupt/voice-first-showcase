// Plays every scripted demo through the real speech model in Edge and checks what actually happened on screen.
// Usage: npm run e2e [-- duel paint …]     (needs `npm start` running in live mode, and Microsoft Edge)
import { mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE = `http://localhost:${process.env.PORT || 5178}`;
const ARGS = ['--autoplay-policy=no-user-gesture-required', ...(process.platform === 'win32' ? ['--use-angle=d3d11', '--enable-gpu'] : [])];
const only = process.argv.slice(2);

/** `shot` picks the moment for the README picture; `check` returns [what, passed] pairs once the demo has ended. */
const DEMOS = {
  duel: {
    shot: { when: () => __demo.duel.over === 'win', delay: 550 },
    check: () => [['the dragon finishes the fight', __demo.duel.over === 'win']],
  },
  storybook: {
    shot: { when: () => __demo.book.night && __demo.book.weather.firefly, delay: 2600 },
    check: () => {
      const n = (id) => __demo.book.items.filter((i) => i.id === id && !i.leaving).length;
      const rider = __demo.book.items.find((i) => i.id === 'new:长颈鹿' && !i.leaving);
      const drawn = (id) => n(id) === 1 && __demo.book.tops.has(id);
      return [
        ['a giraffe and a bicycle were drawn on the spot', drawn('new:长颈鹿') && drawn('new:自行车')],
        ['the giraffe rides the bicycle', rider?.host?.rel === 'ride' && rider.host.item.id === 'new:自行车'],
        ['three rabbits and a fox are on the page', n('rabbit') === 3 && n('fox') === 1],
        ['the rain stopped and a rainbow came out', !__demo.book.weather.rain && n('rainbow') === 1],
        ['night fell with moon, stars and fireflies', __demo.book.night && n('moon') === 1 && n('star') > 3 && __demo.book.weather.firefly],
      ];
    },
  },
  paint: {
    shot: { when: () => __demo.scene.items.some((i) => i.kind === 'balloon'), delay: 3200 },
    check: () => {
      const has = (k) => __demo.scene.items.some((i) => i.kind === k);
      return [
        ['moon, mountains, field, cypress, houses and balloon were painted', ['moon', 'mountain', 'field', 'cypress', 'house', 'balloon'].every(has)],
        ['the last sentence switched the style to Monet', __demo.scene.style === 'monet'],
      ];
    },
  },
  eda: {
    shot: { when: () => __demo.stats.spoken >= 3, delay: 1200 },
    check: () => {
      const s = __demo.stats;
      return [
        [`all ${s.asked} questions were answered`, s.asked >= 2 && s.answered === s.asked],
        ['answers were read aloud', s.spoken > 2],
        [`spoken commands worked (${s.commands})`, s.commands.length > 0],
        ['the directory was opened, then a chapter chosen by topic', s.commands.indexOf('toc') >= 0 && s.commands.indexOf('chapter') > s.commands.indexOf('toc')],
        [`intent understood after ${s.intentMs} ms`, s.intentMs.length > 0 && Math.max(...s.intentMs) < 6000],
        [`first voice after ${s.firstVoiceMs} ms`, s.firstVoiceMs.length > 0 && Math.max(...s.firstVoiceMs) < 12_000],
      ];
    },
  },
  jewelry: {
    shot: { when: () => __demo.alerts.some((a) => a.kind === 'price') && __demo.desk.ruby.priced, delay: 1300 },
    check: () => {
      const d = __demo;
      return [
        ['"升值" was flagged', d.alerts.some((a) => a.key === 'invest')],
        ['the wrong price was caught', d.alerts.some((a) => a.kind === 'price')],
        ['the corrected price and the 3-2-1 launch went through', d.desk.ruby.priced && d.desk.ruby.live],
        ['the shelf lists every piece and marks the one on the card', document.querySelectorAll('#shelf button').length === 6 && document.querySelector('#shelf .now b').textContent === '蓝宝石手链'],
        [`a piece not in stock was reported and the card stayed (${JSON.stringify(d.missed)})`, d.missed.length === 1 && d.missed[0].name === '黄金戒指' && d.missed[0].card === 'jade'],
        ['a bare 手链 brought the bracelet, and a bare 项链 asked which one', d.turns.some((t) => /需要手链/.test(t.text) && t.card === 'sapphire') && d.turns.some((t) => /项链的吗/.test(t.text) && t.card === 'ruby' && t.asking?.join() === 'diamond,pearl')],
        ['all six pieces came on in order', d.clips.map((c) => c.product).filter((p, i, a) => p !== a[i - 1]).join() === '绛雪,星落,春水,潮汐,雨林,夜航'],
      ];
    },
  },
};

let failed = 0;
const report = (name, what, ok) => {
  if (!ok) failed++;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${name}: ${what}`);
};

async function watch(browser, options) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 }, ...options });
  page.faults = [];
  page.on('pageerror', (e) => page.faults.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.faults.push(m.text()));
  return page;
}

async function runDemo(browser, name, { shot, check }) {
  const page = await watch(browser);
  await page.goto(`${BASE}/${name}/`);
  await page.waitForFunction(() => window.__voice && window.__demo);
  await page.evaluate(() => {
    window.__heard = [];
    window.__faults = [];
    __voice.on('final', ({ text }) => __heard.push(text));
    __voice.on('fault', ({ message }) => __faults.push(message));
  });
  await page.click('.hud-demo');
  await page.waitForFunction(() => __voice.state === 'demo', null, { timeout: 30_000 });
  await page.waitForFunction(shot.when, null, { timeout: 150_000 }).then(async () => {
    await page.waitForTimeout(shot.delay);
    await page.screenshot({ path: `docs/${name}.jpg`, type: 'jpeg', quality: 86 });
    await page.addStyleTag({ content: '.hud { visibility: hidden }' });
    await page.screenshot({ path: `public/covers/${name}.jpg`, type: 'jpeg', quality: 80 });
    await page.addStyleTag({ content: '.hud { visibility: visible }' });
  }, () => report(name, 'reached the picture moment', false));
  await page.waitForFunction(() => __voice.state === 'idle', null, { timeout: 240_000 });
  await page.waitForTimeout(3000);
  console.log(`\n${name} heard: ${(await page.evaluate(() => __heard)).join(' | ')}`);
  for (const [what, ok] of await page.evaluate(check)) report(name, what, ok);
  const faults = [...page.faults, ...(await page.evaluate(() => __faults))];
  report(name, `no errors ${faults}`, !faults.length);
  await page.close();
}

/** The demos bypass the microphone, so feed Edge a WAV as its microphone to cover capture and turn detection. */
async function runMic() {
  const res = await fetch(`${BASE}/api/tts`, { method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ text: '烈焰焚天！', voice: 'zh-CN-YunjianNeural' }) });
  if (!res.ok) throw new Error(`TTS ${res.status}`);
  const silence = Buffer.alloc(16000 * 2 * 2);
  const data = Buffer.concat([silence, Buffer.from(await res.arrayBuffer()), silence]);
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(16000, 24); head.writeUInt32LE(32000, 28);
  head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
  const wav = path.join(os.tmpdir(), `voice-first-${process.pid}.wav`);
  await writeFile(wav, Buffer.concat([head, data]));
  const browser = await chromium.launch({ channel: 'msedge', args: [...ARGS, '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`] });
  try {
    const page = await watch(browser);
    await page.goto(`${BASE}/duel/`);
    await page.waitForFunction(() => window.__voice && window.__demo);
    await page.click('.hud-mic');
    const cast = await page.waitForFunction(() => __demo.duel.foe < 100, null, { timeout: 40_000 }).then(() => true, () => false);
    report('mic', `a chant spoken into the microphone hits the enemy ${page.faults}`, cast);
    await page.click('.hud-mic');
    report('mic', 'the microphone turns off again', await page.evaluate(() => __voice.state === 'idle'));
  } finally {
    await browser.close();
    await rm(wav, { force: true });
  }
}

/** Every page at phone width: nothing may stick out sideways. */
async function runPhone(browser) {
  const page = await watch(browser, { viewport: { width: 390, height: 844 } });
  for (const name of ['', ...Object.keys(DEMOS)]) {
    await page.goto(`${BASE}/${name && `${name}/`}`);
    await page.waitForFunction(() => window.__voice);
    await page.waitForTimeout(800);
    report('phone', `/${name} fits 390 px`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  report('phone', `no errors ${page.faults}`, !page.faults.length);
  await page.close();
}

const { live } = await fetch(`${BASE}/api/config`).then((r) => r.json());
if (!live) throw new Error('The server is in simulation mode; set AZURE_FOUNDRY_ENDPOINT first.');
await mkdir('docs', { recursive: true });
await mkdir('public/covers', { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', args: ARGS });
try {
  for (const [name, demo] of Object.entries(DEMOS)) if (!only.length || only.includes(name)) await runDemo(browser, name, demo);
  if (!only.length || only.includes('phone')) await runPhone(browser);
} finally {
  await browser.close();
}
if (!only.length || only.includes('mic')) await runMic();
console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exitCode = failed ? 1 : 0;
