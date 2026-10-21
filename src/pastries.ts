// Главная выпечка каждого уровня пекарни. Всё рисуется кодом на canvas одного размера,
// чтобы зона нажатия и раскладка не зависели от уровня.

type Ctx = CanvasRenderingContext2D;

function ell(c: Ctx, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient, rot = 0) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2);
  c.fill();
}

function rad(c: Ctx, x: number, y: number, r: number, stops: [number, string][], fx = x, fy = y) {
  const g = c.createRadialGradient(fx, fy, r * 0.05, x, y, r);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
}

function lin(c: Ctx, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
}

function shadow(c: Ctx, w: number, h: number, wide = 0.9) {
  ell(c, w / 2, h * 0.84, w * 0.4 * wide, h * 0.07, 'rgba(90, 45, 15, 0.25)');
}

function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function gloss(c: Ctx, x: number, y: number, rx: number, ry: number, a = 0.55, rot = -0.3) {
  const g = c.createRadialGradient(x, y, 1, x, y, Math.max(rx, ry));
  g.addColorStop(0, `rgba(255,255,255,${a})`);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ell(c, x, y, rx, ry, g, rot);
}

const BREAD: [number, string][] = [
  [0, '#ffe2a1'],
  [0.4, '#f2b158'],
  [0.8, '#d27c28'],
  [1, '#a2531a'],
];

// ---------- 2. Батон ----------
function baton(c: Ctx, w: number, h: number) {
  shadow(c, w, h, 1.05);
  const cx = w / 2;
  const cy = h * 0.5;
  c.save();
  c.translate(cx, cy);
  c.rotate(-0.18);
  ell(c, 0, h * 0.04, w * 0.45, h * 0.2, '#a9581b');
  ell(c, 0, 0, w * 0.44, h * 0.19, rad(c, 0, 0, w * 0.46, BREAD, -w * 0.12, -h * 0.1));
  // надрезы
  for (let i = -2; i <= 2; i++) {
    const x = i * w * 0.15;
    c.save();
    c.translate(x, 0);
    c.rotate(0.55);
    ell(c, 0, 0, w * 0.026, h * 0.12, '#b7641f');
    ell(c, w * 0.006, 0, w * 0.014, h * 0.095, '#f7d08c');
    c.restore();
  }
  gloss(c, -w * 0.15, -h * 0.09, w * 0.25, h * 0.05, 0.45, 0);
  c.restore();
  // мука
  const r = seeded(3);
  c.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 40; i++) {
    c.beginPath();
    c.arc(cx + (r() - 0.5) * w * 0.7, cy - h * 0.08 + (r() - 0.5) * h * 0.2 - (r() - 0.5) * 0, 1.5 + r() * 2, 0, Math.PI * 2);
    c.fill();
  }
}

// ---------- 3. Крендель ----------
function pretzel(c: Ctx, w: number, h: number) {
  shadow(c, w, h, 0.85);
  const cx = w / 2;
  const cy = h * 0.5;
  const P = (u: number, v: number): [number, number] => [cx + u * w * 0.95, cy + v * h * 0.95];
  const path = () => {
    c.beginPath();
    c.moveTo(...P(0.16, 0.3));
    c.bezierCurveTo(...P(-0.04, 0.04), ...P(-0.42, 0.16), ...P(-0.38, -0.12));
    c.bezierCurveTo(...P(-0.34, -0.42), ...P(-0.03, -0.38), ...P(0, -0.1));
    c.bezierCurveTo(...P(0.03, -0.38), ...P(0.34, -0.42), ...P(0.38, -0.12));
    c.bezierCurveTo(...P(0.42, 0.16), ...P(0.04, 0.04), ...P(-0.16, 0.3));
  };
  c.lineCap = 'round';
  c.lineJoin = 'round';
  path();
  c.strokeStyle = '#6e320e';
  c.lineWidth = w * 0.135;
  c.stroke();
  path();
  c.strokeStyle = lin(c, 0, cy - h * 0.4, 0, cy + h * 0.35, [
    [0, '#d9893a'],
    [0.5, '#b4601f'],
    [1, '#8a4413'],
  ]);
  c.lineWidth = w * 0.11;
  c.stroke();
  c.save();
  c.translate(-w * 0.012, -h * 0.018);
  path();
  c.strokeStyle = 'rgba(255, 215, 150, 0.45)';
  c.lineWidth = w * 0.03;
  c.stroke();
  c.restore();
  // крупная соль
  const r = seeded(11);
  for (let i = 0; i < 34; i++) {
    const t = r();
    const side = r() < 0.5 ? -1 : 1;
    const u = side * (0.08 + t * 0.3);
    const v = -0.3 + r() * 0.45;
    const [x, y] = P(u, v);
    c.save();
    c.translate(x, y);
    c.rotate(r() * Math.PI);
    c.fillStyle = 'rgba(255,255,255,0.95)';
    c.fillRect(-4, -3, 8, 6);
    c.restore();
  }
}

