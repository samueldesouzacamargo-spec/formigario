import { R, type Ctx } from './px';
import { W, H, N, SURF, hash, active, type World, type Carry, type Fall, type Ant, type Emote, type Treat } from '../sim/world';
import { natalOn } from '../sim/natal';
import { PX } from './hires';
import { antSprite, drawSpr, lift, type Look, type Caste, type Hat } from './antart';
import { treatSprite, twigSprite, drawSprAt, drawFalling, treatIconHi } from './treatart';
import { type TreatId } from '../data/treats';
import type { SpeciesId } from '../data/species';
import { SKW, SKQ, type Skin } from '../data/skins';

/** operária parada no chão (prévia do painel, marcha da correição): (x, y) = pixel do chão onde pisa */
export function ant(c: Ctx, x: number, y: number, f: number, sp: SpeciesId, col: string, head: string, frame: number, carry?: Carry | null, hat?: boolean, k = 1, caste: Caste = 0) {
  const spr = antSprite({ sp, c: col, h: head, pose: 'walk', frame, carry, hat: hat ? 'elf' : null, caste });
  drawSpr(c, spr, x + 0.5, y + 1 - lift(spr, k), f, 0, k);
}

/** rainha parada (prévia do painel) */
export function queen(c: Ctx, x: number, y: number, f: number, sp: SpeciesId, qc: string, qh: string, crown?: boolean, k = 1) {
  const spr = antSprite({ sp, c: qc, h: qh, queen: true, pose: 'idle', frame: 0, hat: crown ? 'crown' : null });
  drawSpr(c, spr, x + 0.5, y + 1 - lift(spr, k), f, 0, k);
}

/** ícone dos botões de petisco */
export const treatIcon = (cv: HTMLCanvasElement, type: TreatId) => treatIconHi(cv, type);

export const skinColors = (list: Skin[], id: string, c: string, h: string) => { const s = list.find((x) => x.id === id) ?? list[0]; return { c: s.c ?? c, h: s.h ?? h, crown: s.crown }; };


const EGG = ['#f6f0dc', '#efe3b8'];

/** balõezinhos: desenho (# = cor) num balão branco arredondado com rabicho; cada ponto vale 2 subpixels */
const GLYPH: Record<Emote, [string[], string]> = {
  z: [['###', '..#', '.#.', '###'], '#4a78c8'],
  '!': [['#', '#', '#', '.', '#'], '#e0a000'],
  '?': [['##.', '..#', '.#.', '...', '.#.'], '#2f8fd0'],
  coracao: [['#.#', '###', '###', '.#.'], '#e8487a'],
  nota: [['.##', '.#.', '.#.', '##.'], '#3aa84a'],
  reticencias: [['#.#.#'], '#7a6a5a'],
  brilho: [['.#.', '###', '.#.'], '#e8b400'],
  gota: [['.#.', '###', '###'], '#3a9ae0'],
};
function bubble(c: Ctx, a: Ant, x: number, y: number, now: number) {
  const m = a.mind;
  if (!m.emote) return;
  const [g, col] = GLYPH[m.emote];
  if (m.emote === 'brilho' && (now / 180 | 0) % 2) return; // pisca
  const u = 1 / PX, gw = g[0].length * 2, gh = g.length * 2, bw = gw + 4, bh = gh + 4;
  const rise = m.emote === 'z' ? (1 - Math.min(1, m.emoteT / 1.6)) * -1.5 : 0;
  const bx = Math.round((x + a.face * 0.5) * PX - bw / 2) * u, by = Math.round((y + rise) * PX - bh - 3) * u;
  c.fillStyle = '#2a1a10'; // contorno
  c.fillRect(bx + u, by - u, (bw - 2) * u, bh * u + 2 * u); c.fillRect(bx - u, by + u, (bw + 2) * u, (bh - 2) * u); c.fillRect(bx, by, bw * u, bh * u);
  c.fillStyle = '#fffaf0';
  c.fillRect(bx + u, by, (bw - 2) * u, bh * u); c.fillRect(bx, by + u, bw * u, (bh - 2) * u);
  c.fillStyle = '#2a1a10'; c.fillRect(bx + (bw / 2 - 1) * u, by + bh * u, 2 * u, 2 * u); c.fillStyle = '#fffaf0'; c.fillRect(bx + (bw / 2 - 1) * u, by + bh * u, u, u); // rabicho
  c.fillStyle = col;
  for (let r = 0; r < g.length; r++) for (let k = 0; k < g[r].length; k++) if (g[r][k] === '#') c.fillRect(bx + (2 + k * 2) * u, by + (2 + r * 2) * u, 2 * u, 2 * u);
}
/** pulinho de festa (nota) */
const hop = (a: Ant, now: number) => (a.mind.emote === 'nota' && !a.path && ((now / 140 + a.i) | 0) % 2 ? -0.75 : 0);

