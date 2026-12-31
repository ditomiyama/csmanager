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
    for (const [u, v] of c) { d += m.trecho(x, y, u, v); if (m.noAnexo(x, y) !== m.noAnexo(u, v)) { trocas++; expect([x, y, u, v]).toEqual([14.5, 5.5, 34.5, 5.5]); } x = u; y = v; }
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
