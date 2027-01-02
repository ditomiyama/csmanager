import type { Quadro } from '../motor/quadro';
import type { Evento, Lado } from '../motor/tipos';
import { passoDoBipe, toquesDe } from './sons';
import { tocar, type Som } from './sintese';

let ctx: AudioContext | null = null, geral: GainNode | null = null, ligado = true, vozes: number[] = [], falaAte = 0;
/** Sons do CS2 vindos do pacote, e os já prontos para tocar. */
let brutos: Record<string, Uint8Array> = {};
const prontos = new Map<string, AudioBuffer>();
function preparar(): void {
  const c = ctx, de = brutos; if (!c) return;
  // Som que o aparelho não conseguir abrir continua com a versão do jogo.
  for (const [n, b] of Object.entries(de)) c.decodeAudioData(b.slice().buffer as ArrayBuffer).then((a) => { if (de === brutos) prontos.set(n, a); }, () => {});
}
export function usarSons(s: Record<string, Uint8Array> | null): void { brutos = s ?? {}; prontos.clear(); preparar(); }
/** O navegador só deixa tocar depois de um toque na tela: prepara o som no primeiro. */
export function prepararSom(): void {
  const acordar = () => {
    if (!ligado) return;
    try {
      if (!ctx) {
        ctx = new AudioContext({ latencyHint: 'interactive' });
        // O compressor segura a soma quando dez pessoas atiram juntas.
        const k = ctx.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 8; k.attack.value = 0.002; k.release.value = 0.12;
        geral = ctx.createGain(); geral.gain.value = 0.6; geral.connect(k).connect(ctx.destination); preparar();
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
function gravado(c: AudioContext, saida: AudioNode, b: AudioBuffer, t: number, vol: number, lado = 0, ritmo = 1): void {
  const f = c.createBufferSource(), g = c.createGain(); f.buffer = b; f.playbackRate.value = ritmo; g.gain.value = vol; f.connect(g);
  if (lado && 'createStereoPanner' in c) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, lado)); g.connect(p).connect(saida); } else g.connect(saida);
  f.start(t);
}
/** O locutor do CS2. Uma frase espera a outra acabar. Devolve se falou. */
function falar(voz: string): boolean {
  const b = prontos.get(voz); if (!b || !ctx || !geral) return false;
  if (!ligado || ctx.state !== 'running') return true;
  const t = Math.max(ctx.currentTime, falaAte); if (t - ctx.currentTime > 4) return true;
  falaAte = t + b.duration + 0.15; gravado(ctx, geral, b, t, 1.3); return true;
}
function soar(som: Som, vol: number, lado = 0, real: string = som): void {
  if (!ligado || !ctx || !geral || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  vozes = vozes.filter((x) => x > t);
  // Celular fraco: no máximo 16 sons ao mesmo tempo.
  if (vozes.length >= 16) return;
  vozes.push(t + 0.3);
  const b = prontos.get(real);
  if (b) {
    gravado(ctx, geral, b, t, vol, lado, real.startsWith('arma-') ? 0.97 + Math.random() * 0.06 : 1);
    // O toque curto de abate ou baixa continua, baixinho: é ele que diz de que lado foi.
    if (som === 'abate' || som === 'cabeca' || som === 'baixa') tocar(ctx, geral, som, t, vol * 0.35);
    return;
  }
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
      // Com o locutor, os bipes e a musiquinha feitos por código não tocam por cima.
      if (s.voz && falar(s.voz) && !prontos.has(s.real ?? s.som)) continue;
      const dx = s.em && !semLado ? s.em[0] - ouvido.x : 0, d = s.em ? Math.hypot(dx, s.em[1] - ouvido.y) * (semLado ? 0 : 1) + (semLado ? 14 : 0) : 0;
      soar(s.som, s.vol / (1 + (d / 28) ** 2), s.em && !semLado ? dx / 45 : 0, s.real);
    }
    if (q.c4.plantada && q.resta > 0 && !mudo) { if (q.t >= bipe || salto) { soar('bipe', 0.5); bipe = q.t + passoDoBipe(q.resta) * 20 * Math.max(1, vel / 2); } } else bipe = 0;
  };
}
