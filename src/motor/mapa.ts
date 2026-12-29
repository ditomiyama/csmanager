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
export interface MapaJson {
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
  defesa: { A: PosDefesa[]; B: PosDefesa[]; meio: PosDefesa[]; avanco: PosDefesa[] };
  ataque: { A: AtaqueBomb; B: AtaqueBomb; /** Rota estreita que pega a defesa de lado: um jogador só. */ flanco?: Record<Bomb, { espera: Ponto; via: Ponto; entrada: Ponto }>; meio: { espera: Ponto[]; smokes: Ponto[]; paraA: Ponto; paraB: Ponto; /** Onde quem vem pelo meio entra em cada bomb. */ entraA?: Ponto[]; entraB?: Ponto[] } };
}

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
export const dist = (ax: number, ay: number, bx: number, by: number) => Math.sqrt((ax - bx) ** 2 + (ay - by) ** 2);

/** Grade de 1 m: colisão, linha de visão e caminhos (A*). */
export class Mapa {
  readonly l: number;
  readonly a: number;
  readonly celulas: Uint8Array;
  readonly neutra: Uint8Array;
  private custo: Float32Array;
  private g: Float32Array;
  private veio: Int32Array;
  private marca: Uint32Array;
  private rodada = 0;

  constructor(readonly json: MapaJson) {
    this.l = json.largura;
    this.a = json.altura;
    const n = this.l * this.a;
    this.celulas = new Uint8Array(n).fill(PAREDE);
    const pintar = (r: Ret, v: number) => {
      for (let y = r[1]; y < r[1] + r[3]; y++) for (let x = r[0]; x < r[0] + r[2]; x++) this.celulas[y * this.l + x] = v;
    };
    for (let y = 0; y < this.a; y++) for (let x = 0; x < this.l; x++) if (ehChao(json, x, y)) this.celulas[y * this.l + x] = LIVRE;
    for (const c of json.coberturas) pintar(c.r, c.alta ? PAREDE : BAIXA);
    this.neutra = new Uint8Array(n);
    for (const z of json.areas) if (json.neutras.includes(z.nome))
      for (let y = 0; y < this.a; y++) for (let x = 0; x < this.l; x++) if (naArea(z, x + 0.5, y + 0.5)) this.neutra[y * this.l + x] = 1;
    // Andar colado na parede custa um pouco mais: os caminhos ficam naturais.
    this.custo = new Float32Array(n).fill(1);
    for (let y = 0; y < this.a; y++) for (let x = 0; x < this.l; x++)
      if (VIZ.some(([dx, dy]) => !this.livre(x + dx, y + dy))) this.custo[y * this.l + x] = 1.35;
    this.g = new Float32Array(n);
    this.veio = new Int32Array(n);
    this.marca = new Uint32Array(n);
  }

  indice(x: number, y: number): number {
    return Math.floor(y) * this.l + Math.floor(x);
  }
  livre(x: number, y: number): boolean {
    x = Math.floor(x); y = Math.floor(y);
    return x >= 0 && y >= 0 && x < this.l && y < this.a && this.celulas[y * this.l + x] === LIVRE;
  }
  nomeArea(x: number, y: number): string {
    return this.json.areas.find((z) => naArea(z, x, y))?.nome ?? '';
  }

