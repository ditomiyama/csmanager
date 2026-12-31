import { Rng } from './rng';
import type { Bomb } from './mapa';
import type { EntradaRound } from './round';
import {
  ARMAS, regras, type ArmaId, type Atributos, type Combatente, type Funcao, type Granada, type Lado, type Plano,
  type ResultadoRound, type TaticaCT, type TaticaTR,
} from './tipos';

export type Compra = 'eco' | 'half' | 'force' | 'full' | 'duplaAwp';
export interface Jogador { id: string; nick: string; funcao: Funcao; atrib: Atributos }
export interface TimePartida { id: string; nome: string; cor: string; jogadores: Jogador[] }
export interface Mochila { arma: ArmaId; colete: number; capacete: boolean; kit: boolean; granadas: Granada[] }
export interface EstatPartida {
  kills: number; mortes: number; assists: number; dano: number; hs: number; aberturas: number;
  abertasContra: number; kast: number; rounds: number; multi: number;
}
export interface RoundJogado {
  n: number; ladoMeu: Lado; venci: boolean; motivo: ResultadoRound['motivo']; taticas: [string, string];
  /** Tática desenhada que usei, para voltar a ela no round seguinte. */ minha?: string;
  compras: [Compra, Compra]; bomb: Bomb; plantou: Bomb | null; armado: boolean;
}
/** Tudo que é preciso para continuar uma partida. Só dados simples: vai direto para o save. */
export interface EstadoPartida {
  versao: 1; mapa: string; semente: number; round: number; placar: [number, number]; ladoInicial: Lado;
  times: [TimePartida, TimePartida]; dinheiro: [number[], number[]]; mochilas: [Mochila[], Mochila[]];
  derrotas: [number, number]; moral: [number, number]; pausas: [number, number];
  estat: Record<string, EstatPartida>; historico: RoundJogado[]; vencedor: 0 | 1 | null;
}
export interface Decisao<T extends TaticaTR | TaticaCT = TaticaTR | TaticaCT> {
  plano: Plano<T>; compra: Compra;
  /** Arma escolhida à mão por jogador; quem não puder pagar recebe de um companheiro. */
  armas?: (ArmaId | null)[];
  funcoes?: (Funcao | null)[];
}

const R = regras.partida, E = regras.economia, Q = regras.equipamento;
const outro = (l: Lado): Lado => (l === 'TR' ? 'CT' : 'TR');
const pistola = (l: Lado): ArmaId => (l === 'TR' ? 'glock' : 'usp');
/** Com o bônus de derrota do round, dá para rifle e colete no próximo. */
const RESERVA_ECO = 1800;
const vazia = (l: Lado): Mochila => ({ arma: pistola(l), colete: 0, capacete: false, kit: false, granadas: [] });

export function novaPartida(mapa: string, meu: TimePartida, rival: TimePartida, semente: number, ladoInicial: Lado): EstadoPartida {
  const estat: EstadoPartida['estat'] = {};
  for (const j of [...meu.jogadores, ...rival.jogadores])
    estat[j.id] = { kills: 0, mortes: 0, assists: 0, dano: 0, hs: 0, aberturas: 0, abertasContra: 0, kast: 0, rounds: 0, multi: 0 };
  const s = (l: Lado) => Array.from({ length: 5 }, () => vazia(l));
  return {
    versao: 1, mapa, semente, round: 1, placar: [0, 0], ladoInicial, times: [meu, rival],
    dinheiro: [new Array(5).fill(E.inicial), new Array(5).fill(E.inicial)], mochilas: [s(ladoInicial), s(outro(ladoInicial))],
    derrotas: [E.derrotasIniciais, E.derrotasIniciais], moral: [50, 50], pausas: [4, 4], estat, historico: [], vencedor: null,
  };
}

