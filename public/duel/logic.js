import { count, progress } from '../shared/match.js';

export const SPELLS = {
  fire: { name: '火', chant: '烈焰焚天', damage: 16, color: 0xff6a1f, hint: '灼烧' },
  ice: { name: '冰', chant: '冰封万里', damage: 10, color: 0x7fe3ff, hint: '冻结敌人' },
  bolt: { name: '雷', chant: '雷霆万钧', damage: 14, color: 0xb79bff, hint: '对冻结目标暴击' },
  shield: { name: '盾', chant: '金光护体', damage: 0, color: 0xffd76a, hint: '抵挡下一击' },
  dragon: { name: '龙', chant: '天地玄黄宇宙洪荒', damage: 60, color: 0xffc23d, hint: '需要满灵力' },
};

/** Which chant the speaker is part-way through, judged from a still-changing transcript. */
export function charging(text) {
  let best = null;
  for (const [id, s] of Object.entries(SPELLS)) {
    const n = progress(text, s.chant);
    if (n && (!best || n > best.n)) best = { id, n, total: s.chant.length };
  }
  return best;
}

export const heard = (text) => Object.entries(SPELLS).map(([id, s]) => ({ id, count: count(text, s.chant) })).filter((h) => h.count);

const WINDUP = 4;

export class Duel {
  constructor() {
    this.reset();
  }

  reset() {
    Object.assign(this, { t: 0, hp: 100, foe: 100, qi: 0, frozen: 0, shield: 0, next: 14, windup: false, over: null });
  }

  cast(id) {
    if (this.over) return null;
    const s = SPELLS[id];
    if (id === 'dragon' && this.qi < 100) return { id, fizzle: true };
    const out = { id, damage: s.damage, crit: false };
    if (id === 'dragon') this.qi = 0;
    else this.qi = Math.min(100, this.qi + 25);
    if (id === 'shield') this.shield = this.t + 12;
    if (id === 'bolt' && this.frozen > this.t) {
      out.damage *= 2;
      out.crit = true;
      this.frozen = 0;
    }
    if (id === 'ice') {
      this.frozen = this.t + 9;
      this.next = Math.max(this.next, this.frozen + WINDUP + 1);
      this.windup = false;
    }
    this.foe = Math.max(0, this.foe - out.damage);
    if (!this.foe) this.over = 'win';
    return out;
  }

  /** Advances time; returns 'windup', 'blocked' or 'hit' when the enemy acts. */
  tick(dt) {
    if (this.over) return null;
    this.t += dt;
    if (!this.windup && this.t >= this.next - WINDUP) {
      this.windup = true;
      return 'windup';
    }
    if (this.t < this.next) return null;
    this.windup = false;
    this.next = this.t + 13;
    if (this.shield > this.t) {
      this.shield = 0;
      return 'blocked';
    }
    this.hp = Math.max(0, this.hp - 22);
    if (!this.hp) this.over = 'lose';
    return 'hit';
  }
}
