// Mede o motor com times iguais. Uso: npm run medir -- [rounds]
import { readFileSync } from 'node:fs';
import { Mapa, type MapaJson } from '../src/motor/mapa';
import { Round } from '../src/motor/round';
import type { Combatente, Granada, TaticaCT, TaticaTR } from '../src/motor/tipos';

const N = Number(process.argv[2] ?? 1200);
const mapa = new Mapa(JSON.parse(readFileSync('mapas/miragem.json', 'utf8')) as MapaJson);
const time = (lado: 'TR' | 'CT', util = true): Combatente[] =>
  (['entry', 'awp', 'lurker', 'suporte', 'igl'] as const).map((funcao, i) => ({
    id: `${lado}${i}`, nick: `${lado}${i}`, funcao,
    atrib: { mira: 60, reflexo: 60, entrada: 60, awp: 60, utilitario: 60, clutch: 60, posicionamento: 60, disciplina: 60, comunicacao: 60, lideranca: 60, consistencia: 60 },
    arma: funcao === 'awp' ? 'awp' : lado === 'TR' ? 'ak47' : 'm4a1s', colete: 100, capacete: true, kit: lado === 'CT' && i > 1,
    granadas: util ? (['smoke', 'flash', 'flash', 'fogo'] as Granada[]) : [],
  }));
const TR: TaticaTR[] = ['default', 'rushA', 'rushB', 'splitA', 'splitB', 'executeA', 'executeB', 'meio', 'fakeAB', 'fakeBA', 'contato', 'pick'];
const CT: TaticaCT[] = ['212', '311A', '311B', 'stackA', 'stackB', 'avanco', 'retake', 'duplaAwp', 'antiEco'];

function medir(utilTR: boolean, n: number) {
  const q = { trAntes: 0, ctAntes: 0, trDepois: 0, ctDepois: 0, ctCego: 0, ctOlhandoFora: 0, ctNoPlante: 0 };
  const r = { ct: 0, plantes: 0, ticks: 0, kills: 0, trades: 0, hs: 0, abrCT: 0, sobr: 0 };
  const motivos: Record<string, number> = {}, tr: Record<string, number[]> = {}, ct: Record<string, number[]> = {};
  for (let s = 0; s < n; s++) {
    const a = TR[s % TR.length]!, b = CT[Math.floor(s / TR.length) % CT.length]!;
    const x = new Round(mapa, { tr: time('TR', utilTR), ct: time('CT'), planoTR: { tatica: a }, planoCT: { tatica: b }, semente: s * 7919 + 13 });
    let k = 0, plantou = false;
    while (!x.fim) {
      x.tick();
      for (; k < x.eventos.length; k++) {
        const e = x.eventos[k]!;
        if (e.tipo === 'c4' && e.acao === 'plantou') { plantou = true; q.ctNoPlante += x.vivos('CT'); }
        if (e.tipo !== 'kill') continue;
        const v = x.bonecos[e.em]!, o = x.bonecos[e.de];
        if (v.lado === 'TR') plantou ? q.trDepois++ : q.trAntes++;
        else {
          plantou ? q.ctDepois++ : q.ctAntes++;
          if (!plantou && v.cego > 0) q.ctCego++;
          else if (!plantou && o && v.alvo !== o.i) q.ctOlhandoFora++;
        }
      }
    }
    const f = x.fim, ganhou = f.vencedor === 'TR' ? 1 : 0;
    r.ct += 1 - ganhou; r.ticks += f.ticks; r.sobr += f.vivos.TR + f.vivos.CT;
    if (f.plantou) r.plantes++;
    motivos[f.motivo] = (motivos[f.motivo] ?? 0) + 1;
    for (const [m, k] of [[tr, a], [ct, b]] as const) { const v = (m[k] ??= [0, 0]); v[0]! += ganhou; v[1]!++; }
    for (const e of x.eventos) if (e.tipo === 'kill') { r.kills++; if (e.trade) r.trades++; if (e.hs) r.hs++; if (e.abertura && e.de >= 5) r.abrCT++; }
  }
  const pct0 = (v: number) => (v / n).toFixed(2);
  const pct = (v: number, t = n) => `${((100 * v) / t).toFixed(1)}%`;
  console.log(`CT vence ${pct(r.ct)} | plante ${pct(r.plantes)} | dura ${(r.ticks / n / 20).toFixed(0)}s | kills ${(r.kills / n).toFixed(1)} | trade ${pct(r.trades, r.kills)} | hs ${pct(r.hs, r.kills)} | abertura CT ${pct(r.abrCT)}`);
  console.log(`mortes antes do plante: TR ${pct0(q.trAntes)} CT ${pct0(q.ctAntes)} (cego ${pct0(q.ctCego)}, sem reagir ${pct0(q.ctOlhandoFora)}) | depois: TR ${pct0(q.trDepois)} CT ${pct0(q.ctDepois)} | CT vivos no plante ${(q.ctNoPlante / Math.max(1, r.plantes)).toFixed(2)}`);
  console.log('fim:', Object.entries(motivos).map(([k, v]) => `${k} ${pct(v)}`).join(', '));
  const linha = (m: Record<string, number[]>) => Object.entries(m).map(([k, v]) => `${k} ${pct(v[0]!, v[1])}`).join(', ');
  console.log('TR vence por tática TR:', linha(tr));
  console.log('TR vence por tática CT:', linha(ct));
}
const t0 = performance.now();
medir(true, N);
console.log(`tempo: ${((performance.now() - t0) / N).toFixed(1)} ms por round`);
console.log('--- TR sem utilitário');
medir(false, Math.floor(N / 2));
