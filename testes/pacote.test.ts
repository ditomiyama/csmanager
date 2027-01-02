import { strToU8, zipSync } from 'fflate';
import { describe, expect, test } from 'vitest';
import { abrirPacote } from '../src/dados/pacote';
import { Mapa } from '../src/motor/mapa';
import { projecaoPlana } from '../src/render/projecao';
import { Round } from '../src/motor/round';
import { miragem } from './motor/apoio';
import { mapaInventado, zipDe } from './mapa-real';

const j = mapaInventado(), m = new Mapa(j);
describe('mapa do pacote no motor', () => {
  test('desce do degrau em qualquer lugar, mas só sobe pela escada', () => {
    expect(m.caminhaReto(15.5, 5.5, 25.5, 5.5)).toBe(true);
    expect(m.caminhaReto(25.5, 5.5, 15.5, 5.5)).toBe(false);
    const c = m.caminho(25.5, 5.5, 15.5, 5.5)!;
    expect(c.some(([, y]) => Math.floor(y) === 10)).toBe(true);
    let [x, y] = [25.5, 5.5];
    for (const [a, b] of c) { expect(m.caminhaReto(x, y, a, b)).toBe(true); [x, y] = [a, b]; }
  });
  test('a visão vem da tabela e a smoke ainda tapa', () => {
    expect(m.ve(5.5, 8.5, 35.5, 8.5)).toBe(false);
    expect(m.ve(6.5, 8.5, 35.5, 8.5)).toBe(true);
    const f = new Uint8Array(m.celulas.length); f[8 * 40 + 20] = 1;
    expect(m.ve(6.5, 8.5, 35.5, 8.5, f)).toBe(false);
  });
  test('cobertura baixa, nome do lugar e fogo que não troca de andar', () => {
    expect(m.livre(30.5, 5.5)).toBe(false);
    expect(m.protegido(36.5, 5.5, 29.5, 5.5)).toBe(true);
    expect([m.nomeArea(10, 5), m.nomeArea(25, 5), m.nomeArea(0, 0)]).toEqual(['Alto', 'Baixo', '']);
    expect(m.espalhar(18.5, 5.5, 60, 5).every((i) => i % 40 < 20)).toBe(true);
  });
  test('o round roda até o fim', () => {
    const time = (l: string) => [0, 1, 2, 3, 4].map((i) => ({ id: l + i, nick: l + i, funcao: 'entry' as const, atrib: { mira: 60, reflexo: 60, entrada: 60, awp: 60, utilitario: 60, clutch: 60, posicionamento: 60, disciplina: 60, comunicacao: 60, lideranca: 60, consistencia: 60 }, arma: 'ak47' as const, colete: 100, capacete: true, kit: false, granadas: [] }));
    const r = new Round(m, { tr: time('T'), ct: time('C'), planoTR: { tatica: 'executeA' }, planoCT: { tatica: '212' }, semente: 5 }).rodar();
    expect(['TR', 'CT']).toContain(r.vencedor);
  });
});

describe('abrir o pacote', () => {
  test('aceita o pacote certo', () => {
    const p = abrirPacote(zipDe(j));
    expect(p.mapas.map((x) => x.json.nome)).toEqual(['Inventado']);
    expect(p.mapas[0]!.json.real!.visao).toEqual(j.real!.visao);
  });
  test('cenário 3D só vale com imagem e medidas; sem um dos dois, fica o radar', () => {
    const medidas = { x: -5, y: -11, l: 50, a: 34, k: 0.42, h0: 1 }, com = { ...j, real: { ...j.real!, cenario: medidas } }, img = { 'inventado/cenario.webp': new Uint8Array([1, 2]) };
    const cheio = abrirPacote(zipDe(com, {}, '', img)).mapas[0]!, semImagem = abrirPacote(zipDe(com)).mapas[0]!, semMedidas = abrirPacote(zipDe(j, {}, '', img)).mapas[0]!;
    expect([cheio.cenario?.length, cheio.json.real!.cenario]).toEqual([2, medidas]);
    for (const m of [semImagem, semMedidas]) expect([m.cenario, m.json.real!.cenario]).toEqual([undefined, undefined]);
    // Quem está mais alto aparece mais acima na tela.
    const p = projecaoPlana(cheio.json); expect(p.ponto(10.5, 10.5).y).toBeCloseTo(p.ponto(30.5, 10.5).y - 120 * 0.0254 * 0.42, 3);
  });
  test.each<[string, () => Uint8Array, RegExp]>([
    ['não é zip', () => strToU8('oi'), /não é um zip/],
    ['outro zip', () => zipSync({ 'foto.txt': strToU8('x') }), /não é o pacote/],
    ['json de outro jogo', () => zipDe(j, { jogo: 'x' }), /não é o pacote/],
    ['versão nova', () => zipDe(j, { versao: 99 }), /Atualize o jogo/],
    ['versão velha', () => zipDe(j, { versao: 0 }), /antigo/],
    ['sem mapas', () => zipDe(j, { mapas: [] }), /nenhum mapa/],
    ['mapa que não veio', () => zipDe(j, { mapas: ['inventado', 'de_x'] }), /faltam arquivos do mapa de_x/],
    ['sem a visão', () => zipDe(j, {}, 'inventado/visao.bin'), /incompleto/],
    ['visão cortada', () => zipDe({ ...j, real: { ...j.real!, visao: j.real!.visao.slice(9) } }), /visão incompleta/],
    ['spawn na parede', () => zipDe({ ...j, spawns: { ...j.spawns, TR: j.spawns.TR.map(() => [0.5, 0.5]) } }), /fora do chão/],
    ['Heaven sem passagem', () => zipDe({ ...j, real: { ...j.real!, mais: [{ nome: 'HEAVEN', r: [0, 0, 2, 2], dx: 1, dy: 1, portas: [] }] } }), /andar à parte incompleto/],
    ['mapa sem dados reais', () => zipDe({ ...miragem.json, id: 'inventado', real: { ...j.real!, idx: [] } }), /dados faltando/],
  ])('recusa: %s', (_, zip, erro) => { expect(() => abrirPacote(zip())).toThrow(erro); });
});

test('sons do CS2 são opcionais, e só entra o que é WAV de verdade', () => {
  const wav = new Uint8Array(60); wav.set(strToU8('RIFF'), 0); wav.set(strToU8('WAVE'), 8);
  const j = mapaInventado();
  expect(abrirPacote(zipDe(j)).sons).toBeUndefined();
  expect(Object.keys(abrirPacote(zipDe(j, {}, '', { 'sons/voz-plantou.wav': wav, 'sons/arma-awp.wav': new Uint8Array(60), 'sons/nota.txt': wav })).sons!)).toEqual(['voz-plantou']);
});
