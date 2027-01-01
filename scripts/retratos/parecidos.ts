import type { Pessoa } from './pessoa';

/**
 * Traços gerais dos jogadores mais conhecidos, anotados de memória: pele, cabelo, barba, óculos e idade. Sem foto de ninguém.
 * Quem não está aqui continua com o rosto sorteado. O resto do rosto (nariz, boca, queixo) também é sorteado.
 */
export interface Ficha {
  tom: 'claro' | 'moreno' | 'asiatico' | 'pardo' | 'negro';
  /** Quanto a pele puxa para a segunda textura; só para quem é moreno ou pardo. */ mistura?: number;
  cabelo: 'short01' | 'short02' | 'short04' | 'raspado'; cor: string; /** Comprimento do raspado, de 0 a 1. */ raspado?: number;
  barba?: number; /** Só bigode e queixo. */ cavanhaque?: boolean; oculos?: number; olho?: string;
  /** De 0 a 1. */ idade?: number; /** De -1 (magro) a 1 (cheio). */ peso?: number; forma?: string;
}
const PRETO = '#17120f', ESCURO = '#2b1c13', CASTANHO = '#3a2a1e', CLARO = '#5e4930', LOIRO = '#8f7448';
const f = (tom: Ficha['tom'], cabelo: Ficha['cabelo'], cor: string, barba = 0, mais: Partial<Ficha> = {}): Ficha => ({ tom, cabelo, cor, barba, ...mais });
const MAGRO = { peso: -0.7, forma: 'head-oval' }, CHEIO = { peso: 0.8, forma: 'head-round' };
export const PARECIDOS: Record<string, Ficha> = {
  // Furya
  fallen: f('moreno', 'short01', ESCURO, 0.7, { mistura: 0.06, idade: 0.45, olho: 'brown', forma: 'head-oval' }),
  yuurih: f('moreno', 'short01', ESCURO, 0.35, { mistura: 0.06, ...MAGRO, olho: 'brown' }),
  kscerato: f('moreno', 'short01', ESCURO, 0.45, { mistura: 0.08, olho: 'brown', forma: 'head-rectangular' }),
  yekindar: f('claro', 'short01', CLARO, 0.3, { olho: 'blue', forma: 'head-rectangular' }),
  molodoy: f('asiatico', 'short02', PRETO, 0, { ...MAGRO }),
  // Vitalyty
  apex: f('claro', 'short01', ESCURO, 0.6, { olho: 'brown', idade: 0.4, forma: 'head-oval' }),
  ropz: f('claro', 'short04', CASTANHO, 0, { olho: 'blue', ...MAGRO }),
  zywoo: f('claro', 'short01', CASTANHO, 0.3, { oculos: 1, olho: 'brown', forma: 'head-oval' }),
  flamez: f('moreno', 'short01', ESCURO, 0.5, { mistura: 0.08, olho: 'brown' }),
  mezii: f('claro', 'short01', CASTANHO, 0.4, { olho: 'brownlight' }),
  // Moux
  torzsi: f('claro', 'short02', CASTANHO, 0, { ...MAGRO, olho: 'brownlight' }),
  spinx: f('moreno', 'raspado', PRETO, 0.5, { raspado: 0.9, mistura: 0.08, olho: 'brown' }),
  xertion: f('moreno', 'short01', ESCURO, 0.3, { mistura: 0.08, olho: 'brown' }),
  // Spyrit
  sh1ro: f('claro', 'short02', CASTANHO, 0, { ...MAGRO, olho: 'grey' }),
  magixx: f('claro', 'short01', CASTANHO, 0.3, { olho: 'blue' }),
  zont1x: f('claro', 'short02', CASTANHO, 0, { ...MAGRO, olho: 'brownlight' }),
  donk: f('claro', 'short02', CLARO, 0, { ...MAGRO, olho: 'blue' }),
  // Natus Vyncere
  aleksib: f('claro', 'short04', CLARO, 0.5, { olho: 'blue', idade: 0.3, forma: 'head-rectangular' }),
  im: f('moreno', 'short01', PRETO, 0.5, { mistura: 0.05, olho: 'brown' }),
  b1t: f('claro', 'raspado', CASTANHO, 0, { raspado: 0.9, olho: 'grey', forma: 'head-oval' }),
  w0nderful: f('claro', 'short02', CLARO, 0, { ...MAGRO, olho: 'blue' }),
  // Falkons
  karrigan: f('claro', 'raspado', CASTANHO, 0.4, { raspado: 0.8, olho: 'blue', idade: 0.55, forma: 'head-oval' }),
  niko: f('moreno', 'short01', PRETO, 0.75, { mistura: 0.05, olho: 'brown', idade: 0.3, forma: 'head-rectangular' }),
  teses: f('claro', 'short01', LOIRO, 0.2, { olho: 'blue' }),
  m0nesy: f('claro', 'short02', CLARO, 0, { ...MAGRO, olho: 'blue' }),
  kyousuke: f('claro', 'short02', CASTANHO, 0, { ...MAGRO, olho: 'grey' }),
  // G3
  hunter: f('moreno', 'short01', PRETO, 0.6, { mistura: 0.05, olho: 'brown', idade: 0.3 }),
  nertz: f('moreno', 'short01', PRETO, 0.5, { mistura: 0.08, olho: 'brown' }),
  heavygod: f('moreno', 'short04', ESCURO, 0.5, { mistura: 0.08, olho: 'brown' }),
  // Aurorra
  xantares: f('moreno', 'short01', PRETO, 0.65, { mistura: 0.08, olho: 'brown', idade: 0.3 }),
  woxic: f('moreno', 'short01', PRETO, 0.5, { mistura: 0.08, olho: 'brown', idade: 0.3 }),
  wicadia: f('moreno', 'short01', PRETO, 0.3, { mistura: 0.08, olho: 'brown' }),
  kyxsan: f('moreno', 'raspado', PRETO, 0.5, { raspado: 0.9, mistura: 0.05, olho: 'brown' }),
  jimpphat: f('claro', 'short02', LOIRO, 0, { ...MAGRO, olho: 'blue' }),
  // The MongulZ
  nin9: f('asiatico', 'short02', PRETO), blitz: f('asiatico', 'short01', PRETO, 0.3, { idade: 0.25 }), techno: f('asiatico', 'short01', PRETO), 910: f('asiatico', 'short02', PRETO, 0, MAGRO), cobrazera: f('asiatico', 'short04', PRETO),
  // Outros nomes conhecidos
  device: f('claro', 'short04', CLARO, 0.4, { olho: 'blue', idade: 0.35, ...MAGRO }),
  rain: f('moreno', 'short04', PRETO, 0.5, { mistura: 0.08, olho: 'brown', idade: 0.35 }),
  naf: f('moreno', 'raspado', PRETO, 0.5, { raspado: 0.9, mistura: 0.15, olho: 'brown', idade: 0.25 }),
  elige: f('moreno', 'short01', PRETO, 0.2, { mistura: 0.05, olho: 'brown', idade: 0.25 }),
  twistzz: f('claro', 'short01', ESCURO, 0.2, { olho: 'brown', ...MAGRO }),
  frozen: f('claro', 'short01', CASTANHO, 0.2, { olho: 'blue', ...MAGRO }),
  jame: f('moreno', 'raspado', PRETO, 0.5, { raspado: 0.9, mistura: 0.05, olho: 'brown', idade: 0.25 }),
  hobbit: f('asiatico', 'raspado', PRETO, 0.3, { raspado: 0.9, ...CHEIO, idade: 0.3 }),
  sunpayus: f('moreno', 'short01', ESCURO, 0.5, { mistura: 0.05, olho: 'brown' }),
  ax1le: f('claro', 'short01', CASTANHO, 0.2, { olho: 'grey' }),
  boombl4: f('claro', 'raspado', CASTANHO, 0.4, { raspado: 0.9, olho: 'brownlight', idade: 0.25 }),
  brollan: f('claro', 'short01', LOIRO, 0.2, { olho: 'blue' }),
  staehr: f('claro', 'short01', LOIRO, 0, { olho: 'blue' }),
  tabsen: f('claro', 'short04', CASTANHO, 0.5, { olho: 'brownlight', idade: 0.45 }),
  blamef: f('claro', 'short04', CASTANHO, 0.5, { olho: 'blue', idade: 0.35 }),
  jks: f('claro', 'short01', CASTANHO, 0.6, { olho: 'blue', idade: 0.35 }),
  biguzera: f('moreno', 'short01', ESCURO, 0.5, { mistura: 0.1, olho: 'brown', idade: 0.3 }),
  saffee: f('moreno', 'raspado', PRETO, 0.4, { raspado: 0.9, mistura: 0.18, olho: 'brown' }),
  chelo: f('moreno', 'raspado', ESCURO, 0.5, { raspado: 0.9, mistura: 0.1, olho: 'brown', idade: 0.3 }),
  vini: f('moreno', 'short01', ESCURO, 0.5, { mistura: 0.1, olho: 'brown', idade: 0.25 }),
  art: f('moreno', 'short01', ESCURO, 0.5, { mistura: 0.08, olho: 'brown', idade: 0.2 }),
};

/** Troca na pessoa sorteada só o que a ficha diz. */
export function vestirFicha(p: Pessoa, q: Ficha): Pessoa {
  const ajustes = { ...p.ajustes }, peso = q.peso ?? 0;
  for (const k of Object.keys(ajustes)) if (/^peso-/.test(k) || /^head-(diamond|oval|rectangular|round|square|triangular|invertedtriangular)$/.test(k)) delete ajustes[k];
  ajustes[peso < 0 ? 'peso-min' : 'peso-max'] = Math.abs(peso) * 0.55; ajustes['peso-average'] = 1 - Math.abs(peso) * 0.55;
  ajustes[q.forma ?? 'head-oval'] = 0.45; ajustes['head-age-incr'] = q.idade ?? 0.08;
  return { ...p, ajustes, cabelo: q.cabelo, corCabelo: q.cor, raspado: q.raspado ?? p.raspado, barba: q.barba ?? 0, barbaTipo: q.cavanhaque ? 2 : 0, oculos: q.oculos ?? 0, olho: q.olho ?? 'brown', sardas: 0, ...(q.mistura !== undefined && { pele: [p.pele[0], p.pele[1], q.mistura] as Pessoa['pele'] }) };
}
