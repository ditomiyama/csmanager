import { anexosDe, dentro, type Bomb, type Mapa, type Ponto } from '../motor/mapa';
import { faltam, semSorte } from '../motor/desenho';
import { montarCT, montarTR, ordemDe, zonaDe } from '../motor/taticas';
import type { Combatente, Desenho, Granada, Lado, Plano, TaticaCT, TaticaTR } from '../motor/tipos';
import { cameraInicial, COR_LADO, desenharImagem, escalaBase, escreverNomes, type Camera, type Fundo } from './cena';
import { afastar, CORPO, desenharBoneco, pontaDoCano } from './boneco';

/** Nestas táticas o motor sorteia o bomb no começo do round. */
export const SEM_BOMB: string[] = ['default', 'meio', 'contato', 'pick'];
export const proporcao = (f: Fundo) => (f.j.real ? f.pr.largura / f.pr.altura : (f.j.largura + 13) / (f.j.altura + 13));

export interface Prancha { /** Faz barulho no outro bomb. */ finta?: boolean; ate: Ponto[]; entra: Ponto[]; onde: Ponto; olhar: Ponto | null; i: number }
export interface Plan { gente: Prancha[]; bomb: Bomb | null; granadas: { g: Granada; p: Ponto; /** O time não tem esta granada na compra atual. */ falta?: boolean }[]; zonas: Bomb[] }

const trechos = new WeakMap<Mapa, Map<string, Ponto[]>>();
/** Caminho a pé por estes pontos. Guarda os trechos: no editor, arrastar um ponto refaz só os vizinhos dele. */
function rota(mapa: Mapa, ...por: Ponto[]): Ponto[] {
  let m = trechos.get(mapa); if (!m) trechos.set(mapa, m = new Map()); if (m.size > 600) m.clear();
  const r: Ponto[] = por.slice(0, 1);
  for (let k = 1; k < por.length; k++) { const a = por[k - 1]!, b = por[k]!, c = `${a}:${b}`; let t = m.get(c); if (!t) m.set(c, t = mapa.caminho(...a, ...b) ?? [b]); r.push(...t); }
  return r;
}
/** O desenho do técnico, mesmo pela metade: quem ainda não tem rota fica no nascimento. */
export function planoDoDesenho(mapa: Mapa, d: Desenho, time: Combatente[], comprado = false): Plan {
  const j = mapa.json, ordem = ordemDe(d.lado, time), falta = comprado ? faltam(d, time) : [], n = { A: 0, B: 0, meio: 0 };
  const gente = d.rotas.map((r, k): Prancha => {
    const i = ordem[k]!, s = j.spawns[d.lado][k % j.spawns[d.lado].length]!, p = r[0];
    if (d.lado === 'CT') { if (p) n[zonaDe(mapa, p).zona]++; return { ate: [], entra: [], onde: p ?? s, olhar: p ? mapa.junto(...p, ...(r[1] ?? zonaDe(mapa, p).posto.olhar)) : null, i }; }
    if (!p) return { ate: [], entra: [], onde: s, olhar: null, i };
    return d.seg === 0 ? { ate: [], entra: rota(mapa, s, ...r), onde: s, olhar: null, i } : { ate: rota(mapa, s, p), entra: rota(mapa, ...r), onde: p, olhar: null, i, finta: d.finta?.includes(k) };
  });
  return { gente, bomb: d.lado === 'TR' ? d.bomb : null, granadas: d.granadas.map(([g, p], k) => ({ g, p, falta: falta[k] })), zonas: d.lado === 'TR' ? [d.bomb] : n.A > n.B ? ['A'] : n.B > n.A ? ['B'] : ['A', 'B'] };
}
/** Monta a prancha com a mesma função que o round usa, para o desenho não prometer outra coisa. */
export function planejar(mapa: Mapa, lado: Lado, time: Combatente[], plano: Plano<TaticaTR | TaticaCT>, bomb: Bomb): Plan {
  if (plano.desenho) return planoDoDesenho(mapa, plano.desenho, time, true);
  const fixo = semSorte(bomb), j = mapa.json;
  if (lado === 'CT') {
    const g = montarCT(mapa, time, plano as Plano<TaticaCT>, fixo), n = { A: 0, B: 0 };
    for (const p of g.papeis) if (p.zona !== 'meio') n[p.zona]++;
    return { gente: g.papeis.map((p, i) => ({ ate: [], entra: [], onde: p.pos.p, olhar: mapa.junto(...p.pos.p, ...p.pos.olhar), i })), bomb: null, granadas: [], zonas: n.A > n.B ? ['A'] : n.B > n.A ? ['B'] : ['A', 'B'] };
  }
  const g = montarTR(mapa, time, plano as Plano<TaticaTR>, fixo), rush = !g.junto;
  const temSmoke = time.reduce((s, c) => s + c.granadas.filter((x) => x === 'smoke').length, 0);
  return {
    gente: g.papeis.map((p, i) => { const s = j.spawns.TR[i % j.spawns.TR.length]!; return { ate: rush ? [] : rota(mapa, s, p.espera), entra: rush ? rota(mapa, s, ...p.via, p.entrada) : rota(mapa, p.espera, ...p.via, p.entrada), onde: rush ? s : p.espera, olhar: null, i }; }),
    bomb: g.bomb, granadas: rush || !g.usaUtil || g.fake ? [] : [...g.peloMeio.flatMap(([q, p]) => (q === 'smoke' ? [p] : [])), ...j.ataque[g.bomb].smokes].slice(0, Math.min(temSmoke, plano.utilitario === 0 ? 1 : 5)).map((p) => ({ g: 'smoke' as const, p })), zonas: [g.bomb],
  };
}

