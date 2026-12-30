// Fotografa pessoas inventadas. Uso: node scripts/retratos/assar.mjs <pasta> prova|lote [de] [ate]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
const [raiz, modo = 'prova', de = '0', ate = '12', muda = '{}'] = process.argv.slice(2), t0 = Date.now(), porta = 5198 + (+de % 7);
const srv = await createServer({ configFile: false, root: process.cwd(), logLevel: 'silent', server: { port: porta }, cacheDir: `node_modules/.vite-retratos-${porta}`, optimizeDeps: { entries: ['scripts/retratos/estudio.html'] } }); await srv.listen();
const nav = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let erro = '';
const bytes = (u) => Buffer.from(u.split(',')[1], 'base64');
try {
  const pg = await nav.newPage(); let rebenta; const falhou = new Promise((_, r) => { rebenta = r; }); falhou.catch(() => {});
  pg.on('pageerror', (e) => rebenta(e)); pg.on('console', (c) => { if (c.type() === 'error') console.log(c.text().slice(0, 300)); });
  await pg.route('**/mh/**', (r) => r.fulfill({ body: readFileSync(join(raiz, 'estudio', new URL(r.request().url()).pathname.slice(4))), contentType: r.request().url().endsWith('.json') ? 'application/json' : 'image/png' }));
  await pg.goto(`http://localhost:${porta}/scripts/retratos/estudio.html`);
  await Promise.race([falhou, pg.waitForFunction(() => globalThis.pronto, null, { timeout: 90_000 })]); console.log(`estúdio pronto em ${Date.now() - t0} ms`);
  const p = [], pasta = join(raiz, 'fotos'); mkdirSync(pasta, { recursive: true });
  for (let n = +de; n < +ate; n++) {
    // Em lote, cada foto fica em disco: se a máquina parar, continua de onde estava.
    if (modo === 'lote') { if (existsSync(join(pasta, `${n}.json`))) continue; const { foto, mascara, ...info } = await Promise.race([falhou, pg.evaluate((k) => globalThis.fotografar(k), n)]); writeFileSync(join(pasta, `${n}.png`), bytes(foto)); writeFileSync(join(pasta, `${n}-m.png`), bytes(mascara)); writeFileSync(join(pasta, `${n}.json`), JSON.stringify(info)); if (n % 20 === 0) console.log(n, `${Math.round((Date.now() - t0) / 1000)} s`); continue; }
    const r = await Promise.race([falhou, pg.evaluate(([k, m]) => globalThis.fotografar(k, m), [n, Array.isArray(JSON.parse(muda)) ? JSON.parse(muda)[n - +de] : JSON.parse(muda)])]); p.push(r); }
  console.log(`${p.length} fotos em ${Date.now() - t0} ms: ${p.map((x) => `${x.cabelo} ${x.ms}`).join(', ')}`);
  if (modo === 'prova') {
    const L = 320, C = 4, cor = [70, 120, 200], c = [];
    for (const [i, r] of p.entries()) {
      const f = await sharp(bytes(r.foto)).resize(L).ensureAlpha().raw().toBuffer(), m = await sharp(bytes(r.mascara)).resize(L).ensureAlpha().raw().toBuffer();
      for (let k = 0; k < L * L; k++) { const w = m[k * 4] / 255; for (let q = 0; q < 3; q++) f[k * 4 + q] = Math.round(f[k * 4 + q] * (1 - w + (w * cor[q]) / 255)); }
      c.push({ input: await sharp(f, { raw: { width: L, height: L, channels: 4 } }).png().toBuffer(), left: (i % C) * L, top: Math.floor(i / C) * L });
    }
    await sharp({ create: { width: L * C, height: L * Math.ceil(p.length / C), channels: 3, background: '#2b2521' } }).composite(c).png().toFile('test-results/retratos.png');
  }
} catch (e) { erro = String(e); console.log('ERRO', erro.slice(0, 1500)); }
await nav.close(); await srv.close(); process.exit(erro ? 1 : 0);
