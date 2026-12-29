// Gera, pelo próprio jogo, as carreiras adiantadas que os testes de tela importam.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { criarCarreira } from '../src/carreira/mundo';
import { renovar } from '../src/carreira/mercado';
import { assumir, avancar, pularSerie } from '../src/carreira/semana';
import type { Carreira } from '../src/carreira/tipos';
import { exportarCarreira } from '../src/dados/save';
const atual = JSON.parse(readFileSync('public/data/atual.json', 'utf8')), ordem = atual.times.slice().sort((a: { pontos: number }, b: { pontos: number }) => b.pontos - a.pontos);
mkdirSync('node_modules/.cache/csmanager', { recursive: true });
function ate(nome: string, pos: number, chegou: (c: Carreira) => boolean) {
  for (let s = 1; s < 60; s++) {
    const c = criarCarreira(atual, ordem[pos].id, 'congelado', s, '2026-01-01');
    for (let i = 0; i < 400; i++) {
      const jogo = avancar(c) === 'jogo';
      if (chegou(c)) { writeFileSync(`node_modules/.cache/csmanager/carreira-${nome}.json`, exportarCarreira(c)); console.log(nome, 'semente', s, 'temporada', c.temporada, 'semana', c.semana); return; }
      if (c.diretoria.demitido) assumir(c, c.convites[0]!);
      if (jogo) pularSerie(c);
      if (c.semana === 20) for (const id of c.clubes[c.meu]!.elenco) { const p = c.pessoas[id]!; if (p.contrato === c.temporada) { const r = renovar(c, p, p.salario, 2); if (r.oferta) renovar(c, p, r.oferta.salario, 2); } }
    }
  }
  throw new Error(`não chegou: ${nome}`);
}
ate('mundial', 0, (c) => c.serie?.evento === 'M1' && c.serie.md === 5);
ate('demitido', 34, (c) => c.diretoria.demitido);
ate('veterano', 3, (c) => c.temporada === 4 && c.semana === 16 && c.convites.length > 0 && c.propostas.length > 0 && c.trofeus.length > 0);
