// Baixa as fotos livres (Wikimedia Commons) e as logos dos times para pacote-cs2/baixado/, fora do git.
// Uso: node scripts/reais/baixar.mjs   (pula o que já foi baixado e respeita o limite do site)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const D = 'pacote-cs2/baixado', H = { headers: { 'user-agent': 'coletor-de-imagens/1.0 (uso particular)' } }, esp = (ms) => new Promise((s) => setTimeout(s, ms));
const { fotos, logos, repositorioLogos } = JSON.parse(readFileSync('scripts/reais/fontes.json', 'utf8'));
for (const p of ['fotos', 'logos', 'fotos-minhas']) mkdirSync(`${D}/${p}`, { recursive: true });
async function pedir(u) {
  for (let k = 0; k < 4; k++) {
    const r = await fetch(u, H);
    if (r.status !== 429) { if (!r.ok) throw new Error(`${r.status} em ${u}`); return r; }
    await esp((Number(r.headers.get('retry-after')) || 30) * 1000 + 1000);
  }
  throw new Error('limite do site; rode de novo mais tarde');
}
async function pegarFotos() {
  const nomes = Object.values(fotos), info = new Map();
  for (let i = 0; i < nomes.length; i += 40) {
    const j = await (await pedir('https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', titles: nomes.slice(i, i + 40).map((n) => `File:${n}`).join('|'), prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: '960', iiextmetadatafilter: 'LicenseShortName|Artist' }))).json();
    for (const p of Object.values(j.query.pages)) if (p.imageinfo) info.set(p.title.slice(5), p.imageinfo[0]);
  }
  const creditos = {};
  for (const [id, nome] of Object.entries(fotos)) {
    const f = info.get(nome); if (!f) { console.log(`foto de ${id} não achada: ${nome}`); continue; }
    creditos[id] = { autor: (f.extmetadata.Artist?.value ?? '').replace(/<[^>]*>/g, '').trim(), licenca: f.extmetadata.LicenseShortName?.value ?? '', pagina: f.descriptionurl };
    if (existsSync(`${D}/fotos/${id}`)) continue;
    writeFileSync(`${D}/fotos/${id}`, new Uint8Array(await (await pedir(f.thumburl)).arrayBuffer())); await esp(1000);
  }
  writeFileSync(`${D}/fotos/creditos.json`, JSON.stringify(creditos, null, 1));
  console.log(`${Object.keys(creditos).length} fotos`);
}
async function pegarLogos() {
  for (const [id, arq] of Object.entries(logos)) {
    if (existsSync(`${D}/logos/${id}`)) continue;
    writeFileSync(`${D}/logos/${id}`, new Uint8Array(await (await pedir(`https://raw.githubusercontent.com/${repositorioLogos}/${arq}`)).arrayBuffer())); await esp(200);
  }
  console.log(`${Object.keys(logos).length} logos`);
}
await Promise.all([pegarFotos(), pegarLogos()]);
