import { expect, test } from 'vitest';
import { lerMapa } from '../../scripts/ler-mapa';
import { Mapa, dist } from '../../src/motor/mapa';
import { Rng } from '../../src/motor/rng';
import { montarCT, montarTR } from '../../src/motor/taticas';
import type { Combatente } from '../../src/motor/tipos';

const mapa = new Mapa(lerMapa('miragem'));
const time = (l: 'TR' | 'CT') => (['entry', 'awp', 'lurker', 'suporte', 'igl'] as const).map((funcao, i) => ({ id: l + i, nick: l + i, funcao, arma: 'ak47', granadas: [] }) as unknown as Combatente);

test('o avanço do CT é em dupla, no mesmo lugar, e cada um sabe para onde recuar', () => {
  for (let s = 0; s < 40; s++) {
    const g = montarCT(mapa, time('CT'), { tatica: 'avanco' }, new Rng(s)), na = g.papeis.filter((p) => p.volta);
    expect(na).toHaveLength(2);
    expect(dist(...na[0]!.pos.p, ...na[1]!.pos.p)).toBeLessThanOrEqual(2);
    for (const p of na) { expect(mapa.livre(...p.pos.p)).toBe(true); expect(p.casa).toEqual(p.volta); }
    // Nenhum bomb fica sem ninguém.
    for (const z of ['A', 'B']) expect(g.papeis.some((p) => p.zona === z && !p.volta)).toBe(true);
  }
});

test('quem entra por lados diferentes chega junto', () => {
  const chega = (p: { espera: [number, number]; via: [number, number][]; entrada: [number, number]; atraso: number }) => {
    let [x, y] = p.espera, d = 0;
    for (const q of [...p.via, p.entrada]) for (const [u, v] of mapa.caminho(x, y, ...q) ?? []) { d += dist(x, y, u, v); x = u; y = v; }
    return p.atraso + d / 5.4;
  };
  for (const tatica of ['splitA', 'splitB', 'default', 'meio'] as const) for (let s = 0; s < 10; s++) {
    const t = montarTR(mapa, time('TR'), { tatica }, new Rng(s)).papeis.map(chega);
    expect(Math.max(...t) - Math.min(...t), tatica).toBeLessThan(1.5);
  }
});

test('granada do meio nunca é smoke na própria passagem', () => {
  const j = structuredClone(mapa.json);
  j.ataque.meio.smokes = [j.ataque.meio.paraA, [51.5, 31.5]];
  const m = new Mapa(j);
  const g = montarTR(m, time('TR'), { tatica: 'splitA' }, new Rng(1));
  expect(g.peloMeio).toEqual([['smoke', [51.5, 31.5]], ['flash', j.ataque.meio.paraA]]);
  expect(montarTR(m, time('TR'), { tatica: 'rushA' }, new Rng(1)).peloMeio).toEqual([]);
});
