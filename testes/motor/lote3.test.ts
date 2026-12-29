import { test } from 'vitest';
import { rodarLote } from './apoio';

test('rounds 500 a 749 rodam sem travar', () => rodarLote(500, 750), 60_000);
