import type { TaticaTR } from './tipos';
export type Ponto = [number, number];
export type Ret = [number, number, number, number];
export type Bomb = 'A' | 'B';
export interface PosDefesa { nome: string; p: Ponto; olhar: Ponto }
export interface AtaqueBomb {
  espera: Ponto[]; entrada: Ponto[]; pos: Ponto[];
  smokes: Ponto[]; flashes: Ponto[]; molotovs: Ponto[];
}
/** Chão retangular ou de qualquer formato, para ruas em diagonal. */
export type Area = { nome: string; r: Ret; pol?: undefined } | { nome: string; pol: Ponto[]; r?: undefined };
/** Só aparência: não muda nada na partida. */
export interface VisualMapa {
  semente: number; pisos: Record<string, 'madeira' | 'ladrilho' | 'pedra'>;
  marcos: { tipo: 'ventos' | 'aqueduto' | 'palacio' | 'tunel' | 'ruina'; r: Ret }[];
  carros?: { p: Ponto; giro: number; cor: string }[]; sol?: [number, number, number]; exposicao?: number;
}
/** Andar desenhado à parte, num canto vazio da grade, deslocado de (dx, dy). `portas` são pares de células vizinhas de verdade: a do chão e a deste andar. */
export interface Anexo {
  r: Ret; dx: number; dy: number; portas: number[];
  /** Pares em que só se desce, da primeira para a segunda. */ cai?: number[];
  /** Como aparece no desenho; sem nome, é o andar de baixo. */ nome?: string;
  /** Metros de escada em cada passagem: subir leva tempo. */ sobe?: number;
}
/** Mapa vindo do pacote do CS2: chão, passagens e visão já calculados da geometria de verdade. */
export interface DadosReais {
  /** Células de chão, em ordem crescente. As listas abaixo seguem a mesma ordem. */
  idx: number[]; z: number[]; /** Para quais dos 8 vizinhos dá para ir (bit = ordem de VIZ). */ passa: number[];
  nomes: string[]; nome: number[]; baixas: number[];
  /** Onde uma passagem cruza por baixo de outra: o segundo chão da mesma célula. `idx` e `baixas` de cima continuam sendo o andar de cima. */
  baixo?: { idx: number[]; z: number[]; passa: number[]; nome: number[] };
  /** Andar inteiro embaixo de outro (Nuke). */
  anexo?: Anexo;
  /** Outros andares à parte, como o Heaven da Nuke. Pacotes antigos não têm. */
  mais?: Anexo[];
  /** Uma linha de bits por célula, as de cima e depois as de baixo: quem ela vê. */
  visao: Uint8Array;
  /** O radar na grade: canto e lado da imagem, em metros. */
  radar: { x: number; y: number; lado: number };
  /** Cenário 3D visto de cima: retângulo da imagem em metros, quanto a altura sobe na tela (k) e a altura de referência. */
  cenario?: { x: number; y: number; l: number; a: number; k: number; h0: number };
}
export interface MapaJson {
  real?: DadosReais;
  visual?: VisualMapa;
  id: string; nome: string; largura: number; altura: number;
  /** Chão. Tudo que não é área é parede. */
  areas: Area[];
  /** Paredes no meio de uma área, como uma torre numa praça. */
  blocos?: Ponto[][];
  coberturas: { r: Ret; alta: boolean; /** Só aparência. */ tipo?: 'poco' | 'carroca' | 'tear' | 'tina' | 'forno' | 'coluna' }[];
  /** Áreas que não indicam ataque a nenhum bomb. */
  neutras: string[];
  spawns: { TR: Ponto[]; CT: Ponto[] };
  bombs: Record<Bomb, { plante: Ret; centro: Ponto }>;
  /** Na tática de retake, o CT só fica no bomb pressionado se houver ao menos tantos lá (3, se o mapa não disser). */ recua?: number;
  defesa: { A: PosDefesa[]; B: PosDefesa[]; meio: PosDefesa[]; avanco: PosDefesa[] };
  ataque: { A: AtaqueBomb; B: AtaqueBomb; /** Rota estreita que pega a defesa de lado: um jogador só. */ flanco?: Record<Bomb, { espera: Ponto; via: Ponto; entrada: Ponto }>; /** Como o time treinou cada tática neste mapa: segundo da execução, granadas, espaço entre um jogador e outro e quantos vão pelo meio (ou, no fake, fazem a finta). */ treino?: Partial<Record<TaticaTR, { seg?: number; gran?: number; passo?: number; meio?: number }>>; meio: { espera: Ponto[]; smokes: Ponto[]; paraA: Ponto; paraB: Ponto; /** Onde quem vem pelo meio entra em cada bomb. */ entraA?: Ponto[]; entraB?: Ponto[] } };
}

