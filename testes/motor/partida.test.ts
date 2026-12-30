import { describe, expect, test } from 'vitest';
import { TIMES_EXIBICAO } from '../../src/dados/exibicao';
import { alvoDaVitoria, comprar, concluirRound, decidir, lado, ladoNoRound, lerRival, novaPartida, pausar, prepararRound, rating, semProximo, type EstadoPartida } from '../../src/motor/partida';
import { Round } from '../../src/motor/round';
import type { Lado, ResultadoRound } from '../../src/motor/tipos';
import { entrada, miragem } from './apoio';

const nova = (s = 1) => novaPartida('miragem', ...TIMES_EXIBICAO, s, 'TR');
const simular = (p: EstadoPartida) => {
  const prep = prepararRound(p, decidir(p, 0)), r = new Round(miragem, prep.entrada), f = r.rodar();
  return concluirRound(p, prep, f, r.bonecos.map((b) => ({ id: b.c.id, vivo: b.vivo, colete: b.colete, granadas: b.granadas, arma: b.c.arma })));
};
/** Aplica um resultado escolhido, para testar regras sem depender da simulação. */
const forcar = (p: EstadoPartida, venceMeu: boolean): EstadoPartida => {
  const prep = prepararRound(p, { plano: { tatica: lado(p, 0) === 'TR' ? 'default' : '212' }, compra: 'eco' }, { plano: { tatica: lado(p, 1) === 'TR' ? 'executeA' : '212' }, compra: 'eco' });
  const meu = lado(p, 0), vencedor: Lado = venceMeu ? meu : meu === 'TR' ? 'CT' : 'TR';
  const ids = p.times.flatMap((t) => t.jogadores.map((j) => j.id));
  const r: ResultadoRound = { vencedor, motivo: 'eliminacao', ticks: 1, plantou: null, bombAlvo: 'A', vivos: { TR: 0, CT: 0 },
    estat: ids.map((id) => ({ id, kills: 0, mortes: 1, assists: 0, dano: 0, hs: 0, abertura: 0, trocado: false, sobreviveu: false, plantou: false, desarmou: false, recompensa: 0 })) };
  return concluirRound(p, prep, r, ids.map((id) => ({ id, vivo: false, colete: 0, granadas: [], arma: 'glock' as const })));
};
const placar = (seq: boolean[]) => seq.reduce((p, v) => (p.vencedor === null ? forcar(p, v) : p), nova());

