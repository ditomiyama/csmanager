import { agora, dinheiro, folha, geral, inventar, lancar, lim, noticia, posicaoDe, ranking, salarioJusto, sorte, valorDe } from './mundo';
import type { Carreira, Pessoa } from './tipos';

export const MAX_ELENCO = 8;
export const janelaAberta = (c: Carreira) => c.semana <= 4 || (c.semana >= 13 && c.semana <= 17);
export const proximaJanela = (c: Carreira) => (c.semana < 13 ? 'semana 13' : 'começo da próxima temporada');
/** Muda de clube e mexe no entrosamento de quem recebe e de quem perde. */
export function mover(c: Carreira, p: Pessoa, para: string | null): void {
  if (p.clube) { const k = c.clubes[p.clube]!, era = k.elenco.indexOf(p.id); k.elenco = k.elenco.filter((x) => x !== p.id); if (era < 5) k.entrosamento = lim(k.entrosamento - 9, 20, 100); }
  p.clube = para;
  if (para) { const k = c.clubes[para]!; k.elenco.push(p.id); if (k.elenco.length <= 5) k.entrosamento = lim(k.entrosamento - 6, 20, 100); }
}
/** Todo time do computador entra em quadra com cinco. */
export function completar(c: Carreira, id: string): void {
  const k = c.clubes[id]!;
  while (k.elenco.length < 5) {
    const tem = new Set(k.elenco.map((x) => c.pessoas[x]!.funcao)), falta = (['igl', 'awp', 'entry', 'suporte', 'lurker', 'ancora'] as const).find((f) => !tem.has(f))!;
    const nivel = k.elenco.length ? k.elenco.reduce((s, x) => s + geral(c.pessoas[x]!), 0) / k.elenco.length : 45;
    const livres = Object.values(c.pessoas).filter((p) => !p.clube && !c.prospectos.includes(p.id) && p.salario < k.patrocinio * 0.3);
    let p = livres.sort((a, b) => geral(b) + (b.funcao === falta ? 12 : 0) - geral(a) - (a.funcao === falta ? 12 : 0))[0];
    if (!p || geral(p) < nivel - 16) { p = inventar(c, lim(nivel - 6, 34, 78), falta, 18 + Math.floor(sorte(c).num() * 5)); c.pessoas[p.id] = p; }
    p.contrato = c.temporada + 1; mover(c, p, id);
  }
}

