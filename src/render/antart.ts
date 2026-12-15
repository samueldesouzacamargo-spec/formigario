// Formigas (e rainhas) montadas por formas numa grade de subpixels: cada espécie com o seu jeito.
//  Saúva: cortadeira ferrugem, cabeça grande em forma de coração, espinhos nas costas, carrega a folha erguida; tem operárias maiores.
//  Lava-pés: pequena, cabeça e tórax laranja, abdômen escuro com ferrão.
//  Pote-de-mel: âmbar clara, pernas compridas; as repletas viram potes de mel com o abdômen dourado inchado.
//  Formiga-bala: a maior, preta brilhante, cabeçona e ferrão grosso.
//  Correição: corpo marrom-avermelhado, pernas longas; os soldados têm cabeça clara e mandíbulas em gancho.
import type { SpeciesId } from '../data/species';
import type { Carry } from '../sim/world';
import { TREATS } from '../data/treats';
import { PX, shade } from './hires';
import { Grid, ellipse, line, poly, stamp, cached } from './raster';
import type { Ctx } from './px';

export type Pose = 'walk' | 'idle' | 'nap' | 'dip';
export type Hat = 'elf' | 'santa' | 'crown' | null;
/** 0 operária, 1 maior (saúva) ou soldado (correição), 2 repleta (pote-de-mel) */
export type Caste = 0 | 1 | 2;
export interface Look {
  sp: SpeciesId; c: string; h: string;
  queen?: boolean; caste?: Caste;
  pose: Pose; frame: number; carry?: Carry | null; hat?: Hat;
}
export interface Spr { cv: HTMLCanvasElement; ox: number; oy: number; cy: number }

interface E { cx: number; cy: number; rx: number; ry: number }
const e = (cx: number, cy: number, rx: number, ry: number): E => ({ cx, cy, rx, ry });
const mul = (a: E, s: number): E => ({ cx: a.cx * s, cy: a.cy * s, rx: a.rx * s, ry: a.ry * s });

const mix = (a: string, b: string, t: number) => {
  const p = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16);
  return '#' + [1, 3, 5].map((i) => Math.round(p(a, i) * (1 - t) + p(b, i) * t).toString(16).padStart(2, '0')).join('');
};

/** tamanho de cada espécie em relação à operária base */
export const SP_SCALE: Record<SpeciesId, number> = { sauva: 1, lavape: 0.82, pote: 0.95, bala: 1.25, correicao: 1 };

const CACHE = new Map<string, Spr>();

export function antSprite(L: Look): Spr {
  const key = `${L.sp}|${L.c}|${L.h}|${L.queen ? 1 : 0}|${L.caste ?? 0}|${L.pose}|${L.frame}|${L.carry ?? ''}|${L.hat ?? ''}`;
  return cached(CACHE, key, () => build(L));
}

