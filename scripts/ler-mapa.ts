import { existsSync, readFileSync } from 'node:fs';
import type { MapaJson } from '../src/motor/mapa';
/** Mapa do repositório (mapas/) ou, se for do CS2, da pasta local pacote-cs2/. */
export function lerMapa(nome: string): MapaJson {
  const p = `pacote-cs2/${nome}/`;
  if (!existsSync(p + 'mapa.json')) return JSON.parse(readFileSync(nome.endsWith('.json') ? nome : `mapas/${nome}.json`, 'utf8')) as MapaJson;
  const j = JSON.parse(readFileSync(p + 'mapa.json', 'utf8')) as MapaJson;
  j.real!.visao = new Uint8Array(readFileSync(p + 'visao.bin'));
  return j;
}
