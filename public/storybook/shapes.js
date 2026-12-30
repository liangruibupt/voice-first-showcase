const HEX = /^#[0-9a-f]{6}$/i;
const PATH = /^M[MLHVCSQTAZ0-9 ,.\-]+$/i;
const num = (s, lo, hi) => (/^-?\d+(\.\d+)?$/.test(s ?? '') ? Math.min(hi, Math.max(lo, Number(s))) : NaN);

/** Reads one line of the drawing language the model writes; anything malformed is null, so no markup can get through. */
export function parseShape(row) {
  const [t, ...a] = String(row).trim().split(/\s+/);
  const ok = (shape) => (Object.values(shape).some(Number.isNaN) ? null : shape);
  if (t === 'ellipse' && HEX.test(a[0])) return ok({ t, c: a[0], x: num(a[1], -100, 612), y: num(a[2], -100, 612), rx: num(a[3], 1, 400), ry: num(a[4], 1, 400), a: num(a[5] ?? '0', -360, 360) });
  if (t === 'rect' && HEX.test(a[0])) return ok({ t, c: a[0], x: num(a[1], -100, 612), y: num(a[2], -100, 612), w: num(a[3], 1, 612), h: num(a[4], 1, 612), r: num(a[5] ?? '0', 0, 300) });
  if (t === 'ring' && HEX.test(a[0])) return ok({ t, c: a[0], w: num(a[1], 1, 80), x: num(a[2], -100, 612), y: num(a[3], -100, 612), r: num(a[4], 1, 400) });
  if (t === 'face') return ok({ t, x: num(a[0], 0, 512), y: num(a[1], 0, 512), gap: num(a[2], 4, 120), r: num(a[3], 3, 24) });
  if (t === 'eye') return ok({ t, x: num(a[0], 0, 512), y: num(a[1], 0, 512), r: num(a[2], 3, 24) });
  const w = t === 'line' ? num(a[1], 1, 80) : 0;
  const d = a.slice(t === 'line' ? 2 : 1).join(' ');
  if ((t === 'path' || t === 'line') && HEX.test(a[0]) && d.length < 1200 && PATH.test(d)) return ok({ t, c: a[0], w, d });
  return null;
}

/**
 * A model sometimes leaves a head floating above its shoulders. Given one n x n mask per shape (non-zero where it has
 * paint), returns how far to move each shape, in mask pixels, so that every loose piece overlaps the largest one.
 * Pieces further away than `reach` are left alone.
 */
export function gather(masks, n, reach = n * 0.2) {
  const group = masks.map((_, i) => i);
  const owner = new Int32Array(n * n).fill(-1);
  masks.forEach((m, i) => {
    for (let p = 0; p < n * n; p++) {
      if (!m[p]) continue;
      if (owner[p] < 0) owner[p] = i;
      const [a, b] = [group[owner[p]], group[i]];
      if (a !== b) group.forEach((g, k) => { if (g === b) group[k] = a; });
    }
  });
  const pieces = [...new Set(group)].map((id) => {
    const on = new Set();
    masks.forEach((m, i) => { if (group[i] === id) for (let p = 0; p < n * n; p++) if (m[p]) on.add(p); });
    const rim = [...on].filter((p) => ![p - 1, p + 1, p - n, p + n].every((q) => on.has(q))).map((p) => [p % n, Math.floor(p / n)]);
    return { id, area: on.size, rim };
  }).filter((p) => p.area).sort((a, b) => b.area - a.area);
  const moves = masks.map(() => [0, 0]);
  const main = pieces.shift()?.rim;
  while (pieces.length) {
    let best = { d: Infinity };
    for (const piece of pieces) {
      for (const [x, y] of piece.rim) {
        for (const [u, v] of main) {
          const d = Math.hypot(u - x, v - y);
          if (d < best.d) best = { d, piece, dx: u - x, dy: v - y };
        }
      }
    }
    const { d, piece, dx, dy } = best;
    if (d > reach) break;
    // Tuck it in a little, so that it is glued on rather than just touching.
    const k = 1 + Math.min(n * 0.03, Math.sqrt(piece.area) * 0.2) / d;
    group.forEach((g, i) => { if (g === piece.id) moves[i] = [dx * k, dy * k]; });
    main.push(...piece.rim.map(([x, y]) => [x + dx * k, y + dy * k]));
    pieces.splice(pieces.indexOf(piece), 1);
  }
  return moves;
}
