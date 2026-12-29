import type { Atributos, Funcao } from '../motor/tipos';
import { hash, type Bruto, type JogadorAtual, type JogadorHltv } from './formato';

export interface Ficha { id: string; funcao: Funcao; ehIgl: boolean; ehAwp: boolean; pontosTime: number; s: JogadorHltv | null }
const media = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const desvio = (v: number[]) => { const m = media(v); return Math.sqrt(media(v.map((x) => (x - m) ** 2))); };
const lim = (v: number) => Math.round(Math.max(1, Math.min(99, v)));

/** Leva o rating recente para a escala do de carreira, usando quem tem os dois. */
export function normalizador(js: JogadorHltv[], mesmaEscala: boolean): (r: number) => number {
  const p = js.filter((j) => j.carreira !== null && j.recente !== null);
  if (mesmaEscala || p.length < 8) return (r) => r;
  const c = p.map((j) => j.carreira!), r = p.map((j) => j.recente!), mc = media(c), mr = media(r);
  const k = Math.min(1.5, desvio(c) / (desvio(r) || 1));
  return (x) => mc + (x - mr) * k;
}

/** 70% recente e 30% carreira; poucos mapas puxam para a média. */
export function ratingFinal(s: JogadorHltv | null, pontos: number, norm: (r: number) => number): Pick<JogadorAtual, 'rating' | 'ratingDe'> {
  const doTime = 0.93 + ((pontos - 1000) / 1000) * 0.13;
  if (!s || (s.carreira === null && s.recente === null)) return { rating: doTime, ratingDe: 'força do time' };
  const r = s.recente === null ? null : norm(s.recente), c = s.carreira;
  const bruto = r !== null && c !== null ? 0.7 * r + 0.3 * c : (r ?? c)!;
  const n = s.bruto?.mapas, peso = n === undefined ? 0.9 : n / (n + 15);
  return { rating: peso * bruto + (1 - peso) * doTime, ratingDe: r !== null && c !== null ? 'carreira e recente' : r !== null ? 'recente' : 'carreira' };
}

/** Atributos de 1 a 99 por percentil dentro da base. */
export function calcular(fichas: Ficha[], mesmaEscala: boolean): Map<string, Pick<JogadorAtual, 'atrib' | 'rating' | 'ratingDe' | 'estimado' | 'medidos'>> {
  const norm = normalizador(fichas.flatMap((f) => (f.s ? [f.s] : [])), mesmaEscala);
  const rs = fichas.map((f) => ratingFinal(f.s, f.pontosTime, norm));
  // O mesmo rating contra adversários mais fortes vale mais.
  const notas = rs.map((r, i) => r.rating + ((fichas[i]!.pontosTime - 1600) / 1000) * 0.08);
  const percentil = (v: number, base: number[]) => (base.filter((x) => x < v).length + base.filter((x) => x === v).length / 2) / base.length;
  const coluna = (k: keyof Bruto) => fichas.flatMap((f) => (f.s?.bruto?.[k] !== undefined ? [f.s.bruto[k]!] : []));
  const colunas = Object.fromEntries((['kd', 'adr', 'kast', 'kpr', 'dpr', 'abertura', 'clutch', 'awp'] as const).map((k) => [k, coluna(k)])) as Record<keyof Bruto, number[]>;
  const pontos = fichas.map((f) => f.pontosTime);
  const saida = new Map<string, Pick<JogadorAtual, 'atrib' | 'rating' | 'ratingDe' | 'estimado' | 'medidos'>>();
  fichas.forEach((f, i) => {
    const nivel = 36 + 58 * percentil(notas[i]!, notas), forcaTime = percentil(f.pontosTime, pontos);
    const varia = (k: string) => (hash(f.id + k) % 11) - 5; // personalidade fixa, de -5 a 5
    const F = f.funcao;
    // Um IGL de rating baixo num time forte não é um jogador ruim: ele joga para o time.
    const jogo = f.ehIgl ? Math.max(nivel, 46 + 30 * forcaTime) : nivel;
    const at: Atributos = {
      mira: nivel + varia('mira'),
      reflexo: nivel + varia('reflexo') + (f.ehAwp ? 4 : 0),
      entrada: nivel + varia('entrada') + (F === 'entry' ? 10 : F === 'awp' || F === 'ancora' ? -8 : 0),
      awp: f.ehAwp ? nivel * 0.8 + 20 + varia('awp') / 2 : 18 + nivel * 0.3 + varia('awp'),
      utilitario: jogo * 0.8 + 10 + varia('util') + (F === 'suporte' ? 10 : F === 'igl' ? 8 : 0),
      clutch: nivel + varia('clutch') + (F === 'lurker' || F === 'ancora' ? 6 : 0),
      posicionamento: jogo + varia('pos') + (F === 'ancora' || F === 'lurker' ? 6 : 0),
      disciplina: 40 + jogo * 0.4 + varia('disc') * 1.5,
      comunicacao: 38 + jogo * 0.35 + varia('com') * 1.5 + (f.ehIgl ? 14 : F === 'suporte' ? 5 : 0),
      lideranca: f.ehIgl ? 60 + 30 * forcaTime + varia('lid') : 22 + nivel * 0.2 + varia('lid') * 2,
      consistencia: 34 + nivel * 0.5 + varia('cons') * 1.5,
    };
    const medidos: (keyof Atributos)[] = [], b = f.s?.bruto;
    const usar = (a: keyof Atributos, k: keyof Bruto, inverte = false) => {
      const v = b?.[k];
      if (v === undefined || colunas[k].length < 20) return;
      const p = percentil(v, colunas[k]);
      at[a] = 36 + 58 * (inverte ? 1 - p : p);
      medidos.push(a);
    };
    usar('mira', 'adr'); usar('reflexo', 'kpr'); usar('entrada', 'abertura'); usar('clutch', 'clutch'); usar('posicionamento', 'dpr', true); usar('consistencia', 'kast');
    if (f.ehAwp) usar('awp', 'awp');
    for (const k of Object.keys(at) as (keyof Atributos)[]) at[k] = lim(at[k]);
    saida.set(f.id, { atrib: at, rating: Math.round(rs[i]!.rating * 1000) / 1000, ratingDe: rs[i]!.ratingDe, estimado: medidos.length < 6, medidos });
  });
  return saida;
}

/** Funções dos rifles que a fonte não diferencia, distribuídas de forma estável. */
export function distribuirFuncoes(ids: string[], igl: string | undefined, awp: string | undefined): Record<string, Funcao> {
  const r: Record<string, Funcao> = {};
  if (awp) r[awp] = 'awp';
  if (igl && igl !== awp) r[igl] = 'igl';
  const resto = ids.filter((i) => !r[i]).sort((a, b) => hash(a) - hash(b) || (a < b ? -1 : 1));
  const falta: Funcao[] = ['entry', 'suporte', 'lurker', 'ancora', ...(awp ? [] : ['awp' as const])];
  if (!awp) falta.unshift(falta.pop()!);
  resto.forEach((id, k) => { r[id] = falta[k % falta.length]!; });
  return r;
}
