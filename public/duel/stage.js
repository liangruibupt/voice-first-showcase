import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const V = THREE.Vector3;
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const FOE = new V(0, 4.6, -13);

function canvas2d(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}

/** The enemy: an opera-mask demon drawn on a canvas, then lifted into a relief of particles. */
function drawMask() {
  const [, g] = canvas2d(360);
  const half = (fn) => {
    for (const s of [1, -1]) {
      g.save();
      g.translate(180, 180);
      g.scale(s, 1);
      fn();
      g.restore();
    }
  };
  const path = (color, pts, close = true) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 4) g.quadraticCurveTo(pts[i], pts[i + 1], pts[i + 2], pts[i + 3]);
    if (close) g.closePath();
    g.fill();
  };
  half(() => {
    path('#5a4a9a', [30, -70, 60, -150, 128, -172, 120, -110, 66, -58]);
    path('#3b3478', [92, -20, 150, -30, 166, -74, 160, 0, 96, 40]);
    path('#2d2f66', [0, -96, 82, -96, 100, -20, 104, 60, 46, 118, 26, 140, 0, 146]);
    path('#6a55b8', [0, -84, 14, -50, 8, -14, 4, -40, 0, -46]);
    path('#7c62d6', [14, -34, 50, -66, 92, -50, 66, -40, 20, -16]);
    path('#090912', [18, -10, 46, -40, 80, -22, 60, 8, 18, -10]);
    path('#ff3a24', [28, -11, 48, -30, 68, -18, 54, -1, 28, -11]);
    path('#473d92', [0, -20, 12, 10, 20, 34, 10, 44, 0, 42]);
    path('#6a55b8', [30, 26, 70, 20, 88, 6, 78, 52, 40, 62, 48, 40, 30, 26]);
    path('#090912', [0, 66, 40, 58, 62, 50, 48, 96, 0, 98]);
    path('#ffe2b0', [28, 62, 38, 60, 42, 58, 40, 84, 34, 92, 28, 78, 28, 62]);
    path('#ffe2b0', [8, 97, 13, 80, 15, 76, 20, 90, 20, 96]);
  });
  return g.getImageData(0, 0, 360, 360).data;
}

const NOISE = `
vec3 h3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453)*2.-1.;}
vec3 flow(vec3 p){return vec3(sin(p.y*1.7+p.z)+cos(p.z*2.3),sin(p.z*1.9+p.x)+cos(p.x*2.1),sin(p.x*1.6+p.y)+cos(p.y*2.4))*.5;}`;

