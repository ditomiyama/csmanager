import { test } from 'vitest';
import { rodarLote } from './apoio';

test('rounds 750 a 999 rodam sem travar', () => rodarLote(750, 1000), 60_000);
