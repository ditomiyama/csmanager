// Junta o que o estúdio usa do MakeHuman (CC0) em <pasta>/estudio. Uso: node scripts/retratos/preparar.mjs <pasta>  (ver LEIAME.md)
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const raiz = process.argv[2]; if (!raiz) throw new Error('Diga a pasta com base.obj, pacote/ e repo/.');
const sai = join(raiz, 'estudio'), pac = join(raiz, 'pacote'), alvos = join(raiz, 'repo/makehuman/data/targets'); mkdirSync(sai, { recursive: true });
const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const linhas = (f) => readFileSync(f, 'utf8').split(/\r?\n/);
function obj(f, fica = () => true) {
  const v = [], t = [], faces = []; let g = '';
  for (const l of linhas(f)) {
    const p = l.trim().split(/\s+/);
    if (p[0] === 'v') v.push(+p[1], +p[2], +p[3]); else if (p[0] === 'vt') t.push(+p[1], +p[2]); else if (p[0] === 'g') g = p[1] ?? '';
    else if (p[0] === 'f') { const c = p.slice(1).map((x) => x.split('/').map((n) => n - 1)); if (fica(g, c, v)) for (let i = 1; i < c.length - 1; i++) for (const q of [c[0], c[i], c[i + 1]]) faces.push(q[0], q[1] || 0); }
  }
  return { v: Float32Array.from(v), t: Float32Array.from(t), f: Uint32Array.from(faces) };
}
/** Só a cabeça, o pescoço e os ombros do corpo. */
const base = obj(join(raiz, 'base.obj'), (g, c, v) => g === 'body' && c.every((q) => v[q[0] * 3 + 1] > 3.6 && Math.abs(v[q[0] * 3]) < 3.2));
function roupa(pasta, nome) {
  const o = obj(join(pasta, `${nome}.obj`)), ref = {}, ix = [], w = []; let dentro = false;
  for (const l of linhas(join(pasta, `${nome}.mhclo`))) {
    const p = l.trim().split(/\s+/);
    if (/^[xyz]_scale$/.test(p[0])) ref[p[0][0]] = [+p[1], +p[2], +p[3]];
    else if (p[0] === 'verts') dentro = true;
    else if (dentro && /^\d+$/.test(p[0])) { if (p.length === 1) { ix.push(+p[0], 0, 0); w.push(1, 0, 0, 0, 0, 0); } else { ix.push(+p[0], +p[1], +p[2]); w.push(...p.slice(3, 9).map(Number)); } } else if (/^delete/.test(p[0])) dentro = false;
  }
  return { t: b64(o.t), f: b64(o.f), ix: b64(Uint32Array.from(ix)), w: b64(Float32Array.from(w)), ref };
}
const pecas = {};
const textura = async (de, nome, lado = 1024) => { await sharp(de).resize(lado, lado, { fit: 'fill', withoutEnlargement: true }).png().toFile(join(sai, `${nome}.png`)); };
const png = (d, re = /\.png$/) => join(d, readdirSync(d).find((f) => re.test(f)));
for (const n of ['afro01', 'bob01', 'long01', 'ponytail01', 'short01', 'short02', 'short03', 'short04']) { const d = join(pac, 'hair', n); pecas[n] = roupa(d, n); await textura(png(d, /diffuse\.png$/), n); }
for (const n of readdirSync(join(pac, 'eyebrows'))) { const d = join(pac, 'eyebrows', n); pecas[n] = roupa(d, n); await textura(png(d), n, 512); }
for (const n of ['eyelashes01']) { const d = join(pac, 'eyelashes', n); pecas[n] = roupa(d, n); await textura(png(d), n, 512); }
pecas.olhos = roupa(join(pac, 'eyes/high-poly'), 'high-poly');
for (const f of readdirSync(join(pac, 'eyes/materials')).filter((x) => x.endsWith('.png'))) await textura(join(pac, 'eyes/materials', f), f.replace('.png', ''), 512);
{ const n = 'male_casualsuit06', d = join(pac, 'clothes', n); pecas.camisa = roupa(d, n); for (const k of ['diffuse', 'normal', 'ao']) await textura(join(d, `${n}_${k}.png`), `camisa_${k}`); }
for (const n of readdirSync(join(pac, 'skins'))) await textura(png(join(pac, 'skins', n)), `pele_${n}`, 2048);
const t = {};
const ler = (chave, f) => { const ix = [], d = []; for (const l of linhas(f)) { if (!l || l[0] === '#') continue; const p = l.trim().split(/\s+/); if (p.length === 4) { ix.push(+p[0]); d.push(+p[1], +p[2], +p[3]); } } t[chave] = [b64(Uint32Array.from(ix)), b64(Float32Array.from(d))]; };
for (const c of ['asym', 'cheek', 'chin', 'ears', 'eyebrows', 'eyes', 'forehead', 'head', 'mouth', 'neck', 'nose']) for (const f of readdirSync(join(alvos, c))) if (f.endsWith('.target') && !/breast|trunk/.test(f)) ler(f.replace('.target', ''), join(alvos, c, f));
for (const r of ['african', 'asian', 'caucasian']) ler(r, join(alvos, `macrodetails/${r}-male-young.target`));
for (const m of ['average', 'max', 'min']) ler(`peso-${m}`, join(alvos, `macrodetails/universal-male-young-averagemuscle-${m}weight.target`));
writeFileSync(join(sai, 'dados.json'), JSON.stringify({ base: { v: b64(base.v), t: b64(base.t), f: b64(base.f) }, pecas, alvos: t }));
console.log(`${Object.keys(pecas).length} peças, ${Object.keys(t).length} ajustes de rosto`);
