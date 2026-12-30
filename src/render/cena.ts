import { contorno, type MapaJson, type Ponto } from '../motor/mapa';
import type { Quadro } from '../motor/quadro';
import type { Evento } from '../motor/tipos';
import { projecao, projecaoPlana, type Projecao } from './projecao';
import { retrato } from './retrato';

export interface Visual { cores: string[]; nicks: string[]; ids: string[]; meu: number[]; soMeuTime: boolean }
/** Centro da vista em metros de imagem (ver projecao.ts) e zoom. */
export interface Camera { x: number; y: number; z: number; auto: boolean }
export interface Fundo { img: HTMLImageElement; pronta: boolean; pr: Projecao; j: MapaJson }
const FONTE = "'Saira Condensed', system-ui, 'Segoe UI', Roboto, sans-serif";
/** TR sempre laranja e CT sempre azul no mapa; a cor do time fica na camisa. */
export const COR_LADO = ['#f07d1c', '#2f7fe0'] as const;

let ultimo: { url: string; f: Fundo } | null = null;
/** A imagem do mapa fica pronta de um round para o outro. */
export function carregarFundo(j: MapaJson, url: string): Fundo {
  if (ultimo?.url === url && ultimo.f.j === j) return ultimo.f;
  const f: Fundo = { img: new Image(), pronta: false, pr: j.real ? projecaoPlana(j) : projecao(j.largura, j.altura), j };
  ultimo = { url, f };
  f.img.onload = () => { f.pronta = true; };
  f.img.src = url;
  return f;
}
export const cameraInicial = (f: Fundo): Camera => ({ x: f.pr.largura / 2, y: f.pr.altura / 2 + 0.5, z: 1, auto: true });
/** Zoom 1 mostra o mapa jogável inteiro. */
export const escalaBase = (f: Fundo, larg: number, alt: number) => (f.j.real ? Math.min(larg / f.pr.largura, alt / f.pr.altura) : Math.min(larg / (f.j.largura + 13), alt / (f.j.altura + 13)));
/** Impede a vista de sair da imagem. */
export function prender(cam: Camera, f: Fundo, larg: number, alt: number): void {
  const e = escalaBase(f, larg, alt) * cam.z, mx = larg / 2 / e, my = alt / 2 / e, L = f.pr.largura, A = f.pr.altura;
  cam.x = mx * 2 >= L ? L / 2 : Math.max(mx, Math.min(L - mx, cam.x));
  cam.y = my * 2 >= A ? A / 2 : Math.max(my, Math.min(A - my, cam.y));
}

/** Sem a imagem (primeiro acesso lento), mostra a planta simples com a mesma projeção. */
function planta(g: CanvasRenderingContext2D, f: Fundo): void {
  const forma = (pts: Ponto[], cor: string) => {
    g.fillStyle = cor; g.beginPath();
    for (const [u, v] of pts) { const p = f.pr.ponto(u, v); g.lineTo(p.x, p.y); }
    g.fill();
  };
  const real = f.j.real;
  if (real) { g.fillStyle = '#5b6066'; for (const i of real.idx) { const p = f.pr.ponto(i % f.j.largura, Math.floor(i / f.j.largura)); g.fillRect(p.x, p.y, 1.05, 1.05); } return; }
  g.fillStyle = '#a8926d'; g.fillRect(0, 0, f.pr.largura, f.pr.altura);
  for (const a of f.j.areas) forma(contorno(a), '#5d584f');
  for (const b of f.j.blocos ?? []) forma(b, '#a8926d');
  for (const b of Object.values(f.j.bombs)) forma(contorno({ nome: '', r: b.plante }), '#8f3a2e');
  for (const c of f.j.coberturas) forma(contorno({ nome: '', r: c.r }), '#8d6a45');
}

/** O mapa: a imagem pronta ou, enquanto ela não chega, a planta simples. */
export function desenharImagem(g: CanvasRenderingContext2D, f: Fundo): void {
  const i = f.pr.imagem;
  if (f.pronta) g.drawImage(f.img, i.x, i.y, i.l, i.a); else planta(g, f);
}

