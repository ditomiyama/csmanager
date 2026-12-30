import type { ArmaId } from '../motor/tipos';
import { DESENHOS, type Tom } from '../ui/armas';
import { aparencia } from './retrato';

/** Jogador visto de cima, virado para a direita, com a arma deitada de lado para dar para reconhecer. */
const L = 184, A = 168, OX = 60, OY = 84, K = 0.74, LADO_ARMA = 11;
/** Onde fica o punho no desenho de cada arma. */
const PUNHO: Record<ArmaId, number> = { ak47: 38, m4a4: 39, m4a1s: 36, galil: 38, famas: 55, awp: 33, ssg08: 34, mac10: 57, mp9: 56, glock: 48, usp: 30, p250: 50, fiveseven: 42, tec9: 34, deagle: 36 };
const CURTA = new Set<ArmaId>(['glock', 'usp', 'p250', 'fiveseven', 'tec9', 'deagle']);
const TINTA: Record<Tom, string> = { c: '#f4f1ea', m: '#b3b4b5', e: '#70757b', w: '#e8893a', v: '#83b350', a: '#d9bd86', t: '#100d0b', l: '#dcdad5' };
const mao = (a: ArmaId) => (CURTA.has(a) ? 94 : 82);
/** Distância do centro do corpo até a ponta do cano, na unidade do desenho. */
export const cano = (a: ArmaId) => mao(a) - OX + (117 - PUNHO[a]) * K * (CURTA.has(a) ? 0.8 : 1);
/** Raio do corpo na unidade do desenho. */
export const CORPO = 30;

