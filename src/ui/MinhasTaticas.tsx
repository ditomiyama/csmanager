import { useState } from 'preact/hooks';
import { serve } from '../motor/desenho';
import type { Lado, MinhaTatica } from '../motor/tipos';
import { Editor } from './Editor';
import { malhaDe, mapaDe, mapasParaJogar } from './mapas';
import { emPalavras, timeModelo, useTaticas } from './taticas';

const COR = '#d9c7ad';
/** Todas as táticas do aparelho, fora da partida. */
export function MinhasTaticas({ voltar }: { voltar(): void }) {
  const t = useTaticas(), mapas = mapasParaJogar();
  const [mapa, setMapa] = useState(mapas[0]!.id), [abre, setAbre] = useState<{ lado: Lado; t?: MinhaTatica } | null>(null), [apaga, setApaga] = useState<string | null>(null);
  if (!t.lista) return <main class="tela" aria-busy="true" />;
  const minhas = t.lista.filter((x) => x.mapa === mapa), fora = t.lista.filter((x) => !mapas.some((m) => m.id === x.mapa)).length;
  if (abre) return <Editor mapa={mapa} lado={abre.lado} time={timeModelo(abre.lado)} cor={COR} tatica={abre.t} partida={abre.lado === 'TR' ? 'executeA' : '212'} nome={`Minha tática ${t.lista.length + 1}`}
    salvar={(n) => { void t.salvar(n); setAbre(null); scrollTo(0, 0); }} fechar={() => setAbre(null)} />;
  return (
    <main class="tela">
      <header class="topo"><button class="leve" onClick={voltar}>Voltar</button></header>
      <h1 class="lado">Minhas táticas</h1>
      {mapas.length > 1 && <div class="fila mapas" role="group" aria-label="Mapa">{mapas.map((m) => <button key={m.id} class={m.id === mapa ? 'ativo' : ''} aria-pressed={m.id === mapa} onClick={() => { setMapa(m.id); setApaga(null); }}>{m.nome}</button>)}</div>}
      {minhas.length === 0 && <p class="nota">Nenhuma tática sua na {mapaDe(mapa).nome}. Desenhe a primeira: ela aparece na escolha de tática das partidas neste mapa.</p>}
      {(['TR', 'CT'] as Lado[]).map((l) => (
        <section key={l}>
          <h2>{l === 'TR' ? 'Ataque' : 'Defesa'}</h2>
          <ul class={`desenhadas ${l}`}>
            {minhas.filter((x) => x.lado === l).map((x) => <li key={x.id}>
              <div><b>{x.nome}</b><small>{serve(malhaDe(mapaDe(mapa)), x) ? emPalavras(x) : 'O mapa mudou. Edite para voltar a usar.'}</small></div>
              <button onClick={() => setAbre({ lado: l, t: x })} aria-label={`Editar ${x.nome}`}>Editar</button>
              <button onClick={() => (apaga === x.id ? (void t.apagar(x.id), setApaga(null)) : setApaga(x.id))} aria-label={`Apagar ${x.nome}${apaga === x.id ? ' mesmo' : ''}`}>{apaga === x.id ? 'Apagar?' : 'Apagar'}</button>
            </li>)}
          </ul>
          <button class="largo" onClick={() => setAbre({ lado: l })}>Desenhar {l === 'TR' ? 'ataque' : 'defesa'}</button>
        </section>
      ))}
      {fora > 0 && <p class="nota">{fora === 1 ? 'Há 1 tática guardada' : `Há ${fora} táticas guardadas`} de mapas que não estão neste aparelho.</p>}
    </main>
  );
}
