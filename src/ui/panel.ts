// Abas Fundo · Espécie · Skins, com miniaturas desenhadas de verdade.
import { W, SURF } from '../sim/world';
import { BGS, CATS } from '../data/backgrounds';
import { SPECIES, unlocked, type SpeciesId } from '../data/species';
import { TREATS } from '../data/treats';
import { SKW, SKQ } from '../data/skins';
import { drawBg } from '../render/backgrounds';
import { ant, queen } from '../render/sprites';
import { PX } from '../render/hires';
import type { App } from './app';
import { ask } from './dialog';
import { ACHIEVEMENTS } from '../data/achievements';
import { inSeason } from '../sim/natal';

const paint = (cnv: HTMLCanvasElement | null, draw: (c: CanvasRenderingContext2D) => void) => {
  const c = cnv!.getContext('2d')!;
  if (cnv!.width <= 16 && !cnv!.dataset.hi) { cnv!.dataset.hi = '1'; cnv!.width *= PX; cnv!.height *= PX; } // miniatura de formiga: em alta resolução
  if (cnv!.width !== W) c.setTransform(PX, 0, 0, PX, 0, 0);
  c.imageSmoothingEnabled = false; draw(c);
};

export function initPanel(app: App, pane: HTMLElement, tabs: NodeListOf<HTMLButtonElement>) {
  let tab = 'bg', cat = 'Todos';

  function render() {
    const S = app.w.S, sp = app.w.sp;
    if (tab === 'bg') {
      const list = BGS.filter((b) => cat === 'Todos' || b.cat === cat);
      pane.className = 'card';
      const xmas = inSeason(app.w.life.clock()); // o clima de Natal só existe de 1/12 a 6/1
      pane.innerHTML = `<label class="toggle"><input type="checkbox" id="daynight" ${S.dayNight ? 'checked' : ''}> Céu segue o relógio (dia e noite)</label>
        ${xmas ? `<label class="toggle"><input type="checkbox" id="natal" ${S.natal !== false ? 'checked' : ''}> Clima de Natal (neve, gorros, luzinhas e panetone)</label>` : ''}
        <div class="chips">${CATS.map((c) => `<button aria-pressed="${c === cat}" data-c="${c}">${c}</button>`).join('')}</div>
        <div class="grid">${list.map((b) => `<button class="opt" aria-pressed="${S.bg === b.id}" data-b="${b.id}"><canvas width="${W}" height="${SURF}"></canvas><b>${b.name}</b><span>${b.cat}</span></button>`).join('')}</div>`;
      pane.querySelectorAll<HTMLButtonElement>('.opt').forEach((o, k) => {
        paint(o.querySelector('canvas'), (c) => drawBg(c, list[k]));
        o.onclick = () => { app.w.S.bg = o.dataset.b!; render(); app.save(); };
      });
      const nt = pane.querySelector<HTMLInputElement>('#natal');
      if (nt) nt.onchange = () => { app.w.S.natal = nt.checked ? undefined : false; app.w.dirty = true; app.refresh(); app.save(); };
      pane.querySelector<HTMLInputElement>('#daynight')!.onchange = (e) => { app.w.S.dayNight = (e.target as HTMLInputElement).checked; app.save(); };
      pane.querySelectorAll<HTMLButtonElement>('.chips button').forEach((b) => (b.onclick = () => { cat = b.dataset.c!; render(); }));
    } else if (tab === 'sp') {
      pane.className = 'card sp';
      const open = (k: string) => S.sp === k || unlocked(k as SpeciesId, S.best);
      pane.innerHTML = `<p class="small" style="margin:0 0 10px">Trocar de espécie começa uma fazenda nova. Espécies novas aparecem conforme sua colônia sobe de nível (seu recorde: nível ${S.best}).</p><div class="grid">${Object.entries(SPECIES).map(([k, s]) => `<button class="opt${open(k) ? '' : ' locked'}" aria-pressed="${S.sp === k}" aria-disabled="${!open(k)}" data-s="${k}"><canvas width="12" height="6"></canvas><div><b>${s.name}</b><span>${s.sub}</span><span>${open(k) ? `Petiscos: ${s.treats.map((t) => TREATS[t].name.toLowerCase()).join(', ')}` : `Libera quando alguma colônia chegar ao nível ${s.unlock}`}</span></div></button>`).join('')}</div>`;
      pane.querySelectorAll<HTMLButtonElement>('.opt').forEach((o) => {
        const id = o.dataset.s as SpeciesId, s = SPECIES[id];
        paint(o.querySelector('canvas'), (c) => ant(c, 6, 4, 1, id, open(id) ? s.c : '#5a4a3c', open(id) ? s.h : '#3a2e24', 0, null, false, id === 'bala' ? 0.85 : 1));
        o.onclick = async () => {
          if (app.w.S.sp === id || !open(id)) return;
          if (!(await ask(`Trocar pra ${s.name} começa uma fazenda nova. A colônia atual será perdida.`, `Trocar pra ${s.name}`))) return;
          app.newFarm(id);
        };
      });
    } else if (tab === 'ach') {
      pane.className = 'card ach';
      const got = ACHIEVEMENTS.filter((a) => S.ach[a.id]).length;
      pane.innerHTML = `<p class="small" style="margin:0 0 10px">${got} de ${ACHIEVEMENTS.length} conquistas. Elas valem pra todas as suas fazendas.</p><div class="grid">${ACHIEVEMENTS.map((a) => `<div class="opt${S.ach[a.id] ? '' : ' locked'}"><div><b>${a.name}</b><span>${a.desc}</span><span>${S.ach[a.id] ? 'Aberta em ' + new Date(S.ach[a.id]).toLocaleDateString('pt-BR') : 'Ainda fechada'}</span></div></div>`).join('')}</div>`;
    } else {
      pane.className = 'card sk';
      pane.innerHTML = `<h3>Operária</h3><div class="grid two">${SKW.map((s) => `<button class="opt" aria-pressed="${S.skW === s.id}" data-w="${s.id}"><canvas width="12" height="6"></canvas><b>${s.name}</b></button>`).join('')}</div>
        <h3 style="margin-top:14px">Rainha</h3><div class="grid two">${SKQ.map((s) => `<button class="opt" aria-pressed="${S.skQ === s.id}" data-q="${s.id}"><canvas width="12" height="6"></canvas><b>${s.name}</b></button>`).join('')}</div>`;
      pane.querySelectorAll<HTMLButtonElement>('[data-w]').forEach((o) => {
        const s = SKW.find((x) => x.id === o.dataset.w)!;
        paint(o.querySelector('canvas'), (c) => ant(c, 6, 4, 1, S.sp as SpeciesId, s.c ?? sp.c, s.h ?? sp.h, 0, null, false, S.sp === 'bala' ? 0.85 : 1));
        o.onclick = () => { app.w.S.skW = s.id; render(); app.save(); };
      });
      pane.querySelectorAll<HTMLButtonElement>('[data-q]').forEach((o) => {
        const s = SKQ.find((x) => x.id === o.dataset.q)!;
        paint(o.querySelector('canvas'), (c) => queen(c, 6, 4, 1, S.sp as SpeciesId, s.c ?? sp.c, s.h ?? sp.h, s.crown, 0.62));
        o.onclick = () => { app.w.S.skQ = s.id; render(); app.save(); };
      });
    }
  }

  tabs.forEach((b) => (b.onclick = () => { tab = b.dataset.t!; tabs.forEach((x) => x.setAttribute('aria-selected', String(x === b))); render(); }));
  return render;
}
