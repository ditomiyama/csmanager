import { useEffect, useState } from 'preact/hooks';
import { paraPartida } from '../dados/carregar';
import type { Atual, JogadorAtual, TimeAtual } from '../dados/formato';
import type { TimePartida } from '../motor/partida';
import type { Atributos, Funcao } from '../motor/tipos';
import { guardarPrefs, lerPrefs } from '../dados/save';
import { Escudo } from './Escudo';
import { mapasParaJogar } from './mapas';
import { Retrato } from './Retrato';

export const FUNCAO: Record<Funcao, string> = { entry: 'Entry', awp: 'AWP', lurker: 'Lurker', suporte: 'Suporte', igl: 'IGL', ancora: 'Âncora' };
export const ATRIB: [keyof Atributos, string][] = [['mira', 'Mira'], ['reflexo', 'Reflexo'], ['entrada', 'Entrada'], ['awp', 'AWP'], ['utilitario', 'Utilitário'], ['clutch', 'Clutch'], ['posicionamento', 'Posição'], ['disciplina', 'Disciplina'], ['comunicacao', 'Comunicação'], ['lideranca', 'Liderança'], ['consistencia', 'Consistência']];
const geral = (j: JogadorAtual) => Math.round((j.atrib.mira * 2 + j.atrib.reflexo + (j.funcao === 'awp' ? j.atrib.awp : j.atrib.entrada) + j.atrib.posicionamento + j.atrib.utilitario) / 6);
const dataBr = (d: string) => d.split('-').reverse().join('/');

interface Props { dados: Atual; apaga: boolean; voltar(): void; jogar(meu: TimePartida, rival: TimePartida, mapa: string): void }

export function Times({ dados, apaga, voltar, jogar }: Props) {
  const [brasil, setBrasil] = useState(false);
  const [meu, setMeu] = useState<TimeAtual | null>(null);
  if (meu) return <Time key={meu.id} dados={dados} t={meu} apaga={apaga} voltar={() => setMeu(null)} jogar={jogar} />;
  return (
    <main class="tela escolha">
      <header class="topo"><button class="leve" onClick={voltar}>Voltar</button><span class="data">Dados de {dataBr(dados.data)}</span></header>
      <h1 class="lado">Escolha seu time</h1>
      <div class="fila">
        <button class={brasil ? '' : 'ativo'} aria-pressed={!brasil} onClick={() => setBrasil(false)}>Todos</button>
        <button class={brasil ? 'ativo' : ''} aria-pressed={brasil} onClick={() => setBrasil(true)}>Brasileiros</button>
      </div>
      <ol class="lista">
        {dados.times.filter((t) => !brasil || t.brasil).map((t) => (
          <li key={t.id} style={{ '--cor': t.cores[0] }}><button onClick={() => { setMeu(t); scrollTo(0, 0); }}>
            <span class="pos">{t.posicao}</span><Escudo id={t.id} nome={t.nome} cores={t.cores} t={44} />
            <span class="quem"><b>{t.nome}</b><small>{t.jogadores.map((j) => j.nick).join(', ')}</small></span>
            <span class="pts">{t.pontos}{t.subiu !== 0 && <small>{t.subiu > 0 ? `▲ ${t.subiu}` : `▼ ${-t.subiu}`}</small>}</span>
          </button></li>
        ))}
      </ol>
    </main>
  );
}

function Time({ dados, t, apaga, voltar, jogar }: { dados: Atual; t: TimeAtual; apaga: boolean; voltar(): void; jogar: Props['jogar'] }) {
  const outros = dados.times.filter((x) => x.id !== t.id);
  // Sugere um rival de força parecida.
  const [rival, setRival] = useState(() => { const p = outros.slice().sort((a, b) => Math.abs(a.posicao - t.posicao) - Math.abs(b.posicao - t.posicao)).slice(0, 4); return p[Math.floor(Math.random() * p.length)]!.id; });
  const r = dados.times.find((x) => x.id === rival)!;
  const [aberto, setAberto] = useState<string | null>(null);
  const mapas = mapasParaJogar(), [mapa, setMapa] = useState(mapas[0]!.id);
  useEffect(() => { void lerPrefs().then((p) => { if (mapas.some((m) => m.id === p.mapa)) setMapa(p.mapa); }); }, []);
  const trocarMapa = (id: string) => { setMapa(id); void lerPrefs().then((p) => guardarPrefs({ ...p, mapa: id })); };
  return (
    <main class="tela duas">
      <header class="topo"><button class="leve" onClick={voltar}>Trocar time</button></header>
      <div class="cabeca" style={{ '--cor': t.cores[0] }}><Escudo id={t.id} nome={t.nome} cores={t.cores} t={92} /><div><h1 class="lado">{t.nome}</h1><p>{t.posicao}º do ranking, {t.pontos} pontos</p></div></div>
      <label class="rival">Adversário
        <select value={rival} onChange={(e) => setRival(e.currentTarget.value)}>{outros.map((x) => <option key={x.id} value={x.id}>{x.posicao}º {x.nome}</option>)}</select>
      </label>
      {mapas.length > 1 && <div class="fila mapas" role="group" aria-label="Mapa">{mapas.map((m) => <button key={m.id} class={m.id === mapa ? 'ativo' : ''} aria-pressed={m.id === mapa} onClick={() => trocarMapa(m.id)}>{m.nome}</button>)}</div>}
      <ul class="elenco">
        {t.jogadores.map((j) => (
          <li key={j.id}>
            <button aria-expanded={aberto === j.id} onClick={() => setAberto(aberto === j.id ? null : j.id)}><Retrato id={j.id} cor={t.cores[0]} /><b>{j.nick}</b><span>{FUNCAO[j.funcao]}</span><strong>{geral(j)}</strong></button>
            {aberto === j.id && (
              <div class="ficha">
                <dl>{ATRIB.map(([k, n]) => <div key={k}><dt>{n}</dt><dd><i style={{ width: `${j.atrib[k]}%`, background: t.cores[0] }} /><b>{j.atrib[k]}</b></dd></div>)}</dl>
                <p>{j.estimado ? 'Estimado. ' : ''}Rating {j.rating.toFixed(2).replace('.', ',')}, calculado por {j.ratingDe === 'força do time' ? 'força do time, porque não há rating dele na base' : `rating de ${j.ratingDe}`}.{j.funcaoEstimada ? ' Função também estimada.' : ''}</p>
                <p>Elenco: {t.fonteElenco}, {dataBr(t.dataElenco)}. Base: {dataBr(dados.data)}.</p>
              </div>
            )}
          </li>
        ))}
      </ul>
      {apaga && <p class="nota">Começar agora apaga a partida salva.</p>}
      <div class="rodape"><button class="principal" onClick={() => jogar(...paraPartida(t, r), mapa)}>Jogar contra {r.nome}</button></div>
    </main>
  );
}
