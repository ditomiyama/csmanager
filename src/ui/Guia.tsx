import type { Preferencias } from '../dados/save';

/** Dicas da primeira partida: uma por vez, na tela em que servem, sem travar o jogo. */
const DICAS: Record<'tatica' | 'compra' | 'vivo' | 'resumo', [numero: number, texto: string][]> = {
  tatica: [[0, 'Escolha a tática. O mapa mostra por onde o time vai.'], [1, 'O auxiliar já fez as compras. Em Compra, dá para mudar ou guardar dinheiro.'], [2, 'Tudo certo? Toque em Jogar round.']],
  compra: [[1, 'O auxiliar já fez as compras. Aqui dá para mudar ou guardar dinheiro.'], [2, 'Tudo certo? Toque em Jogar round.']],
  vivo: [[3, 'Agora é com os jogadores. O IGL segue a sua tática e só muda se o round pedir.'], [4, 'Toque num jogador para a câmera ir com ele. Com dois dedos, aproxime o mapa.']],
  resumo: [[5, 'Aqui você vê por que o round acabou assim. Rever o round mostra lance a lance.']],
};
export const FIM_GUIA = 6;

export function Guia({ tela, prefs, mudarPrefs }: { tela: keyof typeof DICAS; prefs: Preferencias; mudarPrefs(p: Preferencias): void }) {
  if (prefs.guia >= FIM_GUIA) return null;
  // Quem seguiu sem ler não volta para trás; dica de outra tela espera a vez.
  const d = DICAS[tela].find(([n]) => n >= prefs.guia);
  if (!d) return null;
  const [n, texto] = d;
  return (
    <aside class={`guia ${tela === 'compra' ? 'tatica' : tela}`} aria-label="Dica">
      <p>{texto}</p>
      <button onClick={() => mudarPrefs({ ...prefs, guia: n + 1 })}>Entendi</button>
      <button class="leve" onClick={() => mudarPrefs({ ...prefs, guia: FIM_GUIA })}>Sem dicas</button>
    </aside>
  );
}
