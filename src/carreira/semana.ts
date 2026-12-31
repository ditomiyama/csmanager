import { novaPartida, rating, type EstadoPartida, type TimePartida } from '../motor/partida';
import type { Lado } from '../motor/tipos';
import { completar, devolver, disputarLivres, gerarPropostas, janelaAberta, mercadoRival, mover } from './mercado';
import { ATRIBS, agora, dinheiro, emForma, folha, forca, geral, inventar, lancar, lim, noticia, novaMeta, patrocinioPor, posicaoDe, ranking, salarioJusto, sorte, titulares } from './mundo';
import { abrirRodada, classificacao, criarEvento, fecharRodada, mapaRapido, serieRapida, topo } from './torneios';
import { esquecer, praticar } from './veto';
import { SEMANAS, type Carreira, type Evento, type Jogo, type Pessoa, type Treino } from './tipos';

export const DIVISOES = ['Liga Farol', 'Liga Maré', 'Liga Cais'] as const;
type Semana = { nome: string; tipo: 'liga' | 'suico' | 'mata' | 'vaga' | 'copa' | 'livre'; eventos?: string };
/** As 26 semanas. Dois semestres, cada um com liga, um torneio, a vaga e o mundial. */
export const CALENDARIO: Semana[] = [
  ...Array.from({ length: 3 }, (): Semana => ({ nome: 'Liga', tipo: 'liga' })),
  { nome: 'Copa Sextante, fase suíça', tipo: 'suico', eventos: 'T1' }, { nome: 'Copa Sextante, mata-mata', tipo: 'mata', eventos: 'T1' },
  ...Array.from({ length: 3 }, (): Semana => ({ nome: 'Liga', tipo: 'liga' })),
  { nome: 'Vaga para o Mundial de Outono', tipo: 'vaga', eventos: 'V1' }, { nome: 'Copa do Cais', tipo: 'copa', eventos: 'C1' },
  { nome: 'Mundial de Outono, fase suíça', tipo: 'suico', eventos: 'M1' }, { nome: 'Mundial de Outono, mata-mata', tipo: 'mata', eventos: 'M1' }, { nome: 'Férias', tipo: 'livre' },
  ...Array.from({ length: 3 }, (): Semana => ({ nome: 'Liga', tipo: 'liga' })),
  { nome: 'Copa Almirante, fase suíça', tipo: 'suico', eventos: 'T2' }, { nome: 'Copa Almirante, mata-mata', tipo: 'mata', eventos: 'T2' },
  ...Array.from({ length: 2 }, (): Semana => ({ nome: 'Liga', tipo: 'liga' })),
  { nome: 'Vaga para o Mundial de Verão', tipo: 'vaga', eventos: 'V2' }, { nome: 'Copa do Cais', tipo: 'copa', eventos: 'C2' },
  { nome: 'Mundial de Verão, fase suíça', tipo: 'suico', eventos: 'M2' }, { nome: 'Mundial de Verão, mata-mata', tipo: 'mata', eventos: 'M2' }, { nome: 'Semana livre', tipo: 'livre' }, { nome: 'Encerramento', tipo: 'livre' },
];
const rodadas = (s: Semana) => ({ liga: 1, suico: 5, mata: 3, vaga: 2, copa: 4, livre: 0 })[s.tipo];
/** Não há mais jogo nesta semana: avançar só vira a página. */
export const semanaJogada = (c: Carreira) => { const n = rodadas(CALENDARIO[c.semana - 1]!); return n > 0 && c.passo >= n; };
const acha = (c: Carreira, id: string) => c.eventos.find((e) => e.id === id);

