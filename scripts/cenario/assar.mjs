// Renderiza os mapas em 3D e grava a imagem que o jogo usa.
// Uso: npm run cenario -- [mapa] [rascunho]
import { readdirSync, mkdirSync, statSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const args = process.argv.slice(2), rascunho = args.includes('rascunho'), nome = args.find((a) => a !== 'rascunho');
const mapas = readdirSync('mapas').map((f) => f.replace('.json', '')).filter((m) => !nome || m === nome);
const srv = await createServer({ configFile: false, root: process.cwd(), logLevel: 'error', server: { port: 5199 } });
await srv.listen();
const nav = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
mkdirSync('public/mapas', { recursive: true });
mkdirSync('test-results', { recursive: true });
let erro = false;
for (const m of mapas) {
  const t = Date.now(), pg = await nav.newPage();
  pg.on('console', (c) => { if (c.type() !== 'debug') console.log(`[${m}]`, c.text()); });
  pg.on('pageerror', (e) => { erro = true; console.log('ERRO', e.message); });
  await pg.goto(`http://localhost:5199/scripts/cenario/index.html?mapa=${m}&px=${rascunho ? 12 : 21}&passes=${rascunho ? 14 : 60}`);
  await pg.waitForFunction(() => globalThis.pronto !== undefined, null, { timeout: 1_500_000 });
  const url = await pg.evaluate(() => globalThis.pronto);
  const png = Buffer.from(url.split(',')[1], 'base64');
  const saida = rascunho ? `test-results/cenario-${m}.png` : `public/mapas/${m}.webp`;
  await (rascunho ? sharp(png).png() : sharp(png).webp({ quality: 82, effort: 6 })).toFile(saida);
  console.log(saida, `${Math.round(statSync(saida).size / 1024)} KB em ${Math.round((Date.now() - t) / 1000)} s`);
  await pg.close();
}
await nav.close(); await srv.close();
process.exit(erro ? 1 : 0);
