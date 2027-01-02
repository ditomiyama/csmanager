// Baixa as fotos dos jogadores pela API da Cito para pacote-cs2/baixado/fotos-cito/, fora do git. Chave em pacote-cs2/chave-cito.txt. Pula o que já tem.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const D = 'pacote-cs2/baixado/fotos-cito', K = readFileSync('pacote-cs2/chave-cito.txt', 'utf8').trim(), chave = (s) => s.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');
mkdirSync(D, { recursive: true });
async function pedir(u, headers) {
  for (let n = 0; n < 3; n++) { const r = await fetch(u, { headers }); if (r.status !== 429) { if (!r.ok) throw new Error(`${u.split('?')[0]}: ${r.status}`); return r; } const s = +(r.headers.get('retry-after') || 30); if (s > 300) break; await new Promise((q) => setTimeout(q, s * 1000)); }
  throw new Error('A Cito pediu para parar. Tente mais tarde.');
}
const ids = Object.keys(JSON.parse(readFileSync('src/dados/apelidos.json', 'utf8')).jogadores).filter((id) => !existsSync(`${D}/${id}.webp`)), fila = [];
// Cada 10 jogadores gastam uma chamada do mês.
for (let i = 0; i < ids.length; i += 50) {
  const lote = ids.slice(i, i + 50), r = await pedir(`https://api.citoapi.com/api/v1/cs2/players?ids=${lote.join(',')}`, { 'x-api-key': K });
  for (const p of (await r.json()).data) { const id = lote.includes(p.slug) ? p.slug : chave(p.nickname); if (lote.includes(id) && p.imageUrl && !p.imageIsPlaceholder) fila.push([id, p.imageUrl]); else console.log(`sem foto: ${p.nickname}`); }
  console.log(`${Math.min(i + 50, ids.length)}/${ids.length}, restam ${r.headers.get('x-ratelimit-monthly-remaining')} chamadas no mês`);
}
// A chave não vai no pedido da imagem: o endereço é público.
await Promise.all([0, 1, 2].map(async () => { for (let x; (x = fila.shift());) writeFileSync(`${D}/${x[0]}.webp`, Buffer.from(await (await pedir(x[1])).arrayBuffer())); }));
