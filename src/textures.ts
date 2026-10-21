// Вся графика рисуется кодом на canvas — без внешних картинок.
import Phaser from 'phaser';
import { PASTRY_DRAW } from './pastries';

function canvasTex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  draw(tex.getContext());
  tex.refresh();
}

interface BunPalette {
  crust: string;
  body: [string, string, string, string];
  slit: string;
  slitLight: string;
  seed: string;
}

const BUN_PLAIN: BunPalette = {
  crust: '#b5651d',
  body: ['#ffe2a1', '#f5b65a', '#d9822b', '#a9561a'],
  slit: 'rgba(140, 70, 20, 0.55)',
  slitLight: 'rgba(255, 230, 170, 0.6)',
  seed: '#fff6df',
};

const BUN_GOLD: BunPalette = {
  crust: '#b8860b',
  body: ['#fffbe0', '#ffe066', '#f2b705', '#a8760a'],
  slit: 'rgba(150, 100, 0, 0.5)',
  slitLight: 'rgba(255, 255, 220, 0.8)',
  seed: '#ffffff',
};

/** Пышная булочка с кунжутом. */
function drawBun(c: CanvasRenderingContext2D, w: number, h: number, pal: BunPalette = BUN_PLAIN) {
  const cx = w / 2;
  const cy = h / 2 + h * 0.04;
  const rx = w * 0.44;
  const ry = h * 0.38;

  // тень
  c.fillStyle = 'rgba(90, 45, 15, 0.25)';
  c.beginPath();
  c.ellipse(cx, cy + ry * 0.78, rx * 0.9, ry * 0.25, 0, 0, Math.PI * 2);
  c.fill();

  // нижняя корочка
  c.fillStyle = pal.crust;
  c.beginPath();
  c.ellipse(cx, cy + ry * 0.12, rx, ry * 0.88, 0, 0, Math.PI * 2);
  c.fill();

  // основное тело
  const g = c.createRadialGradient(cx - rx * 0.3, cy - ry * 0.55, rx * 0.1, cx, cy, rx * 1.05);
  g.addColorStop(0, pal.body[0]);
  g.addColorStop(0.35, pal.body[1]);
  g.addColorStop(0.75, pal.body[2]);
  g.addColorStop(1, pal.body[3]);
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(cx, cy, rx * 0.97, ry * 0.92, 0, 0, Math.PI * 2);
  c.fill();

  // глянцевый блик
  const hl = c.createRadialGradient(cx - rx * 0.35, cy - ry * 0.5, 2, cx - rx * 0.35, cy - ry * 0.5, rx * 0.5);
  hl.addColorStop(0, 'rgba(255,255,255,0.65)');
  hl.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = hl;
  c.beginPath();
  c.ellipse(cx - rx * 0.3, cy - ry * 0.45, rx * 0.45, ry * 0.3, -0.3, 0, Math.PI * 2);
  c.fill();

  // надрезы
  c.strokeStyle = pal.slit;
  c.lineWidth = w * 0.022;
  c.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    c.beginPath();
    const x = cx + i * rx * 0.38;
    c.moveTo(x - rx * 0.12, cy - ry * 0.35);
    c.quadraticCurveTo(x + rx * 0.02, cy, x - rx * 0.1, cy + ry * 0.38);
    c.stroke();
  }
  c.strokeStyle = pal.slitLight;
  c.lineWidth = w * 0.008;
  for (let i = -1; i <= 1; i++) {
    c.beginPath();
    const x = cx + i * rx * 0.38 + w * 0.012;
    c.moveTo(x - rx * 0.12, cy - ry * 0.35);
    c.quadraticCurveTo(x + rx * 0.02, cy, x - rx * 0.1, cy + ry * 0.38);
    c.stroke();
  }

  // кунжут (детерминированно, чтобы булка всегда была одинаковой)
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 0.78;
    const x = cx + Math.cos(a) * rx * r;
    const y = cy - ry * 0.1 + Math.sin(a) * ry * r * 0.75;
    c.save();
    c.translate(x, y);
    c.rotate(rnd() * Math.PI);
    c.fillStyle = pal.seed;
    c.beginPath();
    c.ellipse(0, 0, w * 0.014, w * 0.007, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
}