/** O que só o editor mostra: a vista com zoom, quem está sendo desenhado e os pontos que dá para pegar. */
export interface Edicao { cam: Camera; /** Índice no time. */ foco: number; pontos: Ponto[]; ponto: number | null; granada: number | null }
const sobe = (f: Fundo) => (f.j.real ? 0 : 0.5);
/** Onde um ponto do mapa aparece no canvas, e de volta: que ponto da imagem está debaixo do dedo. */
export const naTela = (f: Fundo, cam: Camera, larg: number, alt: number, p: Ponto) => { const q = f.pr.ponto(...p), e = escalaBase(f, larg, alt) * cam.z; return { x: (q.x - cam.x) * e + larg / 2, y: (q.y - cam.y + sobe(f)) * e + alt / 2 }; };
export const naImagem = (f: Fundo, cam: Camera, larg: number, alt: number, x: number, y: number) => { const e = escalaBase(f, larg, alt) * cam.z; return { x: (x - larg / 2) / e + cam.x, y: (y - alt / 2) / e + cam.y - sobe(f) }; };
const pisos = new WeakMap<Fundo, { p: Ponto; x: number; y: number }[]>();
/** O chão mais perto de um ponto da imagem, contando que o que é alto aparece mais acima. */
export function chaoEm(f: Fundo, mapa: Mapa, x: number, y: number): { p: Ponto; d: number } {
  let l = pisos.get(f);
  if (!l) { l = []; for (let i = 0; i < mapa.celulas.length; i++) if (mapa.celulas[i] === 0) { const p: Ponto = [(i % mapa.l) + 0.5, Math.floor(i / mapa.l) + 0.5]; l.push({ p, ...f.pr.ponto(...p) }); } pisos.set(f, l); }
  let m = l[0]!, d = Infinity;
  for (const c of l) { const k = (c.x - x) ** 2 + (c.y - y) ** 2; if (k < d) { d = k; m = c; } }
  return { p: m.p, d: Math.sqrt(d) };
}

const GRANADA: Record<Granada, { r: number; f: string; b: string }> = { smoke: { r: 4, f: 'rgba(214,222,228,.5)', b: 'rgba(255,255,255,.85)' }, fogo: { r: 3.2, f: 'rgba(255,106,32,.5)', b: '#ffb27a' }, he: { r: 2.6, f: 'rgba(120,200,90,.5)', b: '#c4f5a4' }, flash: { r: 2.2, f: 'rgba(255,255,255,.35)', b: '#fff' } };
const LETRA: Record<Granada, string> = { smoke: 'S', fogo: 'FO', he: 'HE', flash: 'FL' };

