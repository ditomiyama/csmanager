/** Todos os sons do jogo, feitos por código. Nada vem do CS2 nem de arquivo. */
export type Som =
  | 'pistola' | 'silenciada' | 'smg' | 'rifle' | 'rifleMudo' | 'sniper'
  | 'he' | 'flash' | 'smoke' | 'fogo' | 'bipe' | 'plantou' | 'desarmou' | 'explodiu'
  | 'abate' | 'cabeca' | 'baixa' | 'venceu' | 'perdeu' | 'ordem';

const ruidos = new WeakMap<BaseAudioContext, AudioBuffer>();
function ruido(c: BaseAudioContext): AudioBuffer {
  let b = ruidos.get(c);
  if (!b) {
    b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = b.getChannelData(0);
    // Sequência fixa: o mesmo som em todo aparelho.
    let s = 22222;
    for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1103515245) + 12345) | 0; d[i] = s / 2147483648; }
    ruidos.set(c, b);
  }
  return b;
}
/** Sopro de ruído filtrado que nasce de repente e morre em `dura` segundos. */
function sopro(c: BaseAudioContext, s: AudioNode, t: number, vol: number, dura: number, tipo: BiquadFilterType, de: number, ate = de, q = 0.7, sobe = 0.001): void {
  const f = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain();
  f.buffer = ruido(c); k.type = tipo; k.Q.value = q;
  k.frequency.setValueAtTime(de, t); k.frequency.exponentialRampToValueAtTime(ate, t + dura);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + sobe); g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
  f.connect(k).connect(g).connect(s); f.start(t, (t * 7.3) % 0.9, dura + 0.02);
}
/** Nota com queda de altura: o corpo grave do tiro e da explosão, e os bipes. */
function nota(c: BaseAudioContext, s: AudioNode, t: number, vol: number, dura: number, de: number, ate = de, onda: OscillatorType = 'sine', sobe = 0.002): void {
  const o = c.createOscillator(), g = c.createGain();
  o.type = onda; o.frequency.setValueAtTime(de, t); o.frequency.exponentialRampToValueAtTime(ate, t + dura);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + sobe); g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
  o.connect(g).connect(s); o.start(t); o.stop(t + dura + 0.02);
}
const SONS: Record<Som, (c: BaseAudioContext, s: AudioNode, t: number) => void> = {
  pistola: (c, s, t) => { sopro(c, s, t, 0.5, 0.11, 'bandpass', 2400, 700); nota(c, s, t, 0.35, 0.09, 260, 90); },
  silenciada: (c, s, t) => { sopro(c, s, t, 0.3, 0.08, 'bandpass', 1500, 500, 1.2); nota(c, s, t, 0.12, 0.06, 190, 90); },
  smg: (c, s, t) => { sopro(c, s, t, 0.4, 0.08, 'bandpass', 3000, 1100); nota(c, s, t, 0.25, 0.06, 300, 120); },
  rifle: (c, s, t) => { sopro(c, s, t, 0.65, 0.16, 'lowpass', 5200, 500); nota(c, s, t, 0.5, 0.12, 180, 55); },
  rifleMudo: (c, s, t) => { sopro(c, s, t, 0.38, 0.11, 'bandpass', 1900, 500, 1); nota(c, s, t, 0.22, 0.09, 160, 60); },
  sniper: (c, s, t) => { sopro(c, s, t, 0.85, 0.5, 'lowpass', 7000, 240); nota(c, s, t, 0.75, 0.3, 140, 36); sopro(c, s, t + 0.07, 0.16, 0.7, 'lowpass', 1200, 200); },
  he: (c, s, t) => { sopro(c, s, t, 0.85, 0.6, 'lowpass', 2600, 90); nota(c, s, t, 0.8, 0.4, 110, 30); },
  flash: (c, s, t) => { sopro(c, s, t, 0.7, 0.18, 'highpass', 1800, 900); nota(c, s, t + 0.02, 0.07, 0.9, 5200, 4900); },
  smoke: (c, s, t) => { nota(c, s, t, 0.25, 0.1, 210, 70); sopro(c, s, t + 0.03, 0.2, 1.5, 'bandpass', 3200, 900, 0.5, 0.12); },
  fogo: (c, s, t) => { sopro(c, s, t, 0.35, 0.09, 'highpass', 4200, 3000); sopro(c, s, t + 0.06, 0.42, 1.1, 'lowpass', 1400, 260, 0.7, 0.08); },
  bipe: (c, s, t) => nota(c, s, t, 0.2, 0.09, 1480, 1480, 'triangle'),
  plantou: (c, s, t) => { for (const k of [0, 0.13, 0.26]) nota(c, s, t + k, 0.26, 0.1, 1180, 1180, 'triangle'); },
  desarmou: (c, s, t) => { [660, 880, 1320].forEach((f, k) => nota(c, s, t + k * 0.1, 0.26, 0.22, f, f, 'triangle')); },
  explodiu: (c, s, t) => { sopro(c, s, t, 0.95, 2, 'lowpass', 1900, 45); nota(c, s, t, 0.9, 1.1, 82, 22); sopro(c, s, t + 0.15, 0.3, 1.8, 'lowpass', 500, 70); },
  abate: (c, s, t) => { nota(c, s, t, 0.24, 0.08, 740, 740, 'triangle'); nota(c, s, t + 0.07, 0.24, 0.13, 1110, 1110, 'triangle'); },
  cabeca: (c, s, t) => { nota(c, s, t, 0.3, 0.34, 2350, 2250); nota(c, s, t + 0.07, 0.24, 0.13, 1110, 1110, 'triangle'); },
  baixa: (c, s, t) => { nota(c, s, t, 0.28, 0.14, 330, 300, 'triangle'); nota(c, s, t + 0.11, 0.28, 0.24, 220, 190, 'triangle'); },
  venceu: (c, s, t) => { [392, 523, 659, 784].forEach((f, k) => nota(c, s, t + k * 0.11, 0.24, 0.6, f, f, 'triangle', 0.01)); },
  perdeu: (c, s, t) => { [392, 330, 262].forEach((f, k) => nota(c, s, t + k * 0.16, 0.24, 0.6, f, f, 'triangle', 0.01)); },
  ordem: (c, s, t) => { nota(c, s, t, 0.16, 0.05, 900, 900, 'square'); sopro(c, s, t, 0.08, 0.12, 'bandpass', 2200, 1800, 2); },
};
export const LISTA = Object.keys(SONS) as Som[];
/** Toca um som em `t`. `lado` vai de -1 (esquerda) a 1 (direita). */
export function tocar(c: BaseAudioContext, saida: AudioNode, som: Som, t: number, vol = 1, lado = 0): void {
  const g = c.createGain(); g.gain.value = vol;
  if (lado && 'createStereoPanner' in c) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, lado)); g.connect(p).connect(saida); } else g.connect(saida);
  SONS[som](c, g, t);
}
