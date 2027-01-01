import { useEffect, useState } from 'preact/hooks';
import { foto, fotoPronta } from '../render/retrato';

const VAZIA = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 10 10%22/%3E';
/** Foto real, se o pacote tiver; senão, a de uma pessoa inventada com a camisa na cor do time. */
export function Retrato({ id, cor }: { id: string; cor: string }) {
  const chave = id + cor, [u, setU] = useState({ chave, url: fotoPronta(id, cor) });
  const url = fotoPronta(id, cor) ?? (u.chave === chave ? u.url : undefined);
  useEffect(() => { let vivo = true; if (!url) foto(id, cor).then((f) => { if (vivo) setU({ chave, url: f }); }, () => {}); return () => { vivo = false; }; }, [chave]);
  return <img class="retrato" src={url ?? VAZIA} alt="" />;
}
