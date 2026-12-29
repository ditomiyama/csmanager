import { expect, test } from '@playwright/test';

test('começa em poucos toques, mostra o round ao vivo e guarda a partida', async ({ page }) => {
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  await page.goto('./');
  await page.getByRole('button', { name: /Jacaré/ }).click(); // 1º toque
  await page.screenshot({ path: 'test-results/tatica.png', fullPage: true });
  await page.getByRole('button', { name: 'Jogar round' }).click(); // 2º toque
  await expect(page.getByTestId('relogio')).toContainText('1:4', { timeout: 15_000 });
  await page.screenshot({ path: 'test-results/aovivo.png' });
  await page.getByRole('button', { name: '4x' }).click();
  await page.getByRole('button', { name: /Rotaciona/ }).click();
  await expect(page.getByText('1 ordem restante')).toBeVisible();
  await page.waitForTimeout(4000);
  await page.screenshot({ path: 'test-results/aovivo2.png' });
  await page.getByRole('button', { name: 'Pular' }).click();
  await expect(page.getByText(/Round (nosso|deles)/)).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: 'test-results/resumo.png' });
  await page.getByRole('button', { name: 'Próximo round' }).click();
  await expect(page.getByText('round 2')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: /Continuar: \d a \d, round 2/ })).toBeVisible();
  expect(erros).toEqual([]);
});

test('uma partida inteira, do primeiro round ao placar final', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('./');
  await page.getByRole('button', { name: /Granito/ }).click();
  for (let i = 0; i < 80; i++) {
    await page.getByRole('button', { name: 'Auxiliar decide' }).click();
    await page.getByRole('button', { name: 'Pular' }).click();
    const seguir = page.getByRole('button', { name: /Próximo round|Ver resultado final/ });
    await seguir.waitFor({ timeout: 15_000 });
    const fim = (await seguir.textContent())!.includes('final');
    await seguir.click();
    if (fim) break;
  }
  const placar = (await page.getByTestId('placar-final').textContent())!.match(/\d+/g)!.map(Number);
  expect(Math.max(...placar)).toBeGreaterThanOrEqual(13);
  await page.screenshot({ path: 'test-results/final.png', fullPage: true });
  await page.getByRole('button', { name: 'Voltar ao início' }).click();
  await expect(page.getByText('Escolha seu time')).toBeVisible();
});

test('partida na horizontal cabe na tela', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('./');
  await page.getByRole('button', { name: /Jacaré/ }).click();
  await page.getByRole('button', { name: 'Jogar round' }).click();
  await expect(page.getByTestId('relogio')).toContainText('1:4', { timeout: 15_000 });
  await page.screenshot({ path: 'test-results/horizontal.png' });
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(390);
});
