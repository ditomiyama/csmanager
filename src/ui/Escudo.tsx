import { hash } from '../dados/formato';
import { logoReal } from '../dados/reais';

const FORMAS = ['M8 6h48v30c0 14-12 20-24 24C20 56 8 50 8 36z', 'M32 4l26 10v22c0 12-12 20-26 24C18 56 6 48 6 36V14z', 'M10 6h44l6 20-28 34L4 26z', 'M32 4a28 28 0 1 1 0 56a28 28 0 1 1 0-56z', 'M18 4h28l14 14v28L46 60H18L4 46V18z'];
const DESENHOS = ['M-4 40L68 12v14L-4 54z', 'M32 0h34v64H32z', 'M0 0h64v22H0z', 'M0 64L64 0v64z', 'M24 0h16v64H24z', 'M0 26l32 16 32-16v14L32 56 0 40z'];
/** Escudo próprio, gerado pelo nome do jogo. A logo real só aparece se vier no pacote importado. */
export function Escudo({ id, nome, cores, t = 48 }: { id: string; nome: string; cores: [string, string]; t?: number }) {
  const logo = logoReal(id);
  if (logo) return <img class="escudo logo" src={logo} width={t} height={t} alt="" />;
  const h = hash(id + 'escudo'), letras = nome.replace(/^The /i, '').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase(), f = FORMAS[h % FORMAS.length]!;
  return (
    <svg width={t} height={t} viewBox="0 0 64 64" aria-hidden="true" class="escudo">
      <clipPath id={`e-${id}-${t}`}><path d={f} /></clipPath>
      <path d={f} fill={cores[1]} />
      <path d={DESENHOS[(h >>> 5) % DESENHOS.length]!} fill={cores[0]} opacity="0.35" clip-path={`url(#e-${id}-${t})`} />
      <path d={f} fill="none" stroke={cores[0]} stroke-width="4" />
      <text x="32" y="40" text-anchor="middle" fill="#fff" font-size="24" font-weight="900" font-family="system-ui, sans-serif">{letras}</text>
    </svg>
  );
}