  /** Percorre as células da reta; devolve false se `barra` for verdadeira em alguma. */
  private reta(ax: number, ay: number, bx: number, by: number, barra: (i: number) => boolean, cantos: boolean): boolean {
    let x = Math.floor(ax), y = Math.floor(ay);
    const fx = Math.floor(bx), fy = Math.floor(by);
    const dx = bx - ax, dy = by - ay;
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
    const tx = dx === 0 ? Infinity : Math.abs(1 / dx), ty = dy === 0 ? Infinity : Math.abs(1 / dy);
    let mx = dx === 0 ? Infinity : (dx > 0 ? x + 1 - ax : ax - x) * tx;
    let my = dy === 0 ? Infinity : (dy > 0 ? y + 1 - ay : ay - y) * ty;
    for (let k = 0; k < 400; k++) {
      if (x < 0 || y < 0 || x >= this.l || y >= this.a || barra(y * this.l + x)) return false;
      if ((x === fx && y === fy) || (mx > 1 && my > 1)) return true;
      if (Math.abs(mx - my) < 1e-9) {
        if (cantos && (barra(y * this.l + x + sx) || barra((y + sy) * this.l + x))) return false;
        x += sx; y += sy; mx += tx; my += ty;
      } else if (mx < my) { x += sx; mx += tx; } else { y += sy; my += ty; }
    }
    return false;
  }
  /** Linha de visão. `fumaca` guarda, por célula, se há smoke ali. */
  ve(ax: number, ay: number, bx: number, by: number, fumaca?: Uint8Array): boolean {
    const c = this.celulas;
    return this.reta(ax, ay, bx, by, (i) => c[i] === PAREDE || (fumaca !== undefined && fumaca[i] === 1), false);
  }
  caminhaReto(ax: number, ay: number, bx: number, by: number): boolean {
    const c = this.celulas;
    return this.reta(ax, ay, bx, by, (i) => c[i] !== LIVRE, true);
  }
  /** Há cobertura baixa protegendo o alvo de um tiro vindo de (ax, ay)? */
  protegido(ax: number, ay: number, bx: number, by: number): boolean {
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
        if (vistos.has(i) || this.celulas[i] === PAREDE || dist(nx + 0.5, ny + 0.5, cx, cy) > raio) continue;
        vistos.add(i);
        fila.push(i);
      }
    }
    return fila;
  }

  /** A* com heap binário e suavização. `extra` encarece células (ex.: fogo). */
  caminho(ax: number, ay: number, bx: number, by: number, extra?: Uint8Array): Ponto[] | null {
    if (!this.livre(ax, ay) || !this.livre(bx, by)) return null;
    if (!extra && this.caminhaReto(ax, ay, bx, by)) return [[bx, by]];
    const ini = this.indice(ax, ay), fim = this.indice(bx, by), L = this.l;
    const fx = fim % L, fy = Math.floor(fim / L);
    const h = (i: number) => {
      const dx = Math.abs((i % L) - fx), dy = Math.abs(Math.floor(i / L) - fy);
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
      const x = i % L, y = Math.floor(i / L), gi = this.g[i]!;
      for (let v = 0; v < 8; v++) {
        const nx = x + VIZ[v]![0], ny = y + VIZ[v]![1];
        if (!this.livre(nx, ny)) continue;
        if (v > 3 && (!this.livre(nx, y) || !this.livre(x, ny))) continue;
        const j = ny * L + nx;
        const ng = gi + (v > 3 ? RAIZ2 : 1) * (this.custo[j]! + (extra && extra[j] ? 12 : 0));
        if (this.marca[j] === r && this.g[j]! <= ng) continue;
        this.marca[j] = r; this.g[j] = ng; this.veio[j] = i;
        por(j, ng + h(j));
      }
    }
    if (this.marca[fim] !== r) return null;
    const bruto: Ponto[] = [[bx, by]];
    for (let i = this.veio[fim]!; i !== -1 && i !== ini; i = this.veio[i]!) bruto.push([(i % L) + 0.5, Math.floor(i / L) + 0.5]);
    bruto.reverse();
    if (extra) return bruto;
    const liso: Ponto[] = [];
    let px = ax, py = ay, k = 0;
    while (k < bruto.length) {
      let m = k;
      while (m + 1 < bruto.length && this.caminhaReto(px, py, bruto[m + 1]![0], bruto[m + 1]![1])) m++;
      liso.push(bruto[m]!);
      [px, py] = bruto[m]!;
      k = m + 1;
    }
    return liso;
  }
}
