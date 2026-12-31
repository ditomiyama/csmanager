// O que acontece com o que cai no chão: armas, granadas, kit e C4. Uso: MAPA=de_mirage node scripts/rodar.mjs scripts/medir-chao.ts [partidas] [semente]
import { lerMapa } from './ler-mapa';
import { Mapa } from '../src/motor/mapa';
import { concluirRound, decidir, novaPartida, prepararRound, type TimePartida } from '../src/motor/partida';
import { recolher } from '../src/motor/quadro';
import { Round } from '../src/motor/round';
import { ARMAS } from '../src/motor/tipos';

const SEM = Number(process.argv[3] ?? 0), nome = process.env.MAPA ?? 'miragem', mapa = new Mapa(lerMapa(nome)), N = Number(process.argv[2] ?? 12);
const at = { mira: 60, reflexo: 60, entrada: 60, awp: 60, utilitario: 60, clutch: 60, posicionamento: 60, disciplina: 60, comunicacao: 60, lideranca: 60, consistencia: 60 };
const time = (k: string): TimePartida => ({ id: k, nome: k, cor: '#fff', jogadores: (['entry', 'awp', 'lurker', 'suporte', 'igl'] as const).map((funcao, i) => ({ id: k + i, nick: k + i, funcao, atrib: at })) } as unknown as TimePartida);
const t = { rounds: 0, armas: 0, granadas: 0, kits: 0, c4caiu: 0, c4pegou: 0, c4esquecida: 0, ct: 0 };
for (let s = 0; s < N; s++) {
  let p = novaPartida(nome, time('a'), time('b'), s * 77 + 5 + SEM, s % 2 ? 'TR' : 'CT');
  while (p.vencedor === null) {
    const prep = prepararRound(p, decidir(p, 0)), r = new Round(mapa, prep.entrada); let solta = 0, ox = 0, oy = 0;
    while (!r.fim) { r.tick(); const livre = r.c4.com < 0 && !r.c4.plantada && r.vivos('TR') > 0; if (!livre) solta = 0; else if (solta++ % 60 === 0) {
      // Esquecida: ninguém chega 1 m mais perto dela em 3 s, sem estar trocando tiro, guardando a arma nem esperando o fogo em cima dela apagar.
      const v = r.bonecos.filter((b) => b.vivo && b.lado === 'TR'), antes = ox; ox = Math.min(...v.map((b) => mapa.caminho(b.x, b.y, r.c4.x, r.c4.y, undefined, b.baixo, r.c4.baixo)?.reduce((s, q) => [s[0]! + Math.hypot(q[0] - s[1]!, q[1] - s[2]!), q[0], q[1]], [0, b.x, b.y])[0] ?? 999));
      if (solta > 1 && !r['noFogo'](r.c4) && oy === v.length && ox > antes - 1 && v.every((b) => b.alvo < 0 && !b.salvando)) t.c4esquecida++;
      oy = v.length;
    } }
    t.rounds++; if (r.fim.vencedor === 'CT') t.ct++;
    for (const e of r.eventos) { if (e.tipo === 'pegou') { if (e.item === 'kit') t.kits++; else if (e.item in ARMAS) t.armas++; else t.granadas++; } if (e.tipo === 'c4') { if (e.acao === 'caiu') t.c4caiu++; if (e.acao === 'pegou') t.c4pegou++; } }
    const f = recolher(r); p = concluirRound(p, prep, f.resultado, f.sobras);
  }
}
console.log(nome, JSON.stringify(t), `por round: ${(t.armas / t.rounds).toFixed(2)} armas, ${(t.granadas / t.rounds).toFixed(2)} granadas | CT ${(100 * t.ct / t.rounds).toFixed(1)}%`);
