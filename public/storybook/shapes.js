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
