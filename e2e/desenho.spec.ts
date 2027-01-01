import { expect, test, type Page } from '@playwright/test';
import { existsSync } from 'node:fs';

const conferir = async (page: Page, nome: string) => {
  await page.screenshot({ path: `test-results/desenho-${nome}.png` });
  expect(await page.evaluate(() => ({
    largura: document.documentElement.scrollWidth > innerWidth,
    botoes: [...document.querySelectorAll('button, select, input')].filter((b) => b.getClientRects().length && b.getBoundingClientRect().height < 43.5).map((b) => b.textContent),
    texto: [...document.querySelectorAll('main *')].filter((e) => e.childElementCount === 0 && e.textContent && !e.closest('svg') && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => e.textContent),
  })), nome).toEqual({ largura: false, botoes: [], texto: [] });
};
const guardadas = (page: Page) => page.evaluate(() => new Promise<{ nome: string; rotas: number[][][]; granadas: unknown[]; bomb: string; seg: number }[]>((ok, erro) => {
  const a = indexedDB.open('csmanager'); a.onerror = () => erro(a.error);
  a.onsuccess = () => { const r = a.result.transaction('dados').objectStore('dados').get('taticas'); r.onsuccess = () => { a.result.close(); ok(r.result?.dados ?? []); }; r.onerror = () => erro(r.error); };
}));
/** Toca no canvas numa fração da largura e da altura. */
const tocar = async (page: Page, u: number, v: number) => { const c = (await page.locator('.lousa canvas').boundingBox())!; await page.mouse.click(c.x + c.width * u, c.y + c.height * v); };
const entrar = async (page: Page) => {
  await page.getByRole('button', { name: /Escolher time e jogar|Nova partida/ }).click();
  await page.getByRole('button', { name: /Furya|FURIA/ }).click();
  await page.getByRole('button', { name: /^Jogar contra/ }).click();
};

