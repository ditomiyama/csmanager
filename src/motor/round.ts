import { Mapa, dentro, dist, type Bomb, type Ponto, type PosDefesa } from './mapa';
import { Rng } from './rng';
import { montarCT, montarTR, type GuiaCT, type GuiaTR, type PapelCT } from './taticas';
import {
  ARMAS, regras, type ArmaId, type Combatente, type EstatRound, type Evento, type FimRound, type Granada,
  type Lado, type Plano, type ResultadoRound, type TaticaCT, type TaticaTR,
} from './tipos';

export const TPS = 20;
const seg = (s: number) => Math.round(s * TPS);
const PI2 = Math.PI * 2;
const angDif = (a: number, b: number) => {
  let d = (a - b) % PI2;
  if (d > Math.PI) d -= PI2;
  if (d < -Math.PI) d += PI2;
  return d;
};
const limitar = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** O que alguém sabe sobre um inimigo. Nunca vem do estado real, só de ver, ouvir ou ser avisado. */
interface Saber { x: number; y: number; t: number; visto: boolean }
export interface Boneco {
  i: number; lado: Lado; c: Combatente; x: number; y: number; ang: number; vida: number; colete: number;
  vivo: boolean; cego: number; bala: number; recarregando: number; espera: number; sequencia: number; ultimoTiro: number;
  movendo: boolean; correndo: boolean; alvo: number; reagir: number; ocupado: number; acao: '' | 'plantando' | 'desarmando' | 'lancando';
  granadas: Granada[]; caminho: Ponto[]; meta: Ponto | null; olhar: Ponto | null; correr: boolean;
  /** Quantos pontos da rota já passou. */ passou: number; sabe: (Saber | null)[]; ve: boolean[]; forma: number; esperaAte: number; salvando: boolean;
  /** Item no chão que está indo buscar. */
  pegar: NoChao | null;
  /** Está na passagem que cruza por baixo de outra? E o lugar para onde vai? */
  baixo: boolean; metaBaixo: boolean; /** Ticks já gastos na escada ou na queda. */ subindo: number;
}
/** O que cai de quem morre, ou a arma velha de quem trocou. */
export interface NoChao { x: number; y: number; baixo?: boolean; item: ArmaId | Granada | 'kit'; bala: number }
/** Quanto a arma vale na mão deste jogador. Quem não joga de AWP só a pega quando o time está sem nenhuma (`faltaAwp`). */
export const valorDaArma = (a: ArmaId, f: Combatente['funcao']) => (a === 'awp' ? (f === 'awp' ? 5000 : 2500) : a === 'ssg08' ? (f === 'awp' ? 2000 : 1300) : ARMAS[a].preco);
const ehArma = (x: NoChao['item']): x is ArmaId => x in ARMAS;
/** No CS2, quem morre deixa cair uma granada. A mais disputada vem primeiro. */
const CAI: Granada[] = ['fogo', 'smoke', 'he', 'flash'];
export interface Projetil { granada: Granada; de: number; ox: number; oy: number; ax: number; ay: number; t0: number; t1: number }
export interface Nuvem { x: number; y: number; celulas: number[]; ate: number; inicio: number }
export interface Fogo extends Nuvem { de: number }
interface Aviso { t: number; lado: Lado; em: number; s: Saber }

export interface EntradaRound {
  tr: Combatente[]; ct: Combatente[]; planoTR: Plano<TaticaTR>; planoCT: Plano<TaticaCT>; semente: number;
  /** Lados que não têm por que guardar arma: se perderem, o half ou a partida acaba. */
  tudoOuNada?: Record<Lado, boolean>;
}

/** Um round completo, sem nada de tela. Mesma entrada = mesmo resultado. */
export class Round {
  t = 0;
  bonecos: Boneco[] = [];
  projeteis: Projetil[] = [];
  smokes: Nuvem[] = [];
  fogos: Fogo[] = [];
  chao: NoChao[] = [];
  eventos: Evento[] = [];
  c4 = { x: 0, y: 0, baixo: false, com: -1, plantada: false, tPlante: 0, bomb: null as Bomb | null };
  fim: ResultadoRound | null = null;
  estat: EstatRound[];
  faseTR: 'posicionar' | 'preparar' | 'entrar' | 'pos' = 'posicionar';
  faseCT: 'defender' | 'retake' | 'salvar' = 'defender';
  readonly guiaTR: GuiaTR;
  readonly guiaCT: GuiaCT;
  private rng: Rng;
  private fumaca: Uint8Array;
  private chamas: Uint8Array;
  private temFogo = false;
  private avisos: Aviso[] = [];
  private mortes: { t: number; de: number; em: number }[] = [];
  private danos: number[][];
  private tEntrar = 0;
  private girou: { t: number; para: Bomb } | null = null;
  /** O IGL já mudou o bomb neste round: só pode uma vez. */
  private mudou = false;
  /** Quem está indo buscar a C4: não desvia por nada. */
  private buscaC4 = -1;
  /** Desde quando quem leva a C4 espera na entrada do bomb. */
  private naPorta = 0;
  private agr: Record<Lado, number>;
  private util: Record<Lado, number>;
  private fakeFeito = false;
  /** Granadas do ataque que o CT percebeu perto de cada bomb. É assim que um fake engana. */
  private recuoEm: { t: number; z: Bomb } | null = null;
  private sinais: { t: number; bomb: Bomb }[] = [];

  constructor(readonly mapa: Mapa, private readonly ent: EntradaRound) {
    this.rng = new Rng(ent.semente);
    this.fumaca = new Uint8Array(mapa.celulas.length);
    this.chamas = new Uint8Array(mapa.celulas.length);
    this.agr = { TR: ent.planoTR.agressividade ?? 3, CT: ent.planoCT.agressividade ?? 3 };
    this.util = { TR: ent.planoTR.utilitario ?? 1, CT: ent.planoCT.utilitario ?? 1 };
    this.guiaTR = montarTR(mapa, ent.tr, ent.planoTR, this.rng);
    this.guiaCT = montarCT(mapa, ent.ct, ent.planoCT, this.rng);
    // Economizar: só metade das granadas desenhadas.
    for (const [g, l] of [[this.guiaTR, 'TR'], [this.guiaCT, 'CT']] as const) if (g.fila && this.util[l] === 0) g.fila = g.fila.slice(0, Math.ceil(g.fila.length / 2));
    if (this.guiaTR.finta && this.util.TR === 0) this.guiaTR.finta.fila.splice(Math.ceil(this.guiaTR.finta.fila.length / 2));
    const criar = (c: Combatente, lado: Lado, k: number): Boneco => {
      const [x, y] = mapa.json.spawns[lado][k]!;
      const i = this.bonecos.length;
      return {
        i, lado, c: { ...c }, x, y, ang: lado === 'TR' ? Math.PI : 0, vida: 100, colete: c.colete, vivo: true, cego: 0,
        bala: ARMAS[c.arma].pente, recarregando: 0, espera: 0, sequencia: 0, ultimoTiro: -99, movendo: false, correndo: false,
        alvo: -1, reagir: 0, ocupado: 0, acao: '', granadas: c.granadas.slice(), caminho: [], meta: null, olhar: null, correr: true,
        passou: 0, sabe: new Array(10).fill(null), ve: new Array(10).fill(false),
        // Dia bom ou ruim: quanto menos consistente, mais varia.
        forma: this.rng.normal() * (0.11 - 0.0008 * c.atrib.consistencia), esperaAte: 0, salvando: false, pegar: null, baixo: false, metaBaixo: false, subindo: 0,
      };
    };
    ent.tr.forEach((c, k) => this.bonecos.push(criar(c, 'TR', k)));
    ent.ct.forEach((c, k) => this.bonecos.push(criar(c, 'CT', k)));
    this.c4.com = this.guiaTR.portador;
    this.danos = this.bonecos.map(() => new Array(10).fill(0));
    this.estat = this.bonecos.map((b) => ({
      id: b.c.id, kills: 0, mortes: 0, assists: 0, dano: 0, hs: 0, abertura: 0, trocado: false, sobreviveu: false,
      plantou: false, desarmou: false, recompensa: 0,
    }));
    for (const b of this.bonecos) {
      if (b.lado === 'TR') {
        const p = this.guiaTR.papeis[b.i]!;
        this.ir(b, this.guiaTR.execSeg === 0 ? p.via[0]! : p.espera, true);
        b.esperaAte = this.guiaTR.execSeg === 0 ? seg(p.atraso) : 0;
      } else {
        const p = this.guiaCT.papeis[b.i - 5]!;
        this.ir(b, p.pos.p, true);
        b.olhar = p.pos.olhar;
      }
    }
    if (this.guiaTR.execSeg === 0) { this.faseTR = 'entrar'; this.tEntrar = 0; this.eventos.push({ t: 0, tipo: 'fase', texto: `entrada:${this.guiaTR.bomb}` }); }
  }

