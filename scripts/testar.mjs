// No Windows, abrir a pasta com "c:" minúsculo faz o Vitest carregar duas cópias
// de si mesmo e nenhum teste é encontrado. Aqui a letra da unidade é normalizada.
import { spawnSync } from 'node:child_process';
const cwd = process.cwd().replace(/^[a-z]:/, (u) => u.toUpperCase());
const r = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', ...process.argv.slice(2)], { cwd, stdio: 'inherit' });
process.exit(r.status ?? 1);
