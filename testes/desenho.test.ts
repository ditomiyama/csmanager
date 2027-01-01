import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import { lerMapa } from '../scripts/ler-mapa';
import { abrirTaticas, exportarCarreira, importarCarreira, juntarTaticas, taticasDoArquivo } from '../src/dados/save';
import { alcanca, baseDe, copiar, emBranco, faltam, noRelogio, pareceTatica, serve } from '../src/motor/desenho';
import { Mapa, dist, type Ponto } from '../src/motor/mapa';
import { concluirRound, decidir, nomeDoPlano, novaPartida, prepararRound } from '../src/motor/partida';
import { Round } from '../src/motor/round';
import { montarCT, montarTR, ordemTR } from '../src/motor/taticas';
import type { Desenho, MinhaTatica, TaticaCT, TaticaTR } from '../src/motor/tipos';
import { projecaoPlana } from '../src/render/projecao';
import type { Fundo } from '../src/render/cena';
import { chaoEm, naImagem, naTela, planejar } from '../src/render/quadro-tatico';
import { Rng } from '../src/motor/rng';
import { mapaInventado } from './mapa-real';
import { miragem, TATICAS_CT, TATICAS_TR, time } from './motor/apoio';

const meu = (d: Desenho, nome = 'Minha'): MinhaTatica => ({ ...d, id: 'x1', nome, mapa: 'miragem' });
const round = (tr: Desenho | null, ct: Desenho | null, semente: number, granadas = true, defesa = 60) => {
  const r = new Round(miragem, {
    tr: time('TR').map((c) => (granadas ? c : { ...c, granadas: [] })), ct: time('CT', defesa).map((c) => (defesa < 60 ? { ...c, arma: 'usp' as const, colete: 0, capacete: false } : c)).map((c) => (granadas ? c : { ...c, granadas: [] })), semente,
    planoTR: tr ? { tatica: baseDe(miragem, tr) as TaticaTR, desenho: meu(tr) } : { tatica: 'executeA' }, planoCT: ct ? { tatica: baseDe(miragem, ct) as TaticaCT, desenho: meu(ct) } : { tatica: '212' },
  });
  return r;
};

test('toda tática pronta vira um desenho que serve no mapa', () => {
  for (const t of TATICAS_TR) { const d = copiar(miragem, time('TR'), 'TR', t); expect(serve(miragem, d), t).toBe(true); expect(pareceTatica(meu(d))).toBe(true); expect(d.c4).toBe(1); }
  for (const t of TATICAS_CT) expect(serve(miragem, copiar(miragem, time('CT'), 'CT', t)), t).toBe(true);
  expect(serve(miragem, emBranco('TR'))).toBe(false);
  expect(copiar(miragem, time('TR'), 'TR', 'executeB').bomb).toBe('B');
});

test('o time segue a rota desenhada, ponto por ponto e na ordem', () => {
  const d = copiar(miragem, time('TR'), 'TR', 'executeA'), a = miragem.json.ataque;
  // O primeiro a entrar dá a volta por dois pontos do meio antes do bomb.
  const volta: Ponto[] = [a.A.espera[0]!, a.meio.espera[0]!, a.meio.paraA, a.A.entrada[0]!];
  d.rotas = d.rotas.map((r, k) => (k === 0 ? volta : r)); d.granadas = [];
  // Defesa fraca: o que se mede aqui é o caminho, não o duelo.
  let completas = 0;
  for (let s = 0; s < 12; s++) {
    const r = round(d, null, s, true, 1), quem = ordemTR(time('TR'))[0]!; let k = 0;
    while (!r.fim) { r.tick(); const b = r.bonecos[quem]!; if (b.vivo && k < 4 && dist(b.x, b.y, ...volta[k]!) < 2.3) k++; }
    if (k === 4) completas++;
  }
  expect(completas).toBeGreaterThan(0);
});

test('as granadas desenhadas caem onde o técnico mandou, sem repetir; sem granada, ninguém joga', () => {
  const d = copiar(miragem, time('TR'), 'TR', 'executeA'), alvo = d.granadas.filter(([g]) => g === 'smoke').map(([, p]) => p);
  expect(alvo.length).toBeGreaterThan(0);
  let caiu = 0;
  for (let s = 0; s < 8; s++) {
    const r = round(d, null, s); r.rodar();
    const minhas = r.eventos.flatMap((e) => (e.tipo === 'lanca' && e.de < 5 && e.granada === 'smoke' ? [e.alvo] : []));
    for (const p of alvo) { const n = minhas.filter((q) => dist(...q, ...p) < 4).length; if (n) caiu++; }
    const vazio = round(d, null, s, false); vazio.rodar();
    expect(vazio.eventos.some((e) => e.tipo === 'lanca')).toBe(false);
  }
  expect(caiu).toBeGreaterThan(alvo.length * 4);
});

