import { hash, type Atual } from '../dados/formato';
import { Rng } from '../motor/rng';
import type { Atributos, Funcao } from '../motor/tipos';
import type { Carreira, Clube, Noticia, Pessoa } from './tipos';
import { dominio, MEDIO } from './veto';

export const ATRIBS: (keyof Atributos)[] = ['mira', 'reflexo', 'entrada', 'awp', 'utilitario', 'clutch', 'posicionamento', 'disciplina', 'comunicacao', 'lideranca', 'consistencia'];
export const lim = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const geral = (j: { atrib: Atributos; funcao: Funcao }) => (j.atrib.mira * 2 + j.atrib.reflexo + (j.funcao === 'awp' ? j.atrib.awp : j.atrib.entrada) + j.atrib.posicionamento + j.atrib.utilitario) / 6;
export const dinheiro = (v: number) => `${v < 0 ? '-' : ''}$${Math.abs(Math.round(v)).toLocaleString('pt-BR')}`;
/** Sorteio com semente, novo a cada uso: o mesmo save sempre segue igual. */
export const sorte = (c: Carreira) => new Rng(Math.imul(c.semente ^ (++c.passoRng), 0x9e3779b1) ^ c.passoRng);
export const agora = (c: Carreira) => c.temporada * 26 + c.semana;
export const noticia = (c: Carreira, tipo: Noticia['tipo'], texto: string) => { c.noticias.unshift({ temporada: c.temporada, semana: c.semana, tipo, texto }); c.noticias.length = Math.min(c.noticias.length, 80); };
export const lancar = (c: Carreira, texto: string, valor: number) => { c.clubes[c.meu]!.caixa += valor; c.extrato.unshift({ semana: agora(c), texto, valor }); c.extrato.length = Math.min(c.extrato.length, 60); };

/** Salário por semana que alguém deste nível espera. */
export const salarioJusto = (p: Pessoa) => Math.round((900 * Math.exp((geral(p) - 50) / 16)) / 50) * 50;
/** Quanto vale tirar o jogador do clube agora. */
export function valorDe(c: Carreira, p: Pessoa): number {
  const idade = p.idade <= 20 ? 1.5 : p.idade <= 24 ? 1.2 : p.idade <= 28 ? 1 : p.idade <= 31 ? 0.65 : 0.4;
  const futuro = 1 + Math.max(0, p.potencial - geral(p)) * 0.02, resta = lim(p.contrato - c.temporada + 0.5, 0.3, 2.5);
  return Math.round((salarioJusto(p) * 26 * idade * futuro * (0.5 + resta * 0.35)) / 1000) * 1000;
}
export const patrocinioPor = (posicao: number) => Math.round((60000 * Math.exp(-(posicao - 1) / 13) + 7500) / 100) * 100;
export const ranking = (c: Carreira) => Object.values(c.clubes).sort((a, b) => b.pontos - a.pontos || (a.id < b.id ? -1 : 1));
export const posicaoDe = (c: Carreira, id: string) => ranking(c).findIndex((x) => x.id === id) + 1;

/** Quanto cada ponto de domínio do mapa mexe nos atributos. */
export const PESO_MAPA = 0.0026;
/** Atributos com cansaço, moral e entrosamento do momento e, se houver mapa, o domínio dele. */
export function emForma(p: Pessoa, k: Clube, mapa?: string): Atributos {
  const f = 1 - p.cansaco * 0.0012 + (p.moral - 50) * 0.0006, u = 1 + (k.entrosamento - 60) * 0.0012, a = { ...p.atrib };
  for (const x of ['mira', 'reflexo', 'entrada', 'awp', 'clutch', 'consistencia'] as const) a[x] = lim(a[x] * f, 1, 99);
  for (const x of ['comunicacao', 'utilitario', 'posicionamento', 'disciplina'] as const) a[x] = lim(a[x] * u, 1, 99);
  if (mapa) { const m = 1 + (dominio(k, mapa) - MEDIO) * PESO_MAPA; for (const x of ATRIBS) a[x] = lim(a[x] * m, 1, 99); }
  return a;
}
export const titulares = (c: Carreira, id: string) => c.clubes[id]!.elenco.slice(0, 5).map((x) => c.pessoas[x]!);
export function forca(c: Carreira, id: string): number {
  const k = c.clubes[id]!;
  return titulares(c, id).reduce((s, p) => s + geral({ atrib: emForma(p, k), funcao: p.funcao }), 0) / 5;
}

// ---------- jogadores inventados ----------
const INI = ['ka', 'zu', 'mi', 'ro', 'ti', 'le', 'vo', 'xa', 'bru', 'de', 'ni', 'fy', 'gua', 'sa', 'jo', 'pi', 'tor', 'lu', 'vi', 'ne'], FIM = ['ko', 'rex', 'nim', 'zin', 'ga', 'dro', 'lha', 'tuk', 'bel', 'vax', 'ron', 'mel', 'pou', 'dez', 'xo', 'ril', 'gus', 'nta'];
const FUNCOES: Funcao[] = ['entry', 'awp', 'lurker', 'suporte', 'igl', 'ancora'];
export function inventar(c: Carreira, nivel: number, funcao?: Funcao, idade?: number): Pessoa {
  const r = sorte(c), um = <T,>(v: T[]) => v[Math.floor(r.num() * v.length)]!;
  let nick = um(INI) + um(FIM);
  const usados = new Set(Object.values(c.pessoas).map((p) => p.nick.toLowerCase()));
  for (let i = 0; usados.has(nick) && i < 40; i++) nick = um(INI) + um(INI) + um(FIM);
  if (usados.has(nick)) nick += c.proximoId;
  const F = funcao ?? um(FUNCOES), id = `x${c.proximoId++}`, anos = idade ?? 16 + Math.floor(r.num() * 4);
  const at = Object.fromEntries(ATRIBS.map((k) => [k, Math.round(lim(nivel + r.normal() * 6, 12, 95))])) as unknown as Atributos;
  if (F !== 'awp') at.awp = Math.round(lim(nivel * 0.5 + r.normal() * 5, 8, 80)); else at.awp = Math.min(97, at.awp + 6);
  if (F === 'igl') at.lideranca = Math.min(95, at.lideranca + 18); else at.lideranca = Math.round(at.lideranca * 0.6);
  const p: Pessoa = { id, nick, funcao: F, atrib: at, idade: anos, potencial: 0, salario: 0, contrato: c.temporada + 1, cansaco: 0, moral: 60, clube: null, hist: [] };
  p.potencial = Math.round(lim(geral(p) + Math.max(0, 24 - anos) * r.entre(1, 5), 30, 97));
  p.salario = salarioJusto(p);
  return p;
}

