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

export type Pal = Record<string, string>;

/**
 * Desenha uma grade de subpixels virada pra direita (f = 1) ou espelhada (f = -1).
 * (x, y) é o pixel do mundo da âncora; (ax, ay) é a coluna/linha da grade que cai no canto de cima-esquerda desse pixel.
 */
export function sprite(c: Ctx, x: number, y: number, f: number, rows: string[], pal: Pal, ax: number, ay: number, k = 1) {
  // k = escala do sprite em volta da âncora (a rainha é desenhada maior)
  const u = 1 / PX, cx = x * PX + (f > 0 ? 0 : PX), cy = y * PX;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    let i = 0;
    while (i < row.length) {
      const ch = row[i];
      if (ch === '.' || ch === ' ' || !pal[ch]) { i++; continue; }
      let n = 1;
      while (i + n < row.length && row[i + n] === ch) n++;
      // virada pra direita: a coluna ax cai no começo do pixel x; espelhada: o sprite cresce pra esquerda a partir do fim dele
      const sx = f > 0 ? cx + (i - ax) * k : cx - (i + n - ax) * k;
      c.fillStyle = pal[ch];
      c.fillRect(sx * u, (cy + (r - ay) * k) * u, n * k * u, k * u);
      i += n;
    }
  }
}

/* ---------------- operária (16 × 12 subpixels = 4 × 3 pixels do mundo) ---------------- */
// b corpo · d sombra · e brilho · h cabeça · k olho · m mandíbula · l pata · a antena
const ANT_BODY = [
  '.............aa.',
  '............a..a',
  '...........a....',
  '...........a....',
  '..ddd.....hhh...',
  '.dbeed...hhhhh..',
  'dbebbbd.bhhkhhm.',
  'dbbbbbdbbbhhhhmm',
  '.dbbbd..b.hhhh..',
  '..ddd...........',
];
const ANT_LEGS = [
  ['........l..l..l.', '.......l..l...l.', '......l..l.....l'],
  ['.........l..l.l.', '........l...l..l', '........l....l..'],
];
// gorro de duende: aba vermelha, verde pontudo caído pra trás, guizo dourado
const ELF = [
  '........y.......',
  '.........gg.....',
  '..........ggg...',
  '..........GGGG..',
  '.........rrrrrr.',
];

export function drawAnt(c: Ctx, x: number, y: number, f: number, col: string, head: string, step: number, big?: boolean, elf?: boolean) {
  const pal: Pal = { b: col, d: shade(col, -0.35), e: shade(col, 0.35), h: head, k: '#0b0705', m: shade(head, -0.3), l: shade(head, -0.15), a: shade(head, 0.1), g: '#2e9e44', G: '#3fbf5a', r: '#e23b3b', y: '#ffd84a' };
  const legs = ANT_LEGS[step % 2];
  const rows = [...ANT_BODY.slice(0, 9), ...legs];
  rows[9] = mergeRow(ANT_BODY[9], legs[0]); rows[10] = legs[1]; rows[11] = legs[2];
  if (big) {
    // formiga-bala: um pixel do mundo a mais de abdômen pra trás
    sprite(c, x, y, f, ['', '', '', '', '..ddd', '.dbbbd', 'dbbbbbd', 'dbbbbbd', '.dbbbd', '..ddd'], pal, 8, 4);
  }
  sprite(c, x, y, f, rows, pal, 4, 4);
  if (elf) sprite(c, x, y, f, ELF, pal, 4, 5);
}
const mergeRow = (a: string, b: string) => [...a].map((ch, i) => (ch !== '.' ? ch : b[i] ?? '.')).join('');

/* ---------------- rainha (32 × 20 subpixels = 8 × 5 pixels do mundo) ---------------- */
// abdômen grande listrado, tórax com cicatriz das asas, cabeça com olho e brilho
const QUEEN_BODY = [
  '..........................aa....',
  '.........................a..a...',
  '........................a....a..',
  '.......................a........',
  '.......................a........',
  '......ddddd...........hhhh......',
  '....ddbeeebdd....ww..hhhhhh.....',
  '...dbbeeebbbbd..wwwwhhhhhkhh....',
  '..dbbebbbbbbbbd..wwhhhhhhkhhm...',
  '.dbbssssbbssssbdbbbhhhhhhhhhmm..',
  '.dbbbbbbbbbbbbbbbbbbhhhhhhhm....',
  '.dbbssssbbssssbdbbbb.hhhhhh.....',
  '..dbbbbbbbbbbbd.bbb.............',
  '...dbbbbbbbbbd..................',
  '....ddbbbbbdd...................',
  '......ddddd.....................',
];
const QUEEN_LEGS = [
  ['................l...l....l......', '...............l...l......l.....', '..............l...l........l....', '.................................'],
  ['.................l...l..l.......', '................l....l...l......', '................l.....l..l......', '.................................'],
];
const CROWN = [
  '......................y.y.y.....',
  '......................yyyyy.....',
  '......................yjyyy.....',
];
// fantasia de Papai Noel: gorro com pompom, barba, faixa branca na roupa, cinto com fivela
const SANTA_HAT = [
  '..................o.............',
  '.................rrr............',
  '..................rrrr..........',
  '...................rrrrrr.......',
  '.....................oooooo.....',
];
const SANTA_TRIM = [
  '', '', '', '', '', '', '', '', '',
  '.................................',
  '................kkyk............',
  '...........................ooo..',
  '.oooooooooooooo........oooooo...',
  '.........................oooo...',
];

/** a rainha é 1,5× maior que o desenho base, pra dar pra ver os detalhes */
export const QUEEN_SCALE = 1.5;

export function drawQueen(c: Ctx, x: number, y: number, f: number, col: string, head: string, step: number, crown?: boolean, santa?: boolean) {
  const body = santa ? '#d63a3a' : col;
  const pal: Pal = {
    b: body, d: shade(body, -0.35), e: shade(body, 0.4), s: santa ? '#b02a2a' : shade(body, -0.18),
    h: head, k: '#0b0705', m: shade(head, -0.3), l: shade(head, -0.15), a: shade(head, 0.1),
    w: santa ? '#f4f8ff' : shade(head, 0.25), y: '#ffd84a', j: '#e23bd0', r: '#e23b3b', o: '#f4f8ff',
  };
  const rows = [...QUEEN_BODY, ...QUEEN_LEGS[step % 2]];
  const K = QUEEN_SCALE; // pés no chão: a escala cresce pra cima a partir da linha de baixo das patas
  const at = (rs: string[], ay: number) => sprite(c, x, y + 2, f, rs, pal, 16, ay + 2 * PX, K);
  at(rows, 12);
  if (santa) { at(SANTA_TRIM, 12); at(SANTA_HAT, 11); }
  else if (crown) at(CROWN, 10);
}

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
