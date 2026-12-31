// Posições, rotas e granadas da Mirage, marcadas à mão em metros sobre o radar (ver scripts/mapas/ver.mjs).
export const nome = 'Mirage';
/** Nome do lugar no jogo -> como se fala aqui. */
export const lugares = {
  BombsiteA: 'Bomb A', BombsiteB: 'Bomb B', Apartments: 'Apartamento', BackAlley: 'Beco', House: 'Casa', SideAlley: 'Rua lateral', TSpawn: 'Base TR', CTSpawn: 'Base CT',
  TopofMid: 'Topo do meio', Middle: 'Meio', Catwalk: 'Varanda', Connector: 'Conector', Jungle: 'Selva', SnipersNest: 'Janela', Stairs: 'Escada', TRamp: 'Rampa', PalaceAlley: 'Beco da rampa',
  PalaceInterior: 'Palácio', Scaffolding: 'Sacada', Shop: 'Mercado', Truck: 'Van', Ladder: 'Escadinha', Underpass: 'Rato',
};
export const neutras = ['Base TR', 'Rua lateral', 'Topo do meio', 'Base CT'];
const d = (nome, p, olhar) => ({ nome, p, olhar });
export const tatica = {
  spawns: { TR: [[100.5, 21.5], [98.5, 23.5], [102.5, 23.5], [99.5, 26.5], [102.5, 27.5]], CT: [[30.5, 74.5], [28.5, 73.5], [28.5, 76.5], [26.5, 75.5], [30.5, 77.5]] },
  bombs: { A: { plante: [53, 76, 9, 7], centro: [56.5, 79.5] }, B: { plante: [12, 12, 9, 9], centro: [16.5, 17.5] } },
  defesa: {
    A: [d('Escada', [57.5, 63.5], [71, 63]), d('Base CT', [47.5, 86.5], [68, 67]), d('Caixa do bomb', [51.5, 74.5], [69, 66]), d('Selva', [46.5, 57.5], [68, 77])],
    B: [d('Van', [13.5, 7.5], [25, 8]), d('Janela do mercado', [19.5, 31.5], [25, 9]), d('Banco', [1.5, 10.5], [24, 9]), d('Coluna do bomb', [22.5, 20.5], [30, 12])],
    meio: [d('Janela', [39.5, 39.5], [66, 41]), d('Conector', [51.5, 47.5], [51.5, 40]), d('Varanda', [46.5, 18.5], [48, 30])],
    avanco: [d('Rampa avançada', [78.5, 61.5], [82, 62]), d('Meio avançado', [48.5, 42.5], [70, 38]), d('Canto do meio', [60.5, 45.5], [74, 34])],
  },
  ataque: {
    // Medido em scripts/medir-taticas.ts: ver treino em src/motor/mapa.ts.
    treino: { rushA: { passo: 1 }, rushB: { seg: 8 }, fakeAB: { meio: 1 } },
    A: {
      espera: [[84.5, 60.5], [86.5, 61.5], [85.5, 58.5], [86.5, 57.5], [84.5, 56.5]], entrada: [[69.5, 64.5], [70.5, 62.5], [68.5, 66.5], [71.5, 65.5], [70.5, 60.5]],
      pos: [[66.5, 65.5], [70.5, 77.5], [63.5, 77.5], [58.5, 63.5], [56.5, 66.5]], smokes: [[56.5, 63.5], [45.5, 83.5], [46.5, 60.5]], flashes: [[60.5, 70.5]], molotovs: [[63.5, 82.5]],
    },
    B: {
      espera: [[40.5, 8.5], [41.5, 6.5], [39.5, 10.5], [40.5, 5.5], [46.5, 8.5]], entrada: [[25.5, 8.5], [23.5, 8.5], [27.5, 9.5], [21.5, 8.5], [28.5, 8.5]],
      pos: [[18.5, 2.5], [28.5, 15.5], [38.5, 16.5], [30.5, 10.5], [16.5, 3.5]], smokes: [[9.5, 30.5], [19.5, 31.5]], flashes: [[16.5, 10.5]], molotovs: [[2.5, 10.5], [13.5, 5.5]],
    },
    meio: { espera: [[77.5, 32.5], [79.5, 34.5], [76.5, 30.5], [78.5, 29.5], [79.5, 31.5]], smokes: [[39.5, 39.5], [51.5, 46.5]], paraA: [51.5, 47.5], paraB: [47.5, 24.5], entraA: [[51.5, 57.5], [52.5, 59.5]], entraB: [[37.5, 18.5], [35.5, 17.5]] },
    flanco: { A: { espera: [92.5, 75.5], via: [77.5, 82.5], entrada: [68.5, 78.5] }, B: { espera: [66.5, 33.5], via: [47.5, 26.5], entrada: [37.5, 18.5] } },
  },
};
