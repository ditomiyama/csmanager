// Imprime a planta em texto e o tempo de caminhada entre pontos importantes. Uso: node scripts/rodar.mjs scripts/planta.ts [mapa]
import { readFileSync } from 'node:fs';
import { Mapa, dist, type MapaJson, type Ponto } from '../src/motor/mapa';
const j = JSON.parse(readFileSync(`mapas/${process.argv[2] ?? 'miragem'}.json`, 'utf8')) as MapaJson, m = new Mapa(j);
const g = Array.from({ length: j.altura }, (_, y) => Array.from({ length: j.largura }, (_, x) => ' ox'[[1, 0, 2].indexOf(m.celulas[y * j.largura + x]!)]!.replace('o', '.')));
const marca = (ps: Ponto[], c: string) => { for (const [x, y] of ps) { if (!m.livre(x, y)) console.log('EM PAREDE', c, x, y); g[Math.floor(y)]![Math.floor(x)] = c; } };
for (const [k, c] of [['A', 'a'], ['B', 'b']] as const) { marca(j.ataque[k].espera, 'e'); marca(j.ataque[k].entrada, 'n'); marca(j.ataque[k].pos, 'p'); marca([...j.ataque[k].smokes, ...j.ataque[k].molotovs, ...j.ataque[k].flashes], 's'); marca(j.defesa[k].map((d) => d.p), c); marca([j.bombs[k].centro], c.toUpperCase()); }
marca(j.defesa.meio.map((d) => d.p), 'm'); marca(j.defesa.avanco.map((d) => d.p), 'v'); marca(j.ataque.meio.espera, 'e'); marca([j.ataque.meio.paraA, j.ataque.meio.paraB, ...j.ataque.meio.smokes, ...(j.ataque.meio.entraA ?? []), ...(j.ataque.meio.entraB ?? [])], '+'); for (const f of Object.values(j.ataque.flanco ?? {})) marca([f.espera, f.via, f.entrada], 'f'); marca(j.spawns.TR, 'T'); marca(j.spawns.CT, 'C');
console.log(g.map((l, y) => String(y).padStart(2) + ' ' + l.join('')).join('\n'));
const anda = (...ps: Ponto[]) => { let t = 0; for (let i = 1; i < ps.length; i++) { const c = m.caminho(...ps[i - 1]!, ...ps[i]!); if (!c) return 'sem caminho'; let p = ps[i - 1]!; for (const q of c) { t += dist(...p, ...q); p = q; } } return `${t.toFixed(0)} m`; };
for (const k of ['A', 'B'] as const) console.log(k, 'TR direto', anda(j.spawns.TR[0]!, j.bombs[k].centro), '| pela rota', anda(j.spawns.TR[0]!, j.ataque[k].espera[0]!, j.bombs[k].centro), '| CT', anda(j.spawns.CT[0]!, j.bombs[k].centro));
