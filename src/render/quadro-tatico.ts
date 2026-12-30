import type { Bomb, Mapa, Ponto } from '../motor/mapa';
import type { Rng } from '../motor/rng';
import { montarCT, montarTR } from '../motor/taticas';
import type { Combatente, Lado, Plano, TaticaCT, TaticaTR } from '../motor/tipos';
import { cameraInicial, COR_LADO, desenharImagem, escalaBase, type Fundo } from './cena';
import { retrato } from './retrato';

/** Nestas táticas o motor sorteia o bomb no começo do round. */
export const SEM_BOMB: string[] = ['default', 'meio', 'contato', 'pick'];
export const proporcao = (f: Fundo) => (f.j.real ? f.pr.largura / f.pr.altura : (f.j.largura + 13) / (f.j.altura + 13));

export interface Prancha { ate: Ponto[]; entra: Ponto[]; onde: Ponto; olhar: Ponto | null; i: number }
export interface Plan { gente: Prancha[]; bomb: Bomb | null; smokes: Ponto[]; zonas: Bomb[] }
/** Monta a prancha com a mesma função que o round usa, para o desenho não prometer outra coisa. */
export function planejar(mapa: Mapa, lado: Lado, time: Combatente[], plano: Plano<TaticaTR | TaticaCT>, bomb: Bomb): Plan {
  const fixo = { chance: () => bomb === 'A', embaralhar: <T,>(l: T[]) => l } as unknown as Rng, j = mapa.json;
  if (lado === 'CT') {
    const g = montarCT(mapa, time, plano as Plano<TaticaCT>, fixo), n = { A: 0, B: 0 };
    for (const p of g.papeis) if (p.zona !== 'meio') n[p.zona]++;
    return { gente: g.papeis.map((p, i) => ({ ate: [], entra: [], onde: p.pos.p, olhar: p.pos.olhar, i })), bomb: null, smokes: [], zonas: n.A > n.B ? ['A'] : n.B > n.A ? ['B'] : ['A', 'B'] };
  }
  const g = montarTR(mapa, time, plano as Plano<TaticaTR>, fixo), rush = !g.junto;
  const rota = (de: Ponto, ...por: Ponto[]) => { const r: Ponto[] = [de]; let [x, y] = de; for (const q of por) { r.push(...(mapa.caminho(x, y, ...q) ?? [q])); [x, y] = q; } return r; };
  const temSmoke = time.reduce((s, c) => s + c.granadas.filter((x) => x === 'smoke').length, 0);
  return {
    gente: g.papeis.map((p, i) => { const s = j.spawns.TR[i % j.spawns.TR.length]!; return { ate: rush ? [] : rota(s, p.espera), entra: rush ? rota(s, ...p.via, p.entrada) : rota(p.espera, ...p.via, p.entrada), onde: rush ? s : p.espera, olhar: null, i }; }),
    bomb: g.bomb, smokes: rush || !g.usaUtil || g.fake ? [] : j.ataque[g.bomb].smokes.slice(0, Math.min(temSmoke, plano.utilitario === 0 ? 1 : 5)), zonas: [g.bomb],
  };
}