test('a defesa vai para os postos desenhados e joga as granadas dela', () => {
  const d = copiar(miragem, time('CT'), 'CT', 'stackB'); d.granadas = [['smoke', miragem.json.ataque.A.entrada[0]!]];
  const r = round(null, d, 3), g = montarCT(miragem, time('CT'), { tatica: 'stackB', desenho: meu(d) }, new Rng(1));
  expect(baseDe(miragem, d)).toBe('stackB');
  while (!r.fim && r.t < 20 * 16) r.tick();
  const no = r.bonecos.slice(5).filter((b, i) => dist(b.x, b.y, ...g.papeis[i]!.pos.p) < 2).length;
  expect(no).toBeGreaterThanOrEqual(3);
  r.rodar();
  expect(r.eventos.some((e) => e.tipo === 'lanca' && e.de >= 5 && e.granada === 'smoke')).toBe(true);
});

test('entrada direta, C4 com outro jogador e economizar granadas', () => {
  const d = { ...copiar(miragem, time('TR'), 'TR', 'rushB'), c4: 3 }, ordem = ordemTR(time('TR'));
  expect(d.seg).toBe(0); expect(baseDe(miragem, d)).toBe('rushB');
  const r = round(d, null, 5); expect(r.c4.com).toBe(ordem[3]); expect(r.faseTR).toBe('entrar'); r.rodar();
  const e = copiar(miragem, time('TR'), 'TR', 'executeA'), q = new Round(miragem, { tr: time('TR'), ct: time('CT'), semente: 1, planoTR: { tatica: 'executeA', utilitario: 0, desenho: meu(e) }, planoCT: { tatica: '212' } });
  expect(q.guiaTR.fila).toHaveLength(Math.ceil(e.granadas.length / 2));
  expect(noRelogio(30)).toBe('1:25');
});

test('o quadro mostra o mesmo que o motor faz e apaga a granada que o time não comprou', () => {
  const d = copiar(miragem, time('TR'), 'TR', 'splitA'), t = time('TR').map((c, i) => ({ ...c, granadas: i ? [] : c.granadas }));
  const plano = { tatica: 'executeA' as const, desenho: meu(d) }, g = montarTR(miragem, t, plano, new Rng(1)), p = planejar(miragem, 'TR', t, plano, 'B');
  for (const q of p.gente) { expect(q.onde).toEqual(g.papeis[q.i]!.espera); expect(q.entra.at(-1)).toEqual(g.papeis[q.i]!.entrada); }
  expect(p.bomb).toBe('A'); expect(p.granadas.map((x) => !!x.falta)).toEqual(faltam(d, t)); expect(faltam(d, t)).toContain(true);
});

test('o toque acha o chão debaixo do dedo, mesmo onde o mapa é alto e com zoom', () => {
  const nomes = ['de_mirage', 'de_nuke'].filter((n) => existsSync(`pacote-cs2/${n}/mapa.json`));
  for (const j of [mapaInventado(), ...nomes.map(lerMapa)]) {
    const m = new Mapa(j), f = { j, pr: projecaoPlana(j), pronta: false } as unknown as Fundo;
    for (const cam of [{ x: f.pr.largura / 2, y: f.pr.altura / 2, z: 1, auto: false }, { x: 30, y: 25, z: 3, auto: false }])
      for (const [x, y] of [...j.spawns.TR, ...j.spawns.CT, ...j.ataque.A.entrada, ...j.ataque.B.pos]) {
        const s = naTela(f, cam, 390, 400, [x, y]), q = naImagem(f, cam, 390, 400, s.x, s.y), c = chaoEm(f, m, q.x, q.y);
        expect(dist(...c.p, x, y), `${j.nome} ${x},${y}`).toBeLessThan(1.6);
      }
  }
});

