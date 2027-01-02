# Decisões

## Cenário dos mapas (pedido do usuário em 29/12/2026: "quero todos os mapas desse jeito")
- Cada mapa é um cenário 3D montado a partir de `mapas/<id>.json` (prédios, cômodos, coberturas, objetos) e renderizado no computador com `npm run cenario -- <id>`. O jogo recebe só a imagem (`public/mapas/<id>.webp`), para ficar leve no celular.
- `src/render/projecao.ts` é a câmera única: cenário e jogadores usam a mesma conta. Mudou o mapa ou a projeção, tem de renderizar de novo.
- TR é laranja e CT é azul no mapa e nos cartões; a cor do time fica na camisa do retrato. Os retratos são inventados a partir do id, sem foto.
- Tudo é modelado por código, sem copiar arte de outro jogo. Objetos pequenos junto das paredes são só enfeite.

## Mapa Poço dos Ventos (antes Miragem), planta original
- É o mapa próprio, que vem no jogo e aparece para quem não tem o pacote do CS2. A planta da Mirage é da Valve e não vai para o site.
- TR a oeste e CT a leste, praça em anel em volta de uma torre de vento, bomb A aberto ao norte com um poço, bomb B fechado ao sul numa tecelagem. Nome trocado para acompanhar a planta nova; o identificador interno continua `miragem`, para não quebrar partidas salvas.
- Rotas de flanco (`ataque.flanco`): Palácio, salão de colunas que sai na varanda do A; Rato, túnel em cotovelo da praça até as costas do B. Um jogador passa por elas nos splits e no default.
- Economia: cada CT recebe $50 por TR morto, regra do CS2 desde julho de 2025 (fonte em `regras.json`). CT compra 3 kits antes das granadas.
- Áreas podem ser polígonos (`pol`) e ter paredes no meio (`blocos`). O motor continua em 2D: não há desnível.
- Postos de defesa escolhidos por simulação com `scripts/buscar-defesa.ts`; `scripts/planta.ts` imprime a planta em texto.
- O ataque ao B não tem smoke fixa: com ela, o Execute B passava de 60% de vitória.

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
- **29/12/2026, jogos dos outros times por conta rápida.** Chance de round = 50% + 0,86% por ponto de diferença de força, medida em 150 partidas do motor. As do jogador usam sempre o motor, ao vivo ou com o auxiliar.
- **29/12/2026, idade, salário, contrato e multa são estimados.** Não existem na base de dados; a tela avisa.
- **29/12/2026, nomes de torneios e divisões são inventados** (Liga Farol, Liga Maré, Liga Cais, Copa Sextante, Copa Almirante, Mundial de Outono e de Verão).
- **29/12/2026, dinheiro parado.** No fim da temporada, 60% do caixa acima de 16 semanas de patrocínio volta aos donos, para todos os clubes. Sem isso o líder acumulava milhões sem uso.
- **29/12/2026, mundo vivo soma só a diferença do dia** sobre o atributo da carreira, e nunca com série aberta. Assim a evolução e as transferências continuam valendo.
- **29/12/2026, veto de mapas adiado** até haver pelo menos 3 mapas jogáveis.
- **29/12/2026, Mirage do CS2 só por pacote particular.** O dono do projeto quer a Mirage real para uso próprio. Os arquivos da Valve ficam em `pacote-cs2/` e `pacote-cs2.zip`, fora do git e do site; o jogo importa o zip em Ajustes e guarda no aparelho. Substitui a decisão anterior de não fazer a Mirage.
- **29/12/2026, origem dos dados da Mirage.** CS2 não está instalado nesta máquina; malha, radar, nomes e geometria vieram da versão 2000955 de `pnxenopoulos/awpy-data`, com sha256 conferido. Passo a passo em `scripts/mapas/LEIAME.md`.
- **29/12/2026, um andar só.** A grade do motor é de 1 m e não tem andares sobrepostos: o túnel do Rato por baixo da Varanda ficou de fora. Alturas valem para a visão (calculada na geometria real) e para descidas sem volta, como sair do apartamento para o B.
- **29/12/2026, posições da Mirage marcadas à mão** sobre o radar (`scripts/mapas/taticas/de_mirage.mjs`). Os nascimentos são aproximados dentro da área verde do radar, porque os pontos exatos não estavam nos dados.
- **29/12/2026, segunda smoke no ataque ao A descartada.** Com ela e uma flash, a defesa caía para cerca de 40% dos rounds.

