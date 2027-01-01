import { expect, test, type Page } from '@playwright/test';

const entrar = async (page: Page, time: RegExp) => {
  await page.getByRole('button', { name: 'Escolher time e jogar' }).click();
  await page.getByRole('button', { name: time }).click();
  await page.getByRole('button', { name: /^Jogar contra/ }).click();
};

test('começa em poucos toques, mostra o round ao vivo e guarda a partida', async ({ page }) => {
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  await page.goto('./');
  await page.getByRole('button', { name: 'Escolher time e jogar' }).click(); // 1º toque
  await page.screenshot({ path: 'test-results/times.png' });
  await page.getByRole('button', { name: /Furya/ }).click(); // 2º toque
  await page.screenshot({ path: 'test-results/ficha.png', fullPage: true });
  await page.getByRole('button', { name: /^Jogar contra/ }).click(); // 3º toque
  await page.screenshot({ path: 'test-results/tatica.png', fullPage: true });
  await page.getByRole('button', { name: 'Jogar round' }).click(); // 4º toque
  await expect(page.getByTestId('relogio')).toContainText('1:4', { timeout: 15_000 });
  await page.screenshot({ path: 'test-results/aovivo.png' });
  // O técnico já decidiu: a tela mostra o plano, sem botão de ordem.
  await expect(page.getByLabel('Plano do round')).toContainText(/Default|2-1-2/);
  await expect(page.getByRole('button', { name: /Ataca|Reforça|salva/ })).toHaveCount(0);
  await page.getByRole('button', { name: '4x' }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'test-results/aovivo2.png' });
  // Um round curto pode acabar sozinho antes do toque.
  const pular = page.getByRole('button', { name: 'Pular' });
  await expect(pular.or(page.getByText(/Round (nosso|deles)/)).first()).toBeVisible();
  if (await pular.isVisible()) await pular.click({ timeout: 5000 }).catch(() => {});
  await expect(page.getByText(/Round (nosso|deles)/)).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: 'test-results/resumo.png' });
  await page.getByRole('button', { name: 'Próximo round' }).click();
  await expect(page.getByText('round 2')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: /Continuar: \d a \d, round 2/ })).toBeVisible();
  expect(erros).toEqual([]);
});

test('todas as táticas abrem no quadro, no ataque e na defesa', async ({ browser, baseURL }) => {
  const erros: string[] = [], lados = new Set<string>();
  // O lado é sorteado: recomeça até ver os dois.
  for (let k = 0; k < 12 && lados.size < 2; k++) {
    const ctx = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } }), page = await ctx.newPage();
    page.on('pageerror', (e) => erros.push(e.message));
    await page.goto('./');
    await entrar(page, /Furya/);
    const lado = (await page.getByText(/Vamos (atacar|defender)/i).textContent())!;
    if (lados.has(lado)) { await ctx.close(); continue; }
    lados.add(lado);
    const botoes = page.locator('.taticas button'), n = await botoes.count();
    expect(n).toBeGreaterThanOrEqual(9);
    for (let i = 0; i < n; i++) { await botoes.nth(i).click(); await expect(botoes.nth(i)).toHaveClass(/ativo/); }
    await ctx.close();
  }
  expect(lados.size).toBe(2);
  expect(erros).toEqual([]);
});

test('uma partida inteira, do primeiro round ao placar final', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('./');
  await entrar(page, /paiNN/);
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
  await expect(page.getByRole('button', { name: 'Escolher time e jogar' })).toBeVisible();
});

test('partida na horizontal cabe na tela', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('./');
  await entrar(page, /Furya/);
  await page.getByRole('button', { name: 'Jogar round' }).click();
  await expect(page.getByTestId('relogio')).toContainText('1:4', { timeout: 15_000 });
  await page.screenshot({ path: 'test-results/horizontal.png' });
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(390);
});

test('no computador o cenário 3D carrega e ocupa a tela', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  // A capa já carrega o mapa.
  const mapa = page.waitForResponse((r) => r.url().endsWith('/mapas/miragem.webp') && r.ok());
  await page.goto('./');
  await entrar(page, /Furya/);
  await page.getByRole('button', { name: 'Jogar round' }).click();
  await mapa;
  await expect(page.getByTestId('relogio')).toContainText('1:4', { timeout: 15_000 });
  await page.getByRole('button', { name: '4x' }).click();
  await page.waitForTimeout(3500);
  await page.screenshot({ path: 'test-results/computador.png' });
});

