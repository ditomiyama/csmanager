// Junta Valve + HLTV, calcula atributos, valida e só então publica public/data/atual.json.
// Uso: npm run dados   |   npm run validar-dados (confere sem gravar)
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { criarApelido } from '../../src/dados/apelidos';
import { calcular, distribuirFuncoes, type Ficha } from '../../src/dados/atributos';
import { chave, hash, type ArquivoHltv, type ArquivoValve, type Atual, type JogadorHltv, type TimeAtual } from '../../src/dados/formato';
import { validarAtual, validarHltv, validarValve } from '../../src/dados/validar';

const conferir = process.argv.includes('--conferir'), D = 'public/data';
const ler = <T,>(f: string): T => JSON.parse(readFileSync(f, 'utf8')) as T;
const falhar = (erros: string[]): never => {
  console.error('DADOS RECUSADOS. O arquivo anterior foi mantido.\n- ' + erros.slice(0, 20).join('\n- '));
  if (!conferir) appendFileSync('data-log.md', `- ${new Date().toISOString().slice(0, 16)} recusado: ${erros.slice(0, 5).join('; ')}\n`);
  process.exit(1);
};
let hltv!: ArquivoHltv, valve!: ArquivoValve;
try { hltv = ler(`${D}/hltv.json`); valve = ler(`${D}/valve.json`); } catch (e) { falhar([`arquivo ilegível: ${(e as Error).message}`]); }
const erros0 = [...validarHltv(hltv), ...validarValve(valve)];
if (erros0.length) falhar(erros0);

const cfg = ler<{ brasil: string[]; extras: string[] }>('scripts/dados/times.json'), fun = ler<{ igl: string[]; awp: string[] }>('scripts/dados/funcoes.json');
type Apelidos = { times: Record<string, string>; jogadores: Record<string, string> };
const apelidos = ler<Apelidos>('src/dados/apelidos.json');
const igls = new Set(fun.igl.map(chave)), awps = new Set(fun.awp.map(chave)), br = new Set(cfg.brasil.map(chave));
const stats = new Map<string, JogadorHltv>(hltv.times.flatMap((t) => t.jogadores.map((j) => [chave(j.nick), j] as const)));
const vNome = new Map(valve.times.map((t) => [chave(t.nome), t]));

type Base = { nome: string; pontos: number; nicks: string[]; fonte: 'Valve' | 'HLTV'; data: string };
const bases: Base[] = [];
for (const t of hltv.times) {
  const v = vNome.get(chave(t.nome));
  // Vale o mais novo; elenco incompleto na Valve não substitui um completo.
  if (v && valve.data > hltv.ranking.data) bases.push({ nome: t.nome, pontos: v.pontos, nicks: v.jogadores.length === 5 ? v.jogadores : t.jogadores.map((j) => j.nick), fonte: v.jogadores.length === 5 ? 'Valve' : 'HLTV', data: valve.data });
  else bases.push({ nome: t.nome, pontos: t.pontos, nicks: t.jogadores.map((j) => j.nick), fonte: 'HLTV', data: hltv.ranking.data });
}
const antes = existsSync(`${D}/atual.json`) ? ler<Atual>(`${D}/atual.json`) : null;
for (const nome of cfg.extras) {
  const v = vNome.get(chave(nome));
  if (bases.some((b) => chave(b.nome) === chave(nome))) continue;
  if (!v || v.jogadores.length !== 5) { falhar([`${nome} não está completo no ranking da Valve`]); continue; }
  bases.push({ nome, pontos: v.pontos, nicks: v.jogadores, fonte: 'Valve', data: valve.data });
}
// Um jogador em dois elencos fica no de data mais nova; o outro time precisa de correção à mão.
bases.sort((a, b) => b.pontos - a.pontos || (a.nome < b.nome ? -1 : 1));

