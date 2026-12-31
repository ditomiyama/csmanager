// Posições, rotas e granadas da Cache, marcadas à mão em metros sobre o radar (ver scripts/mapas/ver.mjs).
export const nome = 'Cache';
/** Nome do lugar no jogo -> como se fala aqui. */
export const lugares = {
  BombsiteA: 'Bomb A', BombsiteB: 'Bomb B', TSpawn: 'Base TR', CTSpawn: 'Base CT', Squeaky: 'Portinha', AHalls: 'Corredor do A', Quad: 'Quad', Corner: 'Canto', AMain: 'Main A', LongA: 'Longo do A', Lockers: 'Armários', ForkLift: 'Empilhadeira',
  Truck: 'Caminhão', ElectricalBox: 'Caixa de luz', Toxic: 'Tóxico', Ladder: 'Escada', OutsideA: 'Fora do A', Highway: 'Highway', TTruck: 'Caminhão TR', AStairs: 'Escada do A', CTLane: 'Rua CT', Cubby: 'Nicho', TYard: 'Pátio TR', Mid: 'Meio', Garage: 'Garagem',
  BusStop: 'Ponto de ônibus', Connector: 'Conector', Sandbags: 'Sacos', Bear: 'Urso', Useless: 'Sala vazia', BackHall: 'Fundo do Checkers', Checkers: 'Checkers', TreeRoom: 'Árvore', Heaven: 'Céu', BHalls: 'Corredor do B', OutsideB: 'Fora do B', BMain: 'Main B', Rafters: 'Vigas', Headshot: 'Headshot', SunRoom: 'Sala do sol',
};
export const neutras = ['Base TR', 'Pátio TR', 'Caminhão TR', 'Fora do A', 'Fora do B', 'Longo do A', 'Sala vazia', 'Corredor do B', 'Base CT', 'Ponto de ônibus'];
const d = (nome, p, olhar) => ({ nome, p, olhar });
export const tatica = {
  spawns: { TR: [[122.5, 60.5], [121.5, 58.5], [121.5, 62.5], [124.5, 59.5], [124.5, 62.5]], CT: [[9.5, 42.5], [8.5, 40.5], [10.5, 40.5], [8.5, 45.5], [10.5, 45.5]] },
  bombs: { A: { plante: [37, 8, 9, 15], centro: [40.5, 15.5] }, B: { plante: [39, 86, 14, 12], centro: [46.5, 91.5] } },
  recua: 2, // no retake, só larga o bomb quem ficou sozinho
  defesa: {
    A: [d('Bomb A', [43.5, 9.5], [58.5, 16.5]), d('Caminhão', [33.5, 29.5], [58.5, 16.5]), d('Empilhadeira', [49.5, 23.5], [58.5, 16.5]), d('Quad', [39.5, 4.5], [50.5, 8.5])],
    B: [d('Fundo do B', [43.5, 93.5], [52.5, 76.5]), d('Headshot', [38.5, 92.5], [52.5, 76.5]), d('Bomb B', [44.5, 86.5], [52.5, 76.5]), d('Vigas', [43.5, 77.5], [52.5, 76.5])],
    meio: [d('Highway', [42.5, 40.5], [60.5, 53.5]), d('Conector', [36.5, 58.5], [50.5, 54.5]), d('Sacos', [46.5, 60.5], [66.5, 53.5])],
    avanco: [d('Main A', [63.5, 15.5], [64.5, 36.5]), d('Main B', [58.5, 77.5], [59.5, 87.5]), d('Meio avançado', [51.5, 49.5], [65.5, 53.5])],
  },
  ataque: {
    // Medido em scripts/medir-taticas.ts: ver treino em src/motor/mapa.ts.
    treino: { rushB: { passo: 1 }, executeB: { passo: 1 }, fakeAB: { passo: 1 }, splitA: { passo: 0.05 }, pick: { gran: 8 } },
    A: {
      espera: [[64.5, 28.5], [65.5, 30.5], [63.5, 30.5], [65.5, 32.5], [63.5, 32.5]], entrada: [[58.5, 16.5], [57.5, 15.5], [57.5, 17.5], [58.5, 18.5], [58.5, 14.5]],
      pos: [[42.5, 21.5], [38.5, 9.5], [48.5, 5.5], [40.5, 26.5], [38.5, 25.5]], smokes: [[36.5, 26.5], [43.5, 27.5]], flashes: [[48.5, 14.5]], molotovs: [[39.5, 4.5], [42.5, 12.5]],
    },
    B: {
      espera: [[58.5, 84.5], [60.5, 85.5], [58.5, 86.5], [62.5, 84.5], [60.5, 87.5]], entrada: [[52.5, 76.5], [51.5, 75.5], [51.5, 77.5], [50.5, 76.5], [52.5, 78.5]],
      pos: [[50.5, 79.5], [42.5, 81.5], [50.5, 80.5], [45.5, 74.5], [48.5, 95.5]], smokes: [[33.5, 83.5], [38.5, 79.5]], flashes: [[44.5, 82.5]], molotovs: [[46.5, 88.5], [38.5, 92.5]],
    },
    meio: { espera: [[65.5, 53.5], [66.5, 51.5], [66.5, 55.5], [70.5, 52.5], [70.5, 54.5]], smokes: [[41.5, 46.5], [38.5, 60.5]], paraA: [42.5, 44.5], paraB: [35.5, 58.5], entraA: [[41.5, 27.5], [42.5, 25.5]], entraB: [[32.5, 82.5], [33.5, 81.5]] },
    flanco: { A: { espera: [70.5, 4.5], via: [57.5, 4.5], entrada: [51.5, 8.5] }, B: { espera: [57.5, 79.5], via: [52.5, 69.5], entrada: [44.5, 72.5] } },
  },
};
