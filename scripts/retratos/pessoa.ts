/** Sorteia uma pessoa inventada pelo número da foto. Os jogadores mais conhecidos têm os traços gerais em parecidos.ts. */
export interface Pessoa {
  tom: string; pele: [string, string, number]; matiz: [number, number, number]; raca: [number, number, number]; ajustes: Record<string, number>;
  cabelo: string; corCabelo: string; raspado: number; sobrancelha: string; olho: string; barba: number; barbaTipo: number; oculos: number; giro: number; inclina: number; sardas: number;
}
export function semente(n: number) { let a = (n * 0x9e3779b1 + 0x51ed27) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const PARES: [string, string, string, number][] = [
  ['head-fat', 'decr', 'incr', 0.45], ['head-scale-horiz', 'decr', 'incr', 0.45], ['head-scale-vert', 'decr', 'incr', 0.35], ['head-back-scale-depth', 'decr', 'incr', 0.4],
  ['forehead-nubian', 'decr', 'incr', 0.5], ['forehead-scale-vert', 'decr', 'incr', 0.5], ['forehead-temple', 'decr', 'incr', 0.5], ['forehead-trans', 'backward', 'forward', 0.4],
  ['nose-hump', 'decr', 'incr', 0.8], ['nose-base', 'down', 'up', 0.6], ['nose-curve', 'concave', 'convex', 0.6], ['nose-flaring', 'decr', 'incr', 0.7], ['nose-point', 'down', 'up', 0.7], ['nose-point-width', 'decr', 'incr', 0.7], ['nose-scale-depth', 'decr', 'incr', 0.5], ['nose-scale-horiz', 'decr', 'incr', 0.5], ['nose-scale-vert', 'decr', 'incr', 0.5], ['nose-width1', 'decr', 'incr', 0.6], ['nose-width2', 'decr', 'incr', 0.6], ['nose-width3', 'decr', 'incr', 0.6], ['nose-greek', 'decr', 'incr', 0.5],
  ['mouth-scale-horiz', 'decr', 'incr', 0.5], ['mouth-upperlip-height', 'decr', 'incr', 0.5], ['mouth-lowerlip-height', 'decr', 'incr', 0.5], ['mouth-upperlip-volume', 'decr', 'incr', 0.5], ['mouth-lowerlip-volume', 'decr', 'incr', 0.5], ['mouth-cupidsbow', 'decr', 'incr', 0.6], ['mouth-trans', 'down', 'up', 0.4], ['mouth-philtrum-volume', 'decr', 'incr', 0.5],
  ['chin-bones', 'decr', 'incr', 0.7], ['chin-height', 'decr', 'incr', 0.5], ['chin-width', 'decr', 'incr', 0.7], ['chin-prominent', 'decr', 'incr', 0.6], ['chin-prognathism', 'decr', 'incr', 0.3], ['chin-jaw-drop', 'decr', 'incr', 0.5],
  ['eyebrows-trans', 'down', 'up', 0.6], ['neck-scale-horiz', 'decr', 'incr', 0.25],
];
const DOBRO: [string, string, string, number][] = [
  ['eye-height1', 'decr', 'incr', 0.5], ['eye-height2', 'decr', 'incr', 0.5], ['eye-height3', 'decr', 'incr', 0.5], ['eye-corner1', 'down', 'up', 0.5], ['eye-corner2', 'down', 'up', 0.6], ['eye-scale', 'decr', 'incr', 0.35], ['eye-bag', 'decr', 'incr', 0.5], ['eye-trans', 'in', 'out', 0.4],
  ['cheek-bones', 'decr', 'incr', 0.7], ['cheek-volume', 'decr', 'incr', 0.6], ['cheek-inner', 'decr', 'incr', 0.5], ['ear-wing', 'decr', 'incr', 0.6], ['ear-scale', 'decr', 'incr', 0.5], ['ear-lobe', 'decr', 'incr', 0.6],
];
const FORMA = ['head-diamond', 'head-oval', 'head-rectangular', 'head-round', 'head-square', 'head-triangular', 'head-invertedtriangular'];
const PRETO = '#17120f', ESCURO = '#2b1c13', CASTANHO = '#4b301c', CLARO = '#7d5a34', LOIRO = '#b99355', RUIVO = '#64331d';
export function sortear(n: number, pedido?: string): Pessoa {
  const r = semente(n + 11), um = () => r() * 2 - 1, sino = () => (r() + r() + r()) / 1.5 - 1, de = <T,>(l: T[]) => l[Math.floor(r() * l.length)]!;
  const k = r(), tom = pedido ?? (k < 0.4 ? 'claro' : k < 0.63 ? 'moreno' : k < 0.8 ? 'asiatico' : k < 0.9 ? 'pardo' : 'negro');
  const raca: Pessoa['raca'] = tom === 'claro' ? [1, 0, 0] : tom === 'moreno' ? [0.75, 0.1, 0.15] : tom === 'asiatico' ? [0.15, 0.85, 0] : tom === 'pardo' ? [0.45, 0.1, 0.45] : [0.12, 0, 0.88];
  const caucasianas = ['young_caucasian_male', 'young_caucasian_male2', 'middleage_caucasian_male'], negras = ['young_african_male', 'middleage_african_male'];
  const asiaticas = ['young_asian_male', 'middleage_asian_male'], x = r();
  const pele: Pessoa['pele'] = tom === 'claro' ? [de(caucasianas), de(caucasianas), x] : tom === 'moreno' ? [de(caucasianas), de(negras), 0.14 + x * 0.16] : tom === 'asiatico' ? [de(asiaticas), de(caucasianas), x * 0.35] : tom === 'pardo' ? [de(caucasianas), de(negras), 0.42 + x * 0.2] : [de(negras), de(caucasianas), x * 0.25];
  const ajustes: Record<string, number> = {}, por = (a: string, b: string, v: number) => { ajustes[v < 0 ? a : b] = Math.abs(v); };
  for (const [c, a, b, f] of PARES) por(`${c}-${a}`, `${c}-${b}`, sino() * f);
  for (const [c, a, b, f] of DOBRO) { const v = sino() * f; for (const l of ['l', 'r']) por(`${l}-${c}-${a}`, `${l}-${c}-${b}`, v + um() * 0.05); }
  ajustes[de(FORMA)] = 0.2 + r() * 0.5; ajustes['head-age-incr'] = r() * 0.25;
  for (const a of ['brown-1', 'cheek-1', 'eye-3', 'jaw-1', 'mouth-1', 'nose-1']) ajustes[`asym-${a}-${r() < 0.5 ? 'l' : 'r'}`] = r() * 0.14;
  // Sem isto quase todos saem com cara de bravos.
  ajustes['eyebrows-angle-up'] = 0.25 + r() * 0.5; ajustes['mouth-angles-up'] = 0.1 + r() * 0.4;
  const peso = sino(); ajustes[peso < 0 ? 'peso-min' : 'peso-max'] = Math.abs(peso) * 0.55; ajustes['peso-average'] = 1 - Math.abs(peso) * 0.55;
  const crespo = tom === 'negro' || (tom === 'pardo' && r() < 0.5), h = r();
  const cabelo = crespo ? (h < 0.3 ? 'afro01' : 'raspado') : h < 0.27 ? 'short01' : h < 0.52 ? 'short02' : h < 0.76 ? 'short04' : h < 0.95 ? 'raspado' : h < 0.98 ? 'ponytail01' : 'long01';
  const c = r(), corCabelo = tom === 'claro' ? (c < 0.12 ? PRETO : c < 0.35 ? ESCURO : c < 0.65 ? CASTANHO : c < 0.82 ? CLARO : c < 0.94 ? LOIRO : RUIVO) : tom === 'moreno' ? (c < 0.45 ? PRETO : c < 0.85 ? ESCURO : CASTANHO) : c < 0.85 ? PRETO : ESCURO;
  const b = r(), barba = tom === 'asiatico' ? (b < 0.7 ? 0 : b < 0.93 ? 0.35 : 0.7) : b < 0.42 ? 0 : b < 0.72 ? 0.4 : b < 0.92 ? 0.75 : 1;
  return {
    tom, pele, matiz: [1 + um() * 0.05, 1 + um() * 0.03, 1 + um() * 0.05], raca, ajustes, cabelo, corCabelo, raspado: 0.35 + r() * 0.65, sobrancelha: `eyebrow${String(1 + Math.floor(r() * 12)).padStart(3, '0')}`,
    olho: tom === 'claro' ? de(['brown', 'brownlight', 'blue', 'lightblue', 'green', 'grey', 'bluegreen']) : tom === 'moreno' ? de(['brown', 'brown', 'brownlight', 'green']) : 'brown',
    barba, barbaTipo: Math.floor(r() * 3), oculos: r() < 0.17 ? 1 + Math.floor(r() * 3) : 0, giro: um() * 0.24, inclina: um() * 0.05, sardas: tom === 'claro' && r() < 0.2 ? r() : 0,
  };
}
