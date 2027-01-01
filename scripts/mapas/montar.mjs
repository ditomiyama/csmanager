// Junta grade, táticas e radar em pacote-cs2/<mapa>/ (fora do git). Uso: node scripts/mapas/montar.mjs de_mirage
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
const id = process.argv[2] ?? 'de_mirage', P = `pacote-cs2/${id}/`, g = JSON.parse(readFileSync(P + 'grade.json')), t = await import(`./taticas/${id}.mjs`), M = 0.0254;
const semNome = g.nomes.filter((n) => n && !t.lugares[n]); if (semNome.length) throw new Error('Lugar sem tradução: ' + semNome);
// Célula sem nome fica com o do vizinho mais perto.
const nome = g.nome.slice(), onde = new Map(g.idx.map((i, k) => [i, k]));
for (let mudou = true; mudou;) { mudou = false; const copia = nome.slice(); g.idx.forEach((i, k) => { if (g.nomes[copia[k]]) return; for (const d of [1, -1, g.l, -g.l]) { const q = onde.get(i + d); if (q !== undefined && g.nomes[copia[q]]) { nome[k] = copia[q]; mudou = true; return; } } }); }
const r = (v) => Math.round(v * 1000) / 1000;
writeFileSync(P + 'mapa.json', JSON.stringify({
  id, nome: t.nome, largura: g.l, altura: g.h, areas: [], coberturas: [], neutras: t.neutras, ...t.tatica,
  real: { ...(g.anexo && { anexo: g.anexo }), ...(g.mais && { mais: g.mais }), idx: g.idx, z: g.z, passa: g.passa, ...(g.baixo && { baixo: g.baixo }), baixas: g.baixas, nomes: g.nomes.map((n) => t.lugares[n] ?? ''), nome, radar: { x: r((g.radar.pos_x - g.x0) * M), y: r((g.y1 - g.radar.pos_y) * M), lado: r(1024 * g.radar.scale * M) }, ...(existsSync(P + 'cenario.webp') && { cenario: JSON.parse(readFileSync(P + 'cenario.json')) }) },
}));
// Dobro do tamanho: no celular o radar aparece ampliado.
await sharp(`pacote-cs2/baixado/${id}/${g.anexo ? 'junto' : id}.png`).resize(2048, 2048, { kernel: 'lanczos3' }).modulate({ brightness: 1.55, saturation: 1.3 }).webp({ quality: 86, alphaQuality: 90 }).toFile(P + 'radar.webp');
console.log(`${id}: mapa.json e radar.webp prontos`);
