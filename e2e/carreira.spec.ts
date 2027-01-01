import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const vigiar = (page: Page) => { const erros: string[] = []; page.on('pageerror', (e) => erros.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); }); return erros; };
/** Nada estoura a largura, texto de 14px para cima, botões de 44px. */
const conferir = async (page: Page, nome: string) => {
  await page.screenshot({ path: `test-results/carreira-${nome}.png`, fullPage: true });
  expect(await page.evaluate(() => ({
    largura: document.documentElement.scrollWidth > innerWidth,
    botoes: [...document.querySelectorAll('button, select, summary')].filter((b) => b.getClientRects().length && b.getBoundingClientRect().height < 43.5).map((b) => b.textContent),
    texto: [...document.querySelectorAll('main *')].filter((e) => e.childElementCount === 0 && e.textContent && !e.closest('svg') && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => e.textContent),
  })), nome).toEqual({ largura: false, botoes: [], texto: [] });
};

test('carreira: do início ao primeiro round em 4 toques, guarda no meio do mapa', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'Nova carreira' }).click(); // 1
  await conferir(page, 'escolha');
  await page.getByRole('button', { name: /Furya/ }).click(); // 2
  await conferir(page, 'modo');
  await page.getByRole('button', { name: 'Começar jogando' }).click(); // 3
  await page.getByRole('button', { name: 'Jogar round' }).click(); // 4
  await expect(page.getByTestId('relogio')).toContainText('1:4', { timeout: 15_000 });
  await page.getByRole('button', { name: 'Pular' }).click();
  await page.getByRole('button', { name: 'Próximo round' }).click({ timeout: 15_000 });
  await expect(page.getByText('round 2')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: /Furya.*Temporada 1, semana 1/ }).click();
  await expect(page.getByRole('button', { name: /^Continuar: \d a \d/ })).toBeVisible();
  await conferir(page, 'duelo');
  // A placa do clube fica no topo da página e sobe com ela, sem cobrir nada.
  const placa = page.locator('.placa-clube'), y = async () => (await placa.boundingBox())!.y;
  expect(await placa.evaluate((e) => { const r = e.getBoundingClientRect(), n = e.nextElementSibling!.getBoundingClientRect(); return [Math.round(r.top + scrollY), Math.round(r.width) === innerWidth, n.top >= r.bottom - 1]; })).toEqual([0, true, true]);
  await page.evaluate(() => scrollTo(0, 300));
  expect(await y()).toBeLessThan(-200);
  await page.screenshot({ path: 'test-results/carreira-rolada.png' });
  await page.evaluate(() => scrollTo(0, 0));
  await page.getByRole('button', { name: /^Continuar/ }).click();
  await expect(page.getByText('round 2')).toBeVisible();
  expect(erros).toEqual([]);
});