const CORES_G = { flash: '#ffffff', smoke: '#c5d0da', he: '#ff7b54', fogo: '#ff9a3c' } as const;
let tufo: HTMLCanvasElement | null = null;
/** Bola de fumaça macia, desenhada uma vez. */
function fumaca(): HTMLCanvasElement {
  if (tufo) return tufo;
  tufo = document.createElement('canvas'); tufo.width = tufo.height = 64;
  const g = tufo.getContext('2d')!, d = g.createRadialGradient(28, 24, 2, 32, 32, 32);
  d.addColorStop(0, 'rgba(240,243,245,.9)'); d.addColorStop(0.55, 'rgba(196,204,210,.62)'); d.addColorStop(1, 'rgba(150,160,168,0)');
  g.fillStyle = d; g.fillRect(0, 0, 64, 64);
  return tufo;
}

/** Centro e tamanho de cada área, das maiores para as menores. */
const centros = new WeakMap<MapaJson, { nome: string; p: Ponto; t: number; l: number }[]>();
function areasDoMapa(j: MapaJson) {
  let l = centros.get(j);
  const real = j.real;
  if (!l && real) {
    // Cada lugar pelo nome: o rótulo vai na célula mais perto do meio dele.
    centros.set(j, l = real.nomes.map((nome, k) => {
      const c = real.idx.filter((_, i) => real.nome[i] === k).map((i): Ponto => [(i % j.largura) + 0.5, Math.floor(i / j.largura) + 0.5]);
      const mx = c.reduce((s, q) => s + q[0], 0) / c.length, my = c.reduce((s, q) => s + q[1], 0) / c.length, perto = (q: Ponto) => (q[0] - mx) ** 2 + (q[1] - my) ** 2;
      return { nome, p: c.length ? c.reduce((a, b) => (perto(b) < perto(a) ? b : a)) : [0, 0] as Ponto, t: c.length, l: c.length ? Math.max(...c.map((q) => q[0])) - Math.min(...c.map((q) => q[0])) : 0 };
    }).filter((a) => a.nome && a.t > 0).sort((a, b) => b.t - a.t));
  }
  if (!l) centros.set(j, l = j.areas.map((a) => {
    const c = contorno(a); let s = 0, x = 0, y = 0;
    c.forEach(([x1, y1], i) => { const [x2, y2] = c[(i + 1) % c.length]!, k = x1 * y2 - x2 * y1; s += k; x += (x1 + x2) * k; y += (y1 + y2) * k; });
    const p: Ponto = [x / (3 * s), y / (3 * s)];
    // O centro da praça é a torre: o nome desce para o chão.
    for (const b of j.blocos ?? []) { const xs = b.map((q) => q[0]), ys = b.map((q) => q[1]); if (p[0] > Math.min(...xs) && p[0] < Math.max(...xs) && p[1] > Math.min(...ys) && p[1] < Math.max(...ys)) p[1] = Math.max(...ys) + 2.5; }
    return { nome: a.nome, p, t: Math.abs(s), l: Math.max(...c.map((q) => q[0])) - Math.min(...c.map((q) => q[0])) };
  }).sort((a, b) => b.t - a.t));
  return l;
}
/** Nomes das áreas em tamanho fixo na tela; só entram os que cabem sem encostar em outro. */
function nomes(g: CanvasRenderingContext2D, f: Fundo, esc: number): void {
  const px = 1 / esc, postos: number[][] = f.j.real ? [] : Object.values(f.j.bombs).map((b) => { const p = f.pr.ponto(...b.centro); return [p.x - 3, p.y - 3, p.x + 3, p.y + 3]; });
  g.font = `700 ${15 * px}px ${FONTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const a of areasDoMapa(f.j)) {
    const p = f.pr.ponto(...a.p), l = g.measureText(a.nome).width / 2 + 5 * px, h = 11 * px, c = [p.x - l, p.y - h, p.x + l, p.y + h];
    // O cenário já tem a letra do bomb pintada no chão.
    if (f.j.real?.cenario && a.nome.startsWith('Bomb ')) continue;
    // Nome maior que a própria área só confunde com o nome dos jogadores.
    if (l * 2 > a.l * 1.3 || postos.some((q) => c[0]! < q[2]! && c[2]! > q[0]! && c[1]! < q[3]! && c[3]! > q[1]!)) continue;
    postos.push(c);
    g.strokeStyle = 'rgba(34,24,12,.62)'; g.lineWidth = 3 * px; g.strokeText(a.nome, p.x, p.y); g.fillStyle = 'rgba(255,244,222,.86)'; g.fillText(a.nome, p.x, p.y);
  }
}

/** Desenha um instante, interpolando entre dois ticks. */
export function desenharQuadro(
  g: CanvasRenderingContext2D, larg: number, alt: number, fundo: Fundo,
  q0: Quadro, q1: Quadro, f: number, eventos: Evento[], cam: Camera, v: Visual,
): void {
  const { pr, j } = fundo, esc = escalaBase(fundo, larg, alt) * cam.z, t = q0.t + f, px = 1 / esc;
  const P = pr.ponto;
  g.save();
  g.fillStyle = j.real ? '#15120f' : '#3d3222'; g.fillRect(0, 0, larg, alt);
  g.translate(larg / 2, alt / 2); g.scale(esc, esc); g.translate(-cam.x, -cam.y);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  desenharImagem(g, fundo);
  nomes(g, fundo, esc);

  let visiveis = 0;
  if (v.soMeuTime) q1.b.forEach((b, i) => { if (v.meu.includes(i)) visiveis |= b.ve; });
  const aparece = (i: number) => !v.soMeuTime || v.meu.includes(i) || (visiveis & (1 << i)) !== 0;
  const cel = (c: number) => P((c % j.largura) + 0.5, Math.floor(c / j.largura) + 0.5);

  g.globalCompositeOperation = 'lighter';
  for (const fo of q1.fogos) for (const c of fo.c) {
    const p = cel(c), k = Math.sin(t * 0.5 + c * 1.7) * 0.5 + 0.5, k2 = Math.sin(t * 0.33 + c * 2.9) * 0.5 + 0.5;
    g.fillStyle = 'rgba(210,60,10,.42)'; g.beginPath(); g.arc(p.x, p.y, 0.85, 0, 7); g.fill();
    g.fillStyle = `rgba(255,${140 + k * 80},50,.6)`; g.beginPath(); g.ellipse(p.x + (k2 - 0.5) * 0.4, p.y - 0.25 - k * 0.35, 0.3 + k * 0.2, 0.45 + k * 0.45, 0, 0, 7); g.fill();
  }
  g.globalCompositeOperation = 'source-over';
  // Quem caiu
  for (const e of eventos) {
    if (e.tipo !== 'kill' || e.t > t) continue;
    const b = q0.b[e.em]!;
    if (!aparece(e.em) && !v.meu.includes(e.de)) continue;
    const p = P(b.x, b.y), k = 4.5 * px;
    for (const [cor, w] of [['rgba(15,10,6,.8)', 5], [COR_LADO[e.em < 5 ? 0 : 1], 2.4]] as const) {
      g.strokeStyle = cor; g.lineWidth = w * px; g.lineCap = 'round';
      g.beginPath(); g.moveTo(p.x - k, p.y - k); g.lineTo(p.x + k, p.y + k); g.moveTo(p.x + k, p.y - k); g.lineTo(p.x - k, p.y + k); g.stroke();
    }
  }
  if (q1.c4.plantada || q1.c4.com < 0) {
    const p = P(q1.c4.x, q1.c4.y), ritmo = q1.c4.plantada ? Math.max(4, q1.resta * 0.7) : 30, l = Math.max(0.8, 6 * px);
    g.fillStyle = '#241a0b'; g.strokeStyle = '#ffc94d'; g.lineWidth = 1.6 * px;
    g.beginPath(); g.roundRect(p.x - l, p.y - l * 0.7, l * 2, l * 1.4, l * 0.25); g.fill(); g.stroke();
    if (q1.c4.plantada && t % ritmo < ritmo / 2) { g.fillStyle = '#ff3b30'; g.beginPath(); g.arc(p.x, p.y, l * 0.4, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,59,48,.6)'; g.beginPath(); g.arc(p.x, p.y, l * 1.9, 0, 7); g.stroke(); }
  }
  // Posição exata de cada um no chão: ponto aceso e direção do olhar.
  const vivos: { i: number; x: number; y: number; e: number }[] = [];
  const mix = (a: number, b: number) => a + (b - a) * f;
  q1.b.forEach((b1, i) => {
    if (b1.v <= 0 || !aparece(i)) return;
    const b0 = q0.b[i]!, x = mix(b0.x, b1.x), y = mix(b0.y, b1.y), p = P(x, y), cor = COR_LADO[i < 5 ? 0 : 1];
    let da = b1.a - b0.a;
    if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
    const a = b0.a + da * f, r = Math.max(0.55, 4.4 * px), luz = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, 7);
    luz.addColorStop(0, i < 5 ? 'rgba(255,176,80,.55)' : 'rgba(120,190,255,.55)'); luz.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = luz; g.beginPath(); g.moveTo(p.x, p.y); g.arc(p.x, p.y, 7, a - 0.42, a + 0.42); g.closePath(); g.fill();
    g.strokeStyle = '#20242a'; g.lineWidth = Math.max(0.26, 2 * px); g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + Math.cos(a) * r * 2.1, p.y + Math.sin(a) * r * 2.1); g.stroke();
    g.fillStyle = b1.cego ? '#fff' : cor; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 1.3 * px; g.stroke();
    vivos.push({ i, ...p });
  });
  for (let i = eventos.length - 1; i >= 0; i--) {
    const e = eventos[i]!;
    if (e.t < t - 60) break;
    if (e.t > t || e.tipo !== 'tiro' || t - e.t >= 3 || !aparece(e.de)) continue;
    const idade = t - e.t, b = q0.b[e.de]!, dx = e.x - b.x, dy = e.y - b.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    const desvio = e.acerto ? 0 : (((e.t * 37) % 7) / 7 - 0.5) * 3, p = P(b.x + dx / d, b.y + dy / d), q = P(e.x - (dy / d) * desvio, e.y + (dx / d) * desvio);
    const forca = 1 - idade / 3, rastro = g.createLinearGradient(p.x, p.y, q.x, q.y), giro = Math.atan2(q.y - p.y, q.x - p.x), clarao = Math.max(1.1, 7 * px) * (0.6 + forca * 0.6);
    rastro.addColorStop(0, 'rgba(255,214,120,0)'); rastro.addColorStop(0.35, `rgba(255,226,150,${0.55 * forca})`); rastro.addColorStop(1, `rgba(255,250,225,${forca})`);
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = rastro; g.lineWidth = 1.8 * px; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke();
    g.fillStyle = `rgba(255,190,80,${0.9 * forca})`; g.beginPath(); for (let n = 0; n < 8; n++) { const l = n % 2 ? clarao * 0.3 : n === 0 ? clarao * 1.7 : clarao * 0.75, w = giro + (n * Math.PI) / 4; g.lineTo(p.x + Math.cos(w) * l, p.y + Math.sin(w) * l); } g.fill();
    if (e.acerto) { g.fillStyle = `rgba(255,90,60,${0.8 * forca})`; g.beginPath(); g.arc(q.x, q.y, Math.max(0.35, 2.5 * px) * (1.6 - forca * 0.6), 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-over';
  }
  const nuvem = fumaca();
  for (const s of q1.smokes) {
    const n = Math.ceil(s.c.length * s.f);
    g.globalAlpha = 0.3 * s.fim; g.fillStyle = '#1a140e';
    for (let k = 0; k < n; k++) { const c = s.c[k]!, p = P((c % j.largura) + 0.8, Math.floor(c / j.largura) + 0.9); g.beginPath(); g.arc(p.x, p.y, 0.85, 0, 7); g.fill(); }
    g.globalAlpha = 0.78 * s.fim;
    for (let k = 0; k < n; k++) {
      const c = s.c[k]!, x = (c % j.largura) + 0.5, y = Math.floor(c / j.largura) + 0.5;
      if (q1.buracos.some((h) => Math.abs(h.x - x) < 2 && Math.abs(h.y - y) < 2)) continue;
      const p = P(x, y, 1), r = 1.35 + (c % 4) * 0.14;
      g.drawImage(nuvem, p.x - r + Math.sin(t * 0.03 + c) * 0.2, p.y - r + Math.cos(t * 0.024 + c) * 0.12, r * 2, r * 2);
    }
    g.globalAlpha = 1;
  }
  for (const p of q1.p) {
    const x = p.ox + (p.ax - p.ox) * p.f, y = p.oy + (p.ay - p.oy) * p.f, c = P(x, y), a = P(x, y, 1 + Math.sin(Math.PI * p.f) * 6), r = Math.max(0.35, 3 * px);
    g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(c.x, c.y, r, r * 0.7, 0, 0, 7); g.fill();
    g.fillStyle = CORES_G[p.g]; g.strokeStyle = '#1b1e22'; g.lineWidth = px; g.beginPath(); g.arc(a.x, a.y, r * 1.2, 0, 7); g.fill(); g.stroke();
  }
  // Retratos flutuando sobre cada jogador. Quem está mais ao sul fica na frente.
  const R = Math.min(17, 11.5 + 3.2 * cam.z) * px * (larg > 900 ? 1.45 : 1), alto = R * 2.35;
  vivos.sort((a, b) => a.y - b.y);
  // Colados, os retratos se afastam para os lados; a seta continua apontando para o lugar certo.
  const cab = vivos.map((p) => ({ x: p.x, y: p.y - alto }));
  for (let n = 0; n < 6; n++) for (let a = 0; a < cab.length; a++) for (let b = a + 1; b < cab.length; b++) {
    const A = cab[a]!, B = cab[b]!, dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), min = R * 1.75;
    if (d >= min) continue;
    const s = (min - d) / 2, ux = d > 0.01 ? dx / d : vivos[a]!.i < vivos[b]!.i ? -1 : 1, uy = d > 0.01 ? dy / d : 0;
    A.x -= ux * s; A.y -= uy * s * 0.5; B.x += ux * s; B.y += uy * s * 0.5;
  }
  vivos.forEach((p, k) => {
    const b = q1.b[p.i]!, c = cab[k]!, cor = COR_LADO[p.i < 5 ? 0 : 1], lim = R * 1.6, dx = c.x - p.x;
    c.x = p.x + Math.max(-lim, Math.min(lim, dx));
    g.fillStyle = cor; g.beginPath(); g.moveTo(c.x - R * 0.5, c.y + R * 0.8); g.lineTo(p.x, p.y - R * 0.5); g.lineTo(c.x + R * 0.5, c.y + R * 0.8); g.fill();
    g.fillStyle = b.cego ? '#fff' : cor; g.beginPath(); g.arc(c.x, c.y, R, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(c.x, c.y, R * 0.86, 0, 7); g.clip(); g.fillStyle = p.i < 5 ? '#7c3b0c' : '#143f78'; g.fillRect(c.x - R, c.y - R, R * 2, R * 2);
    g.drawImage(retrato(v.ids[p.i]!, v.cores[p.i]!), c.x - R, c.y - R * 0.98, R * 2, R * 2); g.restore();
    g.lineWidth = 2.4 * px; g.lineCap = 'butt'; g.strokeStyle = 'rgba(12,14,18,.75)'; g.beginPath(); g.arc(c.x, c.y, R, 0, 7); g.stroke();
    g.strokeStyle = b.v > 50 ? '#fff' : b.v > 25 ? '#ffd166' : '#ff5c5c'; g.beginPath(); g.arc(c.x, c.y, R, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * b.v) / 100); g.stroke();
    if (q1.c4.com === p.i) { g.fillStyle = '#ffc94d'; g.strokeStyle = '#241a0b'; g.lineWidth = px; g.beginPath(); g.roundRect(c.x + R * 0.45, c.y - R * 1.05, R * 0.75, R * 0.6, R * 0.12); g.fill(); g.stroke(); }
    if (b.prog > 0) { g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(c.x - R, c.y - R - 6 * px, R * 2, 4 * px); g.fillStyle = b.acao === 'desarmando' ? '#5cb3ff' : '#ffc94d'; g.fillRect(c.x - R, c.y - R - 6 * px, R * 2 * b.prog, 4 * px); }
  });
  for (let i = eventos.length - 1; i >= 0; i--) {
    const e = eventos[i]!;
    if (e.t < t - 60) break;
    if (e.t > t) continue;
    const idade = t - e.t;
    if (e.tipo === 'detona' && (e.granada === 'flash' || e.granada === 'he') && idade < 9) {
      const p = P(e.x, e.y, 1);
      g.fillStyle = e.granada === 'flash' ? `rgba(255,255,255,${0.8 - idade * 0.088})` : `rgba(255,120,60,${0.75 - idade * 0.08})`;
      const raio = (e.granada === 'flash' ? 2.4 : 1.4) + idade * 0.6, l = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, raio);
      l.addColorStop(0, `rgba(255,255,235,${1 - idade / 9})`); l.addColorStop(0.45, g.fillStyle as string); l.addColorStop(1, 'rgba(255,140,60,0)');
      g.globalCompositeOperation = 'lighter'; g.fillStyle = l; g.beginPath(); g.arc(p.x, p.y, raio, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over';
      g.strokeStyle = `rgba(255,240,215,${0.7 - idade * 0.075})`; g.lineWidth = 1.5 * px; g.beginPath(); g.arc(p.x, p.y, raio * 1.15, 0, 7); g.stroke();
    } else if (e.tipo === 'dano' && idade < 16 && e.regiao !== 'fogo' && aparece(e.em)) {
      const b = q0.b[e.em]!, p = P(b.x, b.y);
      g.globalAlpha = 1 - idade / 16; g.fillStyle = e.regiao === 'cabeca' ? '#ffd166' : '#fff'; g.strokeStyle = 'rgba(12,14,18,.9)'; g.lineWidth = 3 * px; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.font = `800 ${13 * px}px ${FONTE}`; const y = p.y - alto - idade * 0.5 * px; g.strokeText(String(e.valor), p.x + R * 1.15, y); g.fillText(String(e.valor), p.x + R * 1.15, y); g.globalAlpha = 1;
    } else if (e.tipo === 'c4' && e.acao === 'explodiu') {
      const p = P(q1.c4.x, q1.c4.y);
      g.fillStyle = `rgba(255,150,50,${Math.max(0, 0.8 - idade * 0.02)})`; g.beginPath(); g.arc(p.x, p.y, Math.min(24, 2 + idade * 1.5), 0, 7); g.fill();
    }
  }
  // Nomes por último, sempre legíveis
  const T = larg > 900 ? 18 : 14;
  g.font = `800 ${T * px}px ${FONTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const usados: { x: number; y: number; l: number }[] = [];
  for (let k = vivos.length - 1; k >= 0; k--) {
    const c = cab[k]!, n = v.nicks[vivos[k]!.i]!, l = g.measureText(n).width, y = c.y + R + T * 0.42 * px;
    // Aglomerado demais: o nome continua nos cartões dos times.
    if (usados.some((u) => Math.abs(u.x - c.x) < (u.l + l) / 2 && Math.abs(u.y - y) < T * 0.9 * px)) continue;
    usados.push({ x: c.x, y, l });
    g.strokeStyle = 'rgba(12,14,18,.92)'; g.lineWidth = 3.4 * px; g.strokeText(n, c.x, y); g.fillStyle = '#fff'; g.fillText(n, c.x, y);
  }
  g.restore();
}

/** Câmera automática: enquadra onde há disputa e volta ao mapa todo quando não há. */
export function seguirAcao(cam: Camera, q: Quadro, eventos: Evento[], fundo: Fundo, dt: number, larg: number, alt: number): void {
  if (cam.auto) {
    let x = 0, y = 0, n = 0;
    const soma = (u: number, w: number, peso: number) => { const p = fundo.pr.ponto(u, w); x += p.x * peso; y += p.y * peso; n += peso; };
    for (let i = eventos.length - 1; i >= 0; i--) {
      const e = eventos[i]!;
      if (e.t < q.t - 50) break;
      if (e.t <= q.t && e.tipo === 'tiro') { const b = q.b[e.de]!; soma(b.x, b.y, 1); soma(e.x, e.y, 1); }
    }
    if (q.c4.plantada) soma(q.c4.x, q.c4.y, 3);
    const casa = cameraInicial(fundo), z = n ? (larg > 900 ? 1.35 : 1.75) : 1, k = 1 - Math.exp(-dt * 1.8);
    cam.x += ((n ? x / n : casa.x) - cam.x) * k; cam.y += ((n ? y / n : casa.y) - cam.y) * k; cam.z += (z - cam.z) * k;
  }
  prender(cam, fundo, larg, alt);
}
