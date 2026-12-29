import { expect, test } from 'vitest';
import { ControleAtualizacao } from '../src/ui/atualizacao';

test('versão nova durante a partida só avisa depois que ela termina', () => {
  const c = new ControleAtualizacao();
  const vistos: boolean[] = [];
  c.ouvir((m) => vistos.push(m));
  c.definirPartida(true);
  c.novaVersao();
  expect(c.mostrarAviso).toBe(false);
  c.definirPartida(false);
  expect(c.mostrarAviso).toBe(true);
  expect(vistos).toEqual([false, false, false, true]);
});
