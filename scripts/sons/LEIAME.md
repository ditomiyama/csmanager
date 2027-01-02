# Sons do CS2

Só vão para o `pacote-cs2.zip`, de uso particular. Sem eles, o jogo usa os sons feitos por código (`src/som/sintese.ts`).

1. Baixe o [DepotDownloader](https://github.com/SteamRE/DepotDownloader). O acesso é anônimo, o mesmo que a Valve dá a quem monta servidor de CS2.
2. Ponha `game/csgo/pak01_dir.vpk` num `lista.txt` e rode `DepotDownloader -app 730 -depot 2347770 -filelist lista.txt -dir cs2`.
3. `node scripts/sons/montar.mjs cs2/game/csgo --lista` diz quais outros arquivos baixar (uns 1,7 GB). Troque o `lista.txt` por eles e baixe.
4. `node scripts/sons/montar.mjs cs2/game/csgo` corta os sons e grava em `pacote-cs2/sons/`. Depois, `node scripts/mapas/empacotar.mjs`.
5. Apague a pasta `cs2`.
