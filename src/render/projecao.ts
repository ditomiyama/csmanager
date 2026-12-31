import type { MapaJson } from '../motor/mapa';
/**
 * Câmera única dos mapas: o cenário assado e tudo que é desenhado por cima usam esta mesma conta.
 * Entrada em metros do mapa (x, y e altura h); saída em "metros de imagem", com a escala local `e`.
 */
export const MARGEM = { x: 42, y: 13 };
const INCLINA = (17 * Math.PI) / 180, C = Math.cos(INCLINA), S = Math.sin(INCLINA);
export interface Projetado { x: number; y: number; e: number }
export interface Projecao { /** Onde a imagem do mapa entra. */ imagem: { x: number; y: number; l: number; a: number }; largura: number; altura: number; D: number; ponto(x: number, y: number, h?: number, baixo?: boolean): Projetado; inverso(X: number, Y: number): [number, number] }

export function projecao(largura: number, altura: number): Projecao {
  const D = 1.3 * Math.max(largura, altura), cx = largura / 2, cy = altura / 2;
  const L = largura + MARGEM.x * 2, A = altura + MARGEM.y * 2;
  return {
    largura: L, altura: A, D, imagem: { x: 0, y: 0, l: L, a: A },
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
/** Vista de cima, para os mapas do pacote. A folga em cima é para o retrato de quem está no alto do mapa. */
export const FOLGA = { lado: 5, topo: 11, base: 3 };
/** Um metro do mapa é um metro da imagem. Com o cenário 3D, o que é mais alto sobe na tela, na mesma conta de quem o desenhou. */
export function projecaoPlana(j: MapaJson): Projecao {
  const { lado: a, topo: b, base } = FOLGA, real = j.real!, c = real.cenario, L = j.largura, A = j.altura, alt = new Float32Array(L * A).fill(NaN), sob = alt.slice();
  if (c) real.idx.forEach((i, k) => { alt[i] = real.z[k]! * 0.0254 - c.h0; });
  if (c) real.baixo?.idx.forEach((i, k) => { sob[i] = real.baixo!.z[k]! * 0.0254 - c.h0; });
  /** Altura do chão, suave entre células vizinhas do mesmo piso: na beira de um degrau alto ela não mistura os dois. */
  const chao = (x: number, y: number, baixo = false) => {
    const n0 = Math.floor(y) * L + Math.floor(x), eu = baixo && sob[n0] === sob[n0] ? sob[n0]! : alt[n0]!;
    const u = Math.floor(x - 0.5), w = Math.floor(y - 0.5), fx = x - 0.5 - u, fy = y - 0.5 - w; let t = 0, n = 0;
    for (const [dx, dy, p] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]] as const) { const X = u + dx, Y = w + dy; if (X < 0 || Y < 0 || X >= L || Y >= A) continue; const i = Y * L + X; let h = alt[i]!; if (eu === eu && Math.abs(sob[i]! - eu) < Math.abs(h - eu)) h = sob[i]!; if (h === h && p > 0 && !(Math.abs(h - eu) > 1.5)) { t += h * p; n += p; } }
    return n ? t / n : 0;
  };
  const im = c ?? { x: real.radar.x, y: real.radar.y, l: real.radar.lado, a: real.radar.lado };
  return {
    largura: L + a * 2, altura: A + b + base, D: 1, imagem: { x: im.x + a, y: im.y + b, l: im.l, a: im.a }, inverso: (X, Y) => [X - a, Y - b],
    ponto: c ? (x, y, h = 0, baixo = false) => ({ x: x + a, y: y + b - (chao(x, y, baixo) + h) * c.k, e: 1 }) : (x, y, h = 0) => ({ x: x + a, y: y + b - h * 0.35, e: 1 }),
  };
}
