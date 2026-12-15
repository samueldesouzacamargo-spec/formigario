// Grade de subpixels pra montar sprites com formas (elipses e linhas) em vez de desenhar à mão.
// Cada pixel da grade vira 1 pixel do vidro (1/PX de um pixel do mundo). Sem antisserrilhado: fica pixel art.
import { hex } from './px';
import { shade } from './hires';

export class Grid {
  px: (string | null)[];
  constructor(public w: number, public h: number, public ox: number, public oy: number) { this.px = new Array(w * h).fill(null); }
  /** (x, y) em subpixels a partir da origem (pés no chão, centro do corpo) */
  set(x: number, y: number, col: string | null) {
    const X = Math.floor(x) + this.ox, Y = Math.floor(y) + this.oy;
    if (X < 0 || Y < 0 || X >= this.w || Y >= this.h || !col) return;
    this.px[Y * this.w + X] = col;
  }
  get(x: number, y: number) {
    const X = Math.floor(x) + this.ox, Y = Math.floor(y) + this.oy;
    return X < 0 || Y < 0 || X >= this.w || Y >= this.h ? null : this.px[Y * this.w + X];
  }
  /** copia por cima (nulos não apagam) */
  over(g: Grid) { for (let i = 0; i < this.px.length; i++) if (g.px[i]) this.px[i] = g.px[i]; }
  /** contorno de 1 subpixel em volta do que já está pintado */
  outline(col: string) {
    const o = new Grid(this.w, this.h, this.ox, this.oy), { w, h, px } = this;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (px[y * w + x]) continue;
      if ((x > 0 && px[y * w + x - 1]) || (x < w - 1 && px[y * w + x + 1]) || (y > 0 && px[(y - 1) * w + x]) || (y < h - 1 && px[(y + 1) * w + x])) o.px[y * w + x] = col;
    }
    return o;
  }
  canvas() {
    const cv = document.createElement('canvas'); cv.width = this.w; cv.height = this.h;
    const c = cv.getContext('2d')!, img = c.createImageData(this.w, this.h), D = img.data;
    const cache = new Map<string, [number, number, number, number]>();
    for (let i = 0; i < this.px.length; i++) {
      const col = this.px[i];
      if (!col) continue;
      let v = cache.get(col);
      if (!v) { const [r, g, b] = hex(col.slice(0, 7)); v = [r, g, b, col.length > 7 ? parseInt(col.slice(7, 9), 16) : 255]; cache.set(col, v); }
      D.set(v, i * 4);
    }
    c.putImageData(img, 0, 0);
    return cv;
  }
}

export interface EllOpts { stripes?: number; gloss?: boolean; rot?: number; light?: number; dark?: number; clipY?: number; band?: (nx: number, ny: number, px: number, py: number) => string | null }

/** elipse cheia com luz de cima-frente, sombra embaixo, listras (segmentos do abdômen) e brilho */
export function ellipse(g: Grid, cx: number, cy: number, rx: number, ry: number, col: string, o: EllOpts = {}) {
  const lt = shade(col, o.light ?? 0.28), dk = shade(col, -(o.dark ?? 0.3)), st = shade(col, -0.2);
  const R = Math.max(rx, ry) + 1, ca = Math.cos(-(o.rot ?? 0)), sa = Math.sin(-(o.rot ?? 0));
  for (let py = Math.floor(cy - R); py <= Math.ceil(cy + R); py++) for (let px = Math.floor(cx - R); px <= Math.ceil(cx + R); px++) {
    if (o.clipY !== undefined && py > o.clipY) continue;
    const dx0 = px + 0.5 - cx, dy0 = py + 0.5 - cy;
    const dx = dx0 * ca - dy0 * sa, dy = dx0 * sa + dy0 * ca;
    const nx = dx / rx, ny = dy / ry, d = nx * nx + ny * ny;
    if (d > 1) continue;
    let c = col;
    if (ny > 0.42 && d > 0.45) c = dk;
    else if (-ny * 0.8 + nx * 0.25 > 0.48 && d < 0.8) c = lt;
    if (o.stripes && d < 0.9 && Math.floor(dx + rx) % o.stripes === o.stripes - 1 && c !== lt) c = st;
    const b = o.band?.(nx, ny, px, py);
    if (b) c = b;
    g.set(px, py, c);
  }
  if (o.gloss) { const gx = cx + rx * 0.1, gy = cy - ry * 0.5; g.set(gx, gy, shade(col, 0.65)); g.set(gx + 1, gy, shade(col, 0.45)); }
}

/** linha de 1 subpixel (Bresenham) */
export function line(g: Grid, x0: number, y0: number, x1: number, y1: number, col: string) {
  let x = Math.floor(x0), y = Math.floor(y0);
  const X = Math.floor(x1), Y = Math.floor(y1), dx = Math.abs(X - x), dy = -Math.abs(Y - y), sx = x < X ? 1 : -1, sy = y < Y ? 1 : -1;
  let e = dx + dy;
  for (let k = 0; k < 200; k++) {
    g.set(x, y, col);
    if (x === X && y === Y) break;
    const e2 = 2 * e;
    if (e2 >= dy) { e += dy; x += sx; }
    if (e2 <= dx) { e += dx; y += sy; }
  }
}

/** linha passando por vários pontos */
export const poly = (g: Grid, pts: number[][], col: string) => { for (let k = 1; k < pts.length; k++) line(g, pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1], col); };

/** carimba linhas de texto ('.' = vazio) com a paleta, a partir de (x, y) */
export function stamp(g: Grid, x: number, y: number, rows: string[], pal: Record<string, string>, flip = false) {
  rows.forEach((row, r) => [...row].forEach((ch, i) => { if (pal[ch]) g.set(flip ? x - i : x + i, y + r, pal[ch]); }));
}

/** cache de canvases por chave (cada combinação de pose/quadro é desenhada uma vez só) */
export function cached<T>(m: Map<string, T>, key: string, make: () => T): T {
  let v = m.get(key);
  if (!v) { if (m.size > 3000) m.clear(); v = make(); m.set(key, v); }
  return v;
}
