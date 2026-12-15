// Clima de Natal: neve no chão e nos morros, nevando, pisca-pisca no alto do vidro e o trenó da noite de Natal.
import { Grid, ellipse, line, poly, stamp, cached } from './raster';
import { drawSpr, type Spr } from './antart';
import { R, hex, type Ctx } from './px';
import { W, SURF, hash, type World } from '../sim/world';
import type { Bg } from '../data/backgrounds';

const SNOW = '#f4f8ff', SHADE = '#c9d8ee';

/** neve nos morros: o 1º pixel de cada coluna que for cor de morro/grama (e 2 abaixo dele) vira branco */
export function snowify(c: Ctx, bg: Bg) {
  const cols = [...bg.hills.map((h) => h[0]), bg.grass].map(hex);
  const im = c.getImageData(0, 0, W, SURF), d = im.data;
  const match = (i: number) => cols.some((k) => Math.abs(d[i] - k[0]) + Math.abs(d[i + 1] - k[1]) + Math.abs(d[i + 2] - k[2]) < 6);
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < SURF - 3; y++) {
      const i = (y * W + x) * 4;
      if (d[i + 3] === 0 || !match(i)) continue;
      for (let k = 0; k < 3; k++) {
        const j = ((y + k) * W + x) * 4;
        if (d[j + 3] === 0) break;
        const [r, g, b] = k === 0 || hash(x, y + k) < 0.5 ? [244, 248, 255] : [214, 228, 244];
        d[j] = r; d[j + 1] = g; d[j + 2] = b;
      }
      break;
    }
  }
  c.putImageData(im, 0, 0);
}

/** cobertor de neve no chão da superfície (menos na boca do formigueiro) */
export function drawSnowGround(c: Ctx, w: World) {
  for (let x = 0; x < W; x++) {
    if (Math.abs(x - w.ex) <= 1) continue;
    const y = SURF - 1 - w.S.mound[x];
    R(c, x, y, 1, 1, SNOW);
    if (hash(x, 21) < 0.55) R(c, x, y - 1, 1, 1, '#fff');
    if (hash(x, 22) < 0.35) R(c, x, y + 1, 1, 1, SHADE);
  }
}

const BULBS = ['#ff5a5a', '#ffd24a', '#5ad1ff', '#7dff7d', '#ff8ad8'];

function garland(c: Ctx, now: number, bright: boolean) {
  const y = (x: number) => 1 + Math.round(2.2 * Math.sin(((x % 40) / 40) * Math.PI));
  c.globalAlpha = 0.8;
  for (let x = 0; x < W; x++) R(c, x, y(x) - 1, 1, 1, '#1f3a22');
  c.globalAlpha = 1;
  for (let x = 4, k = 0; x < W; x += 8, k++) {
    const on = (Math.floor(now / (bright ? 220 : 520)) + k) % 3 !== 0, col = BULBS[k % BULBS.length], by = y(x) + 1;
    if (on) { c.globalAlpha = bright ? 0.38 : 0.22; R(c, x - 1, by - 1, 3, 3, col); c.globalAlpha = 1; }
    R(c, x, by, 1, 1, on ? col : '#3b4a3b');
  }
}

function snowfall(c: Ctx, now: number) {
  const t = now / 1000;
  for (let k = 0; k < 70; k++) {
    const sp = 5 + hash(k, 33) * 7, y = (hash(k, 32) * SURF + t * sp) % (SURF - 2);
    const x = (((hash(k, 31) * W + Math.sin(t * 0.7 + k) * 4 - t * 1.5) % W) + W) % W;
    c.globalAlpha = 0.55 + hash(k, 34) * 0.45;
    R(c, x | 0, y | 0, k % 9 === 0 ? 2 : 1, k % 9 === 0 ? 2 : 1, '#fff');
  }
  c.globalAlpha = 1;
}

