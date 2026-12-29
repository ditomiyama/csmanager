import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { contratar, dispensar, MAX_ELENCO, negociar, pedido, renovar, responder } from '../../src/carreira/mercado';
import { atualizarMundo, criarCarreira, folha, forca, geral, posicaoDe, ranking } from '../../src/carreira/mundo';
import { abrirMapa, assumir, avancar, concluirMapa, promover, pularSerie } from '../../src/carreira/semana';
import { abrirRodada, criarEvento, fecharRodada, mapaRapido, parear, serieRapida } from '../../src/carreira/torneios';
import type { Carreira } from '../../src/carreira/tipos';
import type { Atual } from '../../src/dados/formato';
import { abrirCarreira, exportarCarreira, importarCarreira, VERSAO_CARREIRA } from '../../src/dados/save';
import { Rng } from '../../src/motor/rng';

const atual = JSON.parse(readFileSync('public/data/atual.json', 'utf8')) as Atual;
const times = atual.times.slice().sort((a, b) => b.pontos - a.pontos), PROPRIO = { nome: 'Clube de Teste', cores: ['#00c2a8', '#10312e'] as [string, string] };
const nova = (e: Parameters<typeof criarCarreira>[1] = times[15]!.id, s = 7, m: Carreira['modo'] = 'congelado') => criarCarreira(atual, e, m, s, '2026-01-01');
/** Técnico comum: renova quem está no fim e joga tudo. */
function tecnico(c: Carreira) {
  if (c.diretoria.demitido) assumir(c, c.convites[0]!);
  if (c.semana === 20) for (const id of c.clubes[c.meu]!.elenco) { const p = c.pessoas[id]!; if (p.contrato === c.temporada && !p.emprestimo) { const r = renovar(c, p, p.salario, 2); if (r.oferta) renovar(c, p, r.oferta.salario, 2); } }
  if (avancar(c) === 'jogo') pularSerie(c);
}
function inteiro(c: Carreira) {
  const donos = new Map<string, string>();
  for (const k of Object.values(c.clubes)) {
    expect(k.elenco.length, k.nome).toBeGreaterThanOrEqual(5); expect(k.elenco.length, k.nome).toBeLessThanOrEqual(MAX_ELENCO);
    expect(Number.isFinite(k.caixa) && Number.isFinite(k.pontos), k.nome).toBe(true);
    for (const id of k.elenco) { expect(donos.has(id), `${id} em dois clubes`).toBe(false); donos.set(id, k.id); expect(c.pessoas[id]?.clube).toBe(k.id); }
  }
  for (const p of Object.values(c.pessoas)) { if (p.clube) expect(donos.get(p.id)).toBe(p.clube); for (const v of Object.values(p.atrib)) expect(v >= 1 && v <= 99, `${p.nick} ${v}`).toBe(true); }
}

describe('três temporadas', () => {
  for (const [nome, e, s] of [['líder', times[0]!.id, 1], ['meio', times[15]!.id, 2], ['último', times.at(-1)!.id, 3], ['clube próprio', PROPRIO, 4]] as const)
    test(`${nome}: sem erro e sem falência em massa`, () => {
      const c = nova(e as string, s);
      for (let t = 1; t <= 3; t++) {
        while (c.temporada === t) tecnico(c);
        inteiro(c);
        const ks = Object.values(c.clubes);
        expect(ks.filter((k) => k.caixa < 0).length).toBeLessThanOrEqual(Math.floor(ks.length * 0.1));
        expect(c.campeoes.filter((x) => x.temporada === t && x.nome.startsWith('Mundial')).length).toBe(2);
        // Três divisões, dois mundiais, quatro torneios e duas copas.
        expect(c.campeoes.filter((x) => x.temporada === t).length).toBe(11);
      }
      expect(c.resumoTemporada.length).toBe(3);
      // Craque sem clube por muito tempo seria contratação de graça.
      const medio = Object.values(c.clubes).map((k) => forca(c, k.id)).sort((a, b) => b - a)[5]!;
      expect(Object.values(c.pessoas).filter((p) => !p.clube && geral(p) > medio).length).toBeLessThanOrEqual(3);
      expect(JSON.stringify(c).length).toBeLessThan(600_000);
    });
});

