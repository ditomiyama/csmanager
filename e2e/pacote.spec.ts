import { expect, test } from '@playwright/test';
import { existsSync } from 'node:fs';
import { mapaInventado, zipDe } from '../testes/mapa-real';

const arquivo = (b: Uint8Array, name = 'pacote-cs2.zip') => ({ name, mimeType: 'application/zip', buffer: Buffer.from(b) });
const escolher = async (page: import('@playwright/test').Page, mapa: string) => {
  await page.getByRole('button', { name: /Escolher time e jogar|Nova partida/ }).click();
  await page.getByRole('button', { name: /Furya/ }).click();
  await page.getByRole('group', { name: 'Mapa' }).getByRole('button', { name: mapa }).click();
  await expect(page.getByRole('button', { name: mapa })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /^Jogar contra/ }).click();
};

test('pacote CS2: recusa arquivo errado, importa, fica no aparelho e pode ser removido', async ({ page, context }) => {
  const erros: string[] = []; page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('/');
  const campo = page.getByLabel('Arquivo do pacote CS2');
  await expect(page.getByText('Sem o pacote CS2')).toBeVisible();
  await campo.setInputFiles(arquivo(Buffer.from('isto não é zip')));
  await expect(page.getByText('não é um zip válido')).toBeVisible();
  await expect(page.getByText('Sem o pacote CS2')).toBeVisible();
  await campo.setInputFiles(arquivo(zipDe(mapaInventado())));
  await expect(page.getByText('Pacote importado: Inventado')).toBeVisible();
  // Um pacote ruim depois do bom não estraga o que já está guardado.
  await campo.setInputFiles(arquivo(zipDe(mapaInventado(), { versao: 99 })));
  await expect(page.getByText('Atualize o jogo')).toBeVisible();
  await expect(page.getByText('Mapas do CS2 neste aparelho: Inventado')).toBeVisible();
  await expect(page.getByTestId('estado-offline')).toHaveText('Pronto para abrir sem internet', { timeout: 30_000 });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('Mapas do CS2 neste aparelho: Inventado')).toBeVisible();
  await context.setOffline(false);
  await page.getByRole('button', { name: 'Remover o pacote' }).click();
  await page.getByRole('button', { name: 'Remover mesmo' }).click();
  await expect(page.getByText('Sem o pacote CS2')).toBeVisible();
  expect(erros).toEqual([]);
});

// Só no computador de quem gerou o pacote: o arquivo não vai para o repositório.
for (const [nome, pasta] of [['Mirage', 'mirage'], ['Dust II', 'dust2'], ['Inferno', 'inferno'], ['Ancient', 'ancient'], ['Anubis', 'anubis'], ['Cache', 'cache'], ['Nuke', 'nuke']] as const) test(`${nome} do pacote local: importa, escolhe o mapa e joga um round`, async ({ page }) => {
  test.setTimeout(90_000);
  test.skip(!existsSync('pacote-cs2.zip'), 'sem pacote-cs2.zip nesta máquina');
  const erros: string[] = []; page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('/');
  await page.getByLabel('Arquivo do pacote CS2').setInputFiles('pacote-cs2.zip');
  await expect(page.getByText('Pacote importado: Ancient, Anubis, Cache, Dust II, Inferno, Mirage, Nuke')).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: 'test-results/pacote-inicio.png', fullPage: true });
  await escolher(page, nome);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `test-results/${pasta}-tatica.png`, fullPage: true });
  await page.getByRole('button', { name: /^(Execute A|Stack A)$/ }).click();
  await expect(page.getByRole('img', { name: new RegExp(`no mapa ${nome}`) })).toBeVisible();
  await page.screenshot({ path: `test-results/${pasta}-tatica2.png` });
  await page.getByRole('button', { name: 'Jogar round' }).click();
  await expect(page.getByLabel('Partida vista de cima')).toBeVisible();
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: '4x' }).click();
  for (const [k, s] of [[1, 1500], [2, 4000], [3, 4000]] as const) { await page.waitForTimeout(s); await page.screenshot({ path: `test-results/${pasta}-${k}.png` }); }
  expect(erros).toEqual([]);
});