/** Цвета фона для каждого уровня пекарни: верх, середина, низ. */
const BG_PALETTES: [string, string, string][] = [
  ['#ffe7c4', '#f8c890', '#e9a96a'],
  ['#fff0d6', '#f6d29a', '#e2b06b'],
  ['#ffe9d2', '#f3bf94', '#d99566'],
  ['#fdf0e2', '#e9d3c0', '#c9a98d'],
  ['#ffe3ef', '#ffc1d9', '#f497bd'],
  ['#e3fbf6', '#b9ece2', '#86d3c6'],
  ['#fff1df', '#f5c99b', '#d48f5b'],
  ['#fdeaf0', '#f5c4d2', '#e29db3'],
  ['#f6f0ff', '#e2d4f7', '#c3aee6'],
  ['#fff8dc', '#f7df8f', '#e0b84e'],
];

/** Фон уровня (1..10). Возвращает ключ текстуры. */
export function ensureBgTexture(scene: Phaser.Scene, level: number, W: number, H: number): string {
  const key = `bg${level}`;
  const pal = BG_PALETTES[Math.min(BG_PALETTES.length, Math.max(1, level)) - 1];
  canvasTex(scene, key, W, H, (c) => {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, pal[0]);
    g.addColorStop(0.55, pal[1]);
    g.addColorStop(1, pal[2]);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    // мягкий узор из точек
    c.fillStyle = 'rgba(255,255,255,0.18)';
    for (let y = 30; y < H; y += 60) {
      for (let x = (y / 60) % 2 ? 30 : 60; x < W; x += 60) {
        c.beginPath();
        c.arc(x, y, 5, 0, Math.PI * 2);
        c.fill();
      }
    }
  });
  return key;
}

/** Маленькая картинка выпечки для коллекции (180×153). */
export function ensureThumb(scene: Phaser.Scene, key: string): string {
  const tkey = `thumb_${key}`;
  const draw = key === 'bun' ? (c: CanvasRenderingContext2D, w: number, h: number) => drawBun(c, w, h) : PASTRY_DRAW[key];
  if (draw) canvasTex(scene, tkey, 180, 153, (c) => draw(c, 180, 153));
  return tkey;
}

/** Текстура главной выпечки создаётся только когда нужна — экономим память телефона. */
export function ensurePastryTexture(scene: Phaser.Scene, key: string) {
  const draw = PASTRY_DRAW[key];
  if (draw) canvasTex(scene, key, 570, 485, (c) => draw(c, 570, 485));
}

export function createTextures(scene: Phaser.Scene, W: number, H: number) {
  void W;
  void H;
  canvasTex(scene, 'rays', 640, 640, (c) => {
    const cx = 320;
    const n = 16;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = a0 + Math.PI / n;
      c.fillStyle = 'rgba(255, 250, 225, 0.55)';
      c.beginPath();
      c.moveTo(cx, cx);
      c.lineTo(cx + Math.cos(a0) * 320, cx + Math.sin(a0) * 320);
      c.lineTo(cx + Math.cos(a1) * 320, cx + Math.sin(a1) * 320);
      c.closePath();
      c.fill();
    }
    // гасим лучи к краям
    c.globalCompositeOperation = 'destination-in';
    const g = c.createRadialGradient(cx, cx, 40, cx, cx, 320);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 640, 640);
  });

  canvasTex(scene, 'glow', 400, 400, (c) => {
    const g = c.createRadialGradient(200, 200, 10, 200, 200, 200);
    g.addColorStop(0, 'rgba(255, 245, 200, 0.9)');
    g.addColorStop(1, 'rgba(255, 245, 200, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 400, 400);
  });

  canvasTex(scene, 'bun', 570, 485, (c) => drawBun(c, 570, 485));
  canvasTex(scene, 'bun_small', 64, 54, (c) => drawBun(c, 64, 54));
  canvasTex(scene, 'bun_gold', 210, 179, (c) => drawBun(c, 210, 179, BUN_GOLD));

  canvasTex(scene, 'crumb', 18, 18, (c) => {
    const g = c.createRadialGradient(7, 7, 1, 9, 9, 9);
    g.addColorStop(0, '#ffd98a');
    g.addColorStop(1, '#c0702a');
    c.fillStyle = g;
    c.beginPath();
    c.arc(9, 9, 8, 0, Math.PI * 2);
    c.fill();
  });

  canvasTex(scene, 'sparkle', 32, 32, (c) => {
    c.fillStyle = '#fffbe8';
    c.beginPath();
    c.moveTo(16, 0);
    c.quadraticCurveTo(18, 14, 32, 16);
    c.quadraticCurveTo(18, 18, 16, 32);
    c.quadraticCurveTo(14, 18, 0, 16);
    c.quadraticCurveTo(14, 14, 16, 0);
    c.fill();
  });
}

