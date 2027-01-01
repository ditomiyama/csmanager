// Converte malha + geometria do CS2 na grade do jogo. Uso: node scripts/mapas/grade.mjs de_mirage
// Com --rapido não calcula a visão (para acertar o chão). Saída em pacote-cs2/<mapa>/ (fora do git): grade.json (células, altura, passagens) e visao.bin.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { lerMalha, lerNav } from './nav.mjs';
/** Mapas em que uma passagem cruza por baixo de outra: a célula guarda os dois chãos. */
const DOIS_ANDARES = new Set(['de_dust2', 'de_inferno', 'de_anubis', 'de_cache']);
/** Janelas, parapeitos e túneis estreitos por onde se passa: contam como chão mesmo cobrindo pouco da célula. Retângulos em metros. */
const ESTREITOS = { de_dust2: [[20, 10, 6, 5]], de_inferno: [[51, 72, 2, 17]] }; // janela do B; túnel do meio
/** Quedas que a malha liga por um parapeito fino demais para a grade: [x, y inicial, y final, bit do rumo em VIZ]. */
const QUEDAS = { de_inferno: [[97, 94, 98, 0]] }; // da sacada para o Buraco
/** Andar inteiro embaixo de outro: vai para um canto vazio da grade, deslocado de (dx, dy) metros. `corte` é a altura em que o radar do CS2 troca de andar; a sala da rampa (ao norte de `norte`) fica inteira em cima. `tira`: telhados e passarelas altas, que cairiam em cima do que se joga. */
export const ANEXO = { de_nuke: { corte: -495, norte: 203, dx: -61, dy: 46, /* do chão do A para o duto: buraco reto na geometria, com uma grade que se quebra */ quedas: [[88, 59, 88, 61], [90, 61, 89, 61], [90, 60, 89, 61]], tira: /^(Roof|Silo|HutRoof)$/,
  /* Terceiro andar, em cima do A: Heaven, vigas, ponte do guindaste e sacada. `caixa` em unidades do jogo (x, x, y, y); `escadas`: célula de onde se sobe; `quedas`: de cima para o chão, passando pelo teto da cabana e pelo telhado da base CT. */
  alto: { nome: 'HEAVEN', nomes: /^(Rafters|Crane|Heaven|Catwalk)$/, z: [-130, -115], caixa: [278, 1381, -1000, -250], dx: 27, dy: -27, sobe: 7.3, escadas: [[107, 36]], quedas: [[84, 47, 90, 49], [110, 34, 114, 32]] } } };
