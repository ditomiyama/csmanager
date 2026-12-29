// Sorteia postos de defesa a cada round e mostra os que mais rendem. Uso: node scripts/rodar.mjs scripts/buscar-defesa.ts [mapa] [rounds]
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { Mapa, dist, type MapaJson, type Ponto } from '../src/motor/mapa';
import { Rng } from '../src/motor/rng';
import { Round } from '../src/motor/round';
import type { Combatente, Granada, TaticaTR } from '../src/motor/tipos';

const [nome = 'miragem', rounds = '5400', parte] = process.argv.slice(2);
type S = Record<string, [number, number, number, number]>; // n, vitórias, kills, mortes
if (parte === undefined) {
  const s: S = {};
  await Promise.all([0, 1, 2].map((k) => new Promise<void>((ok, erro) => {
    const p = spawn(process.execPath, ['scripts/rodar.mjs', 'scripts/buscar-defesa.ts', nome, rounds, String(k)], { stdio: ['ignore', 'pipe', 'inherit'] });
    let t = '';
    p.stdout.on('data', (d: Buffer) => { t += d.toString(); });
    p.on('close', (c) => { if (c) return erro(new Error('parte falhou')); for (const [q, v] of Object.entries(JSON.parse(t) as S)) { const a = (s[q] ??= [0, 0, 0, 0]); v.forEach((x, i) => { a[i]! += x; }); } ok(); });
  })));
  for (const z of ['A', 'B', 'meio']) {
    const l = Object.entries(s).filter(([k, v]) => k.startsWith(z + ' ') && v[0] >= 40);
    // Puxa amostras pequenas para a média.
    const m = l.reduce((a, [, v]) => a + v[1], 0) / l.reduce((a, [, v]) => a + v[0], 0), nota = (v: number[]) => (v[1]! + m * 60) / (v[0]! + 60) + 0.12 * ((v[2]! - v[3]!) / (v[0]! + 30));
    console.log(`-- ${z}: média ${(100 * m).toFixed(1)}%`);
    for (const [k, v] of l.sort((a, b) => nota(b[1]) - nota(a[1])).slice(0, 14)) console.log(k.padEnd(28), `n ${v[0]}`.padEnd(7), `vence ${((100 * v[1]) / v[0]).toFixed(0)}% K ${(v[2] / v[0]).toFixed(2)} M ${(v[3] / v[0]).toFixed(2)}`);
  }
} else {
  const m = new Mapa(JSON.parse(readFileSync(`mapas/${nome}.json`, 'utf8')) as MapaJson), j = m.json, s: S = {}, N = 70;
  const time = (l: string): Combatente[] => (['entry', 'awp', 'lurker', 'suporte', 'igl'] as const).map((funcao, i) => ({
    id: l + i, nick: l + i, funcao, atrib: { mira: N, reflexo: N, entrada: N, awp: i === 1 ? N : 35, utilitario: N, clutch: N, posicionamento: N, disciplina: N, comunicacao: N, lideranca: i === 4 ? N : 35, consistencia: N },
    arma: i === 1 ? 'awp' : l === 'TR' ? 'ak47' : 'm4a1s', colete: 100, capacete: true, kit: l === 'CT' && i > 1, granadas: ['smoke', 'flash', 'flash', 'fogo'] as Granada[] }));
  const alvos = { A: [...j.ataque.A.entrada, ...(j.ataque.meio.entraA ?? [])], B: [...j.ataque.B.entrada, ...(j.ataque.meio.entraB ?? [])], meio: [j.ataque.meio.paraA, j.ataque.meio.paraB, ...j.ataque.meio.espera] };
  const cand = { A: [] as { p: Ponto; o: Ponto[] }[], B: [] as { p: Ponto; o: Ponto[] }[], meio: [] as { p: Ponto; o: Ponto[] }[] };
  for (let y = 0; y < j.altura; y++) for (let x = 0; x < j.largura; x++) {
    const p: Ponto = [x + 0.5, y + 0.5];
    if (!m.livre(...p)) continue;
    for (const z of ['A', 'B', 'meio'] as const) {
      const c = z === 'meio' ? ([(j.ataque.meio.paraA[0] + j.ataque.meio.paraB[0]) / 2, (j.ataque.meio.paraA[1] + j.ataque.meio.paraB[1]) / 2] as Ponto) : j.bombs[z].centro;
      if (dist(...p, ...c) > (z === 'meio' ? 24 : 16) || Math.min(...alvos[z].map((a) => dist(...p, ...a))) < 5) continue;
      if (dist(...p, ...j.spawns.TR[0]!) < dist(...p, ...j.spawns.CT[0]!) && z === 'meio') continue;
      const o = alvos[z].filter((a) => m.ve(...p, ...a));
      if (o.length) cand[z].push({ p, o });
    }
  }
  const TR: TaticaTR[] = ['executeA', 'executeB', 'splitA', 'splitB', 'meio', 'rushA', 'rushB', 'default'];
  for (let k = Number(parte); k < Number(rounds); k += 3) {
    const rng = new Rng(k * 31 + 5), r = new Round(m, { tr: time('TR'), ct: time('CT'), planoTR: { tatica: TR[Math.floor(k / 3) % 8]! }, planoCT: { tatica: '212' }, semente: k * 7919 + 13 });
    const pos = r.guiaCT.papeis.map((q) => { const c = cand[q.zona], e = c[Math.floor(rng.num() * c.length)]!, o = e.o[Math.floor(rng.num() * e.o.length)]!; q.pos = { nome: '', p: e.p, olhar: o }; return `${q.zona} [${Math.floor(e.p[0] / 2) * 2 + 1}, ${Math.floor(e.p[1] / 2) * 2 + 1}]`; });
    const f = r.rodar();
    pos.forEach((q, i) => { if (!q.startsWith('meio') && !q.startsWith(f.bombAlvo)) return; const a = (s[q] ??= [0, 0, 0, 0]), e = f.estat[5 + i]!; a[0]++; a[1] += f.vencedor === 'CT' ? 1 : 0; a[2] += e.kills; a[3] += e.mortes; });
  }
  console.log(JSON.stringify(s));
}
