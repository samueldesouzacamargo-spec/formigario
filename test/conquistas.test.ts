import { describe, it, expect } from 'vitest';
import { fresh } from '../src/sim/world';
import { createWorld, newFarm, tick } from '../src/sim/index';
import { startBanquet } from '../src/sim/events';
import { checkAchievements, ACHIEVEMENTS } from '../src/data/achievements';
import { exportJSON, importJSON } from '../src/store/save';

const mk = (seed: number) => { const w = createWorld(fresh(seed)); w.life.clock = () => new Date(2026, 0, 1, 13, 0); return w; };

describe('conquistas', () => {
  it('abrem uma vez só, com data, e entram no diário', () => {
    const w = mk(31);
    w.level = 1;
    const first = checkAchievements(w);
    expect(first.map((a) => a.id)).toContain('nivel1');
    expect(w.S.ach.nivel1).toBeGreaterThan(0);
    expect(checkAchievements(w).length).toBe(0);
    w.S.focus = 3700; w.tm.ach = 3;
    tick(w, 0.1);
    expect(w.S.logs.some((l) => /Conquista: Companhia!/.test(l[1]))).toBe(true);
  });

  it('banquete conta e abre "Festa!"', () => {
    const w = mk(32);
    startBanquet(w);
    expect(w.S.cnt.banquet).toBe(1);
    expect(checkAchievements(w).map((a) => a.id)).toContain('festa');
  });

  it('sobrevivem a "Nova fazenda" e ao export/import', () => {
    const w = mk(33);
    w.S.cnt.bug = 5; checkAchievements(w);
    const n = newFarm({ ach: w.S.ach, cnt: w.S.cnt });
    expect(n.S.ach.terror).toBeTruthy();
    const back = importJSON(exportJSON(w));
    expect(back.ach.terror).toBe(w.S.ach.terror);
    expect(back.cnt.bug).toBe(5);
  });

  it('save antigo, sem conquistas, ainda carrega', () => {
    const w = mk(34);
    const o = JSON.parse(exportJSON(w)); delete o.ach; delete o.cnt;
    const s = importJSON(JSON.stringify(o));
    expect(s.ach).toEqual({}); expect(s.cnt.bug).toBe(0);
  });

  it('ids são únicos', () => { expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length); });
});