  // ---------- consultas ----------
  vivos(lado: Lado): number {
    let n = 0;
    for (const b of this.bonecos) if (b.vivo && b.lado === lado) n++;
    return n;
  }
  /** Segundos até o fim do round, ou até a explosão se a C4 estiver plantada. */
  restante(): number {
    return this.c4.plantada
      ? regras.tempo.c4 - (this.t - this.c4.tPlante) / TPS
      : regras.tempo.round - this.t / TPS;
  }
  private media(lado: Lado, k: 'lideranca' | 'comunicacao'): number {
    let m = 0, s = 0, n = 0;
    for (const b of this.bonecos) if (b.lado === lado) { m = Math.max(m, b.c.atrib[k]); s += b.c.atrib[k]; n++; }
    return k === 'lideranca' ? m : s / n;
  }

  rodar(): ResultadoRound {
    while (!this.fim) this.tick();
    return this.fim;
  }

  // ---------- passo ----------
  tick(): void {
    if (this.fim) return;
    this.t++;
    this.atualizarUtilitarios();
    if (this.t % 2 === 0) this.perceber();
    this.entregarAvisos();
    if (this.t % 5 === 0) { this.pensarTR(); this.pensarCT(); }
    // A ordem alterna para nenhum lado ter a vantagem de agir antes.
    const inverso = this.rng.chance(0.5);
    for (let k = 0; k < 10; k++) {
      const b = this.bonecos[inverso ? 9 - k : k]!;
      if (b.vivo) this.agir(b);
    }
    this.verificarFim();
  }

  // ---------- percepção ----------
  private perceber(): void {
    const passos = this.t % 10 === 0;
    for (const b of this.bonecos) {
      if (!b.vivo) continue;
      const fx = Math.cos(b.ang), fy = Math.sin(b.ang);
      for (const e of this.bonecos) {
        if (e.lado === b.lado) continue;
        const antes = b.ve[e.i]!;
        let ve = false;
        if (e.vivo && b.cego <= 0) {
          const [ex, ey] = this.junto(b, e), dx = ex - b.x, dy = ey - b.y, d = Math.sqrt(dx * dx + dy * dy);
          // Cone de 110 graus; colado, percebe pela lateral.
          // Dentro da smoke ainda se enxerga a 2,5 m.
          if (d < 1.5 || (dx * fx + dy * fy) / d > 0.57) ve = this.mapa.ve(b.x, b.y, e.x, e.y, d < 2.5 ? undefined : this.fumaca, b.baixo, e.baixo);
        }
        b.ve[e.i] = ve;
        if (ve) {
          const s: Saber = { x: e.x, y: e.y, t: this.t, visto: true };
          b.sabe[e.i] = s;
          if (!antes || this.t % 20 === 0) this.avisar(b, e.i, s);
        } else if (passos && e.vivo && e.movendo && e.correndo) {
          const d = this.dist(b.x, b.y, e.x, e.y);
          if (d < 20) this.ouvir(b, e, d * 0.12);
        }
      }
    }
  }
  private ouvir(b: Boneco, e: Boneco, erro: number): void {
    const velho = b.sabe[e.i];
    if (velho && velho.visto && this.t - velho.t < 20) return;
    const s: Saber = { x: e.x + this.rng.normal() * erro, y: e.y + this.rng.normal() * erro, t: this.t, visto: false };
    b.sabe[e.i] = s;
    if (!velho || this.t - velho.t > 30) this.avisar(b, e.i, s);
  }
  private avisar(b: Boneco, em: number, s: Saber): void {
    this.avisos.push({ t: this.t + seg(1.1 - b.c.atrib.comunicacao * 0.008), lado: b.lado, em, s });
  }
  private entregarAvisos(): void {
    if (!this.avisos.length) return;
    this.avisos = this.avisos.filter((a) => {
      if (a.t > this.t) return true;
      for (const b of this.bonecos) {
        if (b.lado !== a.lado || !b.vivo) continue;
        const s = b.sabe[a.em];
        if (!s || s.t < a.s.t) b.sabe[a.em] = a.s;
      }
      return false;
    });
  }
  /** Inimigos distintos que o time acredita estarem perto de um ponto. */
  private ameaca(lado: Lado, x: number, y: number, raio: number, segs: number): number {
    let n = 0;
    for (const e of this.bonecos) {
      if (e.lado === lado || !e.vivo) continue;
      for (const b of this.bonecos) {
        if (b.lado !== lado || !b.vivo) continue;
        const s = b.sabe[e.i];
        if (s && this.t - s.t < segs * TPS && this.dist(s.x, s.y, x, y) < raio && !this.mapa.neutra[this.mapa.indice(s.x, s.y)]) { n++; break; }
      }
    }
    return n;
  }

  /** Distância que conta para decidir: entre andares, passa pela rampa ou escada. */
  private dist(ax: number, ay: number, bx: number, by: number): number { return this.mapa.distancia(ax, ay, bx, by); }
  private junto(b: { x: number; y: number }, e: { x: number; y: number }): Ponto { return this.mapa.junto(b.x, b.y, e.x, e.y); }
  /** Distância e direção de um tiro: a posição de verdade, mesmo com cada um num andar. */
  private reta(b: { x: number; y: number }, e: { x: number; y: number }): number { const [x, y] = this.junto(b, e); return dist(b.x, b.y, x, y); }
  private rumo(b: { x: number; y: number }, e: { x: number; y: number }): number { const [x, y] = this.junto(b, e); return Math.atan2(y - b.y, x - b.x); }

  // ---------- movimento ----------
  /** Fogo é sempre no andar de cima: o motor não acende nada debaixo de uma ponte. */
  private noFogo(o: { x: number; y: number; baixo?: boolean }): boolean { return !o.baixo && this.chamas[this.mapa.indice(o.x, o.y)] === 1; }
  private ir(b: Boneco, p: Ponto, correr: boolean, baixo = false): void {
    if (b.pegar) return;
    b.correr = correr;
    if (b.meta && b.meta[0] === p[0] && b.meta[1] === p[1] && b.metaBaixo === baixo) return;
    b.meta = p; b.metaBaixo = baixo;
    b.caminho = this.mapa.caminho(b.x, b.y, p[0], p[1], this.temFogo ? this.chamas : undefined, b.baixo, baixo) ?? [];
  }
  private parar(b: Boneco): void { b.meta = null; b.caminho = []; }
  private mover(b: Boneco, fator: number): void {
    const alvo = b.caminho[0];
    if (!alvo) return;
    // Passagem para o outro andar: a célula seguinte é vizinha de verdade, mas fica longe na grade.
    if (this.mapa.andar(b.x, b.y) !== this.mapa.andar(alvo[0], alvo[1])) {
      if (this.temFogo && this.noFogo({ x: alvo[0], y: alvo[1] }) && !this.noFogo(b) && this.restante() > 12) return;
      // Na escada e na queda, fica exposto onde está até chegar.
      b.movendo = true;
      if (++b.subindo < this.mapa.demora(b.x, b.y, alvo[0], alvo[1]) * TPS) return;
      b.subindo = 0; [b.x, b.y] = alvo; b.correndo = b.correr; b.caminho.shift(); return;
    }
    b.subindo = 0;
    const dx = alvo[0] - b.x, dy = alvo[1] - b.y, d = Math.sqrt(dx * dx + dy * dy);
    const passo = (ARMAS[b.c.arma].vel * fator * (b.correr ? 1 : 0.52)) / TPS;
    const nx = d <= passo ? alvo[0] : b.x + (dx / d) * passo, ny = d <= passo ? alvo[1] : b.y + (dy / d) * passo;
    // Não entra em fogo: espera apagar, a menos que já esteja nele ou o tempo aperte.
    const baixo = this.mapa.desce(b.x, b.y, b.baixo, nx, ny);
    if (this.temFogo && this.noFogo({ x: nx, y: ny, baixo }) && !this.noFogo(b) && this.restante() > 12) return;
    if (!this.mapa.livre(nx, ny)) { // Só por arredondamento em quina: recalcula.
      const m = b.meta;
      b.meta = null;
      if (m) this.ir(b, m, b.correr, b.metaBaixo);
      return;
    }
    b.x = nx; b.y = ny; b.baixo = baixo;
    b.movendo = true;
    b.correndo = b.correr;
    if (d <= passo) b.caminho.shift();
  }
  private girar(b: Boneco, para: number, vel: number): number {
    const d = angDif(para, b.ang);
    b.ang += limitar(d, -vel, vel);
    return Math.abs(angDif(para, b.ang));
  }
  private chegou(b: Boneco, p: Ponto, r = 1.2): boolean { return this.dist(b.x, b.y, p[0], p[1]) < r; }

