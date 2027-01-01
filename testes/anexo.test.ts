import { describe, expect, test } from 'vitest';
import { Mapa, dist, type MapaJson } from '../src/motor/mapa';
import { Round } from '../src/motor/round';
import type { Combatente } from '../src/motor/tipos';
import { mapaInventado } from './mapa-real';

/** Dois andares iguais, um embaixo do outro. O de baixo fica na grade 20 m ao lado; só a ponta direita (x = 14) liga os dois. */
function doisAndares(): MapaJson {
  const l = 40, h = 12, VIZ = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const, sala = (x: number, y: number) => x >= 1 && x <= 14 && y >= 2 && y <= 9;
  const chao = (x: number, y: number) => sala(x, y) || sala(x - 20, y), idx: number[] = [], z: number[] = [], passa: number[] = [], nome: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) if (chao(x, y)) { idx.push(y * l + x); z.push(x < 20 ? 200 : 0); nome.push(x < 20 ? 0 : 1); passa.push(VIZ.reduce((m, [u, v], k) => (chao(x + u, y + v) ? m | (1 << k) : m), 0)); }
  const n = idx.length, L = Math.ceil(n / 8), visao = new Uint8Array(L * n).fill(255), fila = (x: number) => [3, 4, 5, 6, 7].map((y) => [x + 0.5, y + 0.5] as [number, number]);
  return { ...mapaInventado(), largura: l, altura: h, spawns: { TR: fila(2), CT: fila(32) }, bombs: { A: { plante: [8, 4, 3, 3], centro: [9.5, 5.5] }, B: { plante: [28, 4, 3, 3], centro: [29.5, 5.5] } },
    real: { idx, z, passa, nome, nomes: ['Cima', 'Baixo'], baixas: [], visao, radar: { x: 0, y: 0, lado: 40 }, anexo: { r: [20, 0, 20, 12], dx: 20, dy: 0, portas: [5 * l + 14, 5 * l + 34], cai: [8 * l + 3, 8 * l + 23] } } };
}
const m = new Mapa(doisAndares());
describe('andar desenhado à parte', () => {
  test('o caminho troca de andar pela passagem, e o trecho conta o passo de verdade', () => {
    const c = m.caminho(9.5, 5.5, 29.5, 5.5)!; let [x, y] = [9.5, 5.5], d = 0, trocas = 0;
    for (const [u, v] of c) { d += m.trecho(x, y, u, v); if (m.andar(x, y) !== m.andar(u, v)) { trocas++; expect([x, y, u, v]).toEqual([14.5, 5.5, 34.5, 5.5]); } x = u; y = v; }
    expect([x, y, trocas]).toEqual([29.5, 5.5, 1]); expect(d).toBeCloseTo(10, 5);
  });
  test('a queda só vale para baixo', () => {
    const conta = (c: [number, number][] | null, x: number, y: number) => c!.reduce((s, [u, v]) => { const d = m.trecho(s[1]!, s[2]!, u, v); return [s[0]! + d, u, v]; }, [0, x, y])[0]!;
    expect(conta(m.caminho(3.5, 7.5, 23.5, 7.5), 3.5, 7.5)).toBeLessThan(4); expect(conta(m.caminho(23.5, 7.5, 3.5, 7.5), 23.5, 7.5)).toBeGreaterThan(20);
  });
  test('quem está exatamente embaixo fica longe para decidir e perto para atirar', () => {
    expect(m.distancia(9.5, 5.5, 29.5, 5.5)).toBeCloseTo(10, 5); expect(m.junto(9.5, 5.5, 31.5, 5.5)).toEqual([11.5, 5.5]); expect(m.junto(31.5, 5.5, 9.5, 5.5)).toEqual([29.5, 5.5]);
    expect(m.distancia(2.5, 5.5, 9.5, 5.5)).toBe(dist(2.5, 5.5, 9.5, 5.5));
  });
  test('a fumaça de qualquer um dos andares tapa a visão entre eles', () => {
    const f = new Uint8Array(m.l * m.a); expect(m.ve(12.5, 5.5, 28.5, 5.5, f)).toBe(true); f[5 * m.l + 30] = 1; expect(m.ve(12.5, 5.5, 28.5, 5.5, f)).toBe(false); expect(m.ve(28.5, 5.5, 12.5, 5.5, f)).toBe(false);
  });
  test('rounds terminam e ninguém sai do chão ao trocar de andar', () => {
    const at = { mira: 60, reflexo: 60, entrada: 60, awp: 60, utilitario: 60, clutch: 60, posicionamento: 60, disciplina: 60, comunicacao: 60, lideranca: 60, consistencia: 60 };
    const time = (k: string): Combatente[] => (['entry', 'awp', 'lurker', 'suporte', 'igl'] as const).map((funcao, i) => ({ id: k + i, nick: k + i, funcao, atrib: at, arma: 'ak47', colete: 100, capacete: true, kit: false, granadas: ['smoke', 'fogo'] }));
    for (let s = 0; s < 6; s++) { const r = new Round(m, { tr: time('t'), ct: time('c'), planoTR: { tatica: 'executeB' }, planoCT: { tatica: '212' }, semente: s }); while (!r.fim) { r.tick(); for (const b of r.bonecos) expect(m.livre(b.x, b.y)).toBe(true); } }
  });
});