export interface Oferta { tipo: 'compra' | 'emprestimo'; valor: number; salario: number; temporadas: number }
export interface Resposta { tipo: 'aceita' | 'contra' | 'recusa'; texto: string; oferta?: Oferta }
export function pedido(c: Carreira, p: Pessoa, tipo: Oferta['tipo'] = 'compra'): Oferta {
  const k = p.clube ? c.clubes[p.clube]! : null, titular = k ? k.elenco.indexOf(p.id) < 5 : false, minha = posicaoDe(c, c.meu), dele = k ? posicaoDe(c, k.id) : 40;
  // Descer no ranking custa caro; jogador livre só negocia salário.
  const salario = Math.round((Math.max(salarioJusto(p), p.salario) * lim(1 + (minha - dele) * 0.012, 0.95, 1.5)) / 50) * 50;
  const valor = !k ? 0 : Math.round((valorDe(c, p) * (titular ? 1.25 : 0.9) * (tipo === 'emprestimo' ? 0.16 : 1)) / 1000) * 1000;
  return { tipo, valor, salario, temporadas: tipo === 'emprestimo' ? 1 : 2 };
}
/** Ninguém bom desce mais de 18 posições no ranking. */
export const naoDesce = (c: Carreira, p: Pessoa) => p.clube !== null && posicaoDe(c, c.meu) - posicaoDe(c, p.clube) > 18 && geral(p) > 62;
/** Motivo pelo qual a negociação nem começa, ou null. */
export function impede(c: Carreira, p: Pessoa, tipo: Oferta['tipo'] = 'compra'): string | null {
  const eu = c.clubes[c.meu]!;
  if (p.clube === c.meu) return 'Já joga no seu time.';
  if (!janelaAberta(c)) return `Janela fechada até a ${proximaJanela(c)}.`;
  if (eu.elenco.length >= MAX_ELENCO) return `Elenco cheio (${MAX_ELENCO}). Dispense ou venda alguém antes.`;
  if ((c.esfriou[p.id] ?? 0) > agora(c)) return `As conversas esfriaram. Tente de novo daqui a ${c.esfriou[p.id]! - agora(c)} semanas.`;
  if (p.emprestimo) return 'Está emprestado.';
  if (naoDesce(c, p)) return 'Não aceita ir para um time tão abaixo no ranking.';
  if (tipo === 'emprestimo' && (!p.clube || c.clubes[p.clube]!.elenco.indexOf(p.id) < 5 && p.idade > 21)) return 'O clube não empresta esse jogador.';
  return null;
}
export function negociar(c: Carreira, p: Pessoa, o: Oferta, rodada: number): Resposta {
  const nao = impede(c, p, o.tipo);
  if (nao) return { tipo: 'recusa', texto: nao };
  if (o.valor > c.clubes[c.meu]!.caixa) return { tipo: 'recusa', texto: 'Não há dinheiro em caixa para essa proposta.' };
  const q = pedido(c, p, o.tipo), humor = 0.9 + sorteFixa(c, p) * 0.08, fe = q.valor ? o.valor / (q.valor * humor) : 1, fs = o.salario / (q.salario * humor);
  if (fe >= 1 && fs >= 1) return { tipo: 'aceita', texto: `${p.nick} fechou por ${dinheiro(o.valor)} e ${dinheiro(o.salario)} por semana.`, oferta: o };
  if (fe < 0.55 || fs < 0.6 || rodada >= 3) { c.esfriou[p.id] = agora(c) + 4; return { tipo: 'recusa', texto: rodada >= 3 ? 'Cansaram de conversar e encerraram.' : 'Acharam a proposta ofensiva e encerraram a conversa.' }; }
  // Contraproposta: cede um pouco a cada rodada.
  const cede = 1 - rodada * 0.03, valor = Math.max(o.valor, Math.round((q.valor * cede) / 1000) * 1000), salario = Math.max(o.salario, Math.round((q.salario * cede) / 50) * 50);
  return { tipo: 'contra', texto: fe < 1 && fs < 1 ? 'Clube e jogador querem mais.' : fe < 1 ? 'O clube quer mais.' : 'O jogador quer mais salário.', oferta: { ...o, valor, salario } };
}
/** Humor de cada um, fixo durante a semana: insistir na mesma proposta não muda a resposta. */
const sorteFixa = (c: Carreira, p: Pessoa) => ((Math.imul(agora(c) + 7, 2654435761) ^ [...p.id].reduce((s, x) => Math.imul(s, 31) + x.charCodeAt(0), 7)) >>> 0) / 4294967296;