const normais = R.roundsPorLado * 2;
/** Lado do time em um round, com as trocas do tempo normal e da prorrogação. */
export function ladoNoRound(p: Pick<EstadoPartida, 'ladoInicial'>, time: 0 | 1, round: number): Lado {
  const metade = round <= normais
    ? Math.floor((round - 1) / R.roundsPorLado)
    : 1 + Math.floor((round - normais - 1) / R.prorrogacaoPorLado) % 2 + Math.floor((round - normais - 1) / (R.prorrogacaoPorLado * 2));
  const meu = metade % 2 === 0 ? p.ladoInicial : outro(p.ladoInicial);
  return time === 0 ? meu : outro(meu);
}
export const lado = (p: EstadoPartida, time: 0 | 1): Lado => ladoNoRound(p, time, p.round);
const primeiroDoLado = (n: number) => (n <= normais ? (n - 1) % R.roundsPorLado === 0 : (n - normais - 1) % R.prorrogacaoPorLado === 0);
export const ehPistola = (n: number) => n <= normais && primeiroDoLado(n);

/** Perder este round encerra o half ou a partida para o time: arma guardada não serviria para nada. */
export function semProximo(p: EstadoPartida, t: 0 | 1): boolean {
  return primeiroDoLado(p.round + 1) || p.placar[t === 0 ? 1 : 0] + 1 >= alvoDaVitoria(p);
}

/** Placar necessário para fechar. Recebe o placar ANTES do round: 15 a 14 ainda é a primeira prorrogação (16). */
export function alvoDaVitoria(p: Pick<EstadoPartida, 'placar'>): number {
  const total = p.placar[0] + p.placar[1];
  if (total < normais) return R.vitoria;
  const ot = Math.floor((total - normais) / (R.prorrogacaoPorLado * 2));
  return R.roundsPorLado + ot * R.prorrogacaoPorLado + R.prorrogacaoPorLado + 1;
}

// ---------- compra ----------
const RIFLE: Record<Lado, ArmaId[]> = { TR: ['ak47', 'galil'], CT: ['m4a1s', 'famas'] };
const valor = (a: ArmaId) => (ARMAS[a].tipo === 'pistola' ? 0 : ARMAS[a].preco);

export interface ResultadoCompra { mochilas: Mochila[]; dinheiro: number[]; gasto: number; drops: { de: number; para: number; arma: ArmaId }[] }

