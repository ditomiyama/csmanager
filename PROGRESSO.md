# Progresso

A especificação completa está em `PROMPT-cs-manager.md`.

## Fase 1, base: publicada

No ar em https://csmanager.extrafy.com.br, com HTTPS obrigatório. Cada envio para `main` testa e publica.
`npm run e2e:publicado` roda os testes de navegador contra o site real (inclui abrir sem internet).

Falta: testar a instalação em um celular de verdade (Android e iPhone).

## Fase 2, motor e mapa Miragem: pronta

- 1.000 rounds sem travar e resultado idêntico com a mesma semente (`testes/motor`).
- `npm run medir` (times iguais, todas as táticas): CT vence 47,3%, 6,7 kills por round, 27% de trades, 52% de headshots.
- Pendente para a Fase 5: rushA, splitB e executeA vencem demais (66 a 71%); plante em 84% dos rounds é mais alto que no jogo real.

## Fase 3, partida jogável: pronta no computador

- Tática, compra com drop, ajustes por jogador, 4 pausas, leitura do adversário, resumo, prorrogação e save após cada round.
- Partida inteira jogada do começo ao fim por teste de navegador (`e2e/partida.spec.ts`).

Falta da seção 3 e 4 do prompt:
- Criar e salvar táticas desenhando no mapa, e replay (Fase 7).
- Som (Fase 8).
- 3 espaços de save e exportar/importar: hoje há um só, da partida avulsa (Fase 6).
- Escolher à mão quem segura cada bomb: hoje isso vem da função do jogador.
- Medir quadros por segundo em celular de verdade.

## Fase 4, dados reais: pronta

- 38 times (9 brasileiros) e 190 jogadores, com apelidos, escudos próprios e ficha do jogador.
- `npm run dados` lê a Valve, junta com `public/data/hltv.json`, valida e publica. `npm run validar-dados` só confere.
- Rotina diária às 06:17 UTC em `.github/workflows/dados.yml`. Arquivo quebrado é recusado e o de ontem fica (`testes/dados`).

Limites dos dados atuais:
- Só há rating para os 80 jogadores do top 16. Os outros 110 são estimados pela força do time, e a ficha diz isso.
- Não há ADR, KAST, clutch etc. de ninguém: todos os atributos derivam do rating e da função.
- IGL e AWP vêm de uma página de 06/12/2026; entry, lurker, suporte e âncora são estimados. Fluxo e Galorys não estavam nela.
- Os termos de uso da HLTV não foram encontrados na pesquisa; a tarefa diária da seção 13 ainda não existe.
- Mundo vivo ou congelado depende da carreira (Fase 6).

## Cenário 3D dos mapas: Poço dos Ventos pronto (planta original, no lugar da Miragem)

- Pedido do usuário no meio da Fase 5. Feito: gerador (`npm run cenario -- <mapa>`), um mapa, retratos, cartões e placar por cima do mapa, em pé, deitado e no computador.
- Revisão de visual e planta: muros contínuos no contorno das ruas, chão claro, fachadas com portas e janelas, Quintal como segundo acesso ao B, mais proteções e nomes das áreas na partida.
- Falta: os outros 6 mapas (planta, posições e cenário) e medir quadros por segundo em celular de verdade.

## Mapas do CS2 pelo pacote particular: Mirage jogável

- `node scripts/mapas/gerar.mjs de_mirage` faz a grade (3.889 células), a visão pré-calculada, confere tudo e cria `pacote-cs2.zip` (0,3 MB).
- Importação em Ajustes com validação e mensagens claras; fica no aparelho, abre sem internet e pode ser removida (`testes/pacote.test.ts`, `e2e/pacote.spec.ts`, com um mapa inventado).
- 83 pontos conferidos: todos no chão e alcançáveis dos dois lados. Primeira medição com times iguais, 1.200 rounds: defesa vence 49,8%, plante em 68,8%.
- Falta: túnel do Rato, calibragem completa na Mirage (rushA 65% e fakeBA 73% vencem demais; Avanço da defesa perde 78%), comparar os tempos com o jogo real, testar em celular de verdade e os outros mapas.

