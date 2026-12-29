import type { TimePartida } from '../motor/partida';
import type { Atual, TimeAtual } from './formato';
import { guardarDados, lerDados } from './save';

const parece = (d: unknown): d is Atual => {
  const a = d as Atual | null;
  return a?.versao === 1 && Array.isArray(a.times) && a.times.length > 1 && a.times.every((t) => t.jogadores?.length === 5);
};
/** Dados do dia; sem internet ou com arquivo ruim, a última cópia boa guardada no aparelho. */
export async function carregarAtual(): Promise<Atual | null> {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}data/atual.json`, { cache: 'no-cache', signal: AbortSignal.timeout(8000) });
    const d: unknown = await r.json();
    if (r.ok && parece(d)) { await guardarDados(d); return d; }
  } catch { /* segue para a cópia guardada */ }
  const g = await lerDados();
  return parece(g) ? g : null;
}
/** Cor de cada time; se forem parecidas, o visitante muda. */
export function paraPartida(meu: TimeAtual, rival: TimeAtual): [TimePartida, TimePartida] {
  const t = (x: TimeAtual, cor = x.cores[0]): TimePartida => ({ id: x.id, nome: x.nome, cor, jogadores: x.jogadores.map(({ id, nick, funcao, atrib }) => ({ id, nick, funcao, atrib })) });
  const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const longe = (a: string, b: string) => { const x = rgb(a), y = rgb(b); return x.reduce((s, v, i) => s + Math.abs(v - y[i]!), 0); };
  const cor = [rival.cores[0], '#ff6b6b', '#5cb3ff', '#f2b134'].find((c) => longe(c, meu.cores[0]) > 190)!;
  return [t(meu), t(rival, cor)];
}