// ---------- 4. Круассан ----------
function croissant(c: Ctx, w: number, h: number) {
  shadow(c, w, h, 0.95);
  const cx = w / 2;
  const cy = h * 0.62;
  const segs = [-2, 2, -1, 1, 0];
  for (const i of segs) {
    const a = i * 0.42;
    const x = cx + Math.sin(a) * w * 0.31;
    const y = cy - Math.cos(a) * h * 0.2 - h * 0.05;
    const rx = w * (0.15 - Math.abs(i) * 0.028);
    const ry = h * (0.25 - Math.abs(i) * 0.05);
    ell(c, x, y + h * 0.015, rx, ry, '#97481a', a);
    ell(c, x, y, rx, ry, rad(c, x, y, ry * 1.1, BREAD, x - rx * 0.3, y - ry * 0.5), a);
    // слоистость
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.strokeStyle = 'rgba(150, 75, 25, 0.45)';
    c.lineWidth = w * 0.008;
    for (let k = -1; k <= 1; k++) {
      c.beginPath();
      c.ellipse(0, k * ry * 0.35, rx * 0.9, ry * 0.12, 0, 0.15 * Math.PI, 0.85 * Math.PI);
      c.stroke();
    }
    c.restore();
    gloss(c, x - rx * 0.25, y - ry * 0.45, rx * 0.4, ry * 0.18, 0.45, a);
  }
}