/** Cria os eventos que começam nesta semana, com os convites do ranking do momento. */
function preparar(c: Carreira): Evento[] {
  const s = CALENDARIO[c.semana - 1]!, v = s.eventos;
  if (s.tipo === 'liga') {
    if (!acha(c, 'L0')) for (const d of [0, 1, 2] as const) c.eventos.push(criarEvento(`L${d}`, DIVISOES[d], 'liga', 3, [500000, 220000, 90000][d]!, sorte(c).embaralhar(ranking(c).filter((k) => k.divisao === d).map((k) => k.id))));
    return ['L0', 'L1', 'L2'].map((x) => acha(c, x)!);
  }
  if (!v) return [];
  const nova = (id: string, nome: string, tipo: Evento['tipo'], nivel: Evento['nivel'], premio: number, ids: () => string[]) => { if (!acha(c, id)) c.eventos.push(criarEvento(id, nome, tipo, nivel, premio, ids())); return acha(c, id)!; };
  if (v[0] === 'C') return [nova(v, 'Copa do Cais', 'mata', 3, 120000, () => { const n = ranking(c).length; return topo(c, n - 16, n); })];
  if (v[0] === 'T') return [nova(v, v === 'T1' ? 'Copa Sextante' : 'Copa Almirante', 'suico', 2, 600000, () => topo(c, 0, 16)), nova(`${v}b`, v === 'T1' ? 'Torneio Bússola' : 'Torneio Âncora', 'suico', 3, 150000, () => topo(c, 16, 32))];
  const ano = v === 'V1' || v === 'M1' ? 'Outono' : 'Verão', n = v[1]!;
  if (v[0] === 'V') return [nova(v, `Vaga para o Mundial de ${ano}`, 'mata', 4, 60000, () => topo(c, 12, 28))];
  return [nova(v, `Mundial de ${ano}`, 'suico', 1, 1500000, () => { const vaga = acha(c, `V${n}`)!.chave; return [...ranking(c).map((k) => k.id).filter((x) => !vaga.includes(x)).slice(0, 12), ...vaga]; })];
}
export const jogosDe = (c: Carreira, id: string) => c.eventos.flatMap((e) => e.jogos.filter((j) => j.a === id || j.b === id).map((j) => ({ e, j })));

/** Avança até o próximo jogo do jogador ou até o fim da semana. */
export function avancar(c: Carreira): 'jogo' | 'semana' {
  if (c.diretoria.demitido) return 'semana';
  if (c.serie) return 'jogo';
  const s = CALENDARIO[c.semana - 1]!;
  while (c.passo < rodadas(s)) {
    const evs = preparar(c).filter((e) => e.fase !== 'fim');
    for (const e of evs) {
      abrirRodada(e);
      for (const j of e.jogos) {
        if (j.a === c.meu || j.b === c.meu) c.serie = { evento: e.id, rival: j.a === c.meu ? j.b : j.a, md: j.md, mapas: [0, 0], placares: [], partida: null };
        else { serieRapida(c, j); registrarRapido(c, j); }
      }
    }
    if (c.serie) return 'jogo';
    fecharPasso(c);
  }
  virarSemana(c);
  return 'semana';
}
function fecharPasso(c: Carreira): void {
  for (const e of preparar(c)) { if (e.fase === 'fim' || !e.jogos.length) continue; const fase = e.fase; fecharRodada(c, e); if (fase !== 'liga') premiar(c, e, fase); }
  c.passo++;
}
const receber = (c: Carreira, id: string, texto: string, v: number) => { if (id === c.meu) lancar(c, texto, v); else c.clubes[id]!.caixa += v; };
function premiar(c: Carreira, e: Evento, fase: Evento['fase']): void {
  const cai = e.jogos.map((j) => (j.mapas![0] > j.mapas![1] ? j.b : j.a)), parte = { suico: 0, oitavas: 0.03, quartas: 0.06, semi: 0.11, final: 0.22, liga: 0, fim: 0 }[fase];
  if (parte) for (const id of cai) receber(c, id, `Premiação: ${e.nome}`, e.premio * parte);
  if (e.fase === 'quartas' && fase === 'suico') for (const l of e.tabela) if (l.v < 3) receber(c, l.id, `Participação: ${e.nome}`, e.premio * 0.02);
  if (e.id[0] === 'V' && e.fase === 'semi') { e.campeao = null; e.fase = 'fim'; for (const id of e.chave) receber(c, id, `Vaga garantida: ${e.nome}`, e.premio * 0.2); if (e.chave.includes(c.meu)) { c.diretoria.confianca = lim(c.diretoria.confianca + 8, 0, 100); noticia(c, 'jogo', `${c.clubes[c.meu]!.nome} está no Mundial.`); } }
  if (e.campeao) coroar(c, e.campeao, e.nome, e.premio * 0.36, e.nivel);
}
function coroar(c: Carreira, id: string, nome: string, premio: number, nivel: number): void {
  receber(c, id, `Título: ${nome}`, premio); c.clubes[id]!.titulos++; c.clubes[id]!.pontos += nivel === 1 ? 45 : nivel === 2 ? 25 : 10;
  c.campeoes.unshift({ temporada: c.temporada, nome, clube: id });
  if (id === c.meu) { c.trofeus.unshift({ temporada: c.temporada, nome, clube: id }); c.diretoria.confianca = lim(c.diretoria.confianca + (nivel === 1 ? 35 : 18), 0, 100); for (const p of titulares(c, id)) p.moral = lim(p.moral + 15, 0, 100); }
  noticia(c, 'titulo', `${c.clubes[id]!.nome} é campeão: ${nome}.`);
}

