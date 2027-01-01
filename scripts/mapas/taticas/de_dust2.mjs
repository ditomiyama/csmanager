// Posições, rotas e granadas da Dust II, marcadas à mão em metros sobre o radar (ver scripts/mapas/ver.mjs).
export const nome = 'Dust II';
/** Nome do lugar no jogo -> como se fala aqui. */
export const lugares = {
  BombsiteA: 'Bomb A', BombsiteB: 'Bomb B', TSpawn: 'Base TR', CTSpawn: 'Base CT', TRamp: 'Rampa TR', TopofMid: 'Topo do meio', Middle: 'Meio', MidDoors: 'Portas do meio',
  LongA: 'Fundo', LongDoors: 'Portas do fundo', OutsideLong: 'Entrada do fundo', Pit: 'Buraco', Side: 'Lateral do fundo', ARamp: 'Rampa do A', UnderA: 'Embaixo do A',
  Catwalk: 'Varanda', ShortStairs: 'Escada da varanda', ExtendedA: 'Varanda do A', UpperTunnel: 'Escuro', LowerTunnel: 'Escuro baixo', TunnelStairs: 'Escada do escuro', OutsideTunnel: 'Entrada do escuro', BDoors: 'Portas do B', Hole: 'Janela do B',
};
export const neutras = ['Base TR', 'Rampa TR', 'Topo do meio', 'Base CT'];
const d = (nome, p, olhar) => ({ nome, p, olhar });
export const tatica = {
  spawns: { TR: [[36.5, 98.5], [34.5, 100.5], [38.5, 100.5], [35.5, 103.5], [39.5, 103.5]], CT: [[60.5, 18.5], [62.5, 19.5], [60.5, 24.5], [58.5, 25.5], [62.5, 24.5]] },
  bombs: { A: { plante: [84, 14, 5, 7], centro: [86.5, 18.5] }, B: { plante: [14, 8, 8, 9], centro: [18.5, 13.5] } },
  defesa: {
    A: [d('Carro do fundo', [99.5, 32.5], [90, 55]), d('Rampa do A', [93.5, 19.5], [92, 45]), d('Caixas do A', [80.5, 12.5], [66.5, 31]), d('Fundo do bomb', [86.5, 5.5], [70, 13])],
    B: [d('Janela do B', [24.5, 12.5], [7.5, 31.5]), d('Portas do B', [25.5, 22.5], [10, 30]), d('Fundo do bomb', [5.5, 9.5], [7, 34]), d('Canto do B', [20.5, 9.5], [8, 33])],
    meio: [d('Portas do meio', [46.5, 28.5], [46.5, 48]), d('Varanda do A', [66.5, 29.5], [66, 42]), d('Base CT', [51.5, 25.5], [46, 33])],
    avanco: [d('Fundo avançado', [84.5, 54.5], [73.5, 58.5]), d('Varanda avançada', [55.5, 42.5], [51.5, 54.5]), d('Escuro baixo', [34.5, 43.5], [29.5, 46.5])],
  },
  ataque: {
    // Medido em scripts/medir-taticas.ts: ver treino em src/motor/mapa.ts.
    treino: { splitA: { meio: 1 }, executeB: { gran: 4 }, splitB: { gran: 8, passo: 0.05 }, meio: { passo: 0.05 }, fakeBA: { meio: 1, passo: 0.05, gran: 3 }, rushB: { passo: 1 } },
    A: {
      espera: [[79.5, 55.5], [82.5, 57.5], [83.5, 54.5], [81.5, 55.5], [80.5, 57.5]], entrada: [[92.5, 27.5], [94.5, 26.5], [91.5, 29.5], [95.5, 28.5], [93.5, 31.5]],
      pos: [[96.5, 27.5], [91.5, 13.5], [79.5, 12.5], [95.5, 60.5], [72.5, 18.5]], smokes: [[88.5, 24.5], [71.5, 24.5], [68.5, 13.5]], flashes: [[86.5, 16.5]], molotovs: [[86.5, 5.5], [99.5, 24.5]],
    },
    B: {
      espera: [[8.5, 49.5], [11.5, 49.5], [10.5, 51.5], [12.5, 51.5], [4.5, 50.5]], entrada: [[7.5, 31.5], [9.5, 30.5], [5.5, 30.5], [8.5, 28.5], [11.5, 29.5]],
      pos: [[6.5, 37.5], [16.5, 26.5], [9.5, 25.5], [6.5, 12.5], [20.5, 23.5]], smokes: [[24.5, 23.5], [22.5, 12.5]], flashes: [[13.5, 21.5]], molotovs: [[5.5, 9.5], [20.5, 29.5]],
    },
    meio: { espera: [[46.5, 65.5], [48.5, 67.5], [45.5, 68.5], [51.5, 68.5], [43.5, 67.5]], smokes: [[46.5, 35.5], [53.5, 26.5]], paraA: [59.5, 43.5], paraB: [46.5, 32.5], entraA: [[70.5, 13.5], [71.5, 14.5]], entraB: [[24.5, 22.5], [25.5, 21.5]] },
    flanco: { A: { espera: [52.5, 66.5], via: [59.5, 43.5], entrada: [70.5, 14.5] }, B: { espera: [44.5, 65.5], via: [36.5, 43.5], entrada: [24.5, 22.5] } },
  },
};