// ---------- 5. Пончик ----------
function donut(c: Ctx, w: number, h: number) {
  shadow(c, w, h, 0.85);
  const cx = w / 2;
  const cy = h * 0.5;
  const R = w * 0.36;
  const sy = 0.82; // лёгкая перспектива
  c.save();
  c.translate(cx, cy);
  c.scale(1, sy);
  ell(c, 0, h * 0.04, R, R, '#b8651f');
  ell(c, 0, 0, R, R, rad(c, 0, 0, R, [
    [0, '#ffe0a0'],
    [0.6, '#f0a650'],
    [1, '#c47425'],
  ]));
  // глазурь с волнистым краем
  c.fillStyle = rad(c, 0, 0, R, [
    [0, '#ffd1e3'],
    [0.7, '#ff8fbd'],
    [1, '#ee6aa4'],
  ], -R * 0.3, -R * 0.4);
  c.beginPath();
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const rr = R * (0.86 + Math.sin(a * 7) * 0.04 + Math.sin(a * 3 + 1) * 0.03);
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.fill();
  // посыпка
  const r = seeded(5);
  const cols = ['#ffffff', '#ffe066', '#7bdff2', '#b388ff', '#69db7c', '#ff6b6b'];
  for (let i = 0; i < 46; i++) {
    const a = r() * Math.PI * 2;
    const d = R * (0.42 + r() * 0.38);
    c.save();
    c.translate(Math.cos(a) * d, Math.sin(a) * d);
    c.rotate(r() * Math.PI);
    c.fillStyle = cols[Math.floor(r() * cols.length)];
    c.beginPath();
    c.ellipse(0, 0, w * 0.018, w * 0.006, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  gloss(c, -R * 0.35, -R * 0.45, R * 0.35, R * 0.15, 0.6, -0.5);
  // дырка
  c.globalCompositeOperation = 'destination-out';
  ell(c, 0, 0, R * 0.3, R * 0.3, '#000');
  c.globalCompositeOperation = 'source-over';
  c.strokeStyle = 'rgba(160, 80, 20, 0.6)';
  c.lineWidth = w * 0.012;
  c.beginPath();
  c.arc(0, 0, R * 0.3, Math.PI * 1.05, Math.PI * 1.95);
  c.stroke();
  c.restore();
}

// ---------- 6. Капкейк ----------
function cupcake(c: Ctx, w: number, h: number) {
  shadow(c, w, h, 0.65);
  const cx = w / 2;
  const top = h * 0.5;
  const bottom = h * 0.83;
  const tw = w * 0.27;
  const bw = w * 0.2;
  // формочка
  c.fillStyle = lin(c, cx - tw, 0, cx + tw, 0, [
    [0, '#2f9e9e'],
    [0.5, '#5fd3c7'],
    [1, '#2a8a8a'],
  ]);
  c.beginPath();
  c.moveTo(cx - tw, top);
  c.lineTo(cx + tw, top);
  c.lineTo(cx + bw, bottom);
  c.lineTo(cx - bw, bottom);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.35)';
  c.lineWidth = w * 0.012;
  for (let i = -4; i <= 4; i++) {
    const t = i / 4.6;
    c.beginPath();
    c.moveTo(cx + t * tw, top + 4);
    c.lineTo(cx + t * bw, bottom - 4);
    c.stroke();
  }
  // крем завитками
  const layers = [
    { y: top - h * 0.01, rx: 0.31, ry: 0.085 },
    { y: top - h * 0.1, rx: 0.25, ry: 0.08 },
    { y: top - h * 0.18, rx: 0.18, ry: 0.075 },
    { y: top - h * 0.25, rx: 0.1, ry: 0.06 },
  ];
  for (const L of layers) {
    ell(c, cx, L.y + h * 0.02, w * L.rx, h * L.ry, '#e28fb0');
    ell(c, cx, L.y, w * L.rx, h * L.ry, rad(c, cx, L.y, w * L.rx, [
      [0, '#fff4f8'],
      [0.6, '#ffc6dc'],
      [1, '#f59cc0'],
    ], cx - w * L.rx * 0.4, L.y - h * L.ry * 0.5));
  }
  // вишенка
  c.strokeStyle = '#5b8c32';
  c.lineWidth = w * 0.012;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(cx + w * 0.01, top - h * 0.33);
  c.quadraticCurveTo(cx + w * 0.04, top - h * 0.42, cx + w * 0.08, top - h * 0.44);
  c.stroke();
  ell(c, cx, top - h * 0.3, w * 0.055, w * 0.055, rad(c, cx, top - h * 0.3, w * 0.06, [
    [0, '#ff8a8a'],
    [0.6, '#e03131'],
    [1, '#a51111'],
  ], cx - w * 0.02, top - h * 0.32));
  gloss(c, cx - w * 0.018, top - h * 0.315, w * 0.015, w * 0.01, 0.9, 0);
  // посыпка на креме
  const r = seeded(9);
  const cols = ['#ffe066', '#7bdff2', '#b388ff', '#ffffff'];
  for (let i = 0; i < 22; i++) {
    const L = layers[Math.floor(r() * 3)];
    c.save();
    c.translate(cx + (r() - 0.5) * w * L.rx * 1.6, L.y + (r() - 0.6) * h * L.ry);
    c.rotate(r() * Math.PI);
    c.fillStyle = cols[Math.floor(r() * cols.length)];
    c.fillRect(-5, -1.5, 10, 3);
    c.restore();
  }
}

// ---------- 7. Пирог ----------
function pie(c: Ctx, w: number, h: number) {
  shadow(c, w, h, 0.95);
  const cx = w / 2;
  const cy = h * 0.55;
  const rx = w * 0.42;
  const ry = h * 0.25;
  ell(c, cx, cy + h * 0.07, rx, ry, '#9b5018');
  c.fillStyle = '#c06a22';
  c.fillRect(cx - rx, cy, rx * 2, h * 0.07);
  ell(c, cx, cy, rx, ry, rad(c, cx, cy, rx, BREAD, cx - rx * 0.3, cy - ry * 0.5));
  // начинка
  ell(c, cx, cy, rx * 0.82, ry * 0.78, rad(c, cx, cy, rx * 0.8, [
    [0, '#ff6b6b'],
    [0.7, '#c92a2a'],
    [1, '#8f1d1d'],
  ]));
  // решётка
  c.save();
  c.beginPath();
  c.ellipse(cx, cy, rx * 0.82, ry * 0.78, 0, 0, Math.PI * 2);
  c.clip();
  const strip = (x0: number, y0: number, x1: number, y1: number) => {
    c.strokeStyle = '#a65a1d';
    c.lineWidth = w * 0.05;
    c.beginPath();
    c.moveTo(x0, y0 + 3);
    c.lineTo(x1, y1 + 3);
    c.stroke();
    c.strokeStyle = lin(c, x0, y0, x1, y1, [
      [0, '#f3b15e'],
      [0.5, '#ffd58e'],
      [1, '#e39a45'],
    ]);
    c.lineWidth = w * 0.042;
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
  };
  for (let i = -4; i <= 4; i++) strip(cx + i * rx * 0.26 - rx * 0.35, cy - ry, cx + i * rx * 0.26 + rx * 0.35, cy + ry);
  for (let i = -4; i <= 4; i++) strip(cx + i * rx * 0.26 + rx * 0.35, cy - ry, cx + i * rx * 0.26 - rx * 0.35, cy + ry);
  c.restore();
  // защипы по краю
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const x = cx + Math.cos(a) * rx * 0.91;
    const y = cy + Math.sin(a) * ry * 0.9;
    ell(c, x, y + 2, w * 0.035, h * 0.03, '#b96a26');
    ell(c, x, y, w * 0.033, h * 0.027, '#f0b264');
  }
  gloss(c, cx - rx * 0.4, cy - ry * 0.5, rx * 0.3, ry * 0.15, 0.4, -0.2);
}

