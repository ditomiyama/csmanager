import { strToU8 } from 'fflate';
import { afterEach, describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { criarCarreira } from '../src/carreira/mundo';
import type { Atual } from '../src/dados/formato';
import { abrirPacote } from '../src/dados/pacote';
import { fotoReal, logoReal, nomearAtual, nomearCarreira, trocarNomes, usarReais, type Reais } from '../src/dados/reais';
import { mapaInventado, zipDe } from './mapa-real';

const atual = JSON.parse(readFileSync('public/data/atual.json', 'utf8')) as Atual;
const webp = Uint8Array.from(atob('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA'), (c) => c.charCodeAt(0));
const nomes = { times: { furia: 'FURIA', g2: 'G2' }, jogadores: { fallen: 'FalleN', donk: 'donk', '910': '910' } };
const reais: Reais = { ...nomes, logos: { furia: webp }, fotos: { fallen: webp }, creditos: {} };
afterEach(() => usarReais(null));

describe('nomes, logos e fotos do pacote', () => {
  test('o pacote com nomes abre; sem eles, continua valendo; imagem falsa não entra', () => {
    const j = mapaInventado();
    expect(abrirPacote(zipDe(j)).reais).toBeUndefined();
    const p = abrirPacote(zipDe(j, {}, '', { 'reais.json': strToU8(JSON.stringify(nomes)), 'reais/logos/furia.webp': webp, 'reais/fotos/donk.webp': strToU8('isto não é uma imagem de verdade') }));
    expect(p.reais!.times.furia).toBe('FURIA');
    expect([Object.keys(p.reais!.logos), Object.keys(p.reais!.fotos)]).toEqual([['furia'], []]);
  });
  test('lista de nomes estragada é recusada', () => {
    expect(() => abrirPacote(zipDe(mapaInventado(), {}, '', { 'reais.json': strToU8('{"times":{"furia":3}}') }))).toThrow('lista de nomes');
  });
  test('sem pacote nada muda; com pacote, os times do dia trocam de nome e quem falta fica como estava', () => {
    expect(nomearAtual(atual)).toBe(atual);
    usarReais(reais);
    const t = nomearAtual(atual).times, f = t.find((x) => x.id === 'furia')!;
    expect(f.nome).toBe('FURIA');
    expect(f.jogadores.find((x) => x.id === 'fallen')!.nick).toBe('FalleN');
    expect(t.find((x) => x.id === 'mouz')!.nome).toBe('Moux');
    expect([logoReal('furia'), fotoReal('fallen')].every(Boolean)).toBe(true);
    expect(logoReal('mouz')).toBeUndefined();
  });
  test('carreira já começada ganha os nomes, inclusive nas notícias, e volta ao que era sem o pacote', () => {
    const c = criarCarreira(atual, 'furia', 'vivo', 7, '2026-12-29');
    c.noticias.push({ temporada: 1, semana: 1, tipo: 'mercado', texto: 'Furya contrata donkk por $9.100. Furyaz não muda.' });
    c.recordes.maiorVenda = { nick: 'FallyN', valor: 5 };
    usarReais(reais);
    const r = nomearCarreira(c);
    expect(r.clubes.furia!.nome).toBe('FURIA');
    expect(r.pessoas['910']!.nick).toBe('910');
    expect(r.noticias.at(-1)!.texto).toBe('FURIA contrata donk por $9.100. Furyaz não muda.');
    expect(r.recordes.maiorVenda!.nick).toBe('FalleN');
    usarReais(null, nomes);
    expect(nomearCarreira(r)).toEqual(c);
  });
  test('número solto numa notícia não vira jogador, nem o contrário', () => {
    usarReais(reais);
    expect(trocarNomes('Multa de 9100 paga')).toBe('Multa de 9100 paga');
  });
  test('time criado por quem joga guarda o nome escolhido', () => {
    const c = criarCarreira(atual, { nome: 'Meu Time', cores: ['#fff', '#000'] } as never, 'vivo', 7, '2026-12-29');
    usarReais(reais);
    expect(nomearCarreira(c).clubes[c.meu]!.nome).toBe('Meu Time');
  });
});