## Visual novo (30/12/2026)
- Armas: desenho próprio em peças coloridas, e não silhueta branca, que em 42 px não se distinguia. Cada arma ocupa o quadro todo, então o tamanho entre elas não é real. No celular o K/D da partida ao vivo só aparece em quem morreu, para caber o nome da arma; no computador aparecem os dois.
- Bonecos: maiores que o real e com a arma deitada de lado, para dar para reconhecer. Colados, eles se afastam um pouco e um ponto marca o lugar certo. A farda é laranja ou azul e o colete leva a cor do time, porque camisa turquesa em TR parecia CT. Cada boneco é desenhado já na resolução da tela, porque a suavização de alta qualidade ao girar derrubava os quadros pela metade.
- A Mirage passou a ser um cenário 3D feito da malha de colisão do CS2 (`scripts/cenario/assar-real.mjs`), visto de cima e com os tetos cortados. Planta, paredes, escadas e caixas são as do jogo; cores e texturas são nossas, porque a colisão não traz as originais. Os enfeites em cima dos telhados são inventados e não mudam onde se anda.
- A imagem vai só no pacote particular (`cenario.webp`, opcional). Pacote antigo continua valendo e mostra o radar, com aviso em Ajustes.
- A altura do chão entra na projeção: jogador em lugar alto sobe na tela na mesma conta do cenário.
- A tela de decisão mostra a tática no mapa com `montarTR`/`montarCT`, as mesmas funções do round. Onde o motor sorteia (bomb no Default, posições da defesa), a tela diz que é exemplo.
- Fonte dos títulos: Saira Condensed (OFL, licença em `public/licencas/`), servida pelo próprio site para funcionar sem internet.

## Fotos dos jogadores (30/12/2026)
- Cada jogador tem a foto de uma pessoa inventada, montada em 3D com o material livre do MakeHuman (CC0) em `scripts/retratos/`. O rosto é sorteado pelo número da foto. Desde 01/01/2027, a pedido do dono do projeto, 60 dos jogadores mais conhecidos têm uma ficha em `scripts/retratos/parecidos.ts` com pele, cabelo, barba, óculos, olhos e idade parecidos com os do jogador real. As fichas foram anotadas de memória, sem usar nem baixar foto de ninguém; os outros 130 continuam ao acaso.
- São 288 fotos em 6 folhas (1,9 MB, guardadas para uso sem internet): 192 lugares para jogadores dos times, sem repetir, e 96 de reserva para quem surge na carreira. Entre os da reserva pode haver rosto repetido.
- A camisa é pintada na hora com a cor do time, por uma máscara. O boneco do mapa usa a pele e o cabelo da foto.

## Guardar arma (30/12/2026)
- Ninguém guarda arma se perder o round encerra o half ou a partida para aquele time (`semProximo`): último round de cada lado, inclusive na prorrogação, e quando o rival fecha o jogo com a vitória. O TR segue para o bomb e não foge da explosão; o CT tenta o retake até o fim. Nesses rounds o botão "Recua e salva" fica desligado.

## Visão, jogabilidade e layout (30/12/2026)

