import * as THREE from 'three';
import { blankCard, cutout, cutoutOf, hasArt } from './art.js';
import { CAST } from './cues.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const HEIGHT = { mountain: 4.6, castle: 4.2, rainbow: 7.4, tree: 2.9, house: 2.5, flower: 1.25, mushroom: 1.15, boat: 2.2, rabbit: 1.7, fox: 1.75, bear: 2.15, girl: 1.9, cat: 1.5, dragon: 2.4, whale: 2.5, turtle: 1.3, sun: 1.7, moon: 1.6, star: 0.62, cloud: 1.7, bird: 1, balloon: 1.9, horse: 2.6, dog: 1.65, frog: 1.45, hedgehog: 1.3, duck: 1.45, pig: 1.7, elephant: 2.7, boy: 1.9, astronaut: 2.05, train: 2.9, pond: 4.3, plane: 2.5 };
// Where a rider sits when the middle of the drawing is not the back: sideways and up, as shares of the mount.
const SADDLE = { horse: [-0.2, 0.42], elephant: [0, 0.85] };
// Too large to share one picture with a rider, or gone as soon as the light changes.
const NO_SEAT = new Set(['tree', 'house', 'pond', 'sun', 'moon', 'star']);
const ROWS = {
  back: { z: -2.5, xs: [-2.7, 2.7, 0, -4.4, 4.4] },
  mid: { z: -1.1, xs: [-4.5, 4.4, -3.1, 3, -1.7, 1.6, -5, 4.9, 0.2] },
  actor: { z: 1, xs: [-1.1, 1.2, -2.7, 2.8, 0.1, -4, 4.1, -1.9, 2] },
  sky: { z: -1.4, xs: [3.3, -3.3, 0.4, -1.6, 1.9, -4.7, 4.8, -0.6, 2.6] },
};
const MOOD = {
  day: { bg: 0xcfa87a, key: 0xffe2b8, power: 95, amb: 0xf3dcc0, ambPower: 1.15 },
  night: { bg: 0x141a33, key: 0x8fa8ff, power: 48, amb: 0x4a5aa0, ambPower: 0.75 },
  rain: { bg: 0x5b6672, key: 0xc3d3e2, power: 52, amb: 0x9fb0c2, ambPower: 1 },
};

