import { useState } from 'preact/hooks';
import { criarCarreira, type NovoClube } from '../carreira/mundo';
import type { Carreira } from '../carreira/tipos';
import type { Atual, TimeAtual } from '../dados/formato';
import { Escudo } from './Escudo';
import { mapasParaJogar } from './mapas';

const NIVEL = (pos: number) => (pos <= 5 ? 'Fácil' : pos <= 15 ? 'Normal' : pos <= 27 ? 'Difícil' : 'Muito difícil');
const CORES: [string, string][] = [['#00c2a8', '#10312e'], ['#ff7a45', '#3a1c10'], ['#c792ff', '#2a1b3f'], ['#ffd447', '#3b3010'], ['#5cb3ff', '#12293f'], ['#ff6b8a', '#3d1420']];

export function NovaCarreira({ dados, voltar, comecar }: { dados: Atual; voltar(): void; comecar(c: Carreira, jogar: boolean): void }) {
  const [t, setT] = useState<TimeAtual | 'proprio' | null>(null);
  const [nome, setNome] = useState('');
  const [cor, setCor] = useState(0);
  const [modo, setModo] = useState<Carreira['modo']>('vivo');
  const abrir = (x: TimeAtual | 'proprio') => { setT(x); scrollTo(0, 0); };
  if (!t)
    return (
      <main class="tela escolha">
        <header class="topo"><button class="leve" onClick={voltar}>Voltar</button></header>
        <h1 class="lado">Que clube você assume?</h1>
        <button class="largo" onClick={() => abrir('proprio')}>Fundar meu clube, do último lugar</button>
        <ol class="lista">{dados.times.map((x) => (
          <li key={x.id} style={{ '--cor': x.cores[0] }}><button onClick={() => abrir(x)}><span class="pos">{x.posicao}</span><Escudo id={x.id} nome={x.nome} cores={x.cores} t={44} /><span class="quem"><b>{x.nome}</b><small>{x.jogadores.map((j) => j.nick).join(', ')}</small></span><span class="pts">{NIVEL(x.posicao)}</span></button></li>
        ))}</ol>
      </main>
    );
  const proprio = t === 'proprio', limpo = nome.trim().replace(/\s+/g, ' ');
  const repetido = proprio && dados.times.some((x) => x.nome.toLowerCase() === limpo.toLowerCase());
  const pronto = !proprio || (limpo.length >= 2 && !repetido);
  const vai = (jogar: boolean) => {
    const escolha: string | NovoClube = proprio ? { nome: limpo, cores: CORES[cor]! } : t.id;
    comecar(criarCarreira(dados, escolha, modo, crypto.getRandomValues(new Int32Array(1))[0]!, new Date().toISOString().slice(0, 10)), jogar);
  };
  return (
    <main class="tela">
      <header class="topo"><button class="leve" onClick={() => setT(null)}>Trocar clube</button></header>
      {proprio ? (
        <>
          <div class="cabeca" style={{ '--cor': CORES[cor]![0] }}><Escudo id="meu-clube" nome={limpo || '?'} cores={CORES[cor]!} t={92} /><div><h1 class="lado">{limpo || 'Seu clube'}</h1><p>Cinco jogadores inventados, último do ranking.</p></div></div>
          <label class="rival">Nome do clube<input class="campo" type="text" maxLength={18} value={nome} onInput={(e) => setNome(e.currentTarget.value)} /></label>
          {repetido && <p class="nota">Já existe um time com esse nome.</p>}
          <div class="paleta" role="group" aria-label="Cor do clube">{CORES.map((k, i) => <button key={k[0]} aria-pressed={cor === i} aria-label={`Cor ${i + 1}`} style={{ background: k[0] }} onClick={() => setCor(i)}>{cor === i ? '✓' : ''}</button>)}</div>
        </>
      ) : (
        <div class="cabeca" style={{ '--cor': t.cores[0] }}><Escudo id={t.id} nome={t.nome} cores={t.cores} t={92} /><div><h1 class="lado">{t.nome}</h1><p>{t.posicao}º do ranking. {NIVEL(t.posicao)}.</p></div></div>
      )}
      <fieldset class="modo"><legend>Como o mundo segue</legend>
        <label><input type="radio" name="modo" checked={modo === 'vivo'} onChange={() => setModo('vivo')} /><span><b>Mundo vivo</b>Os atributos acompanham os dados do dia. Suas transferências ficam.</span></label>
        <label><input type="radio" name="modo" checked={modo === 'congelado'} onChange={() => setModo('congelado')} /><span><b>Mundo congelado</b>Tudo parte dos dados de {dados.data.split('-').reverse().join('/')} e só muda pelo que acontecer na carreira.</span></label>
      </fieldset>
      <p class="nota">Não há idade, salário nem contrato na base de dados. O jogo estima esses números.{mapasParaJogar().length > 1 && ' Em "Começar jogando", o auxiliar faz o primeiro veto de mapas.'}</p>
      <div class="rodape"><button disabled={!pronto} onClick={() => vai(false)}>Conhecer o clube</button><button class="principal" disabled={!pronto} onClick={() => vai(true)}>Começar jogando</button></div>
    </main>
  );
}
