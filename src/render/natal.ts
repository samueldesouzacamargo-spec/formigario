// Clima de Natal: neve no chão e nos morros, nevando, pisca-pisca no alto do vidro e o trenó da noite de Natal.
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
function sleigh(c: Ctx, x: number, now: number, d: number) {
  const y = Math.round(12 + Math.sin(now / 420) * 2), f = Math.round(x), fl = (now / 160 | 0) % 2;
  // rastro de brilho
  for (let k = 1; k <= 9; k++) { c.globalAlpha = 0.7 - k * 0.07; R(c, f - d * (6 + k * 2), y + 2 + ((k + fl) % 3) - 1, 1, 1, k % 2 ? '#fff6b0' : '#9fd6ff'); }
  c.globalAlpha = 1;
  // rédeas
  R(c, d > 0 ? f + 2 : f - 12, y + 1, 10, 1, '#e8e0d0');
  // renas
  for (let r = 0; r < 2; r++) {
    const rx = f + d * (5 + r * 6), lg = (fl + r) % 2;
    R(c, rx - 1, y, 3, 2, '#8a5a36'); R(c, rx + d * 2, y - 1, 1, 1, '#8a5a36'); R(c, rx + d * 2, y - 2, 1, 1, '#e8d8a8'); R(c, rx + d * 1, y - 2, 1, 1, '#e8d8a8');
    R(c, rx - 1 + lg, y + 2, 1, 1, '#4e3520'); R(c, rx + 1 - lg, y + 2, 1, 1, '#4e3520');
    if (r === 1) { c.globalAlpha = 0.4; R(c, rx + d * 3 - (d < 0 ? 1 : 0), y - 2, 2, 3, '#ff3b3b'); c.globalAlpha = 1; R(c, rx + d * 3, y - 1, 1, 1, '#ff3b3b'); } // nariz que brilha
  }
  // trenó e Papai Noel
  R(c, f - 3, y, 6, 2, '#d63a3a'); R(c, f - 3, y - 1, 1, 1, '#d63a3a'); R(c, f + 2, y - 1, 1, 1, '#d63a3a');
  R(c, f - 4, y + 2, 8, 1, '#f2d479'); R(c, f + (d > 0 ? 3 : -4), y + 1, 1, 2, '#f2d479');
  R(c, f - d, y - 2, 2, 2, '#e23b3b'); R(c, f - d, y - 3, 2, 1, '#fff'); R(c, f - d * 2, y - 1, 1, 2, '#8a5a36'); R(c, f + d, y - 2, 1, 1, '#fff'); // gorro, barba e saco
}

/** por cima de tudo: pisca-pisca, neve caindo e (se tiver) o trenó */
export function drawNatalFront(c: Ctx, w: World, now: number, rain: number) {
  if (!rain) snowfall(c, now);
  garland(c, now, !!w.sleigh);
  if (w.sleigh) sleigh(c, w.sleigh.x, now, w.sleigh.dir);
}