export class Book {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    document.body.prepend(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(MOOD.day.bg);
    this.scene.fog = new THREE.Fog(MOOD.day.bg, 18, 40);
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 80);
    this.items = [];
    this.textures = new Map();
    this.tops = new Map([['pond', 0.01], ['plane', 0.6]]);
    /** A rider and its mount drawn as one picture: id → { parts: [rider, mount], kind, h }. */
    this.poses = new Map();
    /** What each live drawing was made of, so that the same figure can be drawn again in another pose. */
    this.colours = new Map();
    /** Called for a figure nobody has drawn yet; must call `sketch` before it returns. */
    this.onblank = () => {};
    this.pageNo = 0;
    this.weather = {};
    this.night = false;
    this.utterance = 0;
    this.t = 0;
    this.excite = 0;
    this.lines = [];
    this.#lights();
    this.#book();
    this.#particles();
    const resize = () => {
      this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      this.renderer.setSize(innerWidth, innerHeight);
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.fov = Math.min(48, Math.max(36, 58 / this.camera.aspect));
      // On a tall screen step back until the whole spread fits.
      this.back = Math.max(1, 0.524 / (Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect));
      this.scene.fog.near = 18 * this.back;
      this.scene.fog.far = 40 * this.back;
      this.camera.updateProjectionMatrix();
    };
    addEventListener('resize', resize);
    resize();
  }

  #lights() {
    this.amb = new THREE.HemisphereLight(MOOD.day.amb, 0x6b4a30, MOOD.day.ambPower);
    this.key = new THREE.SpotLight(MOOD.day.key, MOOD.day.power, 40, 0.75, 0.6, 1.25);
    this.key.position.set(-6, 11, 8);
    this.key.target.position.set(0, 0.5, -0.5);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.03;
    this.key.shadow.radius = 5;
    this.lamp = new THREE.PointLight(0xffb45a, 0, 9, 1.4);
    this.lamp.position.set(0, 1.6, 2.6);
    this.scene.add(this.amb, this.key, this.key.target, this.lamp);
  }

  #paper(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = '#f8efdc';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,255,255,.2)' : 'rgba(120,80,40,.055)';
      g.fillRect(Math.random() * w, Math.random() * h, rnd(1, 9), 1.4);
    }
    return [c, g];
  }

  #book() {
    const [wc, wg] = this.#paper(1024, 1024);
    wg.fillStyle = '#6d4429';
    wg.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 700; i++) {
      wg.strokeStyle = `rgba(${i % 2 ? '30,14,6' : '190,130,80'},${rnd(0.04, 0.16)})`;
      wg.lineWidth = rnd(0.5, 3);
      const y = Math.random() * 1024;
      wg.beginPath();
      wg.moveTo(0, y);
      wg.bezierCurveTo(300, y + rnd(-14, 14), 700, y + rnd(-14, 14), 1024, y);
      wg.stroke();
    }
    const wood = new THREE.CanvasTexture(wc);
    wood.colorSpace = THREE.SRGBColorSpace;
    wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
    wood.repeat.set(4, 6);
    const table = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.65 }));
    table.rotation.x = -Math.PI / 2;
    table.position.y = -0.62;
    table.receiveShadow = true;
    this.scene.add(table);

    // Layered paper hills close off the table like the back of a toy theatre.
    this.hills = [[-7, 0xc48a60, 1.5, 3], [-9.5, 0xdcab7c, 2.7, 8], [-12, 0xf0cb9a, 3.9, 14]].map(([z, color, h, s]) => {
      const hill = new THREE.Shape().moveTo(-26, -1);
      for (let x = -26; x <= 26; x += 0.5) hill.lineTo(x, h + Math.sin(x * 0.32 + s) * 0.8 + Math.sin(x * 0.75 + s * 2) * 0.35);
      const m = new THREE.Mesh(new THREE.ShapeGeometry(hill.lineTo(26, -1)), new THREE.MeshStandardMaterial({ color, roughness: 1, emissive: color, emissiveIntensity: 0.3 }));
      m.position.z = z;
      this.scene.add(m);
      return m;
    });

    const cover = new THREE.Mesh(new THREE.BoxGeometry(12.7, 0.14, 7.9), new THREE.MeshStandardMaterial({ color: 0x8c2f2a, roughness: 0.7 }));
    cover.position.set(0, -0.54, 0);
    cover.castShadow = cover.receiveShadow = true;
    this.scene.add(cover);

    const [pc, pg] = this.#paper(2048, 1280);
    this.page = { c: pc, g: pg, clean: pg.getImageData(0, 0, 2048, 1280) };
    this.pageMap = new THREE.CanvasTexture(pc);
    this.pageMap.colorSpace = THREE.SRGBColorSpace;
    this.pageMap.anisotropy = 8;
    const geo = new THREE.PlaneGeometry(12, 7.4, 80, 1).rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, this.#rise(p.getX(i)));
    geo.computeVertexNormals();
    const pages = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: this.pageMap, roughness: 0.95 }));
    pages.receiveShadow = true;
    this.scene.add(pages);
    const block = new THREE.Mesh(new THREE.BoxGeometry(12, 0.3, 7.4), new THREE.MeshStandardMaterial({ color: 0xe6d6b8, roughness: 1 }));
    block.position.y = -0.32;
    block.castShadow = true;
    this.scene.add(block);

    this.leaf = new THREE.Mesh(new THREE.PlaneGeometry(6, 7.4, 24, 1).rotateX(-Math.PI / 2).translate(3, 0, 0), new THREE.MeshStandardMaterial({ color: 0xf8efdc, roughness: 0.95, side: THREE.DoubleSide }));
    this.leaf.castShadow = true;
    this.leaf.visible = false;
    this.leafBase = this.leaf.geometry.attributes.position.array.slice();
    this.scene.add(this.leaf);
    this.write('');
  }

  #rise(x) {
    return 0.13 * Math.sin(Math.min(1, Math.abs(x) / 2.4) * Math.PI * 0.5) - 0.13;
  }

  /** The story itself is printed at the foot of the page as it is told. */
  write(text) {
    const { g, clean } = this.page;
    g.putImageData(clean, 0, 0);
    const shade = g.createLinearGradient(880, 0, 1168, 0);
    shade.addColorStop(0, 'rgba(90,55,25,0)');
    shade.addColorStop(0.5, 'rgba(90,55,25,.42)');
    shade.addColorStop(1, 'rgba(90,55,25,0)');
    g.fillStyle = shade;
    g.fillRect(880, 0, 288, 1280);
    g.font = '64px KaiTi, STKaiti, serif';
    g.fillStyle = '#4a3322';
    g.textBaseline = 'alphabetic';
    const wrap = (s) => {
      const rows = [];
      let row = '';
      for (const ch of s) {
        if (g.measureText(row + ch).width > 800 && !/[，。！？,.!?]/.test(ch)) {
          rows.push(row);
          row = '';
        }
        row += ch;
      }
      return [...rows, row];
    };
    // Drop whole sentences from the top so the page never opens mid-word.
    const sentences = text.match(/[^。！？!?]*[。！？!?]?/g);
    while (sentences.length > 2 && wrap(sentences.join('')).length > 4) sentences.shift();
    const rows = wrap(sentences.join(''));
    // Two columns, one per page, so no line runs across the spine.
    rows.slice(-4).forEach((r, i) => g.fillText(r, i < 2 ? 100 : 1160, 1130 + (i % 2) * 84));
    this.pageMap.needsUpdate = true;
  }

  #spec(id) {
    return this.poses.get(id) ?? CAST[id];
  }

  /** Everyone on stage who is this figure, alone or in a picture with its mount or rider. */
  #on(id) {
    return this.items.filter((i) => !i.leaving && (i.id === id || this.poses.get(i.id)?.parts.includes(id)));
  }

  ready(id) {
    return hasArt(id) || this.colours.has(id);
  }

  #texture(id) {
    if (!this.textures.has(id)) {
      if (hasArt(id)) this.textures.set(id, this.#map(cutout(id)));
      else this.onblank(id);
    }
    return this.textures.get(id);
  }

  #map(canvas) {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  /** Stands a named blank card in for a new character; pieces are glued on as they arrive, then it is cut out. */
  sketch(id, name) {
    const card = blankCard(name);
    const blank = this.#map(card.canvas);
    const shapes = [];
    this.textures.set(id, blank);
    return {
      glue: (shape) => {
        shapes.push(shape);
        card.glue(shape);
        blank.needsUpdate = true;
      },
      finish: () => {
        const { canvas, top } = cutoutOf(shapes, this.#spec(id)?.kind === 'sky');
        this.textures.set(id, this.#map(canvas));
        this.tops.set(id, top);
        this.colours.set(id, [...new Set(shapes.map((s) => s.c).filter(Boolean))].slice(0, 6));
        for (const i of this.items) if (i.id === id) i.reveal = 0;
        setTimeout(() => blank.dispose(), 2000);
      },
      drop: () => {
        this.textures.delete(id);
        const pose = this.poses.get(id);
        if (!pose) this.hide(id);
        else for (const i of this.#on(id)) {
          this.#part(i);
          this.place(pose.parts[0], 'ride', pose.parts[1]);
        }
        setTimeout(() => blank.dispose(), 2000);
      },
    };
  }

  /** The id under which these two can share one picture, or null when they have to stay separate figures. */
  pose(who, what) {
    const [rider, mount] = [CAST[who], CAST[what]];
    const seats = ['sky', 'mid', 'actor'];
    if (who === what || NO_SEAT.has(what) || !seats.includes(rider?.kind) || !seats.includes(mount?.kind)) return null;
    const id = `pose:${who}>${what}`;
    const taken = (part) => this.#on(part).some((i) => i.id !== id && this.poses.get(i.id)?.parts.some((p, k) => p === part && (part === what || k)));
    if (this.#on(who).length > 1 || this.#on(what).length > 1 || taken(who) || taken(what)) return null;
    const tall = (part) => HEIGHT[part] ?? CAST[part].h;
    if (!this.poses.has(id)) this.poses.set(id, {
      parts: [who, what],
      kind: mount.kind === 'sky' ? 'sky' : 'actor',
      h: Math.min(4.2, Math.max(tall(who), tall(what) * 0.85 + tall(who) * 0.45)),
    });
    return id;
  }

  /** True while two separate figures sit one on the other. */
  rides(who, what) {
    return this.#on(who).some((i) => i.id === who && i.host?.rel === 'ride' && i.host.item.id === what);
  }

  /** Swaps two figures for the picture that shows them together. */
  unite(id, born) {
    if (this.#on(id).length) return;
    const [who, what] = this.poses.get(id).parts;
    for (const i of this.#on(who)) if (this.poses.has(i.id)) this.#part(i);
    const pair = [...this.#on(what), ...this.#on(who)];
    for (const i of pair) i.leaving = true;
    this.#pop(id, this.poses.get(id).kind, 0, born, true, pair[0]?.x);
  }

  /** Takes such a picture apart again; returns the rider. */
  #part(i) {
    i.leaving = true;
    const [who, what] = this.poses.get(i.id).parts.map((id) => CAST[id] && [id, CAST[id].kind]);
    if (what) this.#pop(...what, 0, i.born, true, i.x);
    return who && this.#pop(...who, 0, i.born, true, i.x + (i.x > 2 ? -1.5 : 1.5));
  }

  /** Puts one character on, or behind, another; `down` puts it back on its own spot. */
  place(who, rel, what) {
    if (who === what) return;
    const leads = (i) => this.poses.get(i.id)?.parts[0] === who;
    if (rel === 'down') return this.#on(who).forEach((i) => (leads(i) ? this.#part(i) : this.#seat(i)));
    const together = (i) => this.poses.get(i.id)?.parts.includes(who);
    const hosts = this.#on(what).filter((i) => !together(i));
    if (!hosts.length) return;
    const movers = this.#on(who).map((i) => (leads(i) && rel !== 'behind' ? this.#part(i) : i)).filter(Boolean);
    movers.forEach((i, k) => {
      const item = hosts[k % hosts.length];
      // The newest sentence wins: whatever the host itself sits on must not lead back to its rider.
      for (let h = item; h; h = h.host?.item) if (h.host?.item === i) this.#seat(h);
      this.#seat(i, { rel, item, k: Math.floor(k / hosts.length) });
    });
  }

  #seat(i, host) {
    if (i.host?.item === host?.item && i.host?.rel === host?.rel) return;
    i.host = host;
    // Someone already standing hops over; a newcomer pops up in the right place.
    i.hop = i.open > 0.3 ? { from: i.pivot.position.clone(), t: 0 } : undefined;
  }

  show(id, n = 1, born = this.utterance) {
    const { kind } = CAST[id];
    if (id === 'night' || id === 'day') {
      this.night = id === 'night';
      if (this.night) this.hide('sun');
      else ['moon', 'star', 'firefly'].forEach((k) => this.hide(k));
      return;
    }
    if (kind === 'weather') {
      this.weather[id] = true;
      if (id === 'rain') this.hide('sun');
      return;
    }
    if (id === 'moon' || id === 'star') this.night = true;
    if (id === 'sun') {
      this.night = false;
      this.weather.rain = false;
    }
    if (id === 'rainbow') this.weather.rain = false;
    const have = this.#on(id).length;
    for (let k = have; k < n; k++) this.#pop(id, kind, (k - have) * 0.14, born, !k);
  }

  /** A pond is folded where the reeds meet the water: they stand up, the water lies on the page and follows its curve. */
  #pond(h, x) {
    const w = h * 1.09;
    const geo = new THREE.PlaneGeometry(w, 1, 40, 2);
    const { position: p, uv } = geo.attributes;
    const fold = 220 / 560;
    for (let i = 0; i < p.count; i++) {
      const row = Math.floor(i / 41);
      p.setY(i, this.#rise(x + p.getX(i)) - this.#rise(x) + 0.015 + (row ? 0 : w * (1 - fold)));
      p.setZ(i, row === 2 ? h * 0.21 : h * -0.21);
      uv.setY(i, [1, fold, 0][row]);
    }
    geo.computeVertexNormals();
    return geo;
  }

  #pop(id, kind, delay, born, first, at) {
    const row = ROWS[kind];
    const spots = id === 'house' ? [0.15, -3.8, ...row.xs] : id === 'pond' ? [0.4, -2.8, 2.8] : row.xs;
    const free = [...(at === undefined ? [] : [at]), ...spots].filter((x) => !this.items.some((i) => i.kind === kind && !i.leaving && Math.abs(i.x - x) < 0.6));
    if (!free.length) {
      // A full row still makes room for a new face: whoever has been there longest leaves.
      const oldest = first && this.items.filter((i) => i.kind === kind && !i.leaving && i.born < born).sort((a, b) => a.born - b.born)[0];
      if (!oldest) return;
      oldest.leaving = true;
      free.push(oldest.x);
    }
    const h = HEIGHT[id] ?? this.#spec(id).h;
    const x = id === 'rainbow' ? 0.3 : free[0] + rnd(-0.12, 0.12);
    const geo = id === 'pond' ? this.#pond(h, x) : new THREE.PlaneGeometry(h * 1.09, h * 1.09).translate(0, kind === 'sky' ? 0 : h * 0.5, 0);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: this.#texture(id), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.95 }));
    mesh.castShadow = mesh.receiveShadow = true;
    const pivot = new THREE.Group();
    pivot.add(mesh);
    const small = id === 'flower' || id === 'mushroom';
    const z = (id === 'rainbow' ? -3.1 : row.z) + (small || id === 'pond' ? 1.1 : id === 'house' ? 0.3 : kind === 'actor' && h < 1.75 ? 0.3 : 0) + rnd(-0.14, 0.14);
    const y = kind === 'sky' ? (id === 'star' ? rnd(3.9, 5.1) : id === 'bird' ? rnd(3.1, 3.7) : rnd(3.9, 4.4)) : this.#rise(x) + 0.01;
    pivot.position.set(x, y, z);
    if (kind === 'sky') {
      const string = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 9).translate(0, 4.5 + h * 0.36, -0.02), new THREE.MeshStandardMaterial({ color: 0xd9c9a8 }));
      pivot.add(string);
    }
    this.scene.add(pivot);
    const item = { id, kind, x, y, z, h, pivot, mesh, open: 0, vel: 0, delay, seed: rnd(0, 9), born };
    this.items.push(item);
    // Flowers grow on the near bank, not in the water.
    const ponds = this.items.filter((i) => i.id === 'pond' && !i.leaving);
    for (const i of this.items) if ((i.id === 'flower' || i.id === 'mushroom') && ponds.some((p) => Math.abs(p.x - i.x) < 2.3)) i.z = 1.25;
    return item;
  }

  /** Speech recognition may revise "bears" into "rabbits"; put back what the revision no longer mentions. */
  retract(mark, keep) {
    const gone = new Set();
    for (const i of this.items) {
      if (i.born <= mark.scene || i.leaving || keep.has(i.id)) continue;
      i.leaving = true;
      gone.add(i.id);
    }
    for (const id of Object.keys(this.fx)) {
      if (!this.weather[id] || mark.weather[id] || keep.has(id)) continue;
      this.weather[id] = false;
      gone.add(id);
    }
    return gone;
  }

  mark() {
    return { scene: this.utterance++, night: this.night, weather: { ...this.weather } };
  }

  nudge(id) {
    this.#on(id).forEach((i) => (i.vel += 2));
  }

  /** Whoever leaves while riding rides off, so a shared picture goes as a whole. */
  hide(id, born) {
    if (id in this.weather) this.weather[id] = false;
    this.#on(id).filter((i) => born === undefined || i.born === born).forEach((i) => (i.leaving = true));
  }

  turn() {
    this.items.forEach((i) => (i.leaving = true));
    this.weather = {};
    this.night = false;
    this.flip = 0;
    this.pageNo++;
  }

  #particles() {
    const N = 900;
    this.dropPos = new Float32Array(N * 3);
    this.drops = Array.from({ length: N }, () => ({ x: rnd(-6, 6), y: rnd(0, 7), z: rnd(-3.4, 3.4), s: rnd(0, 9), k: rnd(0.7, 1.3) }));
    const make = (geo, mat, n) => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.count = 0;
      m.frustumCulled = false;
      this.scene.add(m);
      return m;
    };
    const paper = (color, extra) => new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.9, ...extra });
    const drop = new THREE.Shape().moveTo(0, 0.16).quadraticCurveTo(0.07, -0.02, 0, -0.07).quadraticCurveTo(-0.07, -0.02, 0, 0.16);
    const leaf = new THREE.Shape().moveTo(-0.17, 0).quadraticCurveTo(0, 0.12, 0.17, 0).quadraticCurveTo(0, -0.12, -0.17, 0);
    this.fx = {
      rain: { m: make(new THREE.ShapeGeometry(drop), paper(0x5fa9dc), 320), level: 0, n: 320 },
      snow: { m: make(new THREE.CircleGeometry(0.065, 6), paper(0xffffff), 420), level: 0, n: 420 },
      wind: { m: make(new THREE.ShapeGeometry(leaf), paper(0xe0913c), 110), level: 0, n: 110 },
      firefly: { m: make(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe67a }), 70), level: 0, n: 70 },
    };
  }

  #weather(dt) {
    const o = (this.dummy ??= new THREE.Object3D());
    for (const [id, f] of Object.entries(this.fx)) {
      f.level += ((this.weather[id] ? 1 : 0) - f.level) * (1 - Math.exp(-dt * 1.8));
      f.m.count = f.level < 0.02 ? 0 : Math.round(f.n * f.level);
      for (let i = 0; i < f.m.count; i++) {
        const d = this.drops[i];
        const t = this.t * d.k;
        if (id === 'rain') {
          o.position.set(d.x, 6.5 - ((t * 7 + d.s) % 6.5), d.z);
          o.rotation.set(0, d.s, 0);
        } else if (id === 'snow') {
          o.position.set(d.x + Math.sin(t + d.s) * 0.5, 6.5 - ((t * 0.9 + d.s) % 6.5), d.z);
          o.rotation.set(t + d.s, t * 0.7, 0);
        } else if (id === 'wind') {
          o.position.set(((t * 3.6 + d.s * 3) % 15) - 7.5, 0.6 + (d.y % 3.6) + Math.sin(t * 2 + d.s) * 0.5, d.z);
          o.rotation.set(t * 3, t * 2 + d.s, t);
        } else {
          o.position.set(d.x * 0.85 + Math.sin(t * 0.7 + d.s) * 0.7, 0.4 + (d.y % 2.6) + Math.sin(t + d.s * 2) * 0.35, d.z * 0.7);
          o.scale.setScalar(0.4 + Math.max(0, Math.sin(t * 2.2 + d.s)) * 1.1);
        }
        o.updateMatrix();
        o.scale.setScalar(1);
        f.m.setMatrixAt(i, o.matrix);
      }
      f.m.instanceMatrix.needsUpdate = true;
    }
  }

  #turning(dt) {
    if (this.flip === undefined) return;
    this.flip += dt / 1.5;
    const k = Math.min(1, this.flip);
    this.leaf.visible = k < 1;
    const e = k * k * (3 - 2 * k);
    const p = this.leaf.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const r = this.leafBase[i * 3];
      const u = r / 6;
      // The free edge lags behind the spine, which is what makes a sheet look like paper.
      const a = Math.PI * Math.min(1, Math.max(0, e * 1.35 - u * 0.35)) * (1 - 0.0001);
      p.setXYZ(i, Math.cos(a) * r, 0.02 + Math.sin(a) * r * 0.86, this.leafBase[i * 3 + 2]);
    }
    p.needsUpdate = true;
    this.leaf.geometry.computeVertexNormals();
    if (k >= 1) this.flip = undefined;
  }

  /** Runs after everyone has moved: finishes a card's flip, and carries riders along with their hosts, hosts first. */
  #settle(i, dt) {
    if (i.settled === this.t) return;
    i.settled = this.t;
    if (i.reveal !== undefined) {
      i.reveal = Math.min(1, i.reveal + dt / 0.7);
      if (i.reveal >= 0.5) i.mesh.material.map = this.textures.get(i.id) ?? i.mesh.material.map;
      i.mesh.rotation.y = (i.reveal < 0.5 ? i.reveal : i.reveal - 1) * Math.PI;
      if (i.reveal === 1) i.reveal = undefined;
    }
    if (i.host?.item.leaving) this.#seat(i);
    const at = i.pivot.position;
    if (i.host) {
      const { item, rel, k } = i.host;
      this.#settle(item, dt);
      const tall = (o) => o.h * (this.tops.get(o.id) ?? 0.93);
      const side = (k % 2 ? -1 : 1) * Math.ceil(k / 2);
      // Sky figures hang by their middle, all others stand on their feet.
      const foot = (item.kind === 'sky' ? -tall(item) / 2 : 0) + (i.kind === 'sky' ? tall(i) / 2 : 0);
      at.copy(item.pivot.position);
      if (rel === 'behind') {
        at.x += item.h * 0.27 * (k % 2 ? -1 : 1);
        at.y += foot;
        at.z -= 0.5 + k * 0.15;
      } else {
        // A rider sits just behind its mount, so that the mount hides its legs, and leans with it.
        const lean = item.mesh.rotation.z + item.pivot.rotation.z;
        const [aside, high] = SADDLE[item.id] ?? [0, 0.42];
        const up = foot + tall(item) * (rel === 'ride' ? high : 0.97);
        at.x += (rel === 'ride' ? aside * item.h : 0) + side * 0.5 * Math.cos(lean) - up * Math.sin(lean);
        at.y += up * Math.cos(lean) + side * 0.5 * Math.sin(lean);
        at.z += rel === 'ride' ? -0.08 : 0.04;
        i.mesh.rotation.z = lean;
      }
    }
    if (!i.hop) return;
    i.hop.t = Math.min(1, i.hop.t + dt / 0.7);
    const { from, t } = i.hop;
    at.lerpVectors(from, (this.goal ??= new THREE.Vector3()).copy(at), t * t * (3 - 2 * t));
    at.y += Math.sin(t * Math.PI) * 0.5;
    if (t === 1) i.hop = undefined;
  }

  update(dt) {
    this.t += dt;
    this.excite = Math.max(0, this.excite - dt * 0.3);
    const gust = this.fx.wind.level;
    for (const i of this.items) {
      i.delay -= dt;
      i.pivot.visible = i.delay <= 0;
      if (!i.pivot.visible) continue;
      // Under-damped spring: cut-outs overshoot upright and rock back, like a real pop-up.
      const goal = i.leaving ? 0 : 1;
      i.vel += ((goal - i.open) * 70 - i.vel * (i.leaving ? 15 : 6.2)) * dt;
      i.open += i.vel * dt;
      const t = this.t + i.seed;
      const { pivot, mesh } = i;
      if (i.id === 'cloud') mesh.material.color.lerp((this.cloudTint ??= new THREE.Color()).set(this.weather.rain ? 0x66707f : 0xffffff), 1 - Math.exp(-dt * 2));
      if (i.kind === 'sky') {
        pivot.position.y = i.y + (1 - i.open) * 6;
        pivot.rotation.z = Math.sin(t * 0.9) * (0.035 + gust * 0.12);
        pivot.rotation.y = Math.sin(t * 0.6) * 0.22;
        pivot.position.x = i.x + (i.id === 'star' || i.id === 'sun' || i.id === 'moon' ? 0 : Math.sin(t * 0.3) * 0.5);
        pivot.position.z = i.z;
      } else if (i.id === 'pond') pivot.scale.setScalar(Math.max(0.01, i.open));
      else {
        pivot.position.set(i.x, i.y, i.z);
        pivot.rotation.x = (i.open - 1) * Math.PI * 0.49;
        pivot.rotation.z = Math.sin(t * 2.6) * gust * 0.05;
        if (i.kind === 'actor') {
          const v = 1.3 + this.excite * 6.5;
          mesh.rotation.z = Math.sin(t * v) * (0.035 + this.excite * 0.09);
          pivot.position.y = i.y + Math.abs(Math.sin(t * v)) * (0.03 + this.excite * 0.4);
          pivot.position.x = i.x + Math.sin(t * 0.9) * this.excite * 0.9;
        }
      }
    }
    for (const i of this.items) this.#settle(i, dt);
    this.items = this.items.filter((i) => {
      if (!i.leaving || i.open > 0.03) return true;
      i.pivot.removeFromParent();
      i.mesh.geometry.dispose();
      i.mesh.material.dispose();
      return false;
    });
    this.#weather(dt);
    this.#turning(dt);

    const m = this.night ? MOOD.night : this.weather.rain ? MOOD.rain : MOOD.day;
    const k = 1 - Math.exp(-dt * 1.6);
    const tmp = (this.tmp ??= new THREE.Color());
    this.scene.background.lerp(tmp.set(m.bg), k);
    this.scene.fog.color.copy(this.scene.background);
    this.key.color.lerp(tmp.set(m.key), k);
    this.amb.color.lerp(tmp.set(m.amb), k);
    this.key.intensity += (m.power - this.key.intensity) * k;
    this.amb.intensity += (m.ambPower - this.amb.intensity) * k;
    for (const h of this.hills) h.material.emissiveIntensity += ((this.night ? 0.02 : this.weather.rain ? 0.12 : 0.3) - h.material.emissiveIntensity) * k;
    this.lamp.intensity += ((this.night ? 11 + Math.sin(this.t * 7) * 0.7 : 0) - this.lamp.intensity) * k;

    this.camera.position.set(Math.sin(this.t * 0.16) * 1.5, (6.1 + Math.sin(this.t * 0.21) * 0.35) * this.back, 12.6 * this.back);
    this.camera.lookAt(0, 1.0, -0.2);
    this.renderer.render(this.scene, this.camera);
  }
}