test('carreira: auxiliar joga, todas as abas, contratação, base e exportação', async ({ page, browser, baseURL }) => {
  test.setTimeout(120_000);
  const erros = vigiar(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'Nova carreira' }).click();
  await page.getByRole('button', { name: /Fundar meu clube/ }).click();
  await page.getByLabel('Nome do clube').fill('Trovão');
  await page.getByText('Mundo congelado').click();
  await conferir(page, 'proprio');
  await page.getByRole('button', { name: 'Conhecer o clube' }).click();
  await conferir(page, 'semana');
  const aba = (n: string) => page.getByRole('navigation').getByRole('button', { name: n }).click();
  await aba('Mercado');
  await conferir(page, 'mercado');
  await page.getByLabel('Situação').selectOption('livres');
  await page.locator('.elenco li button').first().click();
  await conferir(page, 'negocio');
  for (let i = 0; i < 4; i++) { await page.getByRole('button', { name: /Fazer proposta|Aceitar ou propor/ }).click(); if (await page.getByText('Já está no seu elenco.').isVisible()) break; }
  await expect(page.getByText('Já está no seu elenco.')).toBeVisible();
  await aba('Elenco');
  await expect(page.getByText('Banco (1 de 3)')).toBeVisible();
  await page.locator('.elenco li button').first().click();
  await conferir(page, 'elenco');
  await aba('Semana');
  await page.getByRole('button', { name: 'Avançar' }).click();
  const auxiliar = page.getByRole('button', { name: 'Deixar com o auxiliar' });
  // A última divisão folga de vez em quando.
  for (let i = 0; i < 3 && !(await auxiliar.isVisible()); i++) await page.getByRole('button', { name: /Avançar|Fechar a semana/ }).click();
  await auxiliar.click();
  await page.getByRole('button', { name: 'Seguir a carreira' }).click({ timeout: 60_000 });
  await expect(page.locator('.noticias')).toContainText(/Trovão (vence|perde)/);
  await conferir(page, 'depois');
  await aba('Tabelas');
  await conferir(page, 'ranking');
  await page.getByLabel('Mostrar').selectOption({ label: 'Liga Cais (a sua)' });
  await conferir(page, 'liga');
  await aba('Clube');
  await conferir(page, 'clube');
  // Uma tática desenhada vai junto no arquivo e volta num aparelho vazio.
  await page.getByRole('button', { name: 'Sair para o início' }).click();
  await page.getByRole('button', { name: 'Minhas táticas' }).click();
  await page.getByRole('button', { name: 'Desenhar ataque' }).click();
  await page.getByLabel('Nome da tática').fill('Viajante');
  await page.getByRole('button', { name: 'Salvar tática' }).click();
  await expect(page.getByText('Viajante')).toBeVisible();
  await page.getByRole('button', { name: 'Voltar' }).click();
  await page.locator('.espacos .abrir').first().click();
  await aba('Clube');
  const baixa = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar carreira' }).click();
  const arq = await (await baixa).path();
  await page.getByRole('button', { name: 'Sair para o início' }).click();
  await page.getByLabel('Arquivo de carreira').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(page.getByText(/não é uma carreira/)).toBeVisible();
  const outro = await (await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } })).newPage();
  await outro.goto('./');
  await outro.getByLabel('Arquivo de carreira').setInputFiles(arq);
  await expect(outro.getByText('Carreira importada no espaço 1, com 1 tática sua.')).toBeVisible();
  await outro.screenshot({ path: 'test-results/importada.png', fullPage: true });
  await outro.getByRole('button', { name: 'Minhas táticas' }).click();
  await expect(outro.getByText('Viajante')).toBeVisible();
  await outro.context().close();
  await page.getByLabel('Arquivo de carreira').setInputFiles(arq);
  // No mesmo aparelho, a tática já existe e não repete.
  await expect(page.getByText('Carreira importada no espaço 2.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Trovão/ })).toHaveCount(2);
  await conferir(page, 'inicio');
  await page.getByRole('button', { name: 'Apagar' }).first().click();
  await page.getByRole('button', { name: 'Apagar mesmo' }).click();
  await expect(page.getByRole('button', { name: /Trovão/ })).toHaveCount(1);
  expect(erros).toEqual([]);
});

for (const nome of ['mundial', 'demitido', 'veterano'])
  test(`carreira adiantada: ${nome}`, async ({ page }) => {
    const erros = vigiar(page);
    await page.goto('./');
    await page.getByLabel('Arquivo de carreira').setInputFiles({ name: 'c.json', mimeType: 'application/json', buffer: readFileSync(`node_modules/.cache/csmanager/carreira-${nome}.json`) });
    await page.locator('.espacos .abrir').click();
    await conferir(page, nome);
    if (nome === 'demitido') {
      await page.getByRole('button', { name: 'Assumir' }).first().click();
      await expect(page.getByRole('button', { name: /Avançar|Jogar/ })).toBeVisible();
    } else {
      const aba = (n: string) => page.getByRole('navigation').getByRole('button', { name: n }).click();
      await aba('Tabelas');
      if (nome === 'mundial') await page.getByLabel('Mostrar').selectOption({ label: 'Mundial de Outono' }); else await page.getByLabel('Mostrar').selectOption('jogadores');
      await conferir(page, `${nome}-tabela`);
      await aba('Clube'); await conferir(page, `${nome}-clube`);
      await aba('Mercado'); await conferir(page, `${nome}-mercado`);
      await aba('Elenco'); await conferir(page, `${nome}-elenco`);
    }
    expect(erros).toEqual([]);
  });