// ---------- jogo do jogador ----------
export function paraMotor(c: Carreira, id: string, cor?: string, mapa?: string): TimePartida {
  const k = c.clubes[id]!;
  return { id, nome: k.nome, cor: cor ?? k.cores[0], jogadores: titulares(c, id).map((p) => ({ id: p.id, nick: p.nick, funcao: p.funcao, atrib: emForma(p, k, mapa) })) };
}
export function abrirMapa(c: Carreira, mapa = 'miragem', lado: Lado | null = null): EstadoPartida {
  const s = c.serie!, r = sorte(c);
  const semente = Math.floor(r.num() * 2 ** 31), faca: Lado = r.chance(0.5) ? 'TR' : 'CT';
  s.partida ??= novaPartida(mapa, paraMotor(c, c.meu, undefined, mapa), paraMotor(c, s.rival, c.clubes[s.rival]!.cores[0] === c.clubes[c.meu]!.cores[0] ? '#ff6b6b' : undefined, mapa), semente, lado ?? faca);
  return s.partida;
}
const linhaHist = (c: Carreira, p: Pessoa) => { let l = p.hist.at(-1); if (!l || l.temporada !== c.temporada || l.clube !== p.clube) { l = { temporada: c.temporada, clube: p.clube ?? '', mapas: 0, kills: 0, mortes: 0, somaRating: 0 }; p.hist.push(l); } return l; };
/** Devolve true quando a série acabou. */
export function concluirMapa(c: Carreira, p: EstadoPartida): boolean {
  const s = c.serie!;
  if (p.vencedor === null) throw new Error('mapa ainda em andamento');
  s.mapas[p.vencedor]++; s.placares.push([p.placar[0], p.placar[1]]); s.partida = null;
  for (const t of p.times) praticar(c.clubes[t.id]!, p.mapa, 0.02);
  for (const t of p.times) for (const j of t.jogadores) {
    const x = c.pessoas[j.id]!, e = p.estat[j.id]!, l = linhaHist(c, x), rt = rating(e);
    l.mapas++; l.kills += e.kills; l.mortes += e.mortes; l.somaRating += rt; x.cansaco = lim(x.cansaco + 5, 0, 100);
    if (t.id === c.meu && rt > (c.recordes.melhorRating?.rating ?? 0)) c.recordes.melhorRating = { nick: x.nick, rating: Math.round(rt * 100) / 100, temporada: c.temporada };
  }
  const dif = p.placar[0] - p.placar[1], [mv, md] = c.recordes.maiorVitoria?.placar.split(' a ').map(Number) ?? [0, 0];
  if (dif > mv! - md!) c.recordes.maiorVitoria = { rival: c.clubes[s.rival]!.nome, placar: `${p.placar[0]} a ${p.placar[1]}`, temporada: c.temporada };
  if (Math.max(...s.mapas) < (s.md + 1) / 2) return false;
  const e = acha(c, s.evento)!, j = e.jogos.find((x) => x.a === c.meu || x.b === c.meu)!, casa = j.a === c.meu, venci = s.mapas[0] > s.mapas[1];
  j.mapas = casa ? [...s.mapas] : [s.mapas[1], s.mapas[0]]; j.placares = s.placares.map(([a, b]) => (casa ? [a, b] : [b, a]));
  const minha = posicaoDe(c, c.meu), dele = posicaoDe(c, s.rival), peso = e.nivel === 1 ? 1.6 : e.nivel === 3 ? 0.8 : 1.1;
  c.diretoria.confianca = lim(c.diretoria.confianca + (venci ? 2.5 + Math.max(0, minha - dele) * 0.15 : -2.5 - Math.max(0, dele - minha) * 0.15) * peso, 0, 100);
  c.placarTemporada[venci ? 0 : 1]++;
  for (const x of titulares(c, c.meu)) x.moral = lim(x.moral + (venci ? 4 : -4), 0, 100);
  const placar = s.md === 1 ? `${s.placares[0]![0]} a ${s.placares[0]![1]}` : `${s.mapas[0]} mapas a ${s.mapas[1]}`;
  noticia(c, 'jogo', `${c.clubes[c.meu]!.nome} ${venci ? 'vence' : 'perde para'} o ${c.clubes[s.rival]!.nome} por ${venci ? placar : placar.replace(/(\d+)( mapas)? a (\d+)/, '$3$2 a $1')}, ${/^(Mundial|Torneio)/.test(e.nome) ? 'pelo' : 'pela'} ${e.nome}.`);
  c.serie = null; fecharPasso(c);
  return true;
}
/** Jogo inteiro pela conta rápida, para testes e para quem quiser pular a série. */
export function pularSerie(c: Carreira): void {
  while (c.serie) {
    const p = structuredClone(abrirMapa(c)), m = mapaRapido(sorte(c), forca(c, c.meu) - forca(c, c.serie.rival));
    p.placar = m; p.vencedor = m[0] > m[1] ? 0 : 1; p.round = m[0] + m[1];
    p.times.forEach((t, i) => estatRapida(c, t.jogadores.map((j) => c.pessoas[j.id]!), m[i]!, m[1 - i]!).forEach((e, k) => { Object.assign(p.estat[t.jogadores[k]!.id]!, e); }));
    concluirMapa(c, p);
  }
}
function estatRapida(c: Carreira, time: Pessoa[], ganhos: number, perdidos: number) {
  const r = sorte(c), n = ganhos + perdidos, media = time.reduce((s, p) => s + geral(p), 0) / 5;
  return time.map((p) => {
    const kpr = lim(0.66 + (ganhos / n - 0.5) * 0.5 + (geral(p) - media) * 0.007 + r.normal() * 0.12, 0.2, 1.4), dpr = lim(0.66 - (ganhos / n - 0.5) * 0.5 - (geral(p) - media) * 0.003 + r.normal() * 0.08, 0.3, 0.95);
    return { kills: Math.round(kpr * n), mortes: Math.round(dpr * n), assists: Math.round(0.15 * n), dano: Math.round(kpr * n * 112), kast: Math.round(lim(0.7 + (0.66 - dpr) * 0.5, 0.4, 0.92) * n), rounds: n };
  });
}
const ZERO = { hs: 0, aberturas: 0, abertasContra: 0, multi: 0 };
function registrarRapido(c: Carreira, j: Jogo): void {
  for (const [a, b] of j.placares!) for (const [id, g, p] of [[j.a, a, b], [j.b, b, a]] as const) {
    const t = titulares(c, id);
    estatRapida(c, t, g, p).forEach((e, k) => { const x = t[k]!, l = linhaHist(c, x); l.mapas++; l.kills += e.kills; l.mortes += e.mortes; l.somaRating += rating({ ...e, ...ZERO }); x.cansaco = lim(x.cansaco + 5, 0, 100); });
  }
}

