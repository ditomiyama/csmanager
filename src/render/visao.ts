import { PAREDE, type Mapa, type Ponto } from '../motor/mapa';
import type { Quadro } from '../motor/quadro';

/** Metade do cone de visão do motor (ver `perceber` em round.ts: cosseno 0,57). */
export const MEIO_CONE = Math.acos(0.57);
const PASSO = 0.5;

/** Células com fumaça naquele instante, já descontados os buracos abertos por HE. */
export function fumacaDe(m: Mapa, q: Quadro): Uint8Array {
  const f = new Uint8Array(m.l * m.a);
  for (const s of q.smokes) for (let k = 0; k < Math.ceil(s.c.length * s.f); k++) {
    const c = s.c[k]!, x = (c % m.l) + 0.5, y = Math.floor(c / m.l) + 0.5;
    if (!q.buracos.some((h) => Math.abs(h.x - x) < 2 && Math.abs(h.y - y) < 2)) f[c] = 1;
  }
  return f;
}
/** Contorno do que se enxerga até `alcance` metros: para na parede e na fumaça. */
export function cone(m: Mapa, x: number, y: number, ang: number, alcance: number, fumaca: Uint8Array, baixo = false, meio = MEIO_CONE, raios = 18): Ponto[] {
  const p: Ponto[] = [[x, y]];
  for (let k = 0; k <= raios; k++) {
    const w = ang - meio + (2 * meio * k) / raios, dx = Math.cos(w), dy = Math.sin(w);
    let d = 0;
    while (d < alcance) {
      const u = x + dx * (d + PASSO), v = y + dy * (d + PASSO), i = m.indice(u, v);
      if (u < 0 || v < 0 || u >= m.l || v >= m.a || m.celulas[i] === PAREDE || (d > 2.5 && fumaca[i])) break;
      if (m.json.real && !m.veChao(x, y, u, v, undefined, baixo)) break;
      d += PASSO;
    }
    p.push([x + dx * d, y + dy * d]);
  }
  return p;
}
/** O que o time enxerga: 1 em cada célula de chão vista por alguém vivo e sem flash. */
export function vistoPor(m: Mapa, q: Quadro, meu: number[], fumaca: Uint8Array): Uint8Array {
  const v = new Uint8Array(m.l * m.a), gente = meu.map((i) => q.b[i]!).filter((b) => b.v > 0 && !b.cego).map((b) => ({ ...b, fx: Math.cos(b.a), fy: Math.sin(b.a) })), temFumaca = q.smokes.length > 0;
  for (let i = 0; i < v.length; i++) {
    if (m.celulas[i] === PAREDE) continue;
    const x = (i % m.l) + 0.5, y = Math.floor(i / m.l) + 0.5;
    for (const b of gente) {
      const [bx, by] = m.junto(x, y, b.x, b.y), dx = x - bx, dy = y - by, d = Math.sqrt(dx * dx + dy * dy);
      if (d < 1.5 || ((dx * b.fx + dy * b.fy) / d > 0.57 && m.veChao(b.x, b.y, x, y, temFumaca && d >= 2.5 ? fumaca : undefined, b.baixo))) { v[i] = 1; break; }
    }
  }
  return v;
}
export interface Lembrado { i: number; x: number; y: number; /** Há quantos ticks. */ idade: number }
/** Última posição em que o time viu cada inimigo que agora está escondido. */
export function lembrados(quadros: Quadro[], ate: number, meu: number[], memoria = 160): Lembrado[] {
  const r: Lembrado[] = [], q = quadros[ate]!;
  for (let i = 0; i < 10; i++) {
    if (meu.includes(i) || q.b[i]!.v <= 0) continue;
    for (let k = ate; k >= 0 && ate - k <= memoria; k--) {
      const o = quadros[k]!;
      if (!meu.some((j) => o.b[j]!.v > 0 && o.b[j]!.ve & (1 << i))) continue;
      if (k < ate) r.push({ i, x: o.b[i]!.x, y: o.b[i]!.y, idade: ate - k });
      break;
    }
  }
  return r;
}
