import { ARMAS, type ArmaId, type Granada } from '../motor/tipos';
import { DESENHOS } from './armas';
/** O contorno escuro vem por baixo de todas as peças: a arma se destaca em qualquer cor de cartão. */
export function Arma({ id }: { id: ArmaId }) {
  const d = DESENHOS[id];
  return (
    <svg class="arma" viewBox="-2 -2 124 46" role="img" aria-label={ARMAS[id].nome}>
      <g class="contorno">{d.map(([, p], i) => <path key={i} d={p} />)}</g>
      {d.map(([t, p], i) => <path key={i} class={t} d={p} />)}
    </svg>
  );
}
const COR: Record<Granada, string> = { smoke: '#c5d0da', flash: '#ffffff', he: '#8fce6a', fogo: '#ff9a3c' };
const NOME: Record<Granada, string> = { smoke: 'smoke', flash: 'flash', he: 'HE', fogo: 'fogo' };
export function Granadas({ g }: { g: Granada[] }) {
  return <svg class="granadas" viewBox="0 0 44 12" role="img" aria-label={g.length ? `Granadas: ${g.map((x) => NOME[x]).join(', ')}` : 'Sem granadas'}>{g.map((x, i) => <path key={i} transform={`translate(${i * 11} 0)`} fill={COR[x]} d={x === 'fogo' ? 'M4 0h2v3l2 3v6H2V6l2-3z' : x === 'he' ? 'M4 0h3v2.4a5 4.8 0 1 1-3 0z' : 'M3 0h4v2h1v10H2V2h1z'} />)}</svg>;
}
/** Colete, com capacete por cima quando houver. */
export function Colete({ capacete }: { capacete: boolean }) {
  return <svg class="colete" viewBox="0 0 20 20" aria-hidden="true">{capacete ? <path d="M3 11a7 7 0 0 1 14 0v3h-5v-3H8v3H3z" /> : <path d="M5 2h3l2 3 2-3h3l1 5v11H4V7z" />}</svg>;
}
