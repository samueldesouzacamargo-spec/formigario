// Coisas que acontecem sozinhas: chuva fraca/tempestade (tampar a entrada ou alagar),
// folhas e galhos caindo, minhoca atravessando a terra, besouro invasor e banquete.
import { W, H, SURF, log, active, type World } from './world';
import { takeCover, dropTreat, rally } from './ants';
import { react, emote } from './life';
import { TREATS, type TreatId } from '../data/treats';

const wake = (w: World) => { w.brain.t = 0; w.brain.lock = 0; w.brain.event = true; };

export function startRain(w: World, storm: boolean) {
  if (storm) w.S.cnt.storm++;
  w.rain = storm ? 90 + Math.random() * 120 : 50 + Math.random() * 90;
  w.wx.storm = storm; w.wx.plugged = false; w.wx.flooded = false;
  log(w, storm ? 'Tempestade chegando! As construtoras correm pra tampar a entrada com terra.' : 'Começou a chover fraquinho. Todo mundo pra dentro do formigueiro.');
  takeCover(w); wake(w);
  react(w, storm ? 'tempestade' : 'chuva');
}

export function startWorm(w: World) {
  const dir = Math.random() < 0.5 ? 1 : -1;
  const y = SURF + 14 + ((Math.random() * (H - SURF - 34)) | 0);
  w.worm = { x: dir > 0 ? -10 : W + 10, y, y0: y, dir, ph: Math.random() * 6, mt: 0, body: [] };
  log(w, 'Uma minhoca está atravessando a terra.');
}

/** quantas formigas de guarda o besouro pede: uma a cada 4, de 2 a 5 */
export const guardsFor = (w: World) => Math.max(2, Math.min(5, Math.ceil(w.ants.length / 4)));
const BUG_HP = 7, BUG_PATIENCE = 22; // mordidas pra expulsar; segundos na porta antes de entrar

export function startBug(w: World) {
  const dir: 1 | -1 = w.ex > W / 2 ? 1 : -1; // vem pelo lado mais longe da entrada
  w.bug = { x: dir > 0 ? -8 : W + 8, dir, hp: BUG_HP, mt: 0, state: 'vem', t: 0, step: 0 };
  log(w, 'Um besouro invasor está vindo direto pra entrada! As corajosas sobem pra defender.');
  rally(w, guardsFor(w)); wake(w);
  react(w, 'besouro');
  w.fx.thump++;
}

/** formigas encostadas no besouro, na superfície ou na boca do ninho */
const fighters = (w: World, x: number) => w.ants.filter((a) => { const ax = a.i % W, ay = (a.i / W) | 0; return Math.abs(ax - x) <= 9 && ay >= SURF - 3 && ay <= SURF + 3; });

function stepBug(w: World, d: number) {
  const b = w.bug;
  if (!b) return;
  if (w.rain > 0 && b.state !== 'foge') { b.state = 'foge'; b.dir = b.x < w.ex ? -1 : 1; log(w, 'A chuva espantou o besouro.'); }
  const move = (spd: number) => { b.mt += d * spd; while (b.mt >= 1) { b.mt--; b.x += b.dir; b.step++; } };
  if (b.state === 'vem') {
    move(5);
    if (Math.abs(b.x - w.ex) <= 5) { b.state = 'luta'; b.t = 0; }
    else if ((b.t += d) > 1) { b.t = 0; rally(w, guardsFor(w)); }
    return;
  }
  if (b.state === 'luta') {
    b.t += d;
    const f = fighters(w, b.x);
    // cada formiga morde; a corajosa morde dobrado e a bala é gigante
    const bite = f.reduce((s, a) => s + (a.mind.trait === 'corajosa' ? 2 : 1), 0) * (w.sp.big ? 1.6 : 1) * (w.sp.swarm ? 1.8 : 1);
    b.hp -= bite * d * 0.5;
    if (Math.random() < d * 2) b.step++; // se debate
    for (const a of f) if (!a.mind.emote && Math.random() < d) emote(a, '!', 1.2);
    if (Math.random() < d / 2) rally(w, guardsFor(w));
    if (b.hp <= 0) {
      const hero = f.find((a) => a.mind.trait === 'corajosa') ?? f[0];
      log(w, hero ? `Expulsaram o besouro! A ${hero.mind.name} mordeu a perna dele e ele saiu correndo.` : 'O besouro desistiu e foi embora.');
      w.S.cnt.bug++; react(w, 'expulsou'); b.state = 'foge'; b.dir = b.dir > 0 ? -1 : 1; w.fx.chime++;
    } else if (b.t > BUG_PATIENCE) {
      let n = 0;
      for (const r of w.rooms) while (n < 3 && r.type !== 'lixo' && r.items.some((x) => x !== 'lixo')) { r.items.splice(r.items.findIndex((x) => x !== 'lixo'), 1); n++; }
      log(w, n ? `Pouca gente na porta: o besouro entrou, comeu ${n} ${n > 1 ? 'porções' : 'porção'} da despensa e foi embora.` : 'O besouro fuçou a entrada, não achou comida e foi embora.');
      react(w, 'roubou'); b.state = 'foge'; b.dir = b.dir > 0 ? -1 : 1; w.fx.thump++;
    }
    return;
  }
  move(9);
  if (b.x < -10 || b.x > W + 10) w.bug = null;
}

