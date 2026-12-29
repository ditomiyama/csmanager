// Mostra o que se vê de cada posição e narra um round. Uso: node scripts/rodar.mjs scripts/diagnostico.ts [mapa] [semente] [tr] [ct]
import { readFileSync } from 'node:fs';
import { Mapa, type MapaJson, type Ponto } from '../src/motor/mapa';
import { Round } from '../src/motor/round';
import type { Combatente, Granada, TaticaCT, TaticaTR } from '../src/motor/tipos';
const [nome = 'miragem', semente = '1', tr = 'executeA', ct = '212'] = process.argv.slice(2);
const m = new Mapa(JSON.parse(readFileSync(`mapas/${nome}.json`, 'utf8')) as MapaJson), j = m.json;
const v = (a: Ponto, b: Ponto) => (m.ve(...a, ...b) ? 'v' : '.');
for (const z of ['A', 'B'] as const) {
  const a = j.ataque[z], c = j.bombs[z].centro;
  for (const d of j.defesa[z]) console.log(z, d.nome.padEnd(18), 'olhar', v(d.p, d.olhar), 'entradas', a.entrada.map((e) => v(d.p, e)).join(''), 'c4', v(d.p, c));
  console.log(z, 'pós-plant vê c4:', a.pos.map((p) => v(p, c)).join(''));
}
const time = (l: string): Combatente[] => (['entry', 'awp', 'lurker', 'suporte', 'igl'] as const).map((funcao, i) => ({
  id: l + i, nick: l + i, funcao, atrib: { mira: 60, reflexo: 60, entrada: 60, awp: 60, utilitario: 60, clutch: 60, posicionamento: 60, disciplina: 60, comunicacao: 60, lideranca: 60, consistencia: 60 },
  arma: i === 1 ? 'awp' : l === 'TR' ? 'ak47' : 'm4a1s', colete: 100, capacete: true, kit: i > 1, granadas: ['smoke', 'flash', 'flash', 'fogo'] as Granada[] }));
const r = new Round(m, { tr: time('TR'), ct: time('CT'), planoTR: { tatica: tr as TaticaTR }, planoCT: { tatica: ct as TaticaCT }, semente: Number(semente) });
for (const [k, q] of r.guiaCT.papeis.entries()) console.log('CT' + k, q.zona, q.pos.nome, q.ancora ? 'âncora' : '');
let k = 0;
while (!r.fim) {
  r.tick();
  for (; k < r.eventos.length; k++) { const e = r.eventos[k]!; if (!['tiro', 'dano', 'lanca'].includes(e.tipo)) console.log((e.t / 20).toFixed(1), JSON.stringify(e)); }
  if (r.t % 40 === 0) console.log((r.t / 20).toFixed(0) + 's', r.faseTR, r.faseCT, r.bonecos.filter((b) => b.vivo).map((b) => `${b.c.id}@${m.nomeArea(b.x, b.y)}(${b.x.toFixed(0)},${b.y.toFixed(0)})${b.cego > 0 ? '*' : ''}`).join(' '));
}
