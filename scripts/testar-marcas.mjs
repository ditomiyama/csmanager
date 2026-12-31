// Compara marcações experimentais com os mesmos rounds. Uso: MAPA=de_x node scripts/testar-marcas.mjs marcas.json [rounds]   (marcas.json: { nome: { defesa: {...}, ataque: {...} } }; "base": {})
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
const m = Object.entries(JSON.parse(readFileSync(process.argv[2]))), n = process.argv[3] ?? '432', fila = m.slice();
const um = ([nome, troca]) => new Promise((ok) => { const p = spawn(process.execPath, ['scripts/rodar.mjs', 'scripts/medir-taticas.ts', 'x', '0', n], { env: { ...process.env, TROCA: JSON.stringify(troca) }, stdio: ['ignore', 'pipe', 'inherit'] }); let s = ''; p.stdout.on('data', (d) => { s += d; }); p.on('close', () => {
  const t = JSON.parse(/@@(.+)/.exec(s)?.[1] ?? '{}'), v = (k) => `${k.slice(3)} ${Math.round((100 * t[k + ':v']) / t[k + ':n'])}`;
  console.log(`${nome}: CT ${((100 * t['total:v']) / t['total:n']).toFixed(1)}% | ${Object.keys(t).filter((k) => /^(TR|CT) \w+:n$/.test(k)).map((k) => v(k.slice(0, -2))).join(', ')}`); ok(); }); });
await Promise.all([0, 1, 2].map(async () => { while (fila.length) await um(fila.shift()); }));