/** banquete: chove comida da espécie, uns pedaços espalhados pela superfície */
export function startBanquet(w: World) {
  w.S.cnt.banquet++;
  const n = 3 + ((Math.random() * 2) | 0);
  for (let k = 0; k < n; k++) {
    const t = w.sp.nat[k % w.sp.nat.length];
    dropTreat(w, t, t === 'folha' && k === 0);
    w.falls[w.falls.length - 1].y = -4 - k * 14; // vão caindo um atrás do outro
  }
  log(w, `Banquete! Caíram ${n} pedaços de comida perto do formigueiro. Todo mundo pra fora!`);
  react(w, 'banquete'); wake(w);
}

/** marcha da correição: uma coluna cruza a superfície e volta trazendo grilos pra despensa */
export const MARCH_LEN = 18;
export function startMarch(w: World) {
  const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
  w.march = { x: dir > 0 ? -2 : W + 2, dir, mt: 0, step: 0, len: MARCH_LEN };
  log(w, 'A correição saiu em marcha! Uma coluna inteira cruza a superfície sem parar pra nada.');
  react(w, 'marcha'); wake(w);
}
function stepMarch(w: World, d: number) {
  const m = w.march;
  if (!m) return;
  m.mt += d * 14;
  while (m.mt >= 1) { m.mt--; m.x += m.dir; m.step++; }
  if (w.rain > 0) { log(w, 'A chuva dispersou a marcha. A coluna voltou correndo pro ninho.'); w.march = null; return; }
  if (m.x < -MARCH_LEN * 3 - 2 || m.x > W + MARCH_LEN * 3 + 2) {
    w.march = null;
    const fr = w.rooms.find((r) => r.type === 'comida' && active(r) && r.items.length < r.cells.length * 0.8);
    let n = 0;
    if (fr) for (; n < 4; n++) fr.items.push('grilo');
    log(w, n ? `A marcha voltou: trouxeram ${n} grilos pra despensa.` : 'A marcha voltou, mas não achou onde guardar a comida.');
    w.fx.chime++;
  }
}

/** presente do trenó pela espécie: folhas pra saúva, insetos (grilo) pras carnívoras e onívoras, açúcar pro pote-de-mel */
export const giftFor = (w: World): TreatId => (w.sp.nat.includes('folha') ? 'folha' : w.sp.nat.includes('grilo') ? 'grilo' : w.sp.nat[0]);

