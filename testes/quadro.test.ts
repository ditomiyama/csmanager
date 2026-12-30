import { expect, test } from 'vitest';
import { planejar } from '../src/render/quadro-tatico';
import { miragem, TATICAS_CT, TATICAS_TR, time } from './motor/apoio';

test('o quadro desenha todas as táticas dos dois lados', () => {
  for (const bomb of ['A', 'B'] as const) {
    for (const tatica of TATICAS_TR) { const p = planejar(miragem, 'TR', time('TR'), { tatica }, bomb); expect(p.gente, tatica).toHaveLength(5); for (const q of p.gente) expect(q.entra.length, tatica).toBeGreaterThan(1); }
    for (const tatica of TATICAS_CT) { const p = planejar(miragem, 'CT', time('CT'), { tatica }, bomb); expect(p.gente, tatica).toHaveLength(5); for (const q of p.gente) expect(miragem.livre(...q.onde), tatica).toBe(true); }
  }
});