## Fase 5, calibragem: em andamento

- `npm run calibrar -- rapido` mede; `scripts/posicoes.ts` mostra quanto rende cada posição de defesa.
- Planta nova, 210 partidas: defesa vence 47,2% dos rounds (meta 47% a 55%). Eco compra colete e P250 com o que sobra. Falta: Stack A, que no laboratório passava de 65%, e repetir a medição completa das 10 metas nesta planta.
- A calibragem completa ainda não foi rodada e `CALIBRAGEM.md` não existe.

## Fase 6, carreira: jogável, com pendências

- Assumir um dos 38 clubes ou fundar o próprio, mundo vivo ou congelado, 26 semanas, três divisões, suíço com mata-mata, dois mundiais por temporada, final MD5.
- Ranking próprio, mercado (compra, empréstimo, contraproposta, renovação, rescisão, propostas recebidas, rivais contratando), treino, cansaço, moral, entrosamento, evolução, base, finanças, estrutura, diretoria, demissão e convites, notícias, estatísticas, recordes e troféus.
- Três espaços, gravação a cada round, exportar e importar arquivo.
- Teste simula 3 temporadas em quatro pontos de partida: sem erro e com no máximo 10% dos clubes no vermelho (`testes/carreira`).
- Os testes de tela importam carreiras geradas por `scripts/carreiras-de-teste.ts`.

Pendências da Fase 6:
- Veto de mapas e treino por mapa: feitos em 31/12/2026, ver o fim deste arquivo.
- Emprestar um jogador seu a outro clube.
- As partidas dos outros times usam conta rápida (medida em 150 partidas do motor), não o motor completo.
- Economia e dificuldade foram ajustadas por simulação; falta gente jogando várias temporadas.

## Fase 7: não iniciada

Para a Fase 5: medir o rating médio por função em muitas partidas.

## Observações

- Rode os testes com `npm test`, não com `npx vitest`: com a pasta aberta em `c:` minúsculo o Vitest falha (ver `scripts/testar.mjs`).

## Visual novo (30/12/2026)
- Feito: Mirage em 3D no pacote, quadro tático, estilo novo em todas as telas, silhueta de cada arma, rostos dos jogadores nas listas, tiros, smokes e explosões refeitos.
- Armas redesenhadas em cores (`src/ui/armas.ts`): 15 desenhos próprios, maiores, com contorno e o nome ao lado durante a partida.
- Bonecos no mapa (`src/render/boneco.ts`), no lugar dos retratos flutuando, com a arma na mão e a farda na cor do lado; nomes sem sobreposição (`src/render/rotulos.ts`, com teste). Mirage na tela de celular neste PC: 43 quadros por segundo (eram 55). Falta: com o celular deitado, os botões ainda cobrem a parte de baixo do mapa.
- Fotos realistas de pessoas inventadas (`scripts/retratos`, 288 fotos) no lugar dos rostos desenhados. Há 2 lugares livres para jogador novo dos times; depois disso é preciso gerar outra folha.
- Falta: equilíbrio das táticas na Mirage (Rush A, fake B com entrada no A e avanço da defesa), medir quadros por segundo e testar num celular de verdade.

## Visão, jogabilidade e layout (30/12/2026)
- Feito: cone de visão real, névoa, câmera no jogador tocado, zoom em volta dos dedos, ordens com destino, avisos, replay com linha do tempo, coleta de arma, granada e kit, correção da C4 esquecida no chão, telas refeitas para celular deitado e computador.
- Medido na Mirage: 0,61 arma e 1,11 granada recolhidas por round; C4 parada no chão em 2 momentos de 283 rounds. Times iguais no laboratório: CT 51,9% (era 49,8%). Com a correção do TR parado na porta (`scripts/medir-parado.ts`): 52,8%. Em 36 partidas com economia: CT 56,5%, acima da meta de 47% a 55%.
- 40 a 53 quadros por segundo neste PC, em resolução de celular.
- Equilíbrio da Mirage (`scripts/medir-taticas.ts`): cada tática do TR vence de 38% a 60% entre times iguais (era de 31% a 77%) e cada defesa do CT de 45% a 60% (era de 29% a 63%). Partidas com economia: CT 51,9% e 52,9% em duas medições (era 56,5%). Poço dos Ventos com economia: CT 45,2% e 47,6%, no limite de baixo da meta (47 a 55%).
- Falta: Stack A no Poço (CT vence 64%), Stack B na Mirage (60%), `CALIBRAGEM.md` e teste em celular de verdade.

