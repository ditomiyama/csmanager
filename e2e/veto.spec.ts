import { expect, test, type Page } from '@playwright/test';
import { unzipSync, zipSync, strToU8 } from 'fflate';
import { existsSync, readFileSync } from 'node:fs';
import { mapaInventado, zipDe } from '../testes/mapa-real';

const NOMES = ['Alfa', 'Beta', 'Gama', 'Delta', 'Eco', 'Fogo', 'Gelo'];
/** Sete cópias do mapa inventado: o veto é testado sem nada do CS2. */
function sete(): Uint8Array {
  const a: Record<string, Uint8Array> = {};
  for (const nome of NOMES) Object.assign(a, unzipSync(zipDe({ ...mapaInventado(), id: nome.toLowerCase(), nome })));
  a['pacote.json'] = strToU8(JSON.stringify({ jogo: 'csmanager-cs2', versao: 1, criado: '2026-01-01', mapas: NOMES.map((n) => n.toLowerCase()) }));
  return zipSync(a);
}
const conferir = async (page: Page, nome: string) => {
  await page.screenshot({ path: `test-results/veto-${nome}.png` });
  expect(await page.evaluate(() => ({
    largura: document.documentElement.scrollWidth > innerWidth,
    botoes: [...document.querySelectorAll('button')].filter((b) => b.getClientRects().length && b.getBoundingClientRect().height < 43.5).map((b) => b.textContent),
    texto: [...document.querySelectorAll('main *')].filter((e) => e.childElementCount === 0 && e.textContent && !e.closest('svg') && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => e.textContent),
  })), nome).toEqual({ largura: false, botoes: [], texto: [] });
};
const importar = async (page: Page, zip: string | Uint8Array) => {
  await page.goto('/');
  await page.getByLabel('Arquivo do pacote CS2').setInputFiles(typeof zip === 'string' ? zip : { name: 'pacote-cs2.zip', mimeType: 'application/zip', buffer: Buffer.from(zip) });
  await expect(page.getByText('Pacote importado:')).toBeVisible({ timeout: 20_000 });
};
/** Quantas jogadas do veto já estão gravadas no aparelho. */
const gravados = (page: Page) => page.evaluate(() => new Promise<number>((ok, erro) => {
  const a = indexedDB.open('csmanager');
  a.onerror = () => erro(a.error);
  a.onsuccess = () => { const r = a.result.transaction('dados').objectStore('dados').get('carreira-1'); r.onsuccess = () => { a.result.close(); ok(r.result?.dados?.serie?.veto?.feitos.length ?? 0); }; r.onerror = () => erro(r.error); };
}));
/** Faz o veto à mão até o fim. Devolve quantas vezes foi a minha vez. */
const vetar = async (page: Page, nome: string) => {
  const joga = page.locator('.rodape .principal'), fim = page.getByRole('heading', { name: 'Mapas definidos' });
  let n = 0;
  while (!(await fim.isVisible())) {
    const ct = page.getByRole('button', { name: 'Começar de CT' });
    if (await ct.isVisible()) { await conferir(page, `${nome}-lado`); await ct.click(); }
    else { await page.locator('.cartas button:not([disabled])').first().click(); if (!n) await conferir(page, `${nome}-vez`); await page.locator('.rodape .principal').click(); }
    expect(++n).toBeLessThan(12);
  }
  await conferir(page, `${nome}-fim`);
  return joga;
};

test('veto: do primeiro toque ao mapa escolhido, guarda no meio, e treino de mapa', async ({ page }) => {
  const erros: string[] = []; page.on('pageerror', (e) => erros.push(e.message));
  await importar(page, sete());
  await page.getByRole('button', { name: 'Nova carreira' }).click();
  await page.getByRole('button', { name: /Furya|FURIA/ }).click();
  await page.getByRole('button', { name: 'Conhecer o clube' }).click();
  await page.getByRole('button', { name: 'Mapa', exact: true }).click();
  await page.getByRole('group', { name: 'Mapa do treino' }).getByRole('button', { name: /Gama/ }).click();
  await conferir(page, 'treino');
  await page.getByRole('button', { name: 'Avançar' }).click();
  await expect(page.getByText('Os mapas saem do veto.')).toBeVisible();
  await page.getByRole('button', { name: 'Ir para o veto' }).click();
  // Líder do ranking começa tirando dois.
  await page.getByRole('button', { name: /Alfa/ }).click();
  await page.getByRole('button', { name: 'Tirar Alfa' }).click();
  await expect(page.getByText(/Tirado por (Furya|FURIA)/)).toHaveCount(1);
  // Recarregar no mesmo instante do toque interromperia a gravação: espera o veto chegar ao banco.
  await expect.poll(() => gravados(page)).toBe(1);
  await page.reload();
  await page.locator('.espacos .abrir').first().click();
  await page.getByRole('button', { name: 'Ir para o veto' }).click();
  await expect(page.getByText(/Tirado por (Furya|FURIA)/)).toHaveCount(1);
  const joga = await vetar(page, 'md1');
  const mapa = (await joga.textContent())!.replace('Jogar em ', '');
  await page.getByRole('button', { name: 'Voltar' }).click();
  await expect(page.locator('.serie li')).toHaveCount(1);
  await expect(page.locator('.serie')).toContainText(mapa);
  await conferir(page, 'semana');
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  await expect(page.getByRole('img', { name: new RegExp(`no mapa ${mapa}`) })).toBeVisible();
  expect(erros).toEqual([]);
});

test('veto: Começar jogando com os mapas importados continua em 4 toques', async ({ page }) => {
  await importar(page, sete());
  await page.getByRole('button', { name: 'Nova carreira' }).click();
  await page.getByRole('button', { name: /Furya|FURIA/ }).click();
  await page.getByRole('button', { name: 'Começar jogando' }).click();
  await page.getByRole('button', { name: 'Jogar round' }).click();
  await expect(page.getByLabel('Partida vista de cima')).toBeVisible();
});

test('veto da final MD5 com o pacote local', async ({ page }) => {
  test.skip(!existsSync('pacote-cs2.zip'), 'sem pacote-cs2.zip nesta máquina');
  const erros: string[] = []; page.on('pageerror', (e) => erros.push(e.message));
  await importar(page, 'pacote-cs2.zip');
  await page.getByLabel('Arquivo de carreira').setInputFiles({ name: 'c.json', mimeType: 'application/json', buffer: readFileSync('node_modules/.cache/csmanager/carreira-mundial.json') });
  await page.locator('.espacos .abrir').first().click();
  await page.getByRole('button', { name: 'Ir para o veto' }).click();
  await expect(page.locator('.cartas img')).toHaveCount(7, { timeout: 20_000 });
  await vetar(page, 'md5');
  await page.getByRole('button', { name: 'Voltar' }).click();
  await expect(page.locator('.serie li')).toHaveCount(5);
  await conferir(page, 'md5-semana');
  expect(erros).toEqual([]);
});