export function contratar(c: Carreira, p: Pessoa, o: Oferta): void {
  const dono = p.clube;
  if (o.valor) lancar(c, `${o.tipo === 'emprestimo' ? 'Empréstimo' : 'Compra'}: ${p.nick}`, -o.valor);
  if (dono) c.clubes[dono]!.caixa += o.valor;
  if (o.tipo === 'emprestimo') p.emprestimo = { dono: dono!, volta: c.temporada * 26 + (c.semana < 13 ? 13 : 27), salario: p.salario, contrato: p.contrato };
  mover(c, p, c.meu);
  p.salario = o.salario; p.contrato = o.tipo === 'emprestimo' ? c.temporada : c.temporada + o.temporadas - 1; p.moral = lim(p.moral + 12, 0, 100);
  if (dono) completar(c, dono);
  noticia(c, 'mercado', `${p.nick} chega ao ${c.clubes[c.meu]!.nome}${dono ? `, vindo do ${c.clubes[dono]!.nome}` : ', sem clube até aqui'}${o.tipo === 'emprestimo' ? ', por empréstimo' : ''}.`);
}
export function renovar(c: Carreira, p: Pessoa, salario: number, temporadas: number): Resposta {
  const quer = Math.round((salarioJusto(p) * (1.02 + Math.max(0, 50 - p.moral) * 0.006)) / 50) * 50;
  if (salario < quer * 0.96) return { tipo: 'contra', texto: `${p.nick} quer pelo menos ${dinheiro(quer)} por semana.`, oferta: { tipo: 'compra', valor: 0, salario: quer, temporadas } };
  p.salario = salario; p.contrato = c.temporada + temporadas; p.moral = lim(p.moral + 8, 0, 100);
  noticia(c, 'mercado', `${p.nick} renova com o ${c.clubes[c.meu]!.nome} até a temporada ${p.contrato}.`);
  return { tipo: 'aceita', texto: `Renovado até a temporada ${p.contrato}.` };
}
export function dispensar(c: Carreira, p: Pessoa): string | null {
  if (c.clubes[c.meu]!.elenco.length <= 5) return 'Você precisa de pelo menos 5 jogadores.';
  if (p.emprestimo) { devolver(c, p); return null; }
  const custo = p.salario * 4;
  lancar(c, `Rescisão: ${p.nick}`, -custo); mover(c, p, null);
  noticia(c, 'mercado', `${p.nick} deixa o ${c.clubes[c.meu]!.nome}. Rescisão de ${dinheiro(custo)}.`);
  return null;
}
export function devolver(c: Carreira, p: Pessoa): void {
  const e = p.emprestimo!; delete p.emprestimo; const era = p.clube!;
  mover(c, p, e.dono); p.salario = e.salario; p.contrato = Math.max(e.contrato, c.temporada);
  if (era === c.meu || e.dono === c.meu) noticia(c, 'mercado', `Fim do empréstimo: ${p.nick} volta ao ${c.clubes[e.dono]!.nome}.`);
  if (era !== c.meu) completar(c, era);
}

