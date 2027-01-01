import { anexosDe, contorno, type Mapa, type MapaJson, type Ponto } from '../motor/mapa';
import type { Quadro } from '../motor/quadro';
import type { Evento } from '../motor/tipos';
import { projecao, projecaoPlana, type Projecao } from './projecao';
import { ARMAS, type ArmaId } from '../motor/tipos';
import { afastar, CORPO, desenharArma, desenharBoneco, pontaDoCano } from './boneco';
import { colocarNomes, type Rotulo } from './rotulos';
import { cone, type Lembrado } from './visao';

export interface Visual { cores: string[]; nicks: string[]; ids: string[]; meu: number[]; soMeuTime: boolean; /** Partes do mapa cobertas por painéis, em pixels do canvas. */ tapado?: number[][]; malha: Mapa; fumaca: Uint8Array; /** Só no modo "o que vemos": chão visto pelo time e últimas posições conhecidas. */ visto?: Uint8Array; lembrados?: Lembrado[] }
/** Centro da vista em metros de imagem (ver projecao.ts) e zoom. */
export interface Camera { x: number; y: number; z: number; auto: boolean; /** Lado do nome de cada um no quadro anterior. */ nomes?: Map<number, number>; /** Jogador que a câmera acompanha. */ segue?: number | null; /** Onde cada um apareceu na tela, para o toque. */ gente?: { i: number; x: number; y: number }[] }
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

