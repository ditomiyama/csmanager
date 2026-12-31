import miragem from '../../mapas/miragem.json';
import { abrirPacote, type PacoteCS2 } from '../dados/pacote';
import { guardarPacote, lerPacote } from '../dados/save';
import { Mapa, type MapaJson } from '../motor/mapa';

const PROPRIO = 'miragem', proprio = miragem as unknown as MapaJson;
const doPacote = new Map<string, { json: MapaJson; url: string }>();
let atual: PacoteCS2 | null = null;

function usar(p: PacoteCS2 | null): void {
  for (const m of doPacote.values()) URL.revokeObjectURL(m.url);
  doPacote.clear(); atual = p;
  for (const m of p?.mapas ?? []) doPacote.set(m.json.id, { json: m.json, url: URL.createObjectURL(new Blob([(m.cenario ?? m.radar) as Uint8Array<ArrayBuffer>], { type: 'image/webp' })) });
}
/** Lê o pacote guardado no aparelho. Sem ele, o jogo usa o mapa próprio. */
export async function carregarMapas(): Promise<void> {
  try {
    let p = await lerPacote();
    // No desenvolvimento, lê direto da pasta do projeto.
    if (!p && import.meta.env.DEV) { const r = await fetch('/pacote-cs2.zip'); if (r.ok && r.headers.get('content-type')?.includes('zip')) p = abrirPacote(new Uint8Array(await r.arrayBuffer())); }
    usar(p);
  } catch { usar(null); }
}
/** Confere, guarda e passa a usar. Erros de conteúdo vêm como ErroPacote; se falhar, o pacote anterior continua valendo. */
export async function importarPacote(arquivo: File): Promise<void> {
  const p = abrirPacote(new Uint8Array(await arquivo.arrayBuffer()));
  await guardarPacote(p);
  usar(p);
  // Pede para o navegador não apagar quando faltar espaço.
  await navigator.storage?.persist?.().catch(() => false);
}
export async function removerPacote(): Promise<void> { await guardarPacote(null); usar(null); }
export const pacoteAtual = () => atual;
export const nomesDoPacote = () => [...doPacote.values()].map((m) => m.json.nome);
/** O pacote guardado foi feito antes do cenário 3D? */
export const semCenario = () => !!atual?.mapas.some((m) => !m.cenario);
export const mapaDaVez = (): string => doPacote.keys().next().value ?? PROPRIO;
/** Mapas em que dá para jogar neste aparelho. */
export const mapasParaJogar = (): { id: string; nome: string }[] => (doPacote.size ? [...doPacote.values()].map((m) => m.json) : [proprio]).map((j) => ({ id: j.id, nome: j.nome }));
/** Na carreira ninguém veta: os mapas da série se alternam, a partir de um que depende do confronto. */
export function mapaDaSerie(s: { evento: string; rival: string; placares: unknown[] }): string {
  const m = mapasParaJogar(); let h = 0; for (const c of s.evento + s.rival) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return m[(h + s.placares.length) % m.length]!.id;
}
/** Partida salva num mapa cujo pacote foi removido continua no mapa próprio. */
export const mapaDe = (id: string): MapaJson => doPacote.get(id)?.json ?? proprio;
export const imagemDe = (id: string): string => doPacote.get(id)?.url ?? `${import.meta.env.BASE_URL}mapas/${PROPRIO}.webp`;
const malhas = new WeakMap<MapaJson, Mapa>();
/** Grade pronta para traçar caminhos, feita uma vez por mapa. */
export function malhaDe(j: MapaJson): Mapa { let m = malhas.get(j); if (!m) malhas.set(j, m = new Mapa(j)); return m; }
