import type { Bomb, Mapa, Ponto, PosDefesa } from './mapa';
import type { Rng } from './rng';
/** O que as táticas usam do sorteio. A prévia do quadro passa um fixo: se faltar algo nele, o TypeScript acusa. */
export type Sorteio = Pick<Rng, 'num' | 'chance' | 'embaralhar'>;
import type { Combatente, Granada, Plano, TaticaCT, TaticaTR } from './tipos';

/** O que cada TR faz: esperar em um ponto, entrar por outro e segurar o pós-plant. */
export interface PapelTR { espera: Ponto; via: Ponto[]; entrada: Ponto; pos: Ponto; atraso: number }
export interface GuiaTR {
  bomb: Bomb; papeis: PapelTR[]; execSeg: number; junto: boolean; correr: boolean;
  usaUtil: boolean; /** Quantas granadas saem na execução. */ maxGran: number; fake: Bomb | null; portador: number;
  /** Granadas para quem entra pelo meio: smokes em quem olha a passagem, nunca nela, e uma flash para passar. */
  peloMeio: [Granada, Ponto][];
}
export interface PapelCT { pos: PosDefesa; zona: Bomb | 'meio'; ancora: boolean; /** Para onde volta depois de avançar. */ volta?: PosDefesa; /** Posto de quem avançou, para recuar no meio do duelo. */ casa?: PosDefesa }
export interface GuiaCT { papeis: PapelCT[]; recuado: boolean; sensivel: number }

const outro = (b: Bomb): Bomb => (b === 'A' ? 'B' : 'A');
const ORDEM: Record<string, number> = { entry: 0, suporte: 1, ancora: 2, igl: 3, awp: 4, lurker: 5 };

/** Leitura do time (IGL) ao escolher o bomb nas táticas que não o fixam. */
export function montarTR(mapa: Mapa, time: Combatente[], plano: Plano<TaticaTR>, rng: Sorteio): GuiaTR {
  const at = mapa.json.ataque, t = plano.tatica, ritmo = plano.ritmo ?? 0;
  const fixo: Partial<Record<TaticaTR, Bomb>> = {
    rushA: 'A', splitA: 'A', executeA: 'A', fakeBA: 'A', rushB: 'B', splitB: 'B', executeB: 'B', fakeAB: 'B',
  };
  const bomb = fixo[t] ?? (rng.chance(0.5) ? 'A' : 'B');
  const base: Record<TaticaTR, number> = {
    default: 48, rushA: 0, rushB: 0, splitA: 34, splitB: 34, executeA: 30, executeB: 30,
    meio: 38, fakeAB: 30, fakeBA: 30, contato: 34, pick: 58,
  };
  const treino = at.treino?.[t];
  const rush = t === 'rushA' || t === 'rushB', fake = t === 'fakeAB' || t === 'fakeBA';
  const ordem = time.map((_, i) => i).sort((a, b) => ORDEM[time[a]!.funcao]! - ORDEM[time[b]!.funcao]! || a - b);
  const papeis: PapelTR[] = new Array(time.length);
  const a = at[bomb], o = at[outro(bomb)], via = bomb === 'A' ? at.meio.paraA : at.meio.paraB;
  ordem.forEach((i, k) => {
    let espera = a.espera[k % a.espera.length]!, caminho: Ponto[] = [];
    const peloMeio =
      ((t === 'splitA' || t === 'splitB' || t === 'default') && k >= 5 - (treino?.meio ?? 2)) || (t === 'meio' && k < (treino?.meio ?? 4)) || (t === 'pick' && (k === 0 || k === 4));
    let entrada = a.entrada[k % a.entrada.length]!;
    if (peloMeio) { espera = at.meio.espera[k]!; caminho = [via]; const e = bomb === 'A' ? at.meio.entraA : at.meio.entraB; if (e) entrada = e[k % e.length]!; }
    else if (t === 'default' && k === 2) espera = o.espera[0]!;
    const finta = 5 - (treino?.meio ?? 2);
    if (fake && k >= finta) espera = o.espera[k - finta]!;
    // Split e default mandam um pelo flanco (palácio no A, rato no B).
    const fl = at.flanco?.[bomb];
    if (fl && k === 2 && (t === 'splitA' || t === 'splitB' || t === 'default')) { espera = fl.espera; caminho = [fl.via]; entrada = fl.entrada; }
    // Rush passa pela rota do bomb, não pelo caminho mais curto.
    if (rush) caminho = [espera];
    papeis[i] = { espera, via: caminho, entrada, pos: a.pos[k % a.pos.length]!, atraso: k * (treino?.passo ?? 0.35) };
  });
  // Entrada por mais de um lado: quem tem o caminho curto espera, para todos chegarem juntos.
  if (t === 'meio' || t === 'splitA' || t === 'splitB' || t === 'default') {
    const anda = (p: PapelTR) => {
      let [x, y] = p.espera, d = 0;
      for (const q of [...p.via, p.entrada]) for (const [u, v] of mapa.caminho(x, y, ...q) ?? []) { d += mapa.trecho(x, y, u, v); x = u; y = v; }
      return d / 5.4;
    };
    const tempos = papeis.map(anda), maior = Math.max(...tempos);
    papeis.forEach((p, i) => { p.atraso = Math.min(7, maior - tempos[i]!) + p.atraso * 0.4; });
  }
  // Quem leva a C4: o suporte, nunca o primeiro a entrar.
  const portador = ordem[1]!;
  return {
    bomb, papeis, execSeg: rush ? treino?.seg ?? 0 : (treino?.seg ?? base[t]) * (1 - 0.25 * ritmo), maxGran: treino?.gran ?? 5, junto: !rush, correr: rush || (t !== 'contato' && ritmo > 0),
    usaUtil: t !== 'contato', fake: fake ? outro(bomb) : null, portador,
    peloMeio: t === 'meio' || t === 'splitA' || t === 'splitB' || t === 'default'
      ? [...at.meio.smokes.filter((p) => Math.hypot(p[0] - via[0], p[1] - via[1]) > 4).map((p): [Granada, Ponto] => ['smoke', p]), ['flash', via]] : [],
  };
}

