// Petiscos em alta resolução: no chão, caindo (com balanço e giro) e nos botões.
import { TREATS, type TreatId } from '../data/treats';
import { PX, shade } from './hires';
import { Grid, ellipse, line, cached } from './raster';
import type { Spr } from './antart';
import type { Ctx } from './px';

const CACHE = new Map<string, Spr>();
const mk = (w: number, h: number, ox: number, oy: number) => new Grid(w, h, ox, oy);
const done = (g: Grid, cy = -4, outline?: string): Spr => {
  const all = new Grid(g.w, g.h, g.ox, g.oy);
  if (outline) all.over(g.outline(outline));
  all.over(g);
  return { cv: all.canvas(), ox: g.ox, oy: g.oy, cy };
};

/** uma folha (pedaço que cai ou que fica no monte) */
function leaf(g: Grid, x: number, y: number, rx: number, ry: number, rot: number, tone = 0) {
  const d = TREATS.folha, col = tone ? shade(d.c, tone) : d.c;
  ellipse(g, x, y, rx, ry, col, { rot, light: 0.3 });
  const ca = Math.cos(rot), sa = Math.sin(rot);
  line(g, x - ca * rx * 0.9, y - sa * rx * 0.9, x + ca * rx * 0.8, y + sa * rx * 0.8, d.d); // nervura
  g.set(x - ca * (rx + 1), y - sa * (rx + 1), '#6b4a2b'); // cabinho
}

/** petisco no chão; size 1–4 conforme quanto ainda sobra */
export function treatSprite(type: TreatId, size: number): Spr {
  return cached(CACHE, `t|${type}|${size}`, () => {
    const g = mk(64, 44, 32, 40), d = TREATS[type];
    if (type === 'folha') {
      for (let k = 0; k <= size; k++) leaf(g, (k - size / 2) * 5, -2.2 - (k % 2) * 1.6, 4.4, 2, k % 2 ? 0.35 : -0.3, k % 3 === 2 ? -0.12 : 0);
      return done(g, -3, '#1c3a14');
    }
    if (type === 'acucar') {
      // torrões de açúcar empilhados em pirâmide
      const n = size + 1;
      for (let row = 0; row < n; row++) for (let k = 0; k < n - row; k++) {
        const X = (k - (n - row) / 2) * 4.5, Y = -4.5 - row * 4;
        for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) g.set(X + a, Y + b, b === 0 ? '#ffffff' : a === 3 || b === 3 ? '#c6d3e2' : '#eef3f9');
      }
      return done(g, -4, '#8b9bb0');
    }
    if (type === 'grilo') {
      const s = 0.7 + size * 0.1;
      ellipse(g, 0, -3.4 * s, 6.2 * s, 2.7 * s, d.c, { light: 0.25, stripes: 3 });
      for (let k = -5; k <= 3; k++) g.set(k * s, -5.6 * s, shade(d.d, 0.1)); // asas dobradas
      ellipse(g, 6.2 * s, -3.6 * s, 2.3 * s, 2.1 * s, shade(d.c, -0.15));
      g.set(7 * s, -4.4 * s, '#0b0705');
      ellipse(g, -3 * s, -4.8 * s, 3.6 * s, 1.3 * s, shade(d.c, 0.08), { rot: -0.45 }); // coxa grossa de pular
      line(g, -6 * s, -6.6 * s, -8.5 * s, -0.5, d.d); line(g, 3 * s, -1.6 * s, 4.5 * s, -0.5, d.d); line(g, 1 * s, -1.6 * s, 0, -0.5, d.d);
      line(g, 7.4 * s, -5.4 * s, 4 * s, -10 * s, d.d); line(g, 4 * s, -10 * s, -6 * s, -10.6 * s, d.d); // antena longa pra trás
      return done(g, -4, '#24170b');
    }
    if (type === 'panetone') {
      const s = 0.65 + size * 0.12, rx = 6.2 * s, top = -7.2 * s;
      ellipse(g, 0, top, rx, 4.6 * s, '#b8702c', { clipY: Math.floor(top), light: 0.32, gloss: true }); // cúpula
      for (let y = Math.floor(top) + 1; y <= -1; y++) for (let x = Math.floor(-rx); x < Math.ceil(rx); x++) {
        const paper = y > top + 2.2 * s;
        g.set(x, y, paper ? ((x + 40) % 3 === 0 ? '#8a5a22' : '#d9a54a') : d.c);
      }
      for (const [x, y, c] of [[-3, -1.2, '#c0392b'], [2, -0.6, '#2e7d25'], [0, -1.6, '#5a2a1a'], [-1, 0.6, '#c0392b'], [3.6, -1.4, '#5a2a1a']] as const) g.set(x * s, top + y * s + 1.5, c);
      for (let k = -2; k <= 2; k++) g.set(k * 2 * s, top - 3.6 * s, '#fff8ea'); // açúcar em cima
      return done(g, -4, '#4a2a10');
    }
    return done(g);
  });
}

