import { useEffect, useState } from 'preact/hooks';
import { guardarTaticas, lerTaticas } from '../dados/save';
import { noRelogio } from '../motor/desenho';
import type { Combatente, Desenho, Funcao, Granada, Lado, MinhaTatica, TaticaCT, TaticaTR } from '../motor/tipos';

export const TR: [TaticaTR, string][] = [
  ['default', 'Espalha e escolhe na hora. Sofre contra avanço.'], ['executeA', 'Smokes e entrada no A. Sofre contra stack A.'], ['executeB', 'Smokes e entrada no B. Sofre contra stack B.'],
  ['splitA', 'A por dois lados. Precisa vencer o meio.'], ['splitB', 'B por dois lados. Precisa vencer o meio.'], ['meio', 'Domina o meio e abre o mapa.'],
  ['rushA', 'Chega antes da rotação. Sofre contra stack.'], ['rushB', 'Chega antes da rotação. Sofre contra stack.'], ['fakeAB', 'Barulho no A, entrada no B.'], ['fakeBA', 'Barulho no B, entrada no A.'],
  ['contato', 'Sem granada e em silêncio. Bom contra quem reage a barulho.'], ['pick', 'Procura a primeira kill. Bom contra avanço.'],
];
export const CT: [TaticaCT, string][] = [
  ['212', 'Equilibrada, sem ponto muito forte.'], ['311A', 'Três no A. B fica com um.'], ['311B', 'Três no B. A fica com um.'], ['stackA', 'Aposta no A. O B fica quase aberto.'], ['stackB', 'Aposta no B. O A fica quase aberto.'],
  ['avanco', 'Busca informação e kill cedo. Sofre contra pick.'], ['retake', 'Cede espaço e retoma junto.'], ['duplaAwp', 'Dois snipers no meio. Cara e frágil no rush.'], ['antiEco', 'De longe, sem dar arma de graça.'],
];
export const GRANADAS: [Granada, string][] = [['smoke', 'Smoke'], ['fogo', 'Fogo'], ['he', 'HE'], ['flash', 'Flash']];

export function emPalavras(d: Desenho): string {
  const n = d.granadas.length, com = n ? `${n} ${n === 1 ? 'granada' : 'granadas'}` : 'sem granadas';
  return d.lado === 'CT' ? `Defesa desenhada por você, ${n ? `com ${com}` : com}.` : `${d.finta?.length ? `Barulho no ${d.bomb === 'A' ? 'B' : 'A'} e entrada no ${d.bomb} com ${noRelogio(d.seg)} no relógio` : d.seg === 0 ? `Direto para o ${d.bomb}` : `Entrada no ${d.bomb} com ${noRelogio(d.seg)} no relógio`}, ${n ? `com ${com}` : com}.`;
}

/** As táticas desenhadas neste aparelho. */
export function useTaticas() {
  const [lista, setLista] = useState<MinhaTatica[] | null>(null);
  useEffect(() => { void lerTaticas().catch(() => []).then(setLista); }, []);
  const por = (l: MinhaTatica[]) => { setLista(l); return guardarTaticas(l); };
  return {
    lista, salvar: (t: MinhaTatica) => { const l = lista ?? []; return por(l.some((x) => x.id === t.id) ? l.map((x) => (x.id === t.id ? t : x)) : [...l, t]); },
    apagar: (id: string) => por((lista ?? []).filter((x) => x.id !== id)),
  };
}
export type Taticas = ReturnType<typeof useTaticas>;

/** Sem partida aberta, o desenho usa um time só com as funções. */
export const timeModelo = (lado: Lado): Combatente[] => ([['entry', 'Entry'], ['suporte', 'Suporte'], ['ancora', 'Âncora'], ['igl', 'IGL'], ['awp', 'AWP']] as [Funcao, string][]).map(([funcao, nick], i) => ({
  id: `modelo${i}`, nick, funcao, arma: funcao === 'awp' ? 'awp' : lado === 'TR' ? 'ak47' : 'm4a1s', colete: 100, capacete: true, kit: false, granadas: [],
  atrib: { mira: 60, reflexo: 60, entrada: 60, awp: 60, utilitario: 60, clutch: 60, posicionamento: 60, disciplina: 60, comunicacao: 60, lideranca: 60, consistencia: 60 },
}));
