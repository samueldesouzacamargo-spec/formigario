// Sprites em alta resolução: o mundo continua em 240×150, mas o vidro é desenhado com PX× mais pixels.
// Cada sprite é uma grade de "subpixels" (1/PX de um pixel do mundo), com a cor escolhida por letra.
import { hex, type Ctx } from './px';

export const PX = 4; // subpixels por pixel do mundo

const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
const _sh = new Map<string, string>();
/** clareia (k > 0, rumo ao branco) ou escurece (k < 0, rumo ao preto) uma cor #rrggbb */
export function shade(col: string, k: number) {
  const key = col + k;
  let s = _sh.get(key);
  if (!s) {
    const [r, g, b] = hex(col.slice(0, 7));
    const f = (v: number) => clamp(k > 0 ? v + (255 - v) * k : v * (1 + k));
    s = '#' + [f(r), f(g), f(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
    _sh.set(key, s);
  }
  return s;
}

// As formigas, a rainha e os petiscos são montados por formas em antart.ts e treatart.ts.

/* ---------------- ampliação suave do cenário (Scale2x + 2× simples = 4×) ---------------- */
// Mantém o jeito de pixel art, mas arredonda as diagonais dos túneis, morros e montes de terra.
function scale2x(src: Uint32Array, w: number, h: number) {
  const W2 = w * 2, dst = new Uint32Array(W2 * h * 2);
  for (let y = 0; y < h; y++) {
    const yu = y > 0 ? y - 1 : y, yd = y < h - 1 ? y + 1 : y;
    for (let x = 0; x < w; x++) {
      const P = src[y * w + x], A = src[yu * w + x], D = src[yd * w + x];
      const C = src[y * w + (x > 0 ? x - 1 : x)], B = src[y * w + (x < w - 1 ? x + 1 : x)];
      let p1 = P, p2 = P, p3 = P, p4 = P;
      if (C === A && C !== D && A !== B) p1 = A;
      if (A === B && A !== C && B !== D) p2 = B;
      if (D === C && D !== B && C !== A) p3 = C;
      if (B === D && B !== A && D !== C) p4 = D;
      const o = y * 2 * W2 + x * 2;
      dst[o] = p1; dst[o + 1] = p2; dst[o + W2] = p3; dst[o + W2 + 1] = p4;
    }
  }
  return dst;
}

function nearest2x(src: Uint32Array, w: number, h: number) {
  const W2 = w * 2, dst = new Uint32Array(W2 * h * 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = src[y * w + x], o = y * 2 * W2 + x * 2; dst[o] = dst[o + 1] = dst[o + W2] = dst[o + W2 + 1] = v; }
  return dst;
}

/** amplia um ImageData 1× pra PX× (4×) e escreve no canvas grande */
export function upscaleInto(src: ImageData, dst: HTMLCanvasElement) {
  const w = src.width, h = src.height;
  let px = new Uint32Array(src.data.buffer.slice(0));
  px = scale2x(px, w, h);
  px = nearest2x(px, w * 2, h * 2); // um passe só: dois passes criam rabiscos no chuvisco da terra
  const ctx = dst.getContext('2d')!;
  ctx.putImageData(new ImageData(new Uint8ClampedArray(px.buffer), w * 4, h * 4), 0, 0);
}