export function desenharPrancha(g: CanvasRenderingContext2D, larg: number, alt: number, f: Fundo, pl: Plan, lado: Lado, time: Combatente[], cor: string, ed?: Edicao): void {
  const cam = ed?.cam ?? cameraInicial(f), esc = escalaBase(f, larg, alt) * cam.z, px = 1 / esc, P = f.pr.ponto, c0 = COR_LADO[lado === 'TR' ? 0 : 1], claro = lado === 'TR' ? '#ffc069' : '#9fd0ff', chapa = '#15120f';
  g.save(); g.fillStyle = chapa; g.fillRect(0, 0, larg, alt);
  g.translate(larg / 2, alt / 2); g.scale(esc, esc); g.translate(-cam.x, -cam.y + sobe(f));
  g.imageSmoothingQuality = 'high'; desenharImagem(g, f);
  g.fillStyle = ed ? 'rgba(16,12,9,.2)' : 'rgba(16,12,9,.42)'; g.fillRect(-9, -9, f.pr.largura + 18, f.pr.altura + 18);
  g.lineJoin = g.lineCap = 'round';
  for (const [n, b] of Object.entries(f.j.bombs) as [Bomb, (typeof f.j.bombs)[Bomb]][]) {
    const p = P(...b.centro), alvo = pl.zonas.includes(n), r = 7.5;
    if (alvo) { const l = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 1.7); l.addColorStop(0, lado === 'TR' ? 'rgba(255,150,40,.55)' : 'rgba(80,165,255,.5)'); l.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = l; g.beginPath(); g.arc(p.x, p.y, r * 1.7, 0, 7); g.fill(); }
    g.font = `800 ${26 * px}px 'Saira Condensed', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 5 * px; g.strokeStyle = 'rgba(16,12,9,.8)'; g.strokeText(n, p.x, p.y); g.fillStyle = alvo ? '#fff' : 'rgba(255,255,255,.6)'; g.fillText(n, p.x, p.y);
  }
  for (const s of pl.granadas) { const p = P(...s.p), c = GRANADA[s.g]; g.globalAlpha = s.falta ? 0.35 : 1; g.fillStyle = c.f; g.strokeStyle = c.b; g.lineWidth = 1.4 * px; g.setLineDash([3 * px, 3 * px]); g.beginPath(); g.arc(p.x, p.y, c.r, 0, 7); if (!s.falta) g.fill(); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
  const ans = anexosDe(f.j), sob = (p: Ponto) => ans.findIndex((a) => dentro(a.r, ...p));
  for (const an of ans) { const p = P(an.r[0] + an.r[2], an.r[1] + an.r[3] * 0.62, 0); g.font = `700 ${14 * px}px 'Saira Condensed', sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,176,80,.95)'; g.fillText(an.nome ?? 'ANDAR DE BAIXO', p.x + 4 * px, p.y); }
  const linha = (r: Ponto[], w: number, k: string, traco: number[] = []): void => {
    // A rota que troca de andar vira dois traços, um em cada andar.
    const corte = r.findIndex((p, i) => i > 0 && sob(p) !== sob(r[i - 1]!));
    if (corte > 0) { linha(r.slice(0, corte), w, k, traco); linha(r.slice(corte), w, k, traco); return; }
    if (r.length < 2) return;
    const q = r.map((a) => P(...a)); g.beginPath(); g.moveTo(q[0]!.x, q[0]!.y);
    for (let i = 1; i < q.length - 1; i++) g.quadraticCurveTo(q[i]!.x, q[i]!.y, (q[i]!.x + q[i + 1]!.x) / 2, (q[i]!.y + q[i + 1]!.y) / 2);
    g.lineTo(q.at(-1)!.x, q.at(-1)!.y); g.setLineDash(traco); g.strokeStyle = k; g.lineWidth = w * px; g.stroke(); g.setLineDash([]);
  };
  // No editor, as rotas dos outros ficam apagadas atrás da que está sendo desenhada.
  const fraco = (p: Prancha) => { g.globalAlpha = ed && p.i !== ed.foco ? 0.38 : 1; };
  if (ed) pl = { ...pl, gente: pl.gente.slice().sort((a, b) => Number(a.i === ed.foco) - Number(b.i === ed.foco)) };
  for (const p of pl.gente) { fraco(p); linha(p.ate, 2, 'rgba(255,236,205,.5)', [2 * px, 5 * px]); }
  for (const p of pl.gente) { fraco(p); linha(p.entra, 6, 'rgba(16,12,9,.55)'); }
  for (const p of pl.gente) {
    fraco(p); linha(p.entra, 3, p.finta ? '#fff' : c0, p.finta ? [7 * px, 6 * px] : []);
    if (p.entra.length > 1) { const a = P(...p.entra.at(-2)!), b = P(...p.entra.at(-1)!), w = Math.atan2(b.y - a.y, b.x - a.x), t = 9 * px; g.fillStyle = p.finta ? '#fff' : claro; g.beginPath(); g.moveTo(b.x + Math.cos(w) * t, b.y + Math.sin(w) * t); for (const d of [2.5, -2.5]) g.lineTo(b.x + Math.cos(w + d) * t, b.y + Math.sin(w + d) * t); g.fill(); }
    if (p.olhar) { const a = P(...p.onde), b = P(...p.olhar), w = Math.atan2(b.y - a.y, b.x - a.x), l = g.createRadialGradient(a.x, a.y, 0, a.x, a.y, 15); l.addColorStop(0, 'rgba(130,195,255,.62)'); l.addColorStop(1, 'rgba(130,195,255,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(a.x, a.y); g.arc(a.x, a.y, 15, w - 0.42, w + 0.42); g.fill(); }
  }
  g.globalAlpha = 1;
  // Bonecos com a arma que cada um vai levar, afastados quando nascem juntos.
  const U = (ed ? 0.3 : larg > 600 ? 0.62 : 0.44) * px, R = CORPO * U, pes = pl.gente.map((p) => P(...p.onde)), c = afastar(pes, R * 1.95, R * 5);
  const nomes = pl.gente.map((p, k) => {
    const q = c[k]!, alvo = p.olhar ?? p.entra.find((e) => Math.hypot(e[0] - p.onde[0], e[1] - p.onde[1]) > 2), a = pes[k]!, b = alvo ? P(...alvo) : { x: a.x + 1, y: a.y }, giro = Math.atan2(b.y - a.y, b.x - a.x);
    g.fillStyle = ed?.foco === p.i ? '#fff' : c0; g.globalAlpha = 0.5; g.beginPath(); g.arc(q.x, q.y, R * 1.05, 0, 7); g.fill(); g.globalAlpha = 1; g.strokeStyle = claro; g.lineWidth = 1.6 * px; g.stroke();
    desenharBoneco(g, q.x, q.y, giro, U, time[p.i]!.id, cor, lado === 'TR', time[p.i]!.arma);
    return { i: p.i, ...q, ponta: pontaDoCano(q.x, q.y, giro, U, time[p.i]!.arma) };
  });
  escreverNomes(g, nomes, time.map((j) => j.nick), R * 1.1, larg > 600 ? 17 : 14, esc, [cam.x - larg / 2 / esc, cam.y - alt / 2 / esc - (f.j.real ? 0 : 0.5), cam.x + larg / 2 / esc, cam.y + alt / 2 / esc - 0.5], (i) => (ed && i !== ed.foco ? 'rgba(255,255,255,.62)' : '#fff'));
  if (ed) {
    const bola = (q: { x: number; y: number }, r: number, fundo: string, tinta: string, t: string, sel: boolean) => {
      if (sel) { g.strokeStyle = '#fff'; g.lineWidth = 3 * px; g.beginPath(); g.arc(q.x, q.y, (r + 5) * px, 0, 7); g.stroke(); }
      g.fillStyle = fundo; g.strokeStyle = 'rgba(16,12,9,.9)'; g.lineWidth = 2 * px; g.beginPath(); g.arc(q.x, q.y, r * px, 0, 7); g.fill(); g.stroke();
      g.fillStyle = tinta; g.font = `800 ${14 * px}px 'Saira Condensed', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, q.x, q.y + 0.5 * px);
    };
    pl.granadas.forEach((s, k) => bola(P(...s.p), 10, GRANADA[s.g].b, '#15120f', LETRA[s.g], ed.granada === k));
    ed.pontos.forEach((p, k) => bola(P(...p), 11, claro, '#15120f', lado === 'CT' ? (k ? 'V' : 'P') : String(k + 1), ed.ponto === k));
  }
  g.restore();
}
