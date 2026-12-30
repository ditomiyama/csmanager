# Fotos dos jogadores

Pessoas inventadas, montadas em 3D com o material do [MakeHuman](http://www.makehumancommunity.org) (CC0, uso livre) e fotografadas com three.js.
Só o número da foto entra no sorteio do rosto: ele não sabe quem é o jogador e não usa foto de ninguém.

1. Numa pasta fora do projeto, baixe:
   - `makehuman_system_assets_cc0.zip` de `files1.makehumancommunity.org/asset_packs/makehuman_system_assets/` e extraia `hair`, `eyebrows`, `eyelashes`, `eyes`, `skins/*_male` e `clothes/male_casualsuit06` em `pacote/`;
   - `base.obj` de `makehuman/data/3dobjs/` do repositório `makehumancommunity/makehuman`;
   - `makehuman/data/targets/` do mesmo repositório em `repo/makehuman/data/targets/`.
2. `node scripts/retratos/preparar.mjs <pasta>`
3. `node scripts/retratos/assar.mjs <pasta> prova 0 12` mostra 12 em `test-results/retratos.png`.
4. `node scripts/retratos/assar.mjs <pasta> lote 0 288` faz todas (uns 20 minutos; pode parar e continuar).
5. `node scripts/retratos/montar.mjs <pasta>` grava `public/rostos/` e `src/dados/rostos.json`.