/** Um terceiro andar em cima do primeiro, com escada de 7 m, e uma queda de volta para 4 m ao lado. */
function tresAndares(): MapaJson {
  const j = doisAndares(), r = j.real!, l = 60, h = j.altura, idx: number[] = [], z: number[] = [], passa: number[] = [], nome: number[] = [], sala = (x: number) => (x >= 1 && x <= 14 ? 1 : x >= 21 && x <= 34 ? 2 : x >= 41 && x <= 54 ? 3 : 0);
  for (let y = 2; y <= 9; y++) for (let x = 0; x < l; x++) { const s = sala(x); if (!s) continue; idx.push(y * l + x); z.push([0, 200, 0, 490][s]!); nome.push(s - 1); passa.push([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].reduce((m, [u, v], k) => (sala(x + u!) === s && y + v! >= 2 && y + v! <= 9 ? m | (1 << k) : m), 0)); }
  const n = idx.length, mais = [{ nome: 'HEAVEN', r: [40, 0, 20, 12] as [number, number, number, number], dx: 40, dy: 0, sobe: 7, portas: [3 * l + 5, 3 * l + 45], cai: [8 * l + 50, 8 * l + 14] }];
  return { ...j, largura: l, altura: h, real: { ...r, idx, z, passa, nome, nomes: ['Cima', 'Baixo', 'Heaven'], visao: new Uint8Array(Math.ceil(n / 8) * n).fill(255), anexo: { ...r.anexo!, portas: [5 * l + 14, 5 * l + 34], cai: [] }, mais } };
}
describe('terceiro andar (Heaven)', () => {
  const t = new Mapa(tresAndares()), anda = (ax: number, ay: number, bx: number, by: number) => { let x = ax, y = ay, d = 0; for (const [u, v] of t.caminho(ax, ay, bx, by)!) { d += t.trecho(x, y, u, v); x = u; y = v; } return d; };
  test('cada andar tem seu número e a posição de verdade vale entre quaisquer dois', () => {
    expect([t.andar(5.5, 3.5), t.andar(25.5, 3.5), t.andar(45.5, 3.5)]).toEqual([0, 1, 2]);
    expect(t.junto(5.5, 3.5, 47.5, 3.5)).toEqual([7.5, 3.5]); expect(t.junto(25.5, 3.5, 47.5, 3.5)).toEqual([27.5, 3.5]);
    expect(t.distancia(25.5, 5.5, 45.5, 3.5)).toBeGreaterThan(t.distancia(5.5, 5.5, 45.5, 3.5));
  });
  test('subir conta a escada; descer pode ser pela queda, que não serve para subir', () => {
    expect(anda(5.5, 3.5, 45.5, 3.5)).toBeCloseTo(7, 5); expect(t.demora(5.5, 3.5, 45.5, 3.5)).toBeCloseTo(7 / 4, 5);
    expect(anda(50.5, 8.5, 14.5, 8.5)).toBeLessThan(8); expect(anda(14.5, 8.5, 50.5, 8.5)).toBeGreaterThan(18);
  });
  test('do alto se atira por cima da fumaça do chão, menos na de perto do alvo', () => {
    const f = new Uint8Array(t.l * t.a), ve = () => t.ve(42.5, 5.5, 13.5, 5.5, f);
    expect(ve()).toBe(true); f[5 * t.l + 4] = 1; expect(ve()).toBe(true); f[5 * t.l + 12] = 1; expect(ve()).toBe(false); expect(t.ve(13.5, 5.5, 42.5, 5.5, f)).toBe(false);
    f.fill(0); f[5 * t.l + 44] = 1; expect(ve()).toBe(false);
  });
  test('quem sobe fica na escada pelo tempo dela', () => {
    const at = { mira: 60, reflexo: 60, entrada: 60, awp: 60, utilitario: 60, clutch: 60, posicionamento: 60, disciplina: 60, comunicacao: 60, lideranca: 60, consistencia: 60 };
    const time = (k: string): Combatente[] => (['entry', 'awp', 'lurker', 'suporte', 'igl'] as const).map((funcao, i) => ({ id: k + i, nick: k + i, funcao, atrib: at, arma: 'ak47', colete: 100, capacete: true, kit: false, granadas: [] }));
    const r = new Round(t, { tr: time('t'), ct: time('c'), planoTR: { tatica: 'executeB' }, planoCT: { tatica: '212' }, semente: 3 }), b = r.bonecos[5]!, mover = (r as unknown as { mover(b: unknown, f: number): void }).mover.bind(r);
    b.x = 5.5; b.y = 3.5; b.caminho = [[45.5, 3.5]]; let n = 0; while (t.andar(b.x, b.y) === 0 && n < 99) { mover(b, 1); n++; }
    expect(n).toBe(35); expect([b.x, b.y]).toEqual([45.5, 3.5]);
  });
});
