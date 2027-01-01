import { useEffect, useRef, useState } from 'preact/hooks';
import { posicaoDe } from '../carreira/mundo';
import type { Carreira } from '../carreira/tipos';
import { ESPACOS, guardarCarreira, guardarTaticas, importarCarreira, juntarTaticas, lerCarreira, lerTaticas, taticasDoArquivo, type Espaco } from '../dados/save';
import { nomearCarreira } from '../dados/reais';
import { Escudo } from './Escudo';

/** Os três espaços de carreira na tela inicial. */
export function Espacos({ podeCriar, pacote, abrir, criar }: { podeCriar: boolean; /** Muda quando o pacote muda: os nomes são outros. */ pacote: number; abrir(e: Espaco, c: Carreira): void; criar(e: Espaco): void }) {
  const [lista, setLista] = useState<(Carreira | 'ruim' | null)[] | null>(null);
  const [apagar, setApagar] = useState<Espaco | null>(null);
  const [aviso, setAviso] = useState('');
  const arq = useRef<HTMLInputElement>(null);
  const ler = () => Promise.all(ESPACOS.map(lerCarreira)).then(setLista, () => setAviso('Não foi possível ler as carreiras deste aparelho.'));
  useEffect(() => { void ler(); }, [pacote]);
  if (!lista) return aviso ? <p role="alert">{aviso}</p> : null;
  const vago = ESPACOS.find((_, i) => lista[i] === null);
  const importar = async (f: File | undefined) => {
    if (!f) return;
    const texto = await f.text(), lida = importarCarreira(texto), c = lida && nomearCarreira(lida);
    if (!c) return setAviso('Esse arquivo não é uma carreira do CS Manager, ou veio de uma versão mais nova.');
    if (!vago) return setAviso('Os três espaços estão ocupados. Apague um antes.');
    try {
      await guardarCarreira(vago, c);
      const { lista: todas, entraram } = juntarTaticas(await lerTaticas(), taticasDoArquivo(texto));
      if (entraram) await guardarTaticas(todas);
      setAviso(`Carreira importada no espaço ${vago}${entraram ? `, com ${entraram === 1 ? '1 tática sua' : `${entraram} táticas suas`}` : ''}.`);
    } catch { setAviso('Não foi possível guardar tudo. Veja se há espaço livre no aparelho.'); }
    await ler();
  };
  return (
    <section class="espacos">
      <h2>Carreira</h2>
      <ul>{ESPACOS.map((e, i) => {
        const c = lista[i]!;
        if (c === null) return null;
        const k = c === 'ruim' ? null : c.clubes[c.meu]!;
        return <li key={e} style={k ? { '--cor': k.cores[0] } : undefined}>
          {k && c !== 'ruim' ? <button class="abrir" onClick={() => abrir(e, c)}><Escudo id={k.id} nome={k.nome} cores={k.cores} t={52} /><span class="quem"><b>{k.nome}</b><small>Temporada {c.temporada}, semana {c.semana}, {posicaoDe(c, c.meu)}º</small></span></button> : <p>O espaço {e} tem uma carreira que esta versão não consegue abrir.</p>}
          <button class="leve" onClick={() => { if (apagar === e) void guardarCarreira(e, null).then(ler); setApagar(apagar === e ? null : e); }}>{apagar === e ? 'Apagar mesmo' : 'Apagar'}</button>
        </li>;
      })}</ul>
      {vago && <button class="principal" disabled={!podeCriar} onClick={() => criar(vago)}>Nova carreira</button>}
      <button class="leve" onClick={() => arq.current!.click()}>Importar carreira de arquivo</button>
      <input ref={arq} type="file" accept="application/json,.json" hidden aria-label="Arquivo de carreira" onChange={(e) => { void importar(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />
      {aviso && <p role="status">{aviso}</p>}
    </section>
  );
}
