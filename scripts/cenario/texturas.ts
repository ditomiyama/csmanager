import * as T from 'three';
import { contorno, type Area, type MapaJson } from '../../src/motor/mapa';
type Rnd = () => number;
const tracar = (g: Path2D | CanvasRenderingContext2D, a: Area) => {
  // Todos no mesmo sentido: áreas sobrepostas não podem se anular.
  const p = contorno(a), s = p.reduce((t, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]!; return t + x * v - u * y; }, 0);
  (s < 0 ? p.slice().reverse() : p).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
const tela = (l: number, a: number) => { const c = document.createElement('canvas'); c.width = Math.round(l); c.height = Math.round(a); return [c, c.getContext('2d')!] as const; };
const tex = (c: HTMLCanvasElement) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };

/** Tapete com moldura e losangos, sempre diferente. */
export function texturaTapete(r: Rnd): T.Texture {
  const [c, g] = tela(192, 128), pal = [['#8e2b23', '#e8c98a', '#2f4a5c'], ['#2d5670', '#e9dcc0', '#b5533c'], ['#b9772c', '#f0e2c0', '#6b2b22'], ['#5d6b3a', '#eadbb4', '#8e3b26'], ['#d8cba8', '#8e3b26', '#3f5f6b']][Math.floor(r() * 5)]!;
  g.fillStyle = pal[0]!; g.fillRect(0, 0, 192, 128);
  g.strokeStyle = pal[1]!; g.lineWidth = 5; g.strokeRect(9, 9, 174, 110); g.strokeStyle = pal[2]!; g.lineWidth = 7; g.strokeRect(19, 19, 154, 90);
  const los = (x: number, y: number, t: number, k: string) => { g.fillStyle = k; g.beginPath(); g.moveTo(x - t, y); g.lineTo(x, y - t); g.lineTo(x + t, y); g.lineTo(x, y + t); g.fill(); };
  const n = 1 + Math.floor(r() * 3);
  for (let k = 0; k < n; k++) { const x = 96 + (k - (n - 1) / 2) * 44; los(x, 64, 30, pal[1]!); los(x, 64, 20, pal[2]!); los(x, 64, 9, pal[1]!); }
  for (let k = 0; k < 9; k++) { los(34 + k * 15.5, 30, 5, pal[1]!); los(34 + k * 15.5, 98, 5, pal[1]!); }
  for (const x of [0, 188]) for (let y = 0; y < 128; y += 5) { g.fillStyle = '#efe4c8'; g.fillRect(x, y, 4, 2.5); }
  return tex(c);
}
export function texturaPiso(r: Rnd, l: number, a: number): T.Texture {
  const P = 26, [c, g] = tela(l * P, a * P), tipo = r();
  if (tipo < 0.45) { const b = ['#9a7146', '#8a6340', '#a88257'][Math.floor(r() * 3)]!; g.fillStyle = b; g.fillRect(0, 0, c.width, c.height);
    for (let y = 0; y < c.height; y += 8) { for (let x = -r() * 60; x < c.width; x += 50 + r() * 30) { g.fillStyle = `rgba(${r() < 0.5 ? '40,20,5' : '255,220,170'},${r() * 0.16})`; g.fillRect(x, y, 60, 7); g.fillStyle = 'rgba(40,20,8,.45)'; g.fillRect(x, y, 1.5, 8); } g.fillStyle = 'rgba(40,20,8,.4)'; g.fillRect(0, y + 7, c.width, 1.2); } }
  else { const [u, v] = [['#cbb894', '#bca57e'], ['#b98f6b', '#a97e5b'], ['#c9c2b2', '#a9a090'], ['#b7a98c', '#a39474']][Math.floor(r() * 4)]!, t = tipo < 0.75 ? 15 : 24;
    for (let y = 0; y * t < c.height; y++) for (let x = 0; x * t < c.width; x++) { g.fillStyle = (x + y) % 2 ? u! : v!; g.fillRect(x * t, y * t, t, t); g.fillStyle = `rgba(0,0,0,${r() * 0.12})`; g.fillRect(x * t, y * t, t, t); g.strokeStyle = 'rgba(70,50,30,.28)'; g.strokeRect(x * t, y * t, t, t); } }
  for (let k = 0; k < l * a * 0.4; k++) { g.fillStyle = `rgba(60,42,22,${0.05 + r() * 0.1})`; g.beginPath(); g.ellipse(r() * c.width, r() * c.height, 6 + r() * 26, 5 + r() * 18, r() * 3, 0, 7); g.fill(); }
  return tex(c);
}
/** Chão inteiro: areia em volta, ruas escuras onde se anda e o piso próprio de cada área. */
export function texturaChao(j: MapaJson, borda: number, P: number, r: Rnd): T.Texture {
  const L = j.largura + borda * 2, A = j.altura + borda * 2, [c, g] = tela(L * P, A * P), pisos = j.visual?.pisos ?? {};
  g.scale(P, P); g.translate(borda, borda);
  g.fillStyle = '#b9a586'; g.fillRect(-borda, -borda, L, A);
  for (let k = 0; k < 2600; k++) { const t = 1 + r() * r() * 9; g.fillStyle = r() < 0.5 ? `rgba(120,92,54,${r() * 0.09})` : `rgba(240,214,164,${r() * 0.09})`; g.beginPath(); g.ellipse(-borda + r() * L, -borda + r() * A, t * 1.6, t * 0.6, -0.35 + r() * 0.3, 0, 7); g.fill(); }
  const rua = new Path2D(); for (const a of j.areas) tracar(rua, a);
  g.lineJoin = 'round'; g.strokeStyle = 'rgba(90,70,44,.55)'; g.lineWidth = 1.6; g.stroke(rua);
  g.save(); g.clip(rua);
  // Ruas de pedra irregular, claras o bastante para enxergar quem passa.
  g.fillStyle = '#7d705c'; g.fillRect(0, 0, j.largura, j.altura);
  for (let y = 0; y < j.altura; y += 0.62) for (let x = -r() * 0.8; x < j.largura; ) { const l = 0.6 + r() * 0.6, v = r() * 26 - 13; g.fillStyle = `rgb(${[158, 142, 116].map((q) => Math.round(q + v)).join(',')})`; g.beginPath(); g.roundRect(x + 0.04, y + 0.04, l - 0.07, 0.55, 0.13); g.fill(); x += l; }
  for (const a of j.areas) {
    const ct = contorno(a), xs = ct.map((p) => p[0]), ys = ct.map((p) => p[1]), x = Math.floor(Math.min(...xs)), y = Math.floor(Math.min(...ys)), l = Math.max(...xs) - x, h = Math.max(...ys) - y, t = pisos[a.nome];
    g.save(); g.beginPath(); tracar(g, a); g.clip();
    if (t === 'madeira') { g.fillStyle = '#9a7650'; g.fillRect(x, y, l, h); for (let b = 0; b < h; b += 0.32) { for (let u = x - r() * 2; u < x + l; u += 2 + r()) { g.fillStyle = `rgba(${r() < 0.5 ? '30,15,5' : '230,180,120'},${r() * 0.18})`; g.fillRect(u, y + b, 2.6, 0.3); g.fillStyle = 'rgba(25,12,4,.5)'; g.fillRect(u, y + b, 0.05, 0.32); } g.fillStyle = 'rgba(25,12,4,.45)'; g.fillRect(x, y + b + 0.28, l, 0.05); } }
    else if (t === 'ladrilho' || t === 'pedra') { const s = t === 'ladrilho' ? 0.8 : 1.5; for (let b = 0; b < h; b += s) for (let u = 0; u < l; u += s) { const v = r() * 18, base = t === 'ladrilho' ? ((Math.round(b / s) + Math.round(u / s)) % 2 ? [172, 150, 120] : [156, 132, 104]) : [164, 152, 132]; g.fillStyle = `rgb(${base.map((q) => q + v - 9).join(',')})`; g.fillRect(x + u, y + b, s, s); g.strokeStyle = 'rgba(40,30,20,.4)'; g.lineWidth = 0.06; g.strokeRect(x + u, y + b, s, s); } }
    g.restore();
  }
  // Manchas, rachaduras e areia trazida pelo vento nas beiradas.
  for (let k = 0; k < 900; k++) { const t = 0.4 + r() * 2.6; g.fillStyle = r() < 0.55 ? `rgba(28,22,16,${r() * 0.13})` : `rgba(200,170,120,${r() * 0.12})`; g.beginPath(); g.ellipse(r() * j.largura, r() * j.altura, t, t * (0.4 + r() * 0.6), r() * 3, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(25,18,12,.4)'; g.lineWidth = 0.05;
  for (let k = 0; k < 130; k++) { let x = r() * j.largura, y = r() * j.altura, d = r() * 6.3; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 7; i++) { d += r() - 0.5; x += Math.cos(d) * 0.6; y += Math.sin(d) * 0.6; g.lineTo(x, y); } g.stroke(); }
  g.restore();
  for (const [n, b] of Object.entries(j.bombs)) {
    const [x, y, l, h] = b.plante, t = Math.min(l, h) * 0.52, mx = b.centro[0], my = b.centro[1];
    g.save(); g.beginPath(); g.rect(x, y, l, h); g.clip(); g.strokeStyle = 'rgba(190,38,28,.8)'; g.lineWidth = 0.5; g.setLineDash([1.6, 0.8]); g.strokeRect(x + 0.3, y + 0.3, l - 0.6, h - 0.6); g.restore();
    g.fillStyle = 'rgba(186,32,24,.88)'; g.fillRect(mx - t / 2, my - t / 2, t, t); g.strokeStyle = 'rgba(255,240,220,.75)'; g.lineWidth = 0.16; g.strokeRect(mx - t / 2 + 0.3, my - t / 2 + 0.3, t - 0.6, t - 0.6);
    g.fillStyle = '#fff4e2'; g.font = `900 ${t * 0.72}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, mx, my + t * 0.05);
    for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(80,66,50,${r() * 0.5})`; g.beginPath(); g.arc(mx + (r() - 0.5) * t, my + (r() - 0.5) * t, r() * 0.18, 0, 7); g.fill(); }
  }
  return tex(c);
}
