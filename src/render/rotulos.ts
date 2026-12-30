/** Lugar dos nomes em volta dos bonecos. Tudo em pixels de tela; nenhum nome encosta em outro. */
export interface Pessoa { i: number; x: number; y: number; l: number; /** Ponta da arma, que o nome evita cobrir. */ ponta?: { x: number; y: number } }
export interface Rotulo { i: number; x: number; y: number; longe: boolean }
export type Limites = [number, number, number, number];
/** Direções na ordem de preferência: embaixo, em cima, lados e cantos. */
const DIR = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const, VOLTAS = 14;
/**
 * `r` é o raio do boneco, `h` a altura da letra. `antes` guarda o lugar de cada um no quadro anterior:
 * o nome só muda de lado quando o ganho compensa, para não ficar pulando.
 */
export function colocarNomes(gente: Pessoa[], r: number, h: number, lim: Limites, antes?: Map<number, number>, tapado: number[][] = []): Rotulo[] {
  const caixas: number[][] = [], saida: Rotulo[] = [];
  for (const p of gente) {
    let melhor: { x: number; y: number; k: number; custo: number } | null = null;
    for (let k = 0; k < DIR.length * VOLTAS; k++) {
      const [dx, dy] = DIR[k % DIR.length]!, volta = Math.floor(k / DIR.length), custoBase = volta * 5 + (k % DIR.length) * 0.4 - (antes?.get(p.i) === k ? 1.6 : 0);
      if (melhor && custoBase >= melhor.custo) continue;
      const x = Math.max(lim[0] + p.l / 2, Math.min(lim[2] - p.l / 2, p.x + dx * (r + p.l / 2 + 2 + volta * h))), y = Math.max(lim[1] + h / 2, Math.min(lim[3] - h / 2, p.y + dy * (r + h / 2 + volta * h)));
      const c = [x - p.l / 2 - 1.5, y - h / 2, x + p.l / 2 + 1.5, y + h / 2];
      if (caixas.some((q) => c[0]! < q[2]! && c[2]! > q[0]! && c[1]! < q[3]! && c[3]! > q[1]!)) continue;
      let custo = custoBase;
      // Embaixo de um painel da tela o nome não seria lido.
      if (tapado.some((q) => c[0]! < q[2]! && c[2]! > q[0]! && c[1]! < q[3]! && c[3]! > q[1]!)) custo += 40;
      for (const o of gente) if (Math.abs(o.x - x) < p.l / 2 + r * 0.8 && Math.abs(o.y - y) < h / 2 + r * 0.8) custo += o.i === p.i ? 6 : 3;
      for (const o of gente) if (o.ponta) for (const f of [0.45, 0.7, 0.95]) { const u = o.x + (o.ponta.x - o.x) * f, w = o.y + (o.ponta.y - o.y) * f; if (u > c[0]! && u < c[2]! && w > c[1]! && w < c[3]!) custo += 1.2; }
      if (!melhor || custo < melhor.custo) melhor = { x, y, k, custo };
    }
    if (!melhor) { antes?.delete(p.i); continue; }
    antes?.set(p.i, melhor.k);
    caixas.push([melhor.x - p.l / 2 - 1.5, melhor.y - h / 2, melhor.x + p.l / 2 + 1.5, melhor.y + h / 2]);
    saida.push({ i: p.i, x: melhor.x, y: melhor.y, longe: melhor.k >= DIR.length });
  }
  return saida;
}
