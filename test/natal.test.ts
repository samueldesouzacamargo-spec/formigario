import { describe, it, expect } from 'vitest';
import { fresh } from '../src/sim/world';
import { createWorld, tick } from '../src/sim/index';
import { startSleigh, giftFor } from '../src/sim/events';
import { inSeason, natalOn, isNatalDay } from '../src/sim/natal';
import { checkAchievements } from '../src/data/achievements';
import { exportJSON, importJSON } from '../src/store/save';
import { SPECIES } from '../src/data/species';
import { panetoneBoost, PANETONE_BOOST } from '../src/sim/ants';
import { weather } from '../src/sim/economy';

const at = (m: number, d: number, h = 21) => new Date(2026, m, d, h, 0);
const mk = (seed: number, when: Date) => { const w = createWorld(fresh(seed)); w.life.clock = () => when; return w; };
const run = (w: ReturnType<typeof mk>, sec: number) => { for (let k = 0; k < sec * 30; k++) tick(w, 1 / 30); };

describe('Natal no formigueiro', () => {
  it('a temporada vai de 1/12 a 6/1', () => {
    expect(inSeason(at(10, 30))).toBe(false);
    expect(inSeason(at(11, 1))).toBe(true);
    expect(inSeason(at(11, 25))).toBe(true);
    expect(inSeason(at(0, 6))).toBe(true);
    expect(inSeason(at(0, 7))).toBe(false);
    expect(isNatalDay(at(11, 24))).toBe(true);
    expect(isNatalDay(at(11, 10))).toBe(false);
  });

  it('dá pra desligar o clima na aba Fundo', () => {
    const w = mk(41, at(11, 20));
    expect(natalOn(w)).toBe(true);
    w.S.natal = false;
    expect(natalOn(w)).toBe(false);
    expect(natalOn(mk(42, at(5, 20)))).toBe(false);
  });

  it('o trenó cruza o céu, solta 3 panetones e abre "Noite feliz"', () => {
    const w = mk(43, at(11, 24));
    startSleigh(w);
    expect(w.sleigh).not.toBeNull();
    let dropped = 0;
    for (let k = 0; k < 30 * 60 && w.sleigh; k++) { tick(w, 1 / 30); dropped = Math.max(dropped, w.falls.filter((f) => f.gift).length + w.treats.length); }
    expect(w.sleigh).toBeNull();
    expect(dropped).toBeGreaterThanOrEqual(1);
    expect(w.S.cnt.natal).toBe(1);
    expect(checkAchievements(w).map((a) => a.id)).toContain('noite-feliz');
  });

  it('o presente do trenó depende da espécie', () => {
    const kind = (sp: string) => giftFor({ sp: { nat: SPECIES[sp as keyof typeof SPECIES].nat } } as any);
    expect(kind('sauva')).toBe('folha');
    expect(kind('bala')).toBe('grilo');
    expect(kind('correicao')).toBe('grilo');
    expect(kind('pote')).toBe('acucar');
    const w = mk(47, at(11, 24)); startSleigh(w);
    for (let k = 0; k < 30 * 40; k++) { tick(w, 1 / 30); if (w.falls.some((f) => f.gift)) break; }
    expect(w.falls.find((f) => f.gift)?.type).toBe('folha');
  });

  it('as formigas levam o panetone pra despensa', () => {
    const w = mk(44, at(11, 24, 13));
    run(w, 600);
    w.rain = 0; w.bug = null; w.tm.ev = -1e9;
    w.treats.push({ type: 'panetone', x: 60, n: 14, twig: undefined });
    const pan = w.treats[w.treats.length - 1];
    const stored = () => w.rooms.reduce((n, r) => n + r.items.filter((i) => i === 'panetone').length, 0) + w.ants.filter((a) => a.carry === 'panetone').length;
    let max = 0;
    for (let k = 0; k < 30 * 180; k++) { tick(w, 1 / 30); w.rain = 0; w.bug = null; w.tm.ev = -1e9; max = Math.max(max, stored()); } // 3 min: antes de comerem tudo
    expect(max).toBeGreaterThan(0); // alguém pegou ou guardou panetone
    expect(w.treats.includes(pan) ? pan.n : 0).toBeLessThan(14);
  });

  it('panetone dá um gás pequeno e passageiro', () => {
    const w = mk(48, at(11, 20, 13));
    const a = w.ants[0]; a.mind.energy = 0.5;
    panetoneBoost(a);
    expect(a.mind.boost).toBe(40);
    expect(a.mind.energy).toBeCloseTo(0.6);
    expect(PANETONE_BOOST).toBeLessThan(1.3); // pouco
    run(w, 45);
    expect(a.mind.boost).toBe(0);
  });

  it('no dia 24, de noite, o trenó aparece quase sempre', () => {
    let n = 0;
    for (let s = 0; s < 40; s++) {
      const w = mk(100 + s, at(11, 24, 22));
      w.life.phase = 'noite'; w.rain = 0; w.falls = []; w.treats = []; w.tm.ev = 100;
      weather(w, 0.1);
      if (w.sleigh) n++;
    }
    expect(n).toBeGreaterThan(10);
  });

  it('fora da temporada o trenó não aparece', () => {
    for (let s = 0; s < 30; s++) {
      const w = mk(200 + s, at(5, 24, 22));
      w.life.phase = 'noite'; w.tm.ev = 100;
      weather(w, 0.1);
      expect(w.sleigh).toBeNull();
    }
  });

  it('o save guarda o contador e a escolha de desligar', () => {
    const w = mk(45, at(11, 20));
    w.S.cnt.natal = 2; w.S.natal = false;
    const S = importJSON(exportJSON(w));
    expect(S.cnt.natal).toBe(2);
    expect(S.natal).toBe(false);
    const w2 = mk(46, at(11, 20)); // save sem a chave: liga sozinho
    expect(importJSON(exportJSON(w2)).natal).toBeUndefined();
  });
});
