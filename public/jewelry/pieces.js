import * as THREE from 'three';
import { brilliant, stepCut, stretch } from './cuts.js';
import { gem, jade } from './gem.js';

const { sin, cos, PI } = Math;
const TAU = PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0);
const turn = (axis, a) => new THREE.Quaternion().setFromAxisAngle(axis, a);
const mesh = (g, m) => new THREE.Mesh(g, m);

const frame = (at, up, scale) =>
  new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromUnitVectors(Y, up.clone().normalize()), typeof scale === 'number' ? V(scale, scale, scale) : scale);

function scatter({ geometry, material }, frames) {
  const m = new THREE.InstancedMesh(geometry, material, frames.length);
  frames.forEach((f, i) => m.setMatrixAt(i, f));
  m.frustumCulled = false;
  return m;
}
const tube = (pts, r, m, closed = false) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), pts.length * 14, r, 12, closed), m);
const oval = (rx, rz, y, n = 24) => Array.from({ length: n }, (_, i) => V(cos((i / n) * TAU) * rx, y, sin((i / n) * TAU) * rz));

/** Builders for the six pieces, each sized to fit a sphere of radius about 1.6. */
export function workshop(env) {
  const metal = (color) => new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness: 0.13, envMapIntensity: 1.15 });
  const white = metal('#e6e8ec');
  const gold = metal('#f0b85a');
  const full = brilliant();
  const melee = gem(brilliant(true), { env, ior: 2.42, fire: 0.05, bounces: 4, gain: 0.95 });
  const bead = new THREE.SphereGeometry(1, 16, 12);
  const stone = (planes, options) => {
    const g = gem(planes, { env, ...options });
    return mesh(g.geometry, g.material);
  };
  // A claw hugs the girdle and folds over the crown.
  const claw = (phi, rx, rz, y, m, r, drop) => {
    const at = (k, h) => V(cos(phi) * rx * k, y + h, sin(phi) * rz * k);
    const g = new THREE.Group();
    g.add(tube([at(0.55, -drop), at(0.92, -drop * 0.4), at(1.05, 0), at(0.93, rx * 0.12)], r, m));
    const tip = mesh(bead, m);
    tip.position.copy(at(0.91, rx * 0.12));
    tip.scale.setScalar(r * 1.18);
    g.add(tip);
    return g;
  };

  return {
    ruby() {
      const g = new THREE.Group();
      const profile = Array.from({ length: 25 }, (_, i) => {
        const a = (i / 24) * TAU;
        return new THREE.Vector2(0.93 + 0.055 * cos(a) + (cos(a) > 0 ? 0.02 : 0), 0.105 * sin(a));
      });
      const band = mesh(new THREE.LatheGeometry(profile, 160), white);
      band.rotation.x = PI / 2;
      const [rx, rz, y] = [0.4, 0.5, 1.3];
      const main = stone(stretch(full, [rx, 0.42, rz]), { ior: 1.77, fire: 0.012, absorb: [0.35, 13, 6.5], gain: 1.9 });
      main.position.y = y;
      g.add(band, main);
      for (const a of [0.7, 2.44, 3.84, 5.58]) g.add(claw(a, rx, rz, y, white, 0.036, 0.42));
      const halo = [];
      const beads = [];
      const n = 22;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        const b = ((i + 0.5) / n) * TAU;
        halo.push(frame(V(cos(a) * (rx + 0.13), y - 0.07, sin(a) * (rz + 0.13)), V(cos(a) * 0.22, 1, sin(a) * 0.22), 0.074));
        for (const k of [0.07, 0.19]) beads.push(frame(V(cos(b) * (rx + k), y - 0.055, sin(b) * (rz + k)), Y, 0.017));
      }
      const shoulder = [];
      for (const s of [-1, 1]) {
        for (const z of [-0.07, 0.07]) g.add(tube([V(s * 0.62, 0.72, z), V(s * 0.46, 0.94, z * 1.6), V(s * 0.42, y - 0.14, z * 2.6)], 0.042, white));
        for (let i = 0; i < 6; i++) {
          const a = PI / 2 - s * (0.62 + i * 0.13);
          shoulder.push(frame(V(cos(a) * 0.985, sin(a) * 0.985, 0), V(cos(a), sin(a), 0), 0.066));
        }
      }
      g.add(scatter(melee, [...halo, ...shoulder]), scatter({ geometry: bead, material: white }, beads));
      g.add(tube(oval(rx + 0.13, rz + 0.13, y - 0.125), 0.062, white, true), tube(oval(rx * 0.6, rz * 0.6, y - 0.34), 0.03, white, true));
      g.position.y = -0.35;
      g.userData = { scale: 1.08, sparkle: [V(0.2, 1.45, 0.2), V(-0.3, 1.38, 0.3), V(0.5, 1.28, 0), V(-0.5, 1.26, -0.2), V(0, 1.27, 0.64)] };
      return g;
    },

    diamond() {
      const g = new THREE.Group();
      const head = new THREE.Group();
      const main = stone(full, { ior: 2.42, fire: 0.055, bounces: 7, gain: 0.72 });
      main.scale.setScalar(0.62);
      head.add(main, tube(oval(0.4, 0.4, -0.28), 0.032, white, true));
      for (let i = 0; i < 4; i++) head.add(claw(PI / 4 + (i * PI) / 2, 0.62, 0.62, 0, white, 0.045, 0.4));
      head.rotation.x = PI / 2;
      head.position.y = -0.35;
      const bail = mesh(new THREE.TorusGeometry(0.13, 0.04, 14, 40), white);
      bail.scale.y = 1.35;
      bail.rotation.y = PI / 2;
      bail.position.set(0, 0.44, -0.05);
      g.add(head, bail);
      const link = { geometry: new THREE.TorusGeometry(1, 0.23, 8, 18).scale(1.35, 1, 1), material: white };
      for (const s of [-1, 1]) {
        const curve = new THREE.CatmullRomCurve3([V(0, 0.55, -0.05), V(s * 0.42, 1.1, -0.12), V(s * 1.05, 2.2, -0.3), V(s * 1.7, 3.8, -0.7)]);
        const frames = Array.from({ length: 62 }, (_, i) => {
          const q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), curve.getTangentAt((i + 0.5) / 62)).multiply(turn(V(1, 0, 0), i % 2 ? PI / 2 : 0));
          return new THREE.Matrix4().compose(curve.getPointAt((i + 0.5) / 62), q, V(0.036, 0.036, 0.036));
        });
        g.add(scatter(link, frames));
      }
      g.userData = { sway: 0.65, scale: 0.95, sparkle: [V(0.2, -0.2, 0.2), V(-0.3, -0.1, 0.2), V(0.1, -0.7, 0.2), V(-0.1, 0.1, 0.2), V(0.4, -0.45, 0.1)] };
      return g;
    },

    jade() {
      const g = new THREE.Group();
      g.add(mesh(new THREE.TorusGeometry(1.12, 0.2, 64, 220), jade(env)));
      g.userData = { sway: 0.75, tilt: -0.18, scale: 1.12, sparkle: [] };
      return g;
    },

    pearl() {
      const g = new THREE.Group();
      const skin = new THREE.MeshPhysicalMaterial({ color: '#ffdcd3', roughness: 0.16, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06, iridescence: 1, iridescenceIOR: 1.45, iridescenceThicknessMinimum: 260, iridescenceThicknessMaximum: 420, sheen: 0.6, sheenColor: new THREE.Color('#ffc9d6'), envMapIntensity: 0.42 });
      const curve = new THREE.CatmullRomCurve3(Array.from({ length: 21 }, (_, i) => {
        const x = i / 10 - 1;
        return V(sin(x * 1.45) * 1.02, 2.7 - 3.85 * (1 - Math.abs(x) ** 2.4), 0.35 - x * x * 0.9);
      }));
      const len = curve.getLength();
      const n = Math.floor(len / 0.262);
      const frames = Array.from({ length: n }, (_, i) => {
        const u = (i + 0.5) / n;
        return frame(curve.getPointAt(u), Y, (len / n / 2) * (1.02 - 0.1 * Math.abs(u * 2 - 1) ** 3));
      });
      g.add(scatter({ geometry: new THREE.SphereGeometry(1, 48, 32), material: skin }, frames));
      g.userData = { sway: 0.5, scale: 1, sparkle: [V(0, -1.05, 0.5), V(0.5, -0.85, 0.5), V(-0.6, -0.8, 0.5)] };
      return g;
    },

    emerald() {
      const g = new THREE.Group();
      const green = gem(stretch(stepCut(), [0.42, 0.42, 0.42]), { env, ior: 1.58, fire: 0.008, absorb: [13, 1.5, 6.2], gain: 1.7 });
      const stud = gem(full, { env, ior: 2.42, fire: 0.05, bounces: 5, gain: 0.85 });
      const [a, b, dz] = [0.335, 0.455, 0.45];
      const corners = [[a, b * 0.72], [a * 0.68, b], [-a * 0.68, b], [-a, b * 0.72], [-a, -b * 0.72], [-a * 0.68, -b], [a * 0.68, -b], [a, -b * 0.72]].map(([x, z]) => V(x, 0, dz + z));
      const rim = new THREE.CurvePath();
      corners.forEach((c, i) => rim.add(new THREE.LineCurve3(c, corners[(i + 1) % 8])));
      const seats = [];
      const halo = [];
      for (let i = 0; i < 30; i++) {
        const at = rim.getPointAt(i / 30).sub(V(0, 0, dz)).multiplyScalar(1.17).add(V(0, 0.01, dz));
        halo.push(frame(at, Y, 0.043));
        seats.push(frame(at.clone().add(V(0, -0.035, 0)), Y, V(0.056, 0.03, 0.056)));
      }
      const rimShape = new THREE.TubeGeometry(rim, 200, 0.03, 10, true);
      for (const s of [-1, 1]) {
        const face = new THREE.Group();
        face.rotation.x = PI / 2;
        const drop = mesh(green.geometry, green.material);
        drop.position.z = dz;
        const top = mesh(stud.geometry, stud.material);
        top.scale.setScalar(0.2);
        top.position.z = -0.72;
        face.add(drop, top, mesh(rimShape, gold), scatter(melee, halo), scatter({ geometry: bead, material: gold }, seats));
        for (let i = 0; i < 4; i++) {
          const c = claw(PI / 4 + (i * PI) / 2, 0.2, 0.2, 0, gold, 0.022, 0.18);
          c.position.z = -0.72;
          face.add(c);
        }
        const e = new THREE.Group();
        e.add(face, tube([V(0, 0.72, -0.1), V(0, 0.72, -0.5)], 0.02, gold));
        [0.42, 0.29].forEach((y, i) => {
          const l = mesh(new THREE.TorusGeometry(0.075, 0.02, 12, 30), gold);
          l.position.y = y;
          l.rotation.y = i ? 0.2 : PI / 2;
          e.add(l);
        });
        e.position.set(s * 0.72, 0.1, 0);
        g.add(e);
      }
      g.userData = { sway: 0.6, scale: 1.3, sparkle: [V(0.72, 0.82, 0.1), V(-0.72, 0.82, 0.1), V(0.9, -0.2, 0.1), V(-0.6, -0.5, 0.1)] };
      return g;
    },

    sapphire() {
      const g = new THREE.Group();
      const blue = gem(stretch(full, [1, 0.9, 1]), { env, ior: 1.77, fire: 0.012, absorb: [6.5, 3, 0.3], gain: 2.1 });
      const n = 28;
      const blues = [];
      const whites = [];
      const cups = [];
      const pins = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        const at = V(cos(a) * 1.3, 0, sin(a) * 1.12);
        const out = V(cos(a) / 1.3, 0.35, sin(a) / 1.12).normalize();
        const along = V(-sin(a) * 1.3, 0, cos(a) * 1.12).normalize();
        const up = new THREE.Vector3().crossVectors(along, out);
        const s = i % 2 ? 0.112 : 0.15;
        (i % 2 ? whites : blues).push(frame(at, out, s));
        cups.push(frame(at.clone().addScaledVector(out, -0.045), out, V(s * 1.12, 0.07, s * 1.12)));
        for (const p of [-1, 1]) for (const q of [-1, 1]) pins.push(frame(at.clone().addScaledVector(along, p * s * 0.72).addScaledVector(up, q * s * 0.72).addScaledVector(out, 0.012), out, 0.024));
      }
      const lining = white.clone();
      lining.side = THREE.DoubleSide;
      g.add(scatter(blue, blues), scatter(melee, whites), scatter({ geometry: new THREE.CylinderGeometry(1, 0.72, 1.3, 30, 1, true), material: lining }, cups), scatter({ geometry: bead, material: white }, pins));
      g.userData = { tilt: 0.32, scale: 1.1, sparkle: [V(0.3, 0.05, 1.15), V(-0.5, 0.05, 1.05), V(0.9, 0.05, 0.8), V(1.35, 0.05, 0.2), V(-1.2, 0.05, 0.5)] };
      return g;
    },
  };
}
