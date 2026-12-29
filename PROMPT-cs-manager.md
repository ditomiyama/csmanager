# PROMPT: jogo de técnico de CS2 (PWA)

Você vai criar, do zero até publicado, um jogo de navegador em que eu sou o **técnico de um time profissional de Counter-Strike 2**. A alma é a do Brasfoot antigo (simples, viciante, "só mais uma partida"), com cara de jogo atual e partida ao vivo no mapa, round por round. O jogo Esports Manager é a referência de profundidade.

Todo o jogo é em português do Brasil.

## 0. Como trabalhar

- Trabalhe sozinho, na ordem das fases da seção 11. Não me pergunte sobre detalhes: decida, anote em `DECISOES.md` e siga.
- Só pare se precisar de algo que só eu posso fazer (login, criar repositório, ativar uma configuração, gastar dinheiro). Nesse caso, diga o clique exato e continue com o que não depende disso.
- Ao fim de cada fase: rode os testes, abra o jogo num navegador em tamanho de celular (390x844), tire screenshot, olhe e corrija o que estiver feio ou quebrado. Depois faça commit e atualize `PROGRESSO.md`.
- Se a sessão acabar no meio, a próxima continua a partir de `PROGRESSO.md`.
- Nada de botão falso, "em breve" ou dado inventado passando por real. Se algo não ficou pronto, escreva em `PROGRESSO.md`.
- Nunca diga que algo funciona sem ter testado.

## 1. Tecnologia

- TypeScript + Vite. Interface em Preact. Partida desenhada em Canvas 2D ou PixiJS (escolha o que rodar melhor em celular intermediário).
- PWA com `vite-plugin-pwa`: manifesto, ícones próprios (incluindo maskable), instalável no Android e no iPhone, abre em tela cheia e funciona offline depois da primeira visita.
- Sem servidor e sem login. Site estático publicado no GitHub Pages por GitHub Actions. Configure o `base` do Vite com o nome do repositório.
- Saves em IndexedDB: 3 espaços, salvamento automático após cada round e botão para exportar/importar o save em arquivo.
- Atualização do app: avisar "Nova versão disponível" e nunca recarregar durante uma partida. Saves antigos têm de continuar abrindo (versione o formato e escreva migrações).
- Testes: Vitest para o motor e Playwright para o fluxo principal.

Estrutura:

```
src/motor/      simulação pura, sem nada de tela
src/render/     desenho da partida
src/ui/         telas
src/carreira/   calendário, mercado, finanças, evolução
src/dados/      leitura, validação e nomes alterados
mapas/          um JSON por mapa
public/data/    dados atualizados todo dia
scripts/        coleta, validação e calibragem
```

## 2. Motor da partida (a parte mais importante)

O round é **simulado de verdade**. Não sorteie o vencedor para depois animar.

- Motor puro e determinístico: mesma semente + mesmas decisões = mesmo resultado. Passo fixo de 20 ticks por segundo. Roda num Web Worker.
- O mesmo motor serve para a partida ao vivo e para simular rápido os outros jogos do campeonato, só que sem desenhar.
- 10 bonecos com posição, direção do olhar, vida, colete, arma, granadas, dinheiro e estado (andando, segurando ângulo, trocando tiro, cego, plantando, desarmando).
- Movimento por malha de navegação com A*. Ninguém atravessa parede. Correr faz barulho e revela posição próxima; andar é silencioso.
- Visão por cone e linha de visão. Paredes e smokes bloqueiam.
- Cada jogador só age pelo que viu, ouviu ou foi avisado pelo time. Nada de IA que enxerga tudo.
- Duelo calculado por mira, tempo de reação, arma, distância, vantagem de ângulo, estar parado ou correndo, cegueira, vida e apoio por perto. Dano por arma e por região (cabeça, corpo, perna).
- Trocas de kill (trade), entrada, lurk, rotação, retake, clutch, save de arma e recuo devem surgir desse comportamento.

### Utilitários, todos com efeito real

| Item | Efeito no motor | Na tela |
|---|---|---|
| Flash | cega conforme distância e se estava olhando | clarão e ícone de cego no boneco |
| Smoke | bloqueia visão até acabar; HE abre um buraco breve | nuvem que cresce, preenche o espaço e some |
| Molotov/incendiária | dano por segundo e nega área; smoke apaga | fogo animado |
| HE | dano por distância, reduzido por colete | explosão e números de dano |
| C4 | plantar, bipe acelerando, desarmar com e sem kit | bomba piscando, cronômetro e barra de desarme |

