// Paper cut-outs drawn in a 512×512 box, standing on y = 492. All art is code; no image assets.
const ell = (g, c, x, y, rx, ry = rx, a = 0) => {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, rx, ry, a, 0, 7);
  g.fill();
};
const poly = (g, c, ...p) => {
  g.fillStyle = c;
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath();
  g.fill();
};
const path = (g, c, d) => {
  g.fillStyle = c;
  g.fill(new Path2D(d));
};
const line = (g, c, w, d) => {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.lineCap = g.lineJoin = 'round';
  g.stroke(new Path2D(d));
};
const face = (g, x, y, gap, r = 7) => {
  for (const s of [-1, 1]) {
    ell(g, '#2b2230', x + s * gap, y, r, r * 1.15);
    ell(g, '#fff', x + s * gap + r * 0.3, y - r * 0.4, r * 0.35);
    ell(g, 'rgba(240,110,110,.45)', x + s * gap * 1.6, y + r * 2.2, r * 1.5, r);
  }
};

const ART = {
  mountain(g) {
    poly(g, '#8fa9c4', 10, 492, 130, 220, 200, 330, 260, 250, 400, 492);
    poly(g, '#5e7fa3', 120, 492, 300, 60, 500, 492);
    poly(g, '#4c6b8e', 300, 60, 500, 492, 330, 492, 350, 330, 310, 240);
    poly(g, '#fff', 300, 60, 236, 212, 272, 190, 300, 226, 330, 186, 370, 212);
    poly(g, '#fff', 130, 220, 88, 316, 120, 300, 146, 322, 176, 296);
  },
  castle(g) {
    for (const [x, y, w] of [[70, 230, 90], [352, 230, 90], [186, 150, 140]]) {
      g.fillStyle = w > 100 ? '#e7a7a0' : '#d98d8a';
      g.fillRect(x, y, w, 492 - y);
      poly(g, '#5a4a86', x - 14, y + 4, x + w / 2, y - w * 1.05, x + w + 14, y + 4);
      line(g, '#5a4a86', 5, `M${x + w / 2} ${y - w}v-40`);
      poly(g, '#f2b84b', x + w / 2, y - w - 40, x + w / 2 + 40, y - w - 26, x + w / 2, y - w - 12);
      ell(g, '#ffe39a', x + w / 2, y + 56, w * 0.15, w * 0.22);
    }
    g.fillStyle = '#cf7f7f';
    g.fillRect(130, 350, 250, 142);
    for (let i = 0; i < 6; i++) g.fillRect(130 + i * 43, 328, 26, 24);
    path(g, '#6b3f3a', 'M206 492V424a50 50 0 0 1 100 0v68z');
  },
  rainbow(g) {
    ['#e8615a', '#f29a4b', '#f7d154', '#7cc07a', '#5aa7d6', '#8a78c2'].forEach((c, i) => {
      g.strokeStyle = c;
      g.lineWidth = 25;
      g.beginPath();
      g.arc(256, 492, 232 - i * 24, Math.PI, 0);
      g.stroke();
    });
  },
  tree(g) {
    path(g, '#8a5a3b', 'M232 492c12-80 10-140 4-200h42c-4 70-2 130 14 200z');
    for (const [x, y, r, c] of [[150, 260, 84, '#4f8f5b'], [362, 262, 82, '#4f8f5b'], [256, 300, 86, '#457f52'], [200, 164, 92, '#66a86c'], [316, 160, 92, '#66a86c'], [256, 104, 76, '#86c283']]) ell(g, c, x, y, r);
    for (const [x, y] of [[176, 176], [300, 120], [350, 240], [150, 270], [250, 250]]) ell(g, '#e8615a', x, y, 15);
  },
  house(g) {
    g.fillStyle = '#f6dfb3';
    g.fillRect(96, 270, 320, 222);
    g.fillStyle = '#8c4a3c';
    g.fillRect(332, 120, 46, 100);
    poly(g, '#d5604d', 54, 284, 256, 104, 458, 284);
    line(g, '#b84b3c', 6, 'M110 262h292M160 218h192M210 172h92');
    path(g, '#7b4a34', 'M222 492V388a34 34 0 0 1 68 0v104z');
    ell(g, '#f2b84b', 276, 440, 6);
    for (const x of [122, 322]) {
      g.fillStyle = '#ffe08a';
      g.fillRect(x, 330, 68, 68);
      line(g, '#a5704a', 7, `M${x} 330h68v68h-68zM${x + 34} 330v68M${x} 364h68`);
    }
  },
  flower(g) {
    line(g, '#4f8f5b', 16, 'M256 492C246 400 262 330 256 250');
    path(g, '#66a86c', 'M254 430c-90 10-110-50-110-70 60-4 106 20 110 70zM258 400c80 6 100-44 100-62-54-4-96 14-100 62z');
    for (let i = 0; i < 8; i++) ell(g, i % 2 ? '#ee7f98' : '#f49db0', 256 + Math.cos(i * 0.785) * 82, 176 + Math.sin(i * 0.785) * 82, 58, 38, i * 0.785);
    ell(g, '#f7c948', 256, 176, 50);
  },
  mushroom(g) {
    path(g, '#f7ead2', 'M196 492c20-60 14-110 6-170h108c-8 60-14 110 6 170z');
    path(g, '#e25a4c', 'M60 330C70 170 170 120 256 120s186 50 196 210c-90 34-300 34-392 0z');
    for (const [x, y, r] of [[160, 240, 26], [256, 180, 32], [350, 236, 28], [256, 290, 20]]) ell(g, '#fff6e6', x, y, r);
  },
  boat(g) {
    line(g, '#7b4a34', 14, 'M250 400V60');
    path(g, '#fff3dc', 'M266 70c110 70 150 180 158 290H266z');
    path(g, '#e8615a', 'M234 110c-80 60-110 150-116 250h116z');
    path(g, '#8a5a3b', 'M50 384h412c-14 66-60 108-110 108H160c-56 0-96-42-110-108z');
    line(g, '#f7ead2', 9, 'M78 418h356');
    path(g, '#7db7d8', 'M20 492c30-34 60-34 90 0 30-34 60-34 90 0 30-34 60-34 90 0 30-34 60-34 90 0 30-34 60-34 90 0z');
  },
  rabbit(g) {
    for (const s of [-1, 1]) {
      ell(g, '#fdf6ee', 256 + s * 42, 110, 28, 98, s * 0.14);
      ell(g, '#f6b8bf', 256 + s * 42, 116, 13, 72, s * 0.14);
    }
    ell(g, '#fdf6ee', 256, 400, 96, 94);
    ell(g, '#fff', 346, 430, 28);
    path(g, '#5aa0c8', 'M168 372c50 26 126 26 176 0l14 74c-60 24-144 24-204 0z');
    ell(g, '#fdf6ee', 256, 252, 100, 86);
    ell(g, '#fdf6ee', 206, 482, 42, 18);
    ell(g, '#fdf6ee', 306, 482, 42, 18);
    face(g, 256, 246, 38, 9);
    ell(g, '#ee8f98', 256, 272, 9, 6);
    line(g, '#8b6a62', 4, 'M256 279v10m0 0q-12 14-24 4m24-4q12 14 24 4');
  },
  fox(g) {
    path(g, '#e8793b', 'M330 440c120 20 150-90 110-160-10 60-60 70-110 90z');
    path(g, '#fff3e2', 'M452 330c8-20 0-40-12-50-4 26-14 40-28 52z');
    ell(g, '#e8793b', 256, 404, 92, 90);
    ell(g, '#fff3e2', 256, 424, 52, 62);
    poly(g, '#e8793b', 150, 100, 160, 240, 250, 190);
    poly(g, '#e8793b', 362, 100, 352, 240, 262, 190);
    poly(g, '#4a3038', 162, 128, 170, 206, 214, 184);
    poly(g, '#4a3038', 350, 128, 342, 206, 298, 184);
    path(g, '#e8793b', 'M140 236c30-70 202-70 232 0-10 60-70 106-116 112-46-6-106-52-116-112z');
    path(g, '#fff3e2', 'M142 246c50 0 90 30 114 100-50-8-104-50-114-100zM370 246c-50 0-90 30-114 100 50-8 104-50 114-100z');
    face(g, 256, 252, 46, 9);
    ell(g, '#2b2230', 256, 336, 14, 11);
    ell(g, '#4a3038', 210, 482, 36, 17);
    ell(g, '#4a3038', 302, 482, 36, 17);
  },
  bear(g) {
    for (const s of [-1, 1]) {
      ell(g, '#9a6844', 256 + s * 84, 142, 40);
      ell(g, '#d9a981', 256 + s * 84, 146, 22);
      ell(g, '#9a6844', 256 + s * 116, 390, 32, 60, s * -0.4);
    }
    ell(g, '#9a6844', 256, 394, 124, 104);
    ell(g, '#d9a981', 256, 414, 74, 72);
    ell(g, '#9a6844', 256, 216, 118, 104);
    ell(g, '#ecc9a3', 256, 256, 50, 40);
    face(g, 256, 204, 48, 10);
    ell(g, '#2b2230', 256, 240, 17, 12);
    line(g, '#2b2230', 5, 'M256 252v14m0 0q-14 14-26 4m26-4q14 14 26 4');
    path(g, '#d5493f', 'M158 306c60 28 136 28 196 0l6 30c-66 28-142 28-208 0zM318 326l44 72-40 8-26-70z');
  },
  girl(g) {
    line(g, '#f3c9a5', 24, 'M224 430v50M288 430v50');
    ell(g, '#c2453d', 218, 484, 28, 12);
    ell(g, '#c2453d', 294, 484, 28, 12);
    line(g, '#f3c9a5', 22, 'M200 330l-56 56M312 330l60-36');
    path(g, '#d8463e', 'M212 268h88l66 178c-70 18-150 18-220 0z');
    path(g, '#b9362f', 'M150 250C150 110 200 60 256 60s106 50 106 190c-20 40-60 52-106 52s-86-12-106-52z');
    ell(g, '#5a3a2c', 256, 190, 82, 80);
    ell(g, '#f9d9b9', 256, 206, 70, 66);
    path(g, '#5a3a2c', 'M186 196c10-60 60-74 80-66 40 6 58 40 60 66-40-6-60-20-74-40-14 24-36 36-66 40z');
    face(g, 256, 212, 28, 8);
    line(g, '#b0504a', 5, 'M244 238q12 12 24 0');
    ell(g, '#c9995a', 382, 324, 34, 24);
    line(g, '#8a5a3b', 7, 'M350 318c4-44 60-44 64 0');
  },
  cat(g) {
    line(g, '#f0a95c', 28, 'M340 440c80 10 100-60 70-120');
    ell(g, '#f0a95c', 256, 400, 88, 92);
    ell(g, '#fff3e2', 256, 424, 48, 58);
    poly(g, '#f0a95c', 166, 130, 170, 236, 246, 186);
    poly(g, '#f0a95c', 346, 130, 342, 236, 266, 186);
    ell(g, '#f0a95c', 256, 250, 102, 84);
    line(g, '#c97a34', 10, 'M256 176v34M226 182l6 26M286 182l-6 26M160 250h26M352 250h-26');
    face(g, 256, 252, 42, 10);
    ell(g, '#d96a6a', 256, 276, 9, 6);
    line(g, '#fff', 4, 'M206 284l-64-8M206 294l-62 12M306 284l64-8M306 294l62 12');
    ell(g, '#fff3e2', 216, 482, 34, 16);
    ell(g, '#fff3e2', 296, 482, 34, 16);
  },
  dragon(g) {
    path(g, '#6cb37d', 'M120 470C40 460 10 400 20 340c40 60 90 60 130 50 10-90 60-130 130-140l10-90c10-70 80-90 130-70 50 10 80 50 70 90-10 34-50 40-90 38l-10 120c40 60 10 150-40 152H170z');
    path(g, '#d9efc4', 'M250 480c-20-90 20-170 90-190 30 60 30 140-6 190z');
    for (const [x, y, a] of [[70, 398, -0.4], [120, 384, -0.6], [160, 330, -0.9], [206, 270, -0.8], [262, 214, -1.2], [274, 150, -1.4], [312, 98, -0.6]]) {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      poly(g, '#f2a24b', -22, 6, 0, -34, 22, 6);
      g.restore();
    }
    ell(g, '#fff', 402, 118, 22);
    ell(g, '#2b2230', 408, 120, 12);
    ell(g, '#3f7a52', 470, 128, 5, 7);
    line(g, '#3f7a52', 6, 'M400 178q40 6 76-16');
    ell(g, 'rgba(240,110,110,.45)', 392, 158, 16, 10);
    line(g, '#6cb37d', 26, 'M350 310l56 20');
    ell(g, '#58996a', 210, 478, 44, 18);
    ell(g, '#58996a', 320, 478, 44, 18);
  },
  whale(g) {
    path(g, '#4a7fae', 'M30 380c0-130 110-190 220-180 100 10 150 80 170 130 20-10 30-50 20-100 40 10 60 40 62 70 -10 90-70 170-180 190H160C80 484 30 450 30 380z');
    path(g, '#dcebf5', 'M40 420c60 30 170 40 250 20-20 40-60 52-120 52-70 0-110-30-130-72z');
    line(g, '#b8d1e2', 5, 'M80 446q90 26 190 6M110 468q70 14 130 2');
    ell(g, '#2b2230', 116, 360, 11);
    ell(g, '#fff', 119, 356, 4);
    ell(g, 'rgba(240,110,110,.45)', 110, 390, 18, 10);
    line(g, '#8fd0ee', 14, 'M206 190c-4-60-50-70-70-40M210 190c4-60 50-70 70-40');
  },
  turtle(g) {
    ell(g, '#8cc07a', 410, 370, 56, 46);
    line(g, '#8cc07a', 44, 'M150 440l-20 34M340 440l16 34');
    path(g, '#7b5a3c', 'M80 440C84 260 180 220 236 220s150 40 156 220z');
    for (const [x, y, r] of [[236, 300, 44], [150, 370, 34], [322, 370, 34], [236, 400, 30]]) ell(g, '#b98c5a', x, y, r, r * 0.85);
    ell(g, '#2b2230', 424, 358, 8);
    line(g, '#4d7a42', 5, 'M420 392q20 6 34-8');
  },
  sun(g) {
    for (let i = 0; i < 12; i++) {
      g.save();
      g.translate(256, 256);
      g.rotate((i * Math.PI) / 6);
      poly(g, '#f29a3b', -30, -150, 0, -232, 30, -150);
      g.restore();
    }
    ell(g, '#f9c846', 256, 256, 142);
    face(g, 256, 244, 46, 11);
    line(g, '#b8652a', 8, 'M228 286q28 26 56 0');
  },
  moon(g) {
    path(g, '#f8dc83', 'M330 40A220 220 0 1 0 460 350 180 180 0 0 1 330 40z');
    line(g, '#b8893a', 7, 'M196 262q18 14 36 0');
    ell(g, 'rgba(240,110,110,.4)', 186, 300, 20, 12);
    line(g, '#b8893a', 6, 'M222 324q14 14 30 2');
  },
  star(g) {
    const p = [];
    for (let i = 0; i < 10; i++) p.push(256 + Math.sin(i * 0.628) * (i % 2 ? 98 : 220), 256 - Math.cos(i * 0.628) * (i % 2 ? 98 : 220));
    poly(g, '#f9d662', ...p);
  },
  cloud(g) {
    for (const [x, y, r] of [[140, 300, 84], [372, 300, 84], [256, 310, 90], [204, 224, 94], [310, 218, 98]]) ell(g, '#f6f8fb', x, y, r);
    line(g, '#cfdbe8', 9, 'M150 330q30 26 64 0M280 338q34 24 66-4');
  },
  bird(g) {
    path(g, '#4f93c4', 'M90 290c60-10 90-90 180-90 70 0 110 40 120 80l56 20-56 20c-20 60-90 90-160 80-60-6-90-50-140-110z');
    path(g, '#7db7dd', 'M200 280c10-110 80-170 150-190 0 90-30 170-90 206z');
    ell(g, '#2b2230', 356, 260, 9);
    poly(g, '#f2a24b', 388, 268, 450, 288, 388, 300);
  },
  balloon(g) {
    path(g, '#e8615a', 'M256 30c110 0 170 80 170 160 0 90-90 150-130 200h-80C176 340 86 280 86 190 86 110 146 30 256 30z');
    path(g, '#fbe3b4', 'M256 30c60 0 90 80 90 160 0 90-50 150-66 200h-48c-16-50-66-110-66-200 0-80 30-160 90-160z');
    path(g, '#5aa7d6', 'M256 30c22 0 32 80 32 160 0 90-14 150-18 200h-28c-4-50-18-110-18-200 0-80 10-160 32-160z');
    line(g, '#7b4a34', 5, 'M220 390l6 40M292 390l-6 40');
    g.fillStyle = '#9a6844';
    g.fillRect(214, 428, 84, 60);
    line(g, '#7b4a34', 5, 'M214 448h84M214 468h84');
  },
};

