import { pinyin } from 'pinyin-pro';

// Speech models pick homophones (火球术 / 火球数), so phrases are compared by sound, not by character.
const soften = (s) => s.replace(/^([zcs])h/, '$1').replace(/ng$/, 'n').replace(/^ü|v/, 'u');
const cache = new Map();

export function sounds(text) {
  if (cache.has(text)) return cache.get(text);
  const chars = [...text.toLowerCase()].filter((c) => /[\p{L}\p{N}]/u.test(c));
  const py = pinyin(chars.join(''), { toneType: 'none', type: 'array' });
  // Runs of Latin letters stay one array entry in some versions; fall back to raw characters then.
  const out = (py.length === chars.length ? py : chars.map((c) => pinyin(c, { toneType: 'none' }))).map(soften);
  if (cache.size > 800) cache.clear();
  cache.set(text, out);
  return out;
}

const tolerance = (n) => (n >= 4 ? Math.floor(n / 4) : 0);

/** How many times `phrase` is heard in `text`. */
export function count(text, phrase) {
  const t = sounds(text);
  const p = sounds(phrase);
  let hits = 0;
  for (let i = 0; i + p.length <= t.length; ) {
    let miss = 0;
    for (let j = 0; j < p.length && miss <= tolerance(p.length); j++) miss += t[i + j] !== p[j];
    if (miss <= tolerance(p.length)) {
      hits++;
      i += p.length;
    } else i++;
  }
  return hits;
}

/** Length of the longest prefix of `phrase` that `text` currently ends with. */
export function progress(text, phrase) {
  const t = sounds(text);
  const p = sounds(phrase);
  for (let n = Math.min(p.length, t.length); n > 0; n--) {
    let miss = 0;
    for (let j = 0; j < n; j++) miss += t[t.length - n + j] !== p[j];
    if (miss <= (n >= 4 ? tolerance(n) : 0)) return n;
  }
  return 0;
}
