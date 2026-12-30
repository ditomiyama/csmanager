import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

/** Classes que uma folha estiliza sozinhas no começo do seletor (`.faixa {`, `.faixa b {`). */
const donas = (arquivo: string) => {
  const css = readFileSync(arquivo, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  return new Set([...css.matchAll(/(?:^|[{},])\s*\.([a-z][\w-]*)(?=[^{};]*\{)/g)].map((m) => m[1]!));
};

test('a carreira e o resto do jogo não disputam o mesmo nome de classe', () => {
  const jogo = donas('src/ui/estilo.css'), carreira = donas('src/ui/carreira.css');
  expect(jogo.size).toBeGreaterThan(40);
  // Só somam regras de propósito: .tela.carreira e o que vive dentro de .elenco.
  expect([...carreira].filter((c) => jogo.has(c) && !['elenco', 'tela'].includes(c))).toEqual([]);
});
