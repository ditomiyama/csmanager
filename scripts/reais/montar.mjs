// Recorta as fotos e prepara as logos em pacote-cs2/reais/, fora do git. Depois: node scripts/mapas/empacotar.mjs
// Foto sua: ponha <id>.jpg, .png ou .webp em pacote-cs2/baixado/fotos-minhas/ (o id está em public/data/atual.json). Ela vale mais que a baixada.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const D = 'pacote-cs2/baixado', S = 'pacote-cs2/reais', ler = (f) => JSON.parse(readFileSync(f, 'utf8')), chave = (s) => s.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');
const { recortes, clarear } = ler('scripts/reais/fontes.json'), apelidos = ler('src/dados/apelidos.json');
rmSync(S, { recursive: true, force: true }); for (const p of ['fotos', 'logos']) mkdirSync(`${S}/${p}`, { recursive: true });

const valve = ler('public/data/valve.json').times, hltv = ler('public/data/hltv.json').times, grupo = (m, nomes) => { const r = new Map(nomes.map((n) => [chave(n), n])); return Object.fromEntries(Object.keys(m).filter((id) => r.has(id)).map((id) => [id, r.get(id)])); };
const nomes = { times: grupo(apelidos.times, [...valve, ...hltv].map((t) => t.nome)), jogadores: grupo(apelidos.jogadores, [...valve.flatMap((t) => t.jogadores), ...hltv.flatMap((t) => t.jogadores.map((j) => j.nick))]) };
for (const k of ['times', 'jogadores']) for (const id of Object.keys(apelidos[k])) if (!nomes[k][id]) console.log(`sem nome real: ${id}`);

const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage();
const tipo = (x) => (/^\s*(<\?xml|<svg|<!)/.test(x.subarray(0, 200).toString()) ? 'svg+xml' : x[0] === 0xff ? 'jpeg' : x[0] === 0x52 ? 'webp' : 'png');
const url = (f) => { const x = readFileSync(f); return `data:image/${tipo(x)};base64,${x.toString('base64')}`; };
const gravar = (f, u) => writeFileSync(f, Buffer.from(u.split(',')[1], 'base64'));
const minhas = new Map(existsSync(`${D}/fotos-minhas`) ? readdirSync(`${D}/fotos-minhas`).map((f) => [f.replace(/\.\w+$/, ''), f]) : []);
const fotos = new Map(readdirSync(`${D}/fotos`).filter((f) => f !== 'creditos.json' && recortes[f]).map((f) => [f, `${D}/fotos/${f}`]));
const cito = new Set(existsSync(`${D}/fotos-cito`) ? readdirSync(`${D}/fotos-cito`).map((f) => f.replace(/\.\w+$/, '')).filter((id) => apelidos.jogadores[id]) : []);
for (const id of cito) fotos.set(id, `${D}/fotos-cito/${id}.webp`);
for (const [id, f] of minhas) { if (apelidos.jogadores[id]) fotos.set(id, `${D}/fotos-minhas/${f}`); else console.log(`fotos-minhas/${f}: não há jogador com o id ${id}`); }
for (const [id, f] of fotos) gravar(`${S}/fotos/${id}.webp`, await p.evaluate(async ([u, r]) => {
  const i = new Image(); i.src = u; await i.decode();
  if (!r) {
    // Foto de estúdio com fundo transparente: acha o topo da cabeça e o meio do rosto pelo contorno.
    const W = i.width, H = i.height, t = document.createElement('canvas'); t.width = W; t.height = H; const q = t.getContext('2d'); q.drawImage(i, 0, 0);
    const d = q.getImageData(0, 0, W, H).data, opaco = (X, Y) => d[(Y * W + X) * 4 + 3] > 128; let topo = 0, soma = 0, n = 0;
    for (let c = 0; !c && topo < H; topo++) { for (let X = 0; X < W; X++) c += +opaco(X, topo); if (c < W / 100) c = 0; }
    for (let Y = topo; Y < Math.min(H, topo + H * 0.18); Y++) for (let X = 0; X < W; X++) if (opaco(X, Y)) { soma += X; n++; }
    const l = H * 0.48, c = document.createElement('canvas'); c.width = c.height = 288; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, (l / 2 - soma / n) * 288 / l, (H * 0.03 - topo) * 288 / l, W * 288 / l, H * 288 / l); return c.toDataURL('image/webp', 0.86);
  }
  const l = Math.min(i.width * r[2], i.width, i.height), x = Math.max(0, Math.min(i.width - l, i.width * r[0] - l / 2)), y = Math.max(0, Math.min(i.height - l, i.height * r[1] - l / 2)), c = document.createElement('canvas');
  c.width = c.height = 288; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, x, y, l, l, 0, 0, 288, 288); return c.toDataURL('image/webp', 0.86);
}, [url(f), minhas.has(id) ? [0.5, 0, 1] : cito.has(id) ? null : recortes[id]]));
for (const id of readdirSync(`${D}/logos`)) gravar(`${S}/logos/${id}.webp`, await p.evaluate(async ([u, cor]) => {
  const i = new Image(); i.src = u; await i.decode();
  const T = 224, a = i.naturalWidth || 300, h = i.naturalHeight || 300, k = Math.min(T / a, T / h), c = document.createElement('canvas'); c.width = c.height = T;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, (T - a * k) / 2, (T - h * k) / 2, a * k, h * k);
  // Logo preta some no fundo escuro do jogo: só o que é quase preto muda de cor.
  if (cor) { const d = g.getImageData(0, 0, T, T), n = cor.length === 4 ? [...cor.slice(1)].map((x) => parseInt(x + x, 16)) : [1, 3, 5].map((q) => parseInt(cor.slice(q, q + 2), 16)); for (let q = 0; q < d.data.length; q += 4) if (Math.max(d.data[q], d.data[q + 1], d.data[q + 2]) < 90) for (let z = 0; z < 3; z++) d.data[q + z] = n[z]; g.putImageData(d, 0, 0); }
  return c.toDataURL('image/webp', 0.92);
}, [url(`${D}/logos/${id}`), clarear[id]]));
await b.close();
const cred = existsSync(`${D}/fotos/creditos.json`) ? ler(`${D}/fotos/creditos.json`) : {};
writeFileSync(`${S}/reais.json`, JSON.stringify({ ...nomes, creditos: Object.fromEntries(Object.entries(cred).filter(([id]) => fotos.has(id) && !minhas.has(id) && !cito.has(id))) }));
console.log(`${Object.keys(nomes.times).length} times, ${Object.keys(nomes.jogadores).length} jogadores, ${readdirSync(`${S}/logos`).length} logos, ${fotos.size} fotos`);