  // ---------- ação individual ----------
  private agir(b: Boneco): void {
    const arma = ARMAS[b.c.arma];
    b.movendo = false; b.correndo = false;
    if (b.cego > 0) b.cego--;
    if (b.espera > 0) b.espera--;
    if (b.recarregando > 0 && --b.recarregando === 0) b.bala = arma.pente;
    if (this.noFogo(b)) this.sairDoFogo(b);

    const alvo = this.escolherAlvo(b);
    if (b.acao === 'plantando' || b.acao === 'desarmando') {
      const ameacado = alvo >= 0 && this.dist(b.x, b.y, this.bonecos[alvo]!.x, this.bonecos[alvo]!.y) < 40;
      const quase = b.acao === 'desarmando' && b.ocupado < seg(1.2);
      if (!ameacado || quase) { if (--b.ocupado <= 0) this.concluir(b); return; }
      b.acao = ''; b.ocupado = 0;
    } else if (b.acao === 'lancando') {
      if (--b.ocupado <= 0) b.acao = '';
      return;
    }

    if (alvo !== b.alvo) {
      b.alvo = alvo;
      if (alvo >= 0) {
        const e = this.bonecos[alvo]!;
        const giro = Math.abs(angDif(this.rumo(b, e), b.ang));
        const esperava = !b.caminho.length && giro < 0.35;
        let r = 0.41 - b.c.atrib.reflexo * 0.0017 + giro * 0.09;
        if (esperava) r *= 0.64 - b.c.atrib.posicionamento * 0.0014;
        // Quem vinha andando precisa parar antes de atirar com precisão; bons de entrada perdem menos.
        else if (b.caminho.length) r += (b.correr ? 0.2 : 0.1) * (1.25 - b.c.atrib.entrada * 0.008);
        b.reagir = Math.max(2, seg(r * this.rng.entre(0.85, 1.25)));
      }
    }
    if (alvo >= 0) { this.duelar(b, this.bonecos[alvo]!); return; }
    if (this.chao.length) this.catar(b);

    if (b.bala < arma.pente * 0.4 && b.recarregando === 0 && this.t - b.ultimoTiro > seg(0.8)) b.recarregando = seg(arma.recarga);

    if (b.caminho.length && this.t >= b.esperaAte) {
      const p = b.caminho[0]!;
      // Cego recua devagar em vez de correr para o inimigo.
      if (b.cego <= seg(0.4)) this.mover(b, 1);
      const s = this.lembranca(b, 2.5);
      const rumo = s && this.dist(s.x, s.y, b.x, b.y) < 32 ? this.rumo(b, s) : this.rumo(b, { x: p[0], y: p[1] });
      this.girar(b, rumo, 0.42);
    } else if (!b.caminho.length) {
      const s = this.lembranca(b, 4);
      if (s) this.girar(b, this.rumo(b, s), 0.34);
      else if (b.olhar) this.girar(b, this.rumo(b, { x: b.olhar[0], y: b.olhar[1] }) + (this.t % 90 < 12 ? 0.35 : 0), 0.2);
    }
  }
  /** Este item melhora o que o jogador leva? Mesmos limites da compra: 4 granadas, 2 flashes e 1 das outras. */
  private quer(b: Boneco, x: NoChao['item']): boolean {
    if (x === 'kit') return b.lado === 'CT' && !b.c.kit;
    if (ehArma(x) && b.c.arma === 'awp') return false;
    if (ehArma(x)) return valorDaArma(x, b.c.funcao) >= valorDaArma(b.c.arma, b.c.funcao) + 300;
    return b.granadas.length < 4 && b.granadas.filter((g) => g === x).length < (x === 'flash' ? 2 : 1);
  }
  /** AWP no chão e ninguém vivo do time com uma: pega quem atira melhor com ela entre os que estão perto. */
  private faltaAwp(b: Boneco, q: NoChao): boolean {
    const time = this.bonecos.filter((o) => o.vivo && o.lado === b.lado);
    if (q.item !== 'awp' || time.some((o) => o.c.arma === 'awp' || (o !== b && o.pegar?.item === 'awp'))) return false;
    return !time.some((o) => o !== b && o.c.atrib.awp > b.c.atrib.awp && o.alvo < 0 && !o.acao && !o.pegar && o.i !== this.buscaC4 && this.dist(o.x, o.y, q.x, q.y) < 12 && this.mapa.caminhaReto(o.x, o.y, q.x, q.y, o.baixo, q.baixo));
  }
  /** Sem inimigo à vista, pega do chão arma melhor, granada que falta e kit. */
  private catar(b: Boneco): void {
    if (b.pegar) {
      const a = b.pegar;
      if (!this.chao.includes(a) || !b.caminho.length) {
        if (this.chao.includes(a) && this.dist(b.x, b.y, a.x, a.y) < 1 && b.baixo === !!a.baixo) {
          this.chao.splice(this.chao.indexOf(a), 1);
          if (ehArma(a.item)) {
            // A arma velha fica no lugar, para um companheiro pior armado.
            if (ARMAS[b.c.arma].preco > 200) this.chao.push({ x: a.x, y: a.y, baixo: a.baixo, item: b.c.arma, bala: Math.max(5, b.bala) });
            b.c.arma = a.item; b.bala = a.bala; b.recarregando = 0; b.espera = seg(0.7);
          } else if (a.item === 'kit') b.c.kit = true;
          else b.granadas.push(a.item);
          this.eventos.push({ t: this.t, tipo: 'pegou', quem: b.i, item: a.item });
        }
        b.pegar = null; b.meta = null;
      }
      return;
    }
    if (b.acao || b.i === this.buscaC4 || this.t % 5 !== b.i % 5) return;
    // Com a C4 correndo, desvio longo custa o round; com inimigo recém-visto, só vale arma ou o que está no pé.
    const aperto = this.restante() < 15, tenso = this.lembranca(b, 1.5) !== null;
    let a: NoChao | null = null, nota = 0;
    for (const q of this.chao) {
      const d = this.dist(b.x, b.y, q.x, q.y), arma = ehArma(q.item);
      const falta = q.item === 'awp' && d < 20 && this.faltaAwp(b, q);
      if (d > (aperto ? 2.5 : falta ? 20 : arma ? 12 : tenso ? 2.5 : 7) || (!falta && !this.quer(b, q.item)) || this.noFogo(q)) continue;
      const n = (falta ? 30 : arma ? 20 : q.item === 'kit' ? 10 : 8) - d;
      if (n <= nota || this.bonecos.some((o) => o.pegar === q && o.vivo) || !this.mapa.caminhaReto(b.x, b.y, q.x, q.y, b.baixo, q.baixo)) continue;
      a = q; nota = n;
    }
    if (!a) return;
    b.meta = null;
    this.ir(b, [a.x, a.y], true, a.baixo);
    b.pegar = a;
  }
  private lembranca(b: Boneco, segs: number): Saber | null {
    let melhor: Saber | null = null, md = 1e9;
    for (const s of b.sabe) {
      if (!s || this.t - s.t > segs * TPS) continue;
      const d = this.dist(s.x, s.y, b.x, b.y);
      if (d < md) { md = d; melhor = s; }
    }
    return melhor;
  }
  private escolherAlvo(b: Boneco): number {
    let melhor = -1, nota = 1e9;
    for (const e of this.bonecos) {
      if (!b.ve[e.i] || !e.vivo) continue;
      const giro = Math.abs(angDif(this.rumo(b, e), b.ang));
      const n = this.reta(b, e) * 0.05 + giro * 1.5 - (e.i === b.alvo ? 0.8 : 0);
      if (n < nota) { nota = n; melhor = e.i; }
    }
    return melhor;
  }

