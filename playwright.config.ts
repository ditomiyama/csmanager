import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 3,
  timeout: 30_000,
  use: {
    baseURL: 'http://localhost:4173/',
    viewport: { width: 390, height: 844 },
    // No computador usa o Chrome instalado; no GitHub Actions, o Chromium do Playwright.
    // Com GPU, a captura de tela do Chrome falha de vez em quando nesta máquina.
    launchOptions: { args: ['--disable-gpu'] },
    channel: process.env.CI ? undefined : 'chrome',
  },
  webServer: {
    command: 'npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173/',
    reuseExistingServer: false,
  },
});