const layer = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 560;
  return [c, c.getContext('2d')];
};

/** Draws one shape written by the model (see shapes.js). */
export function drawShape(g, s) {
  if (s.t === 'ellipse') ell(g, s.c, s.x, s.y, s.rx, s.ry, (s.a * Math.PI) / 180);
  else if (s.t === 'path') path(g, s.c, s.d);
  else if (s.t === 'rect') {
    g.fillStyle = s.c;
    g.beginPath();
    g.roundRect(s.x, s.y, s.w, s.h, s.r);
    g.fill();
  } else if (s.t === 'ring') {
    g.strokeStyle = s.c;
    g.lineWidth = s.w;
    g.beginPath();
    g.arc(s.x, s.y, s.r, 0, 7);
    g.stroke();
  }
  else if (s.t === 'line') line(g, s.c, s.w, s.d);
  else if (s.t === 'face') face(g, s.x, s.y, s.gap, s.r);
  else {
    ell(g, '#2b2230', s.x, s.y, s.r, s.r * 1.15);
    ell(g, '#fff', s.x + s.r * 0.3, s.y - s.r * 0.4, s.r * 0.35);
  }
}

/** The blank sheet that stands in for a character while it is being drawn. */
export function blankCard(name) {
  const [c, g] = layer();
  const sheet = () => {
    g.fillStyle = '#fffaf0';
    g.beginPath();
    g.roundRect(30, 14, 500, 536, 26);
    g.fill();
    g.setLineDash([16, 13]);
    g.lineWidth = 4;
    g.strokeStyle = '#c9b796';
    g.stroke();
    g.setLineDash([]);
  };
  sheet();
  g.fillStyle = '#9a8566';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `${Math.min(150, 440 / name.length)}px KaiTi, STKaiti, serif`;
  g.fillText(name, 280, 280);
  let empty = true;
  return {
    canvas: c,
    glue(shape) {
      if (empty) sheet();
      empty = false;
      g.save();
      g.translate(280, 285);
      g.scale(0.88, 0.88);
      g.translate(-256, -256);
      g.shadowColor = 'rgba(70,40,15,.35)';
      g.shadowBlur = 5;
      g.shadowOffsetY = 3;
      drawShape(g, shape);
      g.restore();
    },
  };
}