test('mesma semente, mesma carreira', () => {
  const a = nova(), b = nova();
  for (let i = 0; i < 60; i++) { tecnico(a); tecnico(b); }
  expect(a).toEqual(b);
});
test('guardar e abrir no meio não muda o futuro', () => {
  const a = nova(); for (let i = 0; i < 9; i++) tecnico(a);
  const b = importarCarreira(exportarCarreira(a))!;
  for (let i = 0; i < 30; i++) { tecnico(a); tecnico(b); }
  expect(JSON.parse(JSON.stringify(b))).toEqual(JSON.parse(JSON.stringify(a)));
});
test('arquivo ruim ou de versão futura não abre', () => {
  for (const t of ['', '{}', 'null', '[]', '{"jogo":"csmanager","versao":1,"dados":{}}', '{"jogo":"outro"}']) expect(importarCarreira(t)).toBeNull();
  expect(abrirCarreira({ versao: VERSAO_CARREIRA + 1, dados: nova() })).toBeNull();
});

describe('torneios', () => {
  test('suíço de 16: oito passam, oito caem, sem repetir adversário', () => {
    for (let s = 0; s < 25; s++) {
      const c = nova(undefined, s), e = criarEvento('T', 'T', 'suico', 2, 0, times.slice(0, 16).map((t) => t.id));
      let n = 0;
      while (e.fase === 'suico') { for (const j of abrirRodada(e)) { const l = e.tabela.find((x) => x.id === j.a)!; expect(j.md).toBe(l.v === 2 || l.d === 2 ? 3 : 1); serieRapida(c, j); } fecharRodada(c, e); n++; }
      expect(n).toBe(5); expect(e.chave.length).toBe(8);
      expect(e.tabela.filter((l) => l.d === 3).length).toBe(8);
      for (const l of e.tabela) expect(new Set(l.contra).size).toBe(l.contra.length);
      const md: number[] = [];
      while (e.fase !== 'fim') { md.push(abrirRodada(e)[0]!.md); e.jogos.forEach((j) => serieRapida(c, j)); fecharRodada(c, e); }
      expect(md).toEqual([3, 3, 5]); expect(e.campeao).toBeTruthy();
    }
  });
  test('liga de 12: onze rodadas, todos contra todos', () => {
    const c = nova(), e = criarEvento('L', 'L', 'liga', 3, 0, times.slice(0, 12).map((t) => t.id));
    for (let r = 0; r < 11; r++) { expect(abrirRodada(e).length).toBe(6); e.jogos.forEach((j) => serieRapida(c, j)); fecharRodada(c, e); }
    for (const l of e.tabela) expect(new Set(l.contra).size).toBe(11);
  });
  test('pareamento repete adversário só quando não há outra saída', () => {
    const l = (id: string, contra: string[]) => ({ id, v: 1, d: 1, saldo: 0, contra });
    expect(parear([l('a', ['b']), l('b', ['a'])])).toEqual([['a', 'b']]);
    expect(parear([l('a', ['d']), l('b', []), l('c', []), l('d', ['a'])]).some(([x, y]) => x === 'a' && y === 'd')).toBe(false);
  });
  test('mapa rápido termina como mapa de verdade e o mais forte ganha mais', () => {
    const r = new Rng(3); let v = 0;
    for (let i = 0; i < 2000; i++) {
      const [a, b] = mapaRapido(r, 10), M = Math.max(a, b), m = Math.min(a, b);
      expect(M === 13 ? m <= 11 : (M - 13) % 3 === 0 && M - m >= 2 && M - m <= 4).toBe(true);
      if (a > b) v++;
    }
    expect(v / 2000).toBeGreaterThan(0.65); expect(v / 2000).toBeLessThan(0.9);
  });
});

