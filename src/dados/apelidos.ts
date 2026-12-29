import { chave, hash } from './formato';

const PROIBIDAS = ['puta', 'puto', 'merda', 'bosta', 'cuz', 'viad', 'bich', 'porra', 'caralh', 'penis', 'fuck', 'shit', 'cunt', 'nig', 'nazi', 'hitler', 'rape', 'gay', 'anus', 'dick', 'cock', 'slut', 'whore', 'fag', 'kkk', 'macac', 'preto', 'cu'];
const ofende = (s: string) => {
  const c = s.toLowerCase().replace(/0/g, 'o').replace(/[1!]/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/[^a-z]/g, '');
  return PROIBIDAS.some((p) => (p.length <= 2 ? c === p : c.includes(p)));
};
const TROCAS: [RegExp, string][] = [[/s/, 'z'], [/S/, 'Z'], [/z/, 's'], [/Z/, 'S'], [/i/, 'y'], [/I/, 'Y'], [/y/, 'i'], [/Y/, 'I'], [/c/, 'k'], [/C/, 'K'], [/k/, 'c'], [/K/, 'C'], [/o/, 'u'], [/O/, 'U'], [/e/, 'i'], [/E/, 'I'], [/a/, 'e'], [/A/, 'E'], [/x/, 'ks'], [/u/, 'o'], [/U/, 'O']];

function* candidatos(real: string): Generator<string> {
  const girar = function* (ops: string[]) { const ini = ops.length ? hash(real) % ops.length : 0; for (let k = 0; k < ops.length; k++) yield ops[(ini + k) % ops.length]!; };
  // Trocar uma letra lê melhor; dobrar é a segunda opção, nunca a primeira letra nem uma já dobrada.
  yield* girar(TROCAS.filter(([r]) => r.test(real)).map(([r, p]) => real.replace(r, p)));
  const dobras: string[] = [];
  for (let i = 1; i < real.length; i++) if (/[a-z]/i.test(real[i]!) && real[i] !== real[i - 1] && real[i] !== real[i + 1]) dobras.push(real.slice(0, i + 1) + real[i]! + real.slice(i + 1));
  yield* girar(dobras);
  const u = real.at(-1)!;
  for (let k = 1; k < 9; k++) yield real + u.repeat(k);
}
/** Apelido novo: reconhecível, diferente de todo nome real e de todo apelido já usado. */
export function criarApelido(real: string, reais: Set<string>, usados: Set<string>): string {
  for (const c of candidatos(real)) {
    const k = chave(c);
    if (k !== chave(real) && !reais.has(k) && !usados.has(k) && !ofende(c)) return c;
  }
  throw new Error(`sem apelido possível para ${real}`);
}
export const apelidoOfensivo = ofende;
