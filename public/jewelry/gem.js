import * as THREE from 'three';
import { solid } from './cuts.js';

/** Photo-studio light: dark room, softboxes and pin lights. Contrast here is what makes stones sparkle. */
export function studio() {
  const W = 1024;
  const H = 512;
  const data = new Uint16Array(W * H * 4);
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const box = (az, el, w, h, v, c = [1, 1, 1]) => ({ az, el, w, h, v, c });
  const boxes = [box(0.6, 0.95, 0.7, 0.22, 7), box(-1.3, 0.45, 0.16, 0.75, 6, [0.86, 0.94, 1]), box(2.3, 0.3, 0.2, 0.7, 5, [1, 0.93, 0.84]), box(1.5, 0.1, 0.08, 0.6, 9), box(-2.7, 0.7, 0.45, 0.16, 6), box(-0.3, -0.7, 0.9, 0.12, 1.6, [1, 0.9, 0.85]), box(2.9, -0.4, 0.4, 0.1, 1.8)];
  const pins = Array.from({ length: 70 }, () => ({ az: rnd() * 6.283 - 3.1416, el: Math.asin(rnd() * 1.5 - 0.5), r: 0.012 + rnd() * 0.022, v: 14 + rnd() * 40 }));
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const edge = (x) => 1 / (1 + Math.exp(x * 34));
  for (let y = 0; y < H; y++) {
    const el = ((y + 0.5) / H) * Math.PI - Math.PI / 2;
    const ce = Math.cos(el);
    const near = pins.filter((p) => Math.abs(el - p.el) < 0.15);
    for (let x = 0; x < W; x++) {
      const az = ((x + 0.5) / W) * Math.PI * 2 - Math.PI;
      const base = 0.025 + 0.15 * Math.max(0, Math.sin(el)) + 0.06 * (0.5 + 0.5 * Math.sin(az * 3 + 1)) ** 3;
      const c = [base, base * 0.99, base * 1.03];
      for (const b of boxes) {
        const k = b.v * 0.4 * edge(Math.abs(wrap(az - b.az)) * ce - b.w) * edge(Math.abs(el - b.el) - b.h);
        for (let i = 0; i < 3; i++) c[i] += k * b.c[i];
      }
      for (const p of near) {
        const q = (Math.hypot(wrap(az - p.az) * ce, el - p.el) / p.r) ** 2;
        if (q < 9) for (let i = 0; i < 3; i++) c[i] += p.v * Math.exp(-q * 2);
      }
      const o = (y * W + x) * 4;
      for (let i = 0; i < 3; i++) data[o + i] = THREE.DataUtils.toHalfFloat(c[i]);
      data[o + 3] = 15360;
    }
  }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.wrapS = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const ENV = /* glsl */ `
  uniform sampler2D env;
  vec3 light(vec3 d, float lod) {
    return textureLod(env, vec2(atan(d.z, d.x) * 0.1591549 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.3183099 + 0.5), lod).rgb;
  }`;

/**
 * Traces each view ray through the actual facets: refract in, bounce until it leaves, and split
 * the leaving ray by wavelength. Fire and brilliance come from the geometry, not from a texture.
 */
export function gem(planes, { env, ior, absorb = [0, 0, 0], fire = 0.03, bounces = 6, gain = 1 }) {
  const { pos, nor } = solid(planes);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  const material = new THREE.ShaderMaterial({
    uniforms: { env: { value: env }, planes: { value: planes.map((p) => new THREE.Vector4(...p)) }, ior: { value: ior }, fire: { value: fire }, gain: { value: gain }, absorb: { value: new THREE.Vector3(...absorb) } },
    vertexShader: /* glsl */ `
      varying vec3 vP; varying vec3 vN; flat varying vec3 vEye; flat varying mat3 vR;
      void main() {
        mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = m * instanceMatrix;
        #endif
        vP = position; vN = normal;
        vEye = (inverse(m) * vec4(cameraPosition, 1.0)).xyz;
        vR = mat3(normalize(m[0].xyz), normalize(m[1].xyz), normalize(m[2].xyz));
        gl_Position = projectionMatrix * viewMatrix * m * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${ENV}
      uniform vec4 planes[${planes.length}]; uniform float ior, fire, gain; uniform vec3 absorb;
      varying vec3 vP; varying vec3 vN; flat varying vec3 vEye; flat varying mat3 vR;
      float schlick(float c) { float r = (ior - 1.0) / (ior + 1.0); r *= r; return r + (1.0 - r) * pow(1.0 - c, 5.0); }
      void main() {
        vec3 n = normalize(vN), d = normalize(vP - vEye), p = vP;
        float f = schlick(clamp(-dot(d, n), 0.0, 1.0));
        vec3 col = light(vR * reflect(d, n), 0.0) * f, thr = vec3(1.0 - f);
        d = refract(d, n, 1.0 / ior);
        for (int b = 0; b < ${bounces}; b++) {
          float t = 1e4;
          for (int i = 0; i < ${planes.length}; i++) {
            float k = dot(planes[i].xyz, d);
            if (k > 1e-4) { float h = (planes[i].w - dot(planes[i].xyz, p)) / k; if (h < t && h > -1e-3) { t = h; n = planes[i].xyz; } }
          }
          t = max(t, 0.0);
          p += d * t;
          thr *= exp(-absorb * t);
          vec3 o = refract(d, -n, ior);
          if (dot(o, o) > 0.0) {
            float q = schlick(clamp(dot(o, n), 0.0, 1.0));
            vec3 r = refract(d, -n, ior - fire), v = refract(d, -n, ior + fire);
            if (dot(v, v) < 0.1) v = o;
            col += thr * (1.0 - q) * vec3(light(vR * r, 0.0).r, light(vR * o, 0.0).g, light(vR * v, 0.0).b);
            thr *= q;
          }
          d = reflect(d, n);
        }
        col += thr * light(vR * d, 3.0) * 0.5;
        gl_FragColor = vec4(min(col * gain, vec3(7.0)), 1.0);
      }`,
  });
  return { geometry, material };
}

/** Jade: milky depth, drifting green veins and a polished surface. */
export function jade(env) {
  return new THREE.ShaderMaterial({
    uniforms: { env: { value: env } },
    vertexShader: /* glsl */ `
      varying vec3 vP; varying vec3 vN; varying vec3 vV;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vP = position; vN = mat3(modelMatrix) * normal; vV = cameraPosition - w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${ENV}
      varying vec3 vP; varying vec3 vN; varying vec3 vV;
      float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float noise(vec3 x) {
        vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0);
        return mix(mix(mix(hash(i), hash(i + e.yxx), f.x), mix(hash(i + e.xyx), hash(i + e.yyx), f.x), f.y),
                   mix(mix(hash(i + e.xxy), hash(i + e.yxy), f.x), mix(hash(i + e.xyy), hash(i + e.yyy), f.x), f.y), f.z);
      }
      float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
      float veins(vec3 p) { return smoothstep(0.5, 0.7, fbm(p * 1.5 + fbm(p * 2.2) * 1.4) + 0.075); }
      void main() {
        vec3 n = normalize(vN), v = normalize(vV);
        float c = clamp(dot(n, v), 0.0, 1.0);
        // Sampling a second layer below the surface makes the veins shift against the highlight.
        float g = 0.65 * veins(vP) + 0.55 * veins((vP - v * 0.09) * 1.05);
        vec3 body = mix(vec3(0.30, 0.55, 0.43), vec3(0.58, 0.79, 0.67), fbm(vP * 5.0 + 3.0));
        body = mix(body, vec3(0.01, 0.27, 0.10), clamp(g, 0.0, 0.92));
        vec3 col = body * (light(n, 6.0) * 0.46 + light(refract(-v, n, 0.62), 5.5) * 0.34 + 0.07);
        col += body * pow(1.0 - c, 2.5) * 0.35;
        col += light(reflect(-v, n), 0.6) * (0.045 + 0.7 * pow(1.0 - c, 5.0));
        gl_FragColor = vec4(min(col, vec3(8.0)), 1.0);
      }`,
  });
}
