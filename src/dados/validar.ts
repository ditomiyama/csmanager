import type { ArquivoHltv, ArquivoValve, Atual } from './formato';
import { chave } from './formato';

const dataOk = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const ratingOk = (r: unknown) => r === null || (typeof r === 'number' && r >= 0.4 && r <= 2);

export function validarHltv(d: ArquivoHltv): string[] {
  const e: string[] = [];
  if (d?.versao !== 1 || !Array.isArray(d.times)) return ['hltv: formato desconhecido'];
  if (!dataOk(d.atualizadoEm) || !dataOk(d.ranking?.data)) e.push('hltv: data inválida');
  if (d.escalaRecente !== 'hltv' && d.escalaRecente !== 'outra') e.push('hltv: escalaRecente inválida');
  for (const t of d.times) {
    if (!t.nome || !(t.pontos >= 0 && t.pontos <= 2500)) e.push(`hltv: pontos inválidos em ${t.nome}`);
    if (t.jogadores?.length !== 5) { e.push(`hltv: ${t.nome} não tem 5 jogadores`); continue; }
    for (const j of t.jogadores) if (!j.nick || !ratingOk(j.carreira) || !ratingOk(j.recente)) e.push(`hltv: rating fora do limite em ${t.nome}/${j.nick}`);
  }
  return e;
}
export function validarValve(d: ArquivoValve): string[] {
  if (d?.versao !== 1 || !dataOk(d.data) || !Array.isArray(d.times)) return ['valve: formato desconhecido'];
  const e: string[] = [];
  if (d.times.length < 60) e.push(`valve: só ${d.times.length} times, esperado 60 ou mais`);
  for (const t of d.times) if (!t.nome || !(t.pontos >= 0 && t.pontos <= 2500)) e.push(`valve: linha inválida (${t.nome})`);
  return e;
}
/** Confere o arquivo final e o compara com o de ontem. Lista vazia = pode publicar. */
export function validarAtual(n: Atual, antes: Atual | null, reais: Set<string>): string[] {
  const e: string[] = [];
  if (n.versao !== 1 || !dataOk(n.data)) return ['atual: formato ou data inválidos'];
  if (n.times.length < 30) e.push(`atual: só ${n.times.length} times`);
  const ids = new Set<string>(), nicks = new Set<string>();
  for (const t of n.times) {
    if (t.jogadores.length !== 5) e.push(`${t.id}: não tem 5 jogadores`);
    if (reais.has(chave(t.nome))) e.push(`${t.id}: nome real apareceria na tela`);
    for (const j of t.jogadores) {
      if (ids.has(j.id)) e.push(`${j.id}: em dois times`);
      if (nicks.has(chave(j.nick))) e.push(`${j.id}: apelido repetido`);
      if (reais.has(chave(j.nick))) e.push(`${j.id}: apelido igual a nome real`);
      ids.add(j.id); nicks.add(chave(j.nick));
      if (!(j.rating >= 0.4 && j.rating <= 2)) e.push(`${j.id}: rating ${j.rating} fora do limite`);
      if (Object.values(j.atrib).some((v) => !Number.isInteger(v) || v < 1 || v > 99)) e.push(`${j.id}: atributo fora de 1 a 99`);
    }
  }
  if (antes) {
    if (n.data < antes.data) e.push(`data voltou de ${antes.data} para ${n.data}`);
    const novos = new Map(n.times.map((t) => [t.id, t]));
    const sumiu = antes.times.filter((t) => !novos.has(t.id));
    if (sumiu.length) e.push(`times que sumiram: ${sumiu.map((t) => t.id).join(', ')}`);
    const rating = new Map(n.times.flatMap((t) => t.jogadores.map((j) => [j.id, j] as const)));
    let trocas = 0;
    for (const t of antes.times) {
      const m = novos.get(t.id);
      if (m && Math.abs(m.pontos - t.pontos) > 400) e.push(`${t.id}: pontos variaram de ${t.pontos} para ${m.pontos}`);
      for (const j of t.jogadores) {
        const k = rating.get(j.id);
        if (!k) trocas++;
        // Trocar estimativa por dado real pode mudar mais; entre medições iguais, não.
        else if (k.ratingDe === j.ratingDe && Math.abs(k.rating - j.rating) > 0.15) e.push(`${j.id}: rating variou de ${j.rating} para ${k.rating}`);
      }
    }
    if (trocas > antes.times.length * 5 * 0.25) e.push(`${trocas} jogadores sumiram de uma vez`);
  }
  return e;
}
