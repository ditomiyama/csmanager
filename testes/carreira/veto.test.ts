import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { criarCarreira, emForma, posicaoDe, titulares } from '../../src/carreira/mundo';
import { abrirMapa, avancar, concluirMapa, pularSerie } from '../../src/carreira/semana';
import type { Carreira, Serie } from '../../src/carreira/tipos';
import { abrirVeto, agirVeto, auxiliarVeta, cabeVeto, dominio, esquecer, indica, mapasDaSerie, minhaVez, ordem, pendente, praticar, pronto, proximoDoVeto, restam, vez } from '../../src/carreira/veto';
import type { Atual } from '../../src/dados/formato';
import { exportarCarreira, importarCarreira } from '../../src/dados/save';

const atual = JSON.parse(readFileSync('public/data/atual.json', 'utf8')) as Atual, SETE = ['de_ancient', 'de_anubis', 'de_cache', 'de_dust2', 'de_inferno', 'de_mirage', 'de_nuke'];
const comJogo = (i = 15, md: Serie['md'] = 1, s = 7): Carreira => { const c = criarCarreira(atual, atual.times[i]!.id, 'congelado', s, '2026-01-01'); while (avancar(c) !== 'jogo'); c.serie!.md = md; return c; };
const txt = (md: Serie['md'], n: number) => ordem(md, n).map((p) => `${p.acao[0]}${p.quem}`).join(' ');

test('ordem dos campeonatos com sete mapas', () => {
  expect(txt(1, 7)).toBe('t0 t0 t1 t1 t1 t0 l1');
  expect(txt(3, 7)).toBe('t0 t1 e0 l1 e1 l0 t1 t0');
  expect(txt(5, 7)).toBe('t0 t1 e0 l1 e1 l0 e0 l1 e1 l0');
});
test('com qualquer número de mapas sobra exatamente um', () => {
  for (const md of [1, 3, 5] as const) for (let n = 1; n <= 8; n++) {
    expect(cabeVeto(md, n)).toBe(n > 1 && n >= md); if (!cabeVeto(md, n)) continue;
    const o = ordem(md, n); expect(o.filter((p) => p.acao !== 'lado').length, `${md}/${n}`).toBe(n - 1); expect(o.filter((p) => p.acao === 'escolhe').length).toBe(md - 1);
  }
});
test('veto inteiro: mapas sem repetir, lados e começo pelo mais alto do ranking', () => {
  for (const md of [1, 3, 5] as const) for (const i of [0, 15, 34]) for (let s = 1; s < 5; s++) {
    const c = comJogo(i, md, s), e = c.serie!; expect(pendente(e, SETE)).toBe(true);
    abrirVeto(c, SETE); expect(e.veto!.eu).toBe(posicaoDe(c, c.meu) < posicaoDe(c, e.rival) ? 0 : 1);
    while (!pronto(e)) { expect(minhaVez(e)).toBe(true); expect(proximoDoVeto(e)).toBeNull(); agirVeto(c, vez(e)!.acao === 'lado' ? 'TR' : restam(e.veto!)[0]!); }
    const l = mapasDaSerie(e); expect(l.length).toBe(md); expect(new Set(l.map((m) => m.mapa)).size).toBe(md); expect(pendente(e, SETE)).toBe(false);
    // Quem escolhe o mapa não escolhe o lado; no que sobra de uma série, a faca decide.
    for (const m of l) if (m.meu === false) expect(m.lado).toBe('TR'); else if (m.meu) expect(m.lado).toMatch(/CT|TR/); else if (md > 1) expect(m.lado).toBeNull();
    if (md === 1) expect(l[0]!.lado).toMatch(/CT|TR/);
  }
});
test('jogada inválida não passa e a mesma situação dá o mesmo veto', () => {
  const c = comJogo(0, 3); abrirVeto(c, SETE); expect(() => agirVeto(c, 'de_nada')).toThrow(); expect(() => agirVeto(c, 'CT')).toThrow();
  const a = comJogo(5, 5), b = comJogo(5, 5); auxiliarVeta(a, SETE); auxiliarVeta(b, SETE); expect(a.serie!.veto).toEqual(b.serie!.veto);
});
test('o veto guardado no meio continua de onde parou; se os mapas do aparelho mudam, recomeça', () => {
  const c = comJogo(0, 3); abrirVeto(c, SETE); agirVeto(c, indica(c)); const n = c.serie!.veto!.feitos.length, d = importarCarreira(exportarCarreira(c))!;
  abrirVeto(d, SETE); expect(d.serie!.veto).toEqual(c.serie!.veto); expect(d.serie!.veto!.feitos.length).toBe(n);
  abrirVeto(d, SETE.slice(0, 4)); expect(d.serie!.veto!.mapas.length).toBe(4); auxiliarVeta(d, SETE.slice(0, 4)); expect(mapasDaSerie(d.serie!).length).toBe(3);
});
test('rival tira o que é bom para mim e escolhe o que é bom para ele', () => {
  let tira = 0, fica = 0, nt = 0, nf = 0;
  for (let i = 0; i < 36; i++) { const c = comJogo(i, 3), s = c.serie!; auxiliarVeta(c, SETE); const v = s.veto!, dif = (m: string) => dominio(c.clubes[s.rival]!, m) - dominio(c.clubes[c.meu]!, m);
    for (const f of v.feitos) if (f.quem !== v.eu) { if (f.acao === 'tira') { tira += dif(f.mapa); nt++; } else if (f.acao === 'escolhe') { fica += dif(f.mapa); nf++; } } }
  expect(tira / nt).toBeLessThan(-15); expect(fica / nf).toBeGreaterThan(15);
});
test('domínio: mesma soma para todos, muda os atributos, sobe com treino e partida, some sem prática', () => {
  const c = comJogo(), k = c.clubes[c.meu]!;
  for (const x of Object.values(c.clubes)) expect(SETE.reduce((s, m) => s + dominio(x, m), 0)).toBe(399);
  const ord = SETE.slice().sort((a, b) => dominio(k, b) - dominio(k, a)), p = titulares(c, c.meu)[1]!;
  expect(emForma(p, k, ord[6]).posicionamento).toBeLessThan(emForma(p, k).posicionamento); expect(emForma(p, k, 'miragem')).toEqual(emForma(p, k));
  const m = ord[6]!, antes = dominio(k, m); c.treino = 'mapa'; c.treinoMapa = m; pularSerie(c); while (c.semana < 3) { if (avancar(c) === 'jogo') pularSerie(c); }
  const treinado = dominio(k, m); expect(treinado).toBeGreaterThan(antes + 8);
  for (let i = 0; i < 200; i++) esquecer(k); expect(dominio(k, m)).toBeLessThan(antes + 1); praticar(k, m, 0.1); expect(dominio(k, m)).toBeLessThan(100);
});
test('série de 3 joga os mapas do veto na ordem, com o lado combinado', () => {
  const c = comJogo(3, 3); auxiliarVeta(c, SETE); const l = mapasDaSerie(c.serie!);
  for (let i = 0; i < 3 && c.serie; i++) {
    const q = proximoDoVeto(c.serie)!; expect(q).toEqual(l[i]); const p = structuredClone(abrirMapa(c, q.mapa, q.lado)); expect(p.mapa).toBe(q.mapa); if (q.lado) expect(p.ladoInicial).toBe(q.lado);
    p.placar = i === 1 ? [5, 13] : [13, 5]; p.vencedor = i === 1 ? 1 : 0; concluirMapa(c, p);
  }
  expect(c.serie).toBeNull();
});
