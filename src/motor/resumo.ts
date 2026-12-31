import type { RoundPreparado } from './partida';
import { NOMES, armado, nomeDoPlano } from './partida';
import type { Evento, Lado, ResultadoRound } from './tipos';

export interface Resumo { titulo: string; porque: string; destaque: string; conselho: string; /** Quem mais pesou no round: 0 a 4 TR, 5 a 9 CT. */ melhor: number }

/** Explica o round com fatos que aconteceram nele. */
export function resumir(meu: Lado, prep: RoundPreparado, r: ResultadoRound, ev: Evento[], nicks: string[]): Resumo {
  const venci = r.vencedor === meu, ct = prep.entrada.planoCT.tatica;
  const minha = (i: number) => (i < 5) === (meu === 'TR');
  const abre = ev.find((e) => e.tipo === 'kill' && e.abertura);
  const abri = abre?.tipo === 'kill' ? minha(abre.de) : null;
  const eu: 0 | 1 = 0, meuForte = armado(prep.compras[eu].mochilas), delesForte = armado(prep.compras[1].mochilas);
  const fim = {
    eliminacao: venci ? 'Eliminamos o time deles' : 'Perdemos os cinco jogadores',
    bomba: venci ? 'A C4 explodiu' : 'Não conseguimos desarmar a C4',
    desarme: venci ? 'Desarmamos a C4' : 'Eles desarmaram a nossa C4',
    tempo: venci ? 'O tempo deles acabou' : 'O nosso tempo acabou sem plante',
  }[r.motivo];
  const causas: string[] = [];
  // Só entram motivos que explicam o resultado, nunca os que o contradizem.
  if (meuForte !== delesForte && meuForte === venci) causas.push(meuForte ? 'tínhamos armas melhores' : 'eles tinham armas melhores');
  if (abri !== null && abri === venci) causas.push(abri ? 'abrimos o round na frente' : 'eles abriram o round na frente');
  if (r.plantou) causas.push(`o plante saiu no ${r.plantou}`);
  const trades = ev.filter((e) => e.tipo === 'kill' && e.trade);
  const nossas = trades.filter((e) => e.tipo === 'kill' && minha(e.de)).length, delas = trades.length - nossas;
  if (Math.abs(nossas - delas) >= 2 && nossas > delas === venci) causas.push(nossas > delas ? 'trocamos bem as nossas mortes' : 'as nossas mortes ficaram sem troco');
  const melhor = r.estat.map((e, i) => ({ e, i, n: e.kills * 100 + e.dano + (e.desarmou || e.plantou ? 40 : 0) })).sort((a, b) => b.n - a.n)[0]!;
  const m = melhor.e;
  const destaque = `${nicks[melhor.i]}: ${m.kills} ${m.kills === 1 ? 'kill' : 'kills'}, ${m.dano} de dano${m.desarmou ? ' e o desarme' : m.plantou ? ' e o plante' : ''}`;
  const cegos = ev.filter((e) => e.tipo === 'cegou' && !minha(e.em) && minha(e.de)).length;
  let conselho: string;
  if (!meuForte && !venci && prep.decisoes[0].compra !== 'full' && prep.decisoes[0].compra !== 'eco') conselho = 'Com pouco dinheiro, vale fazer eco e voltar com o time todo armado.';
  else if (meu === 'TR' && !venci && !r.plantou) conselho = cegos < 2 ? 'Entramos com pouco utilitário. Um execute com smokes e flashes ajudaria.' : `${NOMES[ct]} segurou bem. Tente o outro bomb ou um fake.`;
  else if (meu === 'TR' && !venci) conselho = 'Plantamos, mas perdemos o pós-plant. O retake deles funcionou.';
  else if (meu === 'CT' && !venci) conselho = r.bombAlvo === 'A' ? 'Eles foram para o A. Reforçar com 3-1-1 no A é uma resposta.' : 'Eles foram para o B. Reforçar com 3-1-1 no B é uma resposta.';
  else conselho = `${nomeDoPlano(meu === 'TR' ? prep.entrada.planoTR : prep.entrada.planoCT)} funcionou. Repetir demais facilita a leitura deles.`;
  return { titulo: venci ? 'Round nosso' : 'Round deles', porque: causas.length ? `${fim}: ${causas.join(', ')}.` : `${fim}.`, destaque, conselho, melhor: melhor.i };
}
