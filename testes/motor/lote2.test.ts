import { test } from 'vitest';
import { rodarLote } from './apoio';

test('rounds 250 a 499 rodam sem travar', () => rodarLote(250, 500), 60_000);
