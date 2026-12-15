// Temporada de Natal: liga sozinha de 1/12 a 6/1 (pelo relógio da colônia) e dá pra desligar na aba Fundo.
import type { World } from './world';

/** 1/12 até 6/1 (Reis) */
export const inSeason = (d: Date) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);

export const natalOn = (w: World) => w.S.natal !== false && inSeason(w.life.clock());

/** dia 24 ou 25: a noite de Natal de verdade, com trenó quase garantido */
export const isNatalDay = (d: Date) => d.getMonth() === 11 && (d.getDate() === 24 || d.getDate() === 25);
