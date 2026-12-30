import type { Quadro } from '../motor/quadro';
import type { Evento, Lado } from '../motor/tipos';

export interface Lance { t: number; texto: string; tipo: 'kill' | 'c4' | 'fim'; lado: Lado }
const ladoDe = (i: number): Lado => (i < 5 ? 'TR' : 'CT');

/** Os momentos que valem rever, em ordem. */
export function lances(ev: Evento[], nicks: string[]): Lance[] {
  const r: Lance[] = [];
  for (const e of ev) {
    if (e.tipo === 'kill') r.push({ t: e.t, tipo: 'kill', lado: ladoDe(e.em) === 'TR' ? 'CT' : 'TR', texto: e.de >= 0 && e.de !== e.em ? `${nicks[e.de]} elimina ${nicks[e.em]}` : `${nicks[e.em]} cai` });
    else if (e.tipo === 'c4' && (e.acao === 'plantou' || e.acao === 'desarmou' || e.acao === 'explodiu')) r.push({ t: e.t, tipo: 'c4', lado: e.acao === 'desarmou' ? 'CT' : 'TR', texto: { plantou: 'C4 plantada', desarmou: 'C4 desarmada', explodiu: 'C4 explode' }[e.acao] });
  }
  return r;
}

export interface Faixa { texto: string; tom: Lado | 'neutro' }
const ORDEM: Record<Lado, Record<string, string>> = {
  TR: { vaiA: 'atacar o A', vaiB: 'atacar o B', segura: 'segurar o pós-plant', salva: 'recuar e salvar' },
  CT: { vaiA: 'reforçar o A', vaiB: 'reforçar o B', executa: 'entrar no retake', segura: 'voltar às posições', salva: 'recuar e salvar' },
};
/** O aviso grande do momento. Só conta o que o meu time saberia: nada das chamadas do rival. */
export function faixa(ev: Evento[], q: Quadro, meu: Lado, nicks: string[], bomb: (x: number, y: number) => string): Faixa | null {
  const fim = ev.find((e) => e.tipo === 'fim' && e.t <= q.t);
  if (fim?.tipo === 'fim') return { texto: fim.vencedor === meu ? 'Vencemos o round' : 'Perdemos o round', tom: fim.vencedor };
  const ouvida = (e: Evento) => { const x = e.tipo === 'fase' && e.texto.startsWith('ordem:') ? ORDEM[meu][e.texto.slice(6)] : undefined; return x ? { texto: `Ordem ouvida: ${x}`, tom: meu } : null; };
  // A resposta à ordem fica 1,5 s na tela, mesmo que ela já provoque a entrada em seguida.
  for (const e of ev) if (e.t <= q.t && q.t - e.t <= 30) { const o = ouvida(e); if (o) return o; }
  for (let i = ev.length - 1; i >= 0; i--) {
    const e = ev[i]!;
    if (e.t > q.t) continue;
    if (q.t - e.t > 50) break;
    if (e.tipo === 'c4' && e.acao === 'plantou') return { texto: `C4 plantada no ${bomb(q.c4.x, q.c4.y)}`, tom: 'TR' };
    if (e.tipo === 'kill') {
      const vivos = (tr: boolean) => q.b.flatMap((b, k) => (b.v > 0 && k < 5 === tr ? [k] : []));
      const a = vivos(true), b = vivos(false), so = a.length === 1 && b.length > 1 ? a[0]! : b.length === 1 && a.length > 1 ? b[0]! : -1;
      // Só no momento em que alguém fica sozinho, não a cada abate seguinte.
      if (so >= 0 && ladoDe(so) === ladoDe(e.em)) return { texto: `${nicks[so]} sozinho contra ${so < 5 ? b.length : a.length}`, tom: ladoDe(so) };
    }
    if (e.tipo === 'fase') {
      const [tipo, x] = e.texto.split(':') as [string, string?];
      const o = ouvida(e);
      if (o) return o;
      if (tipo === 'entrada' && meu === 'TR') return { texto: `Entrando no ${x}`, tom: 'TR' };
      if (tipo === 'rotacao' && meu === 'CT') return { texto: `Rodando para o ${x}`, tom: 'CT' };
    }
  }
  return null;
}