function build(L: Look): Spr {
  const Q = !!L.queen, caste = L.caste ?? 0, sp = L.sp;
  let s = SP_SCALE[sp] * (Q ? 1.3 : 1);
  if (!Q && caste === 1) s *= sp === 'sauva' ? 1.12 : 1.08;

  // corpo base (operária ou rainha), em subpixels, pés em y = 0, olhando pra direita
  let G = Q ? e(-12, -8.2, 8.2, 5.6) : e(-7, -5.6, 4.3, 3.3);
  const pets = Q ? [e(-3.3, -7.8, 1.5, 1.5), e(-1.4, -8.6, 1.3, 1.5)] : [e(-2.4, -5.3, 1.1, 1.1), e(-1, -5.9, 1, 1.1)];
  let T = Q ? e(2.6, -9, 4.2, 2.9) : e(2.1, -6.1, 2.9, 1.8);
  let Hd = Q ? e(9.6, -9.6, 3.4, 3.2) : e(7.1, -6.9, 2.6, 2.4);
  const coxa = Q ? [[0.6, -6.6], [2.6, -6.3], [4.6, -6.5]] : [[0.6, -4.7], [2.1, -4.5], [3.6, -4.6]];
  let feet = Q ? [-8.5, 1.4, 8.6] : [-5.6, 0.6, 5.4];

  // jeito de cada espécie
  let gCol = L.c, tCol = L.c, hCol = L.h, gloss = false, stinger = 0, spines = false, hook = false, stripes = Q ? 3 : 0;
  if (sp === 'sauva') { Hd = e(Hd.cx + 0.4, Hd.cy - 0.2, Hd.rx * 1.15, Hd.ry * 1.12); spines = true; if (caste === 1) Hd = e(Hd.cx + 0.8, Hd.cy - 0.4, Hd.rx * 1.3, Hd.ry * 1.25); }
  if (sp === 'lavape') { gCol = mix(shade(L.h, -0.45), '#1c0f0a', 0.4); tCol = L.c; hCol = mix(L.c, L.h, 0.35); stinger = 1; }
  if (sp === 'pote') { gCol = shade(L.c, 0.22); stripes = 3; feet = feet.map((f) => f * 1.15); }
  if (sp === 'bala') { gloss = true; stinger = 2; Hd = e(Hd.cx + 0.3, Hd.cy, Hd.rx * 1.12, Hd.ry * 1.08); G = e(G.cx - 0.4, G.cy, G.rx * 1.08, G.ry); }
  if (sp === 'correicao') { G = e(G.cx + 0.5, G.cy, G.rx * 0.88, G.ry * 0.9); feet = feet.map((f) => f * 1.22); if (caste === 1 && !Q) { Hd = e(Hd.cx + 0.6, Hd.cy - 0.3, Hd.rx * 1.3, Hd.ry * 1.22); hCol = mix(L.h, '#e6cf8f', 0.78); hook = true; } }
  if (!Q && caste === 2) { G = e(-9, -7.4, 6.4, 5.8); gCol = '#f0b33c'; stripes = 4; }
  const santa = Q && L.hat === 'santa';
  if (santa) { gCol = '#d63a3a'; tCol = '#d63a3a'; stripes = 0; }

  G = mul(G, s); T = mul(T, s); Hd = mul(Hd, s);
  const P = pets.map((p) => mul(p, s)), C = coxa.map(([x, y]) => [x * s, y * s]), F = feet.map((f) => f * s);

  // poses: cochilo abaixa o corpo; pegar algo (dip) abaixa a cabeça
  const nap = L.pose === 'nap', dip = L.pose === 'dip', sink = nap ? 1 : 0;
  const hd = dip ? 1.3 * s : 0;
  const shift = (a: E, dy: number) => e(a.cx, a.cy + dy, a.rx, a.ry);
  G = shift(G, sink); T = shift(T, sink); Hd = shift(Hd, sink + hd);
  const Ps = P.map((p) => shift(p, sink));

  const W = Math.ceil(60 * s) + 30, H = Math.ceil(30 * s) + 24, ox = Math.ceil(W / 2), oy = H - 4;
  const back = new Grid(W, H, ox, oy), body = new Grid(W, H, ox, oy), front = new Grid(W, H, ox, oy);
  const legCol = shade(tCol, -0.12), farCol = shade(tCol, -0.45);
  // contorno: escuro nas formigas claras; nas bem escuras (bala, obsidiana) um contorno marrom pra não sumir na galeria
  const lum = (h: string) => { const v = parseInt(h.slice(1), 16); return 0.3 * (v >> 16) + 0.59 * ((v >> 8) & 255) + 0.11 * (v & 255); };
  const dark = lum(L.c) < 70 ? '#5a4636' : shade(L.c, -0.72);

  // patas: marcha em tripé (3 quadros por passo, 4 por ciclo)
  const p = (L.frame % 4) * (Math.PI / 2), moving = L.pose === 'walk';
  for (let k = 0; k < 3; k++) for (const near of [false, true]) {
    const groupA = (k !== 1) === near, ph = groupA ? p : p + Math.PI;
    const off = moving ? 1.6 * s * Math.cos(ph) : 0, lift = moving ? Math.max(0, Math.sin(ph)) * 1.3 : 0;
    const [cx0, cy0] = C[k], cy1 = cy0 + sink;
    let fx = F[k] + off + (near ? 0 : 0.8 * s);
    if (nap) fx = cx0 + (fx - cx0) * 0.55;
    const fy = -1 - lift, kx = cx0 + (fx - cx0) * 0.45, ky = cy1 - 1.2 * s;
    const g = near ? front : back, col = near ? legCol : farCol;
    poly(g, [[cx0, cy1], [kx, ky], [fx, fy]], col);
    g.set(fx + Math.sign(fx - cx0 || 1), fy, col); // tarso
    if (Q || sp === 'bala') g.set(fx, fy - 1, col); // pata mais grossa
  }

  // abdômen, pecíolo, tórax e cabeça
  const repl = !Q && caste === 2;
  ellipse(body, G.cx, G.cy, G.rx, G.ry, gCol, {
    stripes, gloss: gloss || repl, light: repl ? 0.45 : undefined,
    band: santa ? (nx) => (nx > 0.72 ? '#f4f8ff' : null) : undefined, // faixa branca da roupa de Noel
  });
  if (stinger) line(body, G.cx - G.rx + 0.5, G.cy + G.ry * 0.3, G.cx - G.rx - stinger * s, G.cy + G.ry * 0.55, shade(gCol, -0.5));
  for (const q of Ps) ellipse(body, q.cx, q.cy, q.rx, q.ry, tCol);
  ellipse(body, T.cx, T.cy, T.rx, T.ry, tCol, { gloss, band: santa ? (_nx, ny) => (Math.abs(ny) < 0.22 ? '#1a1010' : null) : undefined });
  if (santa) body.set(T.cx, T.cy, '#ffd84a'); // fivela do cinto
  if (Q && !santa) { body.set(T.cx - 1, T.cy - T.ry + 1, shade(tCol, 0.5)); body.set(T.cx + 1, T.cy - T.ry + 1, shade(tCol, 0.5)); } // cicatrizes das asas
  if (spines) for (const [dx, h] of [[-0.6, 1.6], [0.9, 1.2], [2.2, 1.6]]) line(body, T.cx + dx * s, T.cy - T.ry + 0.5, T.cx + (dx - 0.6) * s, T.cy - T.ry - h * s, tCol);
  ellipse(body, Hd.cx, Hd.cy, Hd.rx, Hd.ry, hCol, { gloss });
  if (sp === 'sauva') { body.set(Hd.cx - Hd.rx * 0.6, Hd.cy - Hd.ry - 0.2, hCol); body.set(Hd.cx - Hd.rx * 0.6 - 1, Hd.cy - Hd.ry + 0.3, hCol); } // lóbulos da cabeça
  const all = new Grid(W, H, ox, oy);
  all.over(back); all.over(body.outline(dark)); all.over(body);

  // mandíbulas, olho, antenas
  const mx = Hd.cx + Hd.rx - 0.6, my = Hd.cy + Hd.ry * 0.35, mCol = shade(hCol, -0.4);
  if (hook) poly(front, [[mx, my], [mx + 3 * s, my + 0.3], [mx + 4.4 * s, my - 1.8 * s], [mx + 3.6 * s, my - 2.6 * s]], '#3a2410');
  else { const open = dip ? 1 : 0; line(front, mx, my, mx + 1.6 * s, my + 0.8 * s + open, mCol); front.set(mx + 1.6 * s, my - 0.4, mCol); }
  const ex = Hd.cx + Hd.rx * 0.35, ey = Hd.cy - Hd.ry * 0.3;
  front.set(ex, ey, '#0b0705');
  if (Q || sp === 'bala') { front.set(ex + 1, ey, '#0b0705'); front.set(ex, ey + 1, '#0b0705'); front.set(ex, ey - 0, '#0b0705'); front.set(ex + 1, ey - 1 + 0, '#fff8e8'); }
  const wig = L.pose === 'idle' ? (L.frame % 2 ? 0.9 : -0.5) : moving ? [0, 0.6, 0, -0.6][L.frame % 4] : 0;
  const al = Q ? 1.25 : sp === 'pote' || sp === 'correicao' ? 1.15 : 1;
  const bx = Hd.cx + Hd.rx * 0.25, by = Hd.cy - Hd.ry * 0.72;
  const antenna = (g: Grid, dx: number, col: string) => {
    const elb = nap ? [bx + dx + 1.2 * s, by - 0.8 * s] : [bx + dx + 0.6 * s * al, by - 2.6 * s * al];
    const tip = nap ? [elb[0] + 2.2 * s, elb[1] + 2 * s] : dip ? [elb[0] + 2.6 * s * al, elb[1] + 2.4 * s] : [elb[0] + 2.8 * s * al, elb[1] + (0.8 + wig) * s];
    poly(g, [[bx + dx, by], elb, tip], col); g.set(tip[0], tip[1] + 1, col); // ponta engrossada
  };
  antenna(all, -0.8, farCol);
  antenna(front, 0, shade(hCol, 0.08));
  if (santa) { // barba e bigode do Papai Noel
    for (let k = 0; k <= Hd.rx * 1.2; k++) { front.set(Hd.cx - 0.5 + k, Hd.cy + Hd.ry - 0.5, '#f4f8ff'); if (k > 1 && k < Hd.rx) front.set(Hd.cx - 0.5 + k, Hd.cy + Hd.ry + 0.5, '#f4f8ff'); }
    front.set(Hd.cx + Hd.rx * 0.6, Hd.cy + Hd.ry * 0.2, '#f4f8ff'); front.set(Hd.cx + Hd.rx * 0.6 + 1, Hd.cy + Hd.ry * 0.2, '#f4f8ff');
  }
  all.over(front);

  // chapéus em cima da cabeça
  const hx = Math.round(Hd.cx - Hd.rx * 0.15), top = Math.round(Hd.cy - Hd.ry);
  if (L.hat === 'elf') stamp(all, hx - 5, top - 4, ['y.......', '.gg.....', '..gGG...', '...GGGG.', '...rrrrrr'], { g: '#2e9e44', G: '#3fbf5a', r: '#e23b3b', y: '#ffd84a' });
  else if (L.hat === 'santa') stamp(all, hx - 9, top - 6, ['oo..........', 'oorr........', '..rrrrr.....', '...rrrrRRR..', '....rrrRRRR.', '....oooooooo', '....oooooooo'], { r: '#c42a2a', R: '#e23b3b', o: '#f4f8ff' });
  else if (L.hat === 'crown') stamp(all, hx - 3, top - 3, ['y..y..y', 'yyyjyyy', 'yyyyyyy'], { y: '#ffd84a', j: '#e23bd0' });

  // o que leva na boca
  if (L.carry) drawCarry(all, L.carry, mx + 1.6 * s, my + (dip ? 1.5 : 0), s, sp);
  return { cv: all.canvas(), ox, oy, cy: T.cy };
}