const reais = new Set([...valve.times.flatMap((t) => [t.nome, ...t.jogadores]), ...bases.flatMap((b) => [b.nome, ...b.nicks])].map(chave));
const apelidar = (mapa: Record<string, string>, real: string) => (mapa[chave(real)] ??= criarApelido(real, reais, new Set(Object.values(mapa).map(chave))));
const fichas: Ficha[] = [], funcoes = new Map<string, ReturnType<typeof distribuirFuncoes>>();
for (const b of bases) {
  const ids = b.nicks.map(chave), igl = ids.find((i) => igls.has(i)), awp = ids.find((i) => awps.has(i));
  const f = distribuirFuncoes(ids, igl, awp);
  funcoes.set(b.nome, f);
  for (const id of ids) fichas.push({ id, funcao: f[id]!, ehIgl: id === igl, ehAwp: f[id] === 'awp', pontosTime: b.pontos, s: stats.get(id) ?? null });
}
const calc = calcular(fichas, hltv.escalaRecente === 'hltv');
const PALETA: [string, string][] = [['#3ddc97', '#0f3d2b'], ['#ff6b6b', '#4a1414'], ['#5cb3ff', '#10304f'], ['#f2b134', '#4a3306'], ['#c792ea', '#351c47'], ['#ff9f68', '#4d2410'], ['#6ee7e0', '#0e3f3d'], ['#f78fb3', '#4a1a2c'], ['#b5e655', '#2e400c'], ['#9aa8ff', '#1f2658']];
const antesPos = new Map(antes?.times.map((t) => [t.id, t.posicao]));
const times: TimeAtual[] = bases.map((b, i) => {
  const id = chave(b.nome), f = funcoes.get(b.nome)!;
  return {
    id, nome: apelidar(apelidos.times, b.nome), pontos: b.pontos, posicao: i + 1, brasil: br.has(id), cores: PALETA[hash(id) % PALETA.length]!,
    fonteElenco: b.fonte, dataElenco: b.data, subiu: antesPos.has(id) ? antesPos.get(id)! - (i + 1) : 0,
    jogadores: b.nicks.map((n) => { const k = chave(n); return { id: k, nick: apelidar(apelidos.jogadores, n), funcao: f[k]!, funcaoEstimada: !igls.has(k) && !awps.has(k), ...calc.get(k)! }; }),
  };
});
const novo: Atual = { versao: 1, data: [hltv.atualizadoEm, valve.data].sort().at(-1)!, fontes: [`Ranking da Valve de ${valve.data}`, `${hltv.ranking.fonte}, ${hltv.ranking.data}`, hltv.fontes.carreira, hltv.fontes.recente], times };
const erros = validarAtual(novo, antes, reais);
if (erros.length) falhar(erros);
if (conferir) { console.log(`Dados válidos: ${times.length} times, ${times.length * 5} jogadores, data ${novo.data}.`); process.exit(0); }

const semSetas = (a: Atual | null) => a && JSON.stringify({ ...a, times: a.times.map((t) => ({ ...t, subiu: 0 })) });
if (semSetas(antes) === semSetas(novo)) { console.log('Nada mudou desde a última publicação.'); process.exit(0); }
writeFileSync(`${D}/atual.json`, JSON.stringify(novo) + '\n');
writeFileSync('src/dados/apelidos.json', JSON.stringify(apelidos, null, 1) + '\n');
mkdirSync(`${D}/historico`, { recursive: true });
writeFileSync(`${D}/historico/${novo.data}.json`, JSON.stringify({ data: novo.data, times: Object.fromEntries(times.map((t) => [t.id, [t.posicao, t.pontos]])), ratings: Object.fromEntries(times.flatMap((t) => t.jogadores.map((j) => [j.id, j.rating]))) }) + '\n');
for (const velho of readdirSync(`${D}/historico`).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().slice(0, -30)) rmSync(`${D}/historico/${velho}`);
appendFileSync('data-log.md', `- ${new Date().toISOString().slice(0, 16)} publicado: dados de ${novo.data}, ${times.length} times\n`);
console.log(`Publicado: ${times.length} times, data ${novo.data}.`);