test('câmera no jogador, visão do time e replay do round', async ({ page }) => {
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('./');
  await entrar(page, /Furya/);
  await page.getByRole('tab', { name: /Ajustes/ }).click();
  await expect(page.getByLabel('Tempo para decidir')).toBeVisible();
  await expect(page.getByLabel('Arma de FallyN')).toBeVisible();
  await page.getByRole('tab', { name: /Compra/ }).click();
  await page.getByRole('button', { name: 'Eco' }).click();
  await page.getByRole('button', { name: 'Jogar round' }).click();
  await expect(page.getByTestId('relogio')).toContainText('1:5', { timeout: 15_000 });
  // Parado logo na saída: ninguém se viu ainda, e o round não acaba antes de conferir o resto.
  await page.getByRole('button', { name: 'Pausar' }).click();
  const eu = page.locator('.equipe').first().getByRole('button', { name: /Câmera em/ }).first();
  await eu.click();
  await expect(eu).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Seguir a ação' }).click();
  await expect(eu).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Só o que vemos' }).click();
  await expect(page.getByText('Fora de vista').first()).toBeVisible();
  await page.getByRole('button', { name: 'Pular' }).click();
  await page.getByRole('button', { name: 'Rever o round' }).click({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Pausar' }).click();
  await page.getByRole('button', { name: 'Próximo lance' }).click();
  await expect.poll(async () => Number(await page.getByLabel('Momento do round').inputValue())).toBeGreaterThan(20);
  await page.screenshot({ path: 'test-results/replay.png' });
  await page.getByRole('button', { name: 'Fechar' }).click();
  await page.getByRole('button', { name: 'Próximo round' }).click();
  await expect(page.getByText('round 2')).toBeVisible();
  expect(erros).toEqual([]);
});

test('tela baixa: cada tela abre do começo e a lista de mortes deixa o mapa à vista', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('./');
  const rolagem = () => page.evaluate(() => scrollY);
  const entrar = page.getByRole('button', { name: 'Escolher time e jogar' });
  await expect(entrar).toBeEnabled();
  await page.evaluate(() => scrollTo(0, 9999));
  expect(await rolagem()).toBeGreaterThan(0);
  await entrar.click();
  await expect(page.getByRole('button', { name: /Furya/ })).toBeVisible();
  expect(await rolagem()).toBe(0);
  await page.getByRole('button', { name: /Furya/ }).click();
  await page.getByRole('button', { name: /^Jogar contra/ }).click();
  await page.getByRole('button', { name: 'Sem dicas' }).click();
  await page.getByRole('button', { name: 'Jogar round' }).click();
  await page.getByRole('button', { name: '4x' }).click();
  await expect(page.locator('.feed li').last()).toBeVisible({ timeout: 30_000 });
  const pular = page.getByRole('button', { name: 'Pular', exact: true }), proximo = page.getByRole('button', { name: 'Próximo round' });
  expect(await page.locator('.feed li:visible').count()).toBeLessThanOrEqual(2);
  if (await pular.isVisible()) await pular.click().catch(() => {});
  await proximo.waitFor({ timeout: 15_000 });
  await page.evaluate(() => scrollTo(0, 9999));
  expect(await rolagem()).toBeGreaterThan(0);
  await proximo.click();
  await expect(page.getByRole('button', { name: 'Jogar round' })).toBeVisible();
  expect(await rolagem()).toBe(0);
});

test('tela ainda sem tamanho não quebra o desenho', async ({ page }) => {
  const erros: string[] = []; page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('./');
  await entrar(page, /Furya/);
  // Esconde a tela do round antes de ela existir, como acontece por um instante em aparelho lento.
  await page.addStyleTag({ content: '.palco canvas { height: 0 !important; }' });
  await page.getByRole('button', { name: 'Jogar round' }).click();
  await expect(page.getByTestId('relogio')).toContainText('1:5', { timeout: 15_000 });
  await page.waitForTimeout(1500);
  expect(erros).toEqual([]);
});