/** Os andares desenhados à parte, na ordem em que `Mapa.andar` os numera a partir de 1. */
export const anexosDe = (j: MapaJson): Anexo[] => [...(j.real?.anexo ? [j.real.anexo] : []), ...(j.real?.mais ?? [])];
export const LIVRE = 0, PAREDE = 1, BAIXA = 2;
const RAIZ2 = Math.SQRT2;
const VIZ = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

export const dentro = (r: Ret, x: number, y: number) => x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3];
export const dentroPol = (p: Ponto[], x: number, y: number) => {
  let d = false;
  for (let i = 0, k = p.length - 1; i < p.length; k = i++) {
    const [ax, ay] = p[i]!, [bx, by] = p[k]!;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) d = !d;
  }
  return d;
};
export const contorno = (a: Area): Ponto[] => a.pol ?? [[a.r[0], a.r[1]], [a.r[0] + a.r[2], a.r[1]], [a.r[0] + a.r[2], a.r[1] + a.r[3]], [a.r[0], a.r[1] + a.r[3]]];
const naArea = (a: Area, x: number, y: number) => (a.pol ? dentroPol(a.pol, x, y) : dentro(a.r, x, y));
/** O centro da célula (x, y) é chão? */
export const ehChao = (j: MapaJson, x: number, y: number) => j.areas.some((a) => naArea(a, x + 0.5, y + 0.5)) && !j.blocos?.some((b) => dentroPol(b, x + 0.5, y + 0.5));
const limita = (v: number, max: number) => Math.max(0, Math.min(1, v / max));
export const dist = (ax: number, ay: number, bx: number, by: number) => Math.sqrt((ax - bx) ** 2 + (ay - by) ** 2);

/** Andando na escada ou caindo, em m/s. */
const VEL_ESCADA = 4;
/** Até que altura, em unidades do jogo, uma fumaça tapa a linha entre dois andares. */
const ALTO_FUMACA = 110;

/** Grade de 1 m: colisão, linha de visão e caminhos (A*). */
export class Mapa {
  readonly l: number;
  readonly a: number;
  readonly celulas: Uint8Array;
  readonly neutra: Uint8Array;
  private custo: Float32Array;
  /** Em precisão dupla: arredondar aqui faz a busca reabrir as mesmas células sem fim. */
  private g: Float64Array;
  private veio: Int32Array;
  private marca: Uint32Array;
  private rodada = 0;
  /** Só em mapa real: passagens e linha da tabela de visão de cada célula. */
  private passa?: Uint8Array;
  private linha?: Int32Array;
  private z?: Float32Array;
  /** Nó do andar de baixo de cada célula, ou -1. Os nós de baixo vêm depois de todas as células. */
  private gemea?: Int32Array;
  private n: number;
  private linhas = 0;
  /** De cada célula de passagem para as do outro andar. */
  private saltos?: Map<number, number[]>;
  /** Passagens de cada andar à parte: o ponto no chão e o ponto nele. */
  private portas: [number, number, number, number][][] = [];
  /** Metros a mais de uma passagem: a altura da escada ou o tamanho da queda. */
  private custoSalto = new Map<number, number>();
  private anexos: Anexo[];