export function comprar(p: EstadoPartida, t: 0 | 1, d: Pick<Decisao, 'compra' | 'armas'>): ResultadoCompra {
  const l = lado(p, t), din = p.dinheiro[t].slice();
  const m = p.mochilas[t].map((x) => ({ ...x, granadas: x.granadas.slice() }));
  const jog = p.times[t].jogadores, drops: ResultadoCompra['drops'] = [], antes = din.reduce((a, b) => a + b, 0);
  const piso = d.compra === 'half' ? 2000 : 0;
  const pode = (i: number, preco: number) => din[i]! - preco >= piso;
  const colete = (i: number, minimo: number) => {
    const x = m[i]!;
    if (x.colete >= 60 && x.capacete) return;
    if (pode(i, Q.coleteCapacete + minimo)) { din[i]! -= Q.coleteCapacete; x.colete = 100; x.capacete = true; }
    else if (x.colete < 60 && pode(i, Q.colete + minimo)) { din[i]! -= Q.colete; x.colete = 100; }
  };
  const precoGranada: Record<Granada, number> = { smoke: Q.smoke, flash: Q.flash, he: Q.he, fogo: l === 'TR' ? Q.molotov : Q.incendiaria };
  const pedido: Granada[] = d.compra === 'force' ? ['flash'] : ['smoke', 'flash', 'fogo', 'flash', 'he'];
  /** Quanto falta para colete, capacete e as granadas deste jogador. */
  const resto = (i: number) => {
    const tem = m[i]!.granadas.slice(); let n = tem.length, custo = m[i]!.colete >= 60 && m[i]!.capacete ? 0 : Q.coleteCapacete;
    for (const g of pedido) { const k = tem.indexOf(g); if (k >= 0) tem.splice(k, 1); else if (n < 4) { n++; custo += precoGranada[g]; } }
    return custo;
  };
  /** Drop: paga quem tem mais sobra depois de garantir a própria arma e o próprio colete. */
  const dropar = (i: number, arma: ArmaId, comGranadas: boolean): boolean => {
    let quem = -1, sobra = -1;
    for (let k = 0; k < 5; k++) {
      if (k === i) continue;
      const x = m[k]!, precisa = (valor(x.arma) >= 1800 ? 0 : ARMAS[RIFLE[l][0]!].preco) + (comGranadas ? resto(k) : x.colete >= 60 && x.capacete ? 0 : Q.coleteCapacete);
      const r = din[k]! - ARMAS[arma].preco - piso - precisa;
      if (r > sobra) { sobra = r; quem = k; }
    }
    if (quem < 0) return false;
    din[quem]! -= ARMAS[arma].preco; m[i]!.arma = arma; drops.push({ de: quem, para: i, arma });
    return true;
  };
  const dar = (i: number, arma: ArmaId): boolean => {
    if (m[i]!.arma === arma) return true;
    const preco = ARMAS[arma].preco;
    if (pode(i, preco)) { din[i]! -= preco; m[i]!.arma = arma; return true; }
    return dropar(i, arma, false);
  };
  // AWP recolhida por outro no round passado: na base, volta para a mão de quem joga com ela.
  const dono = jog.findIndex((j) => j.funcao === 'awp'), leva = m.findIndex((x, i) => x.arma === 'awp' && jog[i]!.funcao !== 'awp');
  if (dono >= 0 && leva >= 0 && m[dono]!.arma !== 'awp' && !d.armas?.[dono] && !d.armas?.[leva]) [m[dono]!.arma, m[leva]!.arma] = ['awp', m[dono]!.arma];
  const maos = new Set<number>();
  d.armas?.forEach((a, i) => { if (a && dar(i, a)) maos.add(i); });

  // Eco guarda o bastante para comprar tudo no round seguinte; só o que passa disso vira colete e P250.
  if (d.compra === 'eco') m.forEach((x, i) => {
    if (maos.has(i) || valor(x.arma) > 0) return;
    if (din[i]! - ARMAS.p250.preco >= RESERVA_ECO && x.arma === pistola(l)) { din[i]! -= ARMAS.p250.preco; x.arma = 'p250'; }
    if (din[i]! - Q.colete >= RESERVA_ECO && x.colete < 60) { din[i]! -= Q.colete; x.colete = 100; }
  });
  else {
    const awpers = jog.map((_, i) => i).sort((a, b) => jog[b]!.atrib.awp - jog[a]!.atrib.awp || a - b);
    const querAwp = new Set(d.compra === 'duplaAwp' ? awpers.slice(0, 2) : d.compra === 'full' ? jog.flatMap((j, i) => (j.funcao === 'awp' ? [i] : [])).slice(0, 1) : []);
    const ordem = [0, 1, 2, 3, 4].sort((a, b) => Number(querAwp.has(b)) - Number(querAwp.has(a)) || din[b]! - din[a]!);
    for (const i of ordem) {
      if (maos.has(i)) { colete(i, 0); continue; }
      const x = m[i]!;
      if (querAwp.has(i) && x.arma !== 'awp' && pode(i, ARMAS.awp.preco + Q.colete)) dar(i, 'awp');
      if (valor(x.arma) < 1500) {
        // O dinheiro não dá para rifle, colete e granadas juntos: quem tem sobra dropa o rifle, e o amigo gasta o dele no resto.
        // Quem dropa guarda antes o próprio colete e as próprias granadas.
        const bom = RIFLE[l][0]!;
        if (!pode(i, ARMAS[bom].preco + resto(i)) && dropar(i, bom, true)) { colete(i, 0); continue; }
        const op: ArmaId[] = [...RIFLE[l], l === 'TR' ? 'mac10' : 'mp9'];
        const escolha = op.find((a) => pode(i, ARMAS[a].preco + (valor(a) > 2000 ? Q.coleteCapacete : Q.colete)));
        if (escolha && valor(escolha) > valor(x.arma)) dar(i, escolha);
        else if (valor(x.arma) === 0) {
          colete(i, 0);
          const pis: ArmaId[] = ['deagle', l === 'TR' ? 'tec9' : 'fiveseven', 'p250'];
          const q = pis.find((a) => ARMAS[a].preco > ARMAS[x.arma].preco && pode(i, ARMAS[a].preco));
          if (q) dar(i, q);
        }
      }
      // Sobrou do round passado com Galil, FAMAS ou SMG: troca pelo rifle bom se houver folga, dele ou de um companheiro.
      const bom = RIFLE[l][0]!;
      if (d.compra !== 'force' && valor(x.arma) >= 1500 && valor(x.arma) < 2700) { if (pode(i, ARMAS[bom].preco + Q.coleteCapacete + 600)) dar(i, bom); else dropar(i, bom, true); }
      colete(i, 0);
    }
    // Quem ficou sem rifle em compra cheia tenta receber um.
    if (d.compra === 'full' || d.compra === 'duplaAwp') for (const i of [0, 1, 2, 3, 4]) if (!maos.has(i) && valor(m[i]!.arma) < 1500) dar(i, RIFLE[l][0]!);
    m.forEach((x, i) => {
      // Três kits bastam para o time; do quarto em diante, só com dinheiro sobrando.
      if (l === 'CT' && !x.kit && valor(x.arma) > 0 && pode(i, Q.kit + (m.filter((y) => y.kit).length >= 3 ? 1500 : 0))) { din[i]! -= Q.kit; x.kit = true; }
      for (const g of pedido) {
        const tem = x.granadas.filter((y) => y === g).length;
        if (x.granadas.length >= 4 || tem >= (g === 'flash' ? 2 : 1) || !pode(i, precoGranada[g])) continue;
        din[i]! -= precoGranada[g]; x.granadas.push(g);
      }
    });
  }
  return { mochilas: m, dinheiro: din, gasto: antes - din.reduce((a, b) => a + b, 0), drops };
}
/** Nível do equipamento de um time: usado na leitura do rival e no resumo. */
export const armado = (m: Mochila[]) => m.filter((x) => valor(x.arma) >= 1800).length >= 4;

