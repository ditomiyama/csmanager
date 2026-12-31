// Quanto o domínio do mapa pesa: o mesmo time dos dois lados, um com domínio alto. Uso: node scripts/paralelo.mjs scripts/medir-dominio.ts <alto>,<baixo> <partidas>
import { readFileSync } from 'node:fs';
import { lerMapa } from './ler-mapa';
import { emForma } from '../src/carreira/mundo';
import type { Clube, Pessoa } from '../src/carreira/tipos';
import type { Atual } from '../src/dados/formato';
import { Mapa } from '../src/motor/mapa';
import { concluirRound, decidir, novaPartida, prepararRound, type TimePartida } from '../src/motor/partida';
import { Round } from '../src/motor/round';
const [, , alto, baixo, de, ate] = process.argv.map(Number) as number[], id = process.env.MAPA ?? 'miragem', mapa = new Mapa(lerMapa(id));
const ts = (JSON.parse(readFileSync('public/data/atual.json', 'utf8')) as Atual).times, s: Record<string, number> = { 'total|n': 0, 'total|ct': 0, 'partidas|n': 0, 'partidas|ct': 0 };
const time = (i: number, d: number, x: string): TimePartida => {
  const k = { id: ts[i]!.id, entrosamento: 60, dominio: { [id]: d } } as unknown as Clube;
  return { id: ts[i]!.id + x, nome: '', cor: '', jogadores: ts[i]!.jogadores.map((j) => ({ id: j.id + x, nick: j.nick, funcao: j.funcao, atrib: emForma({ cansaco: 0, moral: 50, atrib: j.atrib } as Pessoa, k, id) })) };
};
for (let k = de!; k < ate!; k++) {
  const i = (k * 5) % ts.length;
  let p = novaPartida(id, time(i, alto!, ''), time(i, baixo!, '#'), k * 7919 + 77, k % 2 ? 'TR' : 'CT');
  while (p.vencedor === null) { const prep = prepararRound(p, decidir(p, 0)), r = new Round(mapa, prep.entrada), f = r.rodar(); p = concluirRound(p, prep, f, r.bonecos.map((b) => ({ id: b.c.id, vivo: b.vivo, colete: b.colete, granadas: b.granadas, arma: b.c.arma, kit: b.c.kit }))); }
  s['total|n']! += p.placar[0] + p.placar[1]; s['total|ct']! += p.placar[0]; s['partidas|n']!++; if (p.vencedor === 0) s['partidas|ct']!++;
}
console.log('@@' + JSON.stringify(s));
