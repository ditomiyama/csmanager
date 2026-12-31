import type { Bomb, Mapa, Ponto } from './mapa';
import { ANTES, montarCT, montarTR, ordemDe, pertoDe, tempoDe, zonaDe, type Sorteio } from './taticas';
import { regras, type Combatente, type Desenho, type Granada, type Lado, type MinhaTatica, type TaticaCT, type TaticaTR } from './tipos';

/** Quantas granadas cabem num desenho: o que cinco jogadores conseguem comprar e jogar numa execução. */
export const MAX_GRANADAS = 12;
export const MAX_POR_TIPO: Record<Granada, number> = { smoke: 5, fogo: 5, he: 5, flash: 6 };
export const MAX_PONTOS = 6;
export const MAX_SEG = 60;
/** Com finta, os outros precisam de gente para entrar, e o barulho precisa de tempo antes da entrada. */
export const MAX_FINTA = 3, MIN_SEG_FINTA = 15;

/** Sorteio parado, para desenhar sempre a mesma coisa. */
export const semSorte = (bomb: Bomb): Sorteio => ({ num: () => 0, chance: () => bomb === 'A', embaralhar: <T,>(l: T[]) => l });

/** Uma tática pronta virada em desenho, para o técnico mexer a partir dela. */
export function copiar(mapa: Mapa, time: Combatente[], lado: Lado, tatica: TaticaTR | TaticaCT, bomb: Bomb = 'A'): Desenho {
  const ordem = ordemDe(lado, time);
  if (lado === 'CT') {
    const g = montarCT(mapa, time, { tatica: tatica as TaticaCT }, semSorte(bomb));
    return { lado, bomb, seg: 0, c4: 1, rotas: ordem.map((i) => [g.papeis[i]!.pos.p, g.papeis[i]!.pos.olhar]), granadas: [] };
  }
  const g = montarTR(mapa, time, { tatica: tatica as TaticaTR }, semSorte(bomb)), a = mapa.json.ataque[g.bomb], rush = !g.junto;
  const lista: [Granada, Ponto][] = [...g.peloMeio, ...a.smokes.map((p): [Granada, Ponto] => ['smoke', p]), ...a.molotovs.map((p): [Granada, Ponto] => ['fogo', p]), ...a.flashes.map((p): [Granada, Ponto] => ['flash', p])];
  // Nos fakes, quem espera do outro lado é quem finge, e as duas primeiras granadas de lá são o barulho.
  const o = g.fake && mapa.json.ataque[g.fake], finta = o ? [0, 1, 2, 3, 4].filter((k) => o.espera.includes(g.papeis[ordem[k]!]!.espera)) : [];
  const barulho: [Granada, Ponto][] = o ? [...o.smokes.map((p): [Granada, Ponto] => ['smoke', p]), ...o.molotovs.map((p): [Granada, Ponto] => ['fogo', p]), ...o.flashes.map((p): [Granada, Ponto] => ['flash', p])].slice(0, 2) : [];
  return {
    lado, bomb: g.bomb, seg: Math.min(MAX_SEG, Math.round(g.execSeg) + (finta.length ? ANTES : 0)), ...(finta.length && { finta }), c4: ordem.indexOf(g.portador),
    rotas: ordem.map((i) => { const p = g.papeis[i]!; return finta.includes(ordem.indexOf(i)) ? [p.espera] : [...(rush ? [] : [p.espera]), ...p.via, p.entrada]; }),
    granadas: rush || !g.usaUtil ? [] : [...lista.slice(0, g.maxGran), ...barulho],
  };
}
export const emBranco = (lado: Lado, bomb: Bomb = 'A'): Desenho => ({ lado, bomb, seg: lado === 'TR' ? 30 : 0, c4: 1, rotas: [[], [], [], [], []], granadas: [] });

