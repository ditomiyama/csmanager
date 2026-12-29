import { test } from 'vitest';
import { rodarLote } from './apoio';

test('rounds 0 a 249 rodam sem travar', () => rodarLote(0, 250), 60_000);