// ---------- semana ----------
export const EFEITO: Record<Treino, string> = { mira: 'Mira e reflexo sobem. Cansa.', tatica: 'Posição, disciplina e comunicação sobem.', utilitario: 'Utilitário sobe.', entrosamento: 'O time se entende melhor. Bom depois de contratar.', mapa: 'O time domina melhor o mapa escolhido. Sem treino, o ganho some aos poucos.', descanso: 'Recupera o cansaço e melhora o ânimo.' };
const ALVOS: Record<Treino, readonly (typeof ATRIBS)[number][]> = { mira: ['mira', 'reflexo', 'entrada'], tatica: ['posicionamento', 'disciplina', 'comunicacao'], utilitario: ['utilitario'], entrosamento: [], mapa: [], descanso: [] };
function treinar(c: Carreira): void {
  for (const k of Object.values(c.clubes)) {
    const meu = k.id === c.meu, r = sorte(c), cansado = titulares(c, k.id).reduce((s, p) => s + p.cansaco, 0) / 5;
    const t: Treino = meu ? c.treino : cansado > 35 ? 'descanso' : k.entrosamento < 65 ? 'entrosamento' : (['mira', 'tatica', 'utilitario'] as const)[Math.floor(r.num() * 3)]!;
    k.entrosamento = lim(k.entrosamento + (t === 'entrosamento' ? 4 : 1), 20, 100); k.moral = lim(k.moral + (55 - k.moral) * 0.1, 10, 95);
    esquecer(k); if (t === 'mapa' && c.treinoMapa) praticar(k, c.treinoMapa, 0.1);
    for (const id of k.elenco) {
      const p = c.pessoas[id]!, g = geral(p), nivel = meu ? c.estrutura.treino : 2;
      p.cansaco = lim(p.cansaco - (t === 'descanso' ? 26 : t === 'mira' ? 9 : 13), 0, 100);
      p.moral = lim(p.moral + (t === 'descanso' ? 2 : 0) + (55 - p.moral) * 0.04 - (k.elenco.indexOf(id) >= 5 ? 0.8 : 0), 0, 100);
      // Quem está perto do potencial aprende devagar; jovem aprende rápido.
      const folga = lim((p.potencial - g) / 12, 0, 1), chance = (0.1 + nivel * 0.035) * folga * (p.idade < 22 ? 1.8 : p.idade < 27 ? 1 : 0.5) * (p.cansaco > 60 ? 0.4 : 1);
      for (const a of ALVOS[t]) if (r.chance(chance)) p.atrib[a] = Math.min(99, p.atrib[a] + 1);
      if (p.idade < 23 && r.chance(chance * 0.8)) { const a = ATRIBS[Math.floor(r.num() * ATRIBS.length)]!; if (a !== 'awp' || p.funcao === 'awp') p.atrib[a] = Math.min(99, p.atrib[a] + 1); }
      // Veterano perde reflexo e ganha leitura.
      if (p.idade >= 29 && r.chance((p.idade - 27) * 0.022)) { p.atrib.reflexo = Math.max(20, p.atrib.reflexo - 1); if (r.chance(0.6)) p.atrib.mira = Math.max(20, p.atrib.mira - 1); if (r.chance(0.5)) p.atrib.posicionamento = Math.min(96, p.atrib.posicionamento + 1); if (r.chance(0.4)) p.atrib.lideranca = Math.min(96, p.atrib.lideranca + 1); }
    }
  }
}
/** Viagem, hospedagem e comissão técnica crescem com o tamanho do clube. */
export const operacao = (patrocinio: number) => Math.round((patrocinio * 0.2) / 50) * 50;
export const custoEstrutura = (c: Carreira) => (c.estrutura.treino + c.estrutura.base + c.estrutura.olheiros - 3) * 900 + 1500;
export const precoMelhoria = (nivel: number) => 60000 * 2 ** (nivel - 1);
export function melhorar(c: Carreira, q: keyof Carreira['estrutura']): string {
  const n = c.estrutura[q], preco = precoMelhoria(n);
  if (n >= 5) return 'Já está no nível máximo.';
  if (c.clubes[c.meu]!.caixa < preco) return 'Falta dinheiro em caixa.';
  lancar(c, `Melhoria: ${{ treino: 'centro de treino', base: 'base', olheiros: 'olheiros' }[q]}`, -preco); c.estrutura[q]++;
  return `Nível ${n + 1}.`;
}
function virarSemana(c: Carreira): void {
  treinar(c);
  for (const k of Object.values(c.clubes)) {
    const f = folha(c, k.id);
    if (k.id === c.meu) { lancar(c, 'Patrocínio', k.patrocinio); lancar(c, 'Salários', -f); lancar(c, 'Estrutura', -custoEstrutura(c)); lancar(c, 'Viagens e comissão', -operacao(k.patrocinio)); }
    else k.caixa += k.patrocinio - f - 1500 - operacao(k.patrocinio);
  }
  const eu = c.clubes[c.meu]!;
  if (eu.caixa < 0) { c.diretoria.confianca = lim(c.diretoria.confianca - 4, 0, 100); noticia(c, 'clube', `Caixa no vermelho: ${dinheiro(eu.caixa)}. A diretoria cobra vendas ou corte de salários.`); }
  mercadoRival(c); if (janelaAberta(c)) disputarLivres(c, 2); gerarPropostas(c);
  for (const p of Object.values(c.pessoas)) if (p.emprestimo && p.emprestimo.volta <= agora(c) + 1) devolver(c, p);
  garantirCinco(c);
  c.recordes.melhorPosicao = Math.min(c.recordes.melhorPosicao, posicaoDe(c, c.meu));
  if (c.diretoria.confianca <= 6) demitir(c, 'A diretoria perdeu a confiança');
  c.semana++; c.passo = 0;
  if (c.semana > SEMANAS) virarTemporada(c);
}
/** Se faltar gente, sobe alguém da base: o jogo nunca trava por elenco curto. */
function garantirCinco(c: Carreira): void {
  const k = c.clubes[c.meu]!;
  while (k.elenco.length < 5) {
    const id = c.prospectos.shift(), p = id ? c.pessoas[id]! : inventar(c, 42);
    c.pessoas[p.id] = p; p.contrato = c.temporada + 1; mover(c, p, c.meu);
    noticia(c, 'clube', `${p.nick} sobe da base para completar o elenco.`);
  }
}
export function promover(c: Carreira, id: string): string {
  if (c.clubes[c.meu]!.elenco.length >= 8) return 'Elenco cheio (8).';
  const p = c.pessoas[id]!; c.prospectos = c.prospectos.filter((x) => x !== id); p.contrato = c.temporada + 2; mover(c, p, c.meu);
  noticia(c, 'clube', `${p.nick}, ${p.idade} anos, sobe da base.`);
  return `${p.nick} está no elenco.`;
}
function novaSafra(c: Carreira): void {
  for (const id of c.prospectos) delete c.pessoas[id];
  c.prospectos = Array.from({ length: 2 + c.estrutura.base }, () => { const p = inventar(c, 34 + c.estrutura.base * 4 + sorte(c).normal() * 5, undefined, 16 + Math.floor(sorte(c).num() * 3)); p.potencial = Math.round(lim(p.potencial + c.estrutura.base * 2, 30, 97)); c.pessoas[p.id] = p; return p.id; });
}
function demitir(c: Carreira, motivo: string): void {
  c.diretoria.demitido = true; c.serie = null;
  const minha = posicaoDe(c, c.meu), r = sorte(c);
  c.convites = r.embaralhar(ranking(c).filter((k, i) => k.id !== c.meu && i + 1 >= Math.min(minha + 2, 28))).slice(0, 3).map((k) => k.id);
  noticia(c, 'clube', `${motivo}. Você foi demitido do ${c.clubes[c.meu]!.nome}.`);
}
/** Troca de clube depois de demissão ou convite. A história do técnico continua. */
export function assumir(c: Carreira, id: string): void {
  completar(c, c.meu);
  const velho = c.clubes[c.meu]!;
  while (velho.elenco.length > 6) mover(c, c.pessoas[velho.elenco.at(-1)!]!, null);
  for (const x of c.prospectos) delete c.pessoas[x];
  c.meu = id; c.prospectos = []; c.propostas = []; c.convites = []; c.extrato = []; c.serie = null; c.estrutura = { treino: 2, base: 1, olheiros: 1 };
  c.diretoria = { confianca: 58, metaPosicao: 20, demitido: false }; novaMeta(c); novaSafra(c);
  noticia(c, 'clube', `Você assume o ${c.clubes[id]!.nome}. Meta: terminar até o ${c.diretoria.metaPosicao}º lugar.`);
}