const M = 0.0254, VIZ = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** Árvore de caixas sobre os triângulos; responde se algo tapa o segmento. */
function arvore({ v, t }) {
  const n = t.length / 3, ordem = new Uint32Array(n).map((_, i) => i), cen = new Float32Array(n * 3), lo = new Float32Array(n * 3), hi = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let e = 0; e < 3; e++) { const a = v[t[i * 3] * 3 + e], b = v[t[i * 3 + 1] * 3 + e], c = v[t[i * 3 + 2] * 3 + e]; lo[i * 3 + e] = Math.min(a, b, c); hi[i * 3 + e] = Math.max(a, b, c); cen[i * 3 + e] = (a + b + c) / 3; }
  const cx = [], filho = [], ini = [], qtd = [];
  const fazer = (a, b) => {
    const k = ini.length, B = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; ini.push(a); qtd.push(b - a); filho.push(0);
    for (let i = a; i < b; i++) for (let e = 0; e < 3; e++) { B[e] = Math.min(B[e], lo[ordem[i] * 3 + e]); B[e + 3] = Math.max(B[e + 3], hi[ordem[i] * 3 + e]); }
    cx.push(...B); if (b - a <= 6) return k;
    const e = [0, 1, 2].sort((p, q) => B[q + 3] - B[q] - B[p + 3] + B[p])[0], m = (a + b) >> 1;
    ordem.subarray(a, b).sort((p, q) => cen[p * 3 + e] - cen[q * 3 + e]);
    qtd[k] = 0; fazer(a, m); filho[k] = fazer(m, b); return k;
  };
  fazer(0, n);
  const C = new Float32Array(cx), pilha = new Int32Array(128);
  // Pares vizinhos costumam bater na mesma parede: tenta antes os últimos triângulos que taparam.
  const lembra = new Int32Array(8).fill(-1); let vez = 0;
  return (ax, ay, az, bx, by, bz) => {
    const d0 = bx - ax, d1 = by - ay, d2 = bz - az;
    const bate = (tri) => {
      const T = tri * 3, p = t[T] * 3, q = t[T + 1] * 3, r = t[T + 2] * 3, x = v[q] - v[p], y = v[q + 1] - v[p + 1], z = v[q + 2] - v[p + 2], X = v[r] - v[p], Y = v[r + 1] - v[p + 1], Z = v[r + 2] - v[p + 2];
      const hx = d1 * Z - d2 * Y, hy = d2 * X - d0 * Z, hz = d0 * Y - d1 * X, det = x * hx + y * hy + z * hz; if (Math.abs(det) < 1e-7) return false;
      const f = 1 / det, sx = ax - v[p], sy = ay - v[p + 1], sz = az - v[p + 2], u = f * (sx * hx + sy * hy + sz * hz); if (u < 0 || u > 1) return false;
      const qx = sy * z - sz * y, qy = sz * x - sx * z, qz = sx * y - sy * x, w = f * (d0 * qx + d1 * qy + d2 * qz); if (w < 0 || u + w > 1) return false;
      const l = f * (X * qx + Y * qy + Z * qz); return l > 1e-4 && l < 0.9999;
    };
    for (let k = 0; k < 8; k++) if (lembra[k] >= 0 && bate(lembra[k])) return true;
    const d = [bx - ax, by - ay, bz - az], o = [ax, ay, az], inv = d.map((q) => 1 / (Math.abs(q) < 1e-9 ? 1e-9 : q)); let s = 0; pilha[s++] = 0;
    while (s) {
      const k = pilha[--s]; let a = 0, b = 1;
      for (let e = 0; e < 3 && a <= b; e++) { const p = (C[k * 6 + e] - o[e]) * inv[e], q = (C[k * 6 + e + 3] - o[e]) * inv[e]; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); }
      if (a > b) continue;
      if (!qtd[k]) { pilha[s++] = k + 1; pilha[s++] = filho[k]; continue; }
      for (let i = ini[k]; i < ini[k] + qtd[k]; i++) if (bate(ordem[i])) { lembra[vez = (vez + 1) & 7] = ordem[i]; return true; }
    }
    return false;
  };
}
const B = 'pacote-cs2/baixado/';
if (!isMainThread) {
  const { mapa, pts, parte, partes } = workerData, tapa = arvore(lerMalha(readFileSync(`${B}${mapa}/${mapa}.mesh`))), n = pts.length / 3, L = Math.ceil(n / 8), bits = new Uint8Array(L * n);
  for (let i = parte; i < n; i += partes) for (let k = i + 1; k < n; k++) {
    const a = i * 3, b = k * 3;
    // Olho a olho, ou olho de um até o peito do outro: basta uma linha livre.
    if (!tapa(pts[a], pts[a + 1], pts[a + 2] + 62, pts[b], pts[b + 1], pts[b + 2] + 62) || !tapa(pts[a], pts[a + 1], pts[a + 2] + 62, pts[b], pts[b + 1], pts[b + 2] + 42) || !tapa(pts[a], pts[a + 1], pts[a + 2] + 42, pts[b], pts[b + 1], pts[b + 2] + 62)) { bits[i * L + (k >> 3)] |= 1 << (k & 7); bits[k * L + (i >> 3)] |= 1 << (i & 7); }
  }
  parentPort.postMessage(bits, [bits.buffer]);
} else {
  const mapa = process.argv[2] ?? 'de_mirage', nav = lerNav(readFileSync(`${B}${mapa}/${mapa}.nav`)), md = JSON.parse(readFileSync(B + 'map_data.json'))[mapa], nomes = JSON.parse(readFileSync(B + 'callouts.json'))[mapa], t0 = Date.now();
  const lugar = (x, y, z) => nomes.find((c) => c.planes.every(([a, b, k, d]) => a * x + b * y + k * z <= d + 1))?.name ?? '';
  const meio = (p) => [0, 1, 2].map((e) => p.reduce((s, q) => s + q[e], 0) / p.length);
  const areas = new Map(nav.areas.map((a) => [a.id, { ...a, c: meio(a.pol) }]));
  // Na Mirage, a parte funda do Rato cruza por baixo de outra rua e ficou de fora.
  for (const a of areas.values()) { a.nome = lugar(a.c[0], a.c[1], a.c[2] + 20); if (a.nome === 'Underpass' && a.c[2] < -230) areas.delete(a.id); }
  const anexo = ANEXO[mapa]; if (anexo) for (const a of areas.values()) { const t = anexo.alto, [x, y, z] = a.c; if (t && z > t.z[0] && z < t.z[1] && x > t.caixa[0] && x < t.caixa[1] && y > t.caixa[2] && y < t.caixa[3] && (!a.nome || t.nomes.test(a.nome))) { a.an = 2; continue; } if (t?.nomes.test(a.nome) || anexo.tira.test(a.nome) || (a.c[2] > -290 && a.c[0] > -500 && a.c[0] < 1500)) { areas.delete(a.id); continue; } a.an = a.c[2] < anexo.corte && a.c[1] < anexo.norte ? 1 : 0; }
  /** Quanto cada andar está deslocado na grade, em metros. */
  const DESL = [{ dx: 0, dy: 0 }, anexo, anexo?.alto];
  // Ligações valem nos dois sentidos aqui: de uma janela se desce, mas não se sobe.
  const lig = new Map([...areas.keys()].map((k) => [k, new Set()])); for (const a of areas.values()) for (const o of a.liga) if (areas.has(o)) { lig.get(a.id).add(o); lig.get(o).add(a.id); }
  const visto = new Set(); let maior = new Set(); for (const a of areas.keys()) { if (visto.has(a)) continue; const f = new Set([a]); for (const i of f) for (const o of lig.get(i)) f.add(o); for (const i of f) visto.add(i); if (f.size > maior.size) maior = f; }
  const vivos = [...areas.values()].filter((a) => maior.has(a.id) || a.an === 2), xs = vivos.flatMap((a) => a.pol.map((q) => q[0])), ys = vivos.flatMap((a) => a.pol.map((q) => q[1]));
  if (anexo) { for (const a of vivos) if (a.an) for (const p of (a.pol = a.pol.map((q) => q.slice()))) { p[0] += DESL[a.an].dx / M; p[1] -= DESL[a.an].dy / M; } xs.push(...vivos.flatMap((a) => a.pol.map((q) => q[0]))); ys.push(...vivos.flatMap((a) => a.pol.map((q) => q[1]))); }
  const x0 = Math.min(...xs) - 1 / M, y1 = Math.max(...ys) + 1 / M, l = Math.ceil((Math.max(...xs) - x0) * M) + 1, h = Math.ceil((y1 - Math.min(...ys)) * M) + 1;
  const dentro = (p, x, y) => { let d = false; for (let i = 0, k = p.length - 1; i < p.length; k = i++) { const [ax, ay] = p[i], [bx, by] = p[k]; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) d = !d; } return d; };
  const estreito = (i) => (ESTREITOS[mapa] ?? []).some(([x, y, w, a]) => i % l >= x && i % l < x + w && Math.floor(i / l) >= y && Math.floor(i / l) < y + a);
  const S = 5, G = l * h, cel = new Array(G * 2).fill(null), conta = Array.from({ length: l * h }, () => new Map());
  for (const a of vivos) {
    const X = a.pol.map((q) => (q[0] - x0) * M), Y = a.pol.map((q) => (y1 - q[1]) * M);
    for (let gy = Math.floor(Math.min(...Y) * S); gy <= Math.max(...Y) * S; gy++) for (let gx = Math.floor(Math.min(...X) * S); gx <= Math.max(...X) * S; gx++) {
      const u = (gx + 0.5) / S, w = (gy + 0.5) / S; if (u < 0 || w < 0 || u >= l || w >= h || !dentro(a.pol, x0 + u / M, y1 - w / M)) continue;
      const m = conta[Math.floor(w) * l + Math.floor(u)]; m.set(a.id, (m.get(a.id) ?? 0) + 1);
    }
  }
  // Nós de 0 a G são o chão de cima; de G em diante, o de baixo da mesma célula.
  if (DOIS_ANDARES.has(mapa)) conta.forEach((m, i) => {
    const alto = Math.max(...[...m].filter(([, v]) => v >= 3).map(([k]) => areas.get(k).c[2])), sob = [...m].filter(([k]) => areas.get(k).c[2] < alto - 75), soma = (q) => q.reduce((s, [, v]) => s + v, 0);
    const min = estreito(i) ? 3 : 7; if (soma(sob) < min) return;
    if (soma([...m]) - soma(sob) >= min) { cel[G + i] = sob.sort((p, q) => q[1] - p[1])[0][0]; for (const [k] of sob) m.delete(k); } else for (const [k] of m) if (!sob.some(([q]) => q === k)) m.delete(k);
  });
  conta.forEach((m, i) => { let tot = 0, id = 0, q = 0; for (const [k, v] of m) { tot += v; if (v > q) { q = v; id = k; } } if (tot >= (estreito(i) ? 3 : areas.get(id)?.an === 2 ? 5 : 7)) cel[i] = id; }); // As vigas têm menos de 1 m de largura.
  /** Altura do chão no centro da célula, pelo plano da área. */
  const alt = (i) => { const a = areas.get(cel[i]), wx = x0 + (((i % G) % l) + 0.5) / M, wy = y1 - (Math.floor((i % G) / l) + 0.5) / M, [p, q, r] = a.pol, u = [0, 1, 2].map((e) => q[e] - p[e]), w = [0, 1, 2].map((e) => r[e] - p[e]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; if (Math.abs(n[2]) < 1e-3) return a.c[2]; const zs = a.pol.map((k) => k[2]); return Math.max(Math.min(...zs), Math.min(Math.max(...zs), p[2] - (n[0] * (wx - p[0]) + n[1] * (wy - p[1])) / n[2])); };
  // Há passagem entre duas células se a malha liga uma à outra sem sair de um raio curto em volta delas.
  const aDist = (p, x, y) => { if (dentro(p, x, y)) return 0; let m = 1e9; for (let i = 0, k = p.length - 1; i < p.length; k = i++) { const dx = p[i][0] - p[k][0], dy = p[i][1] - p[k][1], t = Math.max(0, Math.min(1, ((x - p[k][0]) * dx + (y - p[k][1]) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(p[k][0] + dx * t - x, p[k][1] + dy * t - y)); } return m; };
  const liga = (i, j) => { const de = cel[i], ate = cel[j]; i %= G; j %= G; if (de === ate) return true; const mx = x0 + ((i % l) + (j % l) + 1) / 2 / M, my = y1 - (Math.floor(i / l) + Math.floor(j / l) + 1) / 2 / M, f = new Set([de]); for (const a of f) for (const o of areas.get(a).liga) { if (o === ate) return true; if (areas.has(o) && !f.has(o) && aDist(areas.get(o).pol, mx, my) < 1.1 / M) f.add(o); } return false; };
  /** Ao entrar na célula `c` vindo do nó `de`, o andar é o de altura mais próxima (a mesma conta de `pisa` no motor). */
  const pisa = (de, c) => (cel[c + G] && Math.abs(alt(c + G) - alt(de)) < Math.abs(alt(c) - alt(de)) ? c + G : c);
  const passa = new Uint8Array(G * 2);
  for (let i = 0; i < G * 2; i++) { if (!cel[i]) continue; const x = (i % G) % l, y = Math.floor((i % G) / l); VIZ.forEach(([dx, dy], k) => { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= l || Y >= h || !cel[Y * l + X]) return; const j = pisa(i, Y * l + X); if (alt(j) - alt(i) < 66 && liga(i, j)) passa[i] |= 1 << k; }); }
  for (const [x, y0, y1, k] of QUEDAS[mapa] ?? []) for (let y = y0; y <= y1; y++) passa[y * l + x] |= 1 << k;
  const andar = (i) => (anexo && areas.get(cel[i])?.an) || 0, D = anexo ? anexo.dy * l + anexo.dx : 0;
  // Passagens entre os andares: células encostadas na posição de verdade, na mesma altura e ligadas na malha. Queda: só desce.
  const portas = [], cai = []; if (anexo) for (let j = 0; j < G; j++) { if (andar(j) !== 1) continue; for (const d of [0, 1, -1, l, -l]) { const i = j - D + d; if (i < 0 || i >= G || !cel[i] || andar(i)) continue; const a = areas.get(cel[i]), b = areas.get(cel[j]), dz = alt(i) - alt(j), perto = lig.get(a.id).has(b.id) || [...lig.get(a.id)].some((o) => lig.get(o)?.has(b.id)); if (!perto) continue; if (Math.abs(dz) < 40) portas.push(i, j); else if (dz > 0 && a.liga.includes(b.id)) cai.push(i, j); } }
  for (const [x, y, u, w] of anexo?.quedas ?? []) if (cel[y * l + x] && cel[w * l + u + D]) cai.push(y * l + x, w * l + u + D);
  const portas2 = [], cai2 = [], T = anexo?.alto, D2 = T ? T.dy * l + T.dx : 0;
  for (const [x, y] of T?.escadas ?? []) { if (!cel[y * l + x] || !cel[y * l + x + D2]) throw new Error(`escada fora do chão: ${x},${y}`); portas2.push(y * l + x, y * l + x + D2); }
  for (const [x, y, u, w] of T?.quedas ?? []) { if (!cel[y * l + x + D2] || !cel[w * l + u]) throw new Error(`queda fora do chão: ${x},${y}`); cai2.push(y * l + x + D2, w * l + u); }
  // Topo de caixa: degrau alto e pequeno no meio do chão vira cobertura, não chão.
  const cob = new Uint8Array(l * h), feito = new Uint8Array(l * h);
  for (let i = 0; i < l * h; i++) { if (!cel[i] || feito[i] || estreito(i)) continue; const f = [i], borda = []; feito[i] = 1; for (let q = 0; q < f.length; q++) for (const d of [1, -1, l, -l]) { const j = f[q] + d; if (!cel[j]) continue; if (Math.abs(alt(j) - alt(f[q])) < 36) { if (!feito[j]) { feito[j] = 1; f.push(j); } } else borda.push(alt(f[q]) - alt(j)); } if (f.length <= 25 && borda.length >= 2 && borda.filter((b) => b > 0).length > borda.length * 0.7) { const b = borda.sort((p, q) => p - q)[borda.length >> 1]; for (const q of f) { cel[q] = null; cob[q] = b < 58 ? 2 : 1; } } }
  // Só fica o que os TR alcançam e de onde se chega aos CT.
  const todas = [...portas, ...portas2], alcance = (ini, volta) => { const v = new Uint8Array(G * 2), f = [ini]; v[ini] = 1; for (let q = 0; q < f.length; q++) { const i = f[q]; VIZ.slice(0, 4).forEach(([dx, dy], k) => { const c = (i % G) + dy * l + dx; if (!cel[c]) return; const j = pisa(i, c); if (v[j] || (volta && pisa(j, i % G) !== i) || !(volta ? passa[j] & (1 << (k ^ 1)) : passa[i] & (1 << k))) return; v[j] = 1; f.push(j); }); for (let k = 0; k < todas.length; k += 2) { const o = todas[k] === i ? todas[k + 1] : todas[k + 1] === i ? todas[k] : -1; if (o >= 0 && cel[o] && !v[o]) { v[o] = 1; f.push(o); } } } return [v, f.length]; };
  const centro = (n) => { const c = [...cel.keys()].filter((i) => i < G && cel[i] && areas.get(cel[i]).nome === n), x = c.reduce((q, i) => q + (i % l), 0) / c.length, y = c.reduce((q, i) => q + Math.floor(i / l), 0) / c.length; return c.sort((p, q) => Math.hypot((p % l) - x, p / l - y) - Math.hypot((q % l) - x, q / l - y))[0]; };
  const [ida] = alcance(centro('TSpawn'), false), [volta] = alcance(centro('CTSpawn'), true), melhor = [ida.map((q, i) => q & volta[i])];
  const total = cel.filter(Boolean).length; cel.forEach((c, i) => { if (c && !melhor[0][i]) cel[i] = null; });
  // Embaixo só existe com algo em cima: se o de cima caiu, o de baixo vira o chão.
  for (let i = 0; i < G; i++) if (!cel[i] && cel[G + i]) { cel[i] = cel[G + i]; passa[i] = passa[G + i]; cel[G + i] = null; }
  const pts = [], idx = []; cel.forEach((id, i) => { if (!id) return; const x = (i % G) % l, y = Math.floor((i % G) / l), _ = idx.push(i); const s = DESL[andar(i)], wx = x0 + (x + 0.5 - s.dx) / M, wy = y1 - (y + 0.5 - s.dy) / M, z = alt(i); pts.push(wx, wy, z); });
  console.log(`${mapa}: grade ${l}x${h}, ${idx.length} células de chão, ${idx.filter((i) => i >= G).length} delas embaixo de outra (${total - idx.length} soltas descartadas)`);
  // Fora do chão: parede, ou cobertura baixa (tapa o corpo e deixa ver por cima).
  { const tapa = arvore(lerMalha(readFileSync(`${B}${mapa}/${mapa}.mesh`))), z = new Map(idx.map((i, k) => [i, pts[k * 3 + 2]]));
    for (let i = 0; i < l * h; i++) { if (z.has(i) || cob[i]) continue; const x = i % l, y = Math.floor(i / l), v = [1, -1, l, -l].filter((d) => z.has(i + d)); if (!v.length) continue; const b = Math.min(...v.map((d) => z.get(i + d))), s = DESL[Math.max(...v.map((d) => andar(i + d)))], X = x0 + (x + 0.5 - s.dx) / M, Y = y1 - (y + 0.5 - s.dy) / M, R = 0.9 / M, corta = (q) => tapa(X - R, Y, b + q, X + R, Y, b + q) || tapa(X, Y - R, b + q, X, Y + R, b + q); if (corta(28) && !corta(60)) cob[i] = 2; } }
  const baixas = [...cob.keys()].filter((i) => cob[i] === 2);
  const P = new Float32Array(pts), N = process.argv.includes('--rapido') ? 0 : 3, L = Math.ceil(idx.length / 8), bits = new Uint8Array(L * idx.length);
  await Promise.all(Array.from({ length: N }, (_, parte) => new Promise((ok, erro) => { const w = new Worker(new URL(import.meta.url), { workerData: { mapa, pts: P, parte, partes: N } }); w.on('message', (b) => { b.forEach((q, i) => { bits[i] |= q; }); ok(); }); w.on('error', erro); })));
  const caixaDoAnexo = (k, portas, cai) => { const c = idx.filter((i) => andar(i) === k), X = c.map((i) => i % l), Y = c.map((i) => Math.floor(i / l)), a = Math.min(...X) - 3, b = Math.min(...Y) - 3, r = [a, b, Math.max(...X) + 4 - a, Math.max(...Y) + 4 - b], vale = (q) => q.flatMap((_, k) => (k % 2 === 0 && cel[q[k]] && cel[q[k + 1]] ? [q[k], q[k + 1]] : [])); const fora = idx.filter((i) => andar(i) !== k && i % l >= r[0] && i % l < r[0] + r[2] && Math.floor(i / l) >= r[1] && Math.floor(i / l) < r[1] + r[3]); if (fora.length) throw new Error('andares encostados: ' + fora.length); return { ...(DESL[k].nome && { nome: DESL[k].nome }), r, dx: DESL[k].dx, dy: DESL[k].dy, ...(DESL[k].sobe && { sobe: DESL[k].sobe }), portas: vale(portas), cai: vale(cai) }; };
  mkdirSync(`pacote-cs2/${mapa}`, { recursive: true });
  const nomeC = idx.map((i) => areas.get(cel[i]).nome), lista = [...new Set(nomeC)], nc = idx.findIndex((i) => i >= G) < 0 ? idx.length : idx.findIndex((i) => i >= G), zs = idx.map((_, k) => Math.round(P[k * 3 + 2])), ps = idx.map((i) => passa[i]), ns = nomeC.map((n) => lista.indexOf(n));
  writeFileSync(`pacote-cs2/${mapa}/grade.json`, JSON.stringify({ l, h, x0, y1, ...(anexo && { anexo: caixaDoAnexo(1, portas, cai) }), ...(T && { mais: [caixaDoAnexo(2, portas2, cai2)] }), radar: md, idx: idx.slice(0, nc), z: zs.slice(0, nc), passa: ps.slice(0, nc), baixas, nomes: lista, nome: ns.slice(0, nc), ...(nc < idx.length && { baixo: { idx: idx.slice(nc).map((i) => i - G), z: zs.slice(nc), passa: ps.slice(nc), nome: ns.slice(nc) } }) }));
  writeFileSync(`pacote-cs2/${mapa}/visao.bin`, bits);
  console.log(`visão: ${(bits.reduce((s, b) => s + (b.toString(2).match(/1/g)?.length ?? 0), 0) / idx.length ** 2 * 100).toFixed(1)}% dos pares se veem, ${(bits.length / 1e6).toFixed(1)} MB, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
