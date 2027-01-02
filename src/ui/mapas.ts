import miragem from '../../mapas/miragem.json';
import { abrirPacote, type PacoteCS2 } from '../dados/pacote';
import { usarReais, type NomesReais } from '../dados/reais';
import { guardarNomesAntigos, guardarPacote, lerNomesAntigos, lerPacote } from '../dados/save';
import { usarSons } from '../som/som';
import { Mapa, type MapaJson } from '../motor/mapa';
import type { Serie } from '../carreira/tipos';
import { proximoDoVeto } from '../carreira/veto';

const PROPRIO = 'miragem', proprio = miragem as unknown as MapaJson;
const doPacote = new Map<string, { json: MapaJson; url: string }>();
let atual: PacoteCS2 | null = null, antigos: NomesReais | null = null;

function usar(p: PacoteCS2 | null): void {
  for (const m of doPacote.values()) URL.revokeObjectURL(m.url);
  pequenas.clear();
  doPacote.clear(); atual = p; usarReais(p?.reais ?? null, antigos); usarSons(p?.sons ?? null);
  for (const m of p?.mapas ?? []) doPacote.set(m.json.id, { json: m.json, url: URL.createObjectURL(new Blob([(m.cenario ?? m.radar) as Uint8Array<ArrayBuffer>], { type: 'image/webp' })) });
}
/** Lê o pacote guardado no aparelho. Sem ele, o jogo usa o mapa próprio. */
export async function carregarMapas(): Promise<void> {
  try {
    antigos = await lerNomesAntigos();
    let p = await lerPacote();
    // No desenvolvimento, lê direto da pasta do projeto.
    if (!p && import.meta.env.DEV) { const r = await fetch('/pacote-cs2.zip'); if (r.ok && r.headers.get('content-type')?.includes('zip')) p = abrirPacote(new Uint8Array(await r.arrayBuffer())); }
    usar(p);
  } catch { usar(null); }
}
/** Confere, guarda e passa a usar. Erros de conteúdo vêm como ErroPacote; se falhar, o pacote anterior continua valendo. */
export async function importarPacote(arquivo: File): Promise<void> {
  const p = abrirPacote(new Uint8Array(await arquivo.arrayBuffer()));
  await esquecer(atual);
  await guardarPacote(p);
  usar(p);
  // Pede para o navegador não apagar quando faltar espaço.
  await navigator.storage?.persist?.().catch(() => false);
}
/** Guarda os nomes do pacote que sai: os saves ainda podem ter algum deles. */
async function esquecer(p: PacoteCS2 | null): Promise<void> { if (p?.reais) { antigos = { times: p.reais.times, jogadores: p.reais.jogadores }; await guardarNomesAntigos(antigos); } }
export async function removerPacote(): Promise<void> { await esquecer(atual); await guardarPacote(null); usar(null); }
export const pacoteAtual = () => atual;
export const nomesDoPacote = () => [...doPacote.values()].map((m) => m.json.nome);
/** O pacote guardado foi feito antes do cenário 3D? */
export const semCenario = () => !!atual?.mapas.some((m) => !m.cenario);
export const mapaDaVez = (): string => doPacote.keys().next().value ?? PROPRIO;
/** Mapas em que dá para jogar neste aparelho. */
export const mapasParaJogar = (): { id: string; nome: string }[] => (doPacote.size ? [...doPacote.values()].map((m) => m.json) : [proprio]).map((j) => ({ id: j.id, nome: j.nome }));
/** O que o veto decidiu. Sem veto (um mapa só, ou série de antes dele existir), os mapas se alternam. */
export function mapaDaSerie(s: Serie): string {
  const v = proximoDoVeto(s); if (v) return mapaDe(v.mapa).id;
  const m = mapasParaJogar(); let h = 0; for (const c of s.evento + s.rival) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return m[(h + s.placares.length) % m.length]!.id;
}
/** Partida salva num mapa cujo pacote foi removido continua no mapa próprio. */
export const mapaDe = (id: string): MapaJson => doPacote.get(id)?.json ?? proprio;
export const imagemDe = (id: string): string => doPacote.get(id)?.url ?? `${import.meta.env.BASE_URL}mapas/${PROPRIO}.webp`;
const pequenas = new Map<string, string>();
/** Foto pequena do mapa, feita uma vez. Vazio se o aparelho não conseguir. */
export async function miniaturaDe(id: string): Promise<string> {
  const url = imagemDe(id), pronta = pequenas.get(url); if (pronta) return pronta;
  try {
    const b = await createImageBitmap(await (await fetch(url)).blob(), { resizeWidth: 480, resizeQuality: 'medium' }), t = document.createElement('canvas');
    t.width = b.width; t.height = b.height; t.getContext('2d')!.drawImage(b, 0, 0); b.close();
    const s = t.toDataURL('image/webp', 0.8); pequenas.set(url, s); return s;
  } catch { return ''; }
}
const malhas = new WeakMap<MapaJson, Mapa>();
/** Grade pronta para traçar caminhos, feita uma vez por mapa. */
export function malhaDe(j: MapaJson): Mapa { let m = malhas.get(j); if (!m) malhas.set(j, m = new Mapa(j)); return m; }