export function montarCT(mapa: Mapa, time: Combatente[], plano: Plano<TaticaCT>, rng: Sorteio): GuiaCT {
  const d = mapa.json.defesa, t = plano.tatica;
  const zonas: Record<TaticaCT, (Bomb | 'meio')[]> = {
    '212': ['A', 'B', 'meio', 'A', 'B'],
    '311A': ['A', 'B', 'meio', 'A', 'A'],
    '311B': ['B', 'A', 'meio', 'B', 'B'],
    stackA: ['A', 'B', 'A', 'A', 'A'],
    stackB: ['B', 'A', 'B', 'B', 'B'],
    avanco: ['A', 'B', 'meio', 'A', 'B'],
    retake: ['A', 'B', 'meio', 'A', 'B'],
    duplaAwp: ['meio', 'A', 'B', 'B', 'A'],
    antiEco: ['A', 'B', 'meio', 'A', 'B'],
  };
  const prefere: Record<string, number> = { ancora: 0, suporte: 1, awp: 2, igl: 3, lurker: 3.5, entry: 4 };
  const snipers = (i: number) => (t === 'duplaAwp' && time[i]!.arma === 'awp' ? 0 : 1);
  const ordem = time.map((_, i) => i).sort((a, b) => snipers(a) - snipers(b) || prefere[time[a]!.funcao]! - prefere[time[b]!.funcao]! || a - b);
  const livres = {
    A: rng.embaralhar(d.A.slice()), B: rng.embaralhar(d.B.slice()), meio: rng.embaralhar(d.meio.slice()),
  };
  const papeis: PapelCT[] = new Array(time.length);
  // Avanço é em dupla e num lugar só: quem vai na frente morre vingado, em vez de três sozinhos em três lados.
  const frente = t === 'avanco' && d.avanco.length ? d.avanco[Math.floor(rng.num() * d.avanco.length)]! : null;
  const longe = (z: Bomb) => frente ? mapa.distancia(...frente.p, ...mapa.json.bombs[z].centro) : 0;
  const dupla = [2, longe('A') <= longe('B') ? 3 : 4];
  const conta = { A: 0, B: 0, meio: 0 };
  ordem.forEach((i, k) => {
    const zona = zonas[t][k]!;
    let pos = livres[zona][conta[zona]++ % livres[zona].length]!;
    let volta: PosDefesa | undefined;
    if (frente && dupla.includes(k)) {
      volta = pos;
      // O segundo fica ao lado, com a mesma visão.
      const lado = k === 2 ? null : ([[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, -1]] as Ponto[]).map(([x, y]): Ponto => [frente.p[0] + x, frente.p[1] + y]).find((p) => mapa.livre(...p) && mapa.ve(...p, ...frente.olhar));
      pos = lado ? { ...frente, p: lado } : frente;
    }
    papeis[i] = { pos, zona, ancora: zona !== 'meio' && conta[zona] === 1, volta, casa: volta };
  });
  return { papeis, recuado: t === 'retake', sensivel: 2 };
}
