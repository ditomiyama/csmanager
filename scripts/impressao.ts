// Impressão digital dos rounds: mudança que não deveria mexer num mapa não pode mudar este número. Uso: MAPA=de_mirage node scripts/rodar.mjs scripts/impressao.ts [rounds]
import { createHash } from 'node:crypto';
import { Mapa } from '../src/motor/mapa';
import { Round } from '../src/motor/round';
import { fotografar } from '../src/motor/quadro';
import type { Combatente, Granada, TaticaCT, TaticaTR } from '../src/motor/tipos';
import { lerMapa } from './ler-mapa';
const m = new Mapa(lerMapa(process.env.MAPA ?? 'miragem')), n = Number(process.argv[2] ?? 60), h = createHash('sha256');
const time = (l: string): Combatente[] => (['entry', 'awp', 'lurker', 'suporte', 'igl'] as const).map((funcao, i) => ({
  id: l + i, nick: l + i, funcao, atrib: { mira: 60, reflexo: 60, entrada: 60, awp: 60, utilitario: 60, clutch: 60, posicionamento: 60, disciplina: 60, comunicacao: 60, lideranca: 60, consistencia: 60 },
  arma: i === 1 ? 'awp' : l === 'TR' ? 'ak47' : 'm4a1s', colete: 100, capacete: true, kit: l === 'CT' && i > 1, granadas: ['smoke', 'flash', 'he', 'fogo'] as Granada[] }));
const TR: TaticaTR[] = ['default', 'rushA', 'rushB', 'splitA', 'splitB', 'executeA', 'executeB', 'meio', 'fakeAB', 'contato', 'pick'], CT: TaticaCT[] = ['212', '311A', 'stackB', 'avanco', 'retake', 'antiEco'];
for (let k = 0; k < n; k++) {
  const r = new Round(m, { tr: time('TR'), ct: time('CT'), planoTR: { tatica: TR[k % TR.length]! }, planoCT: { tatica: CT[k % CT.length]! }, semente: 1000 + k });
  while (!r.fim) { r.tick(); if (r.t % 40 === 0) h.update(fotografar(r).b.map((b) => `${b.x.toFixed(4)},${b.y.toFixed(4)},${b.v}`).join()); }
  h.update(JSON.stringify([r.fim.vencedor, r.fim.motivo, r.t]));
}
console.log(m.json.nome, n, 'rounds:', h.digest('hex').slice(0, 16));