/* ---------------- estado só do desenho (posição suave, giro, animação de pegar) ---------------- */
interface Vis { x: number; y: number; ang: number; k: number; carry: Carry | null; dip: number; seen: number }
const VIS = new WeakMap<Ant, Vis>();
const nameHash = (a: Ant) => { let h = 0; for (const ch of a.mind.name) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); };
const row = (i: number) => (i / W) | 0;
let lastNow = 0;

/** onde e como desenhar a formiga: posição entre uma célula e a próxima, pés no chão da galeria, girada nas subidas */
function place(w: World, a: Ant, look: Omit<Look, 'pose' | 'frame'>, now: number, dt: number, k1: number) {
  const still = a.wait > 0 || a.mind.hold > 0 || !a.path;
  const ry = (j: number) => (row(j) === SURF - 1 ? SURF - 1 - w.S.mound[j % W] : row(j));
  const i = a.i, cx = i % W;
  let x = cx, y = ry(i);
  const nxt = !still && a.path && a.pi + 1 < a.path.length ? a.path[a.pi + 1] : -1;
  const t = Math.max(0, Math.min(1, a.mt));
  if (nxt >= 0) { x += ((nxt % W) - cx) * t; y += (ry(nxt) - y) * t; }
  let dx = 0, dy = 0;
  if (!still && a.path) { const j = a.path[Math.min(a.path.length - 1, a.pi + 3)]; dx = (j % W) - cx; dy = row(j) - row(i); }
  let ang = dx || dy ? Math.round(Math.atan2(dy, Math.abs(dx)) / (Math.PI / 4)) * (Math.PI / 4) : 0;
  if (row(i) === SURF - 1 && dy <= 0) ang = 0; // em cima da terra anda deitada
  if (ang && row(i) >= SURF) { const Y = Math.round(y) * W, X = Math.round(x); if (X > 2 && X < W - 3 && w.S.dug[Y + X - 3] && w.S.dug[Y + X + 3]) ang = 0; } // dentro da câmara não precisa escalar
  const f = dx > 0 ? 1 : dx < 0 ? -1 : a.face;
  // pose e quadro
  let v = VIS.get(a);
  if (!v) { v = { x: x + 0.5, y: 0, ang, k: k1, carry: a.carry, dip: 0, seen: now }; VIS.set(a, v); }
  if (a.carry !== v.carry) { v.dip = 0.35; v.carry = a.carry; } // pegou ou largou algo: abaixa a cabeça
  v.dip = Math.max(0, v.dip - dt);
  const pose = a.mind.nap ? 'nap' : v.dip > 0 ? 'dip' : still ? 'idle' : 'walk';
  const frame = pose === 'walk' ? Math.floor((a.step + t) * 2) % 4 : pose === 'idle' ? Math.floor(now / 420 + nameHash(a) % 7) % 2 : 0;
  const spr = antSprite({ ...look, pose, frame });
  // pés no chão: desce até o fundo da galeria (até 2 células) quando anda na horizontal
  let py: number;
  if (ang === 0) {
    let fy = Math.round(y);
    const X = Math.round(x);
    if (fy >= SURF) while (fy - Math.round(y) < 2 && fy + 1 < H && w.S.dug[(fy + 1) * W + X]) fy++;
    py = fy + 1 - lift(spr, v.k);
  } else py = y + 0.5;
  py += hop(a, now);
  // suaviza (degraus das diagonais, troca de célula dentro da câmara, giro)
  const s = 1 - Math.exp(-dt * 16), tx = x + 0.5;
  if (Math.abs(tx - v.x) > 6 || Math.abs(py - v.y) > 6 || now - v.seen > 500) { v.x = tx; v.y = py; v.ang = ang; }
  else { v.x += (tx - v.x) * s; v.y += (py - v.y) * s; let da = ang - v.ang; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; v.ang += da * Math.min(1, s * 1.2); }
  v.k += (k1 - v.k) * (1 - Math.exp(-dt * 2));
  v.seen = now;
  return { spr, x: v.x, y: v.y, f, ang: Math.abs(v.ang) < 0.02 ? 0 : v.ang, k: v.k };
}

