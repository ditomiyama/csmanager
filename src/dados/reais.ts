import type { Carreira } from '../carreira/tipos';
import type { EstadoPartida } from '../motor/partida';
import apelidos from './apelidos.json';
import type { Atual } from './formato';

/** Nomes, logos e fotos reais. Só existem no pacote importado: o site leva apenas os nomes do jogo. */
export interface NomesReais { times: Record<string, string>; jogadores: Record<string, string> }
export interface Credito { autor: string; licenca: string; pagina: string }
export interface Reais extends NomesReais { logos: Record<string, Uint8Array>; fotos: Record<string, Uint8Array>; creditos: Record<string, Credito> }

const doJogo = apelidos as NomesReais;
let atuais: NomesReais | null = null, regra: { re: RegExp; para: Map<string, string> } | null = null;
const urls = { logos: new Map<string, string>(), fotos: new Map<string, string>() };

/** `antigos` são os nomes de um pacote já removido: servem para desfazer o que ficou gravado nos saves. */
export function usarReais(r: Reais | null, antigos: NomesReais | null = null): void {
  for (const m of [urls.logos, urls.fotos]) { for (const u of m.values()) URL.revokeObjectURL(u); m.clear(); }
  atuais = r; regra = null;
  for (const k of ['logos', 'fotos'] as const) for (const [id, b] of Object.entries(r?.[k] ?? {})) urls[k].set(id, URL.createObjectURL(new Blob([b as Uint8Array<ArrayBuffer>], { type: 'image/webp' })));
  const para = new Map<string, string>();
  for (const k of ['times', 'jogadores'] as const) for (const [id, jogo] of Object.entries(doJogo[k])) {
    const certo = atuais?.[k][id] ?? jogo;
    // Só número não entra: dentro de uma notícia, 9100 pode ser dinheiro.
    for (const n of [jogo, antigos?.[k][id], atuais?.[k][id]]) if (n && n !== certo && /\D/.test(n)) para.set(n, certo);
  }
  if (!para.size) return;
  const nomes = [...para.keys()].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  regra = { re: new RegExp(`(?<![\\p{L}\\p{N}])(?:${nomes.join('|')})(?![\\p{L}\\p{N}])`, 'gu'), para };
}
export const temReais = () => atuais !== null;
export const logoReal = (id: string) => urls.logos.get(id);
export const fotoReal = (id: string) => urls.fotos.get(id);
const time = (id: string, nome: string) => (doJogo.times[id] ? (atuais?.times[id] ?? (regra ? doJogo.times[id] : nome)) : nome);
const nick = (id: string, n: string) => (doJogo.jogadores[id] ? (atuais?.jogadores[id] ?? (regra ? doJogo.jogadores[id] : n)) : n);
/** Troca os nomes dentro de um texto já escrito, como uma notícia. */
export const trocarNomes = (t: string) => (regra ? t.replace(regra.re, (n) => regra!.para.get(n)!) : t);

export const nomearAtual = (a: Atual): Atual => (regra ? { ...a, times: a.times.map((t) => ({ ...t, nome: time(t.id, t.nome), jogadores: t.jogadores.map((j) => ({ ...j, nick: nick(j.id, j.nick) })) })) } : a);
export function nomearPartida(p: EstadoPartida): EstadoPartida {
  if (!regra) return p;
  const t = (x: EstadoPartida['times'][0]) => ({ ...x, nome: time(x.id, x.nome), jogadores: x.jogadores.map((j) => ({ ...j, nick: nick(j.id, j.nick) })) });
  return { ...p, times: [t(p.times[0]), t(p.times[1])] };
}
export function nomearCarreira(c: Carreira): Carreira {
  if (!regra) return c;
  const r = c.recordes, cada = <T, >(o: Record<string, T>, f: (x: T) => T) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]));
  return {
    ...c, clubes: cada(c.clubes, (k) => ({ ...k, nome: time(k.id, k.nome) })), pessoas: cada(c.pessoas, (p) => ({ ...p, nick: nick(p.id, p.nick) })),
    noticias: c.noticias.map((n) => ({ ...n, texto: trocarNomes(n.texto) })), extrato: c.extrato.map((n) => ({ ...n, texto: trocarNomes(n.texto) })),
    recordes: { ...r, ...(r.maiorVitoria && { maiorVitoria: { ...r.maiorVitoria, rival: trocarNomes(r.maiorVitoria.rival) } }), ...(r.melhorRating && { melhorRating: { ...r.melhorRating, nick: trocarNomes(r.melhorRating.nick) } }), ...(r.maiorVenda && { maiorVenda: { ...r.maiorVenda, nick: trocarNomes(r.maiorVenda.nick) } }) },
    serie: c.serie && { ...c.serie, partida: c.serie.partida && nomearPartida(c.serie.partida) },
  };
}