### Regras do CS2

MR12 (quem faz 13 primeiro), troca de lado após 12 rounds, prorrogação MR3, tempo de round, tempo da C4, dinheiro por kill, bônus por derrota, bônus de plant e preços das armas. **Confira os valores atuais na web antes de fixar** e deixe tudo em `src/motor/regras.json`, com a data da conferência.

## 3. Eu como técnico, round por round

Antes de cada round aparece a tela de tática, com tempo ajustável (15 s, 30 s ou sem limite). Eu escolho:

1. **Compra:** eco, force, half, full, com AWP dupla ou personalizada por jogador, incluindo dropar arma.
2. **Tática TR:** default, rush A, rush B, split A, split B, execute A, execute B, controle de meio, fake A→B, fake B→A, contato silencioso, jogar por pick.
3. **Tática CT:** 2-1-2, 3-1-1 A, 3-1-1 B, stack A, stack B, avanço agressivo, jogar recuado para retake, dupla de AWP, anti-eco.
4. **Ritmo:** lento, normal ou rápido.
5. **Agressividade:** de 1 a 5.
6. **Uso de utilitário:** economizar, normal ou tudo.
7. **Funções no round:** quem entra, quem segura a bomba, quem faz lurk, quem segura cada bomb.

Durante o round, posso dar até 2 ordens rápidas: "rotaciona", "executa agora", "recua e salva", "segura o pós-plant". Os jogadores demoram um instante para reagir.

- 4 pausas táticas por mapa, que recuperam moral e revelam uma tendência do adversário.
- O adversário também tem técnico: lê meus padrões. Se eu repetir a mesma tática, a eficácia cai porque ele se adapta. Eu também recebo leitura dele ("eles foram B em 4 dos últimos 5 rounds armados").
- Toda tática tem ponto forte e contra-tática. Nenhuma pode ser a melhor sempre.
- Botão "Auxiliar decide" para quem quer jogar rápido, e opção de criar e salvar minhas táticas, desenhando rotas e granadas no mapa.

Depois do round, um resumo curto: por que ganhamos ou perdemos, quem decidiu e o que o auxiliar sugere.

## 4. Partida na tela

- Mapa visto de cima, bonito e legível: paredes com volume e sombra, bombs A e B marcados, nomes das áreas.
- Bonecos com cor do time, direção, arma, vida e nick. Rastros de tiro, clarão de disparo, granadas voando em arco, corpos no chão, feed de kills.
- Placar, tempo, vivos de cada lado, dinheiro, C4 e barra com os 5 jogadores de cada time.
- Velocidade 1x, 2x, 4x, pausar e "pular para o fim do round". Zoom por pinça e câmera automática que segue a ação.
- Replay do round com linha do tempo e destaque dos lances.
- Opção de ver só o que meu time enxerga ou o mapa todo.
- Efeitos sonoros feitos por código (Web Audio), com botão de mudo. Nada de som extraído do CS2.
- Meta: 60 fps em celular intermediário, nunca abaixo de 30.

## 5. Mapas

Comece com 3 e chegue a 7, do estilo do map pool atual (confira na web qual é). Cada mapa deve lembrar o original no **estilo de jogo** (rotas, meio, bombs, equilíbrio CT/TR), com planta desenhada por você e nome alterado, por exemplo Miragem, Inferna, Nuka, Duste II, Anubes. Não copie arquivos, radares nem texturas do CS2.

Cada JSON tem paredes, coberturas, áreas com nome, spawns, bombs, ângulos fortes, posições de defesa e pontos de granada por tática. Um teste automático garante que todo bomb é alcançável e que nenhum spawn cai em parede.

## 6. Atributos a partir de estatísticas reais

Cada jogador tem os dados brutos (rating, K/D, ADR, KAST, KPR, DPR, abertura, clutch, AWP, por mapa) e atributos de 1 a 99 calculados deles:

mira, reflexo, entrada, AWP, utilitário, clutch, posicionamento, disciplina, comunicação, liderança (IGL), consistência.

