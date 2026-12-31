// Tática pronta contra a mesma tática copiada para desenho, e desenhos ao acaso. Uso: MAPA=de_mirage node scripts/paralelo.mjs scripts/medir-desenho.ts x 1440
import { lerMapa } from './ler-mapa';
import { alcanca, baseDe, chegada, copiar, serve } from '../src/motor/desenho';
import { Mapa, dist, type Ponto } from '../src/motor/mapa';
import { Rng } from '../src/motor/rng';
import { Round } from '../src/motor/round';
import type { Combatente, Desenho, Granada, Lado, MinhaTatica, TaticaCT, TaticaTR } from '../src/motor/tipos';

const mapa = new Mapa(lerMapa(process.env.MAPA ?? 'miragem')), [, , , de, ate] = process.argv, BASE = Number(process.env.BASE ?? 0);
const time = (lado: Lado): Combatente[] => (['entry', 'awp', 'lurker', 'suporte', 'igl'] as const).map((funcao, i) => ({
  id: `${lado}${i}`, nick: `${lado}${i}`, funcao,
  atrib: { mira: 60, reflexo: 60, entrada: 60, awp: 60, utilitario: 60, clutch: 60, posicionamento: 60, disciplina: 60, comunicacao: 60, lideranca: 60, consistencia: 60 },
  arma: funcao === 'awp' ? 'awp' : lado === 'TR' ? 'ak47' : 'm4a1s', colete: 100, capacete: true, kit: lado === 'CT' && i > 1, granadas: ['smoke', 'flash', 'flash', 'fogo'] as Granada[],
}));
// SO=fakeAB,fakeBA mede só essas.
const TR = (process.env.SO?.split(',') ?? ['rushA', 'rushB', 'splitA', 'splitB', 'executeA', 'executeB']) as TaticaTR[], CT: TaticaCT[] = ['212', '311A', '311B', 'stackA', 'stackB'];
const chao: Ponto[] = []; for (let i = 0; i < mapa.celulas.length; i++) if (mapa.celulas[i] === 0) chao.push([(i % mapa.l) + 0.5, Math.floor(i / mapa.l) + 0.5]);
const meu = (d: Desenho): MinhaTatica => ({ ...d, id: 'x', nome: 'x', mapa: mapa.json.id });
const acaso = (r: Rng, lado: Lado): Desenho => {
  const p = (): Ponto => { for (;;) { const q = chao[Math.floor(r.num() * chao.length)]!; if (alcanca(mapa, lado, q)) return q; } };
  const c4 = Math.floor(r.num() * 5);
  return { lado, bomb: r.chance(0.5) ? 'A' : 'B', seg: Math.floor(r.num() * 7) * 10, c4, finta: [0, 1, 2, 3, 4].filter((k) => k !== c4 && r.chance(0.3)).slice(0, 3), rotas: [0, 1, 2, 3, 4].map(() => Array.from({ length: 1 + Math.floor(r.num() * 5) }, p)), granadas: Array.from({ length: Math.floor(r.num() * 12) }, () => [(['smoke', 'flash', 'he', 'fogo'] as const)[Math.floor(r.num() * 4)]!, p()]) };
};
const t: Record<string, number> = {}, soma = (k: string, v: number) => { t[k] = (t[k] ?? 0) + v; };
for (let s = Number(de); s < Number(ate); s++) {
  const semente = (Math.floor(s / 3) + BASE) * 7919 + 13, q = Math.floor(s / 3), tr = TR[q % TR.length]!, ct = CT[Math.floor(q / TR.length) % 5]!, modo = ['pronta', 'copiada', 'acaso'][s % 3]!, rng = new Rng(semente);
  const dt = modo === 'copiada' ? copiar(mapa, time('TR'), 'TR', tr) : modo === 'acaso' ? acaso(rng, 'TR') : undefined, dc = modo === 'copiada' ? copiar(mapa, time('CT'), 'CT', ct) : modo === 'acaso' ? acaso(rng, 'CT') : undefined;
  for (const d of [dt, dc]) if (d && !serve(mapa, d)) throw new Error(`desenho não serve: ${s}`);
  const x = new Round(mapa, { tr: time('TR'), ct: time('CT'), planoTR: { tatica: dt ? baseDe(mapa, dt) as TaticaTR : tr, desenho: dt && meu(dt) }, planoCT: { tatica: dc ? baseDe(mapa, dc) as TaticaCT : ct, desenho: dc && meu(dc) }, semente });
  const chegou = new Array<number>(5).fill(-1);
  while (!x.fim) { x.tick(); if (x.t > 20 * 160) throw new Error(`round ${s} não termina`); if (dt?.seg) x.bonecos.slice(0, 5).forEach((b, i) => { if (chegou[i]! < 0 && b.vivo && x.faseTR === 'posicionar' && dist(b.x, b.y, ...x.guiaTR.papeis[i]!.espera) < 2) chegou[i] = x.t / 20; }); }
  for (const b of x.bonecos) if (!mapa.livre(b.x, b.y)) throw new Error(`round ${s}: fora do chão`);
  // Erro do tempo de chegada que o editor mostra.
  if (dt?.seg) x.guiaTR.papeis.forEach((p, i) => { if (chegou[i]! < 0) return; const k = dt.rotas.findIndex((r) => r[0] === p.espera); if (k < 0) return; soma('erro:n', 1); soma('erro:v', Math.abs(chegada(mapa, dt, k) - chegou[i]!) <= 3 ? 1 : 0); });
  for (const k of ['total', modo, ...(modo === 'acaso' ? [] : [`${tr} ${modo}`, `${ct} ${modo}`])]) { soma(`${k}:n`, 1); soma(`${k}:v`, x.fim.vencedor === 'CT' ? 1 : 0); soma(`${k}|plante`, x.fim.plantou ? 1 : 0); }
}
console.log('@@' + JSON.stringify(t));
