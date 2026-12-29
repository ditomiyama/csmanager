/**
 * Câmera única dos mapas: o cenário assado e tudo que é desenhado por cima usam esta mesma conta.
 * Entrada em metros do mapa (x, y e altura h); saída em "metros de imagem", com a escala local `e`.
 */
export const MARGEM = { x: 42, y: 13 };
const INCLINA = (17 * Math.PI) / 180, C = Math.cos(INCLINA), S = Math.sin(INCLINA);
export interface Projetado { x: number; y: number; e: number }
export interface Projecao { largura: number; altura: number; D: number; ponto(x: number, y: number, h?: number): Projetado; inverso(X: number, Y: number): [number, number] }

export function projecao(largura: number, altura: number): Projecao {
  const D = 1.3 * Math.max(largura, altura), cx = largura / 2, cy = altura / 2;
  const L = largura + MARGEM.x * 2, A = altura + MARGEM.y * 2;
  return {
    largura: L, altura: A, D,
    ponto(x, y, h = 0) {
      const dx = x - cx, dy = h - D * C, dz = y - cy - D * S, prof = -dy * C - dz * S, e = D / prof;
      return { x: L / 2 + dx * e, y: A / 2 - (dy * S - dz * C) * e, e };
    },
    /** Do ponto da imagem de volta para o chão. */
    inverso(X, Y) {
      const u = (X - L / 2) / D, v = -(Y - A / 2) / D;
      // Raio = frente + u * direita + v * cima; acha onde ele toca h = 0.
      const ry = -C + v * S, rz = -S - v * C, k = (-D * C) / ry;
      return [cx + u * k, cy + D * S + rz * k];
    },
  };
}
export const CAMERA = { C, S };
/** Vista de cima, para os mapas com radar: um metro do mapa é um metro da imagem. A folga em cima é para o retrato de quem está no alto do mapa. */
export const FOLGA = { lado: 5, topo: 15, base: 3 };
export function projecaoPlana(largura: number, altura: number): Projecao {
  const { lado: a, topo: b, base } = FOLGA;
  return { largura: largura + a * 2, altura: altura + b + base, D: 1, ponto: (x, y, h = 0) => ({ x: x + a, y: y + b - h * 0.35, e: 1 }), inverso: (X, Y) => [X - a, Y - b] };
}