describe('mercado', () => {
  const alvo = (c: Carreira) => Object.values(c.pessoas).filter((p) => p.clube && p.clube !== c.meu && pedido(c, p).valor < c.clubes[c.meu]!.caixa && posicaoDe(c, p.clube) > 16).sort((a, b) => geral(b) - geral(a))[0]!;
  test('oferta justa fecha, move o jogador e o dinheiro', () => {
    const c = nova(), p = alvo(c), de = p.clube!, o = pedido(c, p), antes = c.clubes[c.meu]!.caixa;
    expect(negociar(c, p, o, 0).tipo).toBe('aceita'); contratar(c, p, o);
    expect(p.clube).toBe(c.meu); expect(c.clubes[c.meu]!.caixa).toBe(antes - o.valor); expect(c.clubes[de]!.elenco.length).toBeGreaterThanOrEqual(5); inteiro(c);
  });
  test('oferta baixa recebe contraproposta; ofensiva encerra e esfria', () => {
    const c = nova(), p = alvo(c), o = pedido(c, p), r = negociar(c, p, { ...o, valor: Math.round(o.valor * 0.8) }, 0);
    expect(r.tipo).toBe('contra'); expect(r.oferta!.valor).toBeGreaterThan(o.valor * 0.8); expect(negociar(c, p, r.oferta!, 1).tipo).toBe('aceita');
    expect(negociar(c, p, { ...o, valor: 1 }, 0).tipo).toBe('recusa'); expect(negociar(c, p, o, 0).texto).toContain('esfriaram');
  });
  test('fora da janela não contrata; sem dinheiro também não', () => {
    const c = nova(), p = alvo(c), o = pedido(c, p); c.semana = 8; expect(negociar(c, p, o, 0).texto).toContain('Janela fechada');
    c.semana = 1; c.clubes[c.meu]!.caixa = 0; expect(negociar(c, p, o, 0).texto).toContain('dinheiro');
  });
  test('emprestado volta ao dono no fim do prazo', () => {
    const c = nova(), p = Object.values(c.pessoas).find((x) => x.clube && x.clube !== c.meu && x.idade <= 21 && negociar(c, x, pedido(c, x, 'emprestimo'), 0).tipo === 'aceita')!, dono = p.clube!, contrato = p.contrato;
    contratar(c, p, pedido(c, p, 'emprestimo')); expect(p.emprestimo!.dono).toBe(dono);
    while (c.semana < 14) tecnico(c);
    expect(p.clube).toBe(dono); expect(p.emprestimo).toBeUndefined(); expect(p.contrato).toBe(contrato); inteiro(c);
  });
  test('vender exige substituto e nunca deixa menos de cinco', () => {
    const c = nova(), p = c.pessoas[c.clubes[c.meu]!.elenco[0]!]!, de = ranking(c)[0]!; de.caixa = 9e6;
    c.propostas.push({ id: 999, pessoa: p.id, de: de.id, valor: 200000, ate: 999 });
    expect(responder(c, 999, 'aceitar')).toContain('substituto'); expect(dispensar(c, p)).toContain('pelo menos 5');
    const livre = Object.values(c.pessoas).find((x) => !x.clube)!; contratar(c, livre, pedido(c, livre));
    const antes = c.clubes[c.meu]!.caixa; expect(responder(c, 999, 'aceitar')).toContain('vendido'); expect(c.clubes[c.meu]!.caixa).toBe(antes + 200000); expect(p.clube).toBe(de.id); inteiro(c);
  });
});

