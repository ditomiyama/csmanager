import { defineConfig } from '@playwright/test';

// Testa o site que está no ar. Uso: npm run e2e:publicado
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 2,
  timeout: 60_000,
  use: { baseURL: 'https://csmanager.extrafy.com.br/', viewport: { width: 390, height: 844 }, channel: 'chrome', launchOptions: { args: ['--disable-gpu'] } },
});