// ---------- 8. Торт ----------
function cake(c: Ctx, w: number, h: number, opts: { gold?: boolean } = {}) {
  shadow(c, w, h, 0.85);
  const cx = w / 2;
  const rx = w * 0.36;
  const ry = h * 0.11;
  const top = h * 0.4;
  const bottom = h * 0.76;
  // корж
  c.fillStyle = lin(c, cx - rx, 0, cx + rx, 0, [
    [0, '#c98544'],
    [0.5, '#e8b071'],
    [1, '#b47134'],
  ]);
  c.fillRect(cx - rx, top, rx * 2, bottom - top);
  ell(c, cx, bottom, rx, ry, '#b47134');
  // кремовые прослойки
  for (const t of [0.35, 0.68]) {
    const y = top + (bottom - top) * t;
    c.fillStyle = '#fff1dc';
    c.fillRect(cx - rx, y - h * 0.018, rx * 2, h * 0.036);
  }
  // глазурь сверху с подтёками
  const icing = opts.gold ? '#ffe9a8' : '#fff8f0';
  c.fillStyle = icing;
  c.beginPath();
  c.moveTo(cx - rx, top);
  for (let i = 0; i <= 12; i++) {
    const x = cx - rx + (i / 12) * rx * 2;
    const drip = (i % 2 === 0 ? 0.09 : 0.04) * h + Math.sin(i * 2.3) * h * 0.015;
    c.lineTo(x, top + drip);
  }
  c.lineTo(cx + rx, top);
  c.closePath();
  c.fill();
  ell(c, cx, top, rx, ry, opts.gold ? rad(c, cx, top, rx, [[0, '#fffbe6'], [1, '#f5d36b']]) : rad(c, cx, top, rx, [[0, '#ffffff'], [1, '#ffe8ec']]));
  // клубника
  const berries = [-0.5, -0.18, 0.18, 0.5];
  berries.forEach((u, i) => {
    const x = cx + u * rx;
    const y = top - h * 0.03 + (i % 2) * h * 0.035;
    ell(c, x, y, w * 0.045, h * 0.06, rad(c, x, y, w * 0.05, [
      [0, '#ff8787'],
      [0.6, '#e03131'],
      [1, '#a51111'],
    ], x - w * 0.015, y - h * 0.02));
    c.fillStyle = '#2f9e44';
    c.beginPath();
    c.moveTo(x - w * 0.03, y - h * 0.045);
    c.lineTo(x, y - h * 0.075);
    c.lineTo(x + w * 0.03, y - h * 0.045);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(255,240,180,0.9)';
    for (let k = 0; k < 4; k++) c.fillRect(x - w * 0.015 + (k % 2) * w * 0.02, y - h * 0.01 + Math.floor(k / 2) * h * 0.03, 2.5, 3.5);
  });
}

