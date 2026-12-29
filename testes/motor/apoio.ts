import { readFileSync } from 'node:fs';
import { expect } from 'vitest';
import { Mapa, type MapaJson } from '../../src/motor/mapa';
import { Round, type EntradaRound } from '../../src/motor/round';
import type { Combatente, Granada, TaticaCT, TaticaTR } from '../../src/motor/tipos';

export const miragem = new Mapa(JSON.parse(readFileSync('mapas/miragem.json', 'utf8')) as MapaJson);
export const TATICAS_TR: TaticaTR[] = ['default', 'rushA', 'rushB', 'splitA', 'splitB', 'executeA', 'executeB', 'meio', 'fakeAB', 'fakeBA', 'contato', 'pick'];
export const TATICAS_CT: TaticaCT[] = ['212', '311A', '311B', 'stackA', 'stackB', 'avanco', 'retake', 'duplaAwp', 'antiEco'];

export const time = (lado: string, nivel = 60): Combatente[] =>
  (['entry', 'awp', 'lurker', 'suporte', 'igl'] as const).map((funcao, i) => ({
    id: lado + i, nick: lado + i, funcao,
    atrib: { mira: nivel, reflexo: nivel, entrada: nivel, awp: nivel, utilitario: nivel, clutch: nivel, posicionamento: nivel, disciplina: nivel, comunicacao: nivel, lideranca: nivel, consistencia: nivel },
    arma: i === 1 ? 'awp' : lado === 'TR' ? 'ak47' : 'm4a1s', colete: 100, capacete: true, kit: lado === 'CT' && i > 1,
    granadas: ['smoke', 'flash', 'he', 'fogo'] as Granada[],
  }));
export const entrada = (s: number): EntradaRound => ({
  tr: time('TR'), ct: time('CT'), semente: s,
  planoTR: { tatica: TATICAS_TR[s % 12]! }, planoCT: { tatica: TATICAS_CT[Math.floor(s / 12) % 9]! },
});

/** Roda um lote conferindo, a cada segundo, as regras que nunca podem quebrar. */
export function rodarLote(de: number, ate: number): void {
  for (let s = de; s < ate; s++) {
    const r = new Round(miragem, entrada(s));
    while (!r.fim) {
      r.tick();
      if (r.t > 20 * 160) throw new Error(`round ${s} não termina`);
      if (r.t % 20) continue;
      for (const b of r.bonecos)
        if (!Number.isFinite(b.x + b.y + b.ang + b.vida) || !miragem.livre(b.x, b.y)) throw new Error(`round ${s}: ${b.c.id} em lugar inválido`);
    }
    const kills = r.fim.estat.reduce((n, e) => n + e.kills, 0), mortes = r.fim.estat.reduce((n, e) => n + e.mortes, 0);
    expect(kills).toBeLessThanOrEqual(mortes);
    expect(r.fim.vivos.TR + r.fim.vivos.CT + mortes).toBe(10);
    if (r.fim.motivo === 'desarme' || r.fim.motivo === 'bomba') expect(r.fim.plantou).not.toBeNull();
  }
}
