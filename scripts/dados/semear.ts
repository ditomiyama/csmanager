// Uso único: transforma a seção 12 do prompt em public/data/hltv.json.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
if (existsSync('public/data/hltv.json') && !process.argv.includes('--refazer')) throw new Error('hltv.json já existe; use --refazer');
const txt = readFileSync('PROMPT-cs-manager.md', 'utf8');
const num = (s: string) => (s === '-' ? null : Number(s));
const times: object[] = [];
for (const m of txt.matchAll(/^\| \d+ \| ([^|]+) \| (\d+) \| ([^|]+) \| (.+) \|\s*$/gm))
  times.push({ nome: m[1]!.trim(), pontos: Number(m[2]), jogadores: m[4]!.split(', ').map((j) => {
    const k = /^(\S+) ([\d.]+|-)\/([\d.]+|-)$/.exec(j.trim())!;
    return { nick: k[1], carreira: num(k[2]!), recente: num(k[3]!) };
  }) });
for (const m of txt.matchAll(/^- (.+?) \((\d{4})\): (.+)$/gm))
  times.push({ nome: m[1], pontos: Number(m[2]), jogadores: m[3]!.trim().split(', ').map((nick) => ({ nick, carreira: null, recente: null })) });
writeFileSync('public/data/hltv.json', JSON.stringify({
  versao: 1, atualizadoEm: '2026-12-29', ranking: { data: '2026-12-20', fonte: 'Ranking Valve visto na HLTV' },
  fontes: { carreira: 'HLTV, estatísticas de carreira', recente: 'esport.vision, últimos 3 meses contra o top 50' },
  escalaRecente: 'outra', times,
}, null, 1) + '\n');
console.log(times.length, 'times');