function drawCarry(g: Grid, carry: Carry, x: number, y: number, s: number, sp: SpeciesId) {
  const k = Math.sqrt(s);
  if (carry === 'folha') {
    // cortadeira: pedaço de folha erguido por cima da cabeça, como uma vela
    const d = TREATS.folha, lx = x - (sp === 'sauva' ? 3 : 0) * k, ly = y - (sp === 'sauva' ? 7 : 2) * k;
    line(g, x, y, lx + 1, ly + 2.5 * k, d.d);
    ellipse(g, lx, ly, 3.6 * k, 2.6 * k, d.c, { rot: sp === 'sauva' ? -1 : -0.3, light: 0.3 });
    line(g, lx - 2 * k, ly + 1.6 * k, lx + 2 * k, ly - 1.6 * k, d.d); // nervura
  } else if (carry === 'acucar') {
    const X = Math.floor(x), Y = Math.floor(y) - 2;
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) g.set(X + a, Y + b, b === 0 ? '#ffffff' : a === 2 || b === 2 ? '#cdd9e6' : '#f2f6fb');
    g.set(X + 3, Y - 1, '#fff6a0');
  } else if (carry === 'grilo') {
    ellipse(g, x + 1, y - 1, 2.6 * k, 1.5 * k, TREATS.grilo.c); line(g, x + 2, y - 2, x + 4, y + 0.5, TREATS.grilo.d);
  } else if (carry === 'panetone') {
    ellipse(g, x + 1, y - 1.2, 2.2 * k, 1.7 * k, TREATS.panetone.c, { light: 0.35 }); g.set(x + 1, y - 1.5, '#c0392b'); g.set(x + 2, y - 0.5, '#2e7d25'); g.set(x, y - 2.5, '#fff6d8');
  } else {
    ellipse(g, x + 1, y - 0.8, 1.7, 1.5, carry === 'terra' ? '#8a5a36' : '#8f8577');
  }
}