- **Cone de visão verdadeiro:** o desenho usa o mesmo ângulo e a mesma linha de visão do motor; para na parede e na fumaça (`src/render/visao.ts`).
- **"Só o que vemos"** escurece o chão que o time não enxerga, marca com "?" a última posição vista de cada rival (8 s) e esconde arma e vida de quem está fora de vista. Começa sempre desligado: guardado, parecia que o adversário tinha sumido.
- **Ordens com destino:** "Ataca o A/B" (TR) e "Reforça o A/B" (CT) no lugar de "Executa agora" e "Rotaciona". Ordem que não faria diferença naquele momento fica desligada, para não ser gasta à toa. O time avisa quando ouve.
- **Avisos na partida** só contam o que o nosso time saberia; as chamadas do rival não aparecem (há teste).
- **Replay** do último round: fica só na memória e some ao seguir.
- **Itens no chão:** quem morre deixa a arma, uma granada (regra do CS2) e o kit. Pega quem melhora com aquilo: diferença de preço de pelo menos $300, AWP só para quem joga de AWP, limites de granada da compra.
- **C4 caída:** um só jogador é escolhido, pelo caminho a pé, e vai até o fim. Antes, dois quase empatados trocavam de papel a cada instante e ficavam parados.
- **Layout:** deitado e no computador, os botões ficam embaixo de cada time e nada cobre o mapa. Tática, Compra e Ajustes viraram abas.
- **TR em vantagem não espera na porta:** quem leva a C4 entrava só com dois companheiros a menos de 14 m do centro do bomb; quem já tinha ido segurar um ângulo mais longe não contava, e o time ficava parado até faltarem 25 s. Com mais gente que o CT basta um já dentro, e a espera na entrada tem limite (4 s em vantagem, 8 s nos outros casos). `scripts/medir-parado.ts`: de 26 em 262 rounds para 1 em 403.
- **Topo no celular:** o app continua abrindo em tela cheia, como pede o prompt, mas nada de tocar ou ler fica na faixa da câmera e do gesto do sistema: vale a margem que o aparelho informa e, em tela cheia, no mínimo 40 px. O aviso de versão nova foi para baixo, com botão de 60 px. Em celular baixo, as quatro ordens ficam numa linha para não tirar altura do mapa.
- **30/12/2026, equilíbrio da Mirage.** Avanço do CT é em dupla, num lugar só, e recua quando há mais TR na mira do que CT por perto (eram três sozinhos em três lados). Split, Default e Controle de meio entram juntos: quem tem o caminho curto espera. As smokes do meio, marcadas no mapa mas nunca jogadas, agora saem, com uma flash para passar. No Poço elas foram tiradas: a torre central já dá cobertura.
- **Marcação da Mirage:** smoke na Janela do mercado, molotov no Banco, a primeira smoke do A dentro do raio que o CT percebe (sem isso o Fake A não enganava ninguém), avanço na Rampa e no meio em vez do Apartamento. As duas bases andaram cerca de 4 m dentro da área verde do radar; continuam aproximadas.
- **30/12/2026, AWP no chão.** Se ninguém vivo do time tem uma, alguém pega (até 20 m em linha reta), mesmo sem jogar de AWP; entre os que estão perto, vai o de maior atributo. Quem pegou não troca de volta por rifle. No round seguinte ela passa para o AWP do time, que assim não compra outra.
- **30/12/2026, drop entre companheiros.** Se o dinheiro do jogador não cobre rifle, colete e granadas juntos, quem tem sobra dropa o rifle e o amigo gasta o dele no resto. Só dropa quem mantém a própria arma, colete e granadas. Quem sobrou com Galil, FAMAS ou SMG também recebe. No eco ninguém dropa: a ordem é guardar.
- **Quadro tático:** o sorteio fixo da prévia agora é tipado (`Sorteio`). O tipo forçado escondeu que o Avanço passou a usar `num()`, e a tela da tática ficava em branco.
- **02/01/2027, sons do CS2.** A pedido do dono do jogo, o pacote traz 28 sons originais: locutor (bomba plantada, desarmada, vitória de CT e de TR), o tiro de cada arma, granadas, C4, morte e headshot. Vêm dos arquivos que a Valve distribui com acesso anônimo para servidores (`scripts/sons`). Ficam só no pacote; sem ele, tocam os sons por código. Com o locutor, os bipes de bomba plantada e a musiquinha de fim de round não tocam.
- **30/12/2026, som.** Feito por código com Web Audio (`src/som`), sem arquivo e sem nada do CS2. Volume e lado seguem a câmera; com "Só o que vemos" o lado some, para o som não entregar o rival. Em 4x parte dos tiros é cortada. Rotação do rival não faz barulho.
- **Dicas da primeira partida** (`src/ui/Guia.tsx`): seis, uma por vez, na tela em que servem. Não travam o jogo e podem ser puladas.
- **30/12/2026, sem ordens no meio do round.** Pedido do dono: "sou o técnico e não o IGL". Vale no lugar das "até 2 ordens rápidas" da seção 3 do prompt e do "Ordens com destino" acima. Botões, tecla e mensagem ao motor saíram; o técnico decide tática, compra, ajustes e pausas.
- **Quem decide no round é o IGL** (`igl` em `round.ts`; se ele morre, o vivo com mais liderança), só com o que o time viu e mais rápido quanto maior a liderança. A tática manda: em tática de bomb fixo só há troca, uma por round, se 3 ou mais CTs foram vistos lá e no máximo 1 no outro. Nas abertas (Default, meio, contato, pick) ele também escolhe o lado com pelo menos 2 CTs a menos. Sem chance real, guarda a arma, menos no último round do half ou do jogo. No retake, em vantagem, o CT espera só 2 chegarem.
- **Medido** (`scripts/medir-igl.ts`): ir para o lado fraco deu 68% contra 50% numa amostra de 62 e 56% contra 53% em outra de 64, efeito pequeno e não comprovado. Trocar de bomb por ficar travado piorou na Mirage (12% contra 26%), e juntar o CT num bomb não ajudou: os dois saíram.
- **Na tela:** uma linha com a tática e a última chamada do IGL, com o motivo. Chamada do rival nunca aparece.
- **Replay:** o primeiro quadro podia ter horário anterior ao do início e pedir o quadro -1; o tempo agora não anda para trás.
- **30/12/2026, Dust II do CS2.** Mesma origem e mesmas regras da Mirage: dados da versão 2000955 de `awpy-data`, tudo só em `pacote-cs2.zip`, fora do git e do site. Posições, rotas e granadas marcadas à mão (`scripts/mapas/taticas/de_dust2.mjs`), com os nomes falados no Brasil (Fundo, Varanda, Escuro). Os nascimentos são aproximados dentro da área verde do radar.
- **Dois andares.** Na Dust II, o CT vai da base ao A por baixo da ponte da Varanda. São 73 células com dois chãos (`real.baixo`), cada um com passagem, altura e visão próprias; o andar de quem anda é o de altura mais próxima. Quem está embaixo aparece translúcido. Limite: granada só cai no andar de cima, então não há smoke nem fogo debaixo da ponte.
- **Janela do B:** as caixas e o parapeito são estreitos e o conversor os descartava. Agora são chão (`ESTREITOS` em `grade.mjs`): sobe-se pelas Portas do B e pula-se para o bomb, num sentido só, como na malha do jogo.
- **Escolha do mapa:** na partida avulsa, botões na tela do time (o último fica guardado). Na carreira, os mapas da série se alternam a partir de um que depende do confronto; veto ainda não existe.
- **30/12/2026, Inferno do CS2.** Mesma origem e regras dos outros mapas; tudo só no pacote particular. Dois andares na ponte da cozinha, na sacada e no túnel do meio (39 células). O túnel é mais estreito que uma célula e entrou em `ESTREITOS`. A queda da sacada para o Buraco vem da malha, que a liga por um parapeito fino demais para a grade: foi aberta em `QUEDAS`, num sentido só. Da janela do apartamento para o Meio 2 a malha não traz descida, então não há.
- **Postos da Inferno** escolhidos com `buscar-defesa.ts` e comparados com `scripts/testar-marcas.mjs`: os primeiros deixavam a defesa exposta (CT 38,7%). O TR que vem pelo meio entra no A pela Quadra, não pelo Arco: pelo Arco ninguém o esperava.
- **Medido e descartado:** um ponto de recuo mais perto do bomb para a tática de retake não mudou nada (30,4% contra 30,8% em 240 rounds).
- **31/12/2026, Ancient do CS2.** Mesma origem e regras dos outros mapas, só no pacote particular. Não há chão jogável embaixo de outro, então fica com um andar.
- **Aparência própria da Ancient** (`SELVA` em `real3d.ts`): pedra cinza, musgo, mata no lugar dos telhados e água. Com as cores de deserto a planta estava certa, mas o mapa não parecia a Ancient. As cores e texturas são nossas: a geometria do jogo não traz as dele.
- **Postos da Ancient** escolhidos por medição entre seis conjuntos. Ficou o mais parelho entre as táticas, não o de maior vitória do CT (55,6%).
- **`medir-chao.ts`** não conta mais como esquecida a C4 que caiu dentro do fogo: o jogador espera apagar, e isso é o certo.
- **31/12/2026, Anubis, Cache e Nuke do CS2.** Mesma origem e regras dos outros mapas, só no pacote particular. Anubis e Cache têm trechos com dois chãos, como a Dust II.
- **Nuke: andar de baixo ao lado.** O bomb B fica inteiro embaixo do A, então o andar de baixo é desenhado à parte, à esquerda, com o aviso "ANDAR DE BAIXO" (`real.anexo`). Rampa, escadas e duto são passagens entre as duas plantas. Distância, tiro, visão, granada e som usam a posição real, não a do desenho.
- **Nuke, Heaven (31/12/2026).** Heaven, vigas, ponte do guindaste e sacada ficam em cima do A. São desenhados à parte, acima e à direita, com o aviso "HEAVEN" (`real.mais`). Sobe-se só pela escada do Inferno, que leva 1,8 s. Desce-se por ela, pela cabana até o A ou da sacada para a base CT. As posições da grade antiga não mudaram, então táticas já desenhadas continuam valendo.
- **Fumaça entre andares:** só tapa quando a linha passa por ela na altura certa. Do Heaven se atira por cima de uma smoke distante do alvo. A escada, as passagens e as quedas vêm da malha do jogo; o resto é simplificação nossa: cair não tira vida.
- **Nuke, o que ficou de fora:** o telhado e o silo. O duto do A para o B vem da geometria e só desce.
- **Cache, o que ficou de fora:** o duto do meio para o Checkers, que pede a ajuda de um companheiro para subir.
- **Aparência:** concreto na Cache e na Nuke (`USINA`) e água pela altura do chão na Anubis (`AGUA`), em `real3d.ts`. Cores e texturas são nossas.
- **Postos dos três** escolhidos por medição. Posições e nascimentos são aproximados.
- **Caminhos em Float64.** O arredondamento de 32 bits fazia a busca refazer casas já resolvidas: os caminhos da Anubis caíram de 6.951 para 391 ms. Isso mudou desempates e, com eles, os rounds dos mapas antigos, que foram medidos de novo (ver `PROGRESSO.md`).
- **31/12/2026, equilíbrio das táticas.** Meta: entre times iguais, cada tática com vitória do CT entre 40% e 60%. O que foi ajustado num sorteio é conferido em outro (`BASE` em `medir-taticas.ts`).
- **`treino` por mapa e tática** (`mapa.ts`): segundo da execução, número de granadas, espaço entre os jogadores e quantos vão pelo meio ou fazem a finta. Antes, todos os mapas usavam os mesmos tempos. Não há bônus escondido em mira ou dano.
- **Recuado para retake:** o CT só larga o bomb em menor número (sozinho, na Inferno e na Cache), espera 11 s e volta com granadas quase juntas.
- **Postos trocados** por serem dominantes, achados tirando um de cada vez: Carro do B (Dust II), Fundo do A (Ancient, recuado) e Bomb B (Cache, deslocado). Pontos de avanço fracos trocados com `scripts/buscar-avanco.ts`.
- **Medido e descartado:** mudar para onde o defensor olha, segunda flash na execução, molotov nos cantos no retake, prender o CT no stack e o IGL do TR trocar de bomb no meio da entrada. Nenhum melhorou.
- **Stack** continua acima de 60% em alguns mapas: ganha mais de 90% quando acerta o bomb. É uma aposta.
- **Morte depois do fim:** quem morria no mesmo instante do desarme contava como vivo e morto. Depois do fim ninguém mais se fere.
- **31/12/2026, veto de mapas na carreira.** Ordem dos campeonatos com 7 mapas: MD1 tira 2, 3 e 1 e o outro escolhe o lado; MD3 tira 1 e 1, cada um escolhe um, tira 1 e 1; MD5 tira 1 e 1 e cada um escolhe dois. O rival de quem escolheu o mapa escolhe o lado, e no que sobra a faca decide. Começa quem está mais alto no ranking. Com menos mapas no aparelho a ordem encurta; sem mapas suficientes para a série não há veto.
- **Domínio de mapa** (`veto.ts`), de 0 a 100 por time: sem ele o veto seria enfeite. A base de dados não tem número por mapa, então é estimado, e a tela diz isso. Todos os times têm a mesma soma, em ordem própria. Sobe com o treino "Mapa" e com partidas, e volta aos poucos sem prática. Os rivais não treinam mapa.
- **Peso do domínio:** 0,26% nos atributos por ponto. Medido na Mirage com o mesmo time dos dois lados, 82 contra 42: 54,8% dos rounds e 66% de 140 partidas. Com 0,12% eram 51,2% dos rounds, pouco para o veto importar.
- **Rival no veto:** tira onde você o supera e escolhe onde ele supera você, com uma incerteza pequena e fixa por série.
- **"Começar jogando"** deixa o primeiro veto com o auxiliar, para seguir em 4 toques. A partida avulsa continua com escolha livre do mapa.
- Os jogos entre times do computador não têm mapa: seguem na conta rápida.
- **31/12/2026, editor de táticas.** O desenho guarda cinco rotas, granadas, alvo, segundo da entrada e quem leva a C4 (`Desenho` em `tipos.ts`). Cada rota é de uma vaga, e a vaga segue a função do jogador: a mesma tática serve para outro elenco.
- **Sem bônus:** `montarTR` e `montarCT` transformam o desenho no mesmo guia das táticas prontas. O IGL continua lendo o round por `baseDe`, a tática pronta mais parecida.
- **Quem joga a granada** é o companheiro mais perto que a tem. O que não sai na execução sai no caminho. "Economizar" joga metade.
- **Copiar uma pronta** é o ponto de partida do editor.
- **Só o técnico usa os desenhos:** o "Auxiliar decide" e os jogos simulados seguem com as táticas prontas. Ficam no aparelho (`taticas` no IndexedDB).
- **Finta no desenho:** quem finge corre a rota dele 7 s antes da entrada (`ANTES`) e depois vem entrar com o time. As granadas mais perto do outro bomb são dele, sem outro botão para isso. Quem leva a C4 não pode fingir.
- **Táticas no arquivo da carreira:** vão todas, ao lado dos dados da carreira e sem mudar a versão do arquivo. Importar só acrescenta: igual não repete, e a mesma com outro desenho entra como outra.
- **Segunda rodada de equilíbrio (31/12/2026).** Só `treino` mudou: Ancient, 3 pelo meio em vez de 4; Dust II, mais espaço no Rush B e menos granadas no Fake B. Ajustado num sorteio e conferido em outros dois com `scripts/testar-treino.mjs`.
- **Medido e descartado:** outros smokes no A da Dust II consertavam o Fake B e deixavam o Execute A com 30%. No Poço, tirar qualquer posto do A não muda o Stack A (62%): é a aposta, não um posto forte.
- **Nuke, medido e descartado (01/01/2027):** postos do CT na Rampa encurtam a volta ao A para uns 13 s, mas não mudaram o Split A (43% contra 42%, 540 rounds de cada). O primeiro teste, menor, parecia bom e não se repetiu.
- **Nuke, TR no Heaven: medido e descartado (01/01/2027).** A parede entre o bomb A e o Inferno é inteira na geometria e na malha do jogo, então o TR só sobe dando a volta pelo pátio. Depois do plante, cerca de 10% dos que tentaram chegaram. No Controle de meio, com um jogador subindo, o TR chegou em 33 e em 60 de 360 rounds, não matou ninguém de lá e o CT passou de 47% para 54%.
- **Nomes, logos e fotos reais (01/01/2027):** pedido do dono do jogo, e muda a seção 8 do prompt só para quem importa o pacote. Ficam no `pacote-cs2.zip`, nunca no repositório nem no site, que segue com os nomes do jogo. `src/dados/reais.ts` troca os nomes ao abrir cada save, pelo id; por isso carreiras já começadas também mudam, e remover o pacote desfaz. Em notícias antigas, nome feito só de números (910) não é trocado, para não confundir com dinheiro.
- **Fontes:** fotos livres do Wikimedia Commons, com crédito nos Ajustes; logos do repositório público `BillyLiu312/cs-match-desk`. Liquipedia, bo3.gg e HLTV não permitem acesso automático e não foram usados. Quem não tem foto livre continua com o retrato 3D. Em 02/01/2027, com o sim do dono do jogo, as fotos passaram a vir da API da Cito (`scripts/reais/cito.mjs`, chave dele, fora do git). Os termos dela não dizem se o plano grátis pode guardar imagens e avisam que não dão licença sobre elas: o pacote é só para uso dele e não pode ser repassado.
