import { useRef, useState } from 'preact/hooks';
import { ErroPacote } from '../dados/pacote';
import { importarPacote, nomesDoPacote, pacoteAtual, removerPacote, semCenario } from './mapas';

/** Ajustes: escolher o pacote-cs2.zip uma vez. Ele fica guardado no aparelho. */
export function PacoteCS2({ mudou }: { mudou(): void }) {
  const campo = useRef<HTMLInputElement>(null);
  const [estado, setEstado] = useState<{ tipo: 'nada' | 'lendo' | 'bom' | 'ruim'; texto: string }>({ tipo: 'nada', texto: '' });
  const [certeza, setCerteza] = useState(false);
  const p = pacoteAtual(), r = p?.reais, creditos = Object.entries(r?.creditos ?? {}), nomes = nomesDoPacote().join(', ');
  const escolher = async (e: Event) => {
    const alvo = e.currentTarget as HTMLInputElement, f = alvo.files?.[0];
    alvo.value = '';
    if (!f) return;
    setCerteza(false); setEstado({ tipo: 'lendo', texto: 'Conferindo o pacote' });
    try { await importarPacote(f); setEstado({ tipo: 'bom', texto: `Pacote importado: ${nomesDoPacote().join(', ')}. As próximas partidas já usam.` }); mudou(); }
    catch (x) { setEstado({ tipo: 'ruim', texto: x instanceof ErroPacote ? x.message : 'Não foi possível guardar o pacote. Veja se há espaço livre no aparelho.' }); }
  };
  return (
    <section class="estado">
      <h2>Ajustes</h2>
      <p>{p ? `Mapas do CS2 neste aparelho: ${nomes}.` : 'Sem o pacote CS2, as partidas são no Poço dos Ventos, um mapa próprio do jogo. Importe o pacote para jogar nos mapas do CS2.'}</p>
      {r && <p>Nomes reais ligados, com logos de times: {Object.keys(r.logos).length}, fotos de jogadores: {Object.keys(r.fotos).length}. Quem não tem foto continua com o retrato do jogo.</p>}
      {p && !r && <p class="nota">Este pacote não traz os nomes, as logos e as fotos reais. Importe o pacote novo para usar.</p>}
      {p && <p class={p.sons ? undefined : 'nota'}>{p.sons ? `Sons do CS2 ligados: ${Object.keys(p.sons).length}, com o locutor.` : 'Este pacote não traz os sons do CS2. Importe o pacote novo para ouvir o locutor e as armas.'}</p>}
      {semCenario() && <p class="nota">Este pacote é anterior ao cenário 3D. Importe o pacote novo para ver o mapa em 3D.</p>}
      <input ref={campo} type="file" accept=".zip,application/zip" hidden aria-label="Arquivo do pacote CS2" onChange={(e) => void escolher(e)} />
      <button class="largo" disabled={estado.tipo === 'lendo'} onClick={() => campo.current?.click()}>{p ? 'Trocar pacote CS2' : 'Importar pacote CS2'}</button>
      {estado.texto && <p class={estado.tipo === 'ruim' ? 'erro' : 'nota'} role="status">{estado.texto}</p>}
      {p && (certeza
        ? <div class="fila"><button onClick={() => void removerPacote().then(() => { setCerteza(false); setEstado({ tipo: 'nada', texto: '' }); mudou(); })}>Remover mesmo</button><button onClick={() => setCerteza(false)}>Manter</button></div>
        : <button class="leve largo" onClick={() => setCerteza(true)}>Remover o pacote</button>)}
      {creditos.length > 0 && <details><summary>Créditos das fotos</summary><ul>{creditos.map(([id, x]) => <li key={id}>{r!.jogadores[id] ?? id}: {x.autor || 'autor não informado'}, {x.licenca}, Wikimedia Commons (recortada)</li>)}</ul></details>}
    </section>
  );
}
