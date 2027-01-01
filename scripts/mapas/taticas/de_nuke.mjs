// Posições, rotas e granadas da Nuke, marcadas à mão em metros sobre o radar (ver scripts/mapas/ver.mjs).
// O andar de baixo (bomb B, túneis) fica à esquerda e o Heaven em cima, à direita, os dois deslocados: ver ANEXO em grade.mjs.
export const nome = 'Nuke';
/** Nome do lugar no jogo -> como se fala aqui. */
export const lugares = {
  BombsiteA: 'Bomb A', BombsiteB: 'Bomb B', TSpawn: 'Base TR', CTSpawn: 'Base CT', Outside: 'Pátio', Lobby: 'Lobby', Vending: 'Máquinas', Trophy: 'Troféus', Control: 'Controle', Ramp: 'Rampa', Admin: 'Admin', Hell: 'Inferno', LockerRoom: 'Vestiário',
  Hut: 'Cabana', Squeaky: 'Portinha', Mini: 'Mini', Garage: 'Garagem', Secret: 'Secret', Tunnels: 'Túneis', Observation: 'Janelão', Decon: 'Decon', Vents: 'Duto', Heaven: 'Heaven', Rafters: 'Vigas', Crane: 'Ponte', Catwalk: 'Sacada',
};
export const neutras = ['Base TR', 'Lobby', 'Máquinas', 'Troféus', 'Base CT', 'Garagem'];
const d = (nome, p, olhar) => ({ nome, p, olhar });
export const tatica = {
  spawns: { TR: [[20.5, 50.5], [18.5, 49.5], [22.5, 49.5], [19.5, 52.5], [23.5, 52.5]], CT: [[130.5, 34.5], [129.5, 36.5], [132.5, 33.5], [130.5, 37.5], [133.5, 35.5]] },
  bombs: { A: { plante: [90, 38, 9, 11], centro: [94.5, 47.5] }, B: { plante: [27, 92, 10, 11], centro: [32.5, 95.5] } },
  defesa: {
    A: [d('Fundo do A', [95.5, 55.5], [89.5, 46.5]), d('Bomb A', [95.5, 47.5], [89.5, 46.5]), d('Canto do A', [97.5, 53.5], [86.5, 57.5]), d('Mini', [93.5, 58.5], [86.5, 57.5]), d('Heaven', [128.5, 12.5], [89.5, 46.5])],
    B: [d('Passarela do B', [27.5, 87.5], [31.5, 77.5]), d('Fundo do B', [27.5, 101.5], [31.5, 77.5]), d('Bomb B', [35.5, 95.5], [31.5, 77.5]), d('Portas do B', [37.5, 89.5], [31.5, 77.5])],
    meio: [d('Mini', [91.5, 59.5], [89.5, 46.5]), d('Pátio', [109.5, 65.5], [72.5, 68.5]), d('Sacada', [138.5, 10.5], [102.5, 70.5])],
    avanco: [d('Secret', [93.5, 85.5], [76.5, 76.5]), d('Mini', [91.5, 65.5], [85.5, 72.5]), d('Pátio avançado', [104.5, 60.5], [73.5, 72.5])],
  },
  ataque: {
    // Medido em scripts/medir-taticas.ts: ver treino em src/motor/mapa.ts.
    treino: { splitB: { meio: 4 }, meio: { passo: 0.05 }, executeB: { gran: 2 }, rushA: { passo: 0.6 }, fakeBA: { meio: 1 }, fakeAB: { passo: 0.65 }, splitA: { meio: 1 } },
    A: {
      espera: [[81.5, 49.5], [81.5, 47.5], [80.5, 45.5], [79.5, 47.5], [79.5, 49.5]], entrada: [[89.5, 46.5], [89.5, 48.5], [88.5, 45.5], [90.5, 50.5], [87.5, 44.5]],
      pos: [[87.5, 45.5], [88.5, 37.5], [97.5, 57.5], [90.5, 57.5], [99.5, 48.5]], smokes: [[103.5, 36.5], [99.5, 42.5]], flashes: [[95.5, 52.5]], molotovs: [[98.5, 58.5], [98.5, 40.5]],
    },
    B: {
      espera: [[87.5, 13.5], [86.5, 11.5], [88.5, 9.5], [86.5, 15.5], [87.5, 8.5]], entrada: [[31.5, 77.5], [30.5, 78.5], [33.5, 77.5], [28.5, 79.5], [35.5, 78.5]],
      pos: [[29.5, 74.5], [36.5, 80.5], [25.5, 84.5], [38.5, 90.5], [28.5, 101.5]], smokes: [[41.5, 83.5], [40.5, 95.5]], flashes: [[31.5, 86.5]], molotovs: [[35.5, 97.5], [27.5, 101.5]],
    },
    meio: { espera: [[66.5, 63.5], [68.5, 65.5], [66.5, 66.5], [70.5, 68.5], [68.5, 68.5]], smokes: [[107.5, 74.5], [108.5, 58.5]], paraA: [93.5, 67.5], paraB: [109.5, 81.5], entraA: [[92.5, 60.5], [94.5, 60.5]], entraB: [[40.5, 95.5], [40.5, 96.5]] },
    flanco: { A: { espera: [75.5, 57.5], via: [81.5, 57.5], entrada: [86.5, 57.5] }, B: { espera: [90.5, 75.5], via: [109.5, 81.5], entrada: [40.5, 94.5] } },
  },
};
