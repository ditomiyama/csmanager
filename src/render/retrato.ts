/** Retrato inventado de um jogador, desenhado a partir do id. Não usa foto nem imita ninguém. */
const PELE = ['#f0c8a4', '#e2b088', '#c98f64', '#a56b45', '#f5d6ba', '#7d4f33'], CABELO = ['#2a1d16', '#4a3222', '#15120f', '#8a5f34', '#c79a55', '#6b2f1c'];
const guardados = new Map<string, HTMLCanvasElement>();
const sorteio = (id: string) => {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (k: number, m: number) => ((Math.imul(h ^ (k * 0x9e3779b1), 0x85ebca6b) >>> 13) % m);
};
/** O que o boneco do mapa tem em comum com o retrato. */
export function aparencia(id: string) { const n = sorteio(id); return { pele: PELE[n(1, PELE.length)]!, cabelo: CABELO[n(2, CABELO.length)]!, corte: n(3, 5), fone: n(7, 3) === 0 }; }
export function retrato(id: string, cor: string): HTMLCanvasElement {
  const chave = id + cor, pronto = guardados.get(chave);
  if (pronto) return pronto;
  const n = sorteio(id);
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!, pele = PELE[n(1, PELE.length)]!, cab = CABELO[n(2, CABELO.length)]!, corte = n(3, 5), barba = n(4, 4), larg = 21 + n(5, 4);
  const el = (x: number, y: number, a: number, b: number, k: string, i = 0, f = 7) => { g.fillStyle = k; g.beginPath(); g.ellipse(x, y, a, b, 0, i, f); g.fill(); };
  // Camisa do time, com gola.
  g.fillStyle = cor; g.beginPath(); g.moveTo(8, 128); g.quadraticCurveTo(12, 96, 44, 92); g.lineTo(84, 92); g.quadraticCurveTo(116, 96, 120, 128); g.fill();
  g.fillStyle = 'rgba(0,0,0,.38)'; g.beginPath(); g.moveTo(8, 128); g.quadraticCurveTo(12, 96, 44, 92); g.lineTo(52, 128); g.fill();
  g.beginPath(); g.moveTo(120, 128); g.quadraticCurveTo(116, 96, 84, 92); g.lineTo(76, 128); g.fill();
  g.fillStyle = pele; g.fillRect(53, 74, 22, 22); el(64, 95, 14, 8, pele); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(53, 80, 22, 8);
  if (corte === 3) { g.fillStyle = cab; g.beginPath(); g.roundRect(64 - larg - 6, 36, larg * 2 + 12, 50, 20); g.fill(); }
  el(64 - larg, 58, 5, 7, pele); el(64 + larg, 58, 5, 7, pele); el(64, 56, larg, 28, pele);
  if (barba === 1) { g.fillStyle = cab; g.globalAlpha = 0.9; g.beginPath(); g.ellipse(64, 60, larg, 25, 0, 0.15, Math.PI - 0.15); g.quadraticCurveTo(64, 58, 64 + larg - 1, 63); g.fill(); g.globalAlpha = 1; } else if (barba === 2) { g.globalAlpha = 0.25; el(64, 70, larg - 3, 14, cab); g.globalAlpha = 1; }
  // Cabelo
  g.fillStyle = cab;
  if (corte !== 4) { g.beginPath(); g.ellipse(64, 46, larg + 3, corte === 1 ? 27 : 23, 0, Math.PI, 0); g.quadraticCurveTo(corte === 2 ? 78 : 64, corte === 0 ? 34 : 42, 64 - larg - 3, 47); g.fill(); } else { g.globalAlpha = 0.4; g.beginPath(); g.ellipse(64, 47, larg + 1, 21, 0, Math.PI, 0); g.fill(); g.globalAlpha = 1; }
  for (const x of [-9, 9]) { el(64 + x, 57, 4.2, 2.9, '#fff'); el(64 + x, 57, 2, 2.4, '#20262b'); g.fillStyle = cab; g.fillRect(64 + x - 6, 50, 12, 2.6); }
  g.strokeStyle = 'rgba(60,25,15,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(64, 58); g.lineTo(62, 66); g.lineTo(66, 67); g.stroke();
  g.strokeStyle = 'rgba(110,40,35,.8)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(57, 74); g.quadraticCurveTo(64, 77, 71, 74); g.stroke();
  if (n(6, 4) === 0) { g.strokeStyle = '#1a1d20'; g.lineWidth = 2.4; g.strokeRect(48, 51, 13, 11); g.strokeRect(67, 51, 13, 11); g.beginPath(); g.moveTo(61, 55); g.lineTo(67, 55); g.stroke(); }
  if (n(7, 3) === 0) { g.strokeStyle = '#1d2227'; g.lineWidth = 6; g.beginPath(); g.ellipse(64, 52, larg + 6, 32, 0, Math.PI, 0); g.stroke(); g.fillStyle = '#1d2227'; g.beginPath(); g.roundRect(64 - larg - 10, 48, 9, 20, 4); g.roundRect(64 + larg + 1, 48, 9, 20, 4); g.fill(); }
  // Luz lateral
  const s = g.createLinearGradient(30, 0, 100, 0); s.addColorStop(0, 'rgba(0,0,0,.3)'); s.addColorStop(0.5, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = s; g.fillRect(0, 0, 128, 128);
  guardados.set(chave, c);
  return c;
}
