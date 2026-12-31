import type { Quadro } from '../motor/quadro';
import type { Evento, Lado } from '../motor/tipos';
import { passoDoBipe, toquesDe } from './sons';
import { tocar, type Som } from './sintese';

let ctx: AudioContext | null = null, geral: GainNode | null = null, ligado = true, vozes: number[] = [];
/** O navegador só deixa tocar depois de um toque na tela: prepara o som no primeiro. */
export function prepararSom(): void {
  const acordar = () => {
    if (!ligado) return;
    try {
      if (!ctx) {
        ctx = new AudioContext({ latencyHint: 'interactive' });
        // O compressor segura a soma quando dez pessoas atiram juntas.
        const k = ctx.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 8; k.attack.value = 0.002; k.release.value = 0.12;
        geral = ctx.createGain(); geral.gain.value = 0.6; geral.connect(k).connect(ctx.destination);
      }
      if (ctx.state !== 'running' && !document.hidden) void ctx.resume();
    } catch { ctx = null; } // Aparelho sem áudio: o jogo segue mudo.
  };
  for (const e of ['pointerup', 'keydown', 'click']) addEventListener(e, acordar, { capture: true });
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) void ctx.suspend(); else if (ligado) void ctx.resume(); });
}
export function ligarSom(v: boolean): void {
  ligado = v;
  if (geral && ctx) geral.gain.setTargetAtTime(v ? 0.6 : 0, ctx.currentTime, 0.015);
}
function soar(som: Som, vol: number, lado = 0): void {
  if (!ligado || !ctx || !geral || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  vozes = vozes.filter((x) => x > t);
  // Celular fraco: no máximo 16 sons ao mesmo tempo.
  if (vozes.length >= 16) return;
  vozes.push(t + 0.3);
  tocar(ctx, geral, som, t, vol, lado);
}
/** Acompanha o round: chame a cada imagem com o instante mostrado. */
export function trilha(meu: Lado) {
  let antes = -1, bipe = 0;
  return (eventos: Evento[], q: Quadro, vel: number, ouvido: { x: number; y: number }, mudo: boolean, semLado: boolean) => {
    // Pulou no tempo (replay ou "Pular"): não toca o que ficou no meio.
    const salto = q.t < antes || q.t - antes > 12, de = salto ? q.t - 1 : antes;
    if (q.t === antes) return;
    antes = q.t;
    for (const s of toquesDe(eventos, de, q.t, q, meu, vel)) {
      if (mudo && s.som !== 'venceu' && s.som !== 'perdeu') continue;
      const dx = s.em && !semLado ? s.em[0] - ouvido.x : 0, d = s.em ? Math.hypot(dx, s.em[1] - ouvido.y) * (semLado ? 0 : 1) + (semLado ? 14 : 0) : 0;
      soar(s.som, s.vol / (1 + (d / 28) ** 2), s.em && !semLado ? dx / 45 : 0);
    }
    if (q.c4.plantada && q.resta > 0 && !mudo) { if (q.t >= bipe || salto) { soar('bipe', 0.5); bipe = q.t + passoDoBipe(q.resta) * 20 * Math.max(1, vel / 2); } } else bipe = 0;
  };
}
