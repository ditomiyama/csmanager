import type { Rng } from '../motor/rng';
import { forca, lim, ranking, sorte } from './mundo';
import type { Carreira, Evento, Fase, Jogo, Linha } from './tipos';

/** Medido no motor (150 partidas): cada ponto de força vale 0,86% dos rounds. */
export const PESO_FORCA = 0.0086;
export function mapaRapido(r: Rng, dif: number): [number, number] {
  const p = lim(0.5 + dif * PESO_FORCA + r.normal() * 0.035, 0.08, 0.92);
  let a = 0, b = 0, alvo = 13;
  while (a < alvo && b < alvo) { if (r.chance(p)) a++; else b++; if (a === b && a === alvo - 1) alvo += 3; }
  return [a, b];
}
export function serieRapida(c: Carreira, j: Jogo): void {
  const r = sorte(c), dif = forca(c, j.a) - forca(c, j.b), alvo = (j.md + 1) / 2;
  j.mapas = [0, 0]; j.placares = [];
  while (j.mapas[0] < alvo && j.mapas[1] < alvo) { const m = mapaRapido(r, dif); j.placares.push(m); j.mapas[m[0] > m[1] ? 0 : 1]++; }
}
const linhas = (ids: string[]): Linha[] => ids.map((id) => ({ id, v: 0, d: 0, saldo: 0, contra: [] }));
export const classificacao = (e: Evento) => e.tabela.map((l, i) => ({ l, i })).sort((x, y) => y.l.v - x.l.v || x.l.d - y.l.d || y.l.saldo - x.l.saldo || x.i - y.i).map((x) => x.l);

export const criarEvento = (id: string, nome: string, tipo: Evento['tipo'], nivel: Evento['nivel'], premio: number, ids: string[]): Evento => ({
  id, nome, tipo, nivel, premio, rodada: 0, tabela: linhas(ids), chave: tipo === 'mata' ? ids.slice() : [], campeao: null, jogos: [],
  fase: tipo === 'liga' ? 'liga' : tipo === 'suico' ? 'suico' : ids.length > 8 ? 'oitavas' : 'quartas',
});

/** Pares do suíço: mesma campanha, sem repetir adversário quando houver outra saída. */
export function parear(vivos: Linha[]): [string, string][] {
  const por = new Map<string, Linha[]>();
  for (const l of vivos) { const k = `${l.v}-${l.d}`; por.set(k, [...(por.get(k) ?? []), l]); }
  const saida: [string, string][] = [];
  for (const g of por.values()) {
    const tenta = (resto: Linha[], livre: boolean): [string, string][] | null => {
      if (!resto.length) return [];
      const a = resto[0]!;
      for (let i = resto.length - 1; i > 0; i--) {
        const b = resto[i]!;
        if (!livre && a.contra.includes(b.id)) continue;
        const r = tenta(resto.filter((_, k) => k !== 0 && k !== i), livre);
        if (r) return [[a.id, b.id], ...r];
      }
      return null;
    };
    saida.push(...(tenta(g, false) ?? tenta(g, true) ?? []));
  }
  return saida;
}
/** Rodada do turno único pelo método do círculo. */
function daLiga(ids: string[], rodada: number): [string, string][] {
  const v: (string | null)[] = ids.length % 2 ? [...ids, null] : ids.slice(), n = v.length, giro = [v[0]!, ...Array.from({ length: n - 1 }, (_, i) => v[1 + ((i + rodada) % (n - 1))]!)];
  return Array.from({ length: n / 2 }, (_, i) => [giro[i], giro[n - 1 - i]] as [string | null, string | null]).filter((p): p is [string, string] => p[0] !== null && p[1] !== null);
}
export function abrirRodada(e: Evento): Jogo[] {
  if (e.fase === 'fim') return (e.jogos = []);
  if (e.fase === 'liga') e.jogos = daLiga(e.tabela.map((l) => l.id), e.rodada).map(([a, b]) => ({ a, b, md: 1 }));
  else if (e.fase === 'suico') {
    const vivos = classificacao(e).filter((l) => l.v < 3 && l.d < 3), rec = new Map(e.tabela.map((l) => [l.id, l]));
    e.jogos = parear(vivos).map(([a, b]) => { const l = rec.get(a)!; return { a, b, md: l.v === 2 || l.d === 2 ? 3 : 1 }; });
  } else e.jogos = Array.from({ length: e.chave.length / 2 }, (_, i) => ({ a: e.chave[i]!, b: e.chave[e.chave.length - 1 - i]!, md: e.fase === 'final' && e.nivel <= 2 ? 5 : 3 }));
  return e.jogos;
}
export const venceu = (j: Jogo) => (j.mapas![0] > j.mapas![1] ? j.a : j.b);
const PROXIMA: Partial<Record<Fase, Fase>> = { oitavas: 'quartas', quartas: 'semi', semi: 'final', final: 'fim' };
export const PESO: Record<Evento['nivel'], number> = { 1: 34, 2: 24, 3: 14, 4: 16 };
/** Fecha a rodada: tabela, chave e pontos do ranking. */
export function fecharRodada(c: Carreira, e: Evento): void {
  const rec = new Map(e.tabela.map((l) => [l.id, l]));
  for (const j of e.jogos) {
    const v = venceu(j), p = v === j.a ? j.b : j.a, lv = rec.get(v)!, lp = rec.get(p)!, s = j.placares!.reduce((x, [a, b]) => x + a - b, 0) * (v === j.a ? 1 : -1);
    if (e.fase === 'liga' || e.fase === 'suico') { lv.v++; lp.d++; lv.saldo += s; lp.saldo -= s; lv.contra.push(p); lp.contra.push(v); }
    const V = c.clubes[v]!, P = c.clubes[p]!, esperado = 1 / (1 + 10 ** ((P.pontos - V.pontos) / 400)), ganho = PESO[e.nivel] * (1 - esperado);
    V.pontos += ganho; P.pontos -= ganho;
    V.moral = lim(V.moral + 3, 10, 95); P.moral = lim(P.moral - 3, 10, 95);
  }
  e.rodada++;
  if (e.fase === 'liga') return;
  if (e.fase === 'suico') {
    if (e.tabela.every((l) => l.v >= 3 || l.d >= 3)) { e.chave = classificacao(e).filter((l) => l.v >= 3).map((l) => l.id); e.fase = 'quartas'; }
    return;
  }
  e.chave = e.jogos.map(venceu);
  e.fase = PROXIMA[e.fase] ?? 'fim';
  if (e.fase === 'fim') e.campeao = e.chave[0]!;
}

export const topo = (c: Carreira, de: number, ate: number) => ranking(c).slice(de, ate).map((k) => k.id);
