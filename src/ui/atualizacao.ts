/**
 * Decide quando o app pode ser atualizado. Regra do jogo: uma versão nova
 * nunca recarrega a página durante uma partida; o aviso espera ela terminar.
 */
export class ControleAtualizacao {
  private disponivel = false;
  private emPartida = false;
  private ouvintes = new Set<(mostrar: boolean) => void>();

  get mostrarAviso(): boolean {
    return this.disponivel && !this.emPartida;
  }
  novaVersao(): void {
    this.disponivel = true;
    this.avisar();
  }
  definirPartida(emPartida: boolean): void {
    this.emPartida = emPartida;
    this.avisar();
  }
  ouvir(f: (mostrar: boolean) => void): () => void {
    this.ouvintes.add(f);
    f(this.mostrarAviso);
    return () => void this.ouvintes.delete(f);
  }
  private avisar(): void {
    for (const f of this.ouvintes) f(this.mostrarAviso);
  }
}

export const atualizacao = new ControleAtualizacao();