/** trenó voando pra direita (d = 1) ou esquerda (d = -1), com duas renas e rastro de brilho */
const SLEIGH = new Map<string, Spr>();
/** trenó em alta resolução: duas renas galopando (a da frente de nariz vermelho), rédeas, trenó dourado e Papai Noel com o saco */
function sleighSprite(frame: number, nose: boolean): Spr {
  return cached(SLEIGH, `${frame}|${nose}`, () => {
    const g = new Grid(120, 44, 60, 32);
    // trenó: caixa vermelha com friso dourado e esqui curvo
    for (let x = -10; x <= 6; x++) for (let y = -6; y <= 0; y++) g.set(x, y, y === -6 ? '#ea5a5a' : y >= -1 ? '#a82626' : '#d63a3a');
    for (let y = -10; y <= -6; y++) g.set(-10, y, '#d63a3a'); g.set(-9, -10, '#d63a3a');
    for (let x = -10; x <= 6; x++) g.set(x, -3, '#f2d479');
    poly(g, [[-12, 3], [7, 3], [9, 1], [9, -1]], '#f2d479'); line(g, -6, 1, -6, 3, '#c9a24a'); line(g, 3, 1, 3, 3, '#c9a24a');
    // saco de presentes
    ellipse(g, -8, -9, 3.6, 3.6, '#8a5a36', { light: 0.25 }); g.set(-8, -13, '#e23b3b'); g.set(-7, -12, '#3fbf5a');
    // Papai Noel
    ellipse(g, -2, -9, 3.4, 3.4, '#d63a3a'); for (let x = -5; x <= 1; x++) g.set(x, -7, '#1a1010'); g.set(-2, -7, '#ffd84a');
    ellipse(g, 0, -14, 2.4, 2.4, '#f3c9a8'); g.set(1, -15, '#1a1010');
    for (let x = -1; x <= 2; x++) { g.set(x, -12, '#f4f8ff'); g.set(x, -11, '#f4f8ff'); } g.set(0, -10, '#f4f8ff');
    stamp(g, -4, -20, ['o.....', '.rr...', '..rrrr', 'oooooo'], { r: '#e23b3b', o: '#f4f8ff' });
    line(g, 2, -10, 14, -8, '#e8e0d0'); line(g, 14, -8, 26, -8, '#e8e0d0'); // rédeas
    // renas
    for (let r = 0; r < 2; r++) {
      const rx = 16 + r * 14, lg = (frame + r) % 2;
      ellipse(g, rx, -7, 5, 2.6, '#8a5a36', { light: 0.25 });
      for (let y = -12; y <= -8; y++) g.set(rx + 4, y, '#8a5a36'); // pescoço
      ellipse(g, rx + 6, -12.5, 2.2, 1.6, '#9a6a44');
      g.set(rx + 5, -13.5, '#1a1010');
      poly(g, [[rx + 4, -14], [rx + 3, -17], [rx + 1, -18]], '#e8d8a8'); poly(g, [[rx + 3, -17], [rx + 4, -19]], '#e8d8a8'); // chifre
      g.set(rx - 5, -8, '#f4f0e8'); // rabinho
      const legs = lg ? [[rx - 3, -4, rx - 6, -1], [rx + 3, -4, rx + 6, -2]] : [[rx - 3, -4, rx - 2, 0], [rx + 3, -4, rx + 2, 0]];
      for (const [x0, y0, x1, y1] of legs) { line(g, x0, y0, x1, y1, '#5a3a20'); line(g, x0 + 1, y0, x1 + 1, y1, '#4e3520'); }
      if (r === 1) g.set(rx + 8, -12, nose ? '#ff3b3b' : '#a02020');
    }
    const all = new Grid(g.w, g.h, g.ox, g.oy); all.over(g.outline('#2a1408')); all.over(g);
    return { cv: all.canvas(), ox: g.ox, oy: g.oy, cy: -6 };
  });
}

function sleigh(c: Ctx, x: number, now: number, d: number) {
  const y = 12 + Math.sin(now / 420) * 2, fl = (now / 160 | 0) % 2, nose = (now / 300 | 0) % 2 === 0;
  // rastro de brilho
  for (let k = 1; k <= 12; k++) { c.globalAlpha = 0.75 - k * 0.055; R(c, x - d * (3 + k * 1.6), y + 0.5 + Math.sin(k + now / 200) * 0.75, 0.5, 0.5, k % 2 ? '#fff6b0' : '#9fd6ff'); }
  c.globalAlpha = 1;
  if (nose) { c.globalAlpha = 0.35; R(c, x + d * 9.6 - 1, y - 2.6, 2, 2, '#ff3b3b'); c.globalAlpha = 1; } // brilho do nariz
  drawSpr(c, sleighSprite(fl, nose), x, y, d);
}

/** por cima de tudo: pisca-pisca, neve caindo e (se tiver) o trenó */
export function drawNatalFront(c: Ctx, w: World, now: number, rain: number) {
  if (!rain) snowfall(c, now);
  garland(c, now, !!w.sleigh);
  if (w.sleigh) sleigh(c, w.sleigh.x, now, w.sleigh.dir);
}