export interface Pose { passo: 0 | 1 | 2; c4: boolean; esquerda: boolean; morto: boolean }
const formas = new Map<ArmaId, [Tom, Path2D][]>(), prontos = new Map<string, HTMLCanvasElement>();
function sprite(id: string, camisa: string, tr: boolean, arma: ArmaId, q: Pose, res: number): HTMLCanvasElement {
  const chave = `${id}|${camisa}|${tr}|${q.morto ? '' : arma}|${q.passo}${q.c4}${q.esquerda}${q.morto}|${res}`, feito = prontos.get(chave);
  if (feito) return feito;
  if (prontos.size > 260) prontos.clear();
  const c = document.createElement('canvas'); c.width = L * res; c.height = A * res;
  const g = c.getContext('2d')!, { pele, cabelo, corte } = aparencia(id), preto = '#100d0b', farda = tr ? '#f58220' : '#3a8cf0';
  g.scale(res, res); g.lineJoin = g.lineCap = 'round';
  // Espelhado quando olha para a esquerda: a arma nunca aparece de cabeça para baixo.
  if (q.esquerda) { g.translate(0, A); g.scale(1, -1); }
  const el = (x: number, y: number, a: number, b: number, cor: string, w = 3) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); if (w) { g.strokeStyle = preto; g.lineWidth = w * 2; g.stroke(); } g.fillStyle = cor; g.fill(); };
  const braco = (pts: number[][], cor: string) => { for (const [w, k] of [[15, preto], [10, cor]] as const) { g.strokeStyle = k; g.lineWidth = w; g.beginPath(); for (const p of pts) g.lineTo(p[0]!, p[1]!); g.stroke(); } };
  const vai = q.passo === 0 ? 0 : q.passo === 1 ? 15 : -15;
  el(OX + vai + 2, OY - 12, 13, 7, '#3a322b'); el(OX - vai + 2, OY + 12, 13, 7, '#3a322b');
  if (q.c4) { g.fillStyle = '#ffc94d'; g.strokeStyle = preto; g.lineWidth = 5; g.beginPath(); g.roundRect(OX - 33, OY - 14, 24, 28, 5); g.stroke(); g.fill(); g.fillStyle = '#7a4a10'; g.fillRect(OX - 28, OY - 8, 5, 16); }
  const m = mao(arma), yArma = OY + LADO_ARMA;
  if (q.morto) { braco([[OX, OY - 24], [OX + 26, OY - 40]], farda); braco([[OX, OY + 24], [OX - 20, OY + 44]], farda); }
  // Farda na cor do lado, que é o que importa no mapa; o colete leva a cor do time.
  el(OX, OY, 16, CORPO, farda);
  g.fillStyle = camisa; g.strokeStyle = preto; g.lineWidth = 2.5; g.beginPath(); g.roundRect(OX - 15, OY - 20, 28, 40, 8); g.fill(); g.stroke();
  if (!q.morto) {
    const longe = CURTA.has(arma) ? m : m + 20;
    braco([[OX + 2, OY - 24], [OX + 20, OY - 20], [longe, yArma - 2]], farda); braco([[OX + 2, OY + 24], [m - 12, OY + 25], [m, yArma + 6]], farda);
    el(longe, yArma, 6, 6, pele, 1.5); el(m, yArma + 7, 6, 6, pele, 1.5);
  }
  el(OX + 3, OY, 16, 16, pele); g.fillStyle = cabelo; g.beginPath(); g.arc(OX, OY, corte === 4 ? 12 : 16, 0.9, Math.PI * 2 - 0.9); g.fill();
  if (corte === 3) el(OX - 13, OY, 7, 11, cabelo, 0);
  if (!q.morto) {
    let f = formas.get(arma); if (!f) formas.set(arma, f = DESENHOS[arma].map(([t, d]) => [t, new Path2D(d)]));
    const k = K * (CURTA.has(arma) ? 0.8 : 1);
    g.translate(m - PUNHO[arma] * k, yArma - 13 * k); g.scale(k, k);
    g.strokeStyle = g.fillStyle = preto; g.lineWidth = 6; for (const [t, d] of f) { g.stroke(d); if (t !== 't' && t !== 'l') g.fill(d); }
    for (const [t, d] of f) if (t === 't' || t === 'l') { g.strokeStyle = TINTA[t]; g.lineWidth = 2; g.stroke(d); } else { g.fillStyle = TINTA[t]; g.fill(d); }
  } else { g.setTransform(res, 0, 0, res, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(38,30,24,.62)'; g.fillRect(0, 0, L, A); }
  prontos.set(chave, c);
  return c;
}
/** Desenha o boneco com o corpo centrado em (x, y). `u` é o tamanho de uma unidade do desenho. */
export function desenharBoneco(g: CanvasRenderingContext2D, x: number, y: number, ang: number, u: number, id: string, camisa: string, tr: boolean, arma: ArmaId, p: Partial<Pose> = {}): void {
  // A imagem já nasce na resolução da tela: girar com suavização de alta qualidade derrubava os quadros pela metade.
  const m = g.getTransform(), res = Math.max(0.5, Math.min(2, Math.ceil(Math.hypot(m.a, m.b) * u * 4) / 4));
  const s = sprite(id, camisa, tr, arma, { passo: 0, c4: false, morto: false, ...p, esquerda: Math.cos(ang) < 0 }, res);
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(u, u); g.imageSmoothingQuality = 'low'; g.drawImage(s, -OX, -OY, L, A); g.restore();
}
/** Arma caída no chão, deitada. */
export function desenharArma(g: CanvasRenderingContext2D, x: number, y: number, ang: number, u: number, arma: ArmaId): void {
  const m = g.getTransform(), res = Math.max(0.5, Math.min(2, Math.ceil(Math.hypot(m.a, m.b) * u * 4) / 4)), chave = `chao|${arma}|${res}`;
  let c = prontos.get(chave);
  if (!c) {
    c = document.createElement('canvas'); c.width = 132 * res; c.height = 54 * res;
    const h = c.getContext('2d')!; h.scale(res, res); h.translate(6, 6); h.lineJoin = h.lineCap = 'round';
    const f = DESENHOS[arma].map(([t, d]) => [t, new Path2D(d)] as const);
    h.strokeStyle = h.fillStyle = '#100d0b'; h.lineWidth = 7; for (const [t, d] of f) { h.stroke(d); if (t !== 't' && t !== 'l') h.fill(d); }
    for (const [t, d] of f) if (t === 't' || t === 'l') { h.strokeStyle = TINTA[t]; h.lineWidth = 2; h.stroke(d); } else { h.fillStyle = TINTA[t]; h.fill(d); }
    prontos.set(chave, c);
  }
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(u, u); g.imageSmoothingQuality = 'low'; g.drawImage(c, -66, -27, 132, 54); g.restore();
}
/** Ponta do cano no mapa, para o clarão sair da arma. */
export function pontaDoCano(x: number, y: number, ang: number, u: number, arma: ArmaId): { x: number; y: number } {
  const d = cano(arma) * u, l = LADO_ARMA * u * (Math.cos(ang) < 0 ? -1 : 1);
  return { x: x + Math.cos(ang) * d - Math.sin(ang) * l, y: y + Math.sin(ang) * d + Math.cos(ang) * l };
}
/** Afasta quem está colado, sem passar de `lim` do lugar certo. */
export function afastar(pts: { x: number; y: number }[], min: number, lim: number): { x: number; y: number }[] {
  const c = pts.map((p) => ({ x: p.x, y: p.y }));
  for (let n = 0; n < 8; n++) {
    for (let a = 0; a < c.length; a++) for (let b = a + 1; b < c.length; b++) {
      const P = c[a]!, Q = c[b]!, dx = Q.x - P.x, dy = Q.y - P.y, d = Math.hypot(dx, dy);
      if (d >= min) continue;
      const s = (min - d) / 2, giro = a * 2.4, ux = d > 0.01 ? dx / d : Math.cos(giro), uy = d > 0.01 ? dy / d : Math.sin(giro);
      P.x -= ux * s; P.y -= uy * s; Q.x += ux * s; Q.y += uy * s;
    }
    c.forEach((q, i) => { const p = pts[i]!, dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy); if (d > lim) { q.x = p.x + (dx / d) * lim; q.y = p.y + (dy / d) * lim; } });
  }
  return c;
}