- Compare cada jogador com os outros da base (percentil), dando peso 70% aos últimos 3 meses e 30% à carreira.
- Poucos mapas jogados = puxar para a média, para ninguém virar craque com 5 jogos.
- IGLs não podem ser ruins só por terem rating baixo: liderança melhora tática, leitura e reação do time inteiro.
- Se faltar um dado, estime e marque `"estimado": true`. A ficha do jogador mostra "estimado", a fonte e a data.
- Força do time = jogadores + entrosamento + mapa + moral + pontos do ranking da Valve.

## 7. Dados atualizados toda madrugada

O jogo lê `public/data/atual.json` ao abrir. Se estiver sem internet, usa a última cópia guardada. A tela inicial mostra "Dados de DD/MM/AAAA".

**Valve:** ranking oficial no repositório público `ValveSoftware/counter-strike_regional_standings`, no GitHub. Leia por um GitHub Actions diário às 06:17 UTC (03:17 de Brasília). A Valve não publica todo dia; se não mudou, mantenha.

**HLTV:** não tem API pública oficial e costuma bloquear robôs. Por isso:

- Não tente burlar bloqueio, CAPTCHA ou limite de acesso, e confira os termos de uso do site.
- Crie um adaptador `scripts/hltv` que recebe um arquivo `public/data/hltv.json` em formato documentado. Quem preenche esse arquivo é uma tarefa agendada do Claude (seção 13). O motor não pode depender de como os dados chegaram.
- Leia poucas páginas por dia, só números e nomes. Nunca textos, fotos ou logos.

**Segurança dos dados:** valide antes de publicar (times com 5 jogadores, rating entre 0,4 e 2,0, nenhum time sumindo de repente, variação diária plausível). Se falhar, mantenha o arquivo de ontem e registre o erro. Guarde 30 dias de histórico para mostrar setas de subida e queda.

**Carreira em andamento:** no início de cada carreira, pergunte:

- **Mundo vivo:** atributos dos jogadores reais acompanham a atualização diária, mas as transferências que eu fiz continuam valendo.
- **Mundo congelado:** usa os dados do dia em que a carreira começou.

Uma atualização nunca pode mudar uma partida em andamento.

## 8. Nomes alterados

Todos os times e jogadores aparecem com nome levemente alterado, mas reconhecível. O nome real nunca aparece na tela, só como chave interna, fora do que é mostrado.

- `src/dados/apelidos.json` guarda o par real → jogo. Uma vez criado, o apelido não muda mais.
- Jogador novo ganha apelido automático: trocar, dobrar ou remover uma letra (ex.: donk → donkk, ZywOo → ZywuO, FalleN → FallyN, m0NESY → m0NEZY, KSCERATO → KSCERATTO). Garanta que não fique igual a outro jogador real nem vire palavra ofensiva.
- Escudos e cores próprios, gerados por código. Sem logos, fotos, camisas ou nomes reais de campeonatos.
- Rodapé: "Jogo de fã, sem vínculo com Valve, HLTV, times ou jogadores."

## 9. Carreira

- Escolho um time existente (dificuldade conforme o ranking) ou crio o meu, começando de baixo.
- Temporada com calendário, classificatórias, ligas, torneios em sistema suíço, playoffs MD3, final MD5 e dois campeonatos mundiais por ano. Vetos de mapa feitos por mim.
- Ranking mundial próprio, que muda conforme os resultados.
- **Mercado:** olheiros, propostas, multa, salário, empréstimo, contrato, negociação com contraproposta, times rivais também contratam.
- **Treino semanal:** mira, tática, mapa específico, utilitário, entrosamento ou descanso. Cansaço e moral importam.
- **Evolução:** jovens crescem, veteranos perdem reflexo e ganham leitura. Categoria de base com jogadores fictícios.
- **Finanças:** patrocínio, premiação, salários, estrutura. Diretoria com metas; posso ser demitido e receber convite de outro time.
- Notícias e mensagens curtas geradas pelos acontecimentos reais da minha carreira.
- Estatísticas completas: por partida, temporada e histórico, sala de troféus e recordes.

## 10. Visual

- Pensado primeiro para celular em pé; partida também na horizontal. No PC, aproveita a largura.
- Cara de transmissão de e-sports com identidade própria. Nada de aparência de planilha ou modelo pronto.
- Do início ao primeiro round em no máximo 4 toques. Uma semana sem jogo passa em 1 toque.
- Texto de no mínimo 14 px, botões de no mínimo 44 px, não depender só de cor para diferenciar os times.
- Tutorial curto dentro da primeira partida, que pode ser pulado.

