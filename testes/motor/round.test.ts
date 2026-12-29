import { Mapa } from '../../src/motor/mapa';
import { expect, test } from 'vitest';
import { Round } from '../../src/motor/round';
import { entrada, miragem, time } from './apoio';

const jogar = (s: number, ordem = false) => {
  const r = new Round(miragem, entrada(s));
  while (!r.fim) { if (ordem && r.t === 200) r.ordenar('TR', 'executa'); r.tick(); }
  return JSON.stringify([r.fim, r.eventos]);
};
test('mesma semente e mesmas ordens dão o mesmo round, evento por evento', () => {
  for (let s = 0; s < 15; s++) {
    expect(jogar(s)).toBe(jogar(s));
    expect(jogar(s, true)).toBe(jogar(s, true));
  }
  expect(jogar(1)).not.toBe(jogar(2));
}, 30_000);
test('a ordem do técnico muda o round', () => {
  expect([5, 6, 7, 10].some((s) => jogar(s) !== jogar(s, true))).toBe(true);
});
test('time melhor vence bem mais', () => {
  let v = 0;
  for (let s = 0; s < 120; s++) {
    const e = entrada(s), forteTR = s % 2 === 0;
    e.tr = time('TR', forteTR ? 85 : 45); e.ct = time('CT', forteTR ? 45 : 85);
    if ((new Round(miragem, e).rodar().vencedor === 'TR') === forteTR) v++;
  }
  expect(v / 120).toBeGreaterThan(0.65);
}, 30_000);

/** Pátio aberto só para teste: mudar um mapa do jogo não mexe aqui. */
const patio = new Mapa({ ...miragem.json, areas: [{ nome: 'Pátio', r: [1, 1, 78, 62] }], blocos: [], coberturas: [] });
/** Round parado, para testar um utilitário de cada vez. */
const cena = () => {
  type Aberto = Pick<Round, 'bonecos' | 'fogos'> & { detonar(p: object): void; perceber(): void };
  const r = new Round(patio, entrada(3)) as unknown as Aberto;
  r.bonecos.forEach((b) => { b.vivo = b.i === 0 || b.i === 5; });
  const [a, b] = [r.bonecos[0]!, r.bonecos[5]!];
  Object.assign(a, { x: 48.5, y: 32.5, ang: Math.PI }); Object.assign(b, { x: 34.5, y: 32.5, ang: 0 });
  const joga = (granada: string, ax: number, ay: number, de = 0) => r.detonar({ granada, de, ox: 0, oy: 0, ax, ay, t0: 0, t1: 0 });
  return { r, a, b, joga };
};
test('smoke bloqueia a visão e a HE abre um buraco', () => {
  const { r, b, joga } = cena();
  r.perceber(); expect(b.ve[0]).toBe(true);
  joga('smoke', 41.5, 32.5);
  r.perceber(); expect(b.ve[0]).toBe(false);
  for (const x of [38.5, 41.5, 44.5]) joga('he', x, 32.5);
  r.perceber(); expect(b.ve[0]).toBe(true);
});
test('flash cega quem olha muito mais do que quem está de costas', () => {
  const frente = cena(), costas = cena();
  costas.b.ang = Math.PI;
  frente.joga('flash', 40.5, 32.5); costas.joga('flash', 40.5, 32.5);
  expect(frente.b.cego).toBeGreaterThan(costas.b.cego * 2);
  frente.r.perceber(); expect(frente.b.ve[0]).toBe(false);
});
test('HE fere mais de perto e menos com colete', () => {
  const p = cena(), l = cena(), c = cena();
  p.b.colete = 0; l.b.colete = 0;
  p.joga('he', 35.5, 32.5); l.joga('he', 39.5, 32.5); c.joga('he', 35.5, 32.5);
  expect(p.b.vida).toBeLessThan(l.b.vida);
  expect(c.b.vida).toBeGreaterThan(p.b.vida);
});
test('smoke apaga o molotov, e molotov não pega dentro da smoke', () => {
  const { r, joga } = cena();
  joga('fogo', 40.5, 32.5); expect(r.fogos.length).toBe(1);
  joga('smoke', 40.5, 32.5); expect(r.fogos.length).toBe(0);
  joga('fogo', 40.5, 32.5); expect(r.fogos.length).toBe(0);
});