test('partida do motor entra na carreira: placar, estatística e série', () => {
  const c = nova(); while (avancar(c) !== 'jogo');
  const p = structuredClone(abrirMapa(c)); expect(p.times[0].id).toBe(c.meu); expect(abrirMapa(c)).toBe(c.serie!.partida);
  expect(() => concluirMapa(c, p)).toThrow();
  p.vencedor = 0; p.placar = [13, 4]; for (const e of Object.values(p.estat)) Object.assign(e, { kills: 12, mortes: 10, dano: 1300, kast: 12, rounds: 17 });
  expect(concluirMapa(c, p)).toBe(true); expect(c.serie).toBeNull(); expect(c.placarTemporada).toEqual([1, 0]);
  expect(c.pessoas[c.clubes[c.meu]!.elenco[0]!]!.hist[0]).toMatchObject({ mapas: 1, kills: 12, mortes: 10 }); expect(c.noticias[0]!.texto).toContain('13 a 4');
});
test('mundo vivo soma só a mudança do dia e respeita a transferência; congelado e série aberta não mudam', () => {
  const novo = structuredClone(atual); novo.data = '2099-01-01'; const j = novo.times[3]!.jogadores[0]!; j.atrib.mira = Math.max(1, j.atrib.mira - 5);
  const c = nova(times[15]!.id, 7, 'vivo'), p = c.pessoas[j.id]!; p.atrib.mira += 2; const mira = p.atrib.mira;
  contratar(c, p, { tipo: 'compra', valor: 0, salario: 1000, temporadas: 2 });
  const d = nova(); expect(atualizarMundo(d, novo)).toBe(0); expect(d.pessoas[j.id]!.atrib.mira).toBe(atual.times[3]!.jogadores[0]!.atrib.mira);
  while (avancar(c) !== 'jogo'); expect(atualizarMundo(c, novo)).toBe(0); expect(p.atrib.mira).toBe(mira); pularSerie(c);
  expect(atualizarMundo(c, novo)).toBe(1); expect(p.atrib.mira).toBe(mira - 5); expect(p.clube).toBe(c.meu); expect(atualizarMundo(c, novo)).toBe(0);
});
test('jovem evolui, veterano perde reflexo e ganha leitura', () => {
  const c = nova(), m = (l: number[]) => l.reduce((s, x) => s + x, 0) / l.length, ps = Object.values(c.pessoas).filter((p) => p.clube).map((p) => ({ p, idade: p.idade, g: geral(p), r: p.atrib.reflexo, pos: p.atrib.posicionamento }));
  while (c.temporada < 3) tecnico(c);
  const vivos = ps.filter((x) => c.pessoas[x.p.id]?.clube), jov = vivos.filter((x) => x.idade <= 19), vet = vivos.filter((x) => x.idade >= 29);
  expect(jov.length).toBeGreaterThan(3); expect(vet.length).toBeGreaterThan(3);
  expect(m(jov.map((x) => geral(x.p) - x.g))).toBeGreaterThan(0.5); expect(m(vet.map((x) => x.p.atrib.reflexo - x.r))).toBeLessThan(-0.5); expect(m(vet.map((x) => x.p.atrib.posicionamento - x.pos))).toBeGreaterThan(0);
});
test('diretoria demite quem afunda e a carreira segue em outro clube', () => {
  const c = nova(); c.diretoria.confianca = 1; c.clubes[c.meu]!.caixa = -1e6;
  while (!c.diretoria.demitido) tecnico(c);
  expect(c.convites.length).toBe(3); const velho = c.meu; assumir(c, c.convites[1]!);
  expect(c.meu).not.toBe(velho); expect(c.diretoria.demitido).toBe(false); expect(folha(c, c.meu)).toBeGreaterThan(0); inteiro(c); for (let i = 0; i < 40; i++) tecnico(c); inteiro(c);
});
test('cansaço e entrosamento pesam na força; jovem da base sobe', () => {
  const c = nova(), f = forca(c, c.meu); for (const id of c.clubes[c.meu]!.elenco) c.pessoas[id]!.cansaco = 90; expect(forca(c, c.meu)).toBeLessThan(f - 3);
  while (c.temporada < 2) tecnico(c); if (c.diretoria.demitido) assumir(c, c.convites[0]!);
  const id = c.prospectos[0]!, n = c.clubes[c.meu]!.elenco.length; promover(c, id); expect(c.clubes[c.meu]!.elenco.length).toBe(n + 1); inteiro(c);
});