describe('regras', () => {
  test('13 vence; 12 a 12 vai para prorrogação, que fecha em 16 e pode repetir', () => {
    const p = placar(new Array(20).fill(true));
    expect([p.placar, p.vencedor]).toEqual([[13, 0], 0]);
    const empate = Array.from({ length: 24 }, (_, i) => i % 2 === 0);
    expect(placar(empate).vencedor).toBeNull();
    expect(alvoDaVitoria(placar(empate))).toBe(16);
    expect(placar(empate).dinheiro[0]).toEqual(new Array(5).fill(12500));
    const ot = placar([...empate, true, true, true, true]);
    expect([ot.placar, ot.vencedor]).toEqual([[16, 12], 0]);
    const ot2 = placar([...empate, ...empate.slice(0, 6)]);
    expect([ot2.placar, ot2.vencedor, alvoDaVitoria(ot2)]).toEqual([[15, 15], null, 19]);
  });
  test('placares apertados fecham na hora certa', () => {
    const empate = Array.from({ length: 24 }, (_, i) => i % 2 === 0);
    const casos: [boolean[], [number, number]][] = [
      [[...empate.slice(0, 22), true, true], [13, 11]],
      [[...empate, true, false, true, false, true, true], [16, 14]],
      [[...empate, ...empate.slice(0, 6), true, false, true, false, true, true], [19, 17]],
    ];
    for (const [seq, final] of casos) {
      expect(placar(seq.slice(0, -1)).vencedor).toBeNull();
      const p = placar(seq);
      expect([p.placar, p.vencedor]).toEqual([final, 0]);
    }
  });
  test('troca de lado após 12 rounds e a cada 3 na prorrogação', () => {
    const l = (n: number) => ladoNoRound({ ladoInicial: 'TR' }, 0, n);
    expect([l(1), l(12), l(13), l(24)]).toEqual(['TR', 'TR', 'CT', 'CT']);
    expect(l(25)).toBe(l(27));
    expect(l(28)).not.toBe(l(27));
    expect(l(30)).toBe(l(28));
  });
  test('bônus de derrota cresce e tem teto; dinheiro volta a 800 na troca de lado', () => {
    let p = nova();
    const ganhos: number[] = [];
    for (let i = 0; i < 5; i++) { const a = comprar(p, 0, { compra: 'eco' }).dinheiro[0]!; p = forcar(p, false); ganhos.push(p.dinheiro[0][0]! - a); }
    expect(ganhos).toEqual([1900, 2400, 2900, 3400, 3400]);
    p.dinheiro[0].fill(15500); p.mochilas[0].forEach((m) => { m.arma = 'ak47'; });
    expect(forcar(p, false).dinheiro[0][0]).toBe(16000); // teto
    expect(placar(new Array(12).fill(false)).dinheiro[0]).toEqual(new Array(5).fill(800));
  });
});
describe('compra', () => {
  test('nunca gasta mais do que tem, e eco guarda o dinheiro do round seguinte', () => {
    for (const d of [800, 2000, 3700, 5000, 9000, 16000]) for (const compra of ['eco', 'half', 'force', 'full', 'duplaAwp'] as const) {
      const p = nova(); p.dinheiro[0] = [d, d, d, d, d];
      const c = comprar(p, 0, { compra });
      expect(Math.min(...c.dinheiro)).toBeGreaterThanOrEqual(0);
      if (compra === 'eco') { expect(Math.min(...c.dinheiro)).toBeGreaterThanOrEqual(Math.min(d, 1800)); expect(c.gasto).toBeLessThanOrEqual(5 * 950); expect(c.mochilas.every((m) => ['glock', 'usp', 'p250'].includes(m.arma) && !m.granadas.length)).toBe(true); }
      if (compra === 'half' && d >= 2000) expect(Math.min(...c.dinheiro)).toBeGreaterThanOrEqual(2000);
      for (const m of c.mochilas) expect(m.granadas.length).toBeLessThanOrEqual(4);
    }
  });
  test('sem dinheiro para arma boa, o companheiro com sobra dropa o rifle em vez de deixar comprar arma pior', () => {
    for (const compra of ['full', 'force'] as const) {
      const p = nova(); p.dinheiro[0] = [9000, 2200, 4500, 4500, 4500];
      const c = comprar(p, 0, { compra }), bom = c.mochilas[0]!.arma;
      expect(['ak47', 'm4a1s']).toContain(bom);
      expect(c.mochilas[1]).toMatchObject({ arma: bom, colete: 100 }); expect(c.drops).toEqual([{ de: 0, para: 1, arma: bom }]);
      // Quem dropou continua armado e protegido.
      expect(c.mochilas[0]).toMatchObject({ colete: 100, capacete: true });
    }
  });
  test('quem só tem dinheiro para a arma recebe o drop e compra colete e granadas', () => {
    const p = nova(); p.dinheiro[0] = [9000, 3000, 5500, 5500, 5500];
    const c = comprar(p, 0, { compra: 'full' }), amigo = c.mochilas[1]!;
    expect(['ak47', 'm4a1s']).toContain(amigo.arma); expect(c.drops).toMatchObject([{ de: 0, para: 1 }]);
    expect(amigo).toMatchObject({ colete: 100, capacete: true }); expect(amigo.granadas).toHaveLength(4);
    // Quem dropou também não fica sem as dele.
    expect(c.mochilas[0]).toMatchObject({ colete: 100, capacete: true }); expect(c.mochilas[0]!.granadas).toHaveLength(4);
  });
  test('quem sobrou com arma mediana recebe o rifle bom quando há folga', () => {
    const p = nova(); p.dinheiro[0] = [12000, 1200, 5000, 5000, 5000]; p.mochilas[0][1]!.arma = 'galil';
    const c = comprar(p, 0, { compra: 'full' });
    expect(['ak47', 'm4a1s']).toContain(c.mochilas[1]!.arma); expect(c.drops).toMatchObject([{ de: 0, para: 1 }]);
  });
  test('ninguém dropa se for ficar sem a própria arma, e no eco todos guardam', () => {
    const p = nova(); p.dinheiro[0] = [4500, 2200, 2200, 2200, 2200];
    expect(comprar(p, 0, { compra: 'force' }).drops).toEqual([]);
    p.dinheiro[0] = [16000, 500, 500, 500, 500];
    expect(comprar(p, 0, { compra: 'eco' }).drops).toEqual([]);
    // Um só rico ajuda quantos puder.
    expect(comprar(p, 0, { compra: 'full' }).drops.length).toBeGreaterThanOrEqual(3);
  });
  test('AWP recolhida por outro volta para o AWP do time, sem comprar uma segunda', () => {
    const p = nova(), awp = p.times[0].jogadores.findIndex((j) => j.funcao === 'awp'), outro = (awp + 1) % 5;
    p.dinheiro[0] = [9000, 9000, 9000, 9000, 9000]; p.mochilas[0][outro]!.arma = 'awp';
    const c = comprar(p, 0, { compra: 'full' });
    expect(c.mochilas[awp]!.arma).toBe('awp'); expect(c.mochilas.filter((x) => x.arma === 'awp')).toHaveLength(1);
  });
  test('quem não pode pagar recebe a arma de um companheiro rico', () => {
    const p = nova(); p.dinheiro[0] = [12000, 500, 500, 500, 500];
    const c = comprar(p, 0, { compra: 'eco', armas: [null, 'ak47', null, null, null] });
    expect(c.mochilas[1]!.arma).toBe('ak47');
    expect(c.drops).toEqual([{ de: 0, para: 1, arma: 'ak47' }]);
    expect(c.dinheiro).toEqual([12000 - 2700 - 300 - 650, 500, 500, 500, 500]);
  });
});
test('o adversário lê quem ataca sempre o mesmo bomb e reforça a defesa', () => {
  let p = nova();
  for (let i = 0; i < 5; i++) p = forcar(p, i % 2 === 0); // o plano "default" forçado registra bomb A
  expect(lerRival(p, 1)).toMatchObject({ bomb: 'A', forca: 1 });
  let reforcou = 0;
  for (let s = 0; s < 60; s++) if (/A$/.test(decidir({ ...p, semente: s }, 1).plano.tatica)) reforcou++;
  expect(reforcou).toBeGreaterThan(30);
});
test('pausa tática levanta a moral e acaba em 4', () => {
  let p: EstadoPartida = { ...nova(), moral: [30, 50] };
  p = pausar(p);
  expect(p.moral[0]).toBeGreaterThan(45);
  for (let i = 0; i < 6; i++) p = pausar(p);
  expect(p.pausas[0]).toBe(0);
});
test('partidas inteiras terminam, sobrevivem ao save e repetem o resultado', () => {
  for (let s = 1; s <= 6; s++) {
    let a = nova(s), b = nova(s);
    while (a.vencedor === null) {
      a = simular(a);
      b = simular(JSON.parse(JSON.stringify(b)) as EstadoPartida); // passa pelo save a cada round
      expect(a.round).toBeLessThan(80);
    }
    expect(b).toEqual(a);
    const [v, d] = [Math.max(...a.placar), Math.min(...a.placar)];
    expect(v === 13 ? d <= 11 : (v - 13) % 3 === 0 && d >= v - 4 && d <= v - 2).toBe(true);
    const rs = Object.values(a.estat).map(rating), media = rs.reduce((x, y) => x + y, 0) / 10;
    expect(media).toBeGreaterThan(0.8); expect(media).toBeLessThan(1.25);
  }
}, 60_000);

