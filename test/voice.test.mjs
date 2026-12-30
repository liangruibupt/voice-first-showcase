import test from 'node:test';
import assert from 'node:assert/strict';
import { count, progress } from '../public/shared/match.js';
import { OncePerUtterance, Vad } from '../public/shared/voice.js';
import { Transcript } from '../server/transcribe.mjs';

const EV = 'conversation.item.input_audio_transcription.';

test('transcript: a new intermediate replaces the provisional tail, a delta settles it', () => {
  const t = new Transcript();
  assert.equal(t.handle({ type: EV + 'intermediate', intermediate: '烈燕' }).text, '烈燕');
  assert.equal(t.handle({ type: EV + 'intermediate', intermediate: '烈焰焚' }).text, '烈焰焚');
  assert.equal(t.handle({ type: EV + 'delta', delta: '烈焰' }).text, '烈焰');
  assert.equal(t.handle({ type: EV + 'intermediate', intermediate: '焚天' }).text, '烈焰焚天');
  assert.deepEqual(t.handle({ type: EV + 'completed', transcript: '烈焰焚天！' }), { type: 'final', text: '烈焰焚天！' });
  assert.equal(t.handle({ type: EV + 'intermediate', intermediate: '冰' }).text, '冰', 'the next utterance starts clean');
});

test('transcript: failures become errors and unknown events are ignored', () => {
  const t = new Transcript();
  assert.deepEqual(t.handle({ type: 'error', error: { message: 'rate limit' } }), { type: 'error', message: 'rate limit' });
  assert.equal(t.handle({ type: 'input_audio_buffer.committed' }), null);
});

test('match: homophones and one wrong syllable still count, unrelated speech does not', () => {
  assert.equal(count('烈焰分天', '烈焰焚天'), 1);
  assert.equal(count('雷庭万军', '雷霆万钧'), 1);
  assert.equal(count('烈焰焚天，烈焰焚天！', '烈焰焚天'), 2);
  assert.equal(count('今天天气不错我们出去玩', '烈焰焚天'), 0);
});

test('match: progress reports the chanted prefix at the end of the text', () => {
  assert.equal(progress('', '天地玄黄宇宙洪荒'), 0);
  assert.equal(progress('天地', '天地玄黄宇宙洪荒'), 2);
  assert.equal(progress('好的，天地玄黄宇', '天地玄黄宇宙洪荒'), 5);
});

test('vad: a click is ignored, speech starts it, a short pause does not end it', () => {
  const v = new Vad();
  const feed = (rms, n) => Array.from({ length: n }, () => v.push(rms)).filter(Boolean);
  assert.deepEqual(feed(0.002, 50), []);
  assert.deepEqual(feed(0.2, 2), [], '40 ms click');
  assert.deepEqual(feed(0.002, 5), []);
  assert.deepEqual(feed(0.2, 20), ['start']);
  assert.deepEqual(feed(0.002, 15), [], '300 ms pause');
  assert.deepEqual(feed(0.2, 5), []);
  assert.deepEqual(feed(0.002, 30), ['end']);
});

test('vad: steady room noise raises the bar', () => {
  const v = new Vad();
  for (let i = 0; i < 400; i++) v.push(0.008);
  assert.ok(![...Array(10)].some(() => v.push(0.014)), 'slightly louder noise is not speech');
  assert.ok([...Array(10)].some(() => v.push(0.1)));
});

test('once: repeated partials fire once, a second occurrence fires again', () => {
  const o = new OncePerUtterance();
  assert.equal(o.take('fire', 1), 1);
  assert.equal(o.take('fire', 1), 0);
  assert.equal(o.take('fire', 2), 1);
  o.reset();
  assert.equal(o.take('fire', 1), 1);
});
