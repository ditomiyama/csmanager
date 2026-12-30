import { expect, test } from 'vitest';
import { Mapa } from '../../src/motor/mapa';
import { Round, valorDaArma, type NoChao } from '../../src/motor/round';
import { ARMAS, type ArmaId, type Granada } from '../../src/motor/tipos';
import { entrada, miragem } from './apoio';

const patio = new Mapa({ ...miragem.json, areas: [{ nome: 'Pátio', r: [1, 1, 78, 62] }], blocos: [], coberturas: [] });
type Aberto = Pick<Round, 'bonecos' | 'chao' | 'eventos' | 't'> & { agir(b: Round['bonecos'][number]): void };
/** Um jogador sozinho, com um item a 5 m. */
const buscar = (i: number, arma: ArmaId, item: NoChao['item'], granadas: Granada[] = [], longe = 5) => {
  const r = new Round(patio, entrada(3)) as unknown as Aberto;
  r.bonecos.forEach((b) => { b.vivo = b.i === i; });
  const b = r.bonecos[i]!; Object.assign(b, { x: 30.5, y: 30.5, granadas: granadas.slice(), caminho: [], meta: null }); b.c.arma = arma; b.c.kit = false;
  r.chao.push({ x: 30.5 + longe, y: 30.5, item, bala: 9 });
  for (r.t = 1; r.t < 120; r.t++) r.agir(b);
  return { r, b };
};
test('troca por arma melhor e deixa a velha no chão', () => {
  const { r, b } = buscar(0, 'galil', 'ak47');
  expect(b.c.arma).toBe('ak47'); expect(b.bala).toBeLessThanOrEqual(30); expect(r.chao.map((c) => c.item)).toEqual(['galil']);
  expect(r.eventos.some((e) => e.tipo === 'pegou' && e.item === 'ak47')).toBe(true);
});
test('não troca por arma pior ou igual, nem atravessa o mapa', () => {
  expect(buscar(0, 'ak47', 'mac10').b.c.arma).toBe('ak47'); expect(buscar(0, 'ak47', 'galil').b.c.arma).toBe('ak47');
  expect(buscar(0, 'glock', 'ak47', [], 25).b.c.arma).toBe('glock');
  expect(valorDaArma('awp', 'awp')).toBeGreaterThan(valorDaArma('m4a1s', 'awp')); expect(valorDaArma('awp', 'entry')).toBeLessThan(valorDaArma('ak47', 'entry'));
});
test('pega granada que falta, respeita o limite, e só o CT pega o kit', () => {
  expect(buscar(0, 'ak47', 'smoke').b.granadas).toEqual(['smoke']);
  expect(buscar(0, 'ak47', 'smoke', ['smoke']).b.granadas).toEqual(['smoke']);
  expect(buscar(0, 'ak47', 'he', ['smoke', 'flash', 'flash', 'fogo']).b.granadas).toHaveLength(4);
  expect(buscar(6, 'm4a1s', 'kit').b.c.kit).toBe(true); expect(buscar(0, 'ak47', 'kit').b.c.kit).toBe(false);
});
test('dois TR à mesma distância da C4: um só busca, e ela é recolhida', () => {
  // O CT fica numa sala fechada, para ninguém parar e trocar tiro.
  const sala = new Mapa({ ...patio.json, areas: [{ nome: 'P', r: [10, 10, 60, 50] }, { nome: 'S', r: [1, 1, 4, 4] }] }), r = new Round(sala, entrada(3));
  r.bonecos.forEach((b) => { b.vivo = b.i < 2 || b.i === 5; });
  Object.assign(r.bonecos[0]!, { x: 20.5, y: 30.5 }); Object.assign(r.bonecos[1]!, { x: 50.5, y: 30.5 }); Object.assign(r.bonecos[5]!, { x: 2.5, y: 2.5, ang: Math.PI, caminho: [], meta: null });
  Object.assign(r.c4, { com: -1, x: 35.5, y: 30.5 });
  for (let k = 0; k < 120 && r.c4.com < 0 && !r.fim; k++) r.tick();
  expect(r.c4.com).toBeGreaterThanOrEqual(0);
});
test('em rounds completos: limites valem, itens são recolhidos e a C4 caída volta para alguém', () => {
  let armas = 0, granadas = 0, caiu = 0, voltou = 0;
  for (let s = 0; s < 60; s++) {
    const r = new Round(miragem, entrada(s)); let desde = -1;
    while (!r.fim) {
      r.tick();
      for (const b of r.bonecos) if (b.granadas.length > 4 || b.granadas.filter((g) => g === 'flash').length > 2) throw new Error('granadas demais');
      if (r.c4.com < 0 && !r.c4.plantada && r.vivos('TR') > 0) { if (desde < 0) desde = r.t; if (r.t - desde === 200) caiu++; } else { if (desde >= 0 && r.c4.com >= 0) voltou++; desde = -1; }
    }
    for (const e of r.eventos) if (e.tipo === 'pegou') { if (e.item in ARMAS) armas++; else granadas++; }
  }
  expect(granadas).toBeGreaterThan(20); expect(voltou).toBeGreaterThan(caiu);
}, 30_000);