describe('último round do half ou da partida', () => {
  const em = (round: number, placar: [number, number]): EstadoPartida => ({ ...nova(), round, placar });
  test('sabe quando não há round seguinte para cada time', () => {
    const casos: [number, [number, number], boolean, boolean][] = [
      [11, [5, 5], false, false], [12, [6, 5], true, true], [13, [6, 6], false, false], [24, [12, 11], true, true],
      [21, [8, 12], true, false], [21, [12, 8], false, true], [25, [12, 12], false, false], [27, [13, 13], true, true], [30, [15, 14], true, true], [29, [13, 15], true, false],
    ];
    for (const [n, placar, eu, rival] of casos) expect([n, semProximo(em(n, placar), 0), semProximo(em(n, placar), 1)]).toEqual([n, eu, rival]);
  });
  test('a informação chega ao lado certo do round', () => {
    const p = em(21, [8, 12]), e = prepararRound(p, decidir(p, 0)).entrada;
    expect(e.tudoOuNada![lado(p, 0)]).toBe(true); expect(e.tudoOuNada![lado(p, 1)]).toBe(false);
  });
  test('ninguém guarda arma quando não há round seguinte, e continua guardando nos outros', () => {
    let comum = 0;
    for (let s = 0; s < 60; s++) for (const tudo of [false, true]) {
      const r = new Round(miragem, { ...entrada(s), tudoOuNada: { TR: tudo, CT: tudo } }); let guardou = false;
      while (!r.fim) { r.tick(); guardou ||= r.bonecos.some((b) => b.salvando) || r.faseCT === 'salvar'; }
      if (tudo) expect([s, guardou]).toEqual([s, false]); else if (guardou) comum++;
    }
    expect(comum).toBeGreaterThan(5);
  }, 30_000);
});
