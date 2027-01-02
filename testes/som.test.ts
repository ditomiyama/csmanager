import { expect, test } from 'vitest';
import type { Quadro } from '../src/motor/quadro';
import { ARMAS, type ArmaId, type Evento } from '../src/motor/tipos';
import { passoDoBipe, somDaArma, toquesDe } from '../src/som/sons';

const q = { b: Array.from({ length: 10 }, (_, i) => ({ x: i, y: 2, arma: i === 1 ? 'awp' : i < 5 ? 'ak47' : 'm4a1s' })) } as unknown as Quadro;
const kill = (t: number, de: number, em: number, hs = false): Evento => ({ t, tipo: 'kill', de, em, arma: 'ak47', hs, cego: false, trade: false, abertura: false, assist: -1 });
const sons = (e: Evento[], vel = 1) => toquesDe(e, 0, 10, q, 'TR', vel).map((x) => x.som);

test('toda arma tem som, e as silenciadas soam diferente', () => {
  for (const a of Object.keys(ARMAS) as ArmaId[]) expect(somDaArma(a)).toBeTruthy();
  expect(['usp', 'm4a1s', 'ak47', 'awp', 'mac10', 'glock'].map((a) => somDaArma(a as ArmaId))).toEqual(['silenciada', 'rifleMudo', 'rifle', 'sniper', 'smg', 'pistola']);
});
test('abate nosso, na cabeça e baixa nossa são sons diferentes; o fim depende do lado', () => {
  expect(sons([kill(1, 0, 6), kill(2, 0, 7, true), kill(3, 8, 2, true)])).toEqual(['abate', 'cabeca', 'baixa']);
  const fim: Evento = { t: 5, tipo: 'fim', vencedor: 'CT', motivo: 'tempo' };
  expect(sons([fim])).toEqual(['perdeu']); expect(toquesDe([fim], 0, 10, q, 'CT', 1)[0]!.som).toBe('venceu');
});
test('cada evento toca uma vez só e a velocidade alta corta tiros', () => {
  const tiros = Array.from({ length: 8 }, (_, i): Evento => ({ t: 5, tipo: 'tiro', de: i, x: 0, y: 0, acerto: false }));
  expect(sons(tiros)).toHaveLength(3); expect(sons(tiros, 4)).toHaveLength(1);
  expect(toquesDe(tiros, 5, 9, q, 'TR', 1)).toEqual([]);
});
test('a rotação do rival não faz barulho nenhum', () => { expect(sons([{ t: 3, tipo: 'fase', texto: 'rotacao:A' }, { t: 4, tipo: 'fase', texto: 'entrada:B' }, { t: 5, tipo: 'fase', texto: 'igl:CT:9:salva' }])).toEqual([]); });
test('o bipe da C4 acelera', () => { expect([40, 20, 5, 1].map(passoDoBipe)).toEqual([1, 0.5, 0.15, 0.15]); });
test('com o pacote, cada arma usa o próprio som e o locutor narra plantar, desarmar e o fim', () => {
  const de = (e: Evento[]) => toquesDe(e, 0, 10, q, 'TR', 1);
  expect(de([{ t: 1, tipo: 'tiro', de: 0, x: 0, y: 0, acerto: false }, { t: 2, tipo: 'tiro', de: 1, x: 0, y: 0, acerto: false }]).map((x) => x.real)).toEqual(['arma-ak47', 'arma-awp']);
  expect(de([kill(1, 0, 6), kill(2, 8, 2, true)]).map((x) => x.real)).toEqual(['morte', 'cabeca']);
  const c4 = (acao: 'plantou' | 'desarmou' | 'explodiu') => de([{ t: 3, tipo: 'c4', acao } as Evento])[0]!.voz;
  expect([c4('plantou'), c4('desarmou'), c4('explodiu')]).toEqual(['voz-plantou', 'voz-desarmou', undefined]);
  for (const meu of ['TR', 'CT'] as const) expect(toquesDe([{ t: 5, tipo: 'fim', vencedor: 'CT', motivo: 'tempo' }], 0, 10, q, meu, 1)[0]!.voz).toBe('voz-ct');
});
