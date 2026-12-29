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

## Fases 2 a 8: não iniciadas

A tela inicial ainda não leva a nenhuma partida, e diz isso.

## Observações

- 29/12/2026: na primeira execução após o `npm install`, o Vitest rodando junto com o build falhou ao carregar o arquivo de teste. Não se repetiu em 3 tentativas; causa não confirmada.