## Fase 8, acabamento: em andamento
- Feito: som com botão de mudo e dicas da primeira partida.
- Falta: ouvir os sons num celular de verdade, desempenho no aparelho e revisão final das telas.

## IGL no lugar das ordens (30/12/2026)
- Feito: ordens do meio do round removidas; o time segue a tática e o IGL adapta sozinho (`testes/motor/igl.test.ts`).
- Equilíbrio com economia: CT 52,2% na Mirage (797 rounds) e 46,3% no Poço (820), este pouco abaixo da meta de 47%, dentro da margem da medição. Conferir na calibração.

## Dust II (30/12/2026)
- Feito: planta, dois andares, visão, cenário 3D, táticas e escolha de mapa. `scripts/impressao.ts` mostrou que os rounds da Mirage e do Poço não mudaram.
- Medido: CT vence 51,3% (2.160 rounds, todas as táticas) e 52,2% com economia (630). C4 esquecida em 1 de 359 rounds.
- Falta: Stack A, Stack B, Split A, Meio e Fake no A favorecem o CT (61 a 62%) e o Avanço agressivo é fraco (39%). Demais mapas: Inferno, Nuke, Ancient, Anubis e Cache. Veto.

## Inferno (30/12/2026)
- Feito: planta, dois andares, visão, cenário 3D e táticas.
- Medido: CT vence 49,5% (2.160 rounds, todas as táticas) e 46,7% com economia (739), pouco abaixo da meta de 47%, dentro da margem. Nenhuma C4 esquecida.
- Falta: "Recuado para retake" é fraco (25%) e Split B é forte (CT 34%); mancha preta no pátio da Cozinha, fora de onde se anda. Demais mapas: Nuke, Ancient, Anubis e Cache.

