import type { Atributos, Funcao } from '../motor/tipos';

export interface Bruto { kd?: number; adr?: number; kast?: number; kpr?: number; dpr?: number; abertura?: number; clutch?: number; awp?: number; mapas?: number }
export interface JogadorHltv { nick: string; carreira: number | null; recente: number | null; bruto?: Bruto }
export interface ArquivoHltv {
  versao: 1; atualizadoEm: string; ranking: { data: string; fonte: string }; fontes: { carreira: string; recente: string };
  escalaRecente: 'hltv' | 'outra'; times: { nome: string; pontos: number; jogadores: JogadorHltv[] }[];
}
export interface ArquivoValve { versao: 1; data: string; fonte: string; times: { nome: string; pontos: number; jogadores: string[] }[] }

export interface JogadorAtual {
  /** Chave interna. O nome real nunca vai para a tela. */
  id: string; nick: string; funcao: Funcao; funcaoEstimada: boolean; atrib: Atributos;
  rating: number; ratingDe: 'carreira e recente' | 'carreira' | 'recente' | 'força do time';
  /** true enquanto algum atributo não vier de estatística própria. */
  estimado: boolean; medidos: (keyof Atributos)[];
}
export interface TimeAtual {
  id: string; nome: string; pontos: number; posicao: number; brasil: boolean; cores: [string, string];
  fonteElenco: 'Valve' | 'HLTV'; dataElenco: string; jogadores: JogadorAtual[];
  /** Mudança de posição desde o registro anterior, se houver. */
  subiu: number;
}
export interface Atual { versao: 1; data: string; fontes: string[]; times: TimeAtual[] }

export const chave = (s: string) => s.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');
/** Número estável de 32 bits a partir de um texto (FNV-1a). */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}
