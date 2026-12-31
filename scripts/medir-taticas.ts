// Cruza todas as táticas entre times iguais. Uso: MAPA=de_mirage node scripts/paralelo.mjs scripts/medir-taticas.ts x 3600
import { lerMapa } from './ler-mapa';
import { Mapa } from '../src/motor/mapa';
import { Round } from '../src/motor/round';
import type { Combatente, Granada, TaticaCT, TaticaTR } from '../src/motor/tipos';

/** Marcação experimental por cima da do mapa: TROCA='{"ataque":{"B":{"smokes":[[9.5,30.5]]}}}' */
const junta = (a: any, b: any): any => { for (const k in b) a[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? junta(a[k] ?? {}, b[k]) : b[k]; return a; };
const mapa = new Mapa(junta(lerMapa(process.env.MAPA ?? 'miragem'), JSON.parse(process.env.TROCA ?? '{}'))), [, , , de, ate] = process.argv;
const time = (lado: 'TR' | 'CT'): Combatente[] => (['entry', 'awp', 'lurker', 'suporte', 'igl'] as const).map((funcao, i) => ({
  id: `${lado}${i}`, nick: `${lado}${i}`, funcao,
  atrib: { mira: 60, reflexo: 60, entrada: 60, awp: 60, utilitario: 60, clutch: 60, posicionamento: 60, disciplina: 60, comunicacao: 60, lideranca: 60, consistencia: 60 },
  arma: funcao === 'awp' ? 'awp' : lado === 'TR' ? 'ak47' : 'm4a1s', colete: 100, capacete: true, kit: lado === 'CT' && i > 1, granadas: ['smoke', 'flash', 'flash', 'fogo'] as Granada[],
}));
const TR: TaticaTR[] = ['default', 'rushA', 'rushB', 'splitA', 'splitB', 'executeA', 'executeB', 'meio', 'fakeAB', 'fakeBA', 'contato', 'pick'];
const CT: TaticaCT[] = ['212', '311A', '311B', 'stackA', 'stackB', 'avanco', 'retake', 'duplaAwp', 'antiEco'];
const SO = process.env.SO?.split(',') as TaticaTR[] | undefined; if (SO) TR.splice(0, 12, ...Array.from({ length: 12 }, (_, i) => SO[i % SO.length]!)); // SO=rushA,rushB mede só essas
const SOCT = process.env.SOCT?.split(',') as TaticaCT[] | undefined; if (SOCT) CT.splice(0, 9, ...Array.from({ length: 9 }, (_, i) => SOCT[i % SOCT.length]!)); // o mesmo para a defesa
// BASE=50000 mede com outros rounds: o que foi ajustado num sorteio precisa valer em outro.
const t: Record<string, number> = {};
for (let s = Number(de); s < Number(ate); s++) {
  const a = TR[s % 12]!, b = CT[Math.floor(s / 12) % 9]!;
  const x = new Round(mapa, { tr: time('TR'), ct: time('CT'), planoTR: { tatica: a }, planoCT: { tatica: b }, semente: (s + Number(process.env.BASE ?? 0)) * 7919 + 13 });
  while (!x.fim) x.tick();
  for (const k of ['total', `TR ${a}`, `CT ${b}`, `${a} x ${b}`]) {
    t[`${k}:n`] = (t[`${k}:n`] ?? 0) + 1; t[`${k}:v`] = (t[`${k}:v`] ?? 0) + (x.fim.vencedor === 'CT' ? 1 : 0); t[`${k}|plante`] = (t[`${k}|plante`] ?? 0) + (x.fim.plantou ? 1 : 0);
  }
}
console.log('@@' + JSON.stringify(t));