## Ancient (31/12/2026)
- Feito: planta, visão, cenário 3D com aparência própria e táticas.
- Medido: CT vence 52,3% (2.160 rounds, todas as táticas) e 53,5% com economia (775). Nenhuma C4 esquecida, ninguém do TR parado em vantagem (151 rounds).
- Testes: 148 de unidade e 23 de tela.
- Falta: "Controle de meio" é forte (CT 36%); Execute A, Pick e Fake A são fracos (CT 60%). Demais mapas: Anubis, Cache e Nuke.
## Anubis, Cache e Nuke (31/12/2026)
- Feito: planta, visão, cenário 3D e táticas dos três. Com eles, os 7 mapas do prompt estão no pacote (4,8 MB; a importação leva 0,6 s neste PC).
- Medido, CT vence: Anubis 54,0% (1.620 rounds, todas as táticas) e 51,4% com economia (706); Cache 49,8% (1.080) e 51,7%; Nuke 46,9% (1.620), no limite de baixo da meta, e 48,6% com economia (625).
- 85 pontos conferidos em cada um: no chão e alcançáveis. TR parado em vantagem: 1 em 112 rounds na Anubis, nenhum na Cache e na Nuke.
- Mapas antigos medidos de novo depois da mudança nos caminhos (2.160 rounds cada): Poço 51,0%, Mirage 52,2%, Dust II 53,0%, Inferno 49,0%, Ancient 51,9%.
- Testes: 168 de unidade e 26 de tela.
- Falta, táticas fora do equilíbrio (vitória do CT): Anubis com Stack A 68%, Pick 73%, Meio 39% e retake 43%; Cache com Stack B 70% e Split A 66%; Nuke com Execute B 30%, retake e avanço 38%.
- Falta, geral: testar num celular de verdade.
## Equilíbrio das táticas (31/12/2026)
- Vitória do CT com economia, em partidas não usadas no ajuste: Poço 47,6%, Mirage 53,8%, Dust II 52,7%, Inferno 51,0%, Ancient 53,5%, Anubis 48,7%, Cache 53,0%, Nuke 47,7% (cerca de 1.700 rounds cada; Ancient, 3.500). Todos na meta de 47% a 55%, mas o número varia uns 3 pontos entre sorteios.
- Extremos resolvidos: Execute B da Nuke de 30% para 48%, Pick da Anubis de 71% para 60%, retake da Inferno de 26% para 52%, Rush A da Mirage de 35% para 50%.
- Falta: Controle de meio da Ancient (CT entre 29% e 44%), Fake no A da Mirage (31% a 49%), Stack A do Poço e da Inferno (63% a 66%), Fake no A (59% a 66%) e Rush B (36% a 46%) da Dust II.
## Veto de mapas (31/12/2026)
- Feito: veto em MD1, MD3 e MD5 na carreira, escolha de lado, domínio de mapa por time e treino de mapa. O veto fica guardado no meio, e carreiras antigas abrem sem mudança.
- Falta (Fase 7): editor de táticas.
## Editor de táticas (31/12/2026)
- Feito: desenhar ataque e defesa no mapa, partindo de uma tática pronta ou do branco, na partida e em "Minhas táticas" no início. O quadro avisa quando a compra não tem as granadas do desenho.
- Medido na Mirage, 480 rounds de cada: tática pronta, CT vence 51,3%; a mesma copiada para desenho, 47,9%; desenho ao acaso, 69,4%. Nenhum round travou (`scripts/medir-desenho.ts`).
- As táticas prontas não mudaram (`scripts/impressao.ts` igual em Poço, Mirage, Nuke e Ancient).
- Finta no desenho: até três jogadores fazem barulho no outro bomb antes da entrada. Cópia dos fakes na Mirage, 480 rounds de cada: CT vence 52,7%, contra 46,7% da pronta.
- O arquivo exportado da carreira leva as táticas desenhadas.
- Falta: testar num celular de verdade.
- Finta medida contra o 2-1-2, 120 rounds de cada. Mirage: o CT roda para o bomb errado em 97 (alvo B) e 120 (alvo A); sem finta, em nenhum. O TR vence mais no alvo A (CT 59 contra 72 sem finta) e menos no B (68 contra 51). No Poço com alvo A, o CT quase não cai na finta (5).
## Equilíbrio das táticas, segunda rodada (31/12/2026)
- Vitória do CT em rounds não usados no ajuste (540 cada): Controle de meio da Ancient de 37% para 56%; Dust II, Rush B de 38% para 49% e Fake B de 66% para 55%.
- Medidos de novo e já na meta: os fakes da Mirage (53% e 40%) e o Stack A da Inferno (58%).
- Todas as táticas (2.160 rounds): Ancient 51,7%, Dust II 51,0%. Com economia (cerca de 1.300): 53,5% e 52,6%.
- Falta: Stack A do Poço (62%); Execute B e Split B da Inferno passam fácil pelo Stack A (10% e 41%), o que é o esperado de uma aposta errada.
- O `pacote-cs2.zip` mudou: precisa ser importado de novo.
## Heaven da Nuke (31/12/2026)
- Feito: Heaven, vigas, ponte e sacada, desenhados à parte com o aviso "HEAVEN". O CT ganhou dois postos: Heaven, na defesa do A, e Sacada, no meio (no lugar de "Fundo do A").
- Em 200 rounds de quatro ataques contra quatro defesas: 150 subidas, chegando em 6,2 s em média, 81 mortes feitas de lá e 41 sofridas. Ninguém saiu do chão.
- Os rounds de Poço e Mirage não mudaram (`scripts/impressao.ts`). No pacote, só a Nuke mudou.
- O TR não tem posto no Heaven: nos 200 rounds, nenhum subiu.
- Vitória do CT na Nuke, em rounds não usados no ajuste: 48,6% com todas as táticas (1.620) e 46,5% com economia (967), meio ponto abaixo da meta. Fake no A subiu de 36% para 56% (540).
- Passam os 191 testes de unidade e os 32 de ponta a ponta, com o pacote novo. Depois deles só mudou o treino do Fake no A, e os testes de mapa foram repetidos.
- Falta: a dica da primeira partida cobre o Heaven até tocar em "Entendi"; testar num celular de verdade.
- O `pacote-cs2.zip` mudou: precisa ser importado de novo.
## Telas e Nuke, ajustes (01/01/2027)
- Feito: a dica do round fica sobre a lista do adversário, e não mais sobre o mapa; a da compra aparece só na aba Compra.
- Feito: toda tela abre do começo. Num celular baixo (360x640), a tática abria já rolada, com o mapa cortado.
- Feito: em tela com menos de 740 px de altura, a lista de mortes mostra só as duas últimas, para sobrar mapa.
- Nuke: "Fake B, vai A" com um jogador na finta, em vez de dois; em rounds não usados no ajuste, a vitória do CT foi de 48% para 55% com economia (cerca de 130 rounds de cada).
- Nuke na versão final: CT vence 47,4% com economia (3.342 rounds de partidas novas), dentro da meta de 47% a 55%, no limite de baixo.
- `scripts/medir-economia.ts` ignorava `BASE` e repetia sempre as mesmas partidas; agora usa outras.
- Testes: 191 de unidade e 33 de tela.
- Falta: na Nuke com economia, Split A (CT 34%) e Rush A (39%, só 84 rounds) ainda favorecem o TR. Medido e descartado: Split A com o time mais junto, menos granadas no Default e no Execute A, e tirar um posto do CT; testar num celular de verdade.
- O `pacote-cs2.zip` mudou: precisa ser importado de novo.
## Split A da Nuke (01/01/2027)
- Feito: o Split A manda um jogador pelo meio, em vez de dois. Vitória do CT em rounds não usados no ajuste: de 42% para 44% e de 39% para 47% (540 rounds de cada, dois sorteios); com economia, de 38% para 42% (cerca de 270 de cada).
- O mapa todo não mudou: 47,2% com economia (3.211 rounds).
- Falta: contra o Split A, o 3-1-1 no B é fraco (CT entre 23% e 30%, medido antes deste ajuste), porque a volta do B para o A leva uns 19 s. Testar num celular de verdade.
- O `pacote-cs2.zip` mudou: precisa ser importado de novo.
## Rostos parecidos (01/01/2027)
- Feito: 60 dos jogadores mais conhecidos com pele, cabelo, barba, óculos, olhos e idade próximos dos reais (`scripts/retratos/parecidos.ts`), sem foto de ninguém. Os outros 130 seguem sorteados.
- As fichas são de memória e não foram conferidas com fotos: pode haver corte de cabelo ou barba diferente do atual. Nariz, boca e queixo continuam sorteados.
- Nuke: TR no Heaven medido e descartado (ver DECISOES.md).
## Nomes, logos e fotos reais no pacote (01/01/2027)
- Feito: o `pacote-cs2.zip` leva os nomes dos 38 times e 190 jogadores, as 38 logos e, desde 02/01/2027, a foto dos 190 jogadores (API da Cito). Valem em todas as telas e nas carreiras já começadas; remover o pacote desfaz. O site segue com os nomes do jogo.
- Testes: 197 de unidade e 35 de tela.
- Falta: testar num celular de verdade. Alguns jogadores trocaram de time há pouco e podem aparecer com a camisa de outro.
- O `pacote-cs2.zip` mudou: precisa ser importado de novo.

## Sons do CS2 no pacote (02/01/2027)
- Feito: 28 sons originais no `pacote-cs2.zip`, com o locutor ("The bomb has been planted", "The bomb has been defused", "Counter-Terrorists win", "Terrorists win"). Conferido numa partida: cada evento toca o som certo, e uma frase espera a outra acabar.
- Continuam feitos por código: o rádio do IGL e o toque curto que avisa se a morte foi do seu time ou do rival.
- Falta: ouvir num celular de verdade e acertar o volume entre armas e locutor.
- O `pacote-cs2.zip` mudou: precisa ser importado de novo.