export function sugerirCompra(p: EstadoPartida, t: 0 | 1): Compra {
  if (ehPistola(p.round)) return 'full';
  const cheia = comprar(p, t, { compra: 'full' });
  if (armado(cheia.mochilas)) return 'full';
  if (semProximo(p, t)) return 'force';
  const media = p.dinheiro[t].reduce((a, b) => a + b, 0) / 5;
  // Depois de vencer com pouco dinheiro vale investir; depois de perder, juntar.
  return p.derrotas[t] <= 1 && media > 1900 ? 'force' : media > 3300 ? 'half' : 'eco';
}

// ---------- técnicos ----------
export interface Leitura { texto: string; bomb: Bomb | null; forca: number; amostra: number }
/** O que `quem` aprendeu do outro time olhando só os rounds já jogados. */
export function lerRival(p: EstadoPartida, quem: 0 | 1): Leitura {
  const l = lado(p, quem), rival = quem === 0 ? 1 : 0;
  // Só interessa quando o rival ataca: que bomb ele procura?
  const base = p.historico.filter((h) => (quem === 0 ? h.ladoMeu : outro(h.ladoMeu)) === 'CT').slice(-5);
  if (l === 'CT' && base.length >= 2) {
    const a = base.filter((h) => h.bomb === 'A').length, n = base.length, b: Bomb = a * 2 >= n ? 'A' : 'B', k = Math.max(a, n - a);
    return { texto: `Eles atacaram o ${b} em ${k} dos últimos ${n} rounds.`, bomb: k / n > 0.5 ? b : null, forca: k / n, amostra: n };
  }
  const def = p.historico.filter((h) => (quem === 0 ? h.ladoMeu : outro(h.ladoMeu)) === 'TR').slice(-5);
  if (l === 'TR' && def.length >= 2) {
    const cont: Record<string, number> = {};
    for (const h of def) { const q = h.taticas[rival]; cont[q] = (cont[q] ?? 0) + 1; }
    const [tat, k] = Object.entries(cont).sort((x, y) => y[1] - x[1])[0]!;
    const forteA = /A$/.test(tat) && tat !== 'duplaAwp', forteB = /B$/.test(tat);
    const fraco: Bomb | null = forteA ? 'B' : forteB ? 'A' : null;
    return { texto: `Eles usaram ${NOMES[tat] ?? tat} em ${k} dos últimos ${def.length} rounds.`, bomb: fraco, forca: k / def.length, amostra: def.length };
  }
  return { texto: 'Ainda não há rounds suficientes para ler o adversário.', bomb: null, forca: 0, amostra: 0 };
}
export const NOMES: Record<string, string> = {
  default: 'Default', rushA: 'Rush A', rushB: 'Rush B', splitA: 'Split A', splitB: 'Split B', executeA: 'Execute A', executeB: 'Execute B',
  meio: 'Controle de meio', fakeAB: 'Fake A, vai B', fakeBA: 'Fake B, vai A', contato: 'Contato silencioso', pick: 'Jogar por pick',
  '212': '2-1-2', '311A': '3-1-1 no A', '311B': '3-1-1 no B', stackA: 'Stack A', stackB: 'Stack B', avanco: 'Avanço agressivo',
  retake: 'Recuado para retake', duplaAwp: 'Dupla de AWP', antiEco: 'Anti-eco',
};
/** O nome que o técnico deu ou o da tática pronta. */
export const nomeDoPlano = (p: Plano<TaticaTR | TaticaCT>): string => p.desenho?.nome ?? NOMES[p.tatica]!;

