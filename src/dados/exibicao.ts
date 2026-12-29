import type { Atributos, Funcao } from '../motor/tipos';
import type { TimePartida } from '../motor/partida';

// Dois times inventados para a partida avulsa. Não representam ninguém real.
const criar = (id: string, nick: string, funcao: Funcao, n: number, ajuste: Partial<Atributos> = {}) => ({
  id, nick, funcao,
  atrib: { mira: n, reflexo: n, entrada: n, awp: n - 25, utilitario: n, clutch: n, posicionamento: n, disciplina: n, comunicacao: n, lideranca: n - 30, consistencia: n, ...ajuste },
});
export const TIMES_EXIBICAO: [TimePartida, TimePartida] = [
  { id: 'jacare', nome: 'Jacaré', cor: '#3ddc97', jogadores: [
    criar('j1', 'brasa', 'entry', 68, { entrada: 82 }), criar('j2', 'neblina', 'awp', 66, { awp: 80 }), criar('j3', 'sorrateiro', 'lurker', 65, { clutch: 78 }),
    criar('j4', 'tijolo', 'suporte', 62, { utilitario: 80 }), criar('j5', 'maestro', 'igl', 56, { lideranca: 82, comunicacao: 80 })] },
  { id: 'granito', nome: 'Granito', cor: '#ff6b6b', jogadores: [
    criar('g1', 'faísca', 'entry', 67, { entrada: 78 }), criar('g2', 'luneta', 'awp', 67, { awp: 82 }), criar('g3', 'sombra', 'lurker', 64, { posicionamento: 76 }),
    criar('g4', 'escudo', 'suporte', 63, { utilitario: 77 }), criar('g5', 'xadrez', 'igl', 57, { lideranca: 80, comunicacao: 78 })] },
];
