// Compara treinos de uma tática com os mesmos rounds. Uso: BASE=300000 node scripts/testar-treino.mjs de_ancient meio 324 '{"meio":3}' '{"passo":0.6}' ...   ('{}' é o atual)
import { spawn } from 'node:child_process';
const [mapa, so, n, ...lista] = process.argv.slice(2), fila = lista.slice(), sai = [];
await Promise.all([0, 1, 2].map(async () => { while (fila.length) { const t = fila.shift(); await new Promise((ok) => {
  const p = spawn(process.execPath, ['scripts/rodar.mjs', 'scripts/medir-taticas.ts', 'x', '0', n], { env: { ...process.env, MAPA: mapa, SO: so, TROCA: JSON.stringify({ ataque: { treino: { [so]: JSON.parse(t) } } }) }, stdio: ['ignore', 'pipe', 'inherit'] }); let s = ''; p.stdout.on('data', (d) => { s += d; });
  p.on('close', () => { const r = JSON.parse(/@@(.+)/.exec(s)?.[1] ?? '{}'); sai.push([(100 * r['total:v']) / r['total:n'], t, (100 * r['total|plante']) / r['total:n']]); ok(); }); }); } }));
console.log(mapa, so, n, 'rounds'); for (const [v, t, pl] of sai.sort((a, b) => a[0] - b[0])) console.log(v.toFixed(1).padStart(6), t, `plante ${pl.toFixed(0)}`);
