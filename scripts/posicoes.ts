// Quanto rende cada posição de defesa contra cada ataque. Uso: node scripts/rodar.mjs scripts/posicoes.ts [mapa] [rounds] [tr,tr] [ct,ct]
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { Mapa, type MapaJson } from '../src/motor/mapa';
import { Round } from '../src/motor/round';
import type { Combatente, Granada, TaticaCT, TaticaTR } from '../src/motor/tipos';

const [nome = 'miragem', rounds = '3600', trs = 'default,rushA,rushB,splitA,splitB,executeA,executeB,meio,fakeAB,fakeBA,contato,pick', cts = '212,311A,311B,stackA,stackB,avanco,retake,duplaAwp,antiEco', parte] = process.argv.slice(2);
type S = Record<string, number>;
if (parte === undefined) {
  const partes = await Promise.all([0, 1, 2].map((k) => new Promise<S>((ok, erro) => {
    const p = spawn(process.execPath, ['scripts/rodar.mjs', 'scripts/posicoes.ts', nome, rounds, trs, cts, String(k)], { stdio: ['ignore', 'pipe', 'inherit'] });
    let t = '';
    p.stdout.on('data', (d: Buffer) => { t += d.toString(); });
    p.on('close', (c) => (c ? erro(new Error('parte falhou')) : ok(JSON.parse(t) as S)));
  })));
  const s: S = {};
  for (const p of partes) for (const [k, v] of Object.entries(p)) s[k] = (s[k] ?? 0) + v;
  const g = (k: string) => s[k] ?? 0;
  for (const pre of ['TR', 'CT', 'POS', 'FIM']) {
    console.log(`-- ${pre}`);
    const ks = Object.keys(s).filter((k) => k.startsWith(pre + '|') && k.endsWith('|n')).map((k) => k.slice(0, -2));
    for (const k of ks.sort((a, b) => g(b + '|v') / g(b + '|n') - g(a + '|v') / g(a + '|n')))
      console.log(k.slice(pre.length + 1).padEnd(34), `n ${g(k + '|n')}`.padEnd(8), `vence ${((100 * g(k + '|v')) / g(k + '|n')).toFixed(1)}%`, pre === 'POS' ? `K ${(g(k + '|k') / g(k + '|n')).toFixed(2)} M ${(g(k + '|m') / g(k + '|n')).toFixed(2)}` : '');
  }
} else {
  const mapa = new Mapa(JSON.parse(readFileSync(nome.endsWith(".json") ? nome : `mapas/${nome}.json`, 'utf8')) as MapaJson), TR = trs.split(',') as TaticaTR[], CT = cts.split(',') as TaticaCT[], s: S = {};
  const soma = (k: string, v = 1) => { s[k] = (s[k] ?? 0) + v; };
  const N = 70;
  const time = (l: string, dupla: boolean): Combatente[] => (['entry', 'awp', 'lurker', 'suporte', 'igl'] as const).map((funcao, i) => ({
    id: l + i, nick: l + i, funcao,
    atrib: { mira: N, reflexo: N, entrada: N, awp: i === 1 ? N : 35, utilitario: N, clutch: N, posicionamento: N, disciplina: N, comunicacao: N, lideranca: i === 4 ? N : 35, consistencia: N },
    arma: i === 1 || (dupla && i === 2) ? 'awp' : l === 'TR' ? 'ak47' : 'm4a1s', colete: 100, capacete: true, kit: l === 'CT' && i > 1, granadas: ['smoke', 'flash', 'flash', 'fogo'] as Granada[],
  }));
  for (let k = Number(parte); k < Number(rounds); k += 3) {
    const a = TR[k % TR.length]!, b = CT[Math.floor(k / TR.length) % CT.length]!;
    const r = new Round(mapa, { tr: time('TR', false), ct: time('CT', b === 'duplaAwp'), planoTR: { tatica: a }, planoCT: { tatica: b }, semente: k * 7919 + 13 });
    const pos = r.guiaCT.papeis.map((p) => `${p.zona}/${p.pos.nome}`), f = r.rodar(), v = f.vencedor === 'TR' ? 1 : 0;
    soma(`TR|${a}|n`); soma(`TR|${a}|v`, v); soma(`CT|${b}|n`); soma(`CT|${b}|v`, 1 - v);
    // Atraso na chegada do reforço e jeito de acabar.
    soma(`FIM|${f.motivo}${f.plantou ? ' com plante' : ''}|n`); soma(`FIM|${f.motivo}${f.plantou ? ' com plante' : ''}|v`, v);
    pos.forEach((q, i) => { const e = f.estat[5 + i]!, z = `POS|${f.bombAlvo}: ${q}`; soma(z + '|n'); soma(z + '|v', 1 - v); soma(z + '|k', e.kills); soma(z + '|m', e.mortes); });
  }
  console.log(JSON.stringify(s));
}
