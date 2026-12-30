import { strToU8, zipSync } from 'fflate';
import type { MapaJson, Ponto } from '../src/motor/mapa';
/**
 * Mapa inventado no formato do pacote, para testar sem nenhum arquivo do CS2.
 * Sala de 40x20 com um degrau em x = 20: do lado alto (esquerda) se desce, mas só se sobe pela fileira y = 10.
 */
export function mapaInventado(): MapaJson {
  const l = 40, h = 20, idx: number[] = [], z: number[] = [], passa: number[] = [], nome: number[] = [];
  const VIZ = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const, chao = (x: number, y: number) => x > 0 && y > 0 && x < l - 1 && y < h - 1 && !(x === 30 && y === 5);
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    if (!chao(x, y)) continue;
    let m = 0; VIZ.forEach(([a, b], k) => { if (chao(x + a, y + b) && !(x === 20 && a < 0 && !(y === 10 && b === 0))) m |= 1 << k; });
    idx.push(y * l + x); z.push(x < 20 ? 120 : 0); passa.push(m); nome.push(x < 20 ? 0 : 1);
  }
  const n = idx.length, L = Math.ceil(n / 8), visao = new Uint8Array(L * n).fill(255);
  // Ninguém na coluna 5 enxerga a coluna 35, e vice-versa.
  idx.forEach((i, a) => idx.forEach((j, b) => { const p = i % l, q = j % l; if ((p === 5 && q === 35) || (p === 35 && q === 5)) visao[a * L + (b >> 3)]! &= ~(1 << (b & 7)); }));
  const linha = (x: number): Ponto[] => [4, 6, 8, 12, 14].map((y) => [x + 0.5, y + 0.5]), pos = (x: number) => [{ nome: 'Canto', p: [x + 0.5, 3.5] as Ponto, olhar: [20, 10] as Ponto }, { nome: 'Fundo', p: [x + 0.5, 16.5] as Ponto, olhar: [20, 10] as Ponto }];
  const ataque = (x: number) => ({ espera: linha(x), entrada: linha(x + 2), pos: linha(x + 3), smokes: [], flashes: [], molotovs: [] });
  return {
    id: 'inventado', nome: 'Inventado', largura: l, altura: h, areas: [], coberturas: [], neutras: ['Alto'], spawns: { TR: linha(3), CT: linha(36) },
    bombs: { A: { plante: [28, 2, 5, 5], centro: [29.5, 3.5] }, B: { plante: [28, 13, 5, 5], centro: [29.5, 15.5] } }, defesa: { A: pos(33), B: pos(34), meio: pos(26), avanco: pos(24) },
    ataque: { A: ataque(14), B: ataque(13), meio: { espera: linha(12), smokes: [], paraA: [22.5, 5.5], paraB: [22.5, 14.5] } },
    real: { idx, z, passa, nomes: ['Alto', 'Baixo'], nome, baixas: [5 * l + 30], visao, radar: { x: 0, y: 0, lado: 40 } },
  };
}
export function zipDe(j: MapaJson, info: object = {}, tirar = '', mais: Record<string, Uint8Array> = {}): Uint8Array {
  const { visao, ...real } = j.real!, a: Record<string, Uint8Array> = {
    'pacote.json': strToU8(JSON.stringify({ jogo: 'csmanager-cs2', versao: 1, criado: '2026-01-01', mapas: [j.id], ...info })),
    [`${j.id}/mapa.json`]: strToU8(JSON.stringify({ ...j, real })), [`${j.id}/visao.bin`]: visao,
    // Um pixel em WebP.
    [`${j.id}/radar.webp`]: Uint8Array.from(atob('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA'), (c) => c.charCodeAt(0)),
  };
  Object.assign(a, mais);
  if (tirar) delete a[tirar];
  return zipSync(a);
}
