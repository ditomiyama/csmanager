// Lugares perto de um ponto que veem os alvos dados. Uso: node scripts/rodar.mjs scripts/achar-posicao.ts <mapa> x,y raio alvoX,alvoY [...]
import { Mapa, dist, type Ponto } from '../src/motor/mapa';
import { lerMapa } from './ler-mapa';
const [id, c, raio, ...a] = process.argv.slice(2), m = new Mapa(lerMapa(id!)), pt = (s: string) => s.split(',').map(Number) as Ponto, o = pt(c!), alvos = a.map(pt), r = Number(raio);
const l: [number, Ponto, string][] = [];
for (let y = Math.floor(o[1] - r); y <= o[1] + r; y++) for (let x = Math.floor(o[0] - r); x <= o[0] + r; x++) { const p: Ponto = [x + 0.5, y + 0.5]; if (!m.livre(...p) || dist(...p, ...o) > r) continue; const v = alvos.map((q) => (m.ve(...p, ...q) ? 'v' : '.')).join(''); l.push([v.split('v').length - 1, p, `${v} parede ${[[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([u, w]) => !m.livre(p[0] + u!, p[1] + w!)).length} z ${m.alturaEm(...p).toFixed(1)}`]); }
l.sort((p, q) => q[0] - p[0] || dist(...p[1], ...o) - dist(...q[1], ...o)); for (const [, p, t] of l.slice(0, 14)) console.log(p.join(','), t);