export class Stage {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    document.body.prepend(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x05050a, 0.022);
    this.camera = new THREE.PerspectiveCamera(52, 1, 0.1, 200);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.75, 0.6, 0.12);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.shake = 0;
    this.t = 0;
    this.jobs = [];
    this.#floor();
    this.#foe();
    this.#sparks();
    this.#dome();
    const resize = () => {
      const dpr = Math.min(devicePixelRatio, 1.5);
      this.renderer.setPixelRatio(dpr);
      this.composer.setPixelRatio(dpr);
      this.renderer.setSize(innerWidth, innerHeight);
      this.composer.setSize(innerWidth, innerHeight);
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.fov = innerWidth < innerHeight ? 78 : 52;
      this.camera.updateProjectionMatrix();
    };
    addEventListener('resize', resize);
    resize();
  }

  #floor() {
    const [c, g] = canvas2d(1024);
    g.translate(512, 512);
    g.strokeStyle = g.fillStyle = '#fff';
    const ring = (r, w) => {
      g.lineWidth = w;
      g.beginPath();
      g.arc(0, 0, r, 0, 7);
      g.stroke();
    };
    [[500, 5], [484, 2], [392, 3], [286, 2], [276, 5], [120, 3]].forEach(([r, w]) => ring(r, w));
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const ringText = (s, r, font) => {
      g.font = font;
      [...s].forEach((ch, i) => {
        g.save();
        g.rotate((i / s.length) * Math.PI * 2);
        g.fillText(ch, 0, -r);
        g.restore();
      });
    };
    ringText('天地玄黄宇宙洪荒日月盈昃辰宿列张寒来暑往秋收冬藏', 438, '54px KaiTi, STKaiti, serif');
    ringText('乾兑离震坤艮坎巽', 196, '44px KaiTi, STKaiti, serif');
    [7, 3, 5, 1, 0, 4, 2, 6].forEach((bits, i) => {
      g.save();
      g.rotate((i / 8) * Math.PI * 2);
      for (let k = 0; k < 3; k++) {
        const y = -340 + k * 20;
        if (bits & (1 << k)) g.fillRect(-46, y, 92, 10);
        else [-46, 8].forEach((x) => g.fillRect(x, y, 38, 10));
      }
      g.restore();
    });
    g.beginPath();
    g.arc(0, 0, 104, Math.PI / 2, -Math.PI / 2);
    g.arc(0, -52, 52, -Math.PI / 2, Math.PI / 2);
    g.arc(0, 52, 52, -Math.PI / 2, Math.PI / 2, true);
    g.fill();
    const map = new THREE.CanvasTexture(c);
    map.anisotropy = 8;
    this.circle = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 11),
      new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0x554a30, opacity: 0.55 }),
    );
    this.circle.rotation.x = -Math.PI / 2;
    this.circle.position.set(0, 0.03, 1);
    this.scene.add(this.circle);

    this.waterU = { time: { value: 0 }, glow: { value: new THREE.Color(0x201838) }, wave: { value: 99 } };
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 120),
      new THREE.ShaderMaterial({
        uniforms: this.waterU,
        vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
        fragmentShader: `varying vec3 w;uniform float time,wave;uniform vec3 glow;
        void main(){float d=length(w.xz-vec2(0.,-13.));float r=0.;
        for(int i=0;i<4;i++){float f=float(i);vec2 k=vec2(cos(f*2.1),sin(f*2.1));r+=sin(dot(w.xz,k)*(1.3+f*.9)+time*(.8+f*.23));}
        float s=pow(max(0.,r*.25+.35),3.);
        float refl=exp(-abs(w.x+r*.35)*.32)*exp(-abs(w.z+7.)*.12);
        vec3 c=glow*(refl*(.35+s*1.5)+.1*exp(-d*.08));
        c+=glow*2.6*exp(-pow((d-wave)*1.1,2.))*exp(-wave*.09);
        gl_FragColor=vec4(c,1.);}`,
      }),
    );
    water.rotation.x = -Math.PI / 2;
    this.scene.add(water);
  }

  #foe() {
    const img = drawMask();
    const N = 46000;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const seed = new Float32Array(N);
    let n = 0;
    while (n < N) {
      const x = rnd(360);
      const y = rnd(360);
      const i = ((y | 0) * 360 + (x | 0)) * 4;
      if (img[i + 3] < 128) continue;
      const [r, g, b] = [img[i] / 255, img[i + 1] / 255, img[i + 2] / 255];
      const lum = r * 0.4 + g * 0.4 + b * 0.2;
      if (lum < 0.06 && Math.random() > 0.12) continue;
      const u = (x - 180) / 180;
      const v = (180 - y) / 180;
      pos.set([u * 6, v * 6, (1 - u * u * 1.5 - v * v * 0.5) * 2.4 + lum * 1.5 + rnd(-0.12, 0.12)], n * 3);
      const c = new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
      const k = r > 0.9 && g < 0.4 ? 3.2 : 1;
      col.set([c.r * k, c.g * k, c.b * k], n * 3);
      seed[n++] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('tint', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.foeU = {
      time: { value: 0 }, hit: { value: 0 }, freeze: { value: 0 }, rage: { value: 0 }, death: { value: 0 }, birth: { value: 0 },
      hitColor: { value: new THREE.Color(1, 1, 1) }, px: { value: 1 },
    };
    this.foe = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: this.foeU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `${NOISE}
      attribute vec3 tint;attribute float seed;uniform float time,hit,freeze,rage,death,birth,px;uniform vec3 hitColor;varying vec4 c;
      void main(){vec3 p=position;float live=1.-freeze;vec3 rn=h3(position*3.);
      p+=flow(p*.5+time*.55)*.16*live*(1.+rage*1.8);
      float jaw=smoothstep(-1.6,-3.4,p.y);p.y-=jaw*rage*1.1;
      float smoke=step(.86,seed);float life=fract(time*.16+seed*9.);
      p+=smoke*live*(vec3(flow(p*.4+time*.2).x*1.6,life*4.2,-life*2.5));
      p+=normalize(vec3(p.xy,1.2)+rn)*hit*(.4+seed*2.6);
      p+=(rn*7.+flow(p*.3+time*.4)*5.+vec3(0.,5.,0.))*pow(death,1.4)*(.5+seed);
      p=mix(rn*16.+vec3(0.,-3.,0.),p,smoothstep(seed*.45,seed*.45+.55,birth));
      p=mix(p,floor(p*3.2+.5)/3.2+rn*.05,freeze*.75);
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
      gl_PointSize=(1.5+seed*2.2+rage*.8+freeze*1.2)*px*13./-mv.z;
      vec3 k=tint*(1.1+rage*1.5);k=mix(k,vec3(.35,.8,1.15)*(.25+dot(tint,vec3(.6))),freeze*.85);k+=hitColor*hit*.55;
      c=vec4(k,(1.-smoke*life)*(1.-death)*.85);}`,
      fragmentShader: 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(c.rgb,c.a*smoothstep(.5,.1,d));}',
    }));
    this.foe.position.copy(FOE);
    this.foe.frustumCulled = false;
    this.scene.add(this.foe);
  }

  /** One shared CPU pool drives glyphs, spells and impacts. */
  #sparks() {
    const N = (this.max = 30000);
    this.p = new Float32Array(N * 3);
    this.v = new Float32Array(N * 3);
    this.c = new Float32Array(N * 3);
    this.life = new Float32Array(N);
    this.size = new Float32Array(N);
    this.fn = new Array(N).fill(null);
    this.age = new Float32Array(N);
    this.cursor = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('tint', new THREE.BufferAttribute(this.c, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('life', new THREE.BufferAttribute(this.life, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.sparkU = { px: { value: 1 } };
    this.sparks = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: this.sparkU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec3 tint;attribute float life,size;uniform float px;varying vec4 c;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=life>0.?max(1.,size*px*12./-m.z):0.;c=vec4(tint,min(1.,life*2.5));}',
      fragmentShader: 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(c.rgb,c.a*smoothstep(.5,0.,d));}',
    }));
    this.sparks.frustumCulled = false;
    this.scene.add(this.sparks);
  }

  emit(x, y, z, vx, vy, vz, color, life, size, fn = null, gain = 1) {
    const i = this.cursor;
    this.cursor = (i + 1) % this.max;
    this.p.set([x, y, z], i * 3);
    this.v.set([vx, vy, vz], i * 3);
    this.c.set([color.r * gain, color.g * gain, color.b * gain], i * 3);
    this.life[i] = life;
    this.size[i] = size;
    this.fn[i] = fn;
    this.age[i] = 0;
    return i;
  }

  #dome() {
    this.domeU = { time: { value: 0 }, on: { value: 0 }, hit: { value: 0 } };
    this.dome = new THREE.Mesh(
      new THREE.IcosahedronGeometry(5.2, 5),
      new THREE.ShaderMaterial({
        uniforms: this.domeU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec3 n,o;void main(){o=position;vec4 m=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;gl_Position=projectionMatrix*m;}',
        fragmentShader: `varying vec3 n,o;uniform float time,on,hit;
        float hex(vec2 p){p=abs(p);return max(dot(p,normalize(vec2(1.,1.732))),p.x);}
        void main(){vec3 d=normalize(o);vec2 u=vec2(atan(d.x,-d.z),d.y)*6.;vec2 r=vec2(1.,1.732);vec2 a=mod(u,r)-r*.5,b=mod(u-r*.5,r)-r*.5;
        vec2 g=dot(a,a)<dot(b,b)?a:b;float e=smoothstep(.4,.5,hex(g));float rise=smoothstep(0.,.25,on*2.4-1.2-d.y);
        float sweep=exp(-pow((fract(time*.25)*3.-1.5-d.y)*5.,2.));
        float k=(e*.38+sweep*.22+hit*(.5+e))*rise*on;gl_FragColor=vec4(vec3(1.,.72,.25)*k,k);}`,
      }),
    );
    this.dome.position.set(0, 1, 2);
    this.scene.add(this.dome);
  }

  glyphPoints(ch, n) {
    const [, g] = canvas2d(96);
    g.fillStyle = '#fff';
    g.font = '86px KaiTi, STKaiti, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(ch, 48, 50);
    const d = g.getImageData(0, 0, 96, 96).data;
    const on = [];
    for (let i = 0; i < 96 * 96; i++) if (d[i * 4 + 3] > 120) on.push(i);
    return Array.from({ length: on.length ? n : 0 }, () => {
      const i = on[(Math.random() * on.length) | 0];
      return [((i % 96) + rnd() - 48) / 48, (48 - ((i / 96) | 0) - rnd()) / 48];
    });
  }

  /** Each recognised character condenses out of the air as burning strokes. */
  glyph(ch, slot, total, hex) {
    const color = new THREE.Color(hex);
    const per = total > 4 ? 4 : total;
    const row = Math.floor(slot / 4);
    const x = ((slot % 4) - (per - 1) / 2) * 1.75;
    const home = new V(x, 4.3 - row * 1.75 - Math.abs(x) * 0.1, 1.2 - Math.abs(x) * 0.12);
    const group = { released: false, ids: [], color };
    for (const [px, py] of this.glyphPoints(ch, 620)) {
      const [tx, ty, tz] = [home.x + px * 0.8, home.y + py * 0.8, home.z + rnd(-0.05, 0.05)];
      const s = rnd(6);
      const id = this.emit(tx + rnd(-3, 3), ty + rnd(-2.4, 1.4), tz + rnd(-1, 2), 0, 0, 0, color, 9, rnd(1.6, 3), (i, dt, age) => {
        const k = 1 - Math.exp(-dt * 9);
        const j = i * 3;
        this.p[j] += (tx + Math.sin(age * 5 + s) * 0.018 - this.p[j]) * k;
        this.p[j + 1] += (ty + Math.cos(age * 4 + s) * 0.018 - this.p[j + 1]) * k;
        this.p[j + 2] += (tz - this.p[j + 2]) * k;
      }, 0.85);
      group.ids.push(id);
    }
    return group;
  }

  /** Lets go of the glyphs: they lose their shape and stream into the spell. */
  release(groups, to = FOE, speed = 1, swirl = 1) {
    for (const g of groups) {
      if (g.released) continue;
      g.released = true;
      for (const i of g.ids) {
        const j = i * 3;
        const [ax, ay, az] = [this.p[j], this.p[j + 1], this.p[j + 2]];
        const [bx, by, bz] = [to.x + rnd(-2, 2), to.y + rnd(-2, 2), to.z + rnd(2, 3.5)];
        const phase = rnd(Math.PI * 2);
        const amp = rnd(0.3, 1.7) * swirl;
        const delay = rnd(0.22);
        this.life[i] = 1.25 / speed + delay;
        this.age[i] = 0;
        this.fn[i] = (id, dt, age) => {
          const k = Math.min(1, Math.max(0, age - delay) * speed);
          const e = k * k * (3 - 2 * k);
          const a = phase + k * 9;
          const w = Math.sin(k * Math.PI) * amp;
          this.p[j] = ax + (bx - ax) * e + Math.cos(a) * w;
          this.p[j + 1] = ay + (by - ay) * e + Math.sin(a) * w;
          this.p[j + 2] = az + (bz - az) * e;
        };
      }
    }
  }

  dissolve(groups) {
    for (const g of groups) {
      if (g.released) continue;
      g.released = true;
      for (const i of g.ids) {
        this.fn[i] = null;
        this.life[i] = rnd(0.3, 0.9);
        this.v.set([rnd(-0.6, 0.6), rnd(0.2, 1.4), rnd(-0.6, 0.6)], i * 3);
      }
    }
  }

  burst(at, hex, n, power, life = 1.2, gravity = -4) {
    const color = new THREE.Color(hex);
    const fall = (i, dt) => (this.v[i * 3 + 1] += gravity * dt);
    for (let i = 0; i < n; i++) {
      const d = new V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(power * Math.pow(Math.random(), 0.6));
      this.emit(at.x + d.x * 0.1, at.y + d.y * 0.1, at.z + 2.5, d.x, d.y, d.z + power * 0.2, color, rnd(0.3, 1) * life, rnd(1.5, 4.5), fall, rnd(0.6, 1.8));
    }
  }

  later(s, fn) {
    this.jobs.push({ at: this.t + s, fn });
  }

  during(s, fn, done) {
    this.jobs.push({ from: this.t, to: this.t + s, fn, done });
  }

  strike(hex, power = 1) {
    this.foeU.hit.value = power;
    this.foeU.hitColor.value.set(hex);
    this.waterU.glow.value.set(hex);
    this.waterU.wave.value = 0;
    this.shake = Math.max(this.shake, 0.35 * power);
  }

  cast(id, groups, crit, hex) {
    const color = new THREE.Color(hex);
    if (id === 'fire') {
      this.release(groups, FOE, 1.25, 1.3);
      const core = new THREE.Color(1, 0.75, 0.3);
      const swirlUp = (i, dt) => {
        const j = i * 3;
        const x = this.p[j];
        this.v[j] += (-(this.p[j + 2] - FOE.z) * 3 - x * 1.4) * dt;
        this.v[j + 2] += (x * 3 - (this.p[j + 2] - FOE.z) * 1.4) * dt;
      };
      this.later(0.85, () => {
        this.strike(hex, 1);
        this.burst(FOE, hex, 1500, 12);
        this.during(1.7, (k) => {
          for (let n = 0; n < 90; n++) {
            const a = rnd(Math.PI * 2);
            const r = rnd(2.5, 6.4) * (1 - k * 0.4);
            this.emit(Math.cos(a) * r, rnd(0, 0.8), FOE.z + Math.sin(a) * r, -Math.sin(a) * 5, rnd(5, 13), Math.cos(a) * 5, Math.random() < 0.3 ? core : color, rnd(0.4, 1.1), rnd(3, 9), swirlUp, 0.9);
          }
          this.foeU.hit.value = Math.max(this.foeU.hit.value, 0.22);
        });
      });
    } else if (id === 'ice') {
      this.release(groups, FOE, 1.1, 0.6);
      this.later(0.95, () => {
        this.strike(hex, 0.5);
        this.burst(FOE, 0xdff8ff, 900, 7, 1.8, -1.5);
        this.#spikes();
      });
    } else if (id === 'bolt') {
      this.release(groups, new V(0, 13, -13), 2.6, 0.5);
      for (let i = 0; i < (crit ? 7 : 4); i++) {
        this.later(0.42 + i * 0.13, () => {
          this.#lightning(crit);
          this.strike(crit ? 0xffffff : hex, crit ? 1.3 : 0.8);
          this.burst(new V(rnd(-2, 2), rnd(3, 6), FOE.z), hex, 260, 14, 0.6);
          this.flash = crit ? 0.9 : 0.5;
        });
      }
    } else if (id === 'shield') {
      this.release(groups, new V(0, 3, -1), 1.8, 2.6);
    } else if (id === 'dragon') {
      this.release(groups, new V(0, 9, -4), 0.9, 3);
      this.#dragon(hex);
    }
  }

  #spikes() {
    this.ice?.removeFromParent();
    const mat = new THREE.MeshBasicMaterial({ color: 0x3a9fc8, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false });
    const edge = new THREE.LineBasicMaterial({ color: 0xaef0ff, transparent: true, opacity: 0.75 });
    this.ice = new THREE.Group();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + rnd(0.2);
      const h = rnd(2.5, 7);
      const geo = new THREE.ConeGeometry(rnd(0.3, 0.8), h, 5).translate(0, h / 2, 0);
      const s = new THREE.Mesh(geo, mat);
      s.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edge));
      const r = rnd(3.4, 6);
      s.position.set(Math.cos(a) * r, 0, FOE.z + Math.sin(a) * r * 0.7 + 1);
      s.rotation.set(-Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4);
      s.userData.delay = rnd(0.4);
      s.scale.y = 0.001;
      this.ice.add(s);
    }
    this.ice.userData.born = this.t;
    this.scene.add(this.ice);
  }

  shatter() {
    if (!this.ice) return;
    this.burst(FOE, 0xbdf3ff, 2200, 16, 1.5, -12);
    this.ice.removeFromParent();
    this.ice = null;
  }

  #lightning(crit) {
    const a = new V(rnd(-7, 7), 17, FOE.z + rnd(-2, 2));
    const b = new V(rnd(-2.5, 2.5), rnd(2, 7), FOE.z + 2.5);
    const segs = [];
    const fork = (p, q, spread, depth) => {
      if (depth === 0) return void segs.push(p, q);
      const m = p.clone().lerp(q, rnd(0.4, 0.6)).add(new V(rnd(-spread, spread), rnd(-spread, spread) * 0.4, rnd(-spread, spread) * 0.5));
      fork(p, m, spread / 2, depth - 1);
      fork(m, q, spread / 2, depth - 1);
      if (depth > 2 && Math.random() < 0.55) fork(m, m.clone().add(new V(rnd(-4, 4), rnd(-5, -1), rnd(-1, 2))), spread / 2, depth - 2);
    };
    fork(a, b, 2.8, 6);
    const pos = [];
    // WebGL lines are one pixel wide, so each segment becomes a camera-facing quad.
    for (let i = 0; i < segs.length; i += 2) {
      const [p, q] = [segs[i], segs[i + 1]];
      const s = new V(q.y - p.y, p.x - q.x, 0).normalize().multiplyScalar(crit ? 0.09 : 0.055);
      const quad = [p.clone().add(s), p.clone().sub(s), q.clone().add(s), q.clone().sub(s)];
      [0, 1, 2, 2, 1, 3].forEach((k) => pos.push(quad[k].x, quad[k].y, quad[k].z));
    }
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2, 4), transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    this.scene.add(mesh);
    this.during(0.32, (k) => (mat.opacity = (1 - k) * (Math.random() < 0.3 ? 0.3 : 1)), () => {
      mesh.removeFromParent();
      geo.dispose();
      mat.dispose();
    });
  }

  #dragon(hex) {
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const k = i / 60;
      const a = k * Math.PI * 4.4;
      const r = 8.5 * (1 - k * 0.45);
      pts.push(new V(Math.sin(a) * r, 1 + Math.sin(k * Math.PI) * 9.5 + (1 - k) * 0.5, -9 + Math.cos(a) * r * 0.75));
    }
    pts.push(new V(0, 11, -3), new V(0, 7, -8), new V(0, 4.8, -14), new V(0, 6, -26));
    const curve = new THREE.CatmullRomCurve3(pts);
    const frames = Array.from({ length: 601 }, (_, i) => {
      const p = curve.getPointAt(i / 600);
      const t = curve.getTangentAt(i / 600);
      const side = new V().crossVectors(t, new V(0, 1, 0)).normalize();
      return { p, side, up: new V().crossVectors(side, t).normalize() };
    });
    const gold = new THREE.Color(hex);
    const hot = new THREE.Color(1, 0.92, 0.65);
    const red = new THREE.Color(1, 0.22, 0.06);
    const T = 4.4;
    const LEN = 0.33;
    const add = (back, ax, ay, size, color, gain) => {
      const s = rnd(6);
      this.emit(0, -50, 0, 0, 0, 0, color, T + 0.4, size, (i, dt, age) => {
        const head = (age / T) * (1 + LEN);
        const k = head - back * LEN;
        const j = i * 3;
        if (k <= 0 || k >= 1) return void (this.p[j + 1] = -50);
        const f = frames[(k * 600) | 0];
        const wob = Math.sin(age * 9 - back * 26) * 0.22;
        const x = ax + Math.sin(age * 6 + s) * 0.03;
        const y = ay + wob;
        this.p[j] = f.p.x + f.side.x * x + f.up.x * y;
        this.p[j + 1] = f.p.y + f.side.y * x + f.up.y * y;
        this.p[j + 2] = f.p.z + f.side.z * x + f.up.z * y;
      }, gain);
    };
    for (let i = 0; i < 11000; i++) {
      const b = 0.05 + Math.pow(Math.random(), 0.85) * 0.95;
      const a = rnd(Math.PI * 2);
      const scale = 0.55 + 0.45 * Math.abs(Math.sin(b * 150));
      const r = 0.92 * Math.pow(1 - b, 0.55) * (0.82 + 0.18 * scale);
      add(b, Math.cos(a) * r, Math.sin(a) * r, rnd(1.4, 3), Math.sin(a) < -0.5 ? hot : gold, scale * 0.8);
    }
    for (let i = 0; i < 2200; i++) {
      const b = 0.04 + rnd(0.93);
      const h = (0.7 + 0.8 * Math.abs(Math.sin(b * 60))) * Math.pow(1 - b, 0.4);
      add(b, rnd(-0.08, 0.08), 0.6 * Math.pow(1 - b, 0.5) + rnd(h), rnd(1.4, 3), red, 1.3);
    }
    for (let i = 0; i < 2600; i++) {
      const k = Math.random();
      const a = rnd(Math.PI * 2);
      const r = (0.55 + 0.75 * Math.sin(Math.min(1, k * 1.5) * Math.PI * 0.75)) * 0.95;
      add(k * 0.062 - 0.008, Math.cos(a) * r, Math.sin(a) * r * 0.78, rnd(1.6, 3.4), k < 0.2 ? hot : gold, 1);
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 260; i++) {
        const k = i / 260;
        add(0.045 + k * 0.07, s * (0.45 + k * 0.9), 0.75 + k * 1.3 + (i % 5 === 0 ? 0.35 * k : 0), 2.6, hot, 1.4);
        add(-0.004 + k * 0.13, s * (0.7 + Math.sin(k * 5) * 0.8 + k), -0.2 + Math.sin(k * 8) * 0.4, 2, hot, 1.2);
        if (i < 90) add(0.022 + rnd(0.004), s * 0.62 + rnd(-0.1, 0.1), 0.5 + rnd(-0.1, 0.1), 4, red, 3.5);
      }
    }
    this.later(T * 0.735, () => {
      this.strike(hex, 2.2);
      this.shake = 1.1;
      this.flash = 1;
      this.burst(FOE, hex, 3600, 24, 2.2);
    });
  }

  foeAttack(blocked) {
    const from = new V(0, 3.6, -10);
    const color = new THREE.Color(0xff2a18);
    for (let i = 0; i < 1500; i++) {
      const d = rnd(0.35);
      const [tx, ty] = [rnd(-3.6, 3.6), rnd(0.5, 5)];
      this.emit(from.x, from.y, from.z, 0, 0, 0, color, 0.9 + d, rnd(2, 6), (id, dt, age) => {
        const k = Math.min(1, Math.max(0, age - d) * 1.6) * (blocked ? 0.62 : 1);
        this.p.set([tx * k * 1.2, from.y + (ty - from.y) * k, from.z + 17 * k * k], id * 3);
      }, 1.2);
    }
    this.later(0.75, () => {
      this.shake = blocked ? 0.4 : 1;
      if (blocked) {
        this.domeU.hit.value = 1.6;
        this.burst(new V(0, 3, -5.5), 0xffd76a, 1400, 12);
      } else this.flash = 0.8;
      this.waterU.glow.value.set(blocked ? 0xffc040 : 0xff2a18);
    });
  }

  update(dt, s) {
    this.t += dt;
    const { p, v, life, age, fn } = this;
    for (let i = 0; i < this.max; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      age[i] += dt;
      const j = i * 3;
      p[j] += v[j] * dt;
      p[j + 1] += v[j + 1] * dt;
      p[j + 2] += v[j + 2] * dt;
      fn[i]?.(i, dt, age[i]);
    }
    for (const k of ['position', 'tint', 'life', 'size']) this.sparks.geometry.attributes[k].needsUpdate = true;

    const jobs = this.jobs;
    this.jobs = [];
    for (const job of jobs) {
      if (job.at !== undefined) {
        if (this.t >= job.at) job.fn();
        else this.jobs.push(job);
      } else {
        const k = Math.min(1, (this.t - job.from) / (job.to - job.from));
        job.fn(k);
        if (k < 1) this.jobs.push(job);
        else job.done?.();
      }
    }

    const ease = (u, to, rate) => (u.value += (to - u.value) * (1 - Math.exp(-dt * rate)));
    const px = this.renderer.getPixelRatio() * (innerHeight / 850);
    const f = this.foeU;
    f.time.value += dt * (1 - f.freeze.value);
    f.px.value = this.sparkU.px.value = px;
    f.birth.value = Math.min(1, f.birth.value + dt * 0.45);
    ease(f.hit, 0, 4);
    ease(f.freeze, s.frozen ? 1 : 0, 5);
    ease(f.rage, s.windup ? 1 : 0, 2.5);
    ease(f.death, s.dead ? 1 : 0, 0.8);
    this.foe.position.y = FOE.y + Math.sin(this.t * 0.8) * 0.3 * (1 - f.freeze.value);
    this.foe.rotation.y = Math.sin(this.t * 0.35) * 0.22 * (1 - f.freeze.value);
    this.foe.scale.setScalar(1 + f.rage.value * 0.12);

    if (this.ice) {
      const a = this.t - this.ice.userData.born;
      for (const c of this.ice.children) c.scale.y = Math.max(0.001, 1 - Math.exp(-Math.max(0, a - c.userData.delay) * 9));
      if (!s.frozen) this.shatter();
    }
    this.domeU.time.value = this.waterU.time.value = this.t;
    ease(this.domeU.on, s.shield ? 1 : 0, 4);
    ease(this.domeU.hit, 0, 4);
    this.waterU.wave.value += dt * 16;
    this.waterU.glow.value.lerp(new THREE.Color(s.windup ? 0x5a1016 : 0x201838), 1 - Math.exp(-dt * 1.4));
    this.circle.rotation.z += dt * (0.08 + s.charge * 2.2);
    this.circle.material.color.lerp(new THREE.Color(s.chargeColor ?? 0x554a30), 1 - Math.exp(-dt * 7));
    this.circle.material.opacity = 0.5 + s.charge * 0.5;

    this.flash = Math.max(0, (this.flash || 0) - dt * 3);
    this.bloom.strength = 0.7 + this.flash * 1.6;
    this.renderer.toneMappingExposure = 1.05 + this.flash * 0.9;
    this.shake = Math.max(0, this.shake - dt * 1.6);
    const q = this.shake * this.shake * 0.6;
    this.camera.position.set(Math.sin(this.t * 0.23) * 0.7 + rnd(-q, q), 3.1 + Math.sin(this.t * 0.31) * 0.2 + rnd(-q, q), 9.4 - s.charge * 0.7);
    this.camera.lookAt(0, 3.7, -8);
    this.composer.render();
  }
}
