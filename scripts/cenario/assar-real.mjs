// Cenário 3D dos mapas do CS2. Uso: node scripts/cenario/assar-real.mjs [de_mirage] [rascunho]
// Grava pacote-cs2/<mapa>/cenario.webp e cenario.json (fora do git). Rode antes de montar.mjs e empacotar.mjs.
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
const args = process.argv.slice(2), rascunho = args.includes('rascunho'), m = args.find((a) => a !== 'rascunho') ?? 'de_mirage', t = Date.now();
const srv = await createServer({ configFile: false, root: process.cwd(), logLevel: 'error', server: { port: 5199 }, optimizeDeps: { entries: ['scripts/cenario/*.html'] } }); await srv.listen();
const nav = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
// Mapa muito largo (Nuke) sai com menos pontos por metro: a imagem inteira precisa caber na memória do celular.
const largo = Math.min(22, Math.floor(3200 / (JSON.parse(readFileSync(`pacote-cs2/${m}/mapa.json`, 'utf8')).largura + 10))); let erro = '';
try {
  const pg = await nav.newPage(), falhou = new Promise((_, r) => pg.on('pageerror', (e) => r(e))); falhou.catch(() => {});
  pg.on('console', (c) => { if (c.type() !== 'debug') console.log(`[${m}]`, c.text().slice(0, 1500)); });
  await pg.goto(`http://localhost:5199/scripts/cenario/real.html?mapa=${m}&px=${rascunho ? 10 : largo}&passes=${rascunho ? 6 : 36}`);
  await Promise.race([falhou, pg.waitForFunction(() => globalThis.pronto !== undefined, null, { timeout: 1_200_000 })]);
  const { png, info } = JSON.parse(await pg.evaluate(() => globalThis.pronto)), img = sharp(Buffer.from(png.split(',')[1], 'base64'));
  mkdirSync('test-results', { recursive: true });
  const saida = rascunho ? `test-results/cenario-${m}.png` : `pacote-cs2/${m}/cenario.webp`;
  await (rascunho ? img.png() : img.webp({ quality: 84, effort: 5 })).toFile(saida);
  if (!rascunho) writeFileSync(`pacote-cs2/${m}/cenario.json`, JSON.stringify(info));
  console.log(saida, `${Math.round(statSync(saida).size / 1024)} KB em ${Math.round((Date.now() - t) / 1000)} s`);
} catch (e) { erro = String(e); console.log('ERRO', erro); }
await nav.close(); await srv.close(); process.exit(erro ? 1 : 0);