// ---------- propostas que chegam ----------
export function gerarPropostas(c: Carreira): void {
  c.propostas = c.propostas.filter((p) => p.ate >= agora(c) && c.pessoas[p.pessoa]?.clube === c.meu);
  const eu = c.clubes[c.meu]!, r = sorte(c);
  if (!janelaAberta(c) || c.propostas.length >= 3 || !r.chance(0.35)) return;
  const alvo = c.pessoas[eu.elenco[Math.floor(r.num() * eu.elenco.length)]!]!;
  if (alvo.emprestimo || c.propostas.some((p) => p.pessoa === alvo.id)) return;
  const valor = Math.round((valorDe(c, alvo) * r.entre(0.8, 1.35)) / 1000) * 1000;
  const quem = Object.values(c.clubes).filter((k) => k.id !== c.meu && k.caixa > valor * 1.3 && Math.abs(k.elenco.reduce((s, x) => s + geral(c.pessoas[x]!), 0) / k.elenco.length - geral(alvo)) < 14);
  if (!quem.length) return;
  const de = quem[Math.floor(r.num() * quem.length)]!;
  c.propostas.push({ id: c.proximoId++, pessoa: alvo.id, de: de.id, valor, ate: agora(c) + 2 });
  noticia(c, 'mercado', `${de.nome} oferece ${dinheiro(valor)} por ${alvo.nick}.`);
}
export function responder(c: Carreira, id: number, acao: 'aceitar' | 'recusar' | 'pedir'): string {
  const o = c.propostas.find((x) => x.id === id);
  if (!o) return 'A proposta expirou.';
  const p = c.pessoas[o.pessoa]!, de = c.clubes[o.de]!;
  const tirar = () => { c.propostas = c.propostas.filter((x) => x.id !== id); };
  if (acao === 'recusar') { tirar(); return `Proposta por ${p.nick} recusada.`; }
  if (acao === 'pedir') {
    const novo = Math.round((o.valor * 1.2) / 1000) * 1000;
    if (de.caixa > novo * 1.2 && novo <= valorDe(c, p) * 1.5 && sorte(c).chance(0.55)) { o.valor = novo; return `${de.nome} subiu para ${dinheiro(novo)}.`; }
    tirar(); return `${de.nome} não quis pagar mais e desistiu.`;
  }
  if (c.clubes[c.meu]!.elenco.length <= 5) return 'Contrate um substituto antes: você ficaria com menos de 5.';
  tirar(); vender(c, p, o.de, o.valor);
  return `${p.nick} vendido ao ${de.nome} por ${dinheiro(o.valor)}.`;
}
function vender(c: Carreira, p: Pessoa, para: string, valor: number): void {
  const k = c.clubes[para]!;
  lancar(c, `Venda: ${p.nick}`, valor); k.caixa -= valor;
  mover(c, p, para); entrarNoTime(c, para, p); p.contrato = c.temporada + 2; p.salario = salarioJusto(p);
  if (valor > (c.recordes.maiorVenda?.valor ?? 0)) c.recordes.maiorVenda = { nick: p.nick, valor };
  noticia(c, 'mercado', `${p.nick} é vendido ao ${k.nome} por ${dinheiro(valor)}.`);
}
/** Time do computador recebeu alguém: o pior da mesma função (ou o pior) sai. */
function entrarNoTime(c: Carreira, id: string, novo: Pessoa): void {
  const k = c.clubes[id]!;
  if (k.elenco.length <= 5) return;
  const outros = k.elenco.filter((x) => x !== novo.id).map((x) => c.pessoas[x]!).filter((x) => !x.emprestimo);
  const sai = outros.sort((a, b) => geral(a) - (a.funcao === novo.funcao ? 15 : 0) - geral(b) + (b.funcao === novo.funcao ? 15 : 0))[0];
  if (sai) mover(c, sai, null);
}
/** Jogador bom não fica sem clube: o time mais bem colocado que ganha com ele e pode pagar assina. */
export function disputarLivres(c: Carreira, maximo: number): void {
  const livres = Object.values(c.pessoas).filter((p) => !p.clube && !c.prospectos.includes(p.id) && geral(p) > 60).sort((a, b) => geral(b) - geral(a)).slice(0, maximo);
  for (const p of livres) for (const k of ranking(c)) {
    if (k.id === c.meu) continue;
    const troca = k.elenco.map((x) => c.pessoas[x]!).filter((x) => x.funcao === p.funcao && !x.emprestimo).sort((a, b) => geral(a) - geral(b))[0], salario = salarioJusto(p);
    if (!troca || geral(troca) > geral(p) - 3 || folha(c, k.id) - troca.salario + salario > k.patrocinio * 0.9) continue;
    mover(c, troca, null); mover(c, p, k.id); p.salario = salario; p.contrato = c.temporada + 2;
    noticia(c, 'mercado', `${k.nome} contrata ${p.nick}, que estava sem clube, e libera ${troca.nick}.`);
    break;
  }
}
/** Os outros também contratam: compram de quem está abaixo. */
export function mercadoRival(c: Carreira): void {
  if (!janelaAberta(c)) return;
  const r = sorte(c), ks = Object.values(c.clubes).filter((k) => k.id !== c.meu), k = ks[Math.floor(r.num() * ks.length)]!;
  if (!r.chance(0.6)) return;
  const pior = k.elenco.map((x) => c.pessoas[x]!).sort((a, b) => geral(a) - geral(b))[0]!;
  const cand = Object.values(c.pessoas).filter((p) => p.clube !== c.meu && p.clube !== k.id && !p.emprestimo && !c.prospectos.includes(p.id) && p.funcao === pior.funcao && geral(p) > geral(pior) + 3 && (!p.clube || posicaoDe(c, p.clube) > posicaoDe(c, k.id)) && valorDe(c, p) < k.caixa * 0.45 && salarioJusto(p) - pior.salario < k.patrocinio * 0.12);
  const p = cand.sort((a, b) => geral(b) - geral(a))[Math.floor(r.num() * Math.min(3, cand.length))];
  if (!p) return;
  const de = p.clube, valor = de ? valorDe(c, p) : 0;
  k.caixa -= valor; if (de) c.clubes[de]!.caixa += valor;
  mover(c, p, k.id); entrarNoTime(c, k.id, p); p.salario = salarioJusto(p); p.contrato = c.temporada + 2;
  if (de) completar(c, de); completar(c, k.id);
  noticia(c, 'mercado', `${k.nome} contrata ${p.nick}${de ? ` do ${c.clubes[de]!.nome} por ${dinheiro(valor)}` : ', que estava sem clube'}.`);
}
