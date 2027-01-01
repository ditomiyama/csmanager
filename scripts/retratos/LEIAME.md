# Fotos dos jogadores

Pessoas inventadas, montadas em 3D com o material do [MakeHuman](http://www.makehumancommunity.org) (CC0, uso livre) e fotografadas com three.js.
O rosto sai de um sorteio pelo número da foto. Quem tem ficha em `parecidos.ts` recebe os traços gerais do jogador real (pele, cabelo, barba, óculos, idade). Nenhuma foto de pessoa real é usada.
Para mudar um jogador: edite a ficha, apague as três fotos dele em `<pasta>/fotos/` e repita os passos 4 e 5.

1. Numa pasta fora do projeto, baixe:
   - `makehuman_system_assets_cc0.zip` de `files1.makehumancommunity.org/asset_packs/makehuman_system_assets/` e extraia `hair`, `eyebrows`, `eyelashes`, `eyes`, `skins/*_male` e `clothes/male_casualsuit06` em `pacote/`;
   - `base.obj` de `makehuman/data/3dobjs/` do repositório `makehumancommunity/makehuman`;
   - `makehuman/data/targets/` do mesmo repositório em `repo/makehuman/data/targets/`.
2. `node scripts/retratos/preparar.mjs <pasta>`
3. `node scripts/retratos/assar.mjs <pasta> prova 0 12` mostra 12 em `test-results/retratos.png`.
4. `node scripts/retratos/assar.mjs <pasta> lote 0 288` faz todas (uns 20 minutos; pode parar e continuar).
5. `node scripts/retratos/montar.mjs <pasta>` grava `public/rostos/` e `src/dados/rostos.json`.
