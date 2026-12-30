const { sin, cos, tan, PI, hypot, sqrt } = Math;
const D = PI / 180;

/** A facet through the point at horizontal distance r and height y, leaning by `angle` from horizontal. */
const facet = (phi, angle, r, y) => {
  const s = sin(angle * D);
  const c = cos(angle * D);
  return [s * cos(phi), c, s * sin(phi), s * r + c * y];
};
const flip = ([x, y, z, d]) => [x, -y, z, d];

/** Round brilliant: table, stars, bezels, girdle and pavilion, using standard proportions. */
export function brilliant(simple = false) {
  const g = 0.02;
  const top = g + 0.44 * tan(34.5 * D);
  const p = [[0, 1, 0, top]];
  for (let k = 0; k < 8; k++) {
    const a = (k * PI) / 4;
    p.push(facet(a, 34.5, 1, g), flip(facet(a, 40.8, 1, g)));
    if (!simple) p.push(facet(a + PI / 8, 22, 0.56 * cos(PI / 8), top));
  }
  for (let k = 0; k < 16; k++) {
    const a = ((k + 0.5) * PI) / 8;
    if (!simple) p.push(facet(a, 41.5, 1, g), flip(facet(a, 42.6, 1, g)));
    p.push([cos(a), 0, sin(a), 1]);
  }
  return p;
}

/** Emerald (step) cut with clipped corners. */
export function stepCut(a = 0.72, b = 1, clip = 0.84) {
  const p = [[0, 1, 0, 0.3]];
  for (let k = 0; k < 8; k++) {
    const phi = (k * PI) / 4;
    const h = k % 2 ? ((a + b) / sqrt(2)) * clip : k % 4 ? b : a;
    p.push([cos(phi), 0, sin(phi), h]);
    for (const [steps, side] of [[[[52, 0.11], [42, 0.1], [30, 0.1]], (f) => f], [[[56, 0.24], [47, 0.2], [39, 0.2]], flip]]) {
      let [r, y] = [h, 0.03];
      for (const [angle, dy] of steps) {
        p.push(side(facet(phi, angle, r, y)));
        r -= dy / tan(angle * D);
        y += dy;
      }
    }
  }
  return p;
}

/** Stretches a cut without shearing its facet normals. */
export const stretch = (planes, [sx, sy, sz]) =>
  planes.map(([x, y, z, d]) => {
    const n = [x / sx, y / sy, z / sz];
    const l = hypot(...n);
    return [...n.map((v) => v / l), d / l];
  });

/** Triangles of the convex solid bounded by the planes: each facet is a big square clipped by all others. */
export function solid(planes) {
  const pos = [];
  const nor = [];
  planes.forEach(([x, y, z, d], i) => {
    const up = Math.abs(y) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let u = [up[1] * z - up[2] * y, up[2] * x - up[0] * z, up[0] * y - up[1] * x];
    const l = hypot(...u);
    u = u.map((c) => c / l);
    const v = [y * u[2] - z * u[1], z * u[0] - x * u[2], x * u[1] - y * u[0]];
    let poly = [[-9, -9], [9, -9], [9, 9], [-9, 9]].map(([s, t]) => [x * d + u[0] * s + v[0] * t, y * d + u[1] * s + v[1] * t, z * d + u[2] * s + v[2] * t]);
    planes.forEach(([a, b, c, e], j) => {
      if (j === i || !poly.length) return;
      const side = poly.map((q) => q[0] * a + q[1] * b + q[2] * c - e);
      const next = [];
      poly.forEach((q, k) => {
        const m = (k + 1) % poly.length;
        const inside = side[k] <= 1e-9;
        if (inside) next.push(q);
        if (inside !== side[m] <= 1e-9) {
          const t = side[k] / (side[k] - side[m]);
          next.push(q.map((w, o) => w + (poly[m][o] - w) * t));
        }
      });
      poly = next;
    });
    for (let k = 1; k + 1 < poly.length; k++) for (const q of [poly[0], poly[k], poly[k + 1]]) {
      pos.push(...q);
      nor.push(x, y, z);
    }
  });
  return { pos: new Float32Array(pos), nor: new Float32Array(nor) };
}
