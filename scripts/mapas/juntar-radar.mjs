// Mapa com um andar embaixo do outro: junta os dois radares numa imagem só, com o de baixo deslocado como na grade. Uso: node scripts/mapas/juntar-radar.mjs de_nuke
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
const id = process.argv[2], P = `pacote-cs2/baixado/${id}/`, g = JSON.parse(readFileSync(`pacote-cs2/${id}/grade.json`)), M = 0.0254, m = 1 / (g.radar.scale * M), N = 1024;
const cru = async (f) => (await sharp(P + f).ensureAlpha().raw().toBuffer({ resolveWithObject: true })).data;
const a = await cru(`${id}.png`), b = await cru(`${id}_lower.png`), px = (x, y) => [(x - (g.radar.pos_x - g.x0) * M) * m, (y - (g.y1 - g.radar.pos_y) * M) * m];
const [r0, r1, r2, r3] = g.anexo.r, [X0, Y0] = px(r0, r1), [X1, Y1] = px(r0 + r2, r1 + r3), sx = Math.round(g.anexo.dx * m), sy = Math.round(g.anexo.dy * m);
const perto = new Set(); for (const i of g.idx) { const x = i % g.l, y = Math.floor(i / g.l); if (x >= r0 && x < r0 + r2 && y >= r1 && y < r1 + r3) for (let b = -2; b <= 2; b++) for (let c = -2; c <= 2; c++) perto.add((y + b) * g.l + x + c); }
for (let y = Math.max(0, Math.floor(Y0)); y < Math.min(N, Y1); y++) for (let x = Math.max(0, Math.floor(X0)); x < Math.min(N, X1); x++) { const i = (y * N + x) * 4, u = x - sx, v = y - sy, k = (v * N + u) * 4; if (u < 0 || v < 0 || u >= N || v >= N) { a[i + 3] = 0; continue; }
  // Só perto do chão jogável de baixo: o radar repete ali a sala da rampa, que já está em cima.
  const gx = Math.floor(x / m + (g.radar.pos_x - g.x0) * M), gy = Math.floor(y / m + (g.y1 - g.radar.pos_y) * M); if (!perto.has(gy * g.l + gx)) { a[i + 3] = 0; continue; }
  // O radar de baixo traz o de cima quase transparente por trás: só vale o que é opaco.
  const forte = b[k + 3] > 150; for (let c = 0; c < 4; c++) a[i + c] = forte ? b[k + c] : 0; }
// O andar de cima (Heaven) não aparece no radar do CS2: entra como chão liso, só onde se anda.
for (const e of g.mais ?? []) for (const i of g.idx) { const x = i % g.l, y = Math.floor(i / g.l), [r0, r1, r2, r3] = e.r; if (x < r0 || y < r1 || x >= r0 + r2 || y >= r1 + r3) continue; const [u, v] = px(x, y); for (let q = Math.floor(v); q < v + m; q++) for (let p = Math.floor(u); p < u + m; p++) if (p >= 0 && q >= 0 && p < N && q < N) a.set([112, 116, 120, 255], (q * N + p) * 4); }
await sharp(a, { raw: { width: N, height: N, channels: 4 } }).png().toFile(P + 'junto.png'); console.log('junto.png', { sx, sy }, [X0, Y0, X1, Y1].map(Math.round));
