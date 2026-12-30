import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { studio } from './gem.js';
import { workshop } from './pieces.js';

const { sin, cos, PI } = Math;
const TAU = PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (x) => 1 - (1 - Math.min(1, x)) ** 3;

const SILK = /* glsl */ `
  varying vec2 vUv; uniform float t, aspect; uniform vec3 deep, lit;
  float fold(vec2 p) {
    p += 0.35 * vec2(sin(p.y * 1.7 + t * 0.11), cos(p.x * 1.3 - t * 0.09));
    float a = p.x * 0.85 + p.y * 1.25;
    return sin(a * 2.3 + sin(p.y * 2.1 - p.x * 0.8 + t * 0.13) * 1.3) * 0.5 + 0.28 * sin(a * 4.7 + p.x * 2.4 + 1.3) + 0.1 * sin(a * 9.0 - p.y * 5.0);
  }
  void main() {
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0) * 3.0;
    float e = 0.012, h = fold(p);
    vec3 n = normalize(vec3(h - fold(p + vec2(e, 0.0)), h - fold(p + vec2(0.0, e)), e * 1.5));
    float d = max(0.0, dot(n, normalize(vec3(-0.45, 0.7, 0.75))));
    float s = pow(max(0.0, dot(n, normalize(vec3(-0.2, 0.45, 1.0)))), 22.0);
    vec2 q = vUv - vec2(0.5, 0.56);
    vec3 c = mix(deep, lit, d * d * 0.62) + lit * s * 0.32;
    gl_FragColor = vec4(c * (0.24 + 0.72 * exp(-dot(q, q) * 5.0)), 1.0);
  }`;

