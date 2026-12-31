import type { EstadoPartida } from '../motor/partida';
import type { Atributos, Funcao, Lado } from '../motor/tipos';

export type Treino = 'mira' | 'tatica' | 'utilitario' | 'entrosamento' | 'mapa' | 'descanso';
export interface LinhaHist { temporada: number; clube: string; mapas: number; kills: number; mortes: number; somaRating: number }
export interface Pessoa {
  id: string; nick: string; funcao: Funcao; atrib: Atributos;
  /** Atributos vindos dos dados diários; ausente em jogador inventado. */
  base?: Atributos;
  /** Não há idade na base de dados: é sempre estimada pelo jogo. */
  idade: number; potencial: number;
  salario: number; /** Última temporada do contrato. */ contrato: number;
  cansaco: number; moral: number; clube: string | null;
  emprestimo?: { dono: string; volta: number; salario: number; contrato: number };
  hist: LinhaHist[];
}
export interface Clube {
  id: string; nome: string; cores: [string, string]; brasil: boolean; pontos: number; caixa: number; patrocinio: number;
  /** Titulares primeiro; do sexto em diante é banco. */
  elenco: string[]; entrosamento: number; moral: number; divisao: 0 | 1 | 2; titulos: number;
  /** Só os mapas em que o nível mudou; o resto sai de `dominio` em veto.ts. */
  dominio?: Record<string, number>;
}
export interface Jogo { a: string; b: string; md: 1 | 3 | 5; mapas?: [number, number]; placares?: [number, number][] }
export interface Linha { id: string; v: number; d: number; saldo: number; contra: string[] }
export type Fase = 'liga' | 'suico' | 'oitavas' | 'quartas' | 'semi' | 'final' | 'fim';
export interface Evento {
  id: string; nome: string; tipo: 'liga' | 'suico' | 'mata'; nivel: 1 | 2 | 3 | 4; fase: Fase; rodada: number;
  tabela: Linha[]; /** Quem ainda está vivo no mata-mata, na ordem da chave. */ chave: string[]; premio: number; campeao: string | null; jogos: Jogo[];
}
export type FeitoVeto = { quem: 0 | 1; mapa: string } & ({ acao: 'tira' | 'escolhe' } | { acao: 'lado'; lado: Lado });
export interface Veto { /** Minha vez na ordem: 0 começa. */ eu: 0 | 1; mapas: string[]; feitos: FeitoVeto[] }
export interface Serie { veto?: Veto; evento: string; rival: string; md: 1 | 3 | 5; mapas: [number, number]; placares: [number, number][]; partida: EstadoPartida | null }
export interface Noticia { temporada: number; semana: number; tipo: 'jogo' | 'mercado' | 'clube' | 'titulo' | 'mundo'; texto: string }
export interface Proposta { id: number; pessoa: string; de: string; valor: number; ate: number }
export interface Carreira {
  versao: 1; semente: number; passoRng: number; criadaEm: string; modo: 'vivo' | 'congelado'; dadosDe: string;
  temporada: number; semana: number; /** Rodada dentro da semana. */ passo: number;
  meu: string; clubes: Record<string, Clube>; pessoas: Record<string, Pessoa>; eventos: Evento[]; serie: Serie | null;
  treino: Treino; /** Mapa do treino de mapa. */ treinoMapa?: string; diretoria: { confianca: number; metaPosicao: number; demitido: boolean }; estrutura: { treino: number; base: number; olheiros: number };
  prospectos: string[]; noticias: Noticia[]; propostas: Proposta[]; convites: string[]; proximoId: number;
  /** Recusas recentes: jogador -> semana absoluta em que volta a conversar. */ esfriou: Record<string, number>;
  trofeus: { temporada: number; nome: string; clube: string }[]; campeoes: { temporada: number; nome: string; clube: string }[];
  extrato: { semana: number; texto: string; valor: number }[];
  recordes: { maiorVitoria?: { rival: string; placar: string; temporada: number }; melhorRating?: { nick: string; rating: number; temporada: number }; melhorPosicao: number; maiorVenda?: { nick: string; valor: number } };
  resumoTemporada: { temporada: number; posicao: number; vitorias: number; derrotas: number; trofeus: number }[]; placarTemporada: [number, number];
}
export const SEMANAS = 26;
