// Posições, rotas e granadas da Inferno, marcadas à mão em metros sobre o radar (ver scripts/mapas/ver.mjs).
export const nome = 'Inferno';
/** Nome do lugar no jogo -> como se fala aqui. */
export const lugares = {
  BombsiteA: 'Bomb A', BombsiteB: 'Bomb B', TSpawn: 'Base TR', CTSpawn: 'Base CT', TRamp: 'Rampa TR', LowerMid: 'Baixada', Middle: 'Meio', TopofMid: 'Topo do meio', SecondMid: 'Meio 2',
  Banana: 'Banana', Ruins: 'Ruínas', Arch: 'Arco', Library: 'Biblioteca', Pit: 'Buraco', Quad: 'Quadra', Balcony: 'Sacada', Apartments: 'Apartamento', Upstairs: 'Quarto', Kitchen: 'Cozinha', Bridge: 'Ponte', BackAlley: 'Beco', Underpass: 'Túnel',
};
export const neutras = ['Base TR', 'Rampa TR', 'Baixada', 'Ponte', 'Quarto', 'Cozinha', 'Base CT'];
const d = (nome, p, olhar) => ({ nome, p, olhar });
export const tatica = {
  spawns: { TR: [[4.5, 75.5], [3.5, 77.5], [5.5, 77.5], [4.5, 79.5], [6.5, 80.5]], CT: [[105.5, 34.5], [104.5, 36.5], [106.5, 37.5], [104.5, 39.5], [106.5, 31.5]] },
  bombs: { A: { plante: [92, 74, 7, 9], centro: [96.5, 76.5] }, B: { plante: [49, 15, 10, 10], centro: [56.5, 20.5] } },
  recua: 2, // no retake, só larga o bomb quem ficou sozinho
  defesa: {
    A: [d('Fundo do A', [105.5, 73.5], [99, 89]), d('Bomb A', [95.5, 83.5], [94.5, 89.5]), d('Areia', [101.5, 85.5], [90.5, 89.5]), d('Canto do A', [105.5, 82.5], [94.5, 89.5])],
    B: [d('Laranjas', [57.5, 23.5], [64.5, 28.5]), d('Coluna do B', [51.5, 23.5], [64.5, 28.5]), d('Canto do B', [49.5, 25.5], [63.5, 27.5]), d('Caixão', [55.5, 11.5], [65.5, 28.5])],
    meio: [d('Arco', [82.5, 62.5], [80.5, 80.5]), d('Topo do meio', [81.5, 75.5], [62.5, 76.5]), d('Quadra', [83.5, 88.5], [80.5, 80.5])],
    avanco: [d('Banana avançada', [54.5, 40.5], [50.5, 52.5]), d('Apartamento', [86.5, 98.5], [76, 98]), d('Meio avançado', [73.5, 75.5], [53.5, 74.5])],
  },
  ataque: {
    // Medido em scripts/medir-taticas.ts: ver treino em src/motor/mapa.ts.
    treino: { pick: { passo: 0.05 }, splitB: { meio: 1 } },
    A: {
      espera: [[65.5, 82.5], [64.5, 84.5], [66.5, 80.5], [64.5, 87.5], [65.5, 86.5]], entrada: [[88.5, 88.5], [90.5, 89.5], [92.5, 88.5], [86.5, 89.5], [94.5, 89.5]],
      pos: [[104.5, 92.5], [103.5, 66.5], [92.5, 91.5], [97.5, 95.5], [94.5, 84.5]], smokes: [[91.5, 62.5], [104.5, 63.5]], flashes: [[97.5, 86.5]], molotovs: [[104.5, 92.5], [95.5, 85.5]],
    },
    B: {
      espera: [[47.5, 62.5], [48.5, 60.5], [47.5, 58.5], [48.5, 64.5], [49.5, 57.5]], entrada: [[64.5, 30.5], [65.5, 28.5], [63.5, 27.5], [66.5, 26.5], [64.5, 25.5]],
      pos: [[66.5, 34.5], [55.5, 10.5], [49.5, 13.5], [64.5, 20.5], [62.5, 27.5]], smokes: [[73.5, 20.5], [56.5, 8.5]], flashes: [[57.5, 17.5]], molotovs: [[60.5, 15.5], [52.5, 13.5]],
    },
    meio: { espera: [[58.5, 75.5], [60.5, 76.5], [56.5, 74.5], [62.5, 77.5], [54.5, 75.5]], smokes: [[84.5, 61.5], [84.5, 88.5]], paraA: [80.5, 77.5], paraB: [91.5, 54.5], entraA: [[90.5, 89.5], [92.5, 88.5]], entraB: [[74.5, 19.5], [76.5, 18.5]] },
    flanco: { A: { espera: [75.5, 106.5], via: [88.5, 98.5], entrada: [99.5, 89.5] }, B: { espera: [57.5, 77.5], via: [48.5, 64.5], entrada: [66.5, 25.5] } },
  },
};
