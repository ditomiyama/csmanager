import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Bomb } from '../motor/mapa';
import type { Combatente, Lado, Plano, TaticaCT, TaticaTR } from '../motor/tipos';
import { carregarFundo } from '../render/cena';
import { desenharPrancha, planejar, proporcao, SEM_BOMB } from '../render/quadro-tatico';
import { imagemDe, malhaDe, mapaDe } from './mapas';

/** A tática escolhida desenhada no mapa, com o seu time. */
export function QuadroTatico({ mapa, lado, time, plano, cor, nome, texto }: { mapa: string; lado: Lado; time: Combatente[]; plano: Plano<TaticaTR | TaticaCT>; cor: string; nome: string; texto: string }) {
  const tela = useRef<HTMLCanvasElement>(null), j = mapaDe(mapa), fundo = useMemo(() => carregarFundo(j, imagemDe(mapa)), [j]);
  const [bomb, setBomb] = useState<Bomb>('A'), livre = lado === 'TR' && !plano.desenho && SEM_BOMB.includes(plano.tatica);
  const chave = `${plano.tatica}${plano.desenho ? JSON.stringify(plano.desenho) : ''}${plano.utilitario}${bomb}${time.map((c) => c.id + c.funcao + c.arma + c.granadas.join()).join()}`;
  const pl = useMemo(() => planejar(malhaDe(j), lado, time, plano, bomb), [j, chave]);
  useEffect(() => {
    let vivo = true;
    const pintar = () => {
      const cv = tela.current; if (!vivo || !cv?.clientWidth || !cv.clientHeight) return;
      const dpr = Math.min(2, devicePixelRatio || 1), l = cv.clientWidth, a = cv.clientHeight; cv.width = Math.round(l * dpr); cv.height = Math.round(a * dpr);
      const g = cv.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0); desenharPrancha(g, l, a, fundo, pl, lado, time, cor);
    };
    pintar(); fundo.img.addEventListener('load', pintar); void document.fonts?.ready.then(pintar);
    const o = new ResizeObserver(pintar); o.observe(tela.current!);
    return () => { vivo = false; o.disconnect(); fundo.img.removeEventListener('load', pintar); };
  }, [fundo, pl, cor]);
  return (
    <figure class={`prancha ${lado}`}>
      <canvas ref={tela} style={{ '--prop': String(proporcao(fundo)) }} role="img" aria-label={`${nome} desenhada no mapa ${j.nome}`} />
      <figcaption><b>{nome}</b><span>{texto}</span>
        {livre && <small>O bomb sai no round. Exemplo no {bomb}. <button class="leve" onClick={() => setBomb(bomb === 'A' ? 'B' : 'A')}>Ver no {bomb === 'A' ? 'B' : 'A'}</button></small>}
        {lado === 'CT' && !plano.desenho && <small>Exemplo de posições: elas variam a cada round.</small>}
      </figcaption>
    </figure>
  );
}
