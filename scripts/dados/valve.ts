// Lê o ranking global mais recente publicado pela Valve no GitHub e grava public/data/valve.json.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { ArquivoValve } from '../../src/dados/formato';
import { validarValve } from '../../src/dados/validar';

const REPO = 'https://api.github.com/repos/ValveSoftware/counter-strike_regional_standings/contents/live';
const token = process.env.GITHUB_TOKEN;
const pedir = async (u: string, aceita = 'application/vnd.github+json') => {
  const r = await fetch(u, { headers: { accept: aceita, 'user-agent': 'coletor-de-ranking', ...(token ? { authorization: `Bearer ${token}` } : {}) }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`Valve respondeu ${r.status}`);
  return r;
};
export function lerTabela(md: string): Pick<ArquivoValve, 'data' | 'times'> {
  const d = /Standings as of (\d{4})_(\d{2})_(\d{2})/.exec(md);
  if (!d) throw new Error('data não encontrada no ranking da Valve');
  const times = [...md.matchAll(/^\|\s*\d+\s*\|\s*(\d+)\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|/gm)].map((m) => ({ nome: m[2]!, pontos: Number(m[1]), jogadores: m[3]!.split(', ') }));
  return { data: `${d[1]}-${d[2]}-${d[3]}`, times: times.slice(0, 120) };
}
const pastas = (await (await pedir(REPO)).json()) as { name: string }[];
const ano = pastas.map((p) => p.name).filter((n) => /^\d{4}$/.test(n)).sort().at(-1)!;
const arqs = (await (await pedir(`${REPO}/${ano}`)).json()) as { name: string; url: string }[];
const ult = arqs.filter((a) => /^standings_global_\d{4}_\d{2}_\d{2}\.md$/.test(a.name)).sort((a, b) => (a.name < b.name ? -1 : 1)).at(-1);
if (!ult) throw new Error('nenhum ranking global encontrado');
const novo: ArquivoValve = { versao: 1, fonte: 'ValveSoftware/counter-strike_regional_standings', ...lerTabela(await (await pedir(ult.url, 'application/vnd.github.raw')).text()) };
const erros = validarValve(novo);
if (erros.length) throw new Error(erros.join('; '));
const alvo = 'public/data/valve.json', txt = JSON.stringify(novo) + '\n';
const mudou = !existsSync(alvo) || readFileSync(alvo, 'utf8').trim() !== txt.trim();
if (mudou) writeFileSync(alvo, txt);
console.log(`Valve ${novo.data}: ${novo.times.length} times${mudou ? '' : ' (sem mudança)'}`);
