import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { expect, test, type Page } from '@playwright/test';

/** Botões que ficam, mesmo em parte, na faixa da câmera e da barra de status. */
const noAlto = (page: Page, altura: number) => page.evaluate((h) => [...document.querySelectorAll('button, select')]
  .filter((b) => b.getClientRects().length && b.getBoundingClientRect().bottom > 0 && b.getBoundingClientRect().top < h).map((b) => b.textContent), altura);

for (const [nome, topo, modo] of [['câmera no topo', 59, 'standalone'], ['tela cheia sem margem informada', 40, 'fullscreen']] as const)
  test(`nada para tocar ou ler embaixo da barra do celular: ${nome}`, async ({ page }) => {
    page.setDefaultTimeout(20_000);
    const cdp = await page.context().newCDPSession(page);
    if (modo === 'standalone') await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: topo, bottom: 34 } } as never);
    // Sem janela o Chrome nunca responde "tela cheia": aqui a regra dela vale para a aba comum.
    else await page.route('**/*.css', async (r) => {
      const resp = await r.fetch(), css = await resp.text();
      expect(css).toMatch(/display-mode: ?fullscreen/);
      await r.fulfill({ response: resp, body: css.replace(/display-mode: ?fullscreen/g, 'display-mode:browser') });
    });
    await page.goto('./');
    const alto = async (alvo: string, foto: string) => {
      const y = await page.locator(alvo).first().evaluate((e) => { scrollTo(0, 0); return e.getBoundingClientRect().top; });
      await page.screenshot({ path: `test-results/topo-${modo}-${foto}.png` });
      expect(y, foto).toBeGreaterThanOrEqual(topo);
      expect(await noAlto(page, topo), foto).toEqual([]);
    };
    await alto('.capa small', 'inicio');
    await page.getByRole('button', { name: 'Nova carreira' }).click();
    await alto('.topo', 'escolha');
    await page.getByRole('button', { name: /Furya/ }).click();
    await page.getByRole('button', { name: 'Conhecer o clube' }).click();
    await alto('.placa-clube b', 'carreira');
    const jogar = page.getByRole('button', { name: /^Jogar/ });
    for (let i = 0; i < 3 && !(await jogar.isVisible()); i++) { await page.getByRole('button', { name: /Avançar|Fechar a semana/ }).click(); await page.waitForTimeout(300); }
    await jogar.click();
    await alto('.placar-topo b', 'tatica');
    await page.getByRole('button', { name: 'Jogar round' }).click();
    await alto('.placar .nome', 'aovivo');
    // O round ao vivo continua cabendo inteiro.
    expect(await page.locator('.controles').evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight)).toBe(true);
    // Num celular baixo a folga não pode sair do mapa.
    await page.setViewportSize({ width: 360, height: 640 });
    expect(await page.evaluate(() => [...document.querySelectorAll('.controles button')].filter((b) => b.scrollWidth > b.clientWidth || b.clientHeight < 44).map((b) => b.textContent))).toEqual([]);
    expect(await page.locator('.palco').evaluate((e) => e.clientHeight)).toBeGreaterThanOrEqual(120);
    if (modo === 'fullscreen') expect(await page.locator('.palco').evaluate((e) => e.clientHeight)).toBeGreaterThanOrEqual(160);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Pular' }).click();
    await page.getByRole('button', { name: 'Próximo round' }).waitFor({ timeout: 20_000 });
    await alto('.cartaz > *', 'fim');
  });

test('versão nova: o Atualizar fica embaixo, grande, e atualiza', async ({ page }) => {
  test.skip(!existsSync('dist/sw.js'), 'precisa do build local');
  let versao = 1;
  const tipos: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
  const srv = createServer((q, r) => {
    const p = decodeURIComponent(new URL(q.url!, 'http://x').pathname), arq = join('dist', p === '/' ? 'index.html' : p);
    if (!existsSync(arq)) { r.writeHead(404).end(); return; }
    r.writeHead(200, { 'content-type': tipos[extname(arq)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
    r.end(p === '/sw.js' ? `${readFileSync(arq, 'utf8')}\n// ${versao}` : readFileSync(arq));
  });
  await new Promise<void>((ok) => srv.listen(0, () => ok()));
  try {
    await page.goto(`http://localhost:${(srv.address() as AddressInfo).port}/`);
    await expect(page.getByTestId('estado-offline')).toHaveText('Pronto para abrir sem internet', { timeout: 30_000 });
    await page.reload();
    versao = 2;
    await page.reload();
    const botao = page.getByRole('button', { name: 'Atualizar', exact: true });
    await expect(botao).toBeVisible({ timeout: 20_000 });
    const c = (await botao.boundingBox())!;
    expect(c.height).toBeGreaterThanOrEqual(56);
    expect(c.width).toBeGreaterThan(300);
    expect(c.y).toBeGreaterThan(844 * 0.75);
    await page.screenshot({ path: 'test-results/atualizar.png' });
    // O fim da página não fica escondido atrás do aviso.
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    expect(await page.evaluate(() => document.querySelector('footer')!.getBoundingClientRect().bottom <= document.querySelector('.aviso')!.getBoundingClientRect().top)).toBe(true);
    const recarregou = page.waitForEvent('load');
    await botao.click();
    await recarregou;
    await expect(page.getByTestId('estado-offline')).toHaveText('Pronto para abrir sem internet');
    await expect(botao).toHaveCount(0);
  } finally { srv.closeAllConnections(); srv.close(); }
});