function virarTemporada(c: Carreira): void {
  const minha = posicaoDe(c, c.meu), troc = c.trofeus.filter((t) => t.temporada === c.temporada).length;
  for (const d of [0, 1, 2] as const) { const e = acha(c, `L${d}`)!, cl = classificacao(e); coroar(c, cl[0]!.id, e.nome, e.premio * 0.4, d === 0 ? 2 : 3); for (const [i, l] of cl.slice(1, 6).entries()) receber(c, l.id, `${i + 2}º lugar: ${e.nome}`, e.premio * [0.22, 0.14, 0.1, 0.08, 0.06][i]!); }
  // Dois sobem e dois descem em cada divisão.
  const ord = [0, 1, 2].map((d) => classificacao(acha(c, `L${d}`)!).map((l) => l.id));
  for (const d of [0, 1] as const) { for (const id of ord[d]!.slice(-2)) c.clubes[id]!.divisao = (d + 1) as 1 | 2; for (const id of ord[d + 1]!.slice(0, 2)) c.clubes[id]!.divisao = d; }
  c.resumoTemporada.unshift({ temporada: c.temporada, posicao: minha, vitorias: c.placarTemporada[0], derrotas: c.placarTemporada[1], trofeus: troc });
  const meta = c.diretoria.metaPosicao, bateu = minha <= meta;
  c.diretoria.confianca = lim(c.diretoria.confianca + (bateu ? 14 : -Math.min(35, 8 + (minha - meta) * 3)), 0, 100);
  noticia(c, 'clube', `Fim da temporada ${c.temporada}: ${minha}º do ranking, meta era ${meta}º. ${bateu ? 'Diretoria satisfeita.' : 'Meta não cumprida.'}`);
  if (c.diretoria.confianca < 20) demitir(c, 'Temporada abaixo da meta');
  c.temporada++; c.semana = 1; c.passo = 0; c.eventos = []; c.placarTemporada = [0, 0];
  for (const p of Object.values(c.pessoas)) {
    p.idade++; p.cansaco = 0;
    if (p.contrato >= c.temporada) continue;
    const k = p.clube ? c.clubes[p.clube]! : null;
    if (!k) { p.contrato = c.temporada + 1; continue; }
    if (p.clube === c.meu) { mover(c, p, null); p.contrato = c.temporada + 1; noticia(c, 'mercado', `Contrato encerrado: ${p.nick} deixa o clube.`); }
    else if (p.idade < 34 && sorte(c).chance(0.88) && salarioJusto(p) < k.patrocinio * 0.4) { p.contrato = c.temporada + 1 + Math.floor(sorte(c).num() * 2); p.salario = salarioJusto(p); }
    else { mover(c, p, null); p.contrato = c.temporada + 1; }
  }
  // Aposentadoria e limpeza de quem ninguém quer.
  const livres = Object.values(c.pessoas).filter((p) => !p.clube && !c.prospectos.includes(p.id)).sort((a, b) => geral(b) - geral(a));
  livres.forEach((p, i) => { if (p.idade >= 34 || i >= 45) { if (p.base) noticia(c, 'mundo', `${p.nick} encerra a carreira aos ${p.idade} anos (idade estimada).`); delete c.pessoas[p.id]; } });
  for (let i = 0; i < 6; i++) { const p = inventar(c, 40 + i * 4); c.pessoas[p.id] = p; }
  for (const k of ranking(c)) if (k.id !== c.meu) completar(c, k.id);
  garantirCinco(c); novaSafra(c);
  ranking(c).forEach((k, i) => { k.patrocinio = patrocinioPor(i + 1); const sobra = Math.round(Math.max(0, k.caixa - k.patrocinio * 16) * 0.6); if (k.id === c.meu) { if (sobra) { lancar(c, 'Repasse aos donos (60% do que passa de 16 semanas de patrocínio)', -sobra); noticia(c, 'clube', `Os donos retiraram ${dinheiro(sobra)} do caixa que estava parado.`); } } else { k.caixa -= sobra; equilibrar(c, k.id); } });
  disputarLivres(c, 25);
  // O mercado de patrocínio segue o ranking; sem isso, o topo dispararia para sempre.
  const m = ranking(c).reduce((s, k) => s + k.pontos, 0) / Object.keys(c.clubes).length;
  for (const k of Object.values(c.clubes)) k.pontos = m + (k.pontos - m) * 0.93;
  if (!c.diretoria.demitido) { novaMeta(c); noticia(c, 'clube', `Temporada ${c.temporada}. Meta: terminar até o ${c.diretoria.metaPosicao}º lugar. Patrocínio de ${dinheiro(c.clubes[c.meu]!.patrocinio)} por semana.`); if (bateu && minha < 36) convidar(c, minha); }
}
/** Time do computador com folha acima da receita troca o mais caro por alguém que cabe no bolso. */
function equilibrar(c: Carreira, id: string): void {
  const k = c.clubes[id]!;
  for (let i = 0; i < 4 && folha(c, id) > k.patrocinio * 1.05 && k.caixa < k.patrocinio * 10; i++) { const p = k.elenco.map((x) => c.pessoas[x]!).sort((a, b) => b.salario - a.salario)[0]!; mover(c, p, null); completar(c, id); }
}
function convidar(c: Carreira, minha: number): void {
  const r = ranking(c).filter((k) => k.id !== c.meu).slice(Math.max(0, minha - 9), Math.max(1, minha - 2)), g = sorte(c);
  if (!r.length || !g.chance(0.5)) return;
  const k = r[Math.floor(g.num() * r.length)]!; c.convites = [k.id];
  noticia(c, 'clube', `${k.nome} convida você para ser o técnico.`);
}
