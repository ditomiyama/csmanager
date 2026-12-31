import { dentro, type Bomb, type Mapa, type Ponto } from '../motor/mapa';
import { montarCT, montarTR, type Sorteio } from '../motor/taticas';
import type { Combatente, Lado, Plano, TaticaCT, TaticaTR } from '../motor/tipos';
import { cameraInicial, COR_LADO, desenharImagem, escalaBase, escreverNomes, type Fundo } from './cena';
import { afastar, CORPO, desenharBoneco, pontaDoCano } from './boneco';

/** Nestas táticas o motor sorteia o bomb no começo do round. */
export const SEM_BOMB: string[] = ['default', 'meio', 'contato', 'pick'];
export const proporcao = (f: Fundo) => (f.j.real ? f.pr.largura / f.pr.altura : (f.j.largura + 13) / (f.j.altura + 13));

export interface Prancha { ate: Ponto[]; entra: Ponto[]; onde: Ponto; olhar: Ponto | null; i: number }
export interface Plan { gente: Prancha[]; bomb: Bomb | null; smokes: Ponto[]; zonas: Bomb[] }
/** Monta a prancha com a mesma função que o round usa, para o desenho não prometer outra coisa. */
export function planejar(mapa: Mapa, lado: Lado, time: Combatente[], plano: Plano<TaticaTR | TaticaCT>, bomb: Bomb): Plan {
  const fixo: Sorteio = { num: () => 0, chance: () => bomb === 'A', embaralhar: <T,>(l: T[]) => l }, j = mapa.json;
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
    bomb: g.bomb, smokes: rush || !g.usaUtil || g.fake ? [] : [...g.peloMeio.flatMap(([q, p]) => (q === 'smoke' ? [p] : [])), ...j.ataque[g.bomb].smokes].slice(0, Math.min(temSmoke, plano.utilitario === 0 ? 1 : 5)), zonas: [g.bomb],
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
  const an = f.j.real?.anexo, sob = (p: Ponto) => an !== undefined && dentro(an.r, ...p);
  if (an) { const p = P(an.r[0] + an.r[2], an.r[1] + an.r[3] * 0.62, 0); g.font = `700 ${14 * px}px 'Saira Condensed', sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,176,80,.95)'; g.fillText('ANDAR DE BAIXO', p.x + 4 * px, p.y); }
  const linha = (r: Ponto[], w: number, k: string, traco: number[] = []): void => {
    // A rota que troca de andar vira dois traços, um em cada andar.
    const corte = r.findIndex((p, i) => i > 0 && sob(p) !== sob(r[i - 1]!));
    if (corte > 0) { linha(r.slice(0, corte), w, k, traco); linha(r.slice(corte), w, k, traco); return; }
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
  // Bonecos com a arma que cada um vai levar, afastados quando nascem juntos.
  const U = (larg > 600 ? 0.62 : 0.44) * px, R = CORPO * U, pes = pl.gente.map((p) => P(...p.onde)), c = afastar(pes, R * 1.95, R * 5);
  const nomes = pl.gente.map((p, k) => {
    const q = c[k]!, alvo = p.olhar ?? p.entra.find((e) => Math.hypot(e[0] - p.onde[0], e[1] - p.onde[1]) > 2), a = pes[k]!, b = alvo ? P(...alvo) : { x: a.x + 1, y: a.y }, giro = Math.atan2(b.y - a.y, b.x - a.x);
    g.fillStyle = c0; g.globalAlpha = 0.5; g.beginPath(); g.arc(q.x, q.y, R * 1.05, 0, 7); g.fill(); g.globalAlpha = 1; g.strokeStyle = claro; g.lineWidth = 1.6 * px; g.stroke();
    desenharBoneco(g, q.x, q.y, giro, U, time[p.i]!.id, cor, lado === 'TR', time[p.i]!.arma);
    return { i: p.i, ...q, ponta: pontaDoCano(q.x, q.y, giro, U, time[p.i]!.arma) };
  });
  escreverNomes(g, nomes, time.map((j) => j.nick), R * 1.1, larg > 600 ? 17 : 14, esc, [cam.x - larg / 2 / esc, cam.y - alt / 2 / esc - (f.j.real ? 0 : 0.5), cam.x + larg / 2 / esc, cam.y + alt / 2 / esc - 0.5], () => '#fff');
  g.restore();
}
