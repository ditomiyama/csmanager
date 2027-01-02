import type { Quadro } from '../motor/quadro';
import { ARMAS, type ArmaId, type Evento, type Lado } from '../motor/tipos';
import type { Som } from './sintese';

const MUDAS: string[] = ['usp', 'usps', 'm4a1s'];
export const somDaArma = (a: ArmaId): Som => {
  const tipo = ARMAS[a].tipo;
  if (MUDAS.includes(a)) return tipo === 'pistola' ? 'silenciada' : 'rifleMudo';
  return tipo === 'pistola' ? 'pistola' : tipo === 'smg' ? 'smg' : tipo === 'sniper' ? 'sniper' : 'rifle';
};
export interface Toque { som: Som; vol: number; /** Som do CS2, se o pacote trouxer; sem nome, vale o de `som`. */ real?: string; /** Frase do locutor do CS2, só com o pacote. */ voz?: string; /** Lugar no mapa, para o lado e a distância. Sem isto, é aviso e toca no centro. */ em?: [number, number] }

/** O que se ouve entre dois instantes do round. `vel` acelerada corta parte dos tiros, para não virar um chiado. */
export function toquesDe(eventos: Evento[], de: number, ate: number, q: Quadro, meu: Lado, vel: number): Toque[] {
  const r: Toque[] = [], nosso = (i: number) => i >= 0 && (i < 5) === (meu === 'TR');
  let tiros = 0;
  for (const e of eventos) {
    if (e.t <= de || e.t > ate) continue;
    if (e.tipo === 'tiro') { if (tiros++ < (vel >= 4 ? 1 : 3)) r.push({ som: somDaArma(q.b[e.de]!.arma), real: `arma-${q.b[e.de]!.arma}`, vol: 0.55, em: [q.b[e.de]!.x, q.b[e.de]!.y] }); }
    else if (e.tipo === 'detona') r.push({ som: e.granada, vol: 0.8, em: [e.x, e.y] });
    else if (e.tipo === 'kill') r.push({ som: nosso(e.em) ? 'baixa' : e.hs ? 'cabeca' : 'abate', real: e.hs ? 'cabeca' : 'morte', vol: 0.8 });
    else if (e.tipo === 'c4' && (e.acao === 'plantou' || e.acao === 'desarmou' || e.acao === 'explodiu')) r.push({ som: e.acao, vol: 1, ...(e.acao !== 'explodiu' && { voz: `voz-${e.acao}` }) });
    else if (e.tipo === 'fase' && e.texto.startsWith(`igl:${meu}:`)) r.push({ som: 'radio', vol: 0.7 });
    else if (e.tipo === 'fim') r.push({ som: e.vencedor === meu ? 'venceu' : 'perdeu', voz: e.vencedor === 'CT' ? 'voz-ct' : 'voz-tr', vol: 1 });
  }
  return r;
}
/** Segundos entre um bipe da C4 e o próximo: 1 s no começo, 0,15 s no fim. */
export const passoDoBipe = (resta: number) => Math.max(0.15, Math.min(1, resta / 40));