test('desenhar na partida: muda rota e granada, salva, joga e volta escolhida no round 2', async ({ page }) => {
  test.setTimeout(90_000);
  const erros: string[] = []; page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('./');
  await entrar(page);
  const ataque = await page.getByText('Vamos atacar').isVisible();
  await page.getByRole('button', { name: ataque ? 'Execute A' : 'Stack A', exact: true }).click();
  await page.getByRole('button', { name: 'Desenhar tática' }).click();
  await conferir(page, 'copia');
  const nome = page.getByLabel('Nome da tática'), salvar = page.getByRole('button', { name: 'Salvar tática' });
  await nome.fill('Surpresa');
  await expect(salvar).toBeEnabled();
  await page.getByRole('button', { name: /^Refazer/ }).click();
  await expect(salvar).toBeDisabled();
  await expect(page.getByRole('status')).toContainText('Toque onde');
  // Procura chão: o mapa próprio tem paredes, e nem todo toque vale.
  const falta = page.locator('.vagas button').first();
  for (const [u, v] of [[0.5, 0.5], [0.45, 0.6], [0.6, 0.45], [0.35, 0.5], [0.55, 0.7]] as const) { if (!(await falta.textContent())!.includes('Falta')) break; await tocar(page, u, v); }
  await expect(falta).not.toContainText('Falta');
  await page.getByRole('group', { name: 'O que desenhar' }).getByRole('button', { name: /^HE/ }).click();
  await tocar(page, 0.52, 0.42);
  await expect(page.getByRole('button', { name: 'Apagar granada' })).toBeVisible();
  await conferir(page, 'granada');
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByRole('button', { name: 'Apagar granada' })).toHaveCount(0);
  await salvar.click();
  await expect(page.getByRole('button', { name: /^Surpresa/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('img', { name: /Surpresa desenhada no mapa/ })).toBeVisible();
  await conferir(page, 'escolhida');
  await expect.poll(async () => (await guardadas(page)).map((t) => t.nome)).toEqual(['Surpresa']);
  await page.getByRole('button', { name: 'Jogar round' }).click();
  await expect(page.getByLabel('Plano do round')).toContainText('Surpresa', { timeout: 15_000 });
  await page.getByRole('button', { name: 'Pular' }).click();
  await page.getByRole('button', { name: 'Próximo round' }).click({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: /^Surpresa/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Apagar', exact: true }).click();
  await page.getByRole('button', { name: 'Apagar mesmo?' }).click();
  await expect(page.getByRole('button', { name: /^Surpresa/ })).toHaveCount(0);
  expect(erros).toEqual([]);
});

test('Minhas táticas: do branco, com arrastar, zoom e descartar', async ({ page }) => {
  const erros: string[] = []; page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('./');
  await page.getByRole('button', { name: 'Minhas táticas' }).click();
  await conferir(page, 'lista-vazia');
  await page.getByRole('button', { name: 'Desenhar ataque' }).click();
  await page.getByRole('button', { name: 'Alvo B' }).click();
  await page.getByRole('button', { name: 'Entrar depois' }).click();
  await page.getByRole('button', { name: 'Dar a C4' }).click();
  await expect(page.locator('.vagas button').first()).toContainText('Leva a C4');
  await expect(page.getByRole('button', { name: 'Finta', exact: true })).toBeDisabled();
  await page.locator('.vagas button').nth(2).click();
  await page.getByRole('button', { name: 'Finta', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('faz barulho no A');
  await expect(page.locator('.vagas button').nth(2)).toContainText('Finta');
  await expect(page.getByRole('button', { name: 'Dar a C4' })).toBeDisabled();
  await page.getByLabel('Partir de uma tática pronta').selectOption({ label: 'Fake A, vai B' });
  await page.locator('.vagas button').filter({ hasText: 'Finta' }).first().click();
  await conferir(page, 'finta');
  // Arrasta o último ponto da rota de quem está escolhido: a posição guardada muda.
  await page.getByRole('button', { name: 'Salvar tática' }).click();
  await expect.poll(async () => (await guardadas(page)).length).toBe(1);
  const antes = (await guardadas(page))[0]!; expect(antes.bomb).toBe('B');
  await page.getByRole('button', { name: /^Editar/ }).click();
  await page.getByRole('button', { name: 'Aproximar' }).click();
  await page.getByRole('button', { name: 'Afastar' }).click();
  const c = (await page.locator('.lousa canvas').boundingBox())!;
  let moveu = false;
  // O e2e não sabe onde o ponto está na tela: varre o mapa até pegar um.
  for (let v = 0.1; v < 0.95 && !moveu; v += 0.045) for (let u = 0.05; u < 0.98 && !moveu; u += 0.08) {
    await page.mouse.move(c.x + c.width * u, c.y + c.height * v); await page.mouse.down(); await page.mouse.move(c.x + c.width * u + 14, c.y + c.height * v, { steps: 2 }); await page.mouse.up();
    moveu = await page.getByRole('button', { name: 'Desfazer' }).isEnabled();
  }
  expect(moveu).toBe(true);
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await page.getByRole('button', { name: 'Descartar?' }).click();
  expect((await guardadas(page))[0]).toEqual(antes);
  await page.getByRole('button', { name: /^Editar/ }).click();
  await page.getByLabel('Partir de uma tática pronta').selectOption({ label: 'Em branco' });
  await expect(page.getByRole('button', { name: 'Salvar tática' })).toBeDisabled();
  await conferir(page, 'branco');
  await page.setViewportSize({ width: 844, height: 390 });
  await conferir(page, 'deitado');
  await page.setViewportSize({ width: 360, height: 640 });
  await conferir(page, 'pequeno');
  expect(erros).toEqual([]);
});

// Só no computador que tem o pacote.
test('desenho nos mapas do pacote local', async ({ page }) => {
  test.setTimeout(90_000);
  test.skip(!existsSync('pacote-cs2.zip'), 'sem pacote-cs2.zip nesta máquina');
  const erros: string[] = []; page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('/');
  await page.getByLabel('Arquivo do pacote CS2').setInputFiles('pacote-cs2.zip');
  await expect(page.getByText('Pacote importado:')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Minhas táticas' }).click();
  for (const mapa of ['Mirage', 'Nuke']) {
    await page.getByRole('button', { name: mapa }).click();
    for (const l of ['ataque', 'defesa']) {
      await page.getByRole('button', { name: `Desenhar ${l}` }).click();
      await page.waitForTimeout(500);
      await conferir(page, `${mapa}-${l}`);
      if (l === 'ataque') { await page.getByRole('button', { name: 'Aproximar' }).click(); await page.getByRole('button', { name: 'Aproximar' }).click(); await page.waitForTimeout(100); await conferir(page, `${mapa}-zoom`); }
      await page.getByRole('button', { name: 'Salvar tática' }).click();
    }
  }
  await conferir(page, 'lista');
  expect(erros).toEqual([]);
});
