import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { lerMapa } from '../scripts/ler-mapa';
import { Mapa, dentro, type Ponto } from '../src/motor/mapa';

// Os mapas do CS2 só existem no computador de quem gerou o pacote; quando estão lá, passam pelos mesmos testes.
const pasta = (p: string) => (existsSync(p) ? readdirSync(p) : []);
for (const arq of [...pasta('mapas').filter((a) => a.endsWith('.json')).map((a) => a.slice(0, -5)), ...pasta('pacote-cs2').filter((a) => existsSync(`pacote-cs2/${a}/mapa.json`))]) {
  describe(arq, () => {
    const m = new Mapa(lerMapa(arq));
    const j = m.json;
    const [ox, oy] = j.spawns.TR[0]!;
    const defesas = [...j.defesa.A, ...j.defesa.B, ...j.defesa.meio, ...j.defesa.avanco];
    const at = [j.ataque.A, j.ataque.B];
    const pontos: Ponto[] = [
      ...j.spawns.TR, ...j.spawns.CT, j.bombs.A.centro, j.bombs.B.centro, ...defesas.map((d) => d.p),
      ...at.flatMap((a) => [...a.espera, ...a.entrada, ...a.pos, ...a.smokes, ...a.flashes, ...a.molotovs]),
      ...j.ataque.meio.espera, ...j.ataque.meio.smokes, j.ataque.meio.paraA, j.ataque.meio.paraB,
      ...Object.values(j.ataque.flanco ?? {}).flatMap((f) => [f.espera, f.via, f.entrada]), ...(j.ataque.meio.entraA ?? []), ...(j.ataque.meio.entraB ?? []),
    ];
    test('todo ponto fica no chão e é alcançável; nenhum spawn em parede', () => {
      const ruins = pontos.filter(([x, y]) => !m.livre(x, y) || !m.caminho(ox, oy, x, y));
      expect(ruins).toEqual([]);
      expect(j.spawns.TR.length).toBeGreaterThanOrEqual(5);
      expect(j.spawns.CT.length).toBeGreaterThanOrEqual(5);
    });
    test('caminhos nunca cruzam parede', () => {
      for (const [x, y] of pontos) {
        let [px, py] = [ox, oy];
        for (const [qx, qy] of m.caminho(ox, oy, x, y)!) {
          expect(m.caminhaReto(px, py, qx, qy)).toBe(true);
          [px, py] = [qx, qy];
        }
      }
    });
    test('todo spawn chega aos dois bombs', () => {
      for (const s of [...j.spawns.TR, ...j.spawns.CT]) for (const b of [j.bombs.A, j.bombs.B]) expect(m.caminho(...s, ...b.centro)).not.toBeNull();
    });
    test('centro do bomb fica na zona de plante', () => {
      for (const b of [j.bombs.A, j.bombs.B]) expect(dentro(b.plante, ...b.centro)).toBe(true);
    });
    test('CT chega antes do TR nos dois bombs', () => {
      const comp = (o: Ponto, d: Ponto) => {
        let t = 0, [px, py] = o;
        for (const [x, y] of m.caminho(o[0], o[1], d[0], d[1])!) { t += Math.hypot(x - px, y - py); [px, py] = [x, y]; }
        return t;
      };
      for (const b of [j.bombs.A, j.bombs.B]) expect(comp(j.spawns.CT[0]!, b.centro)).toBeLessThan(comp(j.spawns.TR[0]!, b.centro));
    });
  });
}