  constructor(readonly json: MapaJson) {
    this.anexos = anexosDe(json);
    this.l = json.largura;
    this.a = json.altura;
    const n = this.n = this.l * this.a, sob = json.real?.baixo, nos = n + (sob?.idx.length ?? 0);
    this.celulas = new Uint8Array(n).fill(PAREDE);
    const pintar = (r: Ret, v: number) => {
      for (let y = r[1]; y < r[1] + r[3]; y++) for (let x = r[0]; x < r[0] + r[2]; x++) this.celulas[y * this.l + x] = v;
    };
    for (let y = 0; y < this.a; y++) for (let x = 0; x < this.l; x++) if (ehChao(json, x, y)) this.celulas[y * this.l + x] = LIVRE;
    for (const c of json.coberturas) pintar(c.r, c.alta ? PAREDE : BAIXA);
    const real = json.real;
    if (real) {
      this.passa = new Uint8Array(nos); this.linha = new Int32Array(nos).fill(-1); this.z = new Float32Array(nos); this.linhas = real.idx.length + nos - n;
      real.idx.forEach((i, k) => { this.celulas[i] = LIVRE; this.passa![i] = real.passa[k]!; this.linha![i] = k; this.z![i] = real.z[k]!; });
      for (const i of real.baixas) this.celulas[i] = BAIXA;
      if (sob) {
        this.gemea = new Int32Array(n).fill(-1);
        sob.idx.forEach((i, k) => { this.gemea![i] = n + k; this.passa![n + k] = sob.passa[k]!; this.linha![n + k] = real.idx.length + k; this.z![n + k] = sob.z[k]!; });
      }
    }
    if (this.anexos.length) {
      const s = this.saltos = new Map<number, number[]>(), por = (de: number, ate: number) => { const q = s.get(de); if (q) q.push(ate); else s.set(de, [ate]); };
      for (const { portas: p, cai: c = [], sobe } of this.anexos) {
        const pts: [number, number, number, number][] = [], meio = (u: number): Ponto => [(u % this.l) + 0.5, Math.floor(u / this.l) + 0.5];
        for (let k = 0; k < c.length; k += 2) { const u = c[k]!, w = c[k + 1]!; por(u, w); const d = dist(...meio(u), ...this.junto(...meio(u), ...meio(w))); if (d > 1.5) this.custoSalto.set(u * n + w, d - 1); }
        for (let k = 0; k < p.length; k += 2) { const u = p[k]!, w = p[k + 1]!; por(u, w); por(w, u); if (sobe) { this.custoSalto.set(u * n + w, sobe); this.custoSalto.set(w * n + u, sobe); } pts.push([...meio(u), ...meio(w)]); }
        this.portas.push(pts);
      }
    }
    this.neutra = new Uint8Array(n);
    real?.idx.forEach((i, k) => { if (json.neutras.includes(real.nomes[real.nome[k]!]!)) this.neutra[i] = 1; });
    for (const z of json.areas) if (json.neutras.includes(z.nome))
      for (let y = 0; y < this.a; y++) for (let x = 0; x < this.l; x++) if (naArea(z, x + 0.5, y + 0.5)) this.neutra[y * this.l + x] = 1;
    // Andar colado na parede custa um pouco mais: os caminhos ficam naturais.
    this.custo = new Float32Array(nos).fill(1);
    for (let y = 0; y < this.a; y++) for (let x = 0; x < this.l; x++)
      if (VIZ.some(([dx, dy]) => !this.livre(x + dx, y + dy))) this.custo[y * this.l + x] = 1.35;
    this.g = new Float64Array(nos);
    this.veio = new Int32Array(nos);
    this.marca = new Uint32Array(nos);
  }

