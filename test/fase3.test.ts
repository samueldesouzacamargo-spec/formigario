import { describe, it, expect } from 'vitest';
import { fresh } from '../src/sim/world';
import { createWorld, newFarm, tick } from '../src/sim/index';
import { startBug, startBanquet, startMarch, guardsFor } from '../src/sim/events';
import { exportJSON, importJSON } from '../src/store/save';
import { SPECIES, unlocked } from '../src/data/species';
import { LV } from '../src/data/levels';
import { stepRate } from '../src/audio';

const grown = (seed: number) => { const w = createWorld(fresh(seed)); w.life.clock = () => new Date(2026, 0, 1, 13, 0); for (let k = 0; k < 30 * 600; k++) tick(w, 1 / 30); w.rain = 0; w.wx = { storm: false, plug: 0, flood: 0, plugged: false, flooded: false }; w.bug = null; w.tm.ev = -1e9; return w; }; // sem clima sorteado (nem tempestade de antes ainda tampando a entrada)
const run = (w: ReturnType<typeof grown>, sec: number) => { for (let k = 0; k < sec * 30; k++) tick(w, 1 / 30); };

describe('besouro invasor', () => {
  it('as formigas sobem, mordem e expulsam o besouro', () => {
    const w = grown(21);
    startBug(w);
    expect(w.bug?.state).toBe('vem');
    expect(w.ants.filter((a) => a.task === 'guard').length).toBeGreaterThan(0);
    run(w, 120);
    expect(w.bug).toBeNull();
    expect(w.S.logs.some((l) => /Expulsaram o besouro|desistiu/.test(l[1]))).toBe(true);
    expect(w.life.cheerT).toBeLessThan(120); // vitória anima a colônia
  });

  it('sem ninguém na porta, ele rouba comida da despensa', () => {
    const w = grown(22);
    const fr = w.rooms.find((r) => r.type !== 'lixo' && r.type !== 'rainha' && r.type !== 'crias')!;
    for (let k = 0; k < 30; k++) fr.items.push('folha'); // despensa cheia (comer também gasta)
    startBug(w);
    w.ants.length = 0; w.S.eggs = 0; w.tm.egg = -1e9; // colônia vazia e sem nascimentos: ninguém defende
    run(w, 150);
    expect(w.bug).toBeNull();
    expect(w.S.logs.some((l) => /besouro entrou, comeu/.test(l[1]))).toBe(true);
  });

  it('pede mais guardas quanto maior a colônia', () => {
    const w = grown(23);
    expect(guardsFor(w)).toBeGreaterThanOrEqual(2);
    expect(guardsFor(w)).toBeLessThanOrEqual(5);
  });
});

describe('banquete', () => {
  it('chove a comida natural da espécie, um pedaço atrás do outro', () => {
    const w = grown(24);
    w.falls.length = 0; w.treats.length = 0;
    startBanquet(w);
    expect(w.falls.length).toBeGreaterThanOrEqual(3);
    expect(w.falls.every((f) => w.sp.nat.includes(f.type))).toBe(true);
    expect(new Set(w.falls.map((f) => f.y)).size).toBe(w.falls.length);
    run(w, 25); // folha cai devagar
    expect(w.falls.length).toBe(0);
    expect(w.S.logs.some((l) => /Banquete/.test(l[1]))).toBe(true);
  });
});

describe('espécies destravadas', () => {
  it('saúva e lava-pés vêm abertas; pote-de-mel e bala pedem nível', () => {
    expect(unlocked('sauva', 0) && unlocked('lavape', 0)).toBe(true);
    expect(unlocked('pote', 0) || unlocked('bala', 0)).toBe(false);
    expect(unlocked('pote', SPECIES.pote.unlock)).toBe(true);
    expect(unlocked('bala', SPECIES.bala.unlock)).toBe(true);
  });

  it('subir de nível guarda o recorde, avisa e o recorde passa pra fazenda nova', () => {
    const w = createWorld(fresh(31));
    w.S.pros = LV[SPECIES.pote.unlock];
    tick(w, 1 / 30);
    expect(w.S.best).toBe(SPECIES.pote.unlock);
    expect(w.S.logs.some((l) => /Nova espécie liberada: Pote-de-mel/.test(l[1]))).toBe(true);
    const n = newFarm({ best: w.S.best, sp: 'pote' });
    expect(n.S.best).toBe(SPECIES.pote.unlock);
    expect(n.level).toBe(0);
  });

  it('save antigo sem recorde usa o nível atual', () => {
    const w = createWorld(fresh(32));
    w.S.pros = LV[3] + 1;
    const o = JSON.parse(exportJSON(w));
    delete o.best;
    expect(importJSON(JSON.stringify(o)).best).toBe(3);
  });
});

describe('sons', () => {
  it('passinhos crescem com quem anda, mas têm teto', () => {
    expect(stepRate(0)).toBe(0);
    expect(stepRate(10)).toBeGreaterThan(stepRate(2));
    expect(stepRate(60)).toBe(3);
  });
});

describe('correição (update 2)', () => {
  it('abre no nível 6 e avisa quando a colônia chega lá', () => {
    expect(SPECIES.correicao.unlock).toBe(6);
    expect(unlocked('correicao', 5)).toBe(false);
    expect(unlocked('correicao', 6)).toBe(true);
    const w = createWorld(fresh(61));
    w.S.pros = LV[6];
    tick(w, 1 / 30);
    expect(w.S.logs.some((l) => /Nova espécie liberada: Correição/.test(l[1]))).toBe(true);
  });

  it('a marcha cruza a tela e volta com grilos pra despensa', () => {
    const w = createWorld(fresh(62, { sp: 'correicao' }));
    w.life.clock = () => new Date(2026, 0, 1, 13, 0);
    for (let k = 0; k < 30 * 300; k++) tick(w, 1 / 30);
    const pantry = w.rooms.find((r) => r.type === 'comida')!; // despensa já cavada
    for (const i of pantry.cells) w.S.dug[i] = 1;
    pantry.dugN = pantry.cells.length;
    w.rain = 0; w.wx = { storm: false, plug: 0, flood: 0, plugged: false, flooded: false }; w.bug = null; w.tm.ev = -1e9;
    startMarch(w);
    expect(w.march).not.toBeNull();
    run(w, 40);
    expect(w.march).toBeNull();
    expect(w.S.logs.some((l) => /A marcha voltou: trouxeram 4 grilos/.test(l[1]))).toBe(true);
  });

  it('em enxame, a correição expulsa o besouro mais rápido que a saúva', () => {
    const t = (sp: 'sauva' | 'correicao') => {
      const w = createWorld(fresh(63, { sp }));
      w.life.clock = () => new Date(2026, 0, 1, 13, 0);
      for (let k = 0; k < 30 * 600; k++) tick(w, 1 / 30);
      w.rain = 0; w.wx = { storm: false, plug: 0, flood: 0, plugged: false, flooded: false }; w.tm.ev = -1e9;
      startBug(w);
      let s = 0;
      while (w.bug && w.bug.state !== 'foge' && s < 200) { tick(w, 1 / 30); s += 1 / 30; }
      return s;
    };
    expect(t('correicao')).toBeLessThanOrEqual(t('sauva'));
  });
});
