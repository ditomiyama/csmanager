import { retrato } from '../render/retrato';

const urls = new Map<string, string>();
/** Rosto inventado do jogador, com a camisa na cor do time. */
export function Retrato({ id, cor, t }: { id: string; cor: string; t?: number }) {
  const k = id + cor; let u = urls.get(k);
  if (!u) { if (urls.size > 400) urls.clear(); urls.set(k, u = retrato(id, cor).toDataURL()); }
  return <img class="retrato" src={u} alt="" width={t} height={t} />;
}
