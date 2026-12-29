// Roda um script TypeScript do projeto no Node, usando o Vite que já está instalado.
import { runnerImport } from 'vite';
const [arq, ...resto] = process.argv.slice(2);
process.argv = [process.argv[0], arq, ...resto];
await runnerImport(`./${arq}`, { configFile: false, logLevel: 'error' });