/** The model rarely fills its box exactly, so stand the drawing on the ground line (or centre it in the sky). */
function fit(shapes, hanging) {
  const [c, g] = layer();
  g.translate(24, 24);
  shapes.forEach((s) => drawShape(g, s));
  const px = g.getImageData(0, 0, 560, 560).data;
  let [x0, y0, x1, y1] = [560, 560, 0, 0];
  for (let y = 0; y < 560; y++) {
    for (let x = 0; x < 560; x++) {
      if (px[(y * 560 + x) * 4 + 3] < 40) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  }
  if (x1 < x0) throw new Error('Nothing on the paper');
  const [w, h] = [x1 - x0 + 1, y1 - y0 + 1];
  const k = Math.min(2, 484 / Math.max(w, h));
  return { draw: (a) => a.drawImage(c, x0, y0, w, h, 256 - (w * k) / 2, hanging ? 256 - (h * k) / 2 : 492 - h * k, w * k, h * k), top: (h * k) / 512 };
}

export function cutoutOf(shapes, hanging) {
  const { draw, top } = fit(shapes, hanging);
  return { canvas: cut(draw), top };
}

export const cutout = (id) => cut(ART[id]);

/** Cut the drawing out of white card: a white rim plus paper grain. */
function cut(draw) {
  const [art, a] = layer();
  a.translate(24, 24);
  draw(a);
  const [white, w] = layer();
  w.drawImage(art, 0, 0);
  w.globalCompositeOperation = 'source-in';
  w.fillStyle = '#fffaf0';
  w.fillRect(0, 0, 560, 560);
  const [out, o] = layer();
  for (let i = 0; i < 24; i++) o.drawImage(white, Math.cos(i * 0.262) * 10, Math.sin(i * 0.262) * 10);
  o.drawImage(art, 0, 0);
  o.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 5000; i++) {
    o.fillStyle = i % 2 ? 'rgba(255,255,255,.09)' : 'rgba(60,30,10,.06)';
    o.fillRect(Math.random() * 560, Math.random() * 560, 1 + Math.random() * 5, 1.4);
  }
  return out;
}
