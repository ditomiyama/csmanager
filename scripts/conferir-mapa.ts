// Confere um mapa: pontos no chão, caminhos, tempos de chegada e o que cada posição vê. Uso: node scripts/rodar.mjs scripts/conferir-mapa.ts de_mirage
import { Mapa, dentro, dist, type Ponto } from '../src/motor/mapa';
import { lerMapa } from './ler-mapa';
const m = new Mapa(lerMapa(process.argv[2] ?? 'de_mirage')), j = m.json, faca = 250 * 0.0254;
const pontos: [string, Ponto][] = [];
const varrer = (o: unknown, n: string): void => { if (Array.isArray(o) && o.length === 2 && o.every((v) => typeof v === 'number')) pontos.push([n, o as unknown as Ponto]); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (k !== 'olhar') varrer(v, `${n}.${k}`); };
varrer(j.spawns, 'spawn'); varrer(j.defesa, 'defesa'); varrer(j.ataque, 'ataque'); for (const z of ['A', 'B'] as const) varrer(j.bombs[z].centro, `bomb${z}`);
let ruins = 0;
for (const [n, p] of pontos) for (const [s, o] of [['TR', j.spawns.TR[0]!], ['CT', j.spawns.CT[0]!]] as const) if (!m.livre(...p) || !m.caminho(...o, ...p)) { ruins++; console.log('RUIM', n, p, 'de', s, m.livre(...p) ? 'sem caminho' : 'fora do chão'); }
const tempo = (o: Ponto, d: Ponto) => { let t = 0, [x, y] = o; for (const [a, b] of m.caminho(...o, ...d) ?? []) { t += dist(x, y, a, b); [x, y] = [a, b]; } return `${t.toFixed(0)} m, ${(t / faca).toFixed(1)} s`; };
console.log(`${pontos.length} pontos, ${ruins} ruins. Correndo com a faca:`);
for (const z of ['A', 'B'] as const) for (const l of ['TR', 'CT'] as const) console.log(` ${l} -> bomb ${z}: ${tempo(j.spawns[l][0]!, j.bombs[z].centro)}`);
console.log(` TR -> topo do meio: ${tempo(j.spawns.TR[0]!, j.ataque.meio.espera[0]!)}; CT -> janela: ${tempo(j.spawns.CT[0]!, j.defesa.meio[0]!.p)}; TR -> palácio: ${tempo(j.spawns.TR[0]!, j.ataque.flanco!.A.entrada)}`);
const v = (a: Ponto, b: Ponto) => (m.ve(...a, ...b) ? 'v' : '.');
for (const [z, l] of Object.entries(j.defesa)) for (const d of l) console.log(z.padEnd(6), d.nome.padEnd(16), m.nomeArea(...d.p).padEnd(13), 'olhar', v(d.p, d.olhar), ...(z === 'A' || z === 'B' ? ['entradas', j.ataque[z].entrada.map((e) => v(d.p, e)).join(''), 'c4', v(d.p, j.bombs[z].centro), 'flanco', v(d.p, j.ataque.flanco![z].entrada)] : ['esperaTR', j.ataque.meio.espera.map((e) => v(d.p, e)).join('')]));
for (const z of ['A', 'B'] as const) console.log(z, 'pós-plante vê a C4:', j.ataque[z].pos.map((p) => v(p, j.bombs[z].centro)).join(''), '| espera exposta à defesa:', j.ataque[z].espera.map((p) => (j.defesa[z].some((d) => m.ve(...d.p, ...p)) ? 'sim' : 'não')).join(' '), '| plante livre:', (() => { let n = 0; for (let y = 0; y < j.altura; y++) for (let x = 0; x < j.largura; x++) if (dentro(j.bombs[z].plante, x, y) && m.livre(x, y)) n++; return n; })(), 'm²');