## 11. Fases e critério de pronto

1. **Base:** projeto, PWA, publicação automática. *Pronto quando:* o link abre no celular, instala e abre sem internet.
2. **Motor + 1 mapa:** round completo com movimento, tiro, utilitários e C4. *Pronto quando:* 1.000 rounds rodam sem travar, com a mesma semente dando o mesmo resultado.
3. **Partida jogável:** tela ao vivo, compra, táticas, ordens, economia, placar até 13 e prorrogação. *Pronto quando:* jogo uma partida inteira do começo ao fim.
4. **Dados reais:** semente da seção 12, atributos, apelidos, coleta diária e validação. *Pronto quando:* a rotina roda, e um arquivo quebrado de propósito é recusado.
5. **Calibragem** (seção abaixo).
6. **Carreira:** campeonato, mercado, treino, finanças. *Pronto quando:* um teste simula 3 temporadas sem erro e sem time falido em massa.
7. **Conteúdo:** 7 mapas, editor de táticas, replay, base.
8. **Acabamento:** som, tutorial, desempenho, revisão de todas as telas no celular.

### Calibragem (rode `npm run calibrar`, 2.000+ partidas)

- CT vence entre 47% e 55% dos rounds em cada mapa.
- Times de força igual ficam perto de 50/50. O nº 1 contra o nº 16 vence um mapa entre 68% e 82% das vezes: favorito, mas com zebra.
- Full buy contra eco vence entre 85% e 95%.
- Nenhuma tática passa de 58% contra todas as outras somadas.
- O rating médio simulado de cada jogador acompanha a ordem do real (correlação acima de 0,7).
- Smokes, flashes e molotovs têm de mudar resultado: sem utilitário, o ataque precisa vencer claramente menos.

Mostre os números finais em `CALIBRAGEM.md`.

## 12. Dados iniciais reais

Coletados em 29/12/2026. Ranking Valve de 20/12/2026, visto na HLTV. Rating de carreira: página geral de estatísticas da HLTV. Rating recente: últimos 3 meses contra times do top 50, do site esport.vision, que usa **fórmula própria** (não misture com o da HLTV sem normalizar). `-` = não coletado: busque ou marque como estimado.

Formato: `nick carreira/recente`

| # | Time | Pontos | Nome no jogo | Jogadores |
|---|---|---|---|---|
| 1 | FURIA | 1990 | Furya | FalleN 1.03/-, yuurih 1.07/-, YEKINDAR 1.04/-, KSCERATO 1.13/1.21, molodoy 1.18/1.22 |
| 2 | MOUZ | 1884 | Moux | torzsi 1.12/1.08, Spinx 1.08/1.14, xertioN 1.02/-, PR 1.03/1.08, xelex 1.07/- |
| 3 | Vitality | 1852 | Vitalyty | apEX 0.98/-, ropz 1.12/1.18, ZywOo 1.27/1.27, flameZ 1.04/1.08, mezii 1.04/- |
| 4 | Spirit | 1847 | Spyrit | sh1ro 1.21/1.09, magixx 0.98/-, tN1R 1.04/-, zont1x 1.00/-, donk 1.25/1.21 |
| 5 | Natus Vincere | 1835 | Natus Vyncere | Aleksib 0.91/-, iM 1.04/-, b1t 1.06/1.13, w0nderful 1.15/1.23, makazze 1.04/- |
| 6 | FUT | 1813 | Futt | SunPayus 1.10/1.10, xfl0ud 1.00/-, dem0n 1.02/1.15, Krabeni 1.00/-, dziugss 0.99/- |
| 7 | G2 | 1808 | G3 | huNter- 1.08/-, NertZ 1.07/-, r1nkle 1.10/-, HeavyGod 1.07/-, MATYS 1.07/- |
| 8 | 1win | 1762 | 1wyn | Ax1Le 1.08/-, nafany 0.94/-, BELCHONOKK 0.99/-, fame 1.04/-, ArtFr0st 1.14/1.09 |
| 9 | Aurora | 1753 | Aurorra | XANTARES 1.15/-, woxic 1.10/-, Jimpphat 1.09/1.09, kyxsan 0.94/-, Wicadia 1.05/1.09 |
| 10 | BetBoom | 1752 | BetBum | Boombl4 0.95/-, zorte 1.10/-, S1ren 0.98/-, d1Ledez 1.04/-, Magnojez 1.04/1.09 |
| 11 | Falcons | 1692 | Falkons | karrigan 0.88/-, NiKo 1.14/-, TeSeS 1.02/-, m0NESY 1.20/1.22, kyousuke 1.15/- |
| 12 | The MongolZ | 1688 | The MongulZ | nin9 1.05/-, bLitz 1.02/-, Techno 0.96/-, 910 1.08/1.12, cobrazera 1.03/- |
| 13 | Ninjas in Pyjamas | 1647 | Ninjaz in Pijamas | stavn 1.05/1.10, sjuush 1.01/-, Krimbo 1.06/-, adamb 1.01/-, xKacpersky 1.04/- |
| 14 | Nemiga | 1624 | Nemyga | KaiR0N- 1.03/-, Xant3r 0.97/-, robo 0.94/-, khaN 1.09/-, syph0 1.03/- |
| 15 | Legacy | 1591 | Legaci | arT 0.97/-, dumau 1.09/-, latto 1.08/1.10, try 1.16/-, ksloks 1.05/- |
| 16 | PARIVISION | 1548 | Parivizion | HObbit 1.05/-, FL1T 1.06/-, Jame 1.12/-, xiELO 1.01/-, zweih 1.00/- |

