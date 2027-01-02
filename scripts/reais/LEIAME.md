# Nomes, logos e fotos reais

Só vão para o `pacote-cs2.zip`, de uso particular. Nada daqui entra no repositório ou no site, que seguem com os nomes, escudos e retratos do jogo.

1. `node scripts/reais/baixar.mjs` baixa as fotos livres do Wikimedia Commons e as logos listadas em `fontes.json`. O Commons pede pausas de até 10 minutos; pode rodar de novo, que ele pula o que já tem.
   `node scripts/reais/cito.mjs` baixa as fotos de estúdio pela API da Cito, com a chave em `pacote-cs2/chave-cito.txt`. Elas valem mais que as do Commons. Para atualizar uma, apague o arquivo em `pacote-cs2/baixado/fotos-cito/`. Não repasse o pacote: os direitos das fotos são dos times e fotógrafos.
2. Para usar uma foto sua, ponha `<id>.jpg`, `.png` ou `.webp` em `pacote-cs2/baixado/fotos-minhas/`. O id é o nick em minúsculas, sem símbolos (`kscerato`, `m0nesy`). Ela vale mais que a baixada. O recorte é um quadrado a partir do topo.
3. `node scripts/reais/montar.mjs` recorta as fotos e clareia as logos pretas, que sumiriam no fundo escuro.
4. `node scripts/mapas/empacotar.mjs` gera o pacote.

Em `fontes.json`, `recortes` é [centro x, centro y, lado], em fração da largura e da altura. Foto sem recorte fica de fora.

Não usar: Liquipedia (o robots.txt proíbe robôs do Claude), bo3.gg e HLTV (barram acesso automático).
