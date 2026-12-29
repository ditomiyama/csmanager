# Progresso

A especificação completa está em `PROMPT-cs-manager.md`.

## Fase 1, base: falta publicar

Feito e testado no computador:
- Projeto, tela inicial, manifesto, ícones, abertura sem internet (Playwright, 390x844).
- Aviso de versão nova que espera a partida acabar.

Repositório público e GitHub Pages ativo com o domínio csmanager.extrafy.com.br.

Falta:
- Criar na Cloudflare o CNAME csmanager para ditomiyama.github.io e depois ligar o HTTPS obrigatório no Pages.
- Testar instalação e abertura sem internet em um celular de verdade.

## Fase 2, motor e mapa Miragem: pronta

- 1.000 rounds sem travar e resultado idêntico com a mesma semente (`testes/motor`).
- `npm run medir` (times iguais, todas as táticas): CT vence 47,3%, 6,7 kills por round, 27% de trades, 52% de headshots.
- Pendente para a Fase 5: rushA, splitB e executeA vencem demais (66 a 71%); plante em 84% dos rounds é mais alto que no jogo real.

## Fase 3, partida jogável: pronta no computador

- Tática, compra com drop, ajustes por jogador, 2 ordens por round, 4 pausas, leitura do adversário, resumo, prorrogação e save após cada round.
- Partida inteira jogada do começo ao fim por teste de navegador (`e2e/partida.spec.ts`).

Falta da seção 3 e 4 do prompt:
- Criar e salvar táticas desenhando no mapa, e replay (Fase 7).
- Som (Fase 8).
- 3 espaços de save e exportar/importar: hoje há um só, da partida avulsa (Fase 6).
- Escolher à mão quem segura cada bomb: hoje isso vem da função do jogador.
- Medir quadros por segundo em celular de verdade.

## Fases 4 a 8: não iniciadas

Os dois times atuais são inventados. Nenhum dado real foi usado ainda.
Para a Fase 5: medir o rating médio por função em muitas partidas (em jogos isolados varia demais para concluir algo).

## Observações

- Rode os testes com `npm test`, não com `npx vitest`: com a pasta aberta em `c:` minúsculo o Vitest falha (ver `scripts/testar.mjs`).
