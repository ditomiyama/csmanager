import { strFromU8, unzipSync } from 'fflate';
import type { Credito, Reais } from './reais';
import { anexosDe, Mapa, type MapaJson } from '../motor/mapa';

/** Formato do pacote com os mapas do CS2. Fica só no aparelho: nunca no repositório nem no site. */
export const VERSAO_PACOTE = 1;
export interface MapaDoPacote { json: MapaJson; radar: Uint8Array; /** Pacotes antigos não têm. */ cenario?: Uint8Array }
export interface PacoteCS2 { versao: number; criado: string; mapas: MapaDoPacote[]; /** Nomes, logos e fotos reais. Pacotes antigos não têm. */ reais?: Reais; /** Sons do CS2 em WAV. Pacotes antigos não têm. */ sons?: Record<string, Uint8Array> }
/** Erro que o jogador entende; a tela mostra a mensagem como está. */
export class ErroPacote extends Error {}
const LIMITE = 150e6;

function conferirMapa(id: string, j: MapaJson, visao: Uint8Array): void {
  const r = j.real, n = r?.idx?.length ?? 0, total = j.largura * j.altura, ruim = (o: string) => new ErroPacote(`O mapa ${id} do pacote está com defeito (${o}). Gere o pacote de novo.`);
  if (j.id !== id || !r || !n || typeof j.nome !== 'string') throw ruim('dados faltando');
  if (!(total > 0 && total < 1e6) || r.idx.some((i) => !(i >= 0 && i < total)) || [r.z, r.passa, r.nome].some((l) => l?.length !== n) || !Array.isArray(r.nomes) || !Array.isArray(r.baixas)) throw ruim('grade incompleta');
  const b = r.baixo, t = n + (b?.idx?.length ?? 0);
  if (b && (!Array.isArray(b.idx) || b.idx.some((i) => !r.idx.includes(i)) || [b.z, b.passa, b.nome].some((l) => l?.length !== b.idx.length))) throw ruim('andar de baixo incompleto');
  if (r.mais !== undefined && !Array.isArray(r.mais)) throw ruim('andar à parte incompleto');
  for (const an of anexosDe(j)) if (!Array.isArray(an.r) || an.r.length !== 4 || ![an.dx, an.dy, ...an.r].every(Number.isInteger) || !Array.isArray(an.portas) || !an.portas.length || an.portas.length % 2 || [...an.portas, ...(an.cai ?? [])].some((i) => !r.idx.includes(i))) throw ruim('andar à parte incompleto');
  if (visao.length !== Math.ceil(t / 8) * t) throw ruim('visão incompleta');
  if (!j.spawns || !j.bombs || !j.defesa || !j.ataque || !r.radar) throw ruim('posições faltando');
  const m = new Mapa({ ...j, real: { ...r, visao } }), livre = (p: readonly number[]) => m.livre(p[0]!, p[1]!);
  if (j.spawns.TR.length < 5 || j.spawns.CT.length < 5 || ![...j.spawns.TR, ...j.spawns.CT, j.bombs.A.centro, j.bombs.B.centro].every(livre)) throw ruim('nascimentos ou bombs fora do chão');
}

/** Cada logo ou foto é uma imagem WebP solta; só entra a que tem o começo certo. */
const ehWebp = (b: Uint8Array | undefined): b is Uint8Array => !!b && b.length > 20 && strFromU8(b.subarray(0, 4)) === 'RIFF' && strFromU8(b.subarray(8, 12)) === 'WEBP';
function lerReais(a: Record<string, Uint8Array>, j: { times?: unknown; jogadores?: unknown; creditos?: unknown }): Reais {
  const nomes = (o: unknown) => { if (!o || typeof o !== 'object' || Object.values(o).some((n) => typeof n !== 'string' || !n || n.length > 40)) throw new ErroPacote('A lista de nomes do pacote está com defeito. Gere o pacote de novo.'); return o as Record<string, string>; };
  const imagens = (p: string) => Object.fromEntries(Object.entries(a).filter(([n, b]) => n.startsWith(`reais/${p}/`) && n.endsWith('.webp') && ehWebp(b)).map(([n, b]) => [n.slice(p.length + 7, -5), b]));
  return { times: nomes(j.times), jogadores: nomes(j.jogadores), logos: imagens('logos'), fotos: imagens('fotos'), creditos: (j.creditos ?? {}) as Record<string, Credito> };
}

function lerSons(a: Record<string, Uint8Array>): Record<string, Uint8Array> | undefined {
  const s = Object.entries(a).filter(([n, b]) => /^sons\/[a-z0-9-]+\.wav$/.test(n) && b.length > 44 && strFromU8(b.subarray(0, 4)) === 'RIFF' && strFromU8(b.subarray(8, 12)) === 'WAVE');
  return s.length ? Object.fromEntries(s.map(([n, b]) => [n.slice(5, -4), b])) : undefined;
}

/** Abre e confere o zip inteiro antes de aceitar qualquer parte dele. */
export function abrirPacote(zip: Uint8Array): PacoteCS2 {
  if (zip.length > LIMITE) throw new ErroPacote('Arquivo grande demais para ser o pacote do CS2.');
  let a: Record<string, Uint8Array>, soma = 0;
  try { a = unzipSync(zip, { filter: (f) => (soma += f.originalSize) < LIMITE }); } catch { throw new ErroPacote('Este arquivo não é um zip válido. Escolha o pacote-cs2.zip.'); }
  const json = <T>(n: string): T => { try { return JSON.parse(strFromU8(a[n]!)) as T; } catch { throw new ErroPacote(a[n] ? `O arquivo ${n} do pacote está corrompido.` : 'Este zip não é o pacote do CS2: falta o arquivo pacote.json.'); } };
  const info = json<{ jogo?: string; versao?: number; criado?: string; mapas?: string[] }>('pacote.json');
  if (info.jogo !== 'csmanager-cs2') throw new ErroPacote('Este zip não é o pacote do CS2 para o CS Manager.');
  if (typeof info.versao !== 'number' || info.versao > VERSAO_PACOTE) throw new ErroPacote('Este pacote é de uma versão mais nova do jogo. Atualize o jogo e tente de novo.');
  if (info.versao < VERSAO_PACOTE) throw new ErroPacote('Este pacote é antigo. Gere um novo e importe de novo.');
  if (!Array.isArray(info.mapas) || !info.mapas.length) throw new ErroPacote('O pacote não tem nenhum mapa.');
  const mapas = info.mapas.map((id) => {
    const visao = a[`${id}/visao.bin`], radar = a[`${id}/radar.webp`];
    if (!a[`${id}/mapa.json`] || !visao || !radar) throw new ErroPacote(`O pacote está incompleto: faltam arquivos do mapa ${id}.`);
    const j = json<MapaJson>(`${id}/mapa.json`);
    conferirMapa(id, j, visao);
    // O cenário 3D só vale com a imagem e as medidas dela; sem um dos dois, o jogo mostra o radar.
    const { cenario: medidas, ...real } = j.real!, cenario = a[`${id}/cenario.webp`], ok = cenario && medidas && [medidas.x, medidas.y, medidas.l, medidas.a, medidas.k, medidas.h0].every(Number.isFinite) && medidas.l > 0 && medidas.a > 0;
    return { json: { ...j, real: { ...real, visao, ...(ok ? { cenario: medidas } : {}) } }, radar, ...(ok ? { cenario } : {}) };
  });
  const sons = lerSons(a);
  return { ...(sons && { sons }), versao: info.versao, criado: String(info.criado ?? ''), mapas, ...(a['reais.json'] && { reais: lerReais(a, json('reais.json')) }) };
}
