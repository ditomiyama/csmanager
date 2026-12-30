import { expect, test } from 'vitest';
import { dist } from '../../src/motor/mapa';
import { Round } from '../../src/motor/round';
import type { TaticaTR } from '../../src/motor/tipos';
import { entrada, miragem } from './apoio';

/** Quem leva a C4 espera na porta enquanto um companheiro já segura um ângulo fora do centro do bomb. */
test('3 contra 2 com tempo: a C4 entra logo, sem esperar os últimos segundos', () => {
  const taticas: TaticaTR[] = ['executeA', 'executeB', 'splitA', 'splitB', 'default', 'meio'];
  for (let s = 0; s < 18; s++) {
    const e = entrada(s); e.planoTR = { ...e.planoTR, tatica: taticas[s % 6]! };
    const r = new Round(miragem, e), c = r.c4.com, x = r as unknown as { faseTR: string; pensarTR(): void };
    const outros = r.bonecos.filter((b) => b.lado === 'TR' && b.i !== c);
    r.bonecos.forEach((b) => { if (b.lado === 'CT' ? b.i > 6 : outros.indexOf(b) > 1) b.vivo = false; });
    x.faseTR = 'entrar';
    // C4 na porta e os outros dois já nas posições, a mais de 14 m do centro.
    const alvo = miragem.json.bombs[r.guiaTR.bomb].centro, leva = r.bonecos[c]!, p = r.guiaTR.papeis[c]!;
    [leva.x, leva.y] = p.entrada; p.via = []; leva.meta = null; leva.caminho = []; leva.esperaAte = 0;
    for (const b of outros.slice(0, 2)) { const o = r.guiaTR.papeis[b.i]!; o.pos = miragem.json.spawns.TR[0]!; [b.x, b.y] = o.pos; b.meta = o.pos; b.caminho = []; }
    r.t = 800; x.pensarTR();
    expect([s, leva.meta]).toEqual([s, alvo]); expect(dist(...outros[0]!.meta!, ...alvo)).toBeGreaterThan(14);
  }
});
