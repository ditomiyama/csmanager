import { hash } from '../dados/formato';
import type { Lado } from '../motor/tipos';
import { posicaoDe } from './mundo';
import type { Carreira, Clube, Serie, Veto } from './tipos';

// ---------- domínio de mapa ----------
/** Os mapas do campeonato. Não há número por mapa na base de dados: o domínio é estimado pelo jogo. */
const CAMPEONATO = ['de_ancient', 'de_anubis', 'de_cache', 'de_dust2', 'de_inferno', 'de_mirage', 'de_nuke'];
/** Todo time tem a mesma soma, em ordem própria: ninguém nasce melhor em tudo. */
const NIVEIS = [82, 72, 64, 57, 50, 42, 32];
export const MEDIO = 57;
function inicial(clube: string, mapa: string): number {
  if (!CAMPEONATO.includes(mapa)) return MEDIO;
  return NIVEIS[CAMPEONATO.slice().sort((a, b) => hash(`${clube}|${a}`) - hash(`${clube}|${b}`)).indexOf(mapa)]!;
}
export const dominio = (k: Clube, mapa: string): number => k.dominio?.[mapa] ?? inicial(k.id, mapa);
/** Aprende menos quanto mais já sabe. */
export function praticar(k: Clube, mapa: string, parte: number): void { const d = dominio(k, mapa); (k.dominio ??= {})[mapa] = d + (100 - d) * parte; }
/** Sem prática, cada mapa volta aos poucos ao nível de sempre do time. */
export function esquecer(k: Clube): void { for (const m in k.dominio) k.dominio[m]! += (inicial(k.id, m) - k.dominio[m]!) * 0.02; }

// ---------- ordem do veto ----------
export interface Passo { /** 0 é o primeiro a agir. */ quem: 0 | 1; acao: 'tira' | 'escolhe' | 'lado' }
/** A ordem usada nos campeonatos de CS2, com qualquer número de mapas que caiba na série. */
export function ordem(md: Serie['md'], n: number): Passo[] {
  const s: Passo[] = [], tira = (quem: 0 | 1) => s.push({ quem, acao: 'tira' });
  if (md === 1) {
    if (n === 7) for (const q of [0, 0, 1, 1, 1, 0] as const) tira(q); else for (let i = 0; i < n - 1; i++) tira((i % 2) as 0 | 1);
    // Quem não tirou por último escolhe o lado.
    s.push({ quem: s.at(-1)!.quem ? 0 : 1, acao: 'lado' });
    return s;
  }
  const antes = Math.min(2, n - md);
  let q = 0 as 0 | 1;
  const outro = () => { q = q ? 0 : 1; };
  for (let i = 0; i < antes; i++) { tira(q); outro(); }
  for (let i = 0; i < md - 1; i++) { s.push({ quem: q, acao: 'escolhe' }, { quem: q ? 0 : 1, acao: 'lado' }); outro(); }
  // Na melhor de 3, quem escolheu por último abre a segunda rodada de vetos.
  outro();
  for (let i = antes; i < n - md; i++) { tira(q); outro(); }
  return s;
}
/** Há mapas suficientes para a série ter veto? */
export const cabeVeto = (md: number, n: number) => n > 1 && n >= md;
export const pendente = (s: Serie, mapas: string[]) => !s.partida && !s.placares.length && cabeVeto(s.md, mapas.length) && !(s.veto && pronto(s) && s.veto.mapas.length >= s.md);

/** Quem está mais alto no ranking começa. */
export function abrirVeto(c: Carreira, mapas: string[]): void {
  const s = c.serie!;
  if (s.veto && (pronto(s) || s.veto.mapas.join() === mapas.join())) return;
  s.veto = { eu: posicaoDe(c, c.meu) < posicaoDe(c, s.rival) ? 0 : 1, mapas: mapas.slice(), feitos: [] };
  rival(c);
}
export const vez = (s: Serie): Passo | null => (s.veto ? (ordem(s.md, s.veto.mapas.length)[s.veto.feitos.length] ?? null) : null);
export const pronto = (s: Serie) => !!s.veto && !vez(s);
export const minhaVez = (s: Serie) => { const p = vez(s); return !!p && p.quem === s.veto!.eu; };
export const restam = (v: Veto) => v.mapas.filter((m) => !v.feitos.some((f) => f.acao !== 'lado' && f.mapa === m));