/* ---------------- petiscos: poeira ao cair e quiquezinho ---------------- */
interface Puff { x: number; y: number; t: number; seed: number }
let puffs: Puff[] = [], prevFalls = new Set<Fall>();
const bornAt = new WeakMap<Treat, number>();
let firstFrame = true;

function drawPuffs(c: Ctx, now: number) {
  puffs = puffs.filter((p) => now - p.t < 650);
  for (const p of puffs) {
    const u = (now - p.t) / 650;
    c.globalAlpha = 0.7 * (1 - u);
    for (let k = 0; k < 7; k++) {
      const a = Math.PI * (0.1 + 0.8 * (k / 6)) + p.seed, r = 0.6 + u * (2.2 + (k % 3) * 0.6);
      R(c, p.x - Math.cos(a) * r, p.y - Math.sin(a) * r * 0.7 + u * u * 1.5, 0.5, 0.5, k % 2 ? '#c9a77a' : '#e8d2a8');
    }
  }
  c.globalAlpha = 1;
}

function groundTreat(c: Ctx, w: World, t: Treat, now: number) {
  const ground = SURF - w.S.mound[t.x];
  let b = bornAt.get(t);
  if (b === undefined) { b = firstFrame ? -1e9 : now; bornAt.set(t, b); }
  const u = Math.min(1, (now - b) / 420), sy = u < 1 ? 1 - 0.38 * (1 - u) * Math.cos(u * Math.PI * 2.5) : 1, sx = u < 1 ? 1 + (1 - sy) * 0.6 : 1;
  const spr = t.twig ? twigSprite(t.n) : treatSprite(t.type, Math.max(1, Math.min(4, Math.ceil(t.n / 4))));
  drawSprAt(c, spr, t.x + 0.5, ground + (spr.cy / PX) * sy, 0, sx, sy);
  if (t.type === 'acucar' && !t.twig && (now / 300 | 0) % 2) R(c, t.x + 1.75, ground - 2.25, 0.5, 0.5, '#ffffff');
  if (t.type === 'panetone' && (now / 400 | 0) % 2) R(c, t.x + 1.5, ground - 3.5, 0.5, 0.5, '#fff6b0');
}