/** Técnico automático: o adversário, e também o "Auxiliar decide". */
export function decidir(p: EstadoPartida, t: 0 | 1): Decisao {
  const rng = new Rng(p.semente ^ (p.round * 7919 + t * 104729)), l = lado(p, t), rival = t === 0 ? 1 : 0;
  const compra = sugerirCompra(p, t), minhas = comprar(p, t, { compra }), leitura = lerRival(p, t);
  const lider = Math.max(...p.times[t].jogadores.map((j) => j.atrib.lideranca)) / 99;
  const usaLeitura = leitura.bomb !== null && rng.chance((leitura.forca - 0.35) * (0.5 + lider));
  const forte = armado(minhas.mochilas), rivalPobre = p.dinheiro[rival].reduce((a, b) => a + b, 0) / 5 < 2000 && !ehPistola(p.round);
  const sorteia = <T extends string>(op: [T, number][]): T => {
    let x = rng.num() * op.reduce((a, o) => a + o[1], 0);
    for (const [k, w] of op) if ((x -= w) <= 0) return k;
    return op[0]![0];
  };
  const ult = p.historico.at(-1)?.taticas[t];
  const usos = (k: string) => p.historico.slice(-6).filter((h) => h.taticas[t] === k).length;
  const pesar = <T extends string>(op: [T, number][]) => op.map(([k, w]) => [k, w / (1 + usos(k) * 0.7 + (k === ult ? 0.6 : 0))] as [T, number]);
  let plano: Plano<TaticaTR | TaticaCT>;
  if (l === 'TR') {
    let op: [TaticaTR, number][] = forte
      ? [['default', 3], ['executeA', 2], ['executeB', 2], ['splitA', 2], ['splitB', 2], ['meio', 2], ['fakeAB', 1], ['fakeBA', 1], ['contato', 1], ['pick', 1], ['rushA', 0.7], ['rushB', 0.7]]
      : [['rushA', 3], ['rushB', 3], ['contato', 2], ['splitA', 1], ['splitB', 1], ['pick', 1]];
    if (usaLeitura) op = op.map(([k, w]) => [k, (leitura.bomb === 'A' ? /[^B]A$/ : /[^A]B$|AB$/).test(k) ? w * 3 : w * 0.6]);
    plano = { tatica: sorteia(pesar(op)) };
  } else {
    let op: [TaticaCT, number][] = rivalPobre
      ? [['antiEco', 4], ['212', 2], ['avanco', 1]]
      : forte ? [['212', 3], ['311A', 2], ['311B', 1.5], ['stackA', 0.8], ['stackB', 0.8], ['duplaAwp', 1], ['avanco', 0.3], ['retake', 0.4]] : [['stackA', 2], ['stackB', 2], ['212', 2], ['311A', 1], ['311B', 1]];
    if (usaLeitura) op = leitura.bomb === 'A' ? [['311A', 3], ['stackA', leitura.forca >= 0.8 ? 1.5 : 0.5], ['212', 1]] : [['311B', 3], ['stackB', leitura.forca >= 0.8 ? 1 : 0.4], ['212', 1]];
    plano = { tatica: sorteia(pesar(op)) };
  }
  plano.agressividade = compra === 'eco' || compra === 'force' ? 4 : 3;
  plano.ritmo = 0;
  plano.utilitario = forte ? 2 : 1;
  return { plano, compra };
}

