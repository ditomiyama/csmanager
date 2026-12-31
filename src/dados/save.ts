import { openDB } from 'idb';
import type { Carreira } from '../carreira/tipos';
import type { EstadoPartida } from '../motor/partida';
import { pareceTatica } from '../motor/desenho';
import type { MinhaTatica } from '../motor/tipos';
import { VERSAO_PACOTE, type PacoteCS2 } from './pacote';

/** Formato do save. Ao mudar a estrutura, aumente a versão e acrescente uma migração. */
export const VERSAO_SAVE = 1;
export interface Preferencias { tempoTatica: 0 | 15 | 30; velocidade: 1 | 2 | 4; soMeuTime: boolean; som: boolean; /** Próxima dica da primeira partida; 6 é o fim. */ guia: number; /** Último mapa escolhido na partida avulsa. */ mapa: string }
export const PREFS: Preferencias = { tempoTatica: 0, velocidade: 1, soMeuTime: false, som: true, guia: 0, mapa: '' };
interface Guardado { versao: number; dados: unknown }
type Migracao = (dados: unknown) => unknown;
/** migracoes[n] leva da versão n para a n + 1. */
const migracoes: Record<number, Migracao> = {};

export function abrirSave(g: Guardado): EstadoPartida | null {
  let { versao, dados } = g;
  if (versao > VERSAO_SAVE) return null;
  while (versao < VERSAO_SAVE) { const m = migracoes[versao]; if (!m) return null; dados = m(dados); versao++; }
  return dados as EstadoPartida;
}
const banco = () => openDB('csmanager', 1, { upgrade: (db) => void db.createObjectStore('dados') });

export async function guardarPartida(p: EstadoPartida | null): Promise<void> {
  const db = await banco();
  if (p) await db.put('dados', { versao: VERSAO_SAVE, dados: p } satisfies Guardado, 'partida');
  else await db.delete('dados', 'partida');
}
export async function lerPartida(): Promise<EstadoPartida | null> {
  const g = (await (await banco()).get('dados', 'partida')) as Guardado | undefined;
  return g ? abrirSave(g) : null;
}
export async function guardarPrefs(p: Preferencias): Promise<void> { await (await banco()).put('dados', p, 'prefs'); }
export async function lerPrefs(): Promise<Preferencias> {
  return { ...PREFS, ...((await (await banco()).get('dados', 'prefs')) as Partial<Preferencias> | undefined) };
}
export async function guardarDados(d: unknown): Promise<void> { await (await banco()).put('dados', d, 'atual'); }
export async function lerDados(): Promise<unknown> { return (await banco()).get('dados', 'atual'); }

// ---------- táticas desenhadas ----------
export const VERSAO_TATICAS = 1;
/** Um registro estragado sai da lista em vez de derrubar as outras. */
export const abrirTaticas = (g: unknown): MinhaTatica[] => { const l = (g as Guardado | undefined)?.dados; return (g as Guardado | undefined)?.versao === VERSAO_TATICAS && Array.isArray(l) ? l.filter(pareceTatica) : []; };
export async function guardarTaticas(l: MinhaTatica[]): Promise<void> { await (await banco()).put('dados', { versao: VERSAO_TATICAS, dados: l } satisfies Guardado, 'taticas'); }
export async function lerTaticas(): Promise<MinhaTatica[]> { return abrirTaticas(await (await banco()).get('dados', 'taticas')); }

// ---------- pacote do CS2: só neste aparelho ----------
export async function guardarPacote(p: PacoteCS2 | null): Promise<void> { const db = await banco(); if (p) await db.put('dados', p, 'pacote-cs2'); else await db.delete('dados', 'pacote-cs2'); }
export async function lerPacote(): Promise<PacoteCS2 | null> { const p = (await (await banco()).get('dados', 'pacote-cs2')) as PacoteCS2 | undefined; return p?.versao === VERSAO_PACOTE ? p : null; }

// ---------- carreira: 3 espaços ----------
export const VERSAO_CARREIRA = 1;
export const ESPACOS = [1, 2, 3] as const;
export type Espaco = (typeof ESPACOS)[number];
const migracoesCarreira: Record<number, Migracao> = {};
const pareceCarreira = (d: unknown): d is Carreira => {
  const c = d as Carreira | null;
  return !!c && typeof c === 'object' && typeof c.semente === 'number' && typeof c.temporada === 'number' && typeof c.semana === 'number' && !!c.clubes?.[c.meu] && !!c.pessoas
    && Array.isArray(c.eventos) && Array.isArray(c.noticias) && !!c.diretoria && !!c.estrutura
    && Object.values(c.clubes).every((k) => Array.isArray(k.elenco) && k.elenco.every((id) => !!c.pessoas[id]?.atrib));
};
export function abrirCarreira(g: Guardado): Carreira | null {
  let { versao, dados } = g;
  if (typeof versao !== 'number' || versao > VERSAO_CARREIRA) return null;
  while (versao < VERSAO_CARREIRA) { const m = migracoesCarreira[versao]; if (!m) return null; dados = m(dados); versao++; }
  return pareceCarreira(dados) ? dados : null;
}
export async function guardarCarreira(e: Espaco, c: Carreira | null): Promise<void> {
  const db = await banco();
  if (c) await db.put('dados', { versao: VERSAO_CARREIRA, dados: c } satisfies Guardado, `carreira-${e}`);
  else await db.delete('dados', `carreira-${e}`);
}
/** 'ruim' = há um save, mas não abre; a tela avisa em vez de mostrar o espaço como vazio. */
export async function lerCarreira(e: Espaco): Promise<Carreira | 'ruim' | null> {
  const g = (await (await banco()).get('dados', `carreira-${e}`)) as Guardado | undefined;
  return g ? (abrirCarreira(g) ?? 'ruim') : null;
}
export const exportarCarreira = (c: Carreira) => JSON.stringify({ jogo: 'csmanager', versao: VERSAO_CARREIRA, dados: c });
export function importarCarreira(texto: string): Carreira | null {
  try { const g = JSON.parse(texto) as Guardado & { jogo?: string }; return g?.jogo === 'csmanager' ? abrirCarreira(g) : null; } catch { return null; }
}
