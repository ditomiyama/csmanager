import { expect, test } from '@playwright/test';

test('abre, guarda a cópia e funciona sem internet', async ({ page, context }) => {
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'CS Manager' })).toBeVisible();
  await expect(page.getByTestId('estado-offline')).toHaveText('Pronto para abrir sem internet', { timeout: 30_000 });
  await page.screenshot({ path: 'test-results/inicio.png' });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'CS Manager' })).toBeVisible();
  await expect(page.getByTestId('estado-offline')).toContainText('Sem internet');
  await page.getByRole('button', { name: 'Escolher time e jogar' }).click();
  await expect(page.getByRole('button', { name: /Furya/ })).toBeVisible();
  expect(erros).toEqual([]);
});

test('manifesto é instalável, com ícones que existem', async ({ page, request }) => {
  await page.goto('./');
  const href = await page.locator('link[rel=manifest]').getAttribute('href');
  const url = new URL(href!, page.url());
  const m = await (await request.get(url.href)).json();
  expect(m.display).toBe('fullscreen');
  expect(m.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true);
  for (const i of m.icons) {
    const r = await request.get(new URL(i.src, url).href);
    expect(r.headers()['content-type']).toContain('image/png');
  }
  const largura = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(largura).toBeLessThanOrEqual(390);
});
