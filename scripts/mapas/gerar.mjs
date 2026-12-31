// Faz o pacote inteiro. Uso: node scripts/mapas/gerar.mjs [de_mirage]
// Os dados do CS2 precisam estar em pacote-cs2/baixado/ (ver LEIAME.md desta pasta).
import { execFileSync } from 'node:child_process';
const mapa = process.argv[2] ?? 'de_mirage', rodar = (...a) => execFileSync(process.execPath, a, { stdio: 'inherit' });
rodar('scripts/mapas/grade.mjs', mapa); if (mapa === 'de_nuke') rodar('scripts/mapas/juntar-radar.mjs', mapa); // o andar de baixo fica ao lado
rodar('scripts/mapas/montar.mjs', mapa);
rodar('scripts/cenario/assar-real.mjs', mapa); rodar('scripts/mapas/montar.mjs', mapa); // o cenário usa os bombs do mapa.json, e o mapa.json guarda as medidas do cenário
rodar('scripts/rodar.mjs', 'scripts/conferir-mapa.ts', mapa); rodar('scripts/mapas/ver.mjs', mapa); rodar('scripts/mapas/empacotar.mjs');