// ---------- Готовые «плашки» интерфейса ----------
// Рисуются один раз в текстуру (в 1.5 раза крупнее для чёткости), вместо того
// чтобы каждый кадр заново строить фигуры через Graphics — так заметно легче для телефона.

export const TEX_SCALE = 1.5;

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, color: string) {
  r = Math.min(r, w / 2, h / 2);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
  c.fill();
}

function uiTex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  canvasTex(scene, key, Math.ceil(w * TEX_SCALE), Math.ceil(h * TEX_SCALE), (c) => {
    c.scale(TEX_SCALE, TEX_SCALE);
    draw(c);
  });
}

export function createUiTextures(scene: Phaser.Scene, rowH: number) {
  uiTex(scene, 'row_bg', 680, rowH + 6, (c) => {
    rr(c, 0, 6, 680, rowH, 22, 'rgba(94,55,29,0.6)');
    rr(c, 0, 0, 680, rowH, 22, '#fff6e8');
    c.fillStyle = '#f6e2c6';
    c.beginPath();
    c.arc(60, rowH / 2, 40, 0, Math.PI * 2);
    c.fill();
  });
  const btn = (key: string, shade: string, main: string) =>
    uiTex(scene, key, 200, 86, (c) => {
      rr(c, 0, 6, 200, 80, 20, shade);
      rr(c, 0, 0, 200, 80, 20, main);
    });
  btn('btn_on', '#3f8f30', '#5fbf4a');
  btn('btn_off', '#b9a48c', '#d8c6b0');

  const boost = (key: string, shade: string, main: string) =>
    uiTex(scene, key, 440, 78, (c) => {
      rr(c, 0, 6, 440, 72, 36, shade);
      rr(c, 0, 0, 440, 72, 36, main);
    });
  boost('boost_off', '#6640a8', '#8a5cd6');
  boost('boost_on', '#d0701d', '#ff9a3c');

  uiTex(scene, 'mode_on', 76, 48, (c) => rr(c, 0, 0, 76, 48, 24, '#ffd36b'));
  uiTex(scene, 'mode_off', 76, 48, (c) => rr(c, 0, 0, 76, 48, 24, '#9b6a45'));
  uiTex(scene, 'bar_bg', 230, 12, (c) => rr(c, 0, 0, 230, 12, 6, '#ecd5b5'));
  uiTex(scene, 'quest_bg', 620, 70, (c) => {
    rr(c, 0, 5, 620, 64, 32, 'rgba(94,55,29,0.22)');
    rr(c, 0, 0, 620, 64, 32, 'rgba(255,248,236,0.95)');
  });
  uiTex(scene, 'quest_done', 620, 70, (c) => {
    rr(c, 0, 5, 620, 64, 32, '#3f8f30');
    rr(c, 0, 0, 620, 64, 32, '#5fbf4a');
  });
  // карточки коллекции
  uiTex(scene, 'card_p', 120, 136, (c) => {
    rr(c, 0, 4, 120, 132, 18, 'rgba(94,55,29,0.25)');
    rr(c, 0, 0, 120, 132, 18, '#fff6e8');
  });
  uiTex(scene, 'card_p_lock', 120, 136, (c) => {
    rr(c, 0, 4, 120, 132, 18, 'rgba(94,55,29,0.25)');
    rr(c, 0, 0, 120, 132, 18, '#e9d6bd');
  });
  const card = (key: string, border: string, fill: string) =>
    uiTex(scene, key, 150, 154, (c) => {
      rr(c, 0, 4, 150, 150, 20, 'rgba(94,55,29,0.25)');
      rr(c, 0, 0, 150, 150, 20, border);
      rr(c, 5, 5, 140, 140, 16, fill);
    });
  card('card_common', '#4f8fd6', '#fff6e8');
  card('card_rare', '#9b59d0', '#fff6e8');
  card('card_legend', '#e09a00', '#fff6e8');
  card('card_lock_common', '#a9c4e6', '#e9d6bd');
  card('card_lock_rare', '#c9a8e3', '#e9d6bd');
  card('card_lock_legend', '#f0cf7a', '#e9d6bd');

  uiTex(scene, 'qbar_bg', 330, 10, (c) => rr(c, 0, 0, 330, 10, 5, '#ecd5b5'));
  uiTex(scene, 'qbar_fill', 330, 10, (c) => rr(c, 0, 0, 330, 10, 5, '#f0a33c'));
  uiTex(scene, 'bar_fill', 230, 12, (c) => rr(c, 0, 0, 230, 12, 6, '#f0a33c'));
}
