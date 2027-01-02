// Cria pacote-cs2.zip com os mapas prontos (fora do git). Uso: node scripts/mapas/empacotar.mjs
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { strToU8, zipSync } from 'fflate';
const mapas = readdirSync('pacote-cs2').filter((m) => existsSync(`pacote-cs2/${m}/mapa.json`));
if (!mapas.length) throw new Error('Nenhum mapa pronto em pacote-cs2/. Rode scripts/mapas/gerar.mjs antes.');
const a = { 'pacote.json': strToU8(JSON.stringify({ jogo: 'csmanager-cs2', versao: 1, criado: new Date().toISOString().slice(0, 10), mapas })) };
for (const m of mapas) for (const f of ['mapa.json', 'visao.bin', 'radar.webp', 'cenario.webp']) if (f !== 'cenario.webp' || existsSync(`pacote-cs2/${m}/${f}`)) a[`${m}/${f}`] = new Uint8Array(readFileSync(`pacote-cs2/${m}/${f}`));
// Nomes, logos e fotos reais, se já foram montados (scripts/reais).
if (existsSync('pacote-cs2/reais/reais.json')) { a['reais.json'] = new Uint8Array(readFileSync('pacote-cs2/reais/reais.json')); for (const p of ['logos', 'fotos']) for (const f of readdirSync(`pacote-cs2/reais/${p}`)) a[`reais/${p}/${f}`] = new Uint8Array(readFileSync(`pacote-cs2/reais/${p}/${f}`)); }
// Sons do CS2, se já foram montados (scripts/sons).
if (existsSync('pacote-cs2/sons')) for (const f of readdirSync('pacote-cs2/sons')) a[`sons/${f}`] = new Uint8Array(readFileSync(`pacote-cs2/sons/${f}`));
const z = zipSync(a, { level: 9 });
writeFileSync('pacote-cs2.zip', z);
console.log(`pacote-cs2.zip: ${mapas.join(', ')}, ${(z.length / 1e6).toFixed(1)} MB`);
