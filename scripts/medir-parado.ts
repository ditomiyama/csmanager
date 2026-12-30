// TR em vantagem, com tempo e sem trocar tiro, que não chega mais perto do bomb. Uso: MAPA=de_mirage node scripts/rodar.mjs scripts/medir-parado.ts [rounds] [detalhe]
import { lerMapa } from './ler-mapa';
import { Mapa, dist } from '../src/motor/mapa';
import { Round } from '../src/motor/round';
import type { Combatente, Granada, TaticaCT, TaticaTR } from '../src/motor/tipos';

const N = Number(process.argv[2] ?? 720), detalhe = process.argv[3] === 'detalhe', mapa = new Mapa(lerMapa(process.env.MAPA ?? 'miragem'));
const at = { mira: 60, reflexo: 60, entrada: 60, awp: 60, utilitario: 60, clutch: 60, posicionamento: 60, disciplina: 60, comunicacao: 60, lideranca: 60, consistencia: 60 };
const time = (l: 'TR' | 'CT'): Combatente[] => (['entry', 'awp', 'lurker', 'suporte', 'igl'] as const).map((funcao, i) => ({ id: l + i, nick: l + i, funcao, atrib: at, arma: funcao === 'awp' ? 'awp' : l === 'TR' ? 'ak47' : 'm4a1s', colete: 100, capacete: true, kit: l === 'CT' && i > 1, granadas: ['smoke', 'flash', 'flash', 'fogo'] as Granada[] }));
const TR: TaticaTR[] = ['default', 'rushA', 'rushB', 'splitA', 'splitB', 'executeA', 'executeB', 'meio', 'fakeAB', 'fakeBA', 'contato', 'pick'], CT: TaticaCT[] = ['212', '311A', '311B', 'stackA', 'stackB', 'avanco', 'retake', 'duplaAwp', 'antiEco'];
let vantagens = 0, rounds = 0, ganhou = 0, soma = 0; const fases: Record<string, number> = {}, taticas: Record<string, number> = {};
for (let s = 0; s < N; s++) {
  const a = TR[s % 12]!, r = new Round(mapa, { tr: time('TR'), ct: time('CT'), planoTR: { tatica: a }, planoCT: { tatica: CT[Math.floor(s / 12) % 9]! }, semente: s * 7919 + 13 });
  let teve = false, parado = 0, pior = 0, perto = 1e9, onde = '', conta = 0;
  while (!r.fim) {
    r.tick();
    const v = r.bonecos.filter((b) => b.vivo && b.lado === 'TR'), nCT = r.vivos('CT');
    if (r.c4.plantada || v.length < 2 || nCT > 2 || nCT >= v.length || r.restante() < 15) { parado = 0; perto = 1e9; continue; }
    teve = true; conta++;
    const c = mapa.json.bombs[r.guiaTR.bomb].centro, d = v.reduce((m, b) => m + dist(b.x, b.y, ...c), 0) / v.length;
    if (v.some((b) => b.alvo >= 0 || b.acao) || d < perto - 1) { perto = Math.min(perto, d); parado = 0; } else parado++;
    if (parado > pior) { pior = parado; const i = r as unknown as { buscaC4: number; tEntrar: number }; onde = `${r.faseTR}${r.c4.com < 0 ? ' c4 no chão' : ''} t${(r.t / 20).toFixed(0)} exec${r.guiaTR.execSeg.toFixed(0)} bomb${r.guiaTR.bomb} c4com${r.c4.com} busca${i.buscaC4} | ` + v.map((b) => `${b.i}:${dist(b.x, b.y, ...c).toFixed(0)}m cam${b.caminho.length} meta${b.meta ? dist(...b.meta, ...c).toFixed(0) : '-'} esp${b.esperaAte > r.t} peg${b.pegar?.item ?? '-'} salva${b.salvando} via${b.via.length} (${b.x.toFixed(0)},${b.y.toFixed(0)} ${mapa.nomeArea(b.x, b.y)})`).join(' ') ; }
  }
  if (!teve) continue;
  vantagens++; soma += conta / 20; if (r.fim.vencedor === 'TR') ganhou++;
  if (pior >= 120) { rounds++; const f = onde.split(' t')[0]!; fases[f] = (fases[f] ?? 0) + 1; taticas[a] = (taticas[a] ?? 0) + 1; if (detalhe) console.log(a, (pior / 20).toFixed(0) + 's', onde); }
}
console.log(`vantagem em ${vantagens} rounds, TR vence ${(100 * ganhou / vantagens).toFixed(0)}% | parados 6 s ou mais em ${rounds} | demora média ${(soma / vantagens).toFixed(1)}s`, JSON.stringify(fases), JSON.stringify(taticas));
