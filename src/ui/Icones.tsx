import { ARMAS, type ArmaId, type Granada } from '../motor/tipos';
// Silhuetas próprias de cada arma, vistas de lado, cano para a direita.
const FORMAS: Record<ArmaId, string> = {
  ak47: 'M1 8l11-1.6 3-2h13l1.5-1H42V2h2v2.6h13V3h1.6v1.6H63v1.7h-7l-1 .9H42l-1 2.3H31.500c.4 4 2 7.500 4.800 10.200l-4.300 1.600C28.500 18.500 27 14.500 26.800 9.500h-3l1.700 7h-4l-2.600-7h-4L2 14.500z',
  m4a4: 'M1 6h9l1 1h7V5h3V2.500h12V5h12V3h1.700v2H54v1h9v1.600h-9v1.600H37l-1 1h-3l1.500 8.500h-5L28 10.200h-4l1.500 6.300h-4L19 10.200h-6L10 12v2.500H1z',
  m4a1s: 'M1 6h8l1 1h6V5h3V2.500h11V5h10V3h1.600v2H45v.6h18v3.300H45v.3H34l-1 1h-3l1.500 8.500h-5L25 10.200h-4l1.500 6.300h-4L16 10.200h-5L8 12v2.500H1z',
  galil: 'M1 5.500h2V9l12-3 2-1.500h14L32.500 3H40v2h11V3h1.600v2H63v1.700H51l-1 1.800H33.500c.5 4 1.800 6.800 4 9.300l-4 1.700c-3-3-4.500-6.500-4.800-11h-3l1.600 6.800h-3.800L21 8.500h-4L3 12v3H1z',
  famas: 'M1 6.500l3-1.300h13L20 2h21l2 3h7v1h13v1.700H50v1.800H39l-1.500 1-1.500 6h-3.500l.8-6H23l-1 7h-5.500l.7-7H9L7 12.500H1z',
  awp: 'M1 9.500L4 7l14-.5 1-1h5V4.200h-2V1.300h19v2.900h-2v1.300h5l1 1h9V6h6v-.8h3v3.500h-3V8h-6v.8H42l-2 1.700H30l-1 3h-4l-.6-3H21l-1.500 5h-4l-.5-4-7 3.500H1z',
  ssg08: 'M1 8.500L4 6.500l14-.3 1-1h4V4h-1.600V1.500h17V4H37v1.200h4l1 1h21v1.500H41l-2 1.600H29l-.7 2.600h-3.400l-.5-2.600h-3l-1.400 4.500h-3.600L16 10.500l-8 3.300H1z',
  mac10: 'M8 5h2v1.500h8V4h26v1.800h9v2.600h-9V10H33v3h-1.500v-3H30l1.500 11h-5.700L24.500 10H10v3H8z',
  mp9: 'M6 5h10V3.500h28V5h8v2.200h-8V10H37l1 5h-3.200l-1-5H31l2 11h-5L26 10H8v2.500H6z',
  glock: 'M17 4h27v5.600H31l-1 2.900h-4.800L23 20h-7l2.300-9.500L16 8z', usp: 'M12 4h27v1h16v3.500H39v1H27l-1 2.800h-4L20 20h-6.500l2-10L12 8z',
  p250: 'M17 4h26l1 1.500V9.600H30l-1.200 3H25L23 20h-6.800l2.200-9.600L16 7.500z', fiveseven: 'M15 4.500h31V9H30l-1 3.500h-4.500L22.500 20H16l2-10L14 8z',
  tec9: 'M11 4h31v.8h8v2.700h-8V10H34l1.500 9.500h-4.700L29.500 10H25l-2 8h-5.800L19 10l-8-1.500z', deagle: 'M14 3h33l1 1.500V10H31l-1.500 3h-4L23 20.500h-7.500L18 11l-5-3.500z',
};
export function Arma({ id }: { id: ArmaId }) {
  return <svg class="arma" viewBox="0 0 64 22" role="img" aria-label={ARMAS[id].nome}><path d={FORMAS[id]} /></svg>;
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
