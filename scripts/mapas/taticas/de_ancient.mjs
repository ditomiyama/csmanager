// Posições, rotas e granadas da Ancient, marcadas à mão em metros sobre o radar (ver scripts/mapas/ver.mjs).
export const nome = 'Ancient';
/** Nome do lugar no jogo -> como se fala aqui. */
export const lugares = {
  BombsiteA: 'Bomb A', BombsiteB: 'Bomb B', TSpawn: 'Base TR', CTSpawn: 'Base CT', Middle: 'Meio', TopofMid: 'Topo do meio', MainHall: 'Main', SideHall: 'Donut', House: 'Casinha', Alley: 'Lane',
  SideEntrance: 'Caverna', Ramp: 'Rampa', TSideUpper: 'Cotovelo', TSideLower: 'Fundo da rampa', Outside: 'Pátio TR', Ruins: 'Ruínas', Water: 'Água', Tunnel: 'Túnel',
};
export const neutras = ['Base TR', 'Pátio TR', 'Túnel', 'Água', 'Ruínas', 'Fundo da rampa', 'Base CT'];
const d = (nome, p, olhar) => ({ nome, p, olhar });
export const tatica = {
  spawns: { TR: [[46.5, 103.5], [44.5, 102.5], [48.5, 102.5], [45.5, 105.5], [49.5, 105.5]], CT: [[49.5, 9.5], [47.5, 8.5], [51.5, 8.5], [48.5, 6.5], [51.5, 11.5]] },
  bombs: { A: { plante: [19, 22, 10, 6], centro: [22.5, 25.5] }, B: { plante: [76, 41, 11, 7], centro: [84.5, 44.5] } },
  defesa: {
    A: [d('Saída do Main', [11.5, 28.5], [8.5, 36.5]), d('Bomb A', [25.5, 23.5], [24.5, 33.5]), d('Fundo do A', [11.5, 15.5], [8.5, 36.5]), d('Canto do A', [31.5, 25.5], [24.5, 33.5])],
    B: [d('Bomb B', [84.5, 45.5], [91.5, 51.5]), d('Canto do B', [78.5, 49.5], [74.5, 40.5]), d('Lane', [87.5, 37.5], [91.5, 51.5]), d('Fundo do B', [81.5, 49.5], [89.5, 51.5])],
    meio: [d('Topo do meio', [45.5, 45.5], [45.5, 65.5]), d('Donut', [27.5, 47.5], [35.5, 50.5]), d('Casinha', [46.5, 37.5], [46.5, 60.5])],
    avanco: [d('Main', [13.5, 47.5], [14.5, 62.5]), d('Rampa avançada', [91.5, 54.5], [88.5, 67.5]), d('Meio avançado', [41.5, 51.5], [44.5, 65.5])],
  },
  ataque: {
    // Medido em scripts/medir-taticas.ts: ver treino em src/motor/mapa.ts.
    treino: { executeA: { passo: 0.05 }, executeB: { passo: 0.6 }, pick: { passo: 0.05 }, meio: { meio: 3 } },
    A: {
      espera: [[14.5, 60.5], [13.5, 62.5], [15.5, 62.5], [12.5, 64.5], [14.5, 65.5]], entrada: [[7.5, 37.5], [8.5, 36.5], [6.5, 35.5], [8.5, 34.5], [7.5, 33.5]],
      pos: [[8.5, 31.5], [24.5, 35.5], [14.5, 17.5], [6.5, 26.5], [30.5, 28.5]], smokes: [[36.5, 18.5], [23.5, 17.5]], flashes: [[17.5, 24.5]], molotovs: [[29.5, 22.5], [15.5, 17.5]],
    },
    B: {
      espera: [[89.5, 66.5], [91.5, 66.5], [87.5, 66.5], [93.5, 66.5], [85.5, 65.5]], entrada: [[91.5, 51.5], [90.5, 50.5], [92.5, 50.5], [89.5, 50.5], [88.5, 51.5]],
      pos: [[91.5, 55.5], [77.5, 51.5], [90.5, 36.5], [76.5, 40.5], [86.5, 51.5]], smokes: [[91.5, 34.5], [76.5, 34.5]], flashes: [[83.5, 40.5]], molotovs: [[77.5, 37.5], [77.5, 45.5]],
    },
    meio: { espera: [[44.5, 65.5], [46.5, 66.5], [42.5, 65.5], [48.5, 66.5], [40.5, 65.5]], smokes: [[46.5, 40.5], [46.5, 36.5]], paraA: [31.5, 50.5], paraB: [63.5, 58.5], entraA: [[24.5, 34.5], [25.5, 33.5]], entraB: [[73.5, 41.5], [74.5, 40.5]] },
    flanco: { A: { espera: [38.5, 50.5], via: [25.5, 45.5], entrada: [23.5, 33.5] }, B: { espera: [63.5, 65.5], via: [70.5, 50.5], entrada: [74.5, 41.5] } },
  },
};