/** tempestade e bichos da terra: rastro da minhoca, minhoca, tampa da entrada, água nas galerias */
function drawSoilEvents(c: Ctx, w: World, now: number) {
  const dug = w.S.dug;
  for (const [i, t] of w.holes) { c.globalAlpha = Math.min(1, t / 10) * 0.85; R(c, i % W, (i / W) | 0, 1, 1, '#1e130c'); }
  c.globalAlpha = 1;
  const m = w.worm;
  if (m && m.body.length) {
    // minhoca lisa: gomos redondos ligados por pontos do meio, com brilho e o anel (clitelo) mais escuro
    const pts: [number, number][] = [];
    m.body.forEach((i, k) => {
      const wig = ((Math.floor(now / 200) + k) % 3 === 0 ? 0.5 : 0) * (k % 2 ? 1 : -1);
      pts.push([i % W + 0.5, ((i / W) | 0) + 0.5 + wig]);
    });
    const seg = (x: number, y: number, col: string, r = 0.55) => { c.fillStyle = col; c.fillRect(x - r, y - r * 0.6, r * 2, r * 1.2); c.fillRect(x - r * 0.6, y - r, r * 1.2, r * 2); };
    for (let k = pts.length - 1; k >= 0; k--) {
      const [x, y] = pts[k], col = k === 0 ? '#f0a8a0' : k === 2 ? '#b9615f' : '#d98a85';
      if (k < pts.length - 1) { const [x2, y2] = pts[k + 1]; seg((x + x2) / 2, (y + y2) / 2, '#cf7f7a', 0.5); }
      seg(x, y, col);
      c.fillStyle = '#f7c6bf'; c.fillRect(x - 0.25, y - 0.5, 0.5, 0.25); // brilho
    }
    c.fillStyle = '#5a2a28'; c.fillRect(pts[0][0] + m.dir * 0.3 - 0.125, pts[0][1] - 0.25, 0.25, 0.25); // olhinho
  }
  if (m && m.body.length && natalOn(w)) {
    // minhoca-rena: gorro de Natal e nariz vermelho que pisca
    const hx = m.body[0] % W + 0.5, hy = ((m.body[0] / W) | 0) + 0.5, d = m.dir, on = ((now / 300) | 0) % 2 === 0;
    R(c, hx - 0.75, hy - 1.25, 1.5, 0.5, '#f4f8ff'); R(c, hx - 0.5 - d * 0.25, hy - 1.75, 1, 0.5, '#e23b3b'); R(c, hx - d * 0.75 - 0.25, hy - 2.25, 0.75, 0.5, '#c42a2a'); R(c, hx - d * 1.25 - 0.25, hy - 2.5, 0.5, 0.5, '#fff');
    if (on) { c.globalAlpha = 0.35; R(c, hx + d * 0.75 - 1, hy - 0.75, 2, 2, '#ff2a2a'); c.globalAlpha = 1; }
    R(c, hx + d * 0.75 - 0.375, hy - 0.375, 0.75, 0.75, on ? '#ff2a2a' : '#7a1a1a');
    if (on) R(c, hx + d * 0.75 - 0.25, hy - 0.375, 0.25, 0.25, '#ffd0d0');
  }
  const { plug, flood } = w.wx;
  if (flood > 0.02) {
    // água empoça no fundo de cada galeria: célula aberta a até `depth` px de um chão
    const depth = Math.ceil(flood * 5), wave = Math.floor(now / 400);
    const wet = (i: number) => { if (i < SURF * W || !dug[i]) return false; for (let k = 1; k <= depth; k++) if (i + k * W >= N || !dug[i + k * W]) return true; return false; };
    for (let i = SURF * W; i < N; i++) {
      if (!wet(i)) continue;
      c.globalAlpha = 0.6; R(c, i % W, (i / W) | 0, 1, 1, !wet(i - W) && (i + wave) % 5 === 0 ? '#9fd0ff' : '#3d7fd0');
    }
    c.globalAlpha = 1;
  }
  if (plug > 0) {
    const rows = Math.ceil(plug * 3);
    for (let y = SURF; y < SURF + rows; y++) for (let x = w.ex - 2; x <= w.ex + 2; x++) if (dug[y * W + x]) R(c, x, y, 1, 1, hash(x, y) < 0.5 ? '#7a4e2e' : '#8a5a36');
    if (plug >= 0.7) R(c, w.ex - 1, SURF - 1, 3, 1, '#6b4429');
  }
}

