import { gather } from './shapes.js';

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
const eye = (g, x, y, r) => {
  ell(g, '#2b2230', x, y, r, r * 1.15);
  ell(g, '#fff', x + r * 0.3, y - r * 0.4, r * 0.35);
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
  horse(g) {
    path(g, '#5b3526', 'M120 286C64 262 24 314 30 380c3 30-4 52-18 66 50 8 92-18 94-64 0-28 14-42 36-46z');
    line(g, '#96592f', 34, 'M176 360v104M328 344v120');
    path(g, '#4a3038', 'M157 458h38l7 34h-52zM309 458h38l7 34h-52z');
    ell(g, '#bd7a45', 218, 328, 132, 72);
    line(g, '#bd7a45', 38, 'M114 344v118M276 360v102');
    path(g, '#4a3038', 'M93 456h42l7 36H86zM255 456h42l7 36h-56z');
    path(g, '#bd7a45', 'M186 292C226 264 240 110 326 84l58 92c-40 40-24 90-34 150-8 44-60 60-90 50z');
    path(g, '#5b3526', 'M334 58c-40-14-74 0-86 26-30 4-46 30-44 56-24 14-32 42-22 66-18 20-18 50 0 70 30 10 58-8 62-38 22-14 32-38 28-62 22-14 32-34 30-58 16-8 28-24 32-60z');
    path(g, '#96592f', 'M356 100c-10-34 0-64 20-82 16 22 18 52 8 82z');
    path(g, '#bd7a45', 'M314 100c24-34 78-34 102 0l74 106c18 30 2 64-32 66-22 2-40-8-54-26-54-6-98-54-90-146z');
    path(g, '#f0d3ac', 'M452 152l38 54c18 30 2 64-32 66-22 2-40-8-54-26 0-42 14-76 48-94z');
    path(g, '#bd7a45', 'M314 112c-18-36-14-70 4-94 24 18 38 50 36 84z');
    path(g, '#f0b8a0', 'M324 96c-10-22-8-42-2-56 12 12 20 32 20 52z');
    path(g, '#5b3526', 'M332 62c34-14 74 0 84 40-22-10-32-8-42 14-18-6-36-24-42-54z');
    eye(g, 378, 150, 12);
    ell(g, 'rgba(240,110,110,.45)', 362, 188, 18, 12);
    ell(g, '#7b4a34', 470, 210, 6, 9, -0.5);
    line(g, '#7b4a34', 5, 'M422 242q22 8 38-6');
  },
  dog(g) {
    line(g, '#d99a55', 28, 'M336 436c50 10 84-24 78-72');
    ell(g, '#f3d9ae', 256, 402, 92, 90);
    ell(g, '#fff6e6', 256, 424, 52, 60);
    ell(g, '#f3d9ae', 256, 222, 112, 100);
    path(g, '#a8683a', 'M262 134c60-26 112 20 106 96-20 44-96 40-104-10-6-30-10-56-2-86z');
    ell(g, '#fff6e6', 256, 272, 58, 46);
    path(g, '#a8683a', 'M176 134C110 116 76 180 78 250c2 44 20 72 44 70 34-4 36-60 40-100 4-30 20-50 14-86z');
    path(g, '#8a5230', 'M336 134c66-18 100 46 98 116-2 44-20 72-44 70-34-4-36-60-40-100-4-30-20-50-14-86z');
    path(g, '#e8747c', 'M238 290h36v22a18 18 0 0 1-36 0z');
    face(g, 256, 216, 46, 11);
    ell(g, '#2b2230', 256, 250, 20, 14);
    line(g, '#2b2230', 5, 'M256 262v18m0 0q-16 16-32 4m32-4q16 16 32 4');
    path(g, '#d5493f', 'M176 326c50 22 110 22 160 0l4 26c-54 24-114 24-168 0z');
    ell(g, '#f2b84b', 256, 366, 16);
    ell(g, '#fff6e6', 210, 480, 38, 18);
    ell(g, '#fff6e6', 302, 480, 38, 18);
  },
  plane(g) {
    path(g, '#c2453d', 'M250 236L222 92h54l74 144z');
    path(g, '#d8463e', 'M36 116h62l70 116-96 34z');
    path(g, '#fdf6ee', 'M46 220C150 170 300 160 400 176c60 10 96 46 96 78 0 40-60 66-140 68-130 4-250-20-296-62-16-14-24-30-14-40z');
    path(g, '#5aa7d6', 'M58 258c110 34 300 46 438 0-4 38-62 62-140 64-130 4-250-20-298-64z');
    path(g, '#bfe3ee', 'M410 184c30 6 52 22 66 44-20 6-44 6-64 2-14-8-14-32-2-46z');
    for (let i = 0; i < 6; i++) ell(g, '#5a7fa3', 160 + i * 42, 222, 13, 15);
    ell(g, '#f2b84b', 268, 350, 42, 19);
    ell(g, '#4a3a4a', 302, 350, 9, 17);
    path(g, '#d8463e', 'M206 268c30-8 80-8 118 0L206 410c-12 10-60 10-56-6z');
    path(g, '#c2453d', 'M50 232h70l-54 60H24z');
  },
  frog(g) {
    for (const s of [-1, 1]) {
      ell(g, '#4f9a55', 256 + s * 112, 424, 62, 58, s * 0.4);
      ell(g, '#66b567', 256 + s * 104, 480, 62, 13);
      ell(g, '#66b567', 256 + s * 72, 170, 50);
    }
    ell(g, '#66b567', 256, 390, 106, 94);
    ell(g, '#e6f2b8', 256, 406, 74, 80);
    ell(g, '#66b567', 256, 262, 144, 96);
    for (const s of [-1, 1]) {
      ell(g, '#fff', 256 + s * 70, 170, 36);
      eye(g, 256 + s * 62, 174, 20);
      ell(g, '#f2a08c', 256 + s * 110, 266, 20, 13);
      line(g, '#4f9a55', 26, `M${256 + s * 74} 390L${256 + s * 50} 468`);
      ell(g, '#4f9a55', 256 + s * 50, 480, 32, 12);
      ell(g, '#3f7a48', 256 + s * 11, 236, 4, 5);
    }
    line(g, '#3f7a48', 7, 'M186 280q70 56 140 0');
  },
  pond(g) {
    for (const [x, y, k] of [[60, 210, 30], [84, 150, -14], [112, 230, 20], [396, 220, -20], [424, 130, 14], [450, 190, -26]]) line(g, '#5f9a57', 12, `M${x} 330Q${x} ${y + 60} ${x + k} ${y}`);
    for (const [x, y] of [[72, 160], [410, 120], [440, 180]]) {
      line(g, '#4f8f5b', 8, `M${x + 8} 330L${x} ${y}`);
      line(g, '#8a5a3b', 24, `M${x + 1} ${y}v44`);
    }
    path(g, '#d9bf8a', 'M8 400c0-60 60-90 130-90 50 0 70 10 120 6 60-6 100-10 150 4 60 14 96 40 96 84 0 60-100 88-250 88S8 462 8 400z');
    path(g, '#6db6d8', 'M30 400c0-46 50-70 112-70 50 0 74 10 120 6 56-6 92-8 138 4 50 12 82 34 82 66 0 46-90 68-226 68S30 448 30 400z');
    path(g, '#9bd2e8', 'M70 388c10-26 60-40 110-36-40 8-70 20-110 36zM300 446c50 4 100-6 130-26-20 30-80 42-130 26z');
    path(g, '#66a86c', 'M130 420l50-18c-14-10-60-14-84 2-24 18-6 40 34 40 34 0 56-12 54-28z');
    path(g, '#66a86c', 'M372 384l44-14c-14-8-56-10-74 4-20 16-2 32 32 32 30 0 50-10 46-24z');
    for (const [x, a] of [[-18, -0.7], [18, 0.7], [0, 0]]) ell(g, a ? '#ee7f98' : '#f49db0', 366 + x, 374, 12, 20, a);
  },
  astronaut(g) {
    g.fillStyle = '#9aa9bd';
    g.beginPath();
    g.roundRect(150, 250, 212, 170, 34);
    g.fill();
    for (const s of [-1, 1]) {
      line(g, '#e6e4e4', 56, `M${256 + s * 38} 420v44`);
      ell(g, '#d8463e', 256 + s * 44, 476, 44, 17);
    }
    line(g, '#fdf6ee', 48, 'M190 320l-62 54M322 320l66-62');
    ell(g, '#d8463e', 122, 380, 27);
    ell(g, '#d8463e', 394, 250, 27);
    ell(g, '#fdf6ee', 256, 352, 92, 90);
    g.fillStyle = '#5aa7d6';
    g.beginPath();
    g.roundRect(208, 336, 96, 56, 12);
    g.fill();
    ell(g, '#f7d154', 232, 364, 10);
    ell(g, '#e8615a', 262, 364, 10);
    line(g, '#fff', 6, 'M284 352v24');
    line(g, '#d8463e', 14, 'M176 414q80 34 160 0');
    line(g, '#9aa9bd', 22, 'M190 292q66 32 132 0');
    ell(g, '#fdf6ee', 256, 176, 132, 124);
    ell(g, '#d8463e', 122, 180, 20, 36);
    ell(g, '#d8463e', 390, 180, 20, 36);
    ell(g, '#3f5f8a', 256, 184, 106, 92);
    ell(g, '#f9d9b9', 256, 200, 74, 66);
    path(g, '#5a3a2c', 'M182 196c0-50 36-72 76-72s74 26 72 72c-24-6-44-20-56-38-20 22-52 36-92 38z');
    face(g, 256, 208, 30, 9);
    line(g, '#b0504a', 5, 'M244 234q12 12 24 0');
    line(g, 'rgba(255,255,255,.6)', 12, 'M172 160q10-30 34-44');
  },
  hedgehog(g) {
    const p = [];
    for (let i = 0; i <= 34; i++) {
      const a = Math.PI * (0.93 + i * 0.0335);
      const r = i % 2 ? 1 : 0.82;
      p.push(230 + Math.cos(a) * 214 * r, 400 + Math.sin(a) * 236 * r);
    }
    poly(g, '#7b5038', ...p, 330, 484, 84, 484, 52, 462);
    path(g, '#f3d9ae', 'M280 480c-40-50-30-150 50-160 60-6 80 40 110 66 26 20 56 20 58 38-6 40-80 60-130 60z');
    line(g, '#a87a55', 9, 'M110 370l-22-16M160 310l-16-24M230 280l-4-28M150 400l-24-10M210 350l-14-22M230 420l-26-10');
    ell(g, '#a87a4c', 350, 314, 20, 24);
    ell(g, '#b98c5a', 304, 326, 30, 32);
    ell(g, '#f0b8a0', 306, 330, 16, 18);
    eye(g, 386, 386, 12);
    ell(g, 'rgba(240,110,110,.45)', 366, 424, 20, 12);
    ell(g, '#2b2230', 492, 420, 16, 15);
    line(g, '#8b5a45', 5, 'M420 446q24 8 40-8');
    ell(g, '#c9995a', 160, 480, 36, 14);
    ell(g, '#c9995a', 330, 480, 36, 14);
    ell(g, '#e25a4c', 190, 150, 48, 44);
    line(g, '#7b4a34', 8, 'M190 112q2-20 14-30');
    path(g, '#66a86c', 'M200 100c10-24 36-28 54-20-10 22-32 30-54 20z');
  },
  train(g) {
    for (const [x, y, r] of [[374, 96, 26], [336, 66, 34], [280, 52, 40], [218, 62, 30]]) ell(g, '#eef1f6', x, y, r);
    path(g, '#4a5a80', 'M340 230V150l-20-40h90l-20 40v80z');
    ell(g, '#f2b84b', 270, 226, 32, 34);
    g.fillStyle = '#d8463e';
    g.beginPath();
    g.roundRect(170, 220, 280, 170, 40);
    g.fill();
    line(g, '#f2b84b', 14, 'M296 224v160M376 224v160');
    g.fillStyle = '#5aa0c8';
    g.fillRect(40, 140, 160, 260);
    g.fillStyle = '#4a5a80';
    g.beginPath();
    g.roundRect(16, 112, 208, 40, 16);
    g.fill();
    g.fillStyle = '#ffe39a';
    g.beginPath();
    g.roundRect(74, 184, 92, 86, 14);
    g.fill();
    g.fillStyle = '#4a3a4a';
    g.fillRect(30, 384, 430, 34);
    poly(g, '#f2b84b', 440, 384, 456, 384, 504, 480, 420, 480);
    ell(g, '#ffe39a', 452, 270, 22, 28);
    for (const [x, r] of [[104, 62], [250, 50], [366, 50]]) {
      ell(g, '#4a3a4a', x, 492 - r, r);
      ell(g, '#f2b84b', x, 492 - r, r * 0.66);
      ell(g, '#d8463e', x, 492 - r, r * 0.26);
    }
    line(g, '#fdf6ee', 12, 'M104 442H366');
  },
  boy(g) {
    line(g, '#f3c9a5', 26, 'M228 430v46M284 430v46');
    ell(g, '#d8463e', 220, 482, 32, 13);
    ell(g, '#d8463e', 292, 482, 32, 13);
    line(g, '#f3c9a5', 24, 'M194 316l-50 56M318 306l62-52');
    line(g, '#f7c948', 40, 'M208 298l-28 30M304 300l32-28');
    path(g, '#f7c948', 'M206 264h100l4 90H202z');
    path(g, '#4a7fae', 'M202 336h108l10 104c-20 10-40 10-58 4l-6-24-6 24c-18 6-38 6-58-4z');
    line(g, '#4a7fae', 14, 'M220 280v62M292 280v62');
    ell(g, '#ffe39a', 220, 342, 8);
    ell(g, '#ffe39a', 292, 342, 8);
    path(g, '#5a3a2c', 'M164 140h184c16 40 12 70 0 90H164c-12-20-16-50 0-90z');
    ell(g, '#f9d9b9', 168, 212, 18, 20);
    ell(g, '#f9d9b9', 344, 212, 18, 20);
    ell(g, '#f9d9b9', 256, 206, 82, 76);
    path(g, '#5a3a2c', 'M172 210c-6-40 6-60 20-70h130c18 14 24 36 18 70-14-6-22-18-26-32-10 14-26 16-36 2-12 14-28 14-38 0-10 14-26 14-38 0-4 14-14 26-30 30z');
    path(g, '#4a7fae', 'M156 160C152 90 200 50 256 50s104 40 100 110c-60-18-140-18-200 0z');
    path(g, '#f7c948', 'M256 50c-26 20-36 56-36 98h72c0-42-10-78-36-98z');
    path(g, '#39678f', 'M178 154c60-24 160-22 238 8 14 8 8 22-8 22-70-14-160-18-222-6-20 2-26-16-8-24z');
    ell(g, '#d8463e', 256, 50, 14, 10);
    face(g, 256, 222, 34, 9);
    line(g, '#b0504a', 5, 'M242 250q14 14 28 0');
  },
  duck(g) {
    line(g, '#f2954b', 14, 'M206 440v40M276 440v40');
    ell(g, '#f2954b', 222, 482, 38, 11);
    ell(g, '#f2954b', 292, 482, 38, 11);
    path(g, '#f9d04e', 'M26 262c34 30 70 44 110 36 50-24 80-40 100-70l130 20c50 60 40 200-110 212C110 466 36 380 26 262z');
    ell(g, '#f9d04e', 304, 172, 110, 104);
    path(g, '#e8b030', 'M96 330c40 14 60-22 112-20 50 2 78 34 70 66-10 36-60 50-108 36-40-12-70-42-74-82z');
    line(g, '#c98f1c', 6, 'M150 372q24 16 50 12M176 344q26 16 54 10');
    line(g, '#f9d04e', 16, 'M298 80q-4-36-30-44M304 78q10-34 34-34');
    path(g, '#f2954b', 'M388 166c30-14 62 0 94 6 18 4 14 26-2 28-10 28-66 36-94 10z');
    line(g, '#c9682c', 5, 'M396 202q40 8 82-2');
    eye(g, 346, 156, 14);
    ell(g, 'rgba(240,110,110,.45)', 334, 204, 22, 14);
  },
  pig(g) {
    line(g, '#ee8f98', 12, 'M340 420c40 10 60-20 40-34-20-10-34 20-6 30 26 8 46-8 50-24');
    ell(g, '#f6b8bf', 256, 396, 110, 96);
    ell(g, '#fbd9d8', 256, 416, 64, 66);
    path(g, '#ee8f98', 'M150 110c50-6 90 20 96 60l-70 50c-30-30-40-70-26-110zM362 110c-50-6-90 20-96 60l70 50c30-30 40-70 26-110z');
    ell(g, '#f6b8bf', 256, 238, 122, 104);
    face(g, 256, 226, 56, 10);
    ell(g, '#ee8f98', 256, 262, 46, 34);
    ell(g, '#a8505c', 240, 262, 8, 12);
    ell(g, '#a8505c', 272, 262, 8, 12);
    line(g, '#a8505c', 5, 'M236 308q20 14 40 0');
    ell(g, '#d9737f', 206, 480, 36, 17);
    ell(g, '#d9737f', 306, 480, 36, 17);
  },
  elephant(g) {
    ell(g, '#7f9ab8', 256, 384, 126, 104);
    for (const s of [-1, 1]) {
      ell(g, '#7f9ab8', 256 + s * 80, 446, 50, 46);
      for (let i = -1; i < 2; i++) ell(g, '#fdf6ee', 256 + s * 80 + i * 26, 481, 11, 10);
      ell(g, '#8fa9c4', 256 + s * 148, 176, 92, 114, s * 0.2);
      ell(g, '#f0b8c0', 256 + s * 152, 180, 60, 82, s * 0.2);
    }
    ell(g, '#a5bdd4', 256, 180, 120, 112);
    path(g, '#fff6e6', 'M190 256c-14 34-6 62 20 76 10-20 16-44 18-70zM322 256c14 34 6 62-20 76-10-20-16-44-18-70z');
    line(g, '#a5bdd4', 56, 'M256 230C250 300 236 390 286 404c40 8 66-14 60-60');
    ell(g, '#7f9ab8', 346, 334, 17, 9);
    line(g, '#7f9ab8', 6, 'M234 268h40M234 300h38M234 332h38M240 364l34-12');
    face(g, 256, 178, 58, 11);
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
  for (const s of shapes) {
    g.save();
    g.translate(s.dx, s.dy);
    drawShape(g, s);
    g.restore();
  }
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

const GRID = 128;
function mend(shapes) {
  const c = document.createElement('canvas');
  c.width = c.height = GRID;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.scale(GRID / 512, GRID / 512);
  const masks = shapes.map((s) => {
    g.clearRect(0, 0, 512, 512);
    drawShape(g, s);
    return g.getImageData(0, 0, GRID, GRID).data.filter((_, i) => i % 4 === 3).map((a) => (a > 100 ? 1 : 0));
  });
  return gather(masks, GRID).map(([x, y], i) => ({ ...shapes[i], dx: (x * 512) / GRID, dy: (y * 512) / GRID }));
}

export function cutoutOf(shapes, hanging) {
  const { draw, top } = fit(mend(shapes), hanging);
  return { canvas: cut(draw), top };
}

export const hasArt = (id) => Object.hasOwn(ART, id);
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
