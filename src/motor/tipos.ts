import regras from './regras.json';
import type { Bomb, Ponto } from './mapa';

export { regras };
export type Lado = 'TR' | 'CT';
export type ArmaId = keyof typeof regras.armas;
export interface Arma {
  nome: string; tipo: string; lado: string; preco: number; recompensa: number; dano: number; pen: number;
  rpm: number; pente: number; recarga: number; vel: number; prec: number; alcance: number; mov: number;
}
export const ARMAS = regras.armas as Record<ArmaId, Arma>;
export type Granada = 'flash' | 'smoke' | 'he' | 'fogo';
export type Funcao = 'entry' | 'awp' | 'lurker' | 'suporte' | 'igl' | 'ancora';

/** Atributos de 1 a 99. */
export interface Atributos {
  mira: number; reflexo: number; entrada: number; awp: number; utilitario: number; clutch: number;
  posicionamento: number; disciplina: number; comunicacao: number; lideranca: number; consistencia: number;
}
export interface Combatente {
  id: string; nick: string; atrib: Atributos; funcao: Funcao;
  arma: ArmaId; colete: number; capacete: boolean; kit: boolean; granadas: Granada[];
}

export type TaticaTR =
  | 'default' | 'rushA' | 'rushB' | 'splitA' | 'splitB' | 'executeA' | 'executeB'
  | 'meio' | 'fakeAB' | 'fakeBA' | 'contato' | 'pick';
export type TaticaCT = '212' | '311A' | '311B' | 'stackA' | 'stackB' | 'avanco' | 'retake' | 'duplaAwp' | 'antiEco';
export interface Ajustes { ritmo: -1 | 0 | 1; agressividade: number; utilitario: 0 | 1 | 2 }
export interface Plano<T> extends Partial<Ajustes> { tatica: T }
/** `vaiA` e `vaiB`: o TR ataca aquele bomb, o CT reforça aquele bomb. */
export type Ordem = 'rotaciona' | 'executa' | 'salva' | 'segura' | 'vaiA' | 'vaiB';

export type FimRound = 'eliminacao' | 'bomba' | 'desarme' | 'tempo';
export type Evento =
  | { t: number; tipo: 'tiro'; de: number; x: number; y: number; acerto: boolean }
  | { t: number; tipo: 'dano'; de: number; em: number; valor: number; regiao: 'cabeca' | 'corpo' | 'perna' | 'he' | 'fogo' | 'c4' }
  | { t: number; tipo: 'kill'; de: number; em: number; arma: string; hs: boolean; cego: boolean; trade: boolean; abertura: boolean; assist: number }
  | { t: number; tipo: 'lanca'; de: number; granada: Granada; alvo: Ponto; chega: number }
  | { t: number; tipo: 'detona'; granada: Granada; x: number; y: number }
  | { t: number; tipo: 'cegou'; em: number; de: number; seg: number }
  | { t: number; tipo: 'c4'; acao: 'plantou' | 'caiu' | 'pegou' | 'desarmou' | 'explodiu'; quem: number }
  | { t: number; tipo: 'pegou'; quem: number; item: ArmaId | Granada | 'kit' }
  | { t: number; tipo: 'fase'; texto: string }
  | { t: number; tipo: 'fim'; vencedor: Lado; motivo: FimRound };

export interface EstatRound {
  id: string; kills: number; mortes: number; assists: number; dano: number; hs: number;
  abertura: -1 | 0 | 1; trocado: boolean; sobreviveu: boolean; plantou: boolean; desarmou: boolean; recompensa: number;
}
export interface ResultadoRound {
  vencedor: Lado; motivo: FimRound; ticks: number; plantou: Bomb | null; bombAlvo: Bomb;
  estat: EstatRound[]; vivos: { TR: number; CT: number };
}
