import type { MapaJson } from '../motor/mapa';
import type { Quadro } from '../motor/quadro';
import type { Evento } from '../motor/tipos';

export interface Visual { cores: string[]; nicks: string[]; meu: number[]; soMeuTime: boolean }
export interface Camera { x: number; y: number; z: number; auto: boolean }
const FONTE = "system-ui, 'Segoe UI', Roboto, sans-serif";
const PX = 12; // resolução do mapa pré-desenhado, em pixels por metro

/** Desenha o mapa uma vez só; a cada quadro ele é apenas copiado. */
export function desenharMapa(j: MapaJson): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = j.largura * PX; c.height = j.altura * PX;
  const g = c.getContext('2d')!;
  g.scale(PX, PX);
  g.fillStyle = '#0c1117'; g.fillRect(0, 0, j.largura, j.altura);
  const chao = new Path2D();
  for (const a of j.areas) chao.rect(...a.r);
  // Volume: a parede projeta sombra para dentro do chão.
  g.save();
  g.lineJoin = 'round';
  g.strokeStyle = '#46576e'; g.lineWidth = 1.5; g.stroke(chao);
  g.fillStyle = '#2a3442'; g.fill(chao);
  g.clip(chao);
  g.fillStyle = 'rgba(255,255,255,0.028)';
  for (let y = 0; y < j.altura; y++) for (let x = y % 2; x < j.largura; x += 2) g.fillRect(x, y, 1, 1);
  const ch = new Uint8Array(j.largura * j.altura);
  for (const a of j.areas) for (let y = a.r[1]; y < a.r[1] + a.r[3]; y++) for (let x = a.r[0]; x < a.r[0] + a.r[2]; x++) ch[y * j.largura + x] = 1;
  g.fillStyle = 'rgba(0,0,0,0.36)';
  for (let y = 1; y < j.altura; y++) for (let x = 1; x < j.largura; x++) {
    if (!ch[y * j.largura + x]) continue;
    if (!ch[(y - 1) * j.largura + x]) g.fillRect(x, y, 1, 0.8);
    if (!ch[y * j.largura + x - 1]) g.fillRect(x, y, 0.45, 1);
  }
  g.restore();
  for (const [nome, b] of Object.entries(j.bombs)) {
    g.fillStyle = 'rgba(242,177,52,0.13)'; g.fillRect(...b.plante);
    g.setLineDash([0.8, 0.6]); g.strokeStyle = 'rgba(242,177,52,0.75)'; g.lineWidth = 0.22; g.strokeRect(...b.plante); g.setLineDash([]);
    g.fillStyle = 'rgba(242,177,52,0.5)'; g.font = `900 6px ${FONTE}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(nome, b.plante[0] + b.plante[2] / 2, b.plante[1] + b.plante[3] / 2);
  }
  for (const k of j.coberturas) {
    const [x, y, l, a] = k.r, h = k.alta ? 0.55 : 0.25;
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(x + 0.25, y + 0.3, l, a);
    g.fillStyle = k.alta ? '#3a4a5f' : '#4d5a4a'; g.fillRect(x, y, l, a);
    g.fillStyle = k.alta ? '#61778f' : '#78886f'; g.fillRect(x, y - h, l, a);
  }
  return c;
}

export function nomesDasAreas(g: CanvasRenderingContext2D, j: MapaJson, esc: number): void {
  g.font = `600 ${11 / esc}px ${FONTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(200,214,230,0.5)';
  for (const a of j.areas) {
    if (a.nome.startsWith('Bomb')) continue;
    const cabe = g.measureText(a.nome).width < Math.max(a.r[2], a.r[3]) + 1;
    if (!cabe) continue;
    g.save();
    g.translate(a.r[0] + a.r[2] / 2, a.r[1] + a.r[3] / 2);
    if (a.r[3] > a.r[2] * 1.4) g.rotate(-Math.PI / 2);
    g.fillText(a.nome, 0, 0);
    g.restore();
  }
}

const CORES_G = { flash: '#ffffff', smoke: '#c5d0da', he: '#ff7b54', fogo: '#ff9a3c' } as const;

/** Desenha um instante, interpolando entre dois ticks. */
export function desenharQuadro(
  g: CanvasRenderingContext2D, larg: number, alt: number, mapa: HTMLCanvasElement, j: MapaJson,
  q0: Quadro, q1: Quadro, f: number, eventos: Evento[], cam: Camera, v: Visual,
): void {
  const base = Math.min(larg / j.largura, alt / j.altura), esc = base * cam.z, t = q0.t + f;
  const mix = (a: number, b: number) => a + (b - a) * f;
  g.save();
  g.fillStyle = '#0c1117'; g.fillRect(0, 0, larg, alt);
  g.translate(larg / 2, alt / 2); g.scale(esc, esc); g.translate(-cam.x, -cam.y);
  g.imageSmoothingEnabled = true;
  g.drawImage(mapa, 0, 0, j.largura, j.altura);
  nomesDasAreas(g, j, esc);

  let visiveis = 0;
  if (v.soMeuTime) q1.b.forEach((b, i) => { if (v.meu.includes(i)) visiveis |= b.ve; });
  const aparece = (i: number) => !v.soMeuTime || v.meu.includes(i) || (visiveis & (1 << i)) !== 0;
  const r = Math.max(0.95, 6.5 / esc);

  for (const fo of q1.fogos) for (const c of fo.c) {
    const x = (c % j.largura) + 0.5, y = Math.floor(c / j.largura) + 0.5, p = Math.sin(t * 0.5 + c * 1.7) * 0.5 + 0.5;
    g.fillStyle = p > 0.5 ? 'rgba(255,160,50,0.6)' : 'rgba(240,80,30,0.55)';
    g.beginPath(); g.arc(x, y, 0.55 + p * 0.35, 0, 7); g.fill();
  }
  // Corpos
  for (const e of eventos) {
    if (e.tipo !== 'kill' || e.t > t) continue;
    const b = q0.b[e.em]!;
    if (!aparece(e.em) && !v.meu.includes(e.de)) continue;
    g.strokeStyle = v.cores[e.em]!; g.globalAlpha = 0.55; g.lineWidth = 0.35;
    const k = r * 0.6;
    g.beginPath(); g.moveTo(b.x - k, b.y - k); g.lineTo(b.x + k, b.y + k); g.moveTo(b.x + k, b.y - k); g.lineTo(b.x - k, b.y + k); g.stroke();
    g.globalAlpha = 1;
  }
  // C4
  if (q1.c4.plantada || q1.c4.com < 0) {
    const { x, y } = q1.c4, ritmo = q1.c4.plantada ? Math.max(4, q1.resta * 0.7) : 30;
    const aceso = q1.c4.plantada && t % ritmo < ritmo / 2;
    g.fillStyle = '#1a1206'; g.strokeStyle = '#f2b134'; g.lineWidth = 0.3;
    g.beginPath(); g.rect(x - 0.9, y - 0.65, 1.8, 1.3); g.fill(); g.stroke();
    if (aceso) { g.fillStyle = '#ff3b30'; g.beginPath(); g.arc(x, y, 0.5, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,59,48,0.5)'; g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.stroke(); }
  }
  // Tiros
  for (let i = eventos.length - 1; i >= 0; i--) {
    const e = eventos[i]!;
    if (e.t < t - 60) break;
    if (e.t > t) continue;
    const idade = t - e.t;
    if (e.tipo === 'tiro' && idade < 3 && aparece(e.de)) {
      const b = q0.b[e.de]!, dx = e.x - b.x, dy = e.y - b.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      const desvio = e.acerto ? 0 : ((e.t * 37) % 7) / 7 - 0.5;
      g.strokeStyle = `rgba(255,232,160,${0.85 - idade * 0.27})`; g.lineWidth = 0.16;
      g.beginPath(); g.moveTo(b.x + (dx / d) * r, b.y + (dy / d) * r); g.lineTo(e.x - (dy / d) * desvio * 3, e.y + (dx / d) * desvio * 3); g.stroke();
      g.fillStyle = 'rgba(255,220,120,0.9)'; g.beginPath(); g.arc(b.x + (dx / d) * (r + 0.4), b.y + (dy / d) * (r + 0.4), 0.45, 0, 7); g.fill();
    }
  }
  q1.b.forEach((b1, i) => {
    if (b1.v <= 0 || !aparece(i)) return;
    const b0 = q0.b[i]!, x = mix(b0.x, b1.x), y = mix(b0.y, b1.y);
    let da = b1.a - b0.a;
    if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
    const a = b0.a + da * f, tr = i < 5;
    // Cone do olhar
    g.fillStyle = v.cores[i]!; g.globalAlpha = 0.1;
    g.beginPath(); g.moveTo(x, y); g.arc(x, y, 6, a - 0.5, a + 0.5); g.closePath(); g.fill(); g.globalAlpha = 1;
    // Arma
    g.strokeStyle = '#e8edf2'; g.lineWidth = 0.32; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * (r + 0.9), y + Math.sin(a) * (r + 0.9)); g.stroke();
    // TR é quadrado e CT é redondo: dá para distinguir sem depender da cor.
    g.beginPath();
    if (tr) g.roundRect(x - r * 0.88, y - r * 0.88, r * 1.76, r * 1.76, r * 0.3); else g.arc(x, y, r, 0, 7);
    g.fillStyle = b1.cego ? '#ffffff' : v.cores[i]!; g.fill();
    g.strokeStyle = '#0c1117'; g.lineWidth = 0.22; g.stroke();
    // Vida, em volta do boneco
    g.strokeStyle = b1.v > 50 ? '#ffffff' : b1.v > 25 ? '#ffd166' : '#ff5c5c'; g.lineWidth = 0.28;
    g.beginPath(); g.arc(x, y, r * 1.32, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * b1.v) / 100); g.stroke();
    if (q1.c4.com === i) { g.fillStyle = '#f2b134'; g.strokeStyle = '#0c1117'; g.lineWidth = 0.15; g.beginPath(); g.rect(x + r * 0.5, y + r * 0.4, 1, 0.8); g.fill(); g.stroke(); }
    if (b1.prog > 0) {
      g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(x - 3, y + r + 0.9, 6, 0.9);
      g.fillStyle = b1.acao === 'desarmando' ? '#5cb3ff' : '#f2b134'; g.fillRect(x - 3, y + r + 0.9, 6 * b1.prog, 0.9);
    }
  });
  for (const s of q1.smokes) {
    const n = Math.ceil(s.c.length * s.f);
    for (let k = 0; k < n; k++) {
      const c = s.c[k]!, x = (c % j.largura) + 0.5, y = Math.floor(c / j.largura) + 0.5;
      if (q1.buracos.some((h) => Math.abs(h.x - x) < 2 && Math.abs(h.y - y) < 2)) continue;
      g.fillStyle = `rgba(${178 + (c % 5) * 5},${188 + (c % 4) * 5},200,${0.42 * s.fim})`;
      g.beginPath(); g.arc(x + Math.sin(t * 0.03 + c) * 0.15, y, 0.95, 0, 7); g.fill();
    }
  }
  for (const p of q1.p) {
    const x = p.ox + (p.ax - p.ox) * p.f, y = p.oy + (p.ay - p.oy) * p.f, h = Math.sin(Math.PI * p.f) * 4;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(x, y, 0.4, 0, 7); g.fill();
    g.fillStyle = CORES_G[p.g]; g.beginPath(); g.arc(x, y - h, 0.55, 0, 7); g.fill();
  }
  // Explosões, clarões e números de dano
  for (let i = eventos.length - 1; i >= 0; i--) {
    const e = eventos[i]!;
    if (e.t < t - 60) break;
    if (e.t > t) continue;
    const idade = t - e.t;
    if (e.tipo === 'detona' && (e.granada === 'flash' || e.granada === 'he') && idade < 9) {
      g.fillStyle = e.granada === 'flash' ? `rgba(255,255,255,${0.8 - idade * 0.088})` : `rgba(255,120,60,${0.75 - idade * 0.08})`;
      g.beginPath(); g.arc(e.x, e.y, (e.granada === 'flash' ? 1.5 : 0.8) + idade * 0.5, 0, 7); g.fill();
    } else if (e.tipo === 'dano' && idade < 16 && e.regiao !== 'fogo' && aparece(e.em)) {
      const b = q0.b[e.em]!;
      g.globalAlpha = 1 - idade / 16; g.fillStyle = e.regiao === 'cabeca' ? '#ffd166' : '#ffffff'; g.textAlign = 'center';
      g.font = `800 ${12 / esc}px ${FONTE}`; g.fillText(String(e.valor), b.x + ((e.t % 5) - 2) * 0.5, b.y - r - 1.5 - idade * 0.14); g.globalAlpha = 1;
    } else if (e.tipo === 'c4' && e.acao === 'explodiu') {
      g.fillStyle = `rgba(255,150,50,${Math.max(0, 0.8 - idade * 0.02)})`; g.beginPath(); g.arc(q1.c4.x, q1.c4.y, Math.min(24, 2 + idade * 1.5), 0, 7); g.fill();
    }
  }
  // Nicks por último, sempre legíveis
  g.font = `700 ${12 / esc}px ${FONTE}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
  const usados: [number, number][] = [];
  q1.b.forEach((b, i) => {
    if (b.v <= 0 || !aparece(i)) return;
    let y = b.y - r * 1.32 - 3 / esc;
    // Colados, os nomes sobem para não se cobrirem.
    let sobe = 0;
    while (sobe < 3 && usados.some(([ux, uy]) => Math.abs(ux - b.x) < 46 / esc && Math.abs(uy - y) < 12 / esc)) { y -= 12 / esc; sobe++; }
    // Aglomerado demais: o nome continua na lista de jogadores.
    if (sobe > 1) return;
    usados.push([b.x, y]);
    g.strokeStyle = 'rgba(12,17,23,0.9)'; g.lineWidth = 3 / esc; g.strokeText(v.nicks[i]!, b.x, y);
    g.fillStyle = v.cores[i]!; g.fillText(v.nicks[i]!, b.x, y);
  });
  g.restore();
}

/** Câmera automática: enquadra onde há disputa e volta ao mapa todo quando não há. */
export function seguirAcao(cam: Camera, q: Quadro, eventos: Evento[], j: MapaJson, dt: number): void {
  if (!cam.auto) return;
  let x = 0, y = 0, n = 0;
  for (let i = eventos.length - 1; i >= 0; i--) {
    const e = eventos[i]!;
    if (e.t < q.t - 50) break;
    if (e.t <= q.t && e.tipo === 'tiro') { const b = q.b[e.de]!; x += b.x + e.x; y += b.y + e.y; n += 2; }
  }
  if (q.c4.plantada) { x += q.c4.x * 3; y += q.c4.y * 3; n += 3; }
  const z = n ? 1.65 : 1, k = 1 - Math.exp(-dt * 1.8);
  const mx = j.largura / 2 / z, my = j.altura / 2 / z;
  const ax = n ? Math.max(mx, Math.min(j.largura - mx, x / n)) : j.largura / 2, ay = n ? Math.max(my, Math.min(j.altura - my, y / n)) : j.altura / 2;
  cam.x += (ax - cam.x) * k; cam.y += (ay - cam.y) * k; cam.z += (z - cam.z) * k;
}