// ---------- round ----------
export interface RoundPreparado { entrada: EntradaRound; compras: [ResultadoCompra, ResultadoCompra]; decisoes: [Decisao, Decisao] }

export function prepararRound(p: EstadoPartida, minha: Decisao, rival: Decisao = decidir(p, 1)): RoundPreparado {
  const decisoes: [Decisao, Decisao] = [minha, rival];
  const compras: [ResultadoCompra, ResultadoCompra] = [comprar(p, 0, minha), comprar(p, 1, rival)];
  const montar = (t: 0 | 1): Combatente[] => p.times[t].jogadores.map((j, i) => {
    // Moral mexe pouco: no máximo 5% para cima ou para baixo.
    const f = 1 + (p.moral[t] - 50) * 0.001, at = { ...j.atrib };
    for (const k of ['mira', 'reflexo', 'clutch', 'comunicacao'] as const) at[k] = Math.max(1, Math.min(99, at[k] * f));
    const x = compras[t].mochilas[i]!;
    return { id: j.id, nick: j.nick, atrib: at, funcao: decisoes[t].funcoes?.[i] ?? j.funcao, ...x, granadas: x.granadas.slice() };
  });
  const tr: 0 | 1 = lado(p, 0) === 'TR' ? 0 : 1, ct: 0 | 1 = tr === 0 ? 1 : 0;
  return {
    decisoes, compras,
    entrada: {
      tr: montar(tr), ct: montar(ct), semente: (p.semente + Math.imul(p.round, 0x9e3779b1)) | 0,
      planoTR: decisoes[tr].plano as Plano<TaticaTR>, planoCT: decisoes[ct].plano as Plano<TaticaCT>,
      tudoOuNada: { TR: semProximo(p, tr), CT: semProximo(p, ct) },
    },
  };
}
/** Estado de cada jogador ao fim do round: quem sobreviveu guarda arma e granadas. */
export interface Sobra { id: string; vivo: boolean; colete: number; granadas: Granada[]; arma: ArmaId; /** Kit que pegou no round. */ kit?: boolean }