  /** Em que andar o ponto fica: 0 é o do mapa, e os desenhados à parte vêm a partir de 1. */
  andar(x: number, y: number): number { for (let k = 0; k < this.anexos.length; k++) if (dentro(this.anexos[k]!.r, x, y)) return k + 1; return 0; }
  /** Onde (bx, by) fica de verdade para quem está em (ax, ay): muda só se cada um está num andar. */
  junto(ax: number, ay: number, bx: number, by: number): Ponto {
    if (!this.anexos.length) return [bx, by];
    const p = this.andar(ax, ay), q = this.andar(bx, by);
    if (p === q) return [bx, by];
    const a = this.anexos[p - 1], b = this.anexos[q - 1];
    return [bx - (b?.dx ?? 0) + (a?.dx ?? 0), by - (b?.dy ?? 0) + (a?.dy ?? 0)];
  }
  /** Comprimento de um trecho de caminho; na passagem entre andares, o passo de verdade mais a escada. */
  trecho(ax: number, ay: number, bx: number, by: number): number { const [x, y] = this.junto(ax, ay, bx, by); return dist(ax, ay, x, y) + (this.saltos && this.andar(ax, ay) !== this.andar(bx, by) ? this.escada(ax, ay, bx, by) : 0); }
  private escada(ax: number, ay: number, bx: number, by: number): number { return this.custoSalto.get(this.indice(ax, ay) * this.n + this.indice(bx, by)) ?? 0; }
  /** Segundos parado na passagem de um andar para outro: subindo a escada ou caindo. */
  demora(ax: number, ay: number, bx: number, by: number): number { return this.escada(ax, ay, bx, by) / VEL_ESCADA; }
  /** Distância em linha reta; entre andares, passando pela melhor passagem. */
  distancia(ax: number, ay: number, bx: number, by: number): number {
    if (!this.saltos) return dist(ax, ay, bx, by);
    const p = this.andar(ax, ay), q = this.andar(bx, by);
    if (p === q) return dist(ax, ay, bx, by);
    let m = Infinity;
    if (!q) { for (const [ux, uy, wx, wy] of this.portas[p - 1]!) m = Math.min(m, dist(ax, ay, wx, wy) + dist(ux, uy, bx, by)); return m; }
    // De um andar à parte para outro, passa pelo chão do meio.
    for (const [ux, uy, wx, wy] of this.portas[q - 1]!) m = Math.min(m, (p ? this.distancia(ax, ay, ux, uy) : dist(ax, ay, ux, uy)) + dist(wx, wy, bx, by));
    return m;
  }
  /** Célula de um nó, que pode ser do andar de baixo. */
  private celula(no: number): number { return no < this.n ? no : this.json.real!.baixo!.idx[no - this.n]!; }
  private no(x: number, y: number, baixo: boolean): number { const i = this.indice(x, y), g = baixo && this.gemea ? this.gemea[i]! : -1; return g < 0 ? i : g; }
  /** Ao pisar na célula `i` vindo do nó `de`, o andar é o de altura mais próxima. */
  private pisa(de: number, i: number): number {
    const g = this.gemea ? this.gemea[i]! : -1;
    return g < 0 ? i : Math.abs(this.z![g]! - this.z![de]!) < Math.abs(this.z![i]! - this.z![de]!) ? g : i;
  }
  /** Quem anda um passo de (ax, ay) para (bx, by) fica no andar de baixo? */
  desce(ax: number, ay: number, baixo: boolean, bx: number, by: number): boolean {
    return this.gemea !== undefined && this.pisa(this.no(ax, ay, baixo), this.indice(bx, by)) >= this.n;
  }
  /** Altura do chão em metros, só em mapa real. */
  alturaEm(x: number, y: number, baixo = false): number { return (this.z?.[this.no(x, y, baixo)] ?? 0) * 0.0254; }

  indice(x: number, y: number): number {
    return Math.floor(y) * this.l + Math.floor(x);
  }
  livre(x: number, y: number): boolean {
    x = Math.floor(x); y = Math.floor(y);
    return x >= 0 && y >= 0 && x < this.l && y < this.a && this.celulas[y * this.l + x] === LIVRE;
  }
  nomeArea(x: number, y: number, baixo = false): string {
    const real = this.json.real;
    if (real) { const k = this.linha![this.no(x, y, baixo)] ?? -1; return k < 0 ? '' : real.nomes[k < real.idx.length ? real.nome[k]! : real.baixo!.nome[k - real.idx.length]!]!; }
    return this.json.areas.find((z) => naArea(z, x, y))?.nome ?? '';
  }

