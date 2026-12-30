import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import rostos from '../src/dados/rostos.json';
import { aparencia, numeroDaFoto } from '../src/render/retrato';
const ids = (JSON.parse(readFileSync('public/data/atual.json', 'utf8')) as { times: { jogadores: { id: string }[] }[] }).times.flatMap((t) => t.jogadores.map((j) => j.id));
test('cada jogador dos times tem uma foto só dele', () => {
  const n = ids.map(numeroDaFoto);
  expect(new Set(n).size).toBe(ids.length); expect(Math.max(...n)).toBeLessThan(rostos.total - 96);
});
test('quem surge na carreira usa as fotos de reserva, sempre a mesma', () => {
  for (let i = 0; i < 500; i++) { const id = `jovem-${i}`, n = numeroDaFoto(id); expect(n).toBeGreaterThanOrEqual(rostos.total - 96); expect(n).toBeLessThan(rostos.total); expect(numeroDaFoto(id)).toBe(n); }
});
test('toda foto tem folha, máscara da camisa e aparência para o boneco', () => {
  expect(rostos.jeito.length).toBe(rostos.total);
  for (let f = 0; f < rostos.total / 48; f++) for (const s of ['', 'm']) expect(existsSync(`public/rostos/${f}${s}.webp`)).toBe(true);
  for (const id of ids) expect(aparencia(id).pele).toMatch(/^#[0-9a-f]{6}$/);
});