let nevoa: { v: Uint8Array; f: Fundo; c: HTMLCanvasElement } | null = null;
const NEVOA = 3;
/** Chão que ninguém do time enxerga, escurecido. Refeito só quando a visão muda. */
function nevoaDe(f: Fundo, m: Mapa, v: Uint8Array): HTMLCanvasElement {
  if (nevoa?.v === v && nevoa.f === f) return nevoa.c;
  const c = nevoa?.f === f ? nevoa.c : document.createElement('canvas'), l = Math.ceil(f.pr.largura * NEVOA), a = Math.ceil(f.pr.altura * NEVOA);
  if (c.width !== l || c.height !== a) { c.width = l; c.height = a; }
  const g = c.getContext('2d')!; g.setTransform(NEVOA, 0, 0, NEVOA, 0, 0); g.clearRect(0, 0, l, a); g.fillStyle = '#0b0a12';
  for (let i = 0; i < v.length; i++) if (!v[i] && m.celulas[i] !== 1) { const p = f.pr.ponto((i % m.l) + 0.5, Math.floor(i / m.l) + 0.5), t = 1.12 * p.e; g.fillRect(p.x - t / 2, p.y - t / 2, t, t); }
  nevoa = { v, f, c };
  return c;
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
  // Mapa com um andar embaixo do outro: o outro aparece à parte, com aviso.
  for (const an of anexosDe(f.j)) { const t = an.nome ?? 'ANDAR DE BAIXO', p = f.pr.ponto(an.r[0] + an.r[2], an.r[1] + an.r[3] * 0.62, 0), l = g.measureText(t).width / 2 + 5 * px; p.x += l; postos.push([p.x - l, p.y - 11 * px, p.x + l, p.y + 11 * px]); g.fillStyle = 'rgba(255,176,80,.9)'; g.fillText(t, p.x, p.y); }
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
  const grande = larg > 900, { pr, j } = fundo, esc = escalaBase(fundo, larg, alt) * cam.z, t = q0.t + f, px = 1 / esc;
  const P = pr.ponto;
  g.save();
  g.fillStyle = j.real ? '#15120f' : '#3d3222'; g.fillRect(0, 0, larg, alt);
  g.translate(larg / 2, alt / 2); g.scale(esc, esc); g.translate(-cam.x, -cam.y);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  desenharImagem(g, fundo);
  if (v.visto) { g.globalAlpha = 0.58; g.imageSmoothingQuality = 'low'; g.drawImage(nevoaDe(fundo, v.malha, v.visto), 0, 0, Math.ceil(pr.largura * NEVOA) / NEVOA, Math.ceil(pr.altura * NEVOA) / NEVOA); g.globalAlpha = 1; g.imageSmoothingQuality = 'high'; }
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
  // Tamanho dos bonecos: bem maior que o real, senão somem na tela do celular.
  const U = (0.36 + 0.1 * Math.min(2.5, cam.z)) * (grande ? 1.4 : 1) * px, R = CORPO * U;
  // Quem caiu
  for (const e of eventos) {
    if (e.tipo !== 'kill' || e.t > t) continue;
    const b = q0.b[e.em]!;
    if (!aparece(e.em) && !v.meu.includes(e.de)) continue;
    const p = P(b.x, b.y, 0, b.baixo), k = 3.6 * px;
    g.globalAlpha = b.baixo ? 0.4 : 0.8; desenharBoneco(g, p.x, p.y, b.a, U * 0.85, v.ids[e.em]!, v.cores[e.em]!, e.em < 5, b.arma, { morto: true }); g.globalAlpha = 1;
    for (const [cor, w] of [['rgba(15,10,6,.8)', 5], [COR_LADO[e.em < 5 ? 0 : 1], 2.4]] as const) {
      g.strokeStyle = cor; g.lineWidth = w * px; g.lineCap = 'round';
      g.beginPath(); g.moveTo(p.x - k, p.y - k); g.lineTo(p.x + k, p.y + k); g.moveTo(p.x + k, p.y - k); g.lineTo(p.x - k, p.y + k); g.stroke();
    }
  }
  // O que está no chão: arma deitada ao lado do corpo, granada e kit como bolinhas.
  q1.chao.forEach((c, k) => {
    if (v.visto && !v.visto[v.malha.indice(c.x, c.y)]) return;
    const p = P(c.x, c.y, 0, c.baixo);
    if (c.item in ARMAS) { desenharArma(g, p.x + R * 0.5, p.y + R * 0.75, -0.35 + (Math.floor(c.x * 7) % 5) * 0.18, U * 0.62, c.item as ArmaId); return; }
    const x = p.x - R * 0.8 + (k % 2) * R * 0.5, y = p.y + R * 0.7;
    g.fillStyle = c.item === 'kit' ? '#5cb3ff' : CORES_G[c.item as keyof typeof CORES_G]; g.strokeStyle = '#100d0b'; g.lineWidth = 1.6 * px; g.beginPath();
    if (c.item === 'kit') g.rect(x - 3.5 * px, y - 3 * px, 7 * px, 6 * px); else g.arc(x, y, 3.4 * px, 0, 7);
    g.stroke(); g.fill();
  });
  // C4 caída só aparece no modo de visão do time para quem é TR.
  if (q1.c4.plantada || (q1.c4.com < 0 && (!v.soMeuTime || v.meu.includes(0)))) {
    const p = P(q1.c4.x, q1.c4.y, 0, q1.c4.baixo), ritmo = q1.c4.plantada ? Math.max(4, q1.resta * 0.7) : 30, l = Math.max(0.8, 6 * px);
    g.fillStyle = '#241a0b'; g.strokeStyle = '#ffc94d'; g.lineWidth = 1.6 * px;
    g.beginPath(); g.roundRect(p.x - l, p.y - l * 0.7, l * 2, l * 1.4, l * 0.25); g.fill(); g.stroke();
    if (q1.c4.plantada && t % ritmo < ritmo / 2) { g.fillStyle = '#ff3b30'; g.beginPath(); g.arc(p.x, p.y, l * 0.4, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,59,48,.6)'; g.beginPath(); g.arc(p.x, p.y, l * 1.9, 0, 7); g.stroke(); }
  }
  // Cada um no chão: direção do olhar, círculo do lado e vida em volta.
  // Quem passou de um andar para o outro não desliza pela tela: aparece já do outro lado.
  const mix = (a: number, b: number) => (Math.abs(b - a) > 6 ? b : a + (b - a) * f);
  const vivos: { i: number; x: number; y: number; a: number; anda: boolean }[] = [];
  q1.b.forEach((b1, i) => {
    if (b1.v <= 0 || !aparece(i)) return;
    const b0 = q0.b[i]!, p = P(mix(b0.x, b1.x), mix(b0.y, b1.y), 0, f < 0.5 ? b0.baixo : b1.baixo);
    let da = b1.a - b0.a;
    if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
    vivos.push({ i, x: p.x, y: p.y, a: b0.a + da * f, anda: Math.hypot(b1.x - b0.x, b1.y - b0.y) > 0.04 });
  });
  // Colados, os bonecos se afastam um pouco; um ponto ligado por um traço marca o lugar certo.
  const corpo = afastar(vivos, R * 2.05, R * 2.6), onde = new Map(vivos.map((p, k) => [p.i, { ...corpo[k]!, a: p.a }]));
  cam.gente = vivos.map((p, k) => ({ i: p.i, x: (corpo[k]!.x - cam.x) * esc + larg / 2, y: (corpo[k]!.y - cam.y) * esc + alt / 2 }));
  for (const s of v.lembrados ?? []) {
    const p = P(s.x, s.y); g.globalAlpha = Math.max(0.25, 1 - s.idade / 170);
    g.fillStyle = 'rgba(12,14,18,.75)'; g.strokeStyle = COR_LADO[s.i < 5 ? 0 : 1]; g.lineWidth = 2 * px; g.setLineDash([4 * px, 3 * px]); g.beginPath(); g.arc(p.x, p.y, R, 0, 7); g.fill(); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#fff'; g.font = `800 ${R * 1.4}px ${FONTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', p.x, p.y + R * 0.08); g.globalAlpha = 1;
  }
  vivos.forEach((p, k) => {
    const c = corpo[k]!, b = q1.b[p.i]!, cor = COR_LADO[p.i < 5 ? 0 : 1], foco = cam.segue === p.i, alcance = foco ? 26 : 13, luz = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, alcance), b0 = q0.b[p.i]!;
    luz.addColorStop(0, p.i < 5 ? `rgba(255,176,80,${foco ? 0.62 : 0.4})` : `rgba(120,190,255,${foco ? 0.62 : 0.4})`); luz.addColorStop(1, p.i < 5 ? 'rgba(255,176,80,0)' : 'rgba(120,190,255,0)');
    // O cone é o que ele enxerga de verdade: para na parede e na fumaça. Cego não vê nada.
    if (!b.cego) { g.fillStyle = luz; g.beginPath(); for (const [u, w] of cone(v.malha, mix(b0.x, b.x), mix(b0.y, b.y), p.a, alcance, v.fumaca, b0.baixo)) { const o = P(u, w, 0, b0.baixo); g.lineTo(o.x, o.y); } g.closePath(); g.fill(); }
    // Debaixo de uma ponte: aparece por transparência, para o técnico não perder ninguém de vista.
    const claro = b.baixo ? 0.5 : 1; g.globalAlpha = claro;
    if (foco) { g.strokeStyle = '#fff'; g.lineWidth = 2.4 * px; g.beginPath(); g.arc(c.x, c.y, R * 1.08 + 5 * px, 0, 7); g.stroke(); }
    if (Math.hypot(c.x - p.x, c.y - p.y) > R * 0.6) { g.strokeStyle = g.fillStyle = cor; g.lineWidth = 1.6 * px; g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(p.x, p.y); g.stroke(); g.beginPath(); g.arc(p.x, p.y, 2.4 * px, 0, 7); g.fill(); }
    g.globalAlpha = 0.42 * claro; g.fillStyle = cor; g.beginPath(); g.arc(c.x, c.y, R * 1.08, 0, 7); g.fill(); g.globalAlpha = claro;
    g.lineCap = 'butt'; g.lineWidth = 4.4 * px; g.strokeStyle = 'rgba(12,14,18,.8)'; g.beginPath(); g.arc(c.x, c.y, R * 1.08, 0, 7); g.stroke(); g.lineWidth = 2.4 * px;
    g.strokeStyle = b.v > 50 ? (p.i < 5 ? '#ff9a3d' : '#5fb0ff') : b.v > 25 ? '#ffd166' : '#ff5c5c'; g.beginPath(); g.arc(c.x, c.y, R * 1.08, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * b.v) / 100); g.stroke(); g.globalAlpha = 1;
  });
  for (let i = eventos.length - 1; i >= 0; i--) {
    const e = eventos[i]!;
    if (e.t < t - 60) break;
    if (e.t > t || e.tipo !== 'tiro' || t - e.t >= 3 || !aparece(e.de)) continue;
    const idade = t - e.t, b = q0.b[e.de]!, [ex, ey] = v.malha.junto(b.x, b.y, e.x, e.y), dx = ex - b.x, dy = ey - b.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    const desvio = e.acerto ? 0 : (((e.t * 37) % 7) / 7 - 0.5) * 3, de = onde.get(e.de), p = de ? pontaDoCano(de.x, de.y, de.a, U, b.arma) : P(b.x + dx / d, b.y + dy / d), q = P(ex - (dy / d) * desvio, ey + (dx / d) * desvio);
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
    const [ox, oy] = v.malha.junto(p.ax, p.ay, p.ox, p.oy), x = ox + (p.ax - ox) * p.f, y = oy + (p.ay - oy) * p.f, c = P(x, y), a = P(x, y, 1 + Math.sin(Math.PI * p.f) * 6), r = Math.max(0.35, 3 * px);
    g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(c.x, c.y, r, r * 0.7, 0, 0, 7); g.fill();
    g.fillStyle = CORES_G[p.g]; g.strokeStyle = '#1b1e22'; g.lineWidth = px; g.beginPath(); g.arc(a.x, a.y, r * 1.2, 0, 7); g.fill(); g.stroke();
  }
  // Bonecos por cima da fumaça: o técnico nunca perde o time de vista. Quem está mais ao sul fica na frente.
  for (const k of vivos.map((_, n) => n).sort((a, b) => corpo[a]!.y - corpo[b]!.y)) {
    const p = vivos[k]!, b = q1.b[p.i]!, c = corpo[k]!, passo = p.anda ? (Math.floor(t / 4 + p.i * 0.5) % 2 ? 1 : 2) : 0;
    if (b.baixo) g.globalAlpha = 0.5;
    desenharBoneco(g, c.x, c.y, p.a, U, v.ids[p.i]!, v.cores[p.i]!, p.i < 5, b.arma, { passo, c4: q1.c4.com === p.i }); g.globalAlpha = 1;
    if (b.cego) { g.fillStyle = 'rgba(255,255,255,.88)'; g.beginPath(); g.arc(c.x, c.y, R * 0.6, 0, 7); g.fill(); }
    if (b.prog > 0) { const y = c.y - R * 1.3 - 6 * px; g.fillStyle = 'rgba(0,0,0,.8)'; g.fillRect(c.x - R, y, R * 2, 5 * px); g.fillStyle = b.acao === 'desarmando' ? '#5cb3ff' : '#ffc94d'; g.fillRect(c.x - R, y, R * 2 * b.prog, 5 * px); }
  }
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
      const b = q0.b[e.em]!, p = onde.get(e.em) ?? P(b.x, b.y);
      g.globalAlpha = 1 - idade / 16; g.fillStyle = e.regiao === 'cabeca' ? '#ffd166' : '#fff'; g.strokeStyle = 'rgba(12,14,18,.9)'; g.lineWidth = 3 * px; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.font = `800 ${13 * px}px ${FONTE}`; const y = p.y - R - idade * 0.5 * px; g.strokeText(String(e.valor), p.x + R * 1.15, y); g.fillText(String(e.valor), p.x + R * 1.15, y); g.globalAlpha = 1;
    } else if (e.tipo === 'pegou' && idade < 28 && aparece(e.quem)) {
      const p = onde.get(e.quem); if (!p) continue;
      const n = e.item in ARMAS ? ARMAS[e.item as ArmaId].nome : { flash: 'flash', smoke: 'smoke', he: 'HE', fogo: 'fogo', kit: 'kit' }[e.item as string];
      g.globalAlpha = Math.min(1, (28 - idade) / 10); g.fillStyle = '#b8f3a8'; g.strokeStyle = 'rgba(12,14,18,.92)'; g.lineWidth = 3.4 * px; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${14 * px}px ${FONTE}`;
      const y = p.y - R * 1.5 - (10 + idade * 0.4) * px; g.strokeText(`pegou ${n}`, p.x, y); g.fillText(`pegou ${n}`, p.x, y); g.globalAlpha = 1;
    } else if (e.tipo === 'c4' && e.acao === 'explodiu') {
      const p = P(q1.c4.x, q1.c4.y);
      g.fillStyle = `rgba(255,150,50,${Math.max(0, 0.8 - idade * 0.02)})`; g.beginPath(); g.arc(p.x, p.y, Math.min(24, 2 + idade * 1.5), 0, 7); g.fill();
    }
  }
  // Nomes por último, sempre legíveis e sem encostar um no outro.
  escreverNomes(g, vivos.map((p, k) => ({ i: p.i, ...corpo[k]!, ponta: pontaDoCano(corpo[k]!.x, corpo[k]!.y, p.a, U, q1.b[p.i]!.arma) })), v.nicks, R * 1.15, grande ? 18 : 14, esc, [cam.x - larg / 2 / esc, cam.y - alt / 2 / esc, cam.x + larg / 2 / esc, cam.y + alt / 2 / esc], (i) => (i < 5 ? '#ffd9b0' : '#cfe5ff'), (cam.nomes ??= new Map()), v.tapado);
  g.restore();
}

/** Escreve os nomes em volta dos bonecos; quem ficou longe do seu ganha um traço. */
export function escreverNomes(g: CanvasRenderingContext2D, gente: { i: number; x: number; y: number; ponta: { x: number; y: number } }[], nicks: string[], r: number, T: number, esc: number, vista: [number, number, number, number], cor: (i: number) => string, antes?: Map<number, number>, tapado?: number[][]): Rotulo[] {
  const px = 1 / esc;
  g.font = `800 ${T * px}px ${FONTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const [x0, y0, x1, y1] = vista, dentro = gente.filter((p) => p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1).sort((a, b) => a.i - b.i);
  const n = colocarNomes(dentro.map((p) => ({ i: p.i, x: (p.x - x0) * esc, y: (p.y - y0) * esc, l: g.measureText(nicks[p.i]!).width * esc, ponta: { x: (p.ponta.x - x0) * esc, y: (p.ponta.y - y0) * esc } })), r * esc, T + 1, [3, 3, (x1 - x0) * esc - 3, (y1 - y0) * esc - 3], antes, tapado);
  for (const k of n) if (k.longe) { const p = dentro.find((q) => q.i === k.i)!; g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.3 * px; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(x0 + k.x * px, y0 + k.y * px); g.stroke(); }
  for (const k of n) { const x = x0 + k.x * px, y = y0 + k.y * px; g.strokeStyle = 'rgba(12,14,18,.92)'; g.lineWidth = 3.4 * px; g.strokeText(nicks[k.i]!, x, y); g.fillStyle = cor(k.i); g.fillText(nicks[k.i]!, x, y); }
  return n;
}

/** Muda o zoom sem tirar do lugar o ponto da tela (sx, sy). */
export function aproximar(cam: Camera, f: Fundo, vezes: number, sx: number, sy: number, larg: number, alt: number): void {
  const base = escalaBase(f, larg, alt), dx = sx - larg / 2, dy = sy - alt / 2, X = cam.x + dx / (base * cam.z), Y = cam.y + dy / (base * cam.z);
  cam.z = Math.max(1, Math.min(4, cam.z * vezes));
  cam.x = X - dx / (base * cam.z); cam.y = Y - dy / (base * cam.z);
  prender(cam, f, larg, alt);
}
/** Câmera automática: acompanha o jogador escolhido ou enquadra onde há disputa. */
export function seguirAcao(cam: Camera, q: Quadro, eventos: Evento[], fundo: Fundo, dt: number, larg: number, alt: number): void {
  if (cam.segue != null) {
    const b = q.b[cam.segue]!, p = fundo.pr.ponto(b.x, b.y, 0, b.baixo), k = 1 - Math.exp(-dt * 4);
    if (b.v > 0) { cam.x += (p.x - cam.x) * k; cam.y += (p.y - cam.y) * k; }
  } else if (cam.auto) {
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
