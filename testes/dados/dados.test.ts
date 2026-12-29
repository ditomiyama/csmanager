import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import apelidos from '../../src/dados/apelidos.json';
import { apelidoOfensivo, criarApelido } from '../../src/dados/apelidos';
import { calcular, normalizador, ratingFinal, type Ficha } from '../../src/dados/atributos';
import { chave, type ArquivoHltv, type ArquivoValve, type Atual } from '../../src/dados/formato';
import { validarAtual, validarHltv } from '../../src/dados/validar';

const ler = <T,>(f: string) => JSON.parse(readFileSync(`public/data/${f}`, 'utf8')) as T;
const atual = ler<Atual>('atual.json'), hltv = ler<ArquivoHltv>('hltv.json'), valve = ler<ArquivoValve>('valve.json');
const reais = new Set([...valve.times.flatMap((t) => [t.nome, ...t.jogadores]), ...hltv.times.flatMap((t) => [t.nome, ...t.jogadores.map((j) => j.nick)])].map(chave));
// Amostra fixa: transferências reais não podem quebrar estes testes.
const amostra = JSON.parse(readFileSync('testes/dados/amostra.json', 'utf8')) as Atual;
const copia = <T,>(x: T): T => structuredClone(x);

describe('arquivo publicado', () => {
  test('é válido e nenhum nome real aparece', () => {
    expect(validarAtual(atual, null, reais)).toEqual([]);
    expect(atual.times.filter((t) => t.brasil).length).toBeGreaterThanOrEqual(8);
    for (const n of [...Object.values(apelidos.times), ...Object.values(apelidos.jogadores)]) expect(apelidoOfensivo(n), n).toBe(false);
  });
  test('apelidos dados pelo dono do jogo estão mantidos', () => {
    expect(apelidos.jogadores).toMatchObject({ donk: 'donkk', zywoo: 'ZywuO', fallen: 'FallyN', m0nesy: 'm0NEZY', kscerato: 'KSCERATTO' });
  });
});
describe('dados ruins são recusados', () => {
  const casos: [string, (a: Atual) => void, RegExp][] = [
    ['time com 4 jogadores', (a) => void a.times[0]!.jogadores.pop(), /não tem 5/],
    ['rating impossível', (a) => { a.times[0]!.jogadores[0]!.rating = 3; }, /fora do limite/],
    ['time sumiu', (a) => void a.times.splice(3, 1), /sumiram/],
    ['pontos saltaram', (a) => { a.times[0]!.pontos -= 900; }, /pontos variaram/],
    ['rating saltou', (a) => { a.times[0]!.jogadores[1]!.rating += 0.3; }, /rating variou/],
    ['nome real na tela', (a) => { a.times[0]!.jogadores[0]!.nick = 'FalleN'; }, /igual a nome real/],
    ['data voltou', (a) => { a.data = '2026-01-01'; }, /data voltou/],
  ];
  test.each(casos)('%s', (_, estragar, erro) => {
    const a = copia(atual);
    estragar(a);
    expect(validarAtual(a, atual, reais).join('\n')).toMatch(erro);
  });
  test('hltv com rating fora de 0,4 a 2,0', () => {
    const h = copia(hltv);
    h.times[0]!.jogadores[0]!.carreira = 9;
    expect(validarHltv(h).length).toBe(1);
  });
  test.each([['JSON cortado', '{"versao":1,"times":['], ['rating absurdo', JSON.stringify({ ...hltv, times: hltv.times.map((t, i) => (i ? t : { ...t, jogadores: t.jogadores.map((j) => ({ ...j, carreira: 7 })) })) })]])(
    'a rotina de verdade recusa e mantém o arquivo de ontem: %s', (_, conteudo) => {
      const dir = mkdtempSync(join(tmpdir(), 'csm-'));
      try {
        for (const p of ['src', 'scripts', 'public/data', 'package.json']) cpSync(p, join(dir, p), { recursive: true });
        writeFileSync(join(dir, 'public/data/hltv.json'), conteudo);
        const antes = readFileSync(join(dir, 'public/data/atual.json'), 'utf8');
        const codigo = `import { runnerImport } from ${JSON.stringify(new URL('../../node_modules/vite/dist/node/index.js', import.meta.url).href)}; process.argv=['node','montar']; await runnerImport('./scripts/dados/montar.ts',{configFile:false,logLevel:'error',root:process.cwd()});`;
        const r = spawnSync(process.execPath, ['--input-type=module', '-e', codigo], { cwd: dir, encoding: 'utf8' });
        expect(r.stderr).toContain('DADOS RECUSADOS');
        expect(r.status).toBe(1);
        expect(readFileSync(join(dir, 'public/data/atual.json'), 'utf8')).toBe(antes);
        expect(readFileSync(join(dir, 'data-log.md'), 'utf8')).toContain('recusado');
      } finally { rmSync(dir, { recursive: true, force: true }); }
    }, 30_000);
});
describe('atributos', () => {
  const j = (carreira: number | null, recente: number | null, mapas?: number) => ({ nick: 'x', carreira, recente, ...(mapas === undefined ? {} : { bruto: { mapas } }) });
  test('recente pesa 70% e carreira 30%', () => {
    const r = (c: number, x: number) => ratingFinal(j(c, x, 1e9), 1500, (v) => v).rating;
    expect(r(1, 1.2)).toBeCloseTo(1.14, 3);
  });
  test('poucos mapas não fazem um craque', () => {
    const r = (n: number) => ratingFinal(j(null, 1.6, n), 1500, (v) => v).rating;
    expect(r(5)).toBeLessThan(1.2);
    expect(r(80)).toBeGreaterThan(1.45);
  });
  test('rating de outra fórmula é levado para a escala da HLTV', () => {
    const js = Array.from({ length: 20 }, (_, i) => j(1 + i * 0.01, 1.2 + i * 0.01));
    expect(normalizador(js, false)(1.3)).toBeCloseTo(1.1, 2);
    expect(normalizador(js, true)(1.3)).toBe(1.3);
  });
  test('IGL de rating baixo em time forte continua útil, e craques ficam no topo', () => {
    const p = (id: string) => amostra.times.flatMap((t) => t.jogadores).find((x) => x.id === id)!;
    expect(p('karrigan').atrib.lideranca).toBeGreaterThan(75);
    expect(p('karrigan').atrib.utilitario).toBeGreaterThan(p('karrigan').atrib.mira);
    for (const c of ['zywoo', 'donk', 'm0nesy']) expect(p(c).atrib.mira).toBeGreaterThan(80);
    expect(p('device').ratingDe).toBe('força do time');
    expect(p('device').estimado).toBe(true);
  });
  test('estatística própria substitui a estimativa', () => {
    const fichas: Ficha[] = Array.from({ length: 30 }, (_, i) => ({ id: `p${i}`, funcao: 'entry', ehIgl: false, ehAwp: false, pontosTime: 1500, s: { nick: `p${i}`, carreira: 1, recente: null, bruto: { adr: 60 + i, kpr: 0.6 + i / 100, dpr: 0.7, abertura: 1, clutch: 0.1, kast: 70 } } }));
    const r = calcular(fichas, true);
    expect(r.get('p29')!.atrib.mira).toBeGreaterThan(r.get('p0')!.atrib.mira + 40);
    expect(r.get('p0')!.estimado).toBe(false);
  });
});
test('apelido novo é estável, diferente dos reais e não ofende', () => {
  const r = new Set(['neo', 'neu', 'nio'].map(chave));
  const a = criarApelido('neo', r, new Set());
  expect(a).toBe(criarApelido('neo', r, new Set()));
  expect(r.has(chave(a))).toBe(false);
  expect(['cu', 'puta', 'n1gga', 'm3rda'].every(apelidoOfensivo)).toBe(true);
});
