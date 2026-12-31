import type { NoChao, Round } from './round';
import type { ArmaId, Granada, ResultadoRound } from './tipos';
import type { Sobra } from './partida';

/** Fotografia de um tick, só com o que a tela precisa. */
export interface Quadro {
  t: number; resta: number;
  b: { x: number; y: number; a: number; v: number; cego: boolean; acao: string; prog: number; ve: number; arma: ArmaId; g: Granada[]; /** Passando por baixo de outra passagem. */ baixo: boolean }[];
  c4: { x: number; y: number; com: number; plantada: boolean; baixo: boolean };
  p: { g: Granada; ox: number; oy: number; ax: number; ay: number; f: number }[];
  smokes: { x: number; y: number; c: number[]; f: number; fim: number }[];
  fogos: { c: number[] }[];
  buracos: { x: number; y: number }[];
  chao: { x: number; y: number; item: NoChao['item']; baixo?: boolean }[];
}
const TOTAL = { plantando: 64, desarmando: 200 } as Record<string, number>;

export function fotografar(r: Round): Quadro {
  return {
    t: r.t, resta: Math.max(0, r.restante()),
    b: r.bonecos.map((b) => ({
      x: b.x, y: b.y, a: b.ang, baixo: b.baixo, arma: b.c.arma, g: b.granadas.slice(), v: b.vivo ? b.vida : 0, cego: b.cego > 4, acao: b.vivo ? b.acao : '',
      prog: TOTAL[b.acao] ? 1 - b.ocupado / (b.acao === 'desarmando' && b.c.kit ? 100 : TOTAL[b.acao]!) : 0,
      // Bits dos inimigos que este boneco enxerga agora.
      ve: b.vivo ? b.ve.reduce((m, v, i) => (v ? m | (1 << i) : m), 0) : 0,
    })),
    c4: { x: r.c4.x, y: r.c4.y, com: r.c4.com, plantada: r.c4.plantada, baixo: r.c4.baixo },
    p: r.projeteis.filter((p) => r.t >= p.t0).map((p) => ({ g: p.granada, ox: p.ox, oy: p.oy, ax: p.ax, ay: p.ay, f: (r.t - p.t0) / (p.t1 - p.t0) })),
    smokes: r.smokes.map((s) => ({ x: s.x, y: s.y, c: s.celulas, f: Math.min(1, (r.t - s.inicio) / 14), fim: Math.min(1, (s.ate - r.t) / 30) })),
    fogos: r.fogos.map((f) => ({ c: f.celulas })),
    buracos: r.buracos.map((h) => ({ x: h.x, y: h.y })),
    chao: r.chao.map((c) => ({ x: c.x, y: c.y, item: c.item, ...(c.baixo && { baixo: true }) })),
  };
}
export interface FimDoWorker { resultado: ResultadoRound; sobras: Sobra[] }
export const recolher = (r: Round): FimDoWorker => ({
  resultado: r.fim!, sobras: r.bonecos.map((b) => ({ id: b.c.id, vivo: b.vivo, colete: b.colete, granadas: b.granadas, arma: b.c.arma, kit: b.c.kit })),
});
