import { openDB } from 'idb';
import type { EstadoPartida } from '../motor/partida';

/** Formato do save. Ao mudar a estrutura, aumente a versão e acrescente uma migração. */
export const VERSAO_SAVE = 1;
export interface Preferencias { tempoTatica: 0 | 15 | 30; velocidade: 1 | 2 | 4; soMeuTime: boolean }
export const PREFS: Preferencias = { tempoTatica: 0, velocidade: 1, soMeuTime: false };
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
