# Progresso

A especificação completa está em `PROMPT-cs-manager.md`.

## Fase 1, base: falta publicar

Feito e testado no computador:
- Projeto, tela inicial, manifesto, ícones, abertura sem internet (Playwright, 390x844).
- Aviso de versão nova que espera a partida acabar.

Falta:
- Enviar o workflow (o login do GitHub precisa do escopo `workflow`).
- Ativar o GitHub Pages (repositório privado exige plano pago; a alternativa é torná-lo público).
- Testar instalação e abertura sem internet em um celular de verdade.

## Fase 2, motor e mapa Miragem: pronta

- 1.000 rounds sem travar e resultado idêntico com a mesma semente (`testes/motor`).
- `npm run medir` (times iguais, todas as táticas): CT vence 47,3%, 6,7 kills por round, 27% de trades, 52% de headshots.
- Pendente para a Fase 5: rushA, splitB e executeA vencem demais (66 a 71%); plante em 84% dos rounds é mais alto que no jogo real.

## Fase 3, partida jogável: em andamento

## Fases 4 a 8: não iniciadas

## Observações

- Rode os testes com `npm test`, não com `npx vitest`: com a pasta aberta em `c:` minúsculo o Vitest falha (ver `scripts/testar.mjs`).