/** galho com folhas (cai e fica deitado; encolhe conforme levam as folhas) */
export function twigSprite(n: number): Spr {
  const L = Math.min(15, 4 + Math.ceil(n / 2));
  return cached(CACHE, `twig|${L}`, () => {
    const g = mk(L * 4 + 24, 28, (L * 4 + 24) >> 1, 22), half = L * 2;
    for (let x = -half; x < half; x++) { g.set(x, -2, '#6b4a2b'); g.set(x, -1, x % 5 ? '#55391f' : '#3f2a17'); }
    line(g, -half + 8, -2, -half + 5, -6, '#6b4a2b'); // raminho
    for (let k = -half + 3, s = 0; k < half - 2; k += 4, s++) leaf(g, k, s % 2 ? 0.8 : -4.4, 3.2, 1.5, s % 2 ? 0.5 : -0.5, s % 3 ? 0 : -0.1);
    return done(g, -2, '#1c3a14');
  });
}

/** presente do trenó: caixa vermelha com fita dourada e laço */
export function giftSprite(): Spr {
  return cached(CACHE, 'gift', () => {
    const g = mk(32, 32, 16, 24);
    ellipse(g, 0, -4.5, 6, 4.5, '#d63a3a'); // só pra luz/sombra; a caixa é quadrada por cima
    for (let y = -9; y < 0; y++) for (let x = -6; x < 6; x++) g.set(x, y, y === -9 ? '#ea5a5a' : x >= 4 || y >= -2 ? '#a82626' : '#d63a3a');
    for (let y = -9; y < 0; y++) { g.set(0, y, '#ffd84a'); g.set(-1, y, '#e9b830'); }
    for (let x = -6; x < 6; x++) { g.set(x, -5, '#ffd84a'); g.set(x, -6, '#e9b830'); }
    ellipse(g, -3, -11, 2.4, 1.6, '#ffd84a', { rot: 0.4 }); ellipse(g, 2, -11, 2.4, 1.6, '#ffd84a', { rot: -0.4 }); g.set(-0.5, -10, '#c99a20');
    return done(g, -5, '#4a0f0f');
  });
}

const fallSprite = (type: TreatId) => cached(CACHE, `f|${type}`, () => {
  const g = mk(32, 28, 16, 18);
  if (type === 'folha') { leaf(g, 0, -4, 4.2, 2, 0); return done(g, -4, '#1c3a14'); }
  if (type === 'acucar') { for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) g.set(a - 2.5, b - 6.5, b === 0 ? '#ffffff' : a === 4 || b === 4 ? '#c6d3e2' : '#eef3f9'); return done(g, -4, '#8b9bb0'); }
  return done(g);
});

export function drawSprAt(c: Ctx, spr: Spr, x: number, y: number, ang = 0, sx = 1, sy = 1) {
  c.save();
  c.translate(Math.round(x * PX) / PX, Math.round(y * PX) / PX);
  if (ang) c.rotate(ang);
  c.scale(sx / PX, sy / PX);
  c.drawImage(spr.cv, -spr.ox, -(spr.oy + spr.cy));
  c.restore();
}

/** coisa caindo: folha balança e vira, açúcar e grilo rodopiam, panetone e presente gingam */
export function drawFalling(c: Ctx, f: { type: TreatId; x: number; y: number; n: number; twig: boolean; gift?: boolean }, now: number) {
  const t = now / 1000, sd = f.x * 1.7;
  if (f.gift) {
    const sw = Math.sin(t * 2.4 + sd);
    drawSprAt(c, giftSprite(), f.x + 0.5 + sw * 1.4, f.y - 1, sw * 0.28);
    if ((now / 160 | 0) % 2) { c.fillStyle = '#fff6b0'; c.fillRect(f.x + 0.5 - sw * 2, f.y - 5, 0.5, 0.5); }
    return;
  }
  if (f.twig) { drawSprAt(c, twigSprite(f.n), f.x + 0.5 + Math.sin(t * 1.3 + sd), f.y - 1, Math.sin(t * 1.6 + sd) * 0.35); return; }
  if (f.type === 'folha') {
    const sw = Math.sin(t * 2.2 + sd), flip = Math.cos(t * 3.1 + sd);
    drawSprAt(c, fallSprite('folha'), f.x + 0.5 + sw * 3, f.y, sw * 0.7, 1, Math.sign(flip || 1) * Math.max(0.3, Math.abs(flip)));
    return;
  }
  if (f.type === 'acucar') { drawSprAt(c, fallSprite('acucar'), f.x + 0.5, f.y, t * 5 + sd); return; }
  if (f.type === 'grilo') { drawSprAt(c, treatSprite('grilo', 3), f.x + 0.5, f.y, t * 3.5 + sd); return; }
  drawSprAt(c, treatSprite(f.type, 3), f.x + 0.5, f.y, Math.sin(t * 3 + sd) * 0.25);
}

/** ícone dos botões de petisco (canvas pequeno vira 40×40) */
export function treatIconHi(cv: HTMLCanvasElement, type: TreatId) {
  cv.width = 40; cv.height = 40;
  const c = cv.getContext('2d')!; c.imageSmoothingEnabled = false;
  const s = treatSprite(type, type === 'grilo' ? 4 : 2);
  // recorta o que está pintado e centraliza com escala inteira
  const d = s.cv.getContext('2d')!.getImageData(0, 0, s.cv.width, s.cv.height).data;
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < s.cv.height; y++) for (let x = 0; x < s.cv.width; x++) if (d[(y * s.cv.width + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, k = Math.max(1, Math.floor(Math.min(38 / w, 38 / h)));
  c.drawImage(s.cv, x0, y0, w, h, Math.floor((40 - w * k) / 2), Math.floor((40 - h * k) / 2), w * k, h * k);
}