export function desenharPrancha(g: CanvasRenderingContext2D, larg: number, alt: number, f: Fundo, pl: Plan, lado: Lado, time: Combatente[], cor: string): void {
  const esc = escalaBase(f, larg, alt), cam = cameraInicial(f), px = 1 / esc, P = f.pr.ponto, c0 = COR_LADO[lado === 'TR' ? 0 : 1], claro = lado === 'TR' ? '#ffc069' : '#9fd0ff', chapa = '#15120f';
  g.save(); g.fillStyle = chapa; g.fillRect(0, 0, larg, alt);
  g.translate(larg / 2, alt / 2); g.scale(esc, esc); g.translate(-cam.x, -cam.y + (f.j.real ? 0 : 0.5));
  g.imageSmoothingQuality = 'high'; desenharImagem(g, f);
  g.fillStyle = 'rgba(16,12,9,.42)'; g.fillRect(-9, -9, f.pr.largura + 18, f.pr.altura + 18);
  g.lineJoin = g.lineCap = 'round';
  for (const [n, b] of Object.entries(f.j.bombs) as [Bomb, (typeof f.j.bombs)[Bomb]][]) {
    const p = P(...b.centro), alvo = pl.zonas.includes(n), r = 7.5;
    if (alvo) { const l = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 1.7); l.addColorStop(0, lado === 'TR' ? 'rgba(255,150,40,.55)' : 'rgba(80,165,255,.5)'); l.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = l; g.beginPath(); g.arc(p.x, p.y, r * 1.7, 0, 7); g.fill(); }
    g.font = `800 ${26 * px}px 'Saira Condensed', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 5 * px; g.strokeStyle = 'rgba(16,12,9,.8)'; g.strokeText(n, p.x, p.y); g.fillStyle = alvo ? '#fff' : 'rgba(255,255,255,.6)'; g.fillText(n, p.x, p.y);
  }
  for (const s of pl.smokes) { const p = P(...s); g.fillStyle = 'rgba(214,222,228,.5)'; g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.4 * px; g.setLineDash([3 * px, 3 * px]); g.beginPath(); g.arc(p.x, p.y, 4, 0, 7); g.fill(); g.stroke(); g.setLineDash([]); }
  const linha = (r: Ponto[], w: number, k: string, traco: number[] = []) => {
    if (r.length < 2) return;
    const q = r.map((a) => P(...a)); g.beginPath(); g.moveTo(q[0]!.x, q[0]!.y);
    for (let i = 1; i < q.length - 1; i++) g.quadraticCurveTo(q[i]!.x, q[i]!.y, (q[i]!.x + q[i + 1]!.x) / 2, (q[i]!.y + q[i + 1]!.y) / 2);
    g.lineTo(q.at(-1)!.x, q.at(-1)!.y); g.setLineDash(traco); g.strokeStyle = k; g.lineWidth = w * px; g.stroke(); g.setLineDash([]);
  };
  for (const p of pl.gente) linha(p.ate, 2, 'rgba(255,236,205,.5)', [2 * px, 5 * px]);
  for (const p of pl.gente) { linha(p.entra, 6, 'rgba(16,12,9,.55)'); }
  for (const p of pl.gente) {
    linha(p.entra, 3, c0);
    if (p.entra.length > 1) { const a = P(...p.entra.at(-2)!), b = P(...p.entra.at(-1)!), w = Math.atan2(b.y - a.y, b.x - a.x), t = 9 * px; g.fillStyle = claro; g.beginPath(); g.moveTo(b.x + Math.cos(w) * t, b.y + Math.sin(w) * t); for (const d of [2.5, -2.5]) g.lineTo(b.x + Math.cos(w + d) * t, b.y + Math.sin(w + d) * t); g.fill(); }
    if (p.olhar) { const a = P(...p.onde), b = P(...p.olhar), w = Math.atan2(b.y - a.y, b.x - a.x), l = g.createRadialGradient(a.x, a.y, 0, a.x, a.y, 15); l.addColorStop(0, 'rgba(130,195,255,.62)'); l.addColorStop(1, 'rgba(130,195,255,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(a.x, a.y); g.arc(a.x, a.y, 15, w - 0.42, w + 0.42); g.fill(); }
  }
  // Rostos, afastados quando nascem juntos.
  const R = (larg > 600 ? 17 : 13) * px, c = pl.gente.map((p) => { const q = P(...p.onde); return { x: q.x, y: q.y, i: p.i }; });
  for (let n = 0; n < 12; n++) for (let a = 0; a < c.length; a++) for (let b = a + 1; b < c.length; b++) { const A = c[a]!, B = c[b]!, dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 0.01, m = R * 2.05; if (d < m) { const s = (m - d) / 2, ux = d > 0.02 ? dx / d : 1, uy = d > 0.02 ? dy / d : 0; A.x -= ux * s; A.y -= uy * s; B.x += ux * s; B.y += uy * s; } }
  for (const p of c) {
    const j = time[p.i]!; g.fillStyle = c0; g.beginPath(); g.arc(p.x, p.y, R, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(p.x, p.y, R * 0.86, 0, 7); g.clip(); g.fillStyle = lado === 'TR' ? '#7c3b0c' : '#143f78'; g.fillRect(p.x - R, p.y - R, R * 2, R * 2); g.drawImage(retrato(j.id, cor), p.x - R, p.y - R, R * 2, R * 2); g.restore();
    g.strokeStyle = 'rgba(16,12,9,.8)'; g.lineWidth = 1.2 * px; g.beginPath(); g.arc(p.x, p.y, R, 0, 7); g.stroke();
  }
  g.font = `700 ${14 * px}px 'Saira Condensed', sans-serif`; const postos: number[][] = [];
  for (const p of c.slice().sort((a, b) => b.y - a.y)) { const n = time[p.i]!.nick, w = g.measureText(n).width / 2, x = Math.max(cam.x - larg / 2 / esc + w + 3 * px, Math.min(cam.x + larg / 2 / esc - w - 3 * px, p.x)), y = p.y + R + 7 * px, q = [x - w, y - 7 * px, x + w, y + 7 * px]; if (postos.some((o) => q[0]! < o[2]! && q[2]! > o[0]! && q[1]! < o[3]! && q[3]! > o[1]!) || c.some((o) => o !== p && Math.abs(o.x - x) < w + R * 0.8 && Math.abs(o.y - y) < R)) continue; postos.push(q); g.strokeStyle = 'rgba(16,12,9,.9)'; g.lineWidth = 3.2 * px; g.strokeText(n, x, y); g.fillStyle = '#fff'; g.fillText(n, x, y); }
  g.restore();
}