  /** Percorre as células da reta; devolve false se `barra` for verdadeira em alguma. */
  private reta(ax: number, ay: number, bx: number, by: number, barra: (i: number) => boolean, cantos: boolean, passa?: Uint8Array, de = false, ate = false): boolean {
    let x = Math.floor(ax), y = Math.floor(ay);
    const fx = Math.floor(bx), fy = Math.floor(by);
    const dx = bx - ax, dy = by - ay;
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
    const tx = dx === 0 ? Infinity : Math.abs(1 / dx), ty = dy === 0 ? Infinity : Math.abs(1 / dy);
    let mx = dx === 0 ? Infinity : (dx > 0 ? x + 1 - ax : ax - x) * tx;
    let my = dy === 0 ? Infinity : (dy > 0 ? y + 1 - ay : ay - y) * ty;
    // Com passagens, segue também o andar em que se pisa.
    let no = passa ? this.no(ax, ay, de) : 0;
    for (let k = 0; k < 400; k++) {
      if (x < 0 || y < 0 || x >= this.l || y >= this.a || barra(y * this.l + x)) return false;
      if ((x === fx && y === fy) || (mx > 1 && my > 1)) return !passa || !this.gemea || no === this.no(bx, by, ate);
      if (Math.abs(mx - my) < 1e-9) {
        if (cantos && (barra(y * this.l + x + sx) || barra((y + sy) * this.l + x))) return false;
        if (passa && !(passa[no]! & (1 << ((sx > 0 ? 4 : 6) + (sy > 0 ? 0 : 1))))) return false;
        x += sx; y += sy; mx += tx; my += ty; if (passa) no = this.pisa(no, y * this.l + x);
      } else if (mx < my) {
        if (passa && !(passa[no]! & (sx > 0 ? 1 : 2))) return false;
        x += sx; mx += tx; if (passa) no = this.pisa(no, y * this.l + x);
      } else {
        if (passa && !(passa[no]! & (sy > 0 ? 4 : 8))) return false;
        y += sy; my += ty; if (passa) no = this.pisa(no, y * this.l + x);
      }
    }
    return false;
  }
  /** Linha de visão. `fumaca` guarda, por célula, se há smoke ali. */
  ve(ax: number, ay: number, bx: number, by: number, fumaca?: Uint8Array, aBaixo = false, bBaixo = false): boolean {
    const c = this.celulas;
    if (this.linha) {
      const p = this.linha[this.no(ax, ay, aBaixo)] ?? -1, q = this.linha[this.no(bx, by, bBaixo)] ?? -1;
      if (p >= 0 && q >= 0) {
        const v = this.json.real!, porLinha = (this.linhas + 7) >> 3, sob = this.gemea !== undefined && (aBaixo || bBaixo);
        // Quem está na mesma célula sempre se vê.
        if (p !== q && !(v.visao[p * porLinha + (q >> 3)]! & (1 << (q & 7)))) return false;
        if (fumaca && this.saltos) {
          const de = this.andar(ax, ay), ate = this.andar(bx, by);
          if (de !== ate) return this.reta(...this.noChao(ax, ay, de), ...this.noChao(bx, by, ate), this.tapaEntre(ax, ay, de, bx, by, ate, fumaca), false);
        }
        return fumaca === undefined || this.reta(ax, ay, bx, by, (i) => fumaca[i] === 1 && !(sob && this.gemea![i]! >= 0), false); // A fumaça de cima da ponte não desce.
      }
    }
    return this.reta(ax, ay, bx, by, (i) => c[i] === PAREDE || (fumaca !== undefined && fumaca[i] === 1), false);
  }
  /** Posição de verdade, sem o deslocamento do desenho. */
  private noChao(x: number, y: number, andar: number): Ponto { const a = this.anexos[andar - 1]; return a ? [x - a.dx, y - a.dy] : [x, y]; }
  /** Um em cada andar: a linha desce de um para o outro, e só a fumaça que ela atravessa na altura certa tapa. */
  private tapaEntre(ax: number, ay: number, de: number, bx: number, by: number, ate: number, fumaca: Uint8Array): (i: number) => boolean {
    const [ux, uy] = this.noChao(ax, ay, de), [wx, wy] = this.noChao(bx, by, ate), dx = wx - ux, dy = wy - uy, q = dx * dx + dy * dy || 1;
    const za = this.z![this.indice(ax, ay)]!, zb = this.z![this.indice(bx, by)]!, andares = de && ate ? [0, de, ate] : [de, ate];
    return (i) => andares.some((k) => {
      const a = this.anexos[k - 1], c = a ? i + a.dy * this.l + a.dx : i;
      if (fumaca[c] !== 1 || this.andar(c % this.l, Math.floor(c / this.l)) !== k) return false;
      const t = limita(((i % this.l) + 0.5 - ux) * dx + (Math.floor(i / this.l) + 0.5 - uy) * dy, q), chao = this.linha![c]! >= 0 ? this.z![c]! : k === ate ? zb : za;
      return Math.abs(za + (zb - za) * t - chao) < ALTO_FUMACA;
    });
  }
  /** Enxerga o chão daquele ponto, em qualquer dos andares? */
  veChao(ax: number, ay: number, bx: number, by: number, fumaca?: Uint8Array, aBaixo = false): boolean {
    return this.ve(ax, ay, bx, by, fumaca, aBaixo) || (this.gemea !== undefined && this.gemea[this.indice(bx, by)]! >= 0 && this.ve(ax, ay, bx, by, fumaca, aBaixo, true));
  }
  caminhaReto(ax: number, ay: number, bx: number, by: number, de = false, ate = false): boolean {
    const c = this.celulas;
    return this.reta(ax, ay, bx, by, (i) => c[i] !== LIVRE, true, this.passa, de, ate);
  }
  /** Há cobertura baixa protegendo o alvo de um tiro vindo de (ax, ay)? */
  protegido(ax: number, ay: number, bx: number, by: number): boolean {
    if (this.saltos) { const [x, y] = this.junto(bx, by, ax, ay); ax = x; ay = y; }
    const d = dist(ax, ay, bx, by);
    if (d < 2.5) return false;
    const x = bx + ((ax - bx) / d) * 1.2, y = by + ((ay - by) / d) * 1.2;
    return this.celulas[this.indice(x, y)] === BAIXA;
  }

