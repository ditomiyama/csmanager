import { Mapa, type MapaJson } from './mapa';
import { fotografar, recolher, type FimDoWorker, type Quadro } from './quadro';
import { Round, type EntradaRound } from './round';
import type { Evento, Lado, Ordem } from './tipos';

export type Pedido =
  | { tipo: 'iniciar'; mapa: MapaJson; entrada: EntradaRound }
  | { tipo: 'ate'; tick: number }
  | { tipo: 'ordem'; lado: Lado; ordem: Ordem };
export interface Resposta { quadros: Quadro[]; eventos: Evento[]; fim: FimDoWorker | null }

let r: Round | null = null, enviados = 0;
self.onmessage = (m: MessageEvent<Pedido>) => {
  const d = m.data;
  if (d.tipo === 'iniciar') { r = new Round(new Mapa(d.mapa), d.entrada); enviados = 0; return; }
  if (!r) return;
  if (d.tipo === 'ordem') { r.ordenar(d.lado, d.ordem); return; }
  const quadros: Quadro[] = [];
  while (!r.fim && r.t < d.tick) { r.tick(); quadros.push(fotografar(r)); }
  const resp: Resposta = { quadros, eventos: r.eventos.slice(enviados), fim: r.fim ? recolher(r) : null };
  enviados = r.eventos.length;
  self.postMessage(resp);
};
