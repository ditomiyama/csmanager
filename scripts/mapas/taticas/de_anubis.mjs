// Posições, rotas e granadas da Anubis, marcadas à mão em metros sobre o radar (ver scripts/mapas/ver.mjs).
export const nome = 'Anubis';
/** Nome do lugar no jogo -> como se fala aqui. */
export const lugares = {
  BombsiteA: 'Bomb A', BombsiteB: 'Bomb B', TSpawn: 'Base TR', CTSpawn: 'Base CT', CTSideUpper: 'Saguão CT', Water: 'Rio', Tunnel: 'Túnel CT', TunnelStairs: 'Escada do túnel', Heaven: 'Céu', Fountain: 'Fonte', Walkway: 'Passarela', Main: 'Main',
  SnipersNest: 'Ninho', LowerTunnel: 'Passagem', Alley: 'Beco', Bricks: 'Tijolos', BackofB: 'Fundo do B', PalaceInterior: 'Templo', Middle: 'Meio', MidDoors: 'Portas', Bridge: 'Ponte', Canal: 'Canal', Connector: 'Conector',
  TSideUpper: 'Corredor TR', TStairs: 'Escada TR', OutsideLong: 'Longo do B', Ruins: 'Ruínas', Street: 'Rua TR',
};
export const neutras = ['Base TR', 'Rua TR', 'Corredor TR', 'Escada TR', 'Ruínas', 'Base CT', 'Rio', 'Saguão CT'];
const d = (nome, p, olhar) => ({ nome, p, olhar });
export const tatica = {
  spawns: { TR: [[45.5, 119.5], [43.5, 118.5], [47.5, 118.5], [44.5, 121.5], [48.5, 121.5]], CT: [[38.5, 26.5], [36.5, 25.5], [40.5, 25.5], [37.5, 28.5], [41.5, 28.5]] },
  bombs: { A: { plante: [76, 29, 9, 8], centro: [78.5, 35.5] }, B: { plante: [20, 60, 9, 8], centro: [21.5, 66.5] } },
  defesa: {
    A: [d('Canto do A', [87.5, 28.5], [92.5, 41.5]), d('Fonte', [87.5, 33.5], [92.5, 41.5]), d('Coluna do A', [83.5, 41.5], [76.5, 43.5]), d('Bomb A', [85.5, 31.5], [92.5, 41.5])],
    B: [d('Canto do B', [11.5, 64.5], [11.5, 71.5]), d('Bomb B', [29.5, 67.5], [11.5, 71.5]), d('Conector', [29.5, 73.5], [11.5, 71.5]), d('Beco', [20.5, 55.5], [11.5, 71.5])],
    meio: [d('Meio', [57.5, 56.5], [50.5, 66.5]), d('Templo', [47.5, 42.5], [54.5, 41.5]), d('Fundo do meio', [58.5, 41.5], [57.5, 60.5])],
    avanco: [d('Portas', [56.5, 60.5], [50.5, 69.5]), d('Main', [93.5, 50.5], [85.5, 59.5]), d('Conector', [33.5, 73.5], [44.5, 77.5])],
  },
  ataque: {
    // Medido em scripts/medir-taticas.ts: ver treino em src/motor/mapa.ts.
    treino: { rushA: { passo: 0.05 }, contato: { passo: 0.05 }, meio: { meio: 2 }, splitB: { meio: 1 }, pick: { gran: 2, passo: 0.05 }, rushB: { seg: 12, passo: 0 } },
    A: {
      espera: [[91.5, 55.5], [90.5, 57.5], [92.5, 57.5], [89.5, 59.5], [91.5, 59.5]], entrada: [[91.5, 41.5], [92.5, 40.5], [90.5, 40.5], [93.5, 41.5], [89.5, 39.5]],
      pos: [[91.5, 41.5], [86.5, 39.5], [77.5, 41.5], [94.5, 34.5], [86.5, 37.5]], smokes: [[71.5, 32.5], [73.5, 41.5]], flashes: [[85.5, 34.5]], molotovs: [[78.5, 31.5], [87.5, 26.5]],
    },
    B: {
      espera: [[19.5, 84.5], [21.5, 85.5], [20.5, 87.5], [22.5, 83.5], [22.5, 88.5]], entrada: [[11.5, 71.5], [12.5, 70.5], [10.5, 72.5], [13.5, 70.5], [12.5, 72.5]],
      pos: [[9.5, 73.5], [12.5, 62.5], [19.5, 73.5], [27.5, 73.5], [14.5, 66.5]], smokes: [[20.5, 56.5], [27.5, 55.5]], flashes: [[20.5, 63.5]], molotovs: [[20.5, 61.5], [33.5, 61.5]],
    },
    meio: { espera: [[48.5, 71.5], [49.5, 73.5], [47.5, 73.5], [48.5, 75.5], [49.5, 77.5]], smokes: [[57.5, 41.5], [53.5, 41.5]], paraA: [57.5, 50.5], paraB: [46.5, 50.5], entraA: [[74.5, 44.5], [76.5, 45.5]], entraB: [[28.5, 56.5], [27.5, 57.5]] },
    flanco: { A: { espera: [58.5, 54.5], via: [66.5, 48.5], entrada: [73.5, 43.5] }, B: { espera: [42.5, 77.5], via: [33.5, 74.5], entrada: [28.5, 73.5] } },
  },
};
