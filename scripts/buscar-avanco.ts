// Sorteia pontos de avanço do CT e mostra os que mais rendem. Uso: node scripts/rodar.mjs scripts/buscar-avanco.ts <mapa> <de> <ate>
import { lerMapa } from './ler-mapa';
import { Mapa, dist, type Ponto } from '../src/motor/mapa';
import { Rng } from '../src/motor/rng';
import { Round } from '../src/motor/round';
import type { Combatente, Granada, TaticaTR } from '../src/motor/tipos';
const [, , nome = 'miragem', de = '0', ate = '900'] = process.argv, j = lerMapa(nome), m = new Mapa(j);
const time = (l: string): Combatente[] => (['entry', 'awp', 'lurker', 'suporte', 'igl'] as const).map((funcao, i) => ({ id: l + i, nick: l + i, funcao, atrib: { mira: 60, reflexo: 60, entrada: 60, awp: 60, utilitario: 60, clutch: 60, posicionamento: 60, disciplina: 60, comunicacao: 60, lideranca: 60, consistencia: 60 }, arma: i === 1 ? 'awp' : l === 'TR' ? 'ak47' : 'm4a1s', colete: 100, capacete: true, kit: l === 'CT' && i > 1, granadas: ['smoke', 'flash', 'flash', 'fogo'] as Granada[] }));
const anda = (a: Ponto, b: Ponto) => { let [x, y] = a, d = 0; const c = m.caminho(x, y, ...b); if (!c) return 1e9; for (const [u, v] of c) { d += m.trecho(x, y, u, v); x = u; y = v; } return d; };
// Por onde o TR passa: da base até cada espera e dali até a entrada.
const rota: Ponto[] = [], TRs = j.spawns.TR[0]!, a = j.ataque;
for (const [p, q] of [[TRs, a.A.espera[0]!], [a.A.espera[0]!, a.A.entrada[0]!], [TRs, a.B.espera[0]!], [a.B.espera[0]!, a.B.entrada[0]!], [TRs, a.meio.espera[0]!], [a.meio.espera[0]!, a.meio.paraA], [a.meio.espera[0]!, a.meio.paraB]] as [Ponto, Ponto][]) for (const c of m.caminho(...p, ...q) ?? []) rota.push([Math.floor(c[0]) + 0.5, Math.floor(c[1]) + 0.5]);
const fixos = [...j.defesa.A, ...j.defesa.B, ...j.defesa.meio].map((d) => d.p), cand: { p: Ponto; olhar: Ponto }[] = [];
for (let y = 1; y < j.altura; y += 2) for (let x = 1; x < j.largura; x += 2) {
  const p: Ponto = [x + 0.5, y + 0.5];
  if (!m.livre(...p) || Math.min(...fixos.map((f) => dist(...p, ...f))) < 7) continue;
  const v = rota.filter((r) => { const d = dist(...p, ...r); return d > 9 && d < 32 && m.livre(...r) && m.ve(...p, ...r); });
  if (!v.length) continue;
  const c = anda(j.spawns.CT[0]!, p), t = anda(TRs, p);
  if (c > t * 0.95 || t > c * 2.2) continue;
  // Olha o ponto da rota por onde o TR aparece primeiro.
  v.sort((q, r) => dist(...q, ...TRs) - dist(...r, ...TRs)); cand.push({ p, olhar: v[Math.floor(v.length / 3)]! });
}
const TR: TaticaTR[] = ['default', 'rushA', 'rushB', 'splitA', 'splitB', 'executeA', 'executeB', 'meio', 'fakeAB', 'fakeBA', 'contato', 'pick'], s: Record<string, [number, number]> = {};
for (let k = Number(de); k < Number(ate); k++) {
  const c = cand[Math.floor(new Rng(k * 31 + 5).num() * cand.length)]!; j.defesa.avanco = [{ nome: 'x', ...c }];
  const r = new Round(m, { tr: time('TR'), ct: time('CT'), planoTR: { tatica: TR[k % 12]! }, planoCT: { tatica: 'avanco' }, semente: k * 7919 + 13 }), f = r.rodar(), v = f.vencedor === 'CT' ? 1 : 0;
  const z = `${Math.floor(c.p[0] / 6) * 6}-${Math.floor(c.p[1] / 6) * 6}`; const q = (s[z] ??= [0, 0]); q[0]++; q[1] += v;
}
const tot = Object.values(s).reduce((q, v) => [q[0] + v[0], q[1] + v[1]] as [number, number], [0, 0] as [number, number]), med = tot[1] / tot[0];
console.log(nome, 'candidatos', cand.length, 'média', (100 * med).toFixed(1));
for (const [z, v] of Object.entries(s).sort((p, q) => (q[1][1] + med * 20) / (q[1][0] + 20) - (p[1][1] + med * 20) / (p[1][0] + 20)).slice(0, 6)) { const [x, y] = z.split('-').map(Number) as [number, number], c = cand.filter((q) => Math.floor(q.p[0] / 6) * 6 === x && Math.floor(q.p[1] / 6) * 6 === y); console.log(' ', m.nomeArea(...c[0]!.p), `n ${v[0]} vence ${(100 * v[1] / v[0]).toFixed(0)}`, JSON.stringify(c.slice(0, 4).map((q) => [q.p, q.olhar]))); }