/** conteúdo das câmaras (do chão pra cima), petiscos, formigas e rainha */
export function drawLife(c: Ctx, w: World, now: number) {
  const S = w.S, dt = Math.min(0.1, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;
  // trilhas de feromônio: brilho fraco onde passou comida
  c.fillStyle = '#ffe6a0';
  for (let i = (SURF - 1) * W; i < w.ph.length; i++) {
    const p = w.ph[i];
    if (p < 0.6) continue;
    c.globalAlpha = Math.min(0.3, p * 0.035);
    c.fillRect(i % W + 0.25, ((i / W) | 0) + 0.75, 0.5, 0.25);
  }
  c.globalAlpha = 1;
  drawSoilEvents(c, w, now);
  // o que caiu e sumiu da lista bateu no chão: poeirinha
  const cur = new Set(w.falls);
  for (const f of prevFalls) if (!cur.has(f)) puffs.push({ x: f.x + 0.5, y: SURF - w.S.mound[f.x] - 0.5, t: now, seed: f.x });
  prevFalls = cur;
  for (const f of w.falls) drawFalling(c, f, now);
  const nurseryOpen = w.rooms.some((r) => r.type === 'crias' && active(r));
  const u = 1 / PX;
  for (const rm of w.rooms) {
    let n = rm.fung, k = 0, e = rm.type === 'crias' || (rm.type === 'rainha' && !nurseryOpen) ? S.eggs : 0;
    const items = rm.items;
    for (const i of rm.cells) {
      if (n <= 0 && k >= items.length && e <= 0) break;
      if (!S.dug[i]) continue;
      const x = i % W, y = (i / W) | 0, j = hash(x, y);
      if (n > 0) {
        // jardim de fungo: esponja branca fofinha
        R(c, x, y, 1, 1, j < 0.5 ? '#e9e2cc' : '#ddd5bc');
        R(c, x + (j < 0.3 ? 0 : 0.5), y + (j > 0.6 ? 0.5 : 0), 0.5, 0.5, '#fbf6e6');
        if (j > 0.7) R(c, x + 0.25, y + 0.75, 0.25, 0.25, '#bfb49a');
        n--;
      } else if (k < items.length) {
        const t = items[k++];
        const col = t === 'lixo' ? (j < 0.5 ? '#8f8577' : '#6f665a')
          : t === 'terra' ? '#8a5a36'
          : t === 'acucar' && rm.type === 'mel' ? (j < 0.4 ? '#ffd27a' : '#f2a33a')
          : t === 'acucar' ? '#f4f8fc'
          : t === 'panetone' ? (j < 0.2 ? '#c0392b' : '#e3a94d')
          : t === 'folha' ? (j < 0.5 ? '#58b847' : '#3f9a35')
          : j < 0.5 ? '#7a5d34' : '#5a4224';
        R(c, x, y, 1, 1, col);
        R(c, x, y, 0.5, 0.25, '#ffffff22');
      } else if (e > 0 && (x + y) % 2 === 0) {
        // ovinho oval com brilho
        R(c, x + u, y, 2 * u, 4 * u, EGG[e % 2]); R(c, x, y + u, 4 * u, 2 * u, EGG[e % 2]); R(c, x + u, y + u, u, u, '#ffffff');
        e--;
      }
    }
  }
  for (const t of w.treats) groundTreat(c, w, t, now);
  drawPuffs(c, now);
  firstFrame = false;
  const sp = S.sp as SpeciesId, wk = skinColors(SKW, S.skW, w.sp.c, w.sp.h), nat = natalOn(w);
  const melRoom = (i: number) => { const r = w.roomId[i]; return r >= 0 && w.rooms[r]?.type === 'mel'; };
  const drawn: [Ant, number, number][] = [];
  for (const a of w.ants) {
    const nh = nameHash(a);
    const caste: Caste = (sp === 'sauva' || sp === 'correicao') && nh % 6 === 0 ? 1 : sp === 'pote' && a.wait > 0 && melRoom(a.i) && nh % 2 === 0 ? 2 : 0;
    const p = place(w, a, { sp, c: wk.c, h: wk.h, carry: a.carry, hat: nat ? 'elf' : null, caste }, now, dt, 1);
    drawSpr(c, p.spr, p.x, p.y, p.f, p.ang, p.k);
    drawn.push([a, p.x, p.y - lift(p.spr) - 0.6]);
  }
  const qk = skinColors(SKQ, S.skQ, w.sp.c, w.sp.h), q = w.queen;
  const hat: Hat = nat ? 'santa' : qk.crown ? 'crown' : null; // no Natal a rainha tira a coroa e vira Papai Noel
  const qx = q.i % W, qy = row(q.i) * W, roomy = row(q.i) >= SURF && qx > 2 && qx < W - 3 && w.S.dug[qy + qx - 3] && w.S.dug[qy + qx + 3];
  const qp = place(w, q, { sp, c: qk.c, h: qk.h, queen: true, hat }, now, dt, roomy ? 1 : 0.7); // encolhe a barriga pra passar nos túneis
  drawSpr(c, qp.spr, qp.x, qp.y, qp.f, qp.ang, qp.k);
  // balões por cima de tudo
  for (const [a, x, y] of drawn) bubble(c, a, x - 0.5, y, now);
  bubble(c, q, qp.x - 0.5, qp.y - lift(qp.spr, qp.k) - 1.2, now);
}