// ---------- 9. Свадебный торт / 10. Королевский ----------
function tieredCake(c: Ctx, w: number, h: number, royal: boolean) {
  shadow(c, w, h, 0.8);
  const cx = w / 2;
  const tiers = [
    { rx: 0.34, top: 0.6, bottom: 0.82 },
    { rx: 0.25, top: 0.4, bottom: 0.6 },
    { rx: 0.16, top: 0.23, bottom: 0.4 },
  ];
  const body = royal
    ? [[0, '#d9a514'], [0.5, '#ffe27a'], [1, '#c48f0a']]
    : [[0, '#ead8cc'], [0.5, '#fffaf5'], [1, '#e2cdbf']];
  const topCol = royal ? '#fff3c4' : '#ffffff';
  const ribbon = royal ? '#b01e3c' : '#f7a8c4';
  for (const t of tiers) {
    const rx = w * t.rx;
    const ry = h * 0.05;
    const y0 = h * t.top;
    const y1 = h * t.bottom;
    c.fillStyle = lin(c, cx - rx, 0, cx + rx, 0, body as [number, string][]);
    c.fillRect(cx - rx, y0, rx * 2, y1 - y0);
    ell(c, cx, y1, rx, ry, (body[2] as [number, string])[1]);
    c.fillStyle = ribbon;
    c.fillRect(cx - rx, y1 - h * 0.045, rx * 2, h * 0.03);
    ell(c, cx, y0, rx, ry, topCol);
    // жемчуг
    const n = Math.round(t.rx * 40);
    for (let i = 0; i <= n; i++) {
      const x = cx - rx + (i / n) * rx * 2;
      ell(c, x, y0 + h * 0.012, w * 0.009, w * 0.009, royal ? '#ffffff' : '#f3e6ff');
    }
  }
  if (royal) {
    // корона
    const y = h * 0.2;
    const cw = w * 0.13;
    c.fillStyle = lin(c, 0, y - h * 0.12, 0, y, [
      [0, '#fff1a8'],
      [1, '#e0a800'],
    ]);
    c.beginPath();
    c.moveTo(cx - cw, y);
    c.lineTo(cx - cw, y - h * 0.08);
    c.lineTo(cx - cw * 0.5, y - h * 0.04);
    c.lineTo(cx, y - h * 0.12);
    c.lineTo(cx + cw * 0.5, y - h * 0.04);
    c.lineTo(cx + cw, y - h * 0.08);
    c.lineTo(cx + cw, y);
    c.closePath();
    c.fill();
    for (const [u, col] of [[-0.6, '#e03131'], [0, '#1c7ed6'], [0.6, '#2f9e44']] as [number, string][]) {
      ell(c, cx + u * cw, y - h * 0.025, w * 0.014, w * 0.014, col);
    }
  } else {
    // цветы
    for (const [u, col] of [[-0.06, '#ff8fab'], [0.05, '#ffb3c6'], [0, '#ff6b8b']] as [number, string][]) {
      const x = cx + u * w;
      const y = h * 0.21 - (col === '#ff6b8b' ? h * 0.035 : 0);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        ell(c, x + Math.cos(a) * w * 0.018, y + Math.sin(a) * w * 0.018, w * 0.017, w * 0.017, col);
      }
      ell(c, x, y, w * 0.01, w * 0.01, '#ffe066');
    }
  }
  gloss(c, cx - w * 0.2, h * 0.68, w * 0.05, h * 0.06, 0.35, 0);
}

export type PastryDraw = (c: Ctx, w: number, h: number) => void;

/** Выпечка уровней 2–10 (уровень 1 — обычная булочка из textures.ts). */
export const PASTRY_DRAW: Record<string, PastryDraw> = {
  p_baton: baton,
  p_pretzel: pretzel,
  p_croissant: croissant,
  p_donut: donut,
  p_cupcake: cupcake,
  p_pie: pie,
  p_cake: (c, w, h) => cake(c, w, h),
  p_wedding: (c, w, h) => tieredCake(c, w, h, false),
  p_royal: (c, w, h) => tieredCake(c, w, h, true),
};