  /** Chance de cada tiro acertar. É aqui que mira, arma, distância e situação se encontram. */
  chanceTiro(b: Boneco, e: Boneco, andando: boolean): { p: number; cabeca: number } {
    const arma = ARMAS[b.c.arma], d = this.reta(b, e), at = b.c.atrib;
    const hab = limitar((arma.tipo === 'sniper' ? 0.7 * at.awp + 0.3 * at.mira : at.mira) / 99 + b.forma, 0.02, 1.1);
    let p = 0.44 * arma.prec * (0.84 + 0.3 * hab) * Math.exp(-((d / arma.alcance) ** 2) * 0.8);
    if (arma.tipo === 'sniper') p = 0.7 * arma.prec * (0.8 + 0.22 * hab) * (d < 6 ? 0.6 : 1);
    // Mira já posta no ângulo: os primeiros tiros saem melhores.
    if (!b.caminho.length && b.sequencia <= 3) p *= 1.12 + 0.0012 * at.posicionamento;
    if (andando) p *= arma.mov + 0.1 * (at.entrada / 99);
    if (e.movendo) p *= e.correndo ? 0.72 : 0.88;
    if (b.sequencia > 4) p *= Math.max(0.5, 1 - (b.sequencia - 4) * 0.045 * (1.3 - hab));
    if (b.vida < 40) p *= 0.95;
    // Sozinho contra mais de um: quem tem clutch mantém a calma.
    if (this.vivos(b.lado) === 1 && this.vivos(e.lado) > 1) p *= 0.86 + 0.0026 * at.clutch;
    let cabeca = arma.tipo === 'sniper' ? 0.1 : (arma.tipo === 'pistola' ? 0.3 : 0.13) + 0.12 * hab;
    if (this.mapa.protegido(b.x, b.y, e.x, e.y)) { p *= 0.62; cabeca = 0.6; }
    return { p: limitar(p, 0.01, 0.97), cabeca };
  }

  /** CT avançado com dois ou mais em cima: larga o duelo e volta para o posto. */
  private cercado(b: Boneco): boolean {
    const p = b.lado === 'CT' ? this.guiaCT.papeis[b.i - 5]! : null;
    if (!p?.casa || this.c4.plantada) return false;
    const contra = this.bonecos.filter((o) => o.vivo && o.lado === 'TR' && b.ve[o.i]).length;
    const junto = this.bonecos.filter((o) => o.vivo && o.lado === 'CT' && this.dist(o.x, o.y, b.x, b.y) < 9).length;
    if (contra <= junto || this.dist(b.x, b.y, ...p.casa.p) < 6) return false;
    p.pos = p.casa; p.volta = undefined;
    this.ir(b, p.pos.p, true);
    return true;
  }

  private duelar(b: Boneco, e: Boneco): void {
    const arma = ARMAS[b.c.arma], d = this.reta(b, e);
    const desvio = this.girar(b, this.rumo(b, e), 0.3 + b.c.atrib.reflexo * 0.002);
    // Só avança atirando quem está de SMG ou muito agressivo e perto; o resto para para mirar.
    const avanca = b.caminho.length > 0 && b.lado === 'TR' && d > 5 && this.faseTR === 'entrar' && this.agr.TR + (arma.tipo === 'smg' ? 2 : 0) >= 5;
    if (avanca) this.mover(b, 0.75);
    else if ((b.salvando || this.cercado(b)) && b.caminho.length) { this.mover(b, 1); return; }
    if (b.reagir > 0) { b.reagir--; return; }
    if (b.recarregando > 0 || b.espera > 0 || desvio > 0.12) return;
    if (b.bala <= 0) { b.recarregando = seg(arma.recarga); return; }
    if (this.t - b.ultimoTiro > seg(0.45)) b.sequencia = 0;
    b.bala--; b.sequencia++; b.ultimoTiro = this.t;
    const cad = (60 / arma.rpm) * TPS;
    // De longe, rajadas curtas: pausa para o recuo assentar.
    const pausa = d > 22 && arma.tipo !== 'sniper' && b.sequencia % 4 === 0 ? seg(0.28) : 0;
    b.espera = Math.floor(cad) + (this.rng.chance(cad % 1) ? 1 : 0) - 1 + pausa;
    if (pausa) b.sequencia = 0;
    const { p, cabeca } = this.chanceTiro(b, e, avanca);
    const acerto = this.rng.chance(p);
    this.eventos.push({ t: this.t, tipo: 'tiro', de: b.i, x: e.x, y: e.y, acerto });
    for (const o of this.bonecos) if (o.vivo && o.lado !== b.lado && !o.ve[b.i] && this.dist(o.x, o.y, b.x, b.y) < 48) this.ouvir(o, b, 2.5);
    if (!acerto) return;
    const r = this.rng.num();
    const regiao = r < cabeca ? 'cabeca' : r < 0.93 ? 'corpo' : 'perna';
    let dano = arma.dano * (regiao === 'cabeca' ? 4 : regiao === 'perna' ? 0.75 : this.rng.chance(0.25) ? 1.25 : 1) * Math.pow(0.985, d / 9);
    const blindado = regiao === 'cabeca' ? e.c.capacete && e.colete > 0 : regiao === 'corpo' && e.colete > 0;
    if (blindado) { const cheio = dano; dano *= arma.pen; e.colete = Math.max(0, e.colete - (cheio - dano) / 2); }
    this.ferir(e, Math.floor(dano), b.i, regiao, b.c.arma, regiao === 'cabeca');
  }

  private ferir(e: Boneco, valor: number, de: number, regiao: Extract<Evento, { tipo: 'dano' }>['regiao'], arma: string, hs: boolean): void {
    // O round pode acabar (desarme) no meio do instante: depois disso ninguém mais se fere.
    if (this.fim || !e.vivo || valor <= 0) return;
    const real = Math.min(e.vida, valor);
    e.vida -= real;
    this.eventos.push({ t: this.t, tipo: 'dano', de, em: e.i, valor: real, regiao });
    const autor = this.bonecos[de];
    const inimigo = autor !== undefined && autor.lado !== e.lado;
    if (inimigo) { this.estat[de]!.dano += real; this.danos[e.i]![de]! += real; }
    if (e.vida > 0) return;
    e.vivo = false; e.acao = ''; e.ve.fill(false); e.pegar = null;
    if (ARMAS[e.c.arma].preco > 200) this.chao.push({ x: e.x, y: e.y, baixo: e.baixo, item: e.c.arma, bala: Math.max(5, e.bala) });
    const cai = CAI.find((g) => e.granadas.includes(g));
    if (cai) this.chao.push({ x: e.x, y: e.y, baixo: e.baixo, item: cai, bala: 0 });
    if (e.c.kit) this.chao.push({ x: e.x, y: e.y, baixo: e.baixo, item: 'kit', bala: 0 });
    e.granadas = []; e.c.kit = false;
    this.estat[e.i]!.mortes = 1;
    const dano = this.danos[e.i]!;
    let assist = -1;
    dano.forEach((v, k) => { if (k !== de && v >= 40 && (assist < 0 || v > dano[assist]!)) assist = k; });
    if (assist >= 0) this.estat[assist]!.assists++;
    const primeira = !this.mortes.some((m) => m.de >= 0);
    let trade = false;
    if (inimigo) {
      const s = this.estat[de]!;
      s.kills++;
      if (hs) s.hs++;
      s.recompensa += ARMAS[arma as keyof typeof ARMAS]?.recompensa ?? 300;
      if (primeira) { s.abertura = 1; this.estat[e.i]!.abertura = -1; }
      for (const m of this.mortes) if (m.de === e.i && this.t - m.t < seg(5)) { trade = true; this.estat[m.em]!.trocado = true; }
      // Companheiro caiu: quem está perto sabe de onde veio e pode trocar.
      for (const o of this.bonecos) if (o.vivo && o.lado === e.lado && this.dist(o.x, o.y, e.x, e.y) < 20) o.sabe[de] = { x: autor.x, y: autor.y, t: this.t, visto: true };
    }
    this.mortes.push({ t: this.t, de: inimigo ? de : -1, em: e.i });
    this.eventos.push({ t: this.t, tipo: 'kill', de, em: e.i, arma, hs, cego: (autor?.cego ?? 0) > 0, trade, abertura: inimigo && primeira, assist });
    if (this.c4.com === e.i) {
      this.c4.com = -1; this.c4.x = e.x; this.c4.y = e.y; this.c4.baixo = e.baixo;
      this.eventos.push({ t: this.t, tipo: 'c4', acao: 'caiu', quem: e.i });
    }
  }

