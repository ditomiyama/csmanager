import { describe, expect, test } from 'vitest';
import { abrirPacote } from '../src/dados/pacote';
import { Mapa, dist, type MapaJson } from '../src/motor/mapa';
import { projecaoPlana } from '../src/render/projecao';
import { mapaInventado, zipDe } from './mapa-real';

/** Uma rua no chão (y de 8 a 11) passa por baixo de uma ponte (x de 13 a 16, 5 m acima). Uma não leva à outra. */
function comPonte(): MapaJson {
  const l = 40, h = 20, VIZ = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
  const rua = (x: number, y: number) => y >= 8 && y <= 11 && x >= 1 && x <= 38, ponte = (x: number, y: number) => x >= 13 && x <= 16 && y >= 1 && y <= 18;
  const idx: number[] = [], z: number[] = [], passa: number[] = [], nome: number[] = [], b = { idx: [] as number[], z: [] as number[], passa: [] as number[], nome: [] as number[] };
  const bits = (f: typeof rua, x: number, y: number) => VIZ.reduce((m, [u, v], k) => (f(x + u, y + v) ? m | (1 << k) : m), 0);
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    const p = ponte(x, y), r = rua(x, y); if (!p && !r) continue;
    idx.push(y * l + x); z.push(p ? 200 : 0); passa.push(bits(p ? ponte : rua, x, y)); nome.push(p ? 0 : 1);
    if (p && r) { b.idx.push(y * l + x); b.z.push(0); b.passa.push(bits(rua, x, y)); b.nome.push(1); }
  }
  // Só se vê quem está no mesmo piso.
  const alt = [...z, ...b.z], n = alt.length, L = Math.ceil(n / 8), visao = new Uint8Array(L * n);
  for (let p = 0; p < n; p++) for (let q = 0; q < n; q++) if (alt[p] === alt[q]) visao[p * L + (q >> 3)]! |= 1 << (q & 7);
  const j = mapaInventado(), linha = (x: number) => [8, 9, 10, 11, 8].map((y, k) => [x + 0.5 + (k === 4 ? 1 : 0), y + 0.5] as [number, number]);
  return {
    ...j, spawns: { TR: linha(2), CT: linha(35) }, bombs: { A: { plante: [28, 8, 3, 3], centro: [29.5, 9.5] }, B: { plante: [22, 8, 3, 3], centro: [23.5, 9.5] } },
    real: { idx, z, passa, nome, nomes: ['Ponte', 'Rua'], baixas: [], baixo: b, visao, radar: { x: 0, y: 0, lado: 40 }, cenario: { x: 0, y: 0, l: 40, a: 20, k: 0.42, h0: 0 } },
  };
}
const j = comPonte(), m = new Mapa(j);
/** Anda pelo caminho como o jogador, passo a passo, e devolve por onde passou. */
function andar(de: [number, number], ate: [number, number], baixo = false, ateBaixo = false) {
  let [x, y] = de, b = baixo; const passos: boolean[] = [];
  for (const [u, v] of m.caminho(x, y, ...ate, undefined, baixo, ateBaixo) ?? []) for (let d = dist(x, y, u, v); d > 0; d = dist(x, y, u, v)) {
    const k = Math.min(1, 0.3 / d), nx = x + (u - x) * k, ny = y + (v - y) * k; b = m.desce(x, y, b, nx, ny); [x, y] = k === 1 ? [u, v] : [nx, ny]; passos.push(b);
  }
  return { x, y, b, passos };
}
describe('passagem por baixo de uma ponte', () => {
  test('quem vem pela rua passa por baixo e sai do outro lado', () => {
    const r = andar([3.5, 9.5], [35.5, 10.5]);
    expect([r.x, r.y, r.b]).toEqual([35.5, 10.5, false]); expect(r.passos.some(Boolean)).toBe(true);
  });
  test('quem vem pela ponte continua em cima', () => {
    const r = andar([14.5, 2.5], [15.5, 17.5]);
    expect([r.x, r.y]).toEqual([15.5, 17.5]); expect(r.passos.some(Boolean)).toBe(false);
  });
  test('não se pula de um piso para o outro', () => {
    expect(m.caminho(3.5, 9.5, 14.5, 2.5)).toBeNull();
    expect(m.caminho(3.5, 9.5, 14.5, 9.5)).toBeNull(); // o ponto pedido é o de cima
    expect(andar([3.5, 9.5], [14.5, 9.5], false, true).b).toBe(true);
    expect(andar([14.5, 9.5], [3.5, 9.5], true).x).toBe(3.5);
    expect(m.caminhaReto(3.5, 9.5, 14.5, 9.5)).toBe(false);
    expect(m.caminhaReto(3.5, 9.5, 14.5, 9.5, false, true)).toBe(true);
  });
  test('no mesmo ponto, em pisos diferentes, um não vê o outro', () => {
    expect(m.ve(14.5, 9.5, 14.5, 9.5, undefined, false, true)).toBe(false);
    expect(m.ve(3.5, 9.5, 14.5, 9.5, undefined, false, true)).toBe(true);
    expect(m.ve(3.5, 9.5, 14.5, 9.5)).toBe(false);
    expect([m.nomeArea(14.5, 9.5), m.nomeArea(14.5, 9.5, true)]).toEqual(['Ponte', 'Rua']);
  });
  test('fumaça na ponte não tapa quem está na rua', () => {
    const f = new Uint8Array(m.celulas.length); f[9 * 40 + 14] = 1;
    expect(m.ve(3.5, 9.5, 15.5, 9.5, f, false, true)).toBe(true);
    expect(m.ve(13.5, 9.5, 16.5, 9.5, f)).toBe(false);
  });
  test('na tela, quem está embaixo aparece na altura da rua, sem salto na entrada', () => {
    const p = projecaoPlana(j);
    expect(p.ponto(14.5, 9.5).y).toBeLessThan(p.ponto(14.5, 9.5, 0, true).y - 2);
    expect(p.ponto(12.95, 9.5).y).toBeCloseTo(p.ponto(13.05, 9.5, 0, true).y, 3);
  });
  test('o pacote com ponte é aceito, e o incompleto é recusado', () => {
    expect(abrirPacote(zipDe(j)).mapas[0]!.json.real!.baixo!.idx.length).toBe(16);
    expect(() => abrirPacote(zipDe({ ...j, real: { ...j.real!, baixo: { ...j.real!.baixo!, z: [] } } }))).toThrow(/andar de baixo/);
  });
});
