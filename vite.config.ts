import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import pacote from './package.json' with { type: 'json' };

// Domínio próprio no GitHub Pages: https://csmanager.extrafy.com.br/
const base = '/';

export default defineConfig({
  base,
  define: { __VERSAO__: JSON.stringify(pacote.version) },
  worker: { format: 'es' },
  test: { include: ['testes/**/*.test.ts'] },
  plugins: [
    preact(),
    VitePWA({
      // "prompt": quem decide a hora de atualizar é o jogador, nunca no meio da partida.
      registerType: 'prompt',
      includeAssets: ['icones/apple-touch-icon.png', 'icones/icone.svg'],
      manifest: {
        name: 'CS Manager: o técnico',
        short_name: 'CS Manager',
        description: 'Seja o técnico de um time profissional. Jogo de fã.',
        lang: 'pt-BR',
        start_url: base,
        scope: base,
        display: 'fullscreen',
        display_override: ['fullscreen', 'standalone'],
        orientation: 'any',
        background_color: '#15120f',
        theme_color: '#15120f',
        categories: ['games', 'sports'],
        icons: [
          { src: 'icones/icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icones/icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icones/icone-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,json,woff2}'],
        maximumFileSizeToCacheInBytes: 4_000_000,
        // Dados diários: rede primeiro, última cópia guardada quando offline.
        globIgnores: ['data/**'],
        navigateFallback: `${base}index.html`,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/data/'),
            handler: 'NetworkFirst',
            options: { cacheName: 'dados-diarios', networkTimeoutSeconds: 4 },
          },
        ],
      },
    }),
  ],
});