/** A tática pronta mais parecida: é por ela que o IGL e a leitura do rival se guiam. */
export function baseDe(mapa: Mapa, d: Desenho): TaticaTR | TaticaCT {
  if (d.lado === 'TR') return d.finta?.length && d.seg > 0 ? (d.bomb === 'B' ? 'fakeAB' : 'fakeBA') : `${d.seg === 0 ? 'rush' : 'execute'}${d.bomb}`;
  const n = { A: 0, B: 0, meio: 0 };
  for (const [p] of d.rotas) if (p) n[zonaDe(mapa, p).zona]++;
  return n.A >= 4 ? 'stackA' : n.B >= 4 ? 'stackB' : n.A === 3 ? '311A' : n.B === 3 ? '311B' : '212';
}

/** Dá para ir a pé do nascimento até ali? */
export const alcanca = (mapa: Mapa, lado: Lado, p: Ponto) => mapa.livre(...p) && mapa.caminho(...mapa.json.spawns[lado][0]!, ...p) !== null;
/** Todas as vagas têm rota e todos os pontos ainda existem neste mapa? */
export const serve = (mapa: Mapa, d: Desenho) => d.rotas.length === 5
  && d.rotas.every((r) => r.length > 0 && (d.lado === 'TR' ? r : r.slice(0, 1)).every((p) => alcanca(mapa, d.lado, p))) && d.granadas.every(([, p]) => mapa.livre(...p));

/** Em que bomb a maioria das rotas termina, sem contar a finta. */
export function bombDasRotas(mapa: Mapa, d: Desenho): Bomb | null {
  const fins = d.rotas.flatMap((r, k) => (r.length && !d.finta?.includes(k) ? [r.at(-1)!] : [])); if (!fins.length) return null;
  const a = fins.filter((p) => pertoDe(mapa, p) === 'A').length;
  return a * 2 === fins.length ? null : a * 2 > fins.length ? 'A' : 'B';
}
/** Segundo em que a vaga k chega ao ponto de espera: corre até perto e termina andando em silêncio, como no round. */
export function chegada(mapa: Mapa, d: Desenho, k: number): number {
  const p = d.rotas[k]?.[0]; if (!p) return 0;
  const t = tempoDe(mapa, [mapa.json.spawns.TR[k % mapa.json.spawns.TR.length]!, p]), manso = Math.min(t, 16 / 5.4);
  return t - manso + manso / 0.52;
}
/** Hora no relógio do round. */
export const noRelogio = (s: number) => { const r = regras.tempo.round - s; return `${Math.floor(r / 60)}:${String(Math.round(r % 60)).padStart(2, '0')}`; };
/** Granadas do desenho que o time não tem nesta compra. */
export function faltam(d: Desenho, time: Combatente[]): boolean[] {
  const tem = { smoke: 0, fogo: 0, he: 0, flash: 0 };
  for (const c of time) for (const g of c.granadas) tem[g]++;
  return d.granadas.map(([g]) => --tem[g] < 0);
}

const ponto = (p: unknown): p is Ponto => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && Number.isFinite(n));
/** Confere o que veio do aparelho: um registro estragado não pode derrubar a tela. */
export const pareceTatica = (x: unknown): x is MinhaTatica => {
  const t = x as MinhaTatica | null;
  return !!t && typeof t === 'object' && typeof t.id === 'string' && typeof t.nome === 'string' && typeof t.mapa === 'string' && (t.lado === 'TR' || t.lado === 'CT') && (t.bomb === 'A' || t.bomb === 'B')
    && Number.isFinite(t.seg) && [0, 1, 2, 3, 4].includes(t.c4) && Array.isArray(t.rotas) && t.rotas.length === 5 && t.rotas.every((r) => Array.isArray(r) && r.every(ponto))
    && (t.finta === undefined || (Array.isArray(t.finta) && t.finta.length <= MAX_FINTA && t.finta.every((k) => [0, 1, 2, 3, 4].includes(k) && k !== t.c4)))
    && Array.isArray(t.granadas) && t.granadas.every((g) => Array.isArray(g) && g[0] in MAX_POR_TIPO && ponto(g[1]));
};