  // ---------- utilitários ----------
  private lancar(b: Boneco, g: Granada, alvo: Ponto): boolean {
    const k = b.granadas.indexOf(g), d = this.dist(b.x, b.y, alvo[0], alvo[1]);
    if (k < 0 || b.acao || b.alvo >= 0 || b.cego > 0 || d > 48 || d < 3) return false;
    b.granadas.splice(k, 1);
    b.acao = 'lancando'; b.ocupado = seg(0.6);
    const erro = (1.9 - b.c.atrib.utilitario * 0.017) * (0.4 + d / 40);
    let ax = alvo[0] + this.rng.normal() * erro, ay = alvo[1] + this.rng.normal() * erro;
    if (!this.mapa.livre(ax, ay)) [ax, ay] = alvo;
    const chega = this.t + seg(0.6 + d / 17);
    this.projeteis.push({ granada: g, de: b.i, ox: b.x, oy: b.y, ax, ay, t0: this.t + seg(0.4), t1: chega });
    this.eventos.push({ t: this.t, tipo: 'lanca', de: b.i, granada: g, alvo: [ax, ay], chega });
    return true;
  }
  private atualizarUtilitarios(): void {
    if (this.projeteis.length) {
      const prontos = this.projeteis.filter((p) => p.t1 <= this.t);
      if (prontos.length) {
        this.projeteis = this.projeteis.filter((p) => p.t1 > this.t);
        for (const p of prontos) this.detonar(p);
      }
    }
    if (this.smokes.some((s) => s.ate <= this.t)) { this.smokes = this.smokes.filter((s) => s.ate > this.t); this.pintar(); }
    if (this.fogos.some((s) => s.ate <= this.t)) { this.fogos = this.fogos.filter((s) => s.ate > this.t); this.pintar(); }
    if (this.buracos.some((b) => b.ate <= this.t)) { this.buracos = this.buracos.filter((b) => b.ate > this.t); this.pintar(); }
    if (this.temFogo && this.t % 4 === 0)
      for (const b of this.bonecos) {
        if (!b.vivo || !this.noFogo(b)) continue;
        const f = this.fogos.find((q) => q.celulas.includes(this.mapa.indice(b.x, b.y)));
        if (f) this.ferir(b, (regras.utilitario.fogoDanoSeg * 4) / TPS, f.de, 'fogo', 'molotov', false);
      }
  }
  buracos: { x: number; y: number; ate: number }[] = [];
  private pintar(): void {
    this.fumaca.fill(0);
    this.chamas.fill(0);
    for (const s of this.smokes) for (const i of s.celulas) this.fumaca[i] = 1;
    for (const h of this.buracos) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
      const i = this.mapa.indice(h.x + x, h.y + y);
      if (i >= 0 && i < this.fumaca.length) this.fumaca[i] = 0;
    }
    for (const f of this.fogos) for (const i of f.celulas) this.chamas[i] = 1;
    this.temFogo = this.fogos.length > 0;
  }
  private detonar(p: Projetil): void {
    const { ax: x, ay: y } = p, u = regras.utilitario, lado = this.bonecos[p.de]!.lado;
    if (p.granada === 'smoke') {
      const celulas = this.mapa.espalhar(x, y, 42, 4);
      this.smokes.push({ x, y, celulas, inicio: this.t, ate: this.t + seg(u.smokeSeg) });
      const c = new Set(celulas);
      this.fogos = this.fogos.filter((f) => !f.celulas.some((i) => c.has(i)));
      this.pintar();
    } else if (p.granada === 'fogo') {
      const celulas = this.mapa.espalhar(x, y, 28, 3.4);
      if (!celulas.some((i) => this.fumaca[i])) {
        this.fogos.push({ x, y, celulas, de: p.de, inicio: this.t, ate: this.t + seg(lado === 'TR' ? u.molotovSeg : u.incendiariaSeg) });
        this.pintar();
      }
    } else if (p.granada === 'he') {
      for (const b of this.bonecos) {
        const d = this.dist(b.x, b.y, x, y);
        if (!b.vivo || d > u.heRaio || !this.mapa.ve(x, y, b.x, b.y, undefined, false, b.baixo)) continue;
        this.ferir(b, Math.floor(u.heDano * (1 - d / u.heRaio) * (b.colete > 0 ? 0.57 : 1)), p.de, 'he', 'he', false);
      }
      if (this.smokes.length) { this.buracos.push({ x, y, ate: this.t + seg(u.buracoSeg) }); this.pintar(); }
    } else {
      for (const b of this.bonecos) {
        const d = this.dist(b.x, b.y, x, y);
        if (!b.vivo || d > 32 || !this.mapa.ve(x, y, b.x, b.y, this.fumaca, false, b.baixo)) continue;
        const olha = Math.cos(angDif(this.rumo(b, { x, y }), b.ang));
        let s = 2.3 * (1 - d / 36) * (olha > 0.5 ? 1 : olha > 0 ? 0.55 : 0.15);
        // O time foi avisado e vira o rosto; quem tem utilitário melhor avisa melhor.
        if (b.lado === lado) s *= 0.35 - this.bonecos[p.de]!.c.atrib.utilitario * 0.003;
        if (s < 0.25) continue;
        b.cego = Math.max(b.cego, seg(s));
        b.ve.fill(false);
        this.eventos.push({ t: this.t, tipo: 'cegou', em: b.i, de: p.de, seg: s });
      }
    }
    if (lado === 'TR' && !this.c4.plantada) for (const z of ['A', 'B'] as Bomb[]) if (this.dist(x, y, ...this.mapa.json.bombs[z].centro) < 20) this.sinais.push({ t: this.t, bomb: z });
    this.eventos.push({ t: this.t, tipo: 'detona', granada: p.granada, x, y });
  }
  private sairDoFogo(b: Boneco): void {
    const alvo = b.caminho[0];
    if (alvo && !this.chamas[this.mapa.indice(alvo[0], alvo[1])]) return;
    for (const i of this.mapa.espalhar(b.x, b.y, 120, 9)) {
      const x = (i % this.mapa.l) + 0.5, y = Math.floor(i / this.mapa.l) + 0.5;
      if (this.chamas[i] || !this.mapa.livre(x, y)) continue;
      if (b.acao) { b.acao = ''; b.ocupado = 0; }
      this.ir(b, [x, y], true);
      return;
    }
  }

  // ---------- C4 ----------
  private concluir(b: Boneco): void {
    if (b.acao === 'plantando') {
      const j = this.mapa.json.bombs;
      Object.assign(this.c4, { x: b.x, y: b.y, baixo: b.baixo, com: -1, plantada: true, tPlante: this.t, bomb: dentro(j.A.plante, b.x, b.y) ? 'A' : 'B' });
      this.estat[b.i]!.plantou = true;
      this.eventos.push({ t: this.t, tipo: 'c4', acao: 'plantou', quem: b.i });
      this.faseTR = 'pos';
      for (const o of this.bonecos) if (o.lado === 'TR') this.parar(o);
    } else {
      this.estat[b.i]!.desarmou = true;
      this.eventos.push({ t: this.t, tipo: 'c4', acao: 'desarmou', quem: b.i });
      this.terminar('CT', 'desarme');
    }
    b.acao = '';
  }

  // ---------- o IGL ----------
  /** Quem chama o jogo: o IGL vivo ou, sem ele, o de maior liderança. */
  igl(lado: Lado): number {
    const v = this.bonecos.filter((b) => b.vivo && b.lado === lado);
    return (v.find((b) => b.c.funcao === 'igl') ?? v.sort((a, b) => b.c.atrib.lideranca - a.c.atrib.lideranca || a.i - b.i)[0])?.i ?? -1;
  }
  private chamar(lado: Lado, oque: string): void { this.eventos.push({ t: this.t, tipo: 'fase', texto: `igl:${lado}:${this.igl(lado)}:${oque}` }); }
  /** Bom líder lê em cerca de 1 s; fraco, em 3 s. */
  private leu(lado: Lado): boolean { const i = this.igl(lado); return i >= 0 && this.rng.chance(0.2 + this.bonecos[i]!.c.atrib.lideranca * 0.006); }
  /**
   * Decide com o que o time viu e ouviu, nunca com o que só o motor sabe.
   * Tática de bomb fixo é a escolha do técnico: só cai com motivo forte. Tática aberta deixa o IGL procurar o lado fraco.
   */
  private iglTR(time: Boneco[]): void {
    const g = this.guiaTR, bombs = this.mapa.json.bombs, resta = this.restante(), ct = this.vivos('CT'), t = this.ent.planoTR.tatica;
    if (time.some((b) => b.salvando)) return;
    if (!this.ent.tudoOuNada?.TR && ((time.length === 1 && ct >= 4 && resta < 45) || (time.length <= 2 && ct - time.length >= 3 && resta < 30)) && time.some((b) => ARMAS[b.c.arma].preco >= 1800) && this.leu('TR')) {
      for (const b of time) b.salvando = true;
      this.chamar('TR', 'salva');
      return;
    }
    if (this.mudou || this.c4.com < 0 || resta < 58 || time.length < 2) return;
    const z = g.bomb, o: Bomb = z === 'A' ? 'B' : 'A';
    const vistos = (q: Bomb) => this.ameaca('TR', ...bombs[q].centro, 30, 12);
    const abatidos = (q: Bomb) => this.mortes.filter((m) => m.em >= 5 && this.dist(this.bonecos[m.em]!.x, this.bonecos[m.em]!.y, ...bombs[q].centro) < 32).length;
    // Entrada travada não troca de bomb: medido, insistir vence o dobro de vezes que atravessar o mapa.
    let motivo = '';
    if (this.faseTR === 'posicionar' && this.t > seg(12)) {
      const aberta = t === 'default' || t === 'meio' || t === 'contato' || t === 'pick';
      if (vistos(z) >= 3 && vistos(o) <= 1) motivo = 'cheio';
      else if (aberta && vistos(z) - abatidos(z) - (vistos(o) - abatidos(o)) >= 2) motivo = 'fraco';
    }
    if (!motivo || !this.leu('TR')) return;
    this.mudou = true; g.fake = null;
    this.trocarBomb(time);
    this.chamar('TR', `${motivo}:${o}`);
  }
  // ---------- decisões do time TR ----------
  private pensarTR(): void {
    const g = this.guiaTR, time = this.bonecos.filter((b) => b.vivo && b.lado === 'TR');
    if (!time.length) return;
    const resta = this.restante(), bomb = this.mapa.json.bombs[g.bomb];
    if (this.c4.plantada) { this.posPlante(time); return; }
    if (this.t % 20 === 0) this.iglTR(time);
    if (time.every((b) => b.salvando)) { for (const b of time) if (!b.acao) this.ir(b, this.mapa.json.spawns.TR[0]!, true); return; }

    // C4 no chão: o mais próximo busca.
    let buscando = -1;
    if (this.c4.com >= 0 || !this.bonecos[this.buscaC4]?.vivo) this.buscaC4 = -1;
    if (this.c4.com < 0) {
      // Escolhido um, ele vai até o fim: trocar a cada instante deixava dois empatados sem sair do lugar.
      if (this.buscaC4 < 0) {
        const anda = (q: Boneco) => { let x = q.x, y = q.y, d = 0; for (const [u, v] of this.mapa.caminho(x, y, this.c4.x, this.c4.y, undefined, q.baixo, this.c4.baixo) ?? [[1e6, 1e6]]) { d += this.mapa.trecho(x, y, u!, v!); x = u!; y = v!; } return d; };
        this.buscaC4 = time.map((q) => ({ q, d: anda(q) })).sort((p, q) => p.d - q.d || p.q.i - q.q.i)[0]!.q.i;
      }
      const b = this.bonecos[this.buscaC4]!;
      buscando = b.i;
      b.pegar = null;
      if (this.chegou(b, [this.c4.x, this.c4.y], 1) && b.baixo === this.c4.baixo) {
        this.c4.com = b.i; b.meta = null; buscando = this.buscaC4 = -1;
        this.eventos.push({ t: this.t, tipo: 'c4', acao: 'pegou', quem: b.i });
      } else if (!b.acao) this.ir(b, [this.c4.x, this.c4.y], true, this.c4.baixo);
    }

    if (this.faseTR === 'posicionar') {
      const ft = g.finta, finge = (b: Boneco) => ft !== undefined && this.t >= ft.seg * TPS && ft.quem.includes(b.i) && b.i !== this.c4.com;
      const perto = time.filter((b) => finge(b) || this.chegou(b, g.papeis[b.i]!.espera, 2.5)).length;
      if (ft?.fila.length && this.t >= ft.seg * TPS) this.jogarFila(time.filter(finge), ft.fila, 48);
      const hora = this.t >= g.execSeg * TPS;
      for (const b of time) {
        if (b.i === buscando || b.acao) continue;
        const p = g.papeis[b.i]!;
        // Finta: corre a rota dele, para ser ouvido.
        if (finge(b)) { this.ir(b, this.passo(b, p.via, p.entrada), true); b.olhar = this.mapa.json.bombs[g.bomb === 'A' ? 'B' : 'A'].centro; continue; }
        // Corre até perto da linha de contato e então anda em silêncio.
        this.ir(b, p.espera, g.correr || this.dist(b.x, b.y, p.espera[0], p.espera[1]) > 16);
        if (this.chegou(b, p.espera, 1.5)) b.olhar = p.via[0] ?? p.entrada;
      }
      if (g.fake && !this.fakeFeito && hora) { this.fakeFeito = true; this.jogarSerie(time, g.fake, 2); }
      const extra = g.fake ? 7 : 0;
      const vantagem = this.t > seg(22) && time.length > this.vivos('CT') && this.mortes.length > 0;
      if ((hora && this.t >= (g.execSeg + extra) * TPS && perto >= time.length * 0.6) || this.t > (g.execSeg + extra + 9) * TPS || resta < 42 || (vantagem && perto >= Math.min(3, Math.ceil(time.length * 0.6)))) { if (!hora && vantagem) this.chamar('TR', `acelera:${g.bomb}`); this.preparar(time); }
      return;
    }
    if (this.faseTR === 'preparar') {
      if (this.t >= this.tEntrar) {
        this.faseTR = 'entrar';
        this.eventos.push({ t: this.t, tipo: 'fase', texto: `entrada:${g.bomb}` });
        for (const b of time) b.esperaAte = this.t + seg(g.papeis[b.i]!.atraso);
      } else { if (g.fila) this.jogarFila(time, g.fila, 48); return; }
    }
    if (this.faseTR === 'entrar') {
      // O que faltou sai no caminho, enquanto ainda ajuda a entrar.
      if (g.fila?.length && this.t - this.tEntrar < seg(g.execSeg === 0 ? 30 : 12)) this.jogarFila(time, g.fila, 30);
      const salvar = resta < 14 && !this.ent.tudoOuNada?.TR && !time.some((b) => b.i === this.c4.com && this.dist(b.x, b.y, bomb.centro[0], bomb.centro[1]) < 30);
      // Com mais gente que o CT, entra logo: basta um já dentro, e quem foi segurar um ângulo longe do centro também conta.
      const mais = time.length > this.vivos('CT');
      const dominado = time.filter((b) => { const p = g.papeis[b.i]!.pos; return this.dist(b.x, b.y, bomb.centro[0], bomb.centro[1]) < 14 || (mais && b.i !== this.c4.com && b.meta?.[0] === p[0] && b.meta[1] === p[1]); }).length;
      const basta = mais ? 1 : Math.min(2, time.length), leva = this.bonecos[this.c4.com];
      if (!leva || !this.chegou(leva, g.papeis[leva.i]!.entrada, 2.2)) this.naPorta = this.t;
      if (salvar && !time.some((b) => b.salvando)) this.chamar('TR', 'salva');
      for (const b of time) {
        if (b.i === buscando || b.acao) continue;
        if (salvar || b.salvando) { b.salvando = true; this.ir(b, this.mapa.json.spawns.TR[0]!, true); continue; }
        const p = g.papeis[b.i]!;
        if (b.i === this.c4.com) {
          const zona = dentro(bomb.plante, b.x, b.y);
          const seguro = this.ameaca('TR', bomb.centro[0], bomb.centro[1], 12, 1.5) === 0 || resta < 15 || dominado >= 3;
          if (zona && b.alvo < 0 && seguro && this.dist(b.x, b.y, bomb.centro[0], bomb.centro[1]) < 5) {
            this.parar(b); b.acao = 'plantando'; b.ocupado = seg(regras.tempo.plante);
          } else if (dominado >= basta || resta < 25 || this.t - this.naPorta > seg(mais ? 4 : 8)) this.ir(b, bomb.centro, true);
          else this.ir(b, this.passo(b, p.via, p.entrada), true);
          continue;
        }
        const entrou = this.chegou(b, p.entrada, 2.2);
        if (entrou) b.olhar = bomb.centro;
        if (entrou || (b.meta && b.meta[0] === bomb.centro[0])) this.ir(b, this.chegou(b, bomb.centro, 3) ? p.pos : bomb.centro, false);
        else if (!(b.meta && b.meta[0] === p.pos[0] && b.meta[1] === p.pos[1])) this.ir(b, this.passo(b, p.via, p.entrada), true);
      }
      if (this.t % 20 === 0 && this.util.TR > 0) this.flashDeApoio(time, bomb.centro);
    }
  }
  /** Próximo ponto da rota: passa pelos desvios, em ordem, antes da entrada. */
  private passo(b: Boneco, via: Ponto[], fim: Ponto): Ponto {
    while (b.passou < via.length) { if (!this.chegou(b, via[b.passou]!, 2)) return via[b.passou]!; b.passou++; }
    return fim;
  }
  private trocarBomb(time: Boneco[]): void {
    const g = this.guiaTR;
    g.bomb = g.bomb === 'A' ? 'B' : 'A'; g.peloMeio = []; g.fila = g.finta = undefined;
    const a = this.mapa.json.ataque[g.bomb];
    time.forEach((b, k) => {
      Object.assign(g.papeis[b.i]!, { espera: a.espera[k]!, via: [], entrada: a.entrada[k]!, pos: a.pos[k]! });
      b.meta = null;
    });
    this.faseTR = 'posicionar';
    g.execSeg = Math.max(g.execSeg, this.t / TPS + 4);
  }
  private preparar(time: Boneco[]): void {
    const g = this.guiaTR;
    this.faseTR = 'preparar';
    // Barulho feito: quem fingiu larga o outro bomb e vem entrar com o time.
    g.finta?.quem.forEach((i, k) => { Object.assign(g.papeis[i]!, { via: [], entrada: g.finta!.depois[k]! }); });
    const n = g.fila ? this.jogarFila(time, g.fila, 48) : g.usaUtil ? this.jogarSerie(time, g.bomb, this.util.TR === 0 ? 1 : g.maxGran) : 0;
    this.tEntrar = this.t + seg(n > 0 ? (g.fila?.length ? 3.8 : 2.6) : 0.4);
  }
  /** Granadas desenhadas pelo técnico: joga quem está mais perto e tem. O que não sai agora continua na fila. */
  private jogarFila(time: Boneco[], fila: [Granada, Ponto][], alcance: number): number {
    let n = 0;
    for (let k = 0; k < fila.length;) {
      const [g, p] = fila[k]!, longe = (q: Boneco) => this.dist(q.x, q.y, p[0], p[1]);
      // Fogo, HE e flash não caem em cima de companheiro.
      const b = g !== 'smoke' && time.some((q) => longe(q) < 5) ? undefined : time.filter((q) => q.granadas.includes(g) && !q.acao && q.i !== this.buscaC4 && longe(q) < alcance).sort((q, w) => longe(q) - longe(w) || q.i - w.i).find((q) => this.lancar(q, g, p));
      if (b) { fila.splice(k, 1); n++; } else k++;
    }
    return n;
  }
  /** Granadas da execução: smokes nos ângulos, fogo nos cantos e flash por último. */
  private jogarSerie(time: Boneco[], bomb: Bomb, maximo: number): number {
    const a = this.mapa.json.ataque[bomb];
    const lista: [Granada, Ponto][] = [
      ...(this.faseTR === 'preparar' && bomb === this.guiaTR.bomb ? this.guiaTR.peloMeio : []),
      ...a.smokes.map((p) => ['smoke', p] as [Granada, Ponto]),
      ...a.molotovs.map((p) => ['fogo', p] as [Granada, Ponto]),
      ...a.flashes.map((p) => ['flash', p] as [Granada, Ponto]),
    ];
    let n = 0;
    for (const [g, p] of lista) {
      if (n >= maximo) break;
      const b = time.find((q) => q.granadas.includes(g) && !q.acao && this.dist(q.x, q.y, p[0], p[1]) < 48);
      if (b && this.lancar(b, g, p)) n++;
    }
    return n;
  }
  private flashDeApoio(time: Boneco[], c: Ponto): void {
    // Não joga onde o próprio time já está.
    if (time.some((q) => this.dist(q.x, q.y, c[0], c[1]) < 9) || this.projeteis.length) return;
    const b = time.find((q) => q.granadas.includes('flash') && !q.acao && q.alvo < 0 && this.dist(q.x, q.y, c[0], c[1]) < 26);
    if (b && this.rng.chance(0.25 + b.c.atrib.utilitario * 0.004)) this.lancar(b, 'flash', c);
  }
  private posPlante(time: Boneco[]): void {
    const c: Ponto = [this.c4.x, this.c4.y], a = this.mapa.json.ataque[this.c4.bomb!];
    const desarmando = this.bonecos.some((b) => b.acao === 'desarmando' && this.dist(b.x, b.y, c[0], c[1]) < 3);
    const acabando = this.restante() < 6 && !this.ent.tudoOuNada?.TR;
    time.forEach((b, k) => {
      if (b.acao) return;
      const p = a.pos[k % a.pos.length]!;
      if (b.salvando || (acabando && this.dist(b.x, b.y, c[0], c[1]) < 25 && !desarmando)) { this.ir(b, this.mapa.json.spawns.TR[0]!, true); return; }
      // O som do desarme traz quem estava escondido.
      if (desarmando) { this.ir(b, c, true); return; }
      this.ir(b, p, false);
      b.olhar = c;
      const s = this.lembranca(b, 1.5);
      if (s && this.util.TR > 0 && this.t % 20 === 0) this.granadaEm(b, s);
    });
  }
  private granadaEm(b: Boneco, s: Saber): void {
    const g = (['fogo', 'he', 'flash'] as Granada[]).find((x) => b.granadas.includes(x));
    if (g && this.mapa.livre(s.x, s.y) && this.rng.chance(0.15 + b.c.atrib.utilitario * 0.004)) this.lancar(b, g, [s.x, s.y]);
  }

  // ---------- decisões do time CT ----------
  private pensarCT(): void {
    const g = this.guiaCT, time = this.bonecos.filter((b) => b.vivo && b.lado === 'CT');
    if (!time.length) return;
    const bombs = this.mapa.json.bombs;
    if (this.c4.plantada) { this.retake(time); return; }
    if (this.faseCT === 'salvar') { for (const b of time) { b.salvando = true; this.ir(b, this.mapa.json.spawns.CT[0]!, true); } return; }

    const sinal = (z: Bomb) => Math.min(2, this.sinais.filter((s) => s.bomb === z && this.t - s.t < seg(6)).length);
    const ameaca = { A: this.ameaca('CT', ...bombs.A.centro, 34, 5) + sinal('A'), B: this.ameaca('CT', ...bombs.B.centro, 34, 5) + sinal('B') };
    for (const z of ['A', 'B'] as Bomb[]) {
      const caiu = this.mortes.some((m) => m.em >= 5 && this.t - m.t < seg(6) && this.dist(this.bonecos[m.em]!.x, this.bonecos[m.em]!.y, ...bombs[z].centro) < 18);
      const forte = ameaca[z] >= g.sensivel || (ameaca[z] >= 2 && caiu);
      if (forte && ameaca[z] > ameaca[z === 'A' ? 'B' : 'A'] && (!this.girou || (this.girou.para !== z && this.t - this.girou.t > seg(6)))) {
        // Quanto melhor o líder, mais rápida a leitura.
        this.girou = { t: this.t + seg(1.5 - this.media('CT', 'lideranca') * 0.011), para: z };
        this.eventos.push({ t: this.t, tipo: 'fase', texto: `rotacao:${z}` });
      }
    }
    if (this.girou && this.t - this.girou.t > seg(15) && ameaca[this.girou.para] === 0) this.girou = null;
    if (this.recuoEm) {
      // Recuado: espera o ataque gastar as granadas e volta com o time todo de uma vez.
      const { t, z } = this.recuoEm, c = bombs[z].centro, volta = this.t - t > seg(11);
      if (this.t - t > seg(20) && ameaca[z] === 0) this.recuoEm = null;
      for (const b of time) {
        if (b.acao) continue;
        this.ir(b, volta ? c : this.mapa.json.spawns.CT[1]!, true);
        b.olhar = c;
        if (volta && this.util.CT > 0 && this.t % 20 === 0 && this.dist(b.x, b.y, ...c) < 26 && !this.projeteis.length) {
          const x = (['flash', 'he', 'fogo'] as Granada[]).find((k) => b.granadas.includes(k));
          if (x && this.rng.chance(0.4)) this.lancar(b, x, c);
        }
      }
      return;
    }
    if (g.fila?.length && this.t < seg(45)) this.jogarFila(time.filter((b) => this.chegou(b, g.papeis[b.i - 5]!.pos.p, 3)), g.fila, 40);
    for (const b of time) {
      if (b.acao) continue;
      const p = g.papeis[b.i - 5]!;
      // Avançou, pegou informação ou um duelo, e volta antes de ser cercado.
      if (p.volta && b.alvo < 0 && (this.t > seg(24) || (this.t > seg(9) && (this.mortes.length > 0 || this.lembranca(b, 2))))) { p.pos = p.volta; p.volta = undefined; }
      const r = this.girou;
      const vai = r && this.t >= r.t && p.zona !== r.para && (!p.ancora || ameaca[r.para] >= 4);
      if (vai) {
        const d = this.mapa.json.defesa[r.para], alvo = d[(b.i * 3 + 1) % d.length]!;
        this.ir(b, alvo.p, true);
        b.olhar = alvo.olhar;
        continue;
      }
      // Posição sob pressão e com poucos no bomb: recua para jogar o retake.
      const zona = p.zona === 'meio' ? null : p.zona;
      if (g.recuado && zona && ameaca[zona] >= 3 && time.filter((q) => this.dist(q.x, q.y, ...bombs[zona].centro) < 25).length < (this.mapa.json.recua ?? 3) && b.alvo < 0) { this.recuoEm ??= { t: this.t, z: zona }; this.ir(b, this.mapa.json.spawns.CT[1]!, true); continue; }
      if (zona && this.smokes.length && b.alvo < 0) this.sairDaSmoke(b, p, zona);
      this.ir(b, p.pos.p, this.t < seg(18) || this.dist(b.x, b.y, ...p.pos.p) > 6 || ameaca.A + ameaca.B > 0);
      b.olhar = p.pos.olhar;
      if (zona && ameaca[zona] >= 2 && this.util.CT > 0 && this.t % 10 === 0) this.atrasarEntrada(b, zona);
    }
  }
  /** Com a posição tapada por smoke ou fogo, procura no mesmo bomb outra que ainda veja as entradas. */
  private sairDaSmoke(b: Boneco, p: PapelCT, z: Bomb): void {
    const ent = this.mapa.json.ataque[z].entrada;
    const nota = (q: PosDefesa) => {
      const i = this.mapa.indice(...q.p);
      if (this.fumaca[i] || this.chamas[i]) return 0;
      return ent.filter((e) => this.mapa.ve(...q.p, ...e, this.fumaca)).length;
    };
    const atual = nota(p.pos);
    if (atual >= 2) return;
    const outros = this.guiaCT.papeis.filter((q, k) => q !== p && this.bonecos[5 + k]!.vivo).map((q) => q.pos);
    let melhor = p.pos, m = atual;
    for (const q of this.mapa.json.defesa[z]) { const n = nota(q) - (outros.includes(q) ? 2 : 0) - this.dist(b.x, b.y, ...q.p) * 0.05; if (n > m + 0.5) { m = n; melhor = q; } }
    p.pos = melhor;
  }
  private atrasarEntrada(b: Boneco, z: Bomb): void {
    const a = this.mapa.json.ataque[z];
    const g = (['fogo', 'smoke', 'he', 'flash'] as Granada[]).find((x) => b.granadas.includes(x));
    if (!g || !this.rng.chance(0.12 + b.c.atrib.utilitario * 0.003 + this.util.CT * 0.06)) return;
    const s = this.lembranca(b, 2), e = a.entrada[Math.floor(this.rng.num() * 3)]!;
    this.lancar(b, g, g !== 'smoke' && s && this.mapa.livre(s.x, s.y) ? [s.x, s.y] : e);
  }
  private retake(time: Boneco[]): void {
    const c: Ponto = [this.c4.x, this.c4.y], resta = this.restante(), tr = this.vivos('TR');
    const emDesarme = time.find((b) => b.acao === 'desarmando');
    const longe = Math.min(...time.map((b) => this.dist(b.x, b.y, ...c)));
    const precisa = time.some((b) => b.c.kit) ? regras.tempo.desarmeKit : regras.tempo.desarme;
    const perdido = !emDesarme && !this.ent.tudoOuNada?.CT && (resta < precisa + longe / 6 || (time.length === 1 && tr >= 3) || (time.length === 2 && tr === 5));
    if (perdido || this.faseCT === 'salvar') {
      if (this.faseCT !== 'salvar') { this.faseCT = 'salvar'; this.chamar('CT', 'salva'); }
      const fuga = this.mapa.json.bombs[this.c4.bomb === 'A' ? 'B' : 'A'].centro;
      for (const b of time) { b.salvando = true; b.acao = ''; this.ir(b, fuga, true); }
      return;
    }
    this.faseCT = 'retake';
    // Junta o time antes de entrar, até onde o tempo permite.
    const perto = time.filter((b) => this.dist(b.x, b.y, ...c) < 24).length;
    const entra = perto >= Math.min(time.length > tr ? 2 : 3, time.length) || resta < precisa + 13 || tr === 0;
    const candidatos = time.slice().sort((p, q) => (q.c.kit ? 6 : 0) - (p.c.kit ? 6 : 0) + this.dist(p.x, p.y, ...c) - this.dist(q.x, q.y, ...c) || p.i - q.i);
    // A tática de retake guarda as granadas para jogar quase juntas.
    const quem = emDesarme ?? candidatos[0]!, junto = this.guiaCT.recuado;
    for (const b of time) {
      if (b.acao) continue;
      b.olhar = this.mapa.json.ataque[this.c4.bomb!].entrada[0]!;
      if (!entra && this.dist(b.x, b.y, ...c) < 22) { this.parar(b); continue; }
      if (entra && this.util.CT > 0 && this.t % 20 === 0 && this.dist(b.x, b.y, ...c) < 26 && tr > 0) {
        // Uma smoke para cobrir o desarme e flashes espaçadas, não tudo de uma vez.
        const lista: Granada[] = this.smokes.length || this.projeteis.some((p) => p.granada === 'smoke') ? ['flash', 'he'] : ['flash', 'smoke', 'he'];
        const g = lista.find((x) => b.granadas.includes(x));
        if (g && this.projeteis.length < (junto ? 2 : 1) && this.rng.chance(junto ? 0.6 : 0.3) && this.lancar(b, g, c)) continue;
      }
      if (b === quem && this.chegou(b, c, 1.3) && b.alvo < 0) {
        const n = b.c.kit ? regras.tempo.desarmeKit : regras.tempo.desarme;
        const calmo = !this.lembranca(b, 1.5) || resta < n + 4;
        if (calmo && resta > n) { this.parar(b); b.acao = 'desarmando'; b.ocupado = seg(n); continue; }
      }
      this.ir(b, b === quem || !this.chegou(b, c, 5) ? c : ([b.x, b.y] as Ponto), true);
    }
  }

  // ---------- fim ----------
  private verificarFim(): void {
    if (this.fim) return;
    const tr = this.vivos('TR'), ct = this.vivos('CT');
    if (this.c4.plantada) {
      if (this.restante() <= 0) {
        for (const b of this.bonecos) {
          const d = this.dist(b.x, b.y, this.c4.x, this.c4.y);
          if (b.vivo && d < 26) this.ferir(b, Math.floor(420 * Math.exp(-((d / 13) ** 2)) * (b.colete > 0 ? 0.6 : 1)), -1, 'c4', 'c4', false);
        }
        this.eventos.push({ t: this.t, tipo: 'c4', acao: 'explodiu', quem: -1 });
        this.terminar('TR', 'bomba');
      } else if (ct === 0) this.terminar('TR', 'eliminacao');
      return;
    }
    if (tr === 0) this.terminar('CT', 'eliminacao');
    else if (ct === 0) this.terminar('TR', 'eliminacao');
    else if (this.restante() <= 0) this.terminar('CT', 'tempo');
  }
  private terminar(vencedor: Lado, motivo: FimRound): void {
    if (this.fim) return;
    this.bonecos.forEach((b, i) => { this.estat[i]!.sobreviveu = b.vivo; });
    this.eventos.push({ t: this.t, tipo: 'fim', vencedor, motivo });
    this.fim = {
      vencedor, motivo, ticks: this.t, plantou: this.c4.bomb, bombAlvo: this.guiaTR.bomb, estat: this.estat,
      vivos: { TR: this.vivos('TR'), CT: this.vivos('CT') },
    };
  }
}
