import type { World } from '../sim/world';
import { SPECIES } from './species';

/** Conquistas valem pra conta toda (sobrevivem a "Nova fazenda", como o recorde de nível). */
export interface Achievement { id: string; name: string; desc: string; test: (w: World) => boolean }

const topUnlock = Math.max(...Object.values(SPECIES).map((s) => s.unlock));

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'nivel1', name: 'Primeiro andar', desc: 'Chegar ao nível 1.', test: (w) => w.level >= 1 },
  { id: 'nivel5', name: 'Dia de trabalho', desc: 'Chegar ao nível 5.', test: (w) => w.level >= 5 },
  { id: 'nivel10', name: 'Veterana', desc: 'Chegar ao nível 10.', test: (w) => w.level >= 10 },
  { id: 'cheio', name: 'Formigueiro cheio', desc: 'Ter 10 formigas vivas na colônia.', test: (w) => w.ants.length >= 10 },
  { id: 'metropole', name: 'Metrópole', desc: 'Ter 30 formigas vivas na colônia.', test: (w) => w.ants.length >= 30 },
  { id: 'guarda', name: 'Guarda da porta', desc: 'Expulsar um besouro invasor.', test: (w) => w.S.cnt.bug >= 1 },
  { id: 'terror', name: 'Terror dos besouros', desc: 'Expulsar 5 besouros invasores.', test: (w) => w.S.cnt.bug >= 5 },
  { id: 'festa', name: 'Festa!', desc: 'Viver um banquete.', test: (w) => w.S.cnt.banquet >= 1 },
  { id: 'tempestade', name: 'Debaixo d\'água', desc: 'Atravessar uma tempestade.', test: (w) => w.S.cnt.storm >= 1 },
  { id: 'coruja', name: 'Coruja', desc: 'Ver a colônia de noite, com o app aberto.', test: (w) => w.S.dayNight && (w.life.phase === 'noite' || w.life.phase === 'madrugada') },
  { id: 'hora', name: 'Companhia', desc: '1 hora de foco com a colônia aberta.', test: (w) => w.S.focus >= 3600 },
  { id: 'dez-horas', name: 'Colega de trabalho', desc: '10 horas de foco com a colônia aberta.', test: (w) => w.S.focus >= 36000 },
  { id: 'noite-feliz', name: 'Noite feliz', desc: 'Ver o trenó passar numa noite de Natal.', test: (w) => w.S.cnt.natal >= 1 },
  { id: 'colecao', name: 'Colecionadora', desc: 'Liberar todas as espécies.', test: (w) => w.S.best >= topUnlock },
];

/** confere as conquistas ainda fechadas; devolve as que acabaram de abrir */
export function checkAchievements(w: World): Achievement[] {
  const got: Achievement[] = [];
  for (const a of ACHIEVEMENTS) if (!w.S.ach[a.id] && a.test(w)) { w.S.ach[a.id] = Date.now(); got.push(a); }
  return got;
}
