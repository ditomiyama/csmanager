import { expect, test } from 'vitest';
import { Round } from '../../src/motor/round';
import type { TaticaTR } from '../../src/motor/tipos';
import { entrada, miragem } from './apoio';

type Dentro = { faseTR: string; iglTR(t: Round['bonecos']): void; mortes: { t: number; de: number; em: number }[] };
/** Meio do round, TR esperando, com `vistos` CTs lembrados no bomb do plano. */
const cena = (tatica: TaticaTR, vistos: number, s: number) => {
  const e = entrada(s); e.planoTR = { tatica };
  const r = new Round(miragem, e), x = r as unknown as Dentro, plano = r.guiaTR.bomb, c = miragem.json.bombs[plano].centro;
  r.t = 600; x.faseTR = 'posicionar';
  for (let k = 0; k < vistos; k++) r.bonecos[0]!.sabe[5 + k] = { t: 598, x: c[0], y: c[1] } as never;
  for (let k = 0; k < 30; k++) x.iglTR(r.bonecos.filter((b) => b.lado === 'TR'));
  const chamou = r.eventos.filter((v) => v.tipo === 'fase' && v.texto.startsWith('igl:TR'));
  return { trocou: r.guiaTR.bomb !== plano, chamou };
};
test('tática de bomb fixo: o time segue o técnico, e só muda se o bomb estiver lotado', () => {
  for (let s = 0; s < 8; s++) {
    for (const t of ['executeA', 'executeB', 'splitA', 'fakeAB'] as const) {
      expect(cena(t, 2, s)).toEqual({ trocou: false, chamou: [] });
      const c = cena(t, 3, s); expect(c.trocou).toBe(true); expect(c.chamou).toHaveLength(1);
    }
  }
});
test('tática aberta: o IGL procura o lado mais fraco, uma vez só', () => {
  for (let s = 0; s < 8; s++) for (const t of ['default', 'meio', 'contato', 'pick'] as const) {
    expect(cena(t, 0, s).trocou).toBe(false); const c = cena(t, 2, s); expect(c.trocou).toBe(true); expect(c.chamou).toHaveLength(1);
  }
});
test('quem chama é o IGL vivo; sem ele, o de maior liderança', () => {
  const r = new Round(miragem, entrada(1)); expect(r.bonecos[r.igl('TR')]!.c.funcao).toBe('igl');
  r.bonecos[r.igl('TR')]!.vivo = false; r.bonecos[2]!.c = { ...r.bonecos[2]!.c, atrib: { ...r.bonecos[2]!.c.atrib, lideranca: 90 } };
  expect(r.igl('TR')).toBe(2);
});
test('em rounds completos, ninguém perde no relógio com três vivos e o CT não desiste em igualdade', () => {
  for (let s = 0; s < 100; s++) {
    const r = new Round(miragem, entrada(s + 300)); let k = 0;
    while (!r.fim) { r.tick(); for (; k < r.eventos.length; k++) { const e = r.eventos[k]!; if (e.tipo === 'fase' && /^igl:CT.*salva/.test(e.texto) && r.restante() > 12) expect(r.vivos('TR')).toBeGreaterThan(r.vivos('CT')); } }
    if (r.fim.motivo === 'tempo') expect(r.fim.vivos.TR).toBeLessThan(3);
  }
}, 60_000);
