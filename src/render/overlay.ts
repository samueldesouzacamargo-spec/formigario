// Etiquetas das câmaras sobre o vidro + compositor do quadro.
import { W, H, SURF, active, type World } from '../sim/world';
import { ROOMS } from '../data/rooms';
import { BGS } from '../data/backgrounds';
import { drawBg } from './backgrounds';
import { drawTerrain } from './terrain';
import { drawLife } from './sprites';
import { drawSkyBack, drawSkyFront, type Rain } from './sky';
import { drawCritters, invader, marchColumn } from './critters';
import { natalOn } from '../sim/natal';
import { PX, upscaleInto } from './hires';
import { snowify, drawSnowGround, drawNatalFront } from './natal';

export function createRenderer(cv: HTMLCanvasElement, tags: HTMLElement) {
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const sky = document.createElement('canvas'); sky.width = W; sky.height = SURF;
  const hills = document.createElement('canvas'); hills.width = W; hills.height = SURF; // só com sol/lua pelo relógio
  const ter = document.createElement('canvas'); ter.width = W; ter.height = H;
  const tctx = ter.getContext('2d')!, img = tctx.createImageData(W, H), openM = new Uint8Array(W * H);
  // versões 4× suavizadas (Scale2x) do céu, dos morros e da terra
  const big = (w: number, h: number) => { const k = document.createElement('canvas'); k.width = w * PX; k.height = h * PX; return k; };
  const skyHi = big(W, SURF), hillsHi = big(W, SURF), terHi = big(W, H);
  let bgId = '', tagKey = '', bg = BGS[0];
  return {
    /** esquece as etiquetas (ao voltar de outro vidro) */
    reset() { tagKey = '-'; tags.innerHTML = ''; },
    frame(w: World, showPlan: boolean, now: number) {
      ctx.setTransform(PX, 0, 0, PX, 0, 0); ctx.imageSmoothingEnabled = false; // mundo em 240×150, vidro com PX× mais pixels
      const b = BGS.find((x) => x.id === w.S.bg) || BGS[0], clock = w.S.dayNight && b.cel[0] === 'sun';
      const nat = natalOn(w);
      if (w.S.bg + clock + nat !== bgId) {
        bgId = w.S.bg + clock + nat; bg = b;
        const c = sky.getContext('2d')!, h = hills.getContext('2d')!;
        c.clearRect(0, 0, W, SURF); h.clearRect(0, 0, W, SURF);
        drawBg(c, bg, clock ? 'back' : 'all'); if (clock) drawBg(h, bg, 'front');
        if (nat) { snowify(clock ? h : c, bg); }
        upscaleInto(c.getImageData(0, 0, W, SURF), skyHi);
        if (clock) upscaleInto(h.getImageData(0, 0, W, SURF), hillsHi);
        w.dirty = true;
      }
      const rain: Rain = w.rain > 0 ? (w.wx.storm ? 2 : 1) : 0, date = new Date();
      if (w.dirty) { drawTerrain(img, w, showPlan, openM); upscaleInto(img, terHi); }
      ctx.drawImage(skyHi, 0, 0, W, SURF);
      drawSkyBack(ctx, clock, rain, now, date);
      if (clock) ctx.drawImage(hillsHi, 0, 0, W, SURF);
      ctx.drawImage(terHi, 0, 0, W, H);
      if (nat) drawSnowGround(ctx, w);
      drawLife(ctx, w, now);
      if (w.bug && w.bug.x >= -6 && w.bug.x < W + 6) { const bx = Math.max(0, Math.min(W - 1, w.bug.x)); invader(ctx, w.bug.x, SURF - 1 - w.S.mound[bx], w.bug.dir, w.bug.step, w.bug.state === 'luta'); }
      if (w.march) marchColumn(ctx, w, now);
      drawSkyFront(ctx, bg, w.S.dayNight, rain, now, date);
      drawCritters(ctx, bg, w.S.mound, w.S.dayNight, w.rain > 0, now);
      if (nat) drawNatalFront(ctx, w, now, rain);
      // etiquetas só mudam quando uma câmara abre ou a planta liga
      const open = w.rooms.filter((r) => showPlan || (r.ph <= w.level && active(r)));
      const key = showPlan + open.map((r) => r.cx).join();
      if (key !== tagKey) {
        tagKey = key;
        tags.innerHTML = open.map((r) => `<span class="tag${active(r) && r.ph <= w.level ? '' : ' plan'}" style="left:${(r.cx / W) * 100}%;top:${((r.cy - r.ry - 1) / H) * 100}%">${ROOMS[r.type][0]}</span>`).join('');
      }
    },
  };
}