/** noite de Natal: um trenó cruza o céu e solta presentes (da espécie) perto do formigueiro */
export const SLEIGH_SPEED = 11; // px/s
export function startSleigh(w: World) {
  const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
  w.sleigh = { x: dir > 0 ? -16 : W + 16, dir, drops: 0, t: 0 };
  log(w, 'Noite de Natal! Um trenó vermelho cruza o céu, com sininhos e tudo.');
  react(w, 'natal'); wake(w);
  w.fx.chime++;
}
function stepSleigh(w: World, d: number) {
  const s = w.sleigh;
  if (!s) return;
  s.t += d; s.x += s.dir * SLEIGH_SPEED * d;
  // solta um panetone a cada ~1/4 do caminho, na altura do trenó
  const prog = s.dir > 0 ? s.x / W : 1 - s.x / W;
  if (s.drops < 3 && prog > 0.2 + s.drops * 0.25 && s.x > 6 && s.x < W - 6) {
    s.drops++;
    const g = giftFor(w);
    w.falls.push({ type: g, x: Math.round(s.x), y: 8, vy: 20, n: TREATS[g].n, twig: false, gift: true });
    if (s.drops === 1) log(w, `O Papai Noel deixou cair um presente com ${g === 'folha' ? 'folhas' : g === 'grilo' ? 'grilos' : 'açúcar'}! Todo mundo pra fora!`);
  }
  if (s.x < -20 || s.x > W + 20) {
    w.sleigh = null; w.S.cnt.natal++; w.fx.chime++;
    log(w, 'O trenó sumiu no escuro. Fica o cheirinho de panetone e as luzinhas piscando.');
    for (const a of w.ants) if (Math.random() < 0.5) emote(a, 'coracao', 3);
    emote(w.queen, 'brilho', 5);
  }
}

function stepStorm(w: World, d: number) {
  const x = w.wx, open = w.S.dug[SURF * W + w.ex] === 1;
  if (w.rain > 0 && x.storm) {
    if (x.plug >= 1 && !x.plugged) { x.plugged = true; log(w, 'Entrada tampada. A água parou de entrar.'); react(w, 'tampou'); }
    if (open && x.plug < 1) x.flood = Math.min(1, x.flood + d * 0.007 * (1 - x.plug));
    else x.flood = Math.max(0, x.flood - d * 0.01); // tampado: a terra vai bebendo a água
    if (x.flood > 0.5 && !x.flooded) {
      x.flooded = true;
      log(w, 'Entrou água antes de tamparem! Umas galerias alagaram e estragou um pouco de comida.');
      react(w, 'alagou');
      for (const r of w.rooms) if (r.type !== 'lixo' && r.items.length) r.items.splice(0, Math.min(2, r.items.length));
    }
  } else {
    x.flood = Math.max(0, x.flood - d * 0.01);
    if (!w.rain && x.plug > 0 && (x.plug = Math.max(0, x.plug - d * 0.04)) === 0) log(w, 'Reabriram a entrada.');
  }
  // vento da tempestade derruba galho de vez em quando
  if (w.rain > 0 && x.storm && Math.random() < d / 60 && w.falls.length + w.treats.length < 3) { dropTreat(w, 'folha', true); log(w, 'O vento derrubou um galho com folhas.'); }
}

function stepFalls(w: World, d: number) {
  for (let k = w.falls.length - 1; k >= 0; k--) {
    const f = w.falls[k], ground = SURF - 1 - w.S.mound[f.x];
    f.y += f.vy * d;
    if (f.y < ground) continue;
    w.falls.splice(k, 1);
    w.treats.push({ type: f.type, x: f.x, n: f.n, twig: f.twig || undefined });
    wake(w);
    react(w, 'petisco', f.x);
  }
}

function stepWorm(w: World, d: number) {
  const m = w.worm;
  if (m) {
    m.mt += d * 2.5;
    while (m.mt >= 1) {
      m.mt--; m.x += m.dir;
      m.y = Math.max(SURF + 5, Math.min(H - 4, Math.round(m.y0 + Math.sin(m.ph + m.x * 0.06) * 5))); // ondula devagar
      if (m.x < 0 || m.x >= W) continue;
      const i = m.y * W + m.x;
      if (w.stone[i]) m.y += m.y > SURF + 20 ? -2 : 2; // contorna pedra
      const c = m.y * W + m.x;
      m.body.unshift(c); if (m.body.length > 9) m.body.pop();
      if (!w.S.dug[c] && !w.stone[c]) w.holes.set(c, 15 + Math.random() * 20);
    }
    if (m.x < -12 || m.x > W + 12) { w.worm = null; log(w, 'A minhoca foi embora. A terra vai se acomodando no rastro dela.'); }
    return;
  }
  // sem minhoca: o rastro vai fechando aos poucos
  for (const [c, t] of w.holes) { const n = t - d; if (n <= 0) w.holes.delete(c); else w.holes.set(c, n); }
}

export function nature(w: World, d: number) {
  stepStorm(w, d);
  stepFalls(w, d);
  stepWorm(w, d);
  stepBug(w, d);
  stepMarch(w, d);
  stepSleigh(w, d);
}
