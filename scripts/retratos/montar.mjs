// Junta as fotos em folhas e grava o índice. Uso: node scripts/retratos/montar.mjs <pasta>
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
const pasta = join(process.argv[2], 'fotos'), POR = 48, COL = 8, L = 224, M = 112, INDICE = 'src/dados/rostos.json';
let total = 0; while (existsSync(join(pasta, `${total}.json`))) total++;
if (!total || total % POR) throw new Error(`Há ${total} fotos seguidas; precisa ser múltiplo de ${POR}.`);
mkdirSync('public/rostos', { recursive: true });
const jeito = []; let kb = 0;
for (let f = 0; f < total / POR; f++) {
  const fotos = [], mascaras = [];
  for (let i = 0; i < POR; i++) {
    const n = f * POR + i, x = i % COL, y = Math.floor(i / COL), info = JSON.parse(readFileSync(join(pasta, `${n}.json`), 'utf8'));
    fotos.push({ input: await sharp(join(pasta, `${n}.png`)).resize(L, L, { kernel: 'lanczos3' }).png().toBuffer(), left: x * L, top: y * L });
    mascaras.push({ input: await sharp(join(pasta, `${n}-m.png`)).resize(M, M).flatten({ background: '#000' }).png().toBuffer(), left: x * M, top: y * M });
    // Cor da testa, para o boneco do mapa ter a mesma pele da foto.
    const { data } = await sharp(join(pasta, `${n}.png`)).extract({ left: 236, top: 168, width: 40, height: 14 }).resize(1, 1).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    jeito.push(['#' + [...data].slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join(''), info.cor, info.cabelo === 'raspado' ? 4 : /long|pony|bob/.test(info.cabelo) ? 3 : 0]);
  }
  const linhas = POR / COL, base = (l) => sharp({ create: { width: COL * l, height: linhas * l, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } });
  await sharp(await base(L).composite(fotos).png().toBuffer()).webp({ quality: 80, alphaQuality: 85, effort: 6 }).toFile(`public/rostos/${f}.webp`);
  // A camisa vira transparência: o jogo só precisa saber onde pintar.
  const cinza = await sharp(await base(M).composite(mascaras).png().toBuffer()).flatten({ background: '#000' }).extractChannel(0).raw().toBuffer();
  await sharp({ create: { width: COL * M, height: linhas * M, channels: 3, background: '#fff' } }).joinChannel(cinza, { raw: { width: COL * M, height: linhas * M, channels: 1 } }).webp({ quality: 1, alphaQuality: 70, effort: 6 }).toFile(`public/rostos/${f}m.webp`);
  kb += (statSync(`public/rostos/${f}.webp`).size + statSync(`public/rostos/${f}m.webp`).size) / 1024;
}
// Quem já tem foto fica com ela para sempre; jogador novo pega a próxima livre, e as últimas 96 ficam para quem surge na carreira.
const antes = existsSync(INDICE) ? JSON.parse(readFileSync(INDICE, 'utf8')).fixos : [], ids = JSON.parse(readFileSync('public/data/atual.json', 'utf8')).times.flatMap((t) => t.jogadores.map((j) => j.id));
const fixos = [...antes, ...ids.filter((i) => !antes.includes(i))].slice(0, total - 96);
writeFileSync(INDICE, JSON.stringify({ total, fixos, jeito }) + '\n');
console.log(`${total} fotos, ${fixos.length} com dono, ${Math.round(kb)} KB em public/rostos`);
