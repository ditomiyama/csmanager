# Decisões

## Cenário dos mapas (pedido do usuário em 29/12/2026: "quero todos os mapas desse jeito")
- Cada mapa é um cenário 3D montado a partir de `mapas/<id>.json` (prédios, cômodos, coberturas, objetos) e renderizado no computador com `npm run cenario -- <id>`. O jogo recebe só a imagem (`public/mapas/<id>.webp`), para ficar leve no celular.
- `src/render/projecao.ts` é a câmera única: cenário e jogadores usam a mesma conta. Mudou o mapa ou a projeção, tem de renderizar de novo.
- TR é laranja e CT é azul no mapa e nos cartões; a cor do time fica na camisa do retrato. Os retratos são inventados a partir do id, sem foto.
- Tudo é modelado por código, sem copiar arte de outro jogo. Objetos pequenos junto das paredes são só enfeite.

- **29/12/2026, partida em Canvas 2D.** São 10 bonecos e poucos efeitos por quadro; não compensa carregar o PixiJS.
- **29/12/2026, `base` do Vite = `/`.** O jogo é publicado no GitHub Pages com o domínio próprio `csmanager.extrafy.com.br`, escolhido pelo dono do projeto. Sem o domínio, a base teria de voltar a ser `/csmanager/`.
- **29/12/2026, atualização por aviso.** O service worker usa `prompt`; `ControleAtualizacao` segura o aviso enquanto houver partida.
- **29/12/2026, testes de navegador.** Localmente usam o Chrome instalado; no GitHub Actions, o Chromium do Playwright.
- **29/12/2026, map pool de referência.** Ancient, Anubis, Cache, Dust II, Inferno, Mirage e Nuke (Cache entrou no lugar da Overpass em 08/07/2026). Fonte: https://turbosmurfs.gg/article/cs2-map-pool
- **29/12/2026, paredes no JSON do mapa.** O arquivo descreve o chão (`areas`) e as `coberturas`; tudo que não é chão é parede. Fica mais simples de desenhar e impossível de deixar buraco.
- **29/12/2026, malha de navegação em grade de 1 m**, com A* e suavização.
- **29/12/2026, números das armas.** Preço e recompensa conferidos em duas fontes. Dano, cadência, precisão e duração de utilitários não foram confirmados na web; estão em `naoConfirmado` no `regras.json`.
- **29/12/2026, conflito entre fontes.** Vale o elenco e a pontuação de data mais nova entre a Valve e a HLTV. Elenco incompleto na Valve não substitui um completo.
- **29/12/2026, rating recente de outro site.** É levado para a escala da HLTV por média e desvio dos jogadores que têm os dois números, e só depois entra com peso 70%.
- **29/12/2026, times brasileiros extras.** Imperial, DENDELE, paiN, Fluxo, BESTIA (elenco brasileiro) e Galorys, com elenco da Valve.
