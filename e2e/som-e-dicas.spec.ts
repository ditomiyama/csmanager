import { expect, test, type Page } from '@playwright/test';

const abrir = async (page: Page) => {
  // Conta cada voz que o jogo manda tocar.
  await page.addInitScript(() => {
    const w = window as unknown as { vozes: number }; w.vozes = 0;
    for (const k of [AudioBufferSourceNode, OscillatorNode]) { const o = k.prototype.start; k.prototype.start = function (this: AudioScheduledSourceNode, ...a: []) { w.vozes++; return o.apply(this, a); } as typeof o; }
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'Escolher time e jogar' }).click();
  await page.getByRole('button', { name: /Furya/ }).click();
  await page.getByRole('button', { name: /^Jogar contra/ }).click();
};
const vozes = (page: Page) => page.evaluate(() => (window as unknown as { vozes: number }).vozes);

test('dicas da primeira partida: seguem o jogo, não travam nada e não voltam', async ({ page }) => {
  await abrir(page);
  const dica = page.getByRole('complementary', { name: 'Dica' });
  await expect(dica).toContainText('Escolha a tática');
  await dica.getByRole('button', { name: 'Entendi' }).click();
  await expect(dica).toContainText('auxiliar já fez as compras');
  // Quem joga sem ler tudo recebe a dica da tela em que está.
  await page.getByRole('button', { name: 'Jogar round' }).click();
  await expect(dica).toContainText('IGL segue a sua tática');
  await dica.getByRole('button', { name: 'Sem dicas' }).click();
  await expect(dica).toHaveCount(0);
  await page.getByRole('button', { name: 'Pular', exact: true }).click();
  await page.getByRole('button', { name: 'Próximo round' }).click({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Jogar round' })).toBeVisible();
  await expect(dica).toHaveCount(0);
});

test('o round tem som, o mudo cala tudo e fica guardado', async ({ page }) => {
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await abrir(page);
  await page.getByRole('button', { name: 'Jogar round' }).click();
  await page.getByRole('button', { name: '2x' }).click();
  await expect.poll(() => vozes(page), { timeout: 30_000 }).toBeGreaterThan(20);
  // Parado, para o round não acabar antes do Pular.
  await page.getByRole('button', { name: 'Pausar' }).click();
  await page.getByRole('button', { name: 'Desligar o som' }).click();
  await page.getByRole('button', { name: 'Pular', exact: true }).click();
  const antes = await vozes(page);
  await page.getByRole('button', { name: 'Próximo round' }).click({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Jogar round' }).click();
  await expect(page.getByRole('button', { name: 'Ligar o som' })).toBeVisible();
  await page.waitForTimeout(6000);
  expect(await vozes(page)).toBe(antes);
  expect(erros).toEqual([]);
});
