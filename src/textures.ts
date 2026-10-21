// Вся графика рисуется кодом на canvas — без внешних картинок.
import Phaser from 'phaser';

function canvasTex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  draw(tex.getContext());
  tex.refresh();
}

/** Пышная булочка с кунжутом. */
function drawBun(c: CanvasRenderingContext2D, w: number, h: number) {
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
  c.fillStyle = '#b5651d';
  c.beginPath();
  c.ellipse(cx, cy + ry * 0.12, rx, ry * 0.88, 0, 0, Math.PI * 2);
  c.fill();

  // основное тело
  const g = c.createRadialGradient(cx - rx * 0.3, cy - ry * 0.55, rx * 0.1, cx, cy, rx * 1.05);
  g.addColorStop(0, '#ffe2a1');
  g.addColorStop(0.35, '#f5b65a');
  g.addColorStop(0.75, '#d9822b');
  g.addColorStop(1, '#a9561a');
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
  c.strokeStyle = 'rgba(140, 70, 20, 0.55)';
  c.lineWidth = w * 0.022;
  c.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    c.beginPath();
    const x = cx + i * rx * 0.38;
    c.moveTo(x - rx * 0.12, cy - ry * 0.35);
    c.quadraticCurveTo(x + rx * 0.02, cy, x - rx * 0.1, cy + ry * 0.38);
    c.stroke();
  }
  c.strokeStyle = 'rgba(255, 230, 170, 0.6)';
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
    c.fillStyle = '#fff6df';
    c.beginPath();
    c.ellipse(0, 0, w * 0.014, w * 0.007, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
}

export function createTextures(scene: Phaser.Scene, W: number, H: number) {
  canvasTex(scene, 'bg', W, H, (c) => {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#ffe7c4');
    g.addColorStop(0.55, '#f8c890');
    g.addColorStop(1, '#e9a96a');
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
