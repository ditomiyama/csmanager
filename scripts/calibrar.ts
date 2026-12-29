// npm run calibrar            mede tudo com 2.000+ partidas e escreve CALIBRAGEM.md
// npm run calibrar -- rapido  amostra menor, para ajustar (não escreve o arquivo)
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { rating, type EstatPartida } from '../src/motor/partida';
import type { Atual } from '../src/dados/formato';

const rapido = process.argv.includes('rapido'), nucleos = Math.max(1, cpus().length - 1);
const PLANO = rapido ? { tatica: 5400, semutil: 1620, espelho: 60, topo: 60, liga: 190 } : { tatica: 21600, semutil: 5400, espelho: 500, topo: 500, liga: 1110 };
type Somas = Record<string, number>;
const rodar = (args: string[]) => new Promise<Somas>((ok, erro) => {
  const p = spawn(process.execPath, ['scripts/rodar.mjs', 'scripts/calibrar-lote.ts', ...args], { stdio: ['ignore', 'pipe', 'inherit'] });
  let t = '';
  p.stdout.on('data', (d: Buffer) => { t += d.toString(); });
  p.on('close', (c) => { const m = /@@(.+)/.exec(t); if (c || !m) erro(new Error(`lote falhou: ${args.join(' ')}`)); else ok(JSON.parse(m[1]!) as Somas); });
});
const linhas: string[] = [], t0 = Date.now();
const diga = (s: string) => { console.log(s); linhas.push(s); };
let falhas = 0;
for (const mapa of readdirSync('mapas').map((f) => f.replace('.json', ''))) {
  const fila: string[][] = [];
  for (const [parte, n] of Object.entries(PLANO)) {
    const lote = parte === 'tatica' || parte === 'semutil' ? 1080 : 24;
    for (let i = 0; i < n; i += lote) fila.push([mapa, parte, String(i), String(Math.min(n, i + lote))]);
  }
  const total: Somas = {};
  await Promise.all(Array.from({ length: nucleos }, async () => {
    for (let a = fila.shift(); a; a = fila.shift()) for (const [k, v] of Object.entries(await rodar(a))) total[k] = (total[k] ?? 0) + v;
  }));
  const f = (v: string, n: string) => (total[v] ?? 0) / (total[n] || 1), pct = (x: number) => `${(100 * x).toFixed(1).replace('.', ',')}%`;
  const meta = (nome: string, valor: string, alvo: string, ok: boolean) => { if (!ok) falhas++; diga(`| ${nome} | ${valor} | ${alvo} | ${ok ? 'ok' : 'FORA'} |`); };
  const entre = (x: number, a: number, b: number) => x >= a && x <= b;
  const partidas = PLANO.espelho + PLANO.topo + PLANO.liga;
  diga(`## ${mapa}: ${partidas} partidas e ${PLANO.tatica + PLANO.semutil} rounds avulsos\n`);
  diga('| Meta | Medido | Alvo | |'); diga('|---|---|---|---|');
  const ct = f('lado:ct', 'lado:n'), ctT = 1 - f('tatica:tr', 'tatica:n');
  meta('CT vence rounds, em partidas', pct(ct), '47% a 55%', entre(ct, 0.47, 0.55));
  meta('CT vence rounds, times iguais armados', pct(ctT), '47% a 55%', entre(ctT, 0.47, 0.55));
  meta('Times iguais', pct(f('espelho:v', 'espelho:n')), '45% a 55%', entre(f('espelho:v', 'espelho:n'), 0.45, 0.55));
  meta('Nº 1 contra nº 16', pct(f('topo:v', 'topo:n')), '68% a 82%', entre(f('topo:v', 'topo:n'), 0.68, 0.82));
  meta('Armado contra eco', pct(f('eco:v', 'eco:n')), '85% a 95%', entre(f('eco:v', 'eco:n'), 0.85, 0.95));
  const lista = (p: string) => Object.keys(total).filter((k) => k.startsWith(p + ':') && k.endsWith(':n')).map((k) => [k.split(':')[1]!, f(k.replace(/n$/, 'v'), k)] as const).sort((a, b) => b[1] - a[1]);
  const T = lista('T'), C = lista('C');
  meta('Tática TR mais forte', `${T[0]![0]} ${pct(T[0]![1])}`, 'até 58%', T[0]![1] <= 0.58);
  meta('Tática CT mais forte', `${C[0]![0]} ${pct(C[0]![1])}`, 'até 58%', C[0]![1] <= 0.58);
  const real = new Map((JSON.parse(readFileSync('public/data/atual.json', 'utf8')) as Atual).times.flatMap((t) => t.jogadores.map((j) => [j.id, j] as const)));
  const pares = [...real.values()].flatMap((j) => { const g = (c: string) => total[`J:${j.id}:${c}`] ?? 0; const e = Object.fromEntries(['kills', 'mortes', 'assists', 'dano', 'kast', 'rounds', 'hs', 'aberturas', 'abertasContra', 'multi'].map((c) => [c, g(c)])) as unknown as EstatPartida; return e.rounds ? [{ j, r: rating(e) }] : []; });
  const posto = (v: number[]) => { const o = v.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0]), r = new Array<number>(v.length); for (let i = 0; i < o.length;) { let k = i; while (k < o.length && o[k]![0] === o[i]![0]) k++; for (let q = i; q < k; q++) r[o[q]![1]] = (i + k - 1) / 2; i = k; } return r; };
  const corr = (ps: typeof pares) => { const a = posto(ps.map((p) => p.j.rating)), b = posto(ps.map((p) => p.r)), m = (a.length - 1) / 2; let ab = 0, aa = 0, bb = 0; a.forEach((x, i) => { ab += (x - m) * (b[i]! - m); aa += (x - m) ** 2; bb += (b[i]! - m) ** 2; }); return ab / Math.sqrt(aa * bb); };
  const comRating = pares.filter((p) => p.j.ratingDe !== 'força do time');
  meta('Ordem do rating simulado e do real, todos', corr(pares).toFixed(2).replace('.', ','), 'acima de 0,70', corr(pares) > 0.7);
  meta(`Idem, só os ${comRating.length} com rating real`, corr(comRating).toFixed(2).replace('.', ','), 'acima de 0,70', corr(comRating) > 0.7);
  const com = f('tatica:tr', 'tatica:n'), sem = f('semutil:tr', 'semutil:n');
  meta('Ataque sem utilitário', `${pct(sem)}, contra ${pct(com)} com`, 'pelo menos 6 pontos a menos', com - sem >= 0.06);
  diga(`\nPlante ${pct(f('r:plante', 'lado:n'))}, ${(f('r:kills', 'lado:n')).toFixed(1).replace('.', ',')} kills por round, ${f('lado:n', 'lado:n') && ((total['jogo:rounds'] ?? 0) / partidas).toFixed(1).replace('.', ',')} rounds por mapa.`);
  const porFuncao = new Map<string, number[]>();
  for (const p of pares) porFuncao.set(p.j.funcao, [...(porFuncao.get(p.j.funcao) ?? []), p.r]);
  diga(`Rating médio por função: ${[...porFuncao].map(([k, v]) => `${k} ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2).replace('.', ',')}`).join(', ')}.`);
  const top = pares.slice().sort((a, b) => b.r - a.r);
  if (rapido) console.log('Maiores:', top.slice(0, 8).map((p) => `${p.j.id} ${p.r.toFixed(2)}`).join(', '), '| menores:', top.slice(-5).map((p) => `${p.j.id} ${p.r.toFixed(2)}`).join(', '));
  diga(`\nVitória por tática TR: ${T.map(([k, v]) => `${k} ${pct(v)}`).join(', ')}.\n`);
  diga(`Vitória por tática CT: ${C.map(([k, v]) => `${k} ${pct(v)}`).join(', ')}.\n`);
  if (rapido) for (const [t] of T) console.log(t.padEnd(9), C.map(([c]) => `${c} ${(100 * f(`X:${t}/${c}:v`, `X:${t}/${c}:n`)).toFixed(0)}`).join('  '));
}
console.log(`${falhas} metas fora | ${((Date.now() - t0) / 1000).toFixed(0)} s com ${nucleos} processos`);
if (!rapido) writeFileSync('CALIBRAGEM.md', `# Calibragem\n\nGerado por \`npm run calibrar\` em ${new Date().toISOString().slice(0, 10)}. ${falhas ? `${falhas} metas fora do alvo.` : 'Todas as metas dentro do alvo.'}\n\n${linhas.join('\n')}\n`);
process.exit(falhas ? 1 : 0);
