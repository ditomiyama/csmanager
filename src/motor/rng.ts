/** Gerador sfc32: rápido, com semente, igual em todo aparelho. */
export class Rng {
  private a: number;
  private b: number;
  private c = 0x9e3779b9 | 0;
  private d = 1;
  constructor(semente: number) {
    this.a = semente | 0;
    this.b = Math.imul(semente ^ 0x5bd1e995, 0x2545f491) | 0;
    for (let i = 0; i < 15; i++) this.num();
  }
  num(): number {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return (t >>> 0) / 4294967296;
  }
  entre(a: number, b: number): number {
    return a + (b - a) * this.num();
  }
  chance(p: number): boolean {
    return this.num() < p;
  }
  /** Aproximação de normal padrão, sem funções trigonométricas. */
  normal(): number {
    let s = 0;
    for (let i = 0; i < 6; i++) s += this.num();
    return (s - 3) * 1.4142;
  }
  embaralhar<T>(v: T[]): T[] {
    for (let i = v.length - 1; i > 0; i--) {
      const j = Math.floor(this.num() * (i + 1));
      [v[i], v[j]] = [v[j]!, v[i]!];
    }
    return v;
  }
}
