// Divide uma medição em 3 processos e soma. Uso: node scripts/paralelo.mjs <script.ts> <modo> <total>  (modo com vírgula vira vários argumentos)
import { spawn } from 'node:child_process';
const [arq, modo, total] = process.argv.slice(2), N = 3, t = {}, t0 = Date.now();
await Promise.all(Array.from({ length: N }, (_, i) => new Promise((ok, erro) => {
  const p = spawn(process.execPath, ['scripts/rodar.mjs', arq, ...modo.split(','), String(Math.floor(total * i / N)), String(Math.floor(total * (i + 1) / N))], { stdio: ['ignore', 'pipe', 'inherit'] });
  let s = ''; p.stdout.on('data', (d) => { s += d; });
  p.on('close', () => { const m = /@@(.+)/.exec(s); if (!m) return erro(new Error('falhou')); for (const [k, v] of Object.entries(JSON.parse(m[1]))) t[k] = (t[k] ?? 0) + v; ok(); });
})));
for (const k of Object.keys(t)) if (/:(n|v|tr)$/.test(k)) { t[k.replace(/:n$/, '|n').replace(/:(v|tr)$/, '|ct')] = t[k]; delete t[k]; }
const nt = t['total|n'] ?? t['tatica|n'];
for (const k of Object.keys(t).filter((k) => k.endsWith('|n')).sort((a, b) => t[b] - t[a])) { const b = k.slice(0, -2), n = t[k]; console.log(b.padEnd(28), String(n).padStart(6), `${(100 * n / nt).toFixed(1)}%`.padStart(7), 'vence', (100 * (t[b + '|ct'] ?? 0) / n).toFixed(1), 'plante', (100 * (t[b + '|plante'] ?? 0) / n).toFixed(0)); }
console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s');
