import { ARMAS, type ArmaId, type Granada } from '../motor/tipos';
// Silhuetas próprias, simplificadas por tipo de arma.
const FORMAS: Record<string, string> = {
  rifle: 'M1 7h9l2-2h13l1 1h13v2H27l-1 2h-6l2 6h-4l-3-6h-4L6 13H1z',
  sniper: 'M1 8h10l2-1h3V4h9v3h3l1 1h18v1.6H30L28 11h-8l1 4h-3l-2-4h-4l-6 3H1zM15 2h11v2H15z',
  smg: 'M4 6h20l1 1h7v2h-7l-1 2h-4v6h-4v-6h-4l-1 4H7l1-5H4z',
  pistola: 'M9 5h18v5H17l-1 2h-2l-2 6H7l2-8z',
};
export function Arma({ id }: { id: ArmaId }) {
  return <svg class="arma" viewBox="0 0 48 20" role="img" aria-label={ARMAS[id].nome}><path d={FORMAS[ARMAS[id].tipo] ?? FORMAS.rifle} /></svg>;
}
const COR: Record<Granada, string> = { smoke: '#c5d0da', flash: '#ffffff', he: '#8fce6a', fogo: '#ff9a3c' };
const NOME: Record<Granada, string> = { smoke: 'smoke', flash: 'flash', he: 'HE', fogo: 'fogo' };
export function Granadas({ g }: { g: Granada[] }) {
  return <svg class="granadas" viewBox="0 0 44 12" role="img" aria-label={g.length ? `Granadas: ${g.map((x) => NOME[x]).join(', ')}` : 'Sem granadas'}>{g.map((x, i) => <path key={i} transform={`translate(${i * 11} 0)`} fill={COR[x]} d={x === 'fogo' ? 'M4 0h2v3l2 3v6H2V6l2-3z' : x === 'he' ? 'M4 0h3v2.4a5 4.8 0 1 1-3 0z' : 'M3 0h4v2h1v10H2V2h1z'} />)}</svg>;
}