export class Showcase {
  constructor(canvas, catalog) {
    this.canvas = canvas;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' }));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
    const env = studio();
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromEquirectangular(env).texture;
    pm.dispose();
    const key = new THREE.DirectionalLight('#fff4ea', 1.7);
    key.position.set(-3, 5, 4);
    this.scene.add(key);
    this.silk = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: { t: { value: 0 }, aspect: { value: 1 }, deep: { value: new THREE.Color(catalog[0].silk[0]) }, lit: { value: new THREE.Color(catalog[0].silk[1]) } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
        fragmentShader: SILK,
      }),
    );
    this.silk.frustumCulled = false;
    this.silk.renderOrder = -10;
    this.scene.add(this.silk);
    const make = workshop(env);
    this.pieces = Object.fromEntries(catalog.map((p) => {
      const holder = new THREE.Group();
      const body = make[p.id]();
      holder.add(body);
      this.scene.add(holder);
      return [p.id, { holder, body, info: p, tint: p.silk.map((c) => new THREE.Color(c)), ...body.userData, spin: 0 }];
    }));
    this.#sparkles();
    this.#dust();
    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), 0.22, 0.45, 1.3));
    this.composer.addPass(new OutputPass());
    this.view = { az: 0.5, el: 0.35, dist: 1 };
    this.target = V(0, 0, 0);
    this.t = 0;
    this.flash = 0;
    this.current = null;
    this.focus = null;
    this.w = 0;
    // Compile every piece up front; otherwise the first mention of each one would stutter.
    r.compile(this.scene, this.camera);
    for (const p of Object.values(this.pieces)) p.holder.visible = false;
    this.stills = this.#photograph(160);
  }

  /** One small still of each piece for the host's list, as canvases keyed by id. */
  #photograph(size) {
    const { renderer: r, camera, scene } = this;
    const { deep, lit } = this.silk.material.uniforms;
    const at = r.toneMappingExposure;
    r.toneMappingExposure = 1.9; // no bloom here, so light it more
    r.setPixelRatio(1);
    r.setSize(size, size, false);
    camera.position.set(0, 1.8, 6);
    camera.lookAt(0, 0, 0);
    const out = {};
    for (const [id, p] of Object.entries(this.pieces)) {
      p.holder.visible = true;
      p.holder.rotation.set(p.tilt || 0, p.sway ? 0.15 : 0.5, 0);
      p.holder.scale.setScalar(p.scale);
      deep.value.copy(p.tint[0]);
      lit.value.copy(p.tint[1]);
      r.render(scene, camera);
      const c = (out[id] = document.createElement('canvas'));
      c.width = c.height = size;
      c.getContext('2d').drawImage(this.canvas, 0, 0);
      p.holder.visible = false;
    }
    deep.value.copy(this.pieces[Object.keys(out)[0]].tint[0]);
    lit.value.copy(this.pieces[Object.keys(out)[0]].tint[1]);
    r.toneMappingExposure = at;
    return out;
  }

  #sparkles() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    for (const [w, h] of [[62, 2.2], [2.2, 62], [16, 16]]) {
      g.save();
      g.translate(64, 64);
      g.scale(w, h);
      const f = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      f.addColorStop(0, 'rgba(255,255,255,.95)');
      f.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = f;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
    const map = new THREE.CanvasTexture(c);
    this.stars = Array.from({ length: 5 }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, blending: THREE.AdditiveBlending, depthTest: false }));
      s.visible = false;
      s.life = -Math.random();
      this.scene.add(s);
      return s;
    });
  }

  #dust() {
    const n = 700;
    this.dust = { pos: new Float32Array(n * 3), vel: new Float32Array(n * 3), life: 0, n };
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.dust.pos, 3));
    this.dust.mesh = new THREE.Points(geo, new THREE.PointsMaterial({ color: new THREE.Color(3.2, 2.2, 1), size: 0.03, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.dust.mesh.frustumCulled = false;
    this.dust.mesh.visible = false;
    this.scene.add(this.dust.mesh);
  }

  burst() {
    const { pos, vel, n } = this.dust;
    pos.fill(0);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const z = Math.random() * 2 - 1;
      const s = 1.5 + Math.random() * 4.5;
      const q = Math.sqrt(1 - z * z);
      vel.set([cos(a) * q * s, z * s + 0.8, sin(a) * q * s], i * 3);
    }
    this.dust.life = 2.6;
    this.flash = 1;
  }

  show(id) {
    if (this.current?.info.id === id) return;
    if (this.current) this.current.leaving = this.t;
    this.current = Object.assign(this.pieces[id], { entered: this.t, leaving: null, spin: 0 });
    this.current.holder.visible = true;
    this.focus = null;
  }

  /** Moves the camera to a selling point; null returns to the slow turntable. */
  look(point) {
    this.focus = point;
  }

  /** Where a point on the current piece appears on the canvas, in CSS pixels. */
  anchor(at, out) {
    this.current.body.localToWorld(out.set(...at)).project(this.camera);
    return out.set((out.x * 0.5 + 0.5) * this.w, (0.5 - out.y * 0.5) * this.h, out.z);
  }

  #resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (w === this.w && h === this.h) return;
    [this.w, this.h] = [w, h];
    const dpr = Math.min(devicePixelRatio, 1.5);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.camera.aspect = this.silk.material.uniforms.aspect.value = w / h;
    this.camera.updateProjectionMatrix();
  }

  draw(dt) {
    this.#resize();
    this.t += dt;
    const { t, current: cur, view, target, camera } = this;
    const k = 1 - Math.exp(-dt * 2.6);
    const u = this.silk.material.uniforms;
    u.t.value = t;
    if (cur) {
      u.deep.value.lerp(cur.tint[0], k);
      u.lit.value.lerp(cur.tint[1], k);
    }
    const f = this.focus?.view;
    const goal = f ? { az: f[0], el: f[1], dist: f[2] } : { az: 0, el: cur?.sway ? 0.08 : 0.42, dist: 1 };
    for (const a in goal) view[a] += (goal[a] - view[a]) * k;
    for (const p of Object.values(this.pieces)) {
      if (!p.holder.visible) continue;
      const inn = ease((t - p.entered) / 1.3);
      const out = p.leaving == null ? 0 : (t - p.leaving) / 0.55;
      if (out >= 1) {
        p.holder.visible = false;
        continue;
      }
      // The turntable parks facing front so a selling point's camera angle always finds it.
      if (f && p === cur) p.spin += (Math.round(p.spin / TAU) * TAU - p.spin) * k;
      else p.spin += dt * (p.sway ? 0.8 : 0.42);
      const rest = p.sway ? sin(p.spin) * p.sway : p.spin;
      p.holder.rotation.set(p.tilt || 0, rest - (1 - inn) * 3.4 + out * 1.8, 0);
      p.holder.position.set(0, (1 - inn) * -2.4 + out * out * 3 + sin(t * 0.8) * 0.03, 0);
      p.holder.scale.setScalar(p.scale * (0.55 + 0.45 * inn) * (1 - out * 0.5));
      p.holder.updateMatrixWorld(true);
    }
    const dist = 7.6 * view.dist * Math.max(1, 0.98 / camera.aspect);
    if (f && cur) target.lerp(cur.body.localToWorld(V(...this.focus.at)).multiplyScalar(0.72), k);
    else target.multiplyScalar(1 - k);
    camera.position.set(target.x + sin(view.az) * cos(view.el) * dist, target.y + sin(view.el) * dist, target.z + cos(view.az) * cos(view.el) * dist);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    this.#twinkle(dt);
    this.#drift(dt);
    this.flash *= Math.exp(-dt * 3);
    this.renderer.toneMappingExposure = 0.95 + this.flash * 0.9;
    this.composer.render(dt);
  }

  #twinkle(dt) {
    const { current: cur, t } = this;
    for (const s of this.stars) {
      s.life -= dt * 1.9;
      if (s.life < -0.35 && cur?.sparkle.length && t - cur.entered > 0.9) {
        const near = V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.16);
        s.at = cur.sparkle[(Math.random() * cur.sparkle.length) | 0].clone().add(near);
        s.owner = cur;
        s.life = 1;
        s.big = 0.3 + Math.random() * 0.55;
      }
      s.visible = s.life > 0 && s.owner === cur;
      if (!s.visible) continue;
      const p = sin(s.life * PI);
      cur.body.localToWorld(s.position.copy(s.at));
      s.scale.setScalar(s.big * p * this.view.dist);
      s.material.rotation = s.life * 0.5;
      s.material.color.setScalar(1.8 * p);
    }
  }

  #drift(dt) {
    const d = this.dust;
    d.life -= dt;
    d.mesh.visible = d.life > 0;
    if (!d.mesh.visible) return;
    const drag = Math.exp(-dt * 1.9);
    for (let i = 0; i < d.n * 3; i++) {
      d.vel[i] *= drag;
      if (i % 3 === 1) d.vel[i] -= dt * 0.7;
      d.pos[i] += d.vel[i] * dt;
    }
    d.mesh.geometry.attributes.position.needsUpdate = true;
    d.mesh.material.opacity = Math.min(1, d.life);
  }
}
