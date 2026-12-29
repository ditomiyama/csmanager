// Gera os ícones do app a partir de um desenho próprio. Uso: npm run icones
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';

const desenho = (raio, escala) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" rx="${raio}" fill="#10151c"/>
<g transform="translate(256 256) scale(${escala}) translate(-256 -256)" fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M70 150h130v90h90V90" stroke="#5cb3ff" stroke-width="34"/>
<path d="M95 425C120 300 330 370 372 236" stroke="#f2b134" stroke-width="30" stroke-dasharray="52 50"/>
<circle cx="385" cy="165" r="56" fill="#f2b134"/>
</g></svg>`;

await mkdir('public/icones', { recursive: true });
await writeFile('public/icones/icone.svg', desenho(96, 1));
const png = (svg, t, nome) => sharp(Buffer.from(svg)).resize(t, t).png().toFile(`public/icones/${nome}`);
await Promise.all([
  png(desenho(96, 1), 192, 'icone-192.png'),
  png(desenho(96, 1), 512, 'icone-512.png'),
  png(desenho(0, 0.72), 512, 'icone-maskable-512.png'),
  png(desenho(0, 0.85), 180, 'apple-touch-icon.png'),
]);
