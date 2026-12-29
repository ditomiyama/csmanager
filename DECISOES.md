# Decisões

- **29/12/2026, partida em Canvas 2D.** São 10 bonecos e poucos efeitos por quadro; não compensa carregar o PixiJS.
- **29/12/2026, `base` do Vite = `/csmanager/`.** É o nome do repositório no GitHub. Se ele mudar, mude em `vite.config.ts` e `playwright.config.ts`.
- **29/12/2026, atualização por aviso.** O service worker usa `prompt`; `ControleAtualizacao` segura o aviso enquanto houver partida.
- **29/12/2026, testes de navegador.** Localmente usam o Chrome instalado; no GitHub Actions, o Chromium do Playwright.
- **29/12/2026, map pool de referência.** Ancient, Anubis, Cache, Dust II, Inferno, Mirage e Nuke (Cache entrou no lugar da Overpass em 08/07/2026). Fonte: https://turbosmurfs.gg/article/cs2-map-pool