Times 17 a 32, só elenco (pontos Valve entre parênteses):

- Astralis (1522): phzy, siuhy, Staehr, Anlelele, ryu
- Liquid (1515): NAF, EliGE, malbsMd, JT, Jorko
- 100 Thieves (1507): device, rain, Gizmy, sirah, poiii
- HEROIC (1486): Brollan, nilo, susp, MartinezSa, Chr1zN
- B8 (1472): alex666, npl, kensizor, esenthial, s1zzi
- BIG (1469): tabseN, JDC, faveN, blameF, gr1ks
- MIBR (1452): LNZ, nqz, insani, venomzera, tomaszin
- fnatic (1438): fEAR, jambo, jackasmo, cairne, mazay
- FlyQuest (1430): jks, aliStair, INS, Vexite, nettik
- HOTU (1418): n0rb3r7, kade0, mizu, dwushka, frontales
- magic (1394): MaSvAl, lattykk, sFade8, AW, tenzy
- Luminosity (1371): Rainwaker, afro, lux, yxngstxr, AZUWU
- SINNERS (1367): beastik, SHOCK, MoDo, kisserek, stressarN
- Eternal Fire (1351): MisteM, regali, soulfly, Kvem, jottAAA
- FaZe (1344): frozen, Twistzz, Neityu, jcobbb, JBOEN
- Envy (1325): Maka, Lucky, misutaaa, Kursy, Graviti

Inclua também times brasileiros abaixo do top 32 (paiN, Fluxo, Imperial e outros), buscando os elencos atuais. Quero poder treinar vários times do Brasil.

Descubra na web a função de cada jogador (IGL, AWP, entry, lurker, suporte, âncora).

## 13. Tarefa diária da HLTV

Quando o jogo estiver publicado, me ajude a criar uma tarefa agendada no Claude, todo dia às 03:40 de Brasília, com este texto (troque o repositório):

> Atualize os dados do jogo no repositório USUARIO/REPOSITORIO. Leia na web o ranking atual e as estatísticas de jogadores da HLTV dos times que constam em `public/data/hltv.json`, em poucas páginas. Se o site recusar o acesso, não tente contornar: mantenha os dados anteriores e registre em `data-log.md`. Atualize só números, elencos e data, no formato documentado em `scripts/hltv/FORMATO.md`. Rode `npm run validar-dados`. Se passar, faça commit e push na branch principal; se falhar, não publique e me diga o motivo.

## 14. O que evitar

- Copiar código, arte, telas, sons ou textos de Esports Manager, Brasfoot ou CS2. Aproveite as ideias de jogabilidade e faça o resto original.
- Resultado decidido por sorteio com animação por cima.
- Telas cheias de números sem dizer o que importa.
- Pular a calibragem.
- Anúncios, compras, apostas ou skins.

**Comece agora pela Fase 1 e siga até o fim.**
