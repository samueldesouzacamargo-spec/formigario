// Sons feitos na hora com WebAudio, sem arquivo nenhum: terra sendo cavada, passinhos,
// chuva e um plim quando a colônia sobe de nível. Tudo baixinho, porque o pet fica ligado o dia todo.
import type { World } from './sim/world';

export interface Sound { setVolume(v: number): void; update(w: World | null, dt: number): void }

/** chance de um passinho por segundo: cresce com quem está andando, com teto pra não virar chiado */
export const stepRate = (walkers: number) => Math.min(3, walkers * 0.12);

export function createSound(vol0: number): Sound {
  let vol = vol0, ctx: AudioContext | null = null, out: GainNode, noise: AudioBuffer;
  let rain: { src: AudioBufferSourceNode; lp: BiquadFilterNode; g: GainNode } | null = null;
  let last = 0, digCool = 0, seenDig = 0, seenChime = 0, seenThump = 0;

  // o navegador só deixa tocar depois de um clique ou tecla
  const boot = () => {
    if (ctx || vol <= 0) return;
    const AC = window.AudioContext ?? (window as any).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    out = ctx.createGain(); out.gain.value = vol; out.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  };
  for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, boot, { passive: true });

  // laço parado (janela escondida, aba oculta) = silêncio, inclusive a chuva
  setInterval(() => { if (ctx && ctx.state === 'running' && performance.now() - last > 800) ctx.suspend().catch(() => {}); }, 500);

  function burst(dur: number, freq: number, q: number, gain: number, type: BiquadFilterType = 'bandpass') {
    if (!ctx) return;
    const t = ctx.currentTime, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noise; src.playbackRate.value = 0.8 + Math.random() * 0.4;
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random() * 0.8, dur + 0.05);
  }
  function note(freq: number, at: number, gain: number) {
    if (!ctx) return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.connect(g).connect(out); o.start(t); o.stop(t + 0.55);
  }
  const dig = () => burst(0.09 + Math.random() * 0.05, 350 + Math.random() * 250, 1.2, 0.5); // terra esfarelando
  const step = () => burst(0.025, 3200 + Math.random() * 1500, 0.8, 0.12, 'highpass'); // tic de patinha
  const thump = () => burst(0.25, 120, 0.7, 0.6, 'lowpass'); // besouro chegando
  const chime = () => { note(784, 0, 0.18); note(1047, 0.12, 0.15); note(1319, 0.24, 0.12); };

  function setRain(level: 0 | 1 | 2) {
    if (!ctx) return;
    if (level && !rain) {
      const src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = noise; src.loop = true; lp.type = 'lowpass'; g.gain.value = 0;
      src.connect(lp).connect(g).connect(out); src.start();
      rain = { src, lp, g };
    }
    if (!rain) return;
    const t = ctx.currentTime;
    rain.lp.frequency.setTargetAtTime(level === 2 ? 2600 : 1100, t, 0.5);
    rain.g.gain.setTargetAtTime(level === 2 ? 0.22 : level ? 0.1 : 0, t, 0.8);
    if (!level && rain.g.gain.value < 0.003) { rain.src.stop(); rain = null; }
  }

  return {
    setVolume(v) { vol = v; if (ctx) out.gain.setTargetAtTime(v, ctx.currentTime, 0.05); else boot(); },
    /** chamado a cada quadro; w = null quando o vidro mostra o aquário */
    update(w, dt) {
      last = performance.now();
      if (!w) { seenDig = seenChime = seenThump = -1; setRain(0); return; }
      if (seenDig < 0) { seenDig = w.fx.dig; seenChime = w.fx.chime; seenThump = w.fx.thump; } // voltando do aquário: não toca o atrasado
      if (!ctx || vol <= 0) { seenDig = w.fx.dig; seenChime = w.fx.chime; seenThump = w.fx.thump; return; }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      digCool -= dt;
      if (w.fx.dig !== seenDig) { if (digCool <= 0) { dig(); digCool = 0.14; } seenDig = w.fx.dig; }
      if (w.fx.chime !== seenChime) { chime(); seenChime = w.fx.chime; }
      if (w.fx.thump !== seenThump) { thump(); seenThump = w.fx.thump; }
      const walkers = w.ants.reduce((n, a) => n + (a.path && a.mind.hold <= 0 && a.wait <= 0 ? 1 : 0), 0);
      if (Math.random() < dt * stepRate(walkers) * w.S.speed) step();
      setRain(w.rain > 0 ? (w.wx.storm ? 2 : 1) : 0);
    },
  };
}
