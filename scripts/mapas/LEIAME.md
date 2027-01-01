# Mapas com os dados do CS2

Tudo que vem do CS2 fica em `pacote-cs2/` e em `pacote-cs2.zip`. Os dois estão no `.gitignore` e nunca vão para o repositório nem para o site.

1. Baixe `navs.zip`, `images.zip`, `geometry.zip`, `map_data.json` e `callouts.json` da versão 2000955 de `pnxenopoulos/awpy-data` para `pacote-cs2/baixado/`.
2. Extraia `<mapa>.nav`, `<mapa>.png` e `<mapa>.mesh` em `pacote-cs2/baixado/<mapa>/`.
3. Marque as posições em `taticas/<mapa>.mjs`. `ver.mjs` mostra o radar com régua em metros.
4. Rode `node scripts/mapas/gerar.mjs <mapa>` e confira `pacote-cs2/conferir-grade.png`.
5. No jogo, vá ao fim da tela inicial, toque em Importar pacote CS2 e escolha o `pacote-cs2.zip`.

## Nuke
O andar de baixo fica à esquerda do de cima, e o Heaven, acima e à direita do A (`ANEXO` em `grade.mjs`). Depois da grade é preciso juntar os dois radares com `node scripts/mapas/juntar-radar.mjs de_nuke`; o `gerar.mjs` já faz isso.

## Cenário 3D
`node scripts/cenario/assar-real.mjs <mapa>` grava `cenario.webp` e `cenario.json` na pasta do mapa (uns 4 minutos; com `rascunho`, cerca de 1). Depois rode `montar.mjs` e `empacotar.mjs`. O `gerar.mjs` já faz tudo na ordem.
