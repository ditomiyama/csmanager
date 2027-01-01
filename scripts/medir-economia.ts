// Vitórias da defesa por tipo de compra. Uso: node scripts/rodar.mjs scripts/medir-economia.ts espelho|liga de ate   (BASE=5000 usa outras partidas)
import { readFileSync } from 'node:fs';
import { lerMapa } from './ler-mapa';
import { Mapa } from '../src/motor/mapa';
import { armado, concluirRound, decidir, ehPistola, lado, novaPartida, prepararRound, type TimePartida } from '../src/motor/partida';
import { Round } from '../src/motor/round';
import type { Atual } from '../src/dados/formato';
const [, , modo, de, ate] = process.argv as string[];
/** Marcação experimental por cima da do mapa, como em medir-taticas.ts. */
const junta = (a: any, b: any): any => { for (const k in b) a[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? junta(a[k] ?? {}, b[k]) : b[k]; return a; };
const mapa = new Mapa(junta(lerMapa(process.env.MAPA ?? 'miragem'), JSON.parse(process.env.TROCA ?? '{}')));
const ts = (JSON.parse(readFileSync('public/data/atual.json', 'utf8')) as Atual).times, s: Record<string, number> = {};
const soma = (k: string, v = 1) => { s[k] = (s[k] ?? 0) + v; };
const time = (p: number, x = ''): TimePartida => ({ id: ts[p]!.id + x, nome: '', cor: '', jogadores: ts[p]!.jogadores.map((j) => ({ id: j.id + x, nick: j.nick, funcao: j.funcao, atrib: j.atrib })) });
for (let k = Number(de); k < Number(ate); k++) {
  const n = ts.length, i = modo === 'espelho' ? k % 16 : k % n, j = modo === 'espelho' ? i : (i + 1 + (Math.floor(k / n) * 7) % (n - 1)) % n;
  let p = novaPartida('miragem', time(i), time(j, '#'), (k + Number(process.env.BASE ?? 0)) * 104729 + 1000003, k % 2 ? 'TR' : 'CT');
  while (p.vencedor === null) {
    const prep = prepararRound(p, decidir(p, 0)), r = new Round(mapa, prep.entrada), f = r.rodar();
    const tr = lado(p, 0) === 'TR' ? 0 : 1, ct = tr === 0 ? 1 : 0, nv = (t: 0 | 1) => (armado(prep.compras[t].mochilas) ? 'cheio' : prep.decisoes[t].compra);
    const c = ehPistola(p.round) ? 'pistola' : `TR ${nv(tr)} x CT ${nv(ct)}`, v = f.vencedor === 'CT' ? 1 : 0;
    for (const q of ['total', c]) { soma(`${q}|n`); soma(`${q}|ct`, v); soma(`${q}|plante`, f.plantou ? 1 : 0); }
    if (c === 'TR cheio x CT cheio') for (const q of [`T ${prep.entrada.planoTR.tatica}`, `C ${prep.entrada.planoCT.tatica}`]) { soma(`${q}|n`); soma(`${q}|ct`, v); soma(`${q}|plante`, f.plantou ? 1 : 0); }
    soma(`motivo ${f.motivo}|n`); soma(`time0 no ${lado(p, 0)}|n`); if (f.vencedor === lado(p, 0)) soma(`time0 no ${lado(p, 0)}|ct`);
    p = concluirRound(p, prep, f, r.bonecos.map((b) => ({ id: b.c.id, vivo: b.vivo, colete: b.colete, granadas: b.granadas, arma: b.c.arma })));
  }
  soma('partidas|n'); if (p.vencedor === 0) soma('partidas|ct');
}
console.log('@@' + JSON.stringify(s));