// ---------- início ----------
export interface NovoClube { nome: string; cores: [string, string] }
export function criarCarreira(atual: Atual, escolha: string | NovoClube, modo: Carreira['modo'], semente: number, hoje: string): Carreira {
  const c: Carreira = {
    versao: 1, semente, passoRng: 0, criadaEm: hoje, modo, dadosDe: atual.data, temporada: 1, semana: 1, passo: 0, meu: '', clubes: {}, pessoas: {}, eventos: [], serie: null,
    treino: 'tatica', diretoria: { confianca: 60, metaPosicao: 20, demitido: false }, estrutura: { treino: 1, base: 1, olheiros: 1 }, prospectos: [], noticias: [], propostas: [], convites: [], proximoId: 1,
    esfriou: {}, trofeus: [], campeoes: [], extrato: [], recordes: { melhorPosicao: 99 }, resumoTemporada: [], placarTemporada: [0, 0],
  };
  for (const t of atual.times) {
    c.clubes[t.id] = { id: t.id, nome: t.nome, cores: t.cores, brasil: t.brasil, pontos: t.pontos, caixa: 0, patrocinio: 0, elenco: t.jogadores.map((j) => j.id), entrosamento: 72, moral: 55, divisao: 2, titulos: 0 };
    for (const j of t.jogadores) {
      const h = hash(j.id + 'idade'), p: Pessoa = { id: j.id, nick: j.nick, funcao: j.funcao, atrib: { ...j.atrib }, base: { ...j.atrib }, idade: 18 + (h % 8) + ((h >>> 8) % 7), potencial: 0, salario: 0, contrato: 1 + ((h >>> 16) % 3), cansaco: 0, moral: 60, clube: t.id, hist: [] };
      p.potencial = Math.round(lim(geral(p) + Math.max(0, 25 - p.idade) * (0.6 + ((h >>> 20) % 10) / 6), 30, 98));
      p.salario = salarioJusto(p); c.pessoas[p.id] = p;
    }
  }
  if (typeof escolha === 'string') c.meu = escolha;
  else {
    c.meu = 'meu-clube';
    const k: Clube = { id: c.meu, nome: escolha.nome, cores: escolha.cores, brasil: true, pontos: Math.min(...atual.times.map((t) => t.pontos)) - 25, caixa: 0, patrocinio: 0, elenco: [], entrosamento: 50, moral: 60, divisao: 2, titulos: 0 };
    c.clubes[k.id] = k;
    for (const f of ['entry', 'awp', 'lurker', 'suporte', 'igl'] as Funcao[]) { const p = inventar(c, 44, f, 18 + k.elenco.length); p.clube = k.id; p.contrato = 2; c.pessoas[p.id] = p; k.elenco.push(p.id); }
  }
  ranking(c).forEach((k, i) => { k.divisao = i < 12 ? 0 : i < 24 ? 1 : 2; k.patrocinio = Math.max(patrocinioPor(i + 1), Math.round(folha(c, k.id) * 0.97)); k.caixa = k.patrocinio * 8; });
  // Livres no mercado: jogadores inventados, para nunca faltar opção barata.
  for (let i = 0; i < 24; i++) { const p = inventar(c, 34 + (i % 8) * 4, FUNCOES[i % 6], 17 + (i % 9)); c.pessoas[p.id] = p; }
  novaMeta(c);
  noticia(c, 'clube', `Você assume o ${c.clubes[c.meu]!.nome}. Meta da diretoria: terminar a temporada até o ${c.diretoria.metaPosicao}º lugar do ranking.`);
  return c;
}
export const folha = (c: Carreira, id: string) => c.clubes[id]!.elenco.reduce((s, x) => s + c.pessoas[x]!.salario, 0);
export function novaMeta(c: Carreira): void {
  const p = posicaoDe(c, c.meu);
  c.diretoria.metaPosicao = p <= 3 ? 4 : p <= 10 ? p + 2 : Math.max(10, p - 1);
}

/** Mundo vivo: aplica só a mudança dos dados do dia; evolução e transferências da carreira continuam valendo. */
export function atualizarMundo(c: Carreira, atual: Atual): number {
  if (c.modo !== 'vivo' || c.serie || atual.data <= c.dadosDe) return 0;
  let n = 0;
  for (const t of atual.times) for (const j of t.jogadores) {
    const p = c.pessoas[j.id];
    if (!p?.base) continue;
    let mudou = false;
    for (const k of ATRIBS) { const d = j.atrib[k] - p.base[k]; if (d) { p.atrib[k] = lim(p.atrib[k] + d, 1, 99); mudou = true; } }
    p.base = { ...j.atrib };
    if (mudou) n++;
  }
  c.dadosDe = atual.data;
  if (n) noticia(c, 'mundo', `Dados do dia aplicados: ${n} jogadores mudaram de forma.`);
  return n;
}
