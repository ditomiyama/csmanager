import { expect, test } from 'vitest';
import { Mapa } from '../src/motor/mapa';
import { fotografar, type Quadro } from '../src/motor/quadro';
import { Round } from '../src/motor/round';
import { cone, fumacaDe, lembrados, vistoPor } from '../src/render/visao';
import { faixa, lances } from '../src/ui/lances';
import { entrada, miragem } from './motor/apoio';

const TR = [0, 1, 2, 3, 4];
const gravar = (s: number) => { const r = new Round(miragem, entrada(s)), q: Quadro[] = []; while (!r.fim) { r.tick(); q.push(fotografar(r)); } return { r, q }; };
const patio = new Mapa({ ...miragem.json, areas: [{ nome: 'P', r: [1, 1, 40, 20] }], blocos: [[[20, 1], [22, 1], [22, 21], [20, 21]]], coberturas: [] });

test('o cone para na parede e na fumaça', () => {
  const nada = new Uint8Array(patio.l * patio.a), ate = (f: Uint8Array) => Math.max(...cone(patio, 5, 10.5, 0, 30, f).map((p) => p[0]));
  expect(ate(nada)).toBeGreaterThan(18.9); expect(ate(nada)).toBeLessThanOrEqual(20);
  const f = nada.slice(); for (let y = 1; y < 21; y++) f[y * patio.l + 12] = 1;
  expect(ate(f)).toBeLessThanOrEqual(12);
});
test('a névoa concorda com o motor: inimigo que o time vê está em chão visível', () => {
  let casos = 0;
  for (let s = 0; s < 6; s++) for (const q of gravar(s).q.filter((x) => x.t % 40 === 0)) {
    const v = vistoPor(miragem, q, TR, fumacaDe(miragem, q));
    q.b.forEach((b, i) => { if (i > 4 && b.v > 0 && TR.some((j) => q.b[j]!.v > 0 && !q.b[j]!.cego && q.b[j]!.ve & (1 << i))) { casos++;
      // O motor mede até a pessoa e a névoa até o meio do quadrado: vale o chão em volta.
      expect([-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => v[miragem.indice(b.x + dx, b.y + dy)] === 1))).toBe(true); } });
  }
  expect(casos).toBeGreaterThan(10);
}, 30_000);
test('última posição conhecida: só de inimigo vivo, já visto e agora escondido', () => {
  const { q } = gravar(2); let n = 0;
  for (let k = 0; k < q.length; k += 15) for (const l of lembrados(q, k, TR)) {
    n++; expect(l.i).toBeGreaterThan(4); expect(q[k]!.b[l.i]!.v).toBeGreaterThan(0);
    expect(TR.some((j) => q[k]!.b[j]!.v > 0 && q[k]!.b[j]!.ve & (1 << l.i))).toBe(false);
    expect([l.x, l.y]).toEqual([q[k - l.idade]!.b[l.i]!.x, q[k - l.idade]!.b[l.i]!.y]);
  }
  expect(n).toBeGreaterThan(0);
});
test('os avisos não entregam as chamadas do rival e o replay lista todas as mortes', () => {
  for (let s = 0; s < 8; s++) {
    const { r, q } = gravar(s), nicks = r.bonecos.map((b) => b.c.nick);
    expect(lances(r.eventos, nicks).filter((l) => l.tipo === 'kill')).toHaveLength(r.eventos.filter((e) => e.tipo === 'kill').length);
    for (const x of q) { expect(faixa(r.eventos, x, 'CT', nicks, () => 'A')?.texto ?? '').not.toMatch(/Entrando/); expect(faixa(r.eventos, x, 'TR', nicks, () => 'A')?.texto ?? '').not.toMatch(/Rodando/); }
    expect(faixa(r.eventos, q.at(-1)!, r.fim!.vencedor, nicks, () => 'A')?.texto).toBe('Vencemos o round');
  }
}, 30_000);
test('a resposta à ordem não é coberta pela entrada que ela provoca', () => {
  const q = { ...gravar(1).q[0]!, t: 110 };
  const ev = [{ t: 100, tipo: 'fase', texto: 'ordem:vaiB' }, { t: 108, tipo: 'fase', texto: 'entrada:B' }] as const;
  expect(faixa([...ev], q, 'TR', [], () => 'B')?.texto).toBe('Ordem ouvida: atacar o B');
  expect(faixa([...ev], { ...q, t: 135 }, 'TR', [], () => 'B')?.texto).toBe('Entrando no B');
});
test('ordem com destino: o TR ataca o bomb pedido e o CT reforça', () => {
  let trocou = 0, foiCT = 0;
  for (let s = 0; s < 24; s++) {
    const r = new Round(miragem, entrada(s)), i = r as unknown as { guiaTR: { bomb: 'A' | 'B' }; girou: { para: string } | null };
    while (r.t < 160) r.tick();
    const outro = i.guiaTR.bomb === 'A' ? 'B' : 'A';
    r.ordenar('TR', `vai${outro}`); r.ordenar('CT', `vai${outro}`);
    while (r.t < 200 && !r.fim) r.tick();
    if (i.guiaTR.bomb === outro) trocou++; if (i.girou?.para === outro) foiCT++;
    while (!r.fim) r.tick();
    if (r.fim.plantou) expect(['A', 'B']).toContain(r.fim.plantou);
  }
  expect(trocou).toBeGreaterThanOrEqual(22); expect(foiCT).toBeGreaterThanOrEqual(20);
}, 30_000);