/**
 * Desenha um sprite pelo centro do tórax (pivô), virado pra direita (f = 1) ou esquerda,
 * girado (subindo parede) e em escala k.
 */
export function drawSpr(c: Ctx, spr: Spr, x: number, y: number, f: number, ang = 0, k = 1) {
  c.save();
  c.translate(Math.round(x * PX) / PX, Math.round(y * PX) / PX);
  if (f < 0) c.scale(-1, 1);
  if (ang) c.rotate(ang);
  c.scale(k / PX, k / PX);
  c.drawImage(spr.cv, -spr.ox, -(spr.oy + Math.round(spr.cy)));
  c.restore();
}
/** quanto o pivô fica acima dos pés, em pixels do mundo */
export const lift = (spr: Spr, k = 1) => (-Math.round(spr.cy) * k) / PX;

/* ---------------- besouros em alta resolução ---------------- */
const BEE = new Map<string, Spr>();
/** kind 0 joaninha, 1 rola-bosta (com a bola), 2 besouro invasor com chifre */
export function beetleSprite(kind: number, frame: number, fight = false): Spr {
  return cached(BEE, `${kind}|${frame % 4}|${fight}`, () => {
    const big = kind === 2, s = big ? 1.5 : 1;
    const W = 64, H = 40, ox = 32, oy = 36, g = new Grid(W, H, ox, oy), back = new Grid(W, H, ox, oy), fr = new Grid(W, H, ox, oy);
    const shell = kind === 0 ? '#d8312f' : kind === 1 ? '#2b2320' : '#1f4a34', headC = kind === 0 ? '#1a1010' : kind === 1 ? '#3a2e28' : '#14241b';
    const p = (frame % 4) * (Math.PI / 2), j = fight && frame % 2 ? -1 : 0;
    for (let k = 0; k < 3; k++) for (const near of [false, true]) {
      const ph = (k !== 1) === near ? p : p + Math.PI, cx0 = (-3 + k * 3) * s, fx = cx0 + (k - 1) * 2 * s + 1.4 * s * Math.cos(ph) + (near ? 0 : 0.8);
      poly(near ? fr : back, [[cx0, -3 * s + j], [cx0 + (fx - cx0) * 0.4, -4 * s + j], [fx, -1 - Math.max(0, Math.sin(ph))]], near ? '#140c08' : '#2a1d14');
    }
    ellipse(g, 0, -5.2 * s + j, 6.4 * s, 4.4 * s, shell, { gloss: true, clipY: Math.floor(-2.6 * s) + j, light: 0.35 });
    line(g, 0, -9.4 * s + j, -1, -3 * s + j, shade(shell, -0.45)); // risca das asas
    if (kind === 0) for (const [dx, dy] of [[-3, -6], [2, -7], [-1, -4], [3, -4.5], [-4.5, -4]]) { g.set(dx * s, dy * s + j, '#1a1010'); g.set(dx * s + 1, dy * s + j, '#1a1010'); }
    ellipse(g, 6.4 * s, -4.2 * s + j, 2.2 * s, 1.9 * s, headC);
    if (kind === 0) { g.set(6.6 * s, -5 * s + j, '#f4f0e8'); g.set(7.2 * s, -4.2 * s + j, '#f4f0e8'); }
    if (big) poly(g, [[7.6 * s, -5 * s + j], [9 * s, -7.5 * s + j], [8.4 * s, -9.6 * s + j]], '#0c1610'); // chifre
    g.set(7.4 * s, -5 * s + j, '#e8f0c0');
    const all = new Grid(W, H, ox, oy);
    all.over(back); all.over(g.outline(shade(shell, -0.75))); all.over(g); all.over(fr);
    if (kind === 1) { ellipse(all, 12, -4.2, 3.8, 3.6, '#7a5534', { light: 0.25 }); all.set(11, -6, '#9a7048'); }
    return { cv: all.canvas(), ox, oy, cy: -5 };
  });
}