export interface MapaDaSerie { mapa: string; /** Quem escolheu; nulo no que sobrou. */ meu: boolean | null; /** Lado em que começo; nulo é decidido na faca. */ lado: Lado | null }
export function mapasDaSerie(s: Serie): MapaDaSerie[] {
  const v = s.veto; if (!v) return [];
  const saida: MapaDaSerie[] = [];
  for (const f of v.feitos) if (f.acao === 'escolhe') saida.push({ mapa: f.mapa, meu: f.quem === v.eu, lado: ladoDe(v, f.mapa) });
  if (pronto(s) || (vez(s)!.acao === 'lado' && restam(v).length === 1 && s.md === 1)) { const m = restam(v)[0]!; saida.push({ mapa: m, meu: null, lado: ladoDe(v, m) }); }
  return saida;
}
function ladoDe(v: Veto, mapa: string): Lado | null {
  const f = v.feitos.find((x) => x.acao === 'lado' && x.mapa === mapa);
  return !f || f.acao !== 'lado' ? null : (f.quem === v.eu) === (f.lado === 'CT') ? 'CT' : 'TR';
}

/** Mapa bom para mim é o que eu domino mais que o rival. Um pouco de incerteza, fixa em cada série. */
function sugestao(c: Carreira, meu: boolean, ruido: number): string {
  const s = c.serie!, v = s.veto!, p = vez(s)!, a = c.clubes[meu ? c.meu : s.rival]!, b = c.clubes[meu ? s.rival : c.meu]!;
  if (p.acao === 'lado') return ruido && hash(`${s.evento}${c.temporada}${c.semana}${c.passo}${s.rival}lado${v.feitos.length}`) % 10 < 3 ? 'TR' : 'CT';
  const nota = (m: string) => dominio(a, m) - dominio(b, m) + ruido * ((hash(`${s.evento}${c.temporada}${c.semana}${c.passo}${s.rival}${m}`) % 201) / 100 - 1);
  const l = restam(v).map((m) => ({ m, n: nota(m) })).sort((x, y) => x.n - y.n);
  return (p.acao === 'tira' ? l[0]! : l.at(-1)!).m;
}
/** Mapa ou lado que o auxiliar indica na minha vez. */
export const indica = (c: Carreira) => sugestao(c, true, 0);
function registrar(s: Serie, x: string): void {
  const v = s.veto!, p = vez(s)!;
  if (p.acao === 'lado') {
    if (x !== 'CT' && x !== 'TR') throw new Error('lado inválido');
    const ult = v.feitos.at(-1);
    v.feitos.push({ quem: p.quem, acao: 'lado', mapa: s.md === 1 ? restam(v)[0]! : ult!.mapa, lado: x });
  } else {
    if (!restam(v).includes(x)) throw new Error('mapa fora do veto');
    v.feitos.push({ quem: p.quem, acao: p.acao, mapa: x });
  }
}
function rival(c: Carreira): void { const s = c.serie!; while (!pronto(s) && !minhaVez(s)) registrar(s, sugestao(c, false, 9)); }
/** Minha jogada, com a resposta do rival até a minha próxima vez. */
export function agirVeto(c: Carreira, x: string): void { if (!minhaVez(c.serie!)) throw new Error('não é a sua vez'); registrar(c.serie!, x); rival(c); }
export function auxiliarVeta(c: Carreira, mapas: string[]): void { abrirVeto(c, mapas); while (!pronto(c.serie!)) agirVeto(c, indica(c)); }
/** Próximo mapa da série já decidido no veto. */
export const proximoDoVeto = (s: Serie): MapaDaSerie | null => (pronto(s) ? (mapasDaSerie(s)[s.placares.length] ?? null) : null);
