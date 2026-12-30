// Quem fica com arma fraca enquanto um companheiro tinha dinheiro para dropar? Uso: node scripts/rodar.mjs scripts/medir-drop.ts [partidas]
import { lerMapa } from './ler-mapa';
import { Mapa } from '../src/motor/mapa';
import { comprar, concluirRound, decidir, ehPistola, novaPartida, prepararRound, type TimePartida } from '../src/motor/partida';
import { recolher } from '../src/motor/quadro';
import { Round } from '../src/motor/round';
import { ARMAS } from '../src/motor/tipos';
const nome = process.env.MAPA ?? 'miragem', mapa = new Mapa(lerMapa(nome)), N = Number(process.argv[2] ?? 15);
const at = { mira: 60, reflexo: 60, entrada: 60, awp: 60, utilitario: 60, clutch: 60, posicionamento: 60, disciplina: 60, comunicacao: 60, lideranca: 60, consistencia: 60 };
const time = (k: string): TimePartida => ({ id: k, nome: k, cor: '#fff', jogadores: (['entry', 'awp', 'lurker', 'suporte', 'igl'] as const).map((funcao, i) => ({ id: k + i, nick: k + i, funcao, atrib: at })) } as unknown as TimePartida);
const t: Record<string, number[]> = {}; let ct = 0, rounds = 0;
for (let s = 0; s < N; s++) {
  let p = novaPartida(nome, time('a'), time('b'), s * 77 + 5, s % 2 ? 'TR' : 'CT');
  while (p.vencedor === null) {
    const d = decidir(p, 0), prep = prepararRound(p, d);
    if (!ehPistola(p.round)) for (const k of [0, 1] as const) {
      const q = k === 0 ? d : decidir(p, 1), c = comprar(p, k, q), v = (t[q.compra] ??= [0, 0, 0, 0]);
      v[0]!++; v[1]! += c.drops.length; const fracos = c.mochilas.filter((x) => ARMAS[x.arma].preco < 2700).length; v[2]! += fracos;
      // Sobrou para outro rifle e mil de reserva. Fraca é tudo abaixo de AK e M4.
      if (fracos && c.dinheiro.some((x) => x >= 3700)) v[3]!++;
    }
    const r = new Round(mapa, prep.entrada); while (!r.fim) r.tick();
    rounds++; if (r.fim.vencedor === 'CT') ct++;
    const f = recolher(r); p = concluirRound(p, prep, f.resultado, f.sobras);
  }
}
for (const [k, v] of Object.entries(t)) console.log(k.padEnd(9), `compras ${v[0]} | drops ${v[1]} | armas fracas por compra ${(v[2]! / v[0]!).toFixed(2)} | alguém fraco com companheiro rico ${v[3]}`);
console.log(nome, `CT ${(100 * ct / rounds).toFixed(1)}% em ${rounds}`);