test('a tática usada fica no histórico e o nome aparece; registro estragado sai da lista', () => {
  const eu = (l: string) => ({ id: l, nome: l, cor: '#fff', jogadores: time(l).map(({ id, nick, funcao, atrib }) => ({ id, nick, funcao, atrib })) });
  const p = novaPartida('miragem', eu('TR'), eu('CT'), 7, 'TR'), d = meu(copiar(miragem, time('TR'), 'TR', 'executeB'), 'Bola B');
  const plano = { tatica: 'executeB' as const, desenho: d }, prep = prepararRound(p, { ...decidir(p, 0), plano }), r = new Round(miragem, structuredClone(prep.entrada)), res = r.rodar();
  const n = concluirRound(p, prep, res, r.bonecos.map((b) => ({ id: b.c.id, vivo: b.vivo, colete: b.colete, granadas: b.granadas, arma: b.c.arma })));
  expect(n.historico[0]).toMatchObject({ minha: 'x1', taticas: ['executeB', expect.any(String)] }); expect(nomeDoPlano(plano)).toBe('Bola B');
  expect(abrirTaticas({ versao: 1, dados: [d, { id: 1 }, null, { ...d, rotas: [[['a', 2]]] }, { ...d, granadas: [['bomba', [1, 2]]] }] })).toEqual([d]);
  expect(abrirTaticas(undefined)).toEqual([]); expect(abrirTaticas({ versao: 9, dados: [d] })).toEqual([]);
  expect(alcanca(miragem, 'TR', [0.5, 0.5])).toBe(false);
});

test('a finta faz barulho no outro bomb, a defesa roda mais e quem fingiu volta para entrar', () => {
  const d = copiar(miragem, time('TR'), 'TR', 'fakeAB'), sem = { ...copiar(miragem, time('TR'), 'TR', 'executeB'), seg: d.seg };
  expect(d.bomb).toBe('B'); expect(d.finta?.length).toBeGreaterThan(0); expect(d.finta).not.toContain(d.c4); expect(baseDe(miragem, d)).toBe('fakeAB');
  const a = miragem.json.ataque.A; d.rotas = d.rotas.map((r, k) => (d.finta!.includes(k) ? [r[0]!, a.entrada[0]!] : r));
  const quem = d.finta!.map((k) => ordemTR(time('TR'))[k]!); let com = 0, normal = 0, voltou = 0, cedo = 0;
  for (let s = 0; s < 16; s++) {
    const enganou = (x: Desenho) => { const r = round(x, null, s); r.rodar(); const entra = r.eventos.find((e) => e.tipo === 'fase' && e.texto.startsWith('entrada'))?.t ?? 1e9; return r.eventos.some((e) => e.tipo === 'fase' && e.texto === 'rotacao:A' && e.t < entra + 60); };
    if (enganou(d)) com++; if (enganou(sem)) normal++;
    const r = round(d, null, s, true, 1);
    while (!r.fim && r.faseTR === 'posicionar') { r.tick(); if (r.t < (d.seg - 8) * 20 && quem.some((i) => dist(r.bonecos[i]!.x, r.bonecos[i]!.y, ...a.entrada[0]!) < 2)) cedo++; }
    while (!r.fim) { r.tick(); if (quem.some((i) => r.bonecos[i]!.vivo && dist(r.bonecos[i]!.x, r.bonecos[i]!.y, ...miragem.json.bombs.B.centro) < 14)) { voltou++; break; } }
  }
  expect(com).toBeGreaterThan(normal); expect(cedo).toBe(0); expect(voltou).toBeGreaterThan(3);
  expect(pareceTatica(meu({ ...d, finta: [d.c4] }))).toBe(false);
});

test('o arquivo da carreira leva as táticas, e importar nunca troca nem repete uma do aparelho', () => {
  const a = meu(copiar(miragem, time('TR'), 'TR', 'fakeAB'), 'A'), b = { ...meu(copiar(miragem, time('CT'), 'CT', 'stackA'), 'B'), id: 'x2' }, c = {} as Parameters<typeof exportarCarreira>[0];
  expect(taticasDoArquivo(exportarCarreira(c, [a, b]))).toEqual([a, b]);
  expect(JSON.parse(exportarCarreira(c))).not.toHaveProperty('taticas');
  for (const t of ['', 'null', '[]', '{}', '{"jogo":"csmanager"}', '{"jogo":"csmanager","taticas":{"versao":1,"dados":[1]}}', JSON.stringify({ jogo: 'outro', taticas: { versao: 1, dados: [a] } })]) { expect(taticasDoArquivo(t)).toEqual([]); expect(importarCarreira(t)).toBeNull(); }
  const mudada = { ...a, seg: 55 }, um = juntarTaticas([mudada], [a, b], () => 'novo');
  expect(um.lista).toEqual([mudada, { ...a, id: 'novo' }, b]); expect(um.entraram).toBe(2);
  expect(juntarTaticas(um.lista, [a, b], () => 'outro')).toEqual({ lista: um.lista, entraram: 0 });
});