  /** Células alcançáveis a partir de um centro, da mais próxima à mais distante. */
  espalhar(cx: number, cy: number, maximo: number, raio: number): number[] {
    if (!this.livre(cx, cy)) return [];
    const inicio = this.indice(cx, cy);
    const vistos = new Set([inicio]);
    const fila = [inicio];
    for (let k = 0; k < fila.length && fila.length < maximo; k++) {
      const x = fila[k]! % this.l, y = Math.floor(fila[k]! / this.l);
      for (let v = 0; v < 4; v++) {
        const nx = x + VIZ[v]![0], ny = y + VIZ[v]![1], i = ny * this.l + nx;
        if (nx < 0 || ny < 0 || nx >= this.l || ny >= this.a) continue;
        // Fogo e fumaça não atravessam para outro andar.
        if (this.z && this.linha![i]! >= 0 && this.linha![fila[k]!]! >= 0 && Math.abs(this.z[i]! - this.z[fila[k]!]!) > 90) continue;
        if (vistos.has(i) || this.celulas[i] === PAREDE || dist(nx + 0.5, ny + 0.5, cx, cy) > raio) continue;
        vistos.add(i);
        fila.push(i);
      }
    }
    return fila;
  }

  /** A* com heap binário e suavização. `extra` encarece células (ex.: fogo). */
  caminho(ax: number, ay: number, bx: number, by: number, extra?: Uint8Array, de = false, ate = false): Ponto[] | null {
    if (!this.livre(ax, ay) || !this.livre(bx, by)) return null;
    if (!extra && this.caminhaReto(ax, ay, bx, by, de, ate)) return [[bx, by]];
    const ini = this.no(ax, ay, de), fim = this.no(bx, by, ate), L = this.l;
    const ans = this.anexos, [fx, fy] = this.noChao(Math.floor(bx), Math.floor(by), this.andar(bx, by));
    const h = (i: number) => {
      const c = this.celula(i), cx = c % L, cy = Math.floor(c / L), an = ans.length ? ans[this.andar(cx, cy) - 1] : undefined, dx = Math.abs(cx - (an?.dx ?? 0) - fx), dy = Math.abs(cy - (an?.dy ?? 0) - fy);
      return dx + dy + (RAIZ2 - 2) * Math.min(dx, dy);
    };
    const r = ++this.rodada;
    const nos: number[] = [], pri: number[] = [];
    const por = (no: number, p: number) => {
      let i = nos.length;
      nos.push(no); pri.push(p);
      while (i > 0) {
        const pai = (i - 1) >> 1;
        if (pri[pai]! <= p) break;
        nos[i] = nos[pai]!; pri[i] = pri[pai]!; i = pai;
      }
      nos[i] = no; pri[i] = p;
    };
    const tirar = () => {
      const topo = nos[0]!, no = nos.pop()!, p = pri.pop()!, n = nos.length;
      if (n > 0) {
        let i = 0;
        for (;;) {
          let f = 2 * i + 1;
          if (f >= n) break;
          if (f + 1 < n && pri[f + 1]! < pri[f]!) f++;
          if (pri[f]! >= p) break;
          nos[i] = nos[f]!; pri[i] = pri[f]!; i = f;
        }
        nos[i] = no; pri[i] = p;
      }
      return topo;
    };
    this.g[ini] = 0; this.marca[ini] = r; this.veio[ini] = -1;
    por(ini, h(ini));
    while (nos.length) {
      const i = tirar();
      if (i === fim) break;
      const c = this.celula(i), x = c % L, y = Math.floor(c / L), gi = this.g[i]!;
      for (let v = 0; v < 8; v++) {
        const nx = x + VIZ[v]![0], ny = y + VIZ[v]![1];
        if (!this.livre(nx, ny) || (this.passa && !(this.passa[i]! & (1 << v)))) continue;
        if (v > 3 && (!this.livre(nx, y) || !this.livre(x, ny))) continue;
        const j = this.pisa(i, ny * L + nx);
        const ng = gi + (v > 3 ? RAIZ2 : 1) * (this.custo[j]! + (extra && extra[j] ? 12 : 0));
        if (this.marca[j] === r && this.g[j]! <= ng) continue;
        this.marca[j] = r; this.g[j] = ng; this.veio[j] = i;
        por(j, ng + h(j));
      }
      for (const j of this.saltos?.get(i) ?? []) {
        const ng = gi + this.custo[j]! + (this.custoSalto.get(i * this.n + j) ?? 0) + (extra && extra[j] ? 12 : 0);
        if (this.marca[j] === r && this.g[j]! <= ng) continue;
        this.marca[j] = r; this.g[j] = ng; this.veio[j] = i;
        por(j, ng + h(j));
      }
    }
    if (this.marca[fim] !== r) return null;
    const bruto: Ponto[] = [[bx, by]], andar = [fim >= this.n];
    for (let i = this.veio[fim]!; i !== -1 && i !== ini; i = this.veio[i]!) { const c = this.celula(i); bruto.push([(c % L) + 0.5, Math.floor(c / L) + 0.5]); andar.push(i >= this.n); }
    bruto.reverse(); andar.reverse();
    if (extra) return bruto;
    const liso: Ponto[] = [];
    let px = ax, py = ay, k = 0, sob = ini >= this.n;
    while (k < bruto.length) {
      let m = k;
      while (m + 1 < bruto.length && this.caminhaReto(px, py, bruto[m + 1]![0], bruto[m + 1]![1], sob, andar[m + 1])) m++;
      liso.push(bruto[m]!);
      [px, py] = bruto[m]!; sob = andar[m]!;
      k = m + 1;
    }
    return liso;
  }
}
