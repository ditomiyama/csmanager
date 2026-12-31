// As decisões do IGL ajudam? Os mesmos rounds com e sem ele. Uso: MAPA=de_mirage node scripts/rodar.mjs scripts/medir-igl.ts [rounds] [semente]
import { lerMapa } from './ler-mapa';
import { Mapa } from '../src/motor/mapa';
import { Round } from '../src/motor/round';
import { entrada } from '../testes/motor/apoio';
const mapa = new Mapa(lerMapa(process.env.MAPA ?? 'miragem')), N = Number(process.argv[2] ?? 700), S = Number(process.argv[3] ?? 0);
const t: Record<string, { n: number; com: number; sem: number }> = {}; let ct = 0;
for (let s = S; s < S + N; s++) {
  const r = new Round(mapa, entrada(s)), f = r.rodar(); if (f.vencedor === 'CT') ct++;
  const c = r.eventos.flatMap((e) => (e.tipo === 'fase' && e.texto.startsWith('igl:') ? [e.texto.split(':')] : [])).find((x) => !['acelera', 'salva'].includes(x[3]!));
  for (const e of r.eventos) if (e.tipo === 'fase' && /igl:.*(acelera|salva)/.test(e.texto)) { const k = e.texto.split(':'); (t[`${k[1]} ${k[3]}`] ??= { n: 0, com: 0, sem: 0 }).n++; }
  if (!c) continue;
  // Mesmo round, com o IGL daquele lado calado.
  const q = new Round(mapa, entrada(s)); (q as unknown as Record<string, () => void>)[`igl${c[1]}`] = () => {};
  const v = (t[`${c[1]} ${c[3]}`] ??= { n: 0, com: 0, sem: 0 }); v.n++; if (f.vencedor === c[1]) v.com++; if (q.rodar().vencedor === c[1]) v.sem++;
}
console.log(process.env.MAPA ?? 'miragem', `CT ${(100 * ct / N).toFixed(1)}% em ${N}`);
for (const [k, v] of Object.entries(t)) console.log(' ', k.padEnd(12), `${v.n} vezes`, /acelera|salva/.test(k) ? '' : `| vence com ${(100 * v.com / v.n).toFixed(0)}%, sem ${(100 * v.sem / v.n).toFixed(0)}%`);
