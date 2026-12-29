// Um pedaço da calibragem. Recebe [parte, de, ate] e devolve somas em JSON.
import { readFileSync } from 'node:fs';
import { Mapa, type MapaJson } from '../src/motor/mapa';
import { armado, concluirRound, decidir, ehPistola, lado, novaPartida, prepararRound, type TimePartida } from '../src/motor/partida';
import { Round } from '../src/motor/round';
import type { Atual } from '../src/dados/formato';
import type { Combatente, Granada, TaticaCT, TaticaTR } from '../src/motor/tipos';

const [, , nomeMapa, parte, de, ate] = process.argv as string[];
const mapa = new Mapa(JSON.parse(readFileSync(`mapas/${nomeMapa}.json`, 'utf8')) as MapaJson);
const TR: TaticaTR[] = ['default', 'rushA', 'rushB', 'splitA', 'splitB', 'executeA', 'executeB', 'meio', 'fakeAB', 'fakeBA', 'contato', 'pick'];
const CT: TaticaCT[] = ['212', '311A', '311B', 'stackA', 'stackB', 'avanco', 'retake', 'duplaAwp', 'antiEco'];
const s: Record<string, number> = {};
const soma = (k: string, v = 1) => { s[k] = (s[k] ?? 0) + v; };
const N = 70;
const iguais = (l: string, util: boolean, tatica: string): Combatente[] => (['entry', 'awp', 'lurker', 'suporte', 'igl'] as const).map((funcao, i) => ({
  id: l + i, nick: l + i, funcao,
  atrib: { mira: N, reflexo: N, entrada: N, awp: i === 1 ? N : 35, utilitario: N, clutch: N, posicionamento: N, disciplina: N, comunicacao: N, lideranca: i === 4 ? N : 35, consistencia: N },
  // A dupla de AWP só faz sentido com duas AWPs.
  arma: i === 1 || (tatica === 'duplaAwp' && i === 2) ? 'awp' : l === 'TR' ? 'ak47' : 'm4a1s', colete: 100, capacete: true, kit: l === 'CT' && i > 1,
  granadas: util ? (['smoke', 'flash', 'flash', 'fogo'] as Granada[]) : [],
}));

if (parte === 'tatica' || parte === 'semutil') {
  const util = parte === 'tatica';
  for (let k = Number(de); k < Number(ate); k++) {
    const a = TR[k % 12]!, b = CT[Math.floor(k / 12) % 9]!;
    const r = new Round(mapa, { tr: iguais('TR', util, a), ct: iguais('CT', true, b), planoTR: { tatica: a }, planoCT: { tatica: b }, semente: k * 7919 + 13 }).rodar();
    const v = r.vencedor === 'TR' ? 1 : 0;
    soma(`${parte}:n`); soma(`${parte}:tr`, v); if (r.plantou) soma(`${parte}:plante`);
    if (util) { soma(`T:${a}:n`); soma(`T:${a}:v`, v); soma(`C:${b}:n`); soma(`C:${b}:v`, 1 - v); soma(`X:${a}/${b}:n`); soma(`X:${a}/${b}:v`, v); }
  }
} else {
  const atual = JSON.parse(readFileSync('public/data/atual.json', 'utf8')) as Atual;
  const time = (p: number, sufixo = ''): TimePartida => { const t = atual.times[p]!; return { id: t.id + sufixo, nome: t.nome, cor: '', jogadores: t.jogadores.map((j) => ({ id: j.id + sufixo, nick: j.nick, funcao: j.funcao, atrib: j.atrib })) }; };
  const n = atual.times.length;
  for (let k = Number(de); k < Number(ate); k++) {
    let i: number, j: number;
    if (parte === 'espelho') { i = j = k % 16; } else if (parte === 'topo') { i = 0; j = 15; } else { i = k % n; j = (i + 1 + (Math.floor(k / n) * 7) % (n - 1)) % n; }
    let p = novaPartida(nomeMapa!, time(i), time(j, parte === 'espelho' ? '#' : ''), k * 104729 + 7, k % 2 ? 'TR' : 'CT');
    while (p.vencedor === null) {
      const prep = prepararRound(p, decidir(p, 0)), r = new Round(mapa, prep.entrada), f = r.rodar();
      const eu = lado(p, 0), v0 = f.vencedor === eu;
      soma('lado:n'); if (f.vencedor === 'CT') soma('lado:ct');
      soma('r:kills', f.estat.reduce((q, e) => q + e.kills, 0)); if (f.plantou) soma('r:plante');
      if (!ehPistola(p.round)) for (const t of [0, 1] as const) {
        const o = t === 0 ? 1 : 0;
        if (armado(prep.compras[t].mochilas) && prep.decisoes[o].compra === 'eco' && !armado(prep.compras[o].mochilas)) { soma('eco:n'); if (v0 === (t === 0)) soma('eco:v'); }
      }
      p = concluirRound(p, prep, f, r.bonecos.map((b) => ({ id: b.c.id, vivo: b.vivo, colete: b.colete, granadas: b.granadas, arma: b.c.arma })));
    }
    soma(`${parte}:n`); if (p.vencedor === 0) soma(`${parte}:v`);
    soma('jogo:rounds', p.placar[0] + p.placar[1]);
    if (parte === 'liga') for (const [id, e] of Object.entries(p.estat)) for (const c of ['kills', 'mortes', 'assists', 'dano', 'kast', 'rounds', 'aberturas', 'abertasContra', 'hs', 'multi'] as const) soma(`J:${id}:${c}`, e[c]);
  }
}
console.log('@@' + JSON.stringify(s));