export function concluirRound(p: EstadoPartida, prep: RoundPreparado, r: ResultadoRound, sobras: Sobra[]): EstadoPartida {
  const n: EstadoPartida = structuredClone(p);
  const vencedor: 0 | 1 = lado(p, 0) === r.vencedor ? 0 : 1;
  n.placar[vencedor]++;
  const premio = { eliminacao: E.vitoriaEliminacao, bomba: E.vitoriaBomba, tempo: E.vitoriaTempo, desarme: E.vitoriaDesarme }[r.motivo];
  const trMortos = r.estat.filter((e) => e.mortes > 0 && p.times[lado(p, 0) === 'TR' ? 0 : 1].jogadores.some((j) => j.id === e.id)).length;
  for (const t of [0, 1] as const) {
    const l = lado(p, t), ganhou = t === vencedor;
    const derrota = Math.min(E.derrotaMaximo, E.derrotaBase + E.derrotaPasso * p.derrotas[t]);
    n.derrotas[t] = ganhou ? Math.max(0, p.derrotas[t] - 1) : Math.min(4, p.derrotas[t] + 1);
    n.moral[t] = Math.max(10, Math.min(90, p.moral[t] + (ganhou ? 4 : -4) + (50 - p.moral[t]) * 0.04));
    p.times[t].jogadores.forEach((j, i) => {
      const e = r.estat.find((x) => x.id === j.id)!, s = sobras.find((x) => x.id === j.id)!;
      let g = prep.compras[t].dinheiro[i]! + e.recompensa + (e.plantou ? E.bonusPlante : 0) + (e.desarmou ? E.bonusDesarme : 0);
      // Todo CT recebe por TR morto, ganhando ou perdendo o round.
      if (l === 'CT') g += E.ctPorInimigoMorto * trMortos;
      // TR que sobrevive a um round perdido no tempo não recebe o bônus de derrota.
      if (ganhou) g += premio;
      else if (!(l === 'TR' && r.motivo === 'tempo' && s.vivo)) g += derrota + (l === 'TR' && r.plantou ? E.plantouEPerdeu : 0);
      n.dinheiro[t][i] = Math.min(E.maximo, g);
      const m = prep.compras[t].mochilas[i]!;
      n.mochilas[t][i] = s.vivo ? { ...m, kit: s.kit ?? m.kit, arma: s.arma, colete: Math.round(s.colete), capacete: m.capacete && s.colete > 0, granadas: s.granadas.slice() } : vazia(l);
      const a = n.estat[j.id]!;
      a.kills += e.kills; a.mortes += e.mortes; a.assists += e.assists; a.dano += e.dano; a.hs += e.hs; a.rounds++;
      if (e.abertura === 1) a.aberturas++;
      if (e.abertura === -1) a.abertasContra++;
      if (e.kills > 0 || e.assists > 0 || e.sobreviveu || e.trocado) a.kast++;
      if (e.kills >= 2) a.multi++;
    });
  }
  const meu = lado(p, 0), pl = (t: 0 | 1) => prep.decisoes[t].plano.tatica;
  n.historico.push({
    n: p.round, ladoMeu: meu, venci: vencedor === 0, motivo: r.motivo, taticas: [pl(0), pl(1)], compras: [prep.decisoes[0].compra, prep.decisoes[1].compra],
    bomb: r.bombAlvo, plantou: r.plantou, armado: armado(prep.compras[meu === 'TR' ? 0 : 1].mochilas),
    ...(prep.decisoes[0].plano.desenho && { minha: prep.decisoes[0].plano.desenho.id }),
  });
  if (n.placar[vencedor] >= alvoDaVitoria(p)) { n.vencedor = vencedor; return n; }
  n.round++;
  if (primeiroDoLado(n.round)) {
    const ot = n.round > normais;
    for (const t of [0, 1] as const) {
      n.dinheiro[t] = new Array(5).fill(ot ? R.dinheiroProrrogacao : E.inicial);
      n.mochilas[t] = Array.from({ length: 5 }, () => vazia(lado(n, t)));
      n.derrotas[t] = E.derrotasIniciais;
    }
  }
  return n;
}
/** Pausa tática: acalma o time. Devolve o mesmo estado se não houver mais pausas. */
export function pausar(p: EstadoPartida): EstadoPartida {
  if (p.pausas[0] <= 0) return p;
  return { ...p, pausas: [p.pausas[0] - 1, p.pausas[1]], moral: [Math.min(90, Math.max(p.moral[0], 45) + 8), p.moral[1]] };
}
/** Rating próprio do jogo, perto de 1,00 para um desempenho médio. */
export function rating(e: EstatPartida): number {
  if (!e.rounds) return 0;
  const r = e.rounds;
  return Math.max(0, 0.0073 * ((100 * e.kast) / r) + 0.3591 * (e.kills / r) - 0.5329 * (e.mortes / r) + 0.2372 * (2.13 * (e.kills / r) + 0.42 * (e.assists / r) - 0.41) + 0.0032 * (e.dano / r) + 0.1587);
}
