import { expect, test } from 'vitest';
import { colocarNomes, type Limites, type Pessoa } from '../src/render/rotulos';
const lim: Limites = [0, 0, 390, 384], H = 15;
const conferir = (g: Pessoa[]) => {
  const n = colocarNomes(g, 14, H, lim);
  expect(n.length).toBe(g.length);
  n.forEach((a, k) => {
    const A = g.find((p) => p.i === a.i)!;
    expect(a.x - A.l / 2).toBeGreaterThanOrEqual(0); expect(a.x + A.l / 2).toBeLessThanOrEqual(390); expect(a.y).toBeGreaterThanOrEqual(H / 2); expect(a.y).toBeLessThanOrEqual(384 - H / 2);
    for (const b of n.slice(k + 1)) { const B = g.find((p) => p.i === b.i)!; expect(Math.abs(a.x - b.x) >= (A.l + B.l) / 2 || Math.abs(a.y - b.y) >= H).toBe(true); }
  });
};
test('nomes nunca se sobrepõem, nem com os dez jogadores no mesmo ponto ou num canto', () => {
  for (const [x, y] of [[195, 190], [3, 3], [388, 380], [2, 200]] as const) conferir(Array.from({ length: 10 }, (_, i) => ({ i, x: x + (i % 3), y: y + (i % 4), l: 40 + i * 4 })));
});
test('nomes nunca se sobrepõem em posições variadas', () => {
  let s = 7; const r = () => (s = (s * 48271) % 2147483647) / 2147483647;
  for (let k = 0; k < 300; k++) { const cx = r() * 390, cy = r() * 384; conferir(Array.from({ length: 10 }, (_, i) => ({ i, x: Math.min(390, Math.max(0, cx + (r() - 0.5) * 120)), y: Math.min(384, Math.max(0, cy + (r() - 0.5) * 120)), l: 30 + r() * 45 }))); }
});
test('o nome não fica trocando de lado por diferença pequena', () => {
  const antes = new Map<number, number>(), lados = new Set<number>();
  for (let k = 0; k < 40; k++) { const [a] = colocarNomes([{ i: 0, x: 200, y: 200, l: 50 }, { i: 1, x: 200 + Math.sin(k) * 0.5, y: 236, l: 50 }], 14, H, lim, antes); lados.add(Math.round(a!.y / 10)); }
  expect(lados.size).toBe(1);
});
