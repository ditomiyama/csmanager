import { useEffect, useRef, useState } from 'preact/hooks';
import { contratar, dispensar, impede, janelaAberta, MAX_ELENCO, naoDesce, negociar, pedido, proximaJanela, renovar, responder, type Oferta, type Resposta } from '../carreira/mercado';
import { atualizarMundo, dinheiro, folha, forca, geral, posicaoDe, ranking, salarioJusto, valorDe } from '../carreira/mundo';
import { abrirMapa, assumir, avancar, CALENDARIO, concluirMapa, custoEstrutura, DIVISOES, EFEITO, melhorar, operacao, precoMelhoria, promover, semanaJogada } from '../carreira/semana';
import { classificacao } from '../carreira/torneios';
import { SEMANAS, type Carreira as Estado, type Evento, type Pessoa, type Treino } from '../carreira/tipos';
import { exportarCarreira, guardarCarreira, lerTaticas, type Espaco } from '../dados/save';
import { hash, type Atual } from '../dados/formato';
import type { Funcao } from '../motor/tipos';
import { Escudo } from './Escudo';
import { auxiliarJoga, Jogo } from './Jogo';
import { Retrato } from './Retrato';
import { mapaDaSerie, mapaDe, mapasParaJogar } from './mapas';
import { abrirVeto, auxiliarVeta, dominio, mapasDaSerie, pendente, pronto, proximoDoVeto } from '../carreira/veto';
import { comoVeio, Veto } from './Veto';
import { ATRIB, FUNCAO } from './Times';

type Aba = 'inicio' | 'elenco' | 'mercado' | 'tabelas' | 'clube';
const ABAS: [Aba, string][] = [['inicio', 'Semana'], ['elenco', 'Elenco'], ['mercado', 'Mercado'], ['tabelas', 'Tabelas'], ['clube', 'Clube']];
const ICONE: Record<Aba, string> = { inicio: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', elenco: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-5 3-7 7-7s7 2 7 7M16 4a4 4 0 0 1 0 7M18 14c3 1 4 3 4 7', mercado: 'M3 8h16l-4-4M21 16H5l4 4', tabelas: 'M4 20V11h5v9M9 20V4h6v16M15 20v-7h5v7M2 20h20', clube: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z' };
const TREINO: Record<Treino, string> = { mira: 'Mira', tatica: 'Tática', utilitario: 'Utilitário', entrosamento: 'Entrosamento', mapa: 'Mapa', descanso: 'Descanso' };
const FASE: Record<Evento['fase'], string> = { liga: 'Rodada', suico: 'Fase suíça', oitavas: 'Oitavas', quartas: 'Quartas', semi: 'Semifinal', final: 'Final', fim: 'Encerrado' };
const num = (v: number, c = 0) => v.toFixed(c).replace('.', ',');
const ids = () => mapasParaJogar().map((m) => m.id);
const abrir = (n: Estado) => abrirMapa(n, mapaDaSerie(n.serie!), proximoDoVeto(n.serie!)?.lado ?? null);
type Agir = (f: (c: Estado) => string | null | void) => void;

export function Carreira({ inicial, espaco, dados, jogarJa, sair }: { inicial: Estado; espaco: Espaco; dados: Atual | null; jogarJa: boolean; sair(): void }) {
  const [c, setC] = useState(inicial);
  const [aba, setAba] = useState<Aba>('inicio');
  const [aviso, setAviso] = useState('');
  const [jogando, setJogando] = useState(false);
  const [vetando, setVetando] = useState(false);
  const [auxiliar, setAuxiliar] = useState<string | null>(null);
  const [erroSave, setErroSave] = useState(false);
  const vivo = useRef(true), ultimo = useRef(c);
  const salvar = (n: Estado) => { ultimo.current = n; guardarCarreira(espaco, n).then(() => setErroSave(false), () => setErroSave(true)); };
  const mudar = (n: Estado) => { setC(n); salvar(n); };
  const agir: Agir = (f) => { const n = structuredClone(ultimo.current), r = f(n); mudar(n); setAviso(r ?? ''); };
  const jogar = () => {
    const s = ultimo.current.serie;
    if (s && pendente(s, ids())) { agir((n) => abrirVeto(n, ids())); setVetando(true); scrollTo(0, 0); return; }
    // Quem pediu para começar jogando vai direto ao round: o auxiliar faz esse primeiro veto.
    agir((n) => { if (n.serie || avancar(n) === 'jogo') { if (pendente(n.serie!, ids())) auxiliarVeta(n, ids()); abrir(n); } });
    setVetando(false); setJogando(ultimo.current.serie !== null); scrollTo(0, 0);
  };
  useEffect(() => {
    salvar(inicial);
    if (jogarJa) jogar();
    return () => { vivo.current = false; };
  }, []);
  // Mundo vivo: só entre uma série e outra, nunca com jogo aberto.
  useEffect(() => {
    if (!dados || jogando || auxiliar || ultimo.current.serie || ultimo.current.modo !== 'vivo' || dados.data <= ultimo.current.dadosDe) return;
    agir((n) => { const q = atualizarMundo(n, dados); return q ? `Dados do dia aplicados a ${q} jogadores.` : null; });
  }, [dados, c]);
  const ir = (a: Aba) => { setAba(a); setAviso(''); scrollTo(0, 0); };

  if (jogando && c.serie?.partida)
    return <Jogo inicial={c.serie.partida} voltarPara="Seguir a carreira"
      guardar={(p) => { const n = { ...ultimo.current, serie: { ...ultimo.current.serie!, partida: p } }; salvar(n); }}
      sair={(p) => { setJogando(false); agir((n) => { n.serie!.partida = p; if (p.vencedor !== null) concluirMapa(n, p); }); scrollTo(0, 0); }} />;

  if (vetando && c.serie?.veto) return <Veto c={c} agir={agir} jogar={jogar} voltar={() => { setVetando(false); scrollTo(0, 0); }} />;

  const comAuxiliar = async () => {
    const n = structuredClone(ultimo.current);
    if (pendente(n.serie!, ids())) auxiliarVeta(n, ids());
    const p = await (setAuxiliar('0 a 0'), auxiliarJoga(abrir(n), (x) => { if (vivo.current) setAuxiliar(`${x.placar[0]} a ${x.placar[1]}`); }));
    if (!vivo.current) return;
    n.serie!.partida = p; mudar(n); setAuxiliar(null); setJogando(true);
  };
  const eu = c.clubes[c.meu]!;
  return (
    <main class="tela carreira" style={{ '--clube': eu.cores[0], '--clube2': eu.cores[1] }}>
      <header class="placa-clube">
        <Escudo id={eu.id} nome={eu.nome} cores={eu.cores} t={46} />
        <div><b>{eu.nome}</b><span>Temporada {c.temporada}, semana {c.semana} de {SEMANAS}</span></div>
        <div class="direita"><b>{posicaoDe(c, c.meu)}º</b><span class={eu.caixa < 0 ? 'mal' : ''}>{dinheiro(eu.caixa)}</span></div>
      </header>
      {erroSave && <p class="alerta" role="alert">O aparelho não deixou guardar a carreira. Exporte o arquivo na aba Clube.</p>}
      {aviso && <p class="recado" role="status">{aviso}</p>}
      {c.diretoria.demitido ? <Demitido c={c} agir={agir} />
        : auxiliar ? <section class="espera" role="status"><p class="grande">{auxiliar}</p><p>O auxiliar está comandando o mapa.</p></section>
        : aba === 'inicio' ? <Semana c={c} agir={agir} jogar={jogar} comAuxiliar={() => void comAuxiliar()} />
        : aba === 'elenco' ? <Elenco c={c} agir={agir} />
        : aba === 'mercado' ? <Mercado c={c} agir={agir} />
        : aba === 'tabelas' ? <Tabelas c={c} />
        : <Clube c={c} agir={agir} sair={sair} />}
      {!auxiliar && <nav class="abas" aria-label="Carreira">{ABAS.map(([k, n]) => <button key={k} aria-current={aba === k ? 'page' : undefined} disabled={c.diretoria.demitido} onClick={() => ir(k)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONE[k]} /></svg>{n}{k === 'mercado' && c.propostas.length > 0 && <i>{c.propostas.length}</i>}</button>)}</nav>}
    </main>
  );
}

const Cinco = ({ c, id }: { c: Estado; id: string }) => <span class="cinco">{c.clubes[id]!.elenco.slice(0, 5).map((x) => <Retrato key={x} id={x} cor={c.clubes[id]!.cores[0]} />)}</span>;
function Demitido({ c, agir }: { c: Estado; agir: Agir }) {
  return (
    <section>
      <h1 class="lado">Você foi demitido</h1>
      <p>{c.noticias.find((n) => n.texto.includes('demitido'))?.texto} Estes clubes querem conversar:</p>
      <ul class="convites">{c.convites.map((id) => <Convite key={id} c={c} id={id} agir={agir} />)}</ul>
    </section>
  );
}
function Convite({ c, id, agir }: { c: Estado; id: string; agir: Agir }) {
  const k = c.clubes[id]!;
  return <li><Escudo id={id} nome={k.nome} cores={k.cores} t={44} /><span class="quem"><b>{k.nome}</b><small>{posicaoDe(c, id)}º, {dinheiro(k.caixa)} em caixa</small></span><button onClick={() => agir((n) => { assumir(n, id); })}>Assumir</button></li>;
}

function Semana({ c, agir, jogar, comAuxiliar }: { c: Estado; agir: Agir; jogar(): void; comAuxiliar(): void }) {
  const s = c.serie, eu = c.clubes[c.meu]!, veta = !!s && pendente(s, ids()), mapas = s && pronto(s) ? mapasDaSerie(s) : [], ev = s && c.eventos.find((e) => e.id === s.evento), r = s && c.clubes[s.rival]!;
  const vencendo = eu.elenco.map((x) => c.pessoas[x]!).filter((p) => p.contrato === c.temporada && !p.emprestimo), cansados = eu.elenco.slice(0, 5).map((x) => c.pessoas[x]!).filter((p) => p.cansaco > 45);
  const pend = [vencendo.length > 0 && c.semana >= 10 && `Contrato no fim: ${vencendo.map((p) => p.nick).join(', ')}.`, cansados.length > 0 && `Cansados: ${cansados.map((p) => p.nick).join(', ')}.`, c.propostas.length > 0 && `Propostas esperando resposta: ${c.propostas.length}.`, c.diretoria.confianca < 25 && 'A diretoria está perto de demitir você.'].filter(Boolean) as string[];
  return (
    <>
      {s && r && ev ? (
        <section class="duelo" style={{ '--rival': r.cores[0], '--rival2': r.cores[1] }}>
          <h1>{ev.nome}</h1>
          <p>{FASE[ev.fase]}{ev.fase === 'liga' || ev.fase === 'suico' ? ` ${ev.rodada + 1}` : ''}, {s.md === 1 ? 'um mapa' : `melhor de ${s.md}`}. {veta ? 'Os mapas saem do veto.' : !mapas.length && `Mapa: ${mapaDe(s.partida?.mapa ?? mapaDaSerie(s)).nome}`}</p>
          <div class="lados">
            <div><Escudo id={eu.id} nome={eu.nome} cores={eu.cores} t={72} /><b>{eu.nome}</b><span>{posicaoDe(c, c.meu)}º, força {num(forca(c, c.meu))}</span><Cinco c={c} id={c.meu} /></div>
            <strong>{s.md === 1 ? 'x' : `${s.mapas[0]} a ${s.mapas[1]}`}</strong>
            <div><Escudo id={r.id} nome={r.nome} cores={r.cores} t={72} /><b>{r.nome}</b><span>{posicaoDe(c, s.rival)}º, força {num(forca(c, s.rival))}</span><Cinco c={c} id={s.rival} /></div>
          </div>
          {mapas.length > 0 ? <ol class="serie">{mapas.map((m, i) => <li key={m.mapa}><b>{mapaDe(m.mapa).nome}</b><span>{comoVeio(m, r.nome)}</span><strong>{s.placares[i]?.join(' a ')}</strong></li>)}</ol> : s.placares.length > 0 && <p>Mapas: {s.placares.map((x) => `${x[0]} a ${x[1]}`).join(', ')}</p>}
          <button class="principal" onClick={jogar}>{s.partida && s.partida.round > 1 ? `Continuar: ${s.partida.placar[0]} a ${s.partida.placar[1]}` : s.placares.length ? `Jogar o mapa ${s.placares.length + 1}` : veta ? 'Ir para o veto' : 'Jogar'}</button>
          <button class="largo" onClick={comAuxiliar}>Deixar com o auxiliar</button>
        </section>
      ) : (
        <section class="proxima">
          <h1 class="lado">{CALENDARIO[c.semana - 1]!.nome}</h1>
          {semanaJogada(c) && <p class="nota">Jogos da semana encerrados.</p>}
          <button class="principal" onClick={() => agir((n) => { avancar(n); })}>{semanaJogada(c) ? 'Fechar a semana' : 'Avançar'}</button>
        </section>
      )}
      {pend.length > 0 && <ul class="pendencias">{pend.map((x) => <li key={x}>{x}</li>)}</ul>}
      <section>
        <h2>Treino da semana</h2>
        <div class="treinos">{(Object.keys(TREINO) as Treino[]).map((t) => <button key={t} class={c.treino === t ? 'ativo' : ''} aria-pressed={c.treino === t} onClick={() => agir((n) => { n.treino = t; if (t === 'mapa' && !ids().includes(n.treinoMapa ?? '')) n.treinoMapa = ids()[0]!; })}>{TREINO[t]}</button>)}</div>
        {c.treino === 'mapa' && <div class="dominios" role="group" aria-label="Mapa do treino">{mapasParaJogar().map((m) => <button key={m.id} class={c.treinoMapa === m.id ? 'ativo' : ''} aria-pressed={c.treinoMapa === m.id} onClick={() => agir((n) => { n.treinoMapa = m.id; })}>{m.nome}<small>{num(dominio(eu, m.id))}</small></button>)}</div>}
        <p class="nota">{EFEITO[c.treino]}{c.treino === 'mapa' ? ' O número é o domínio, de 0 a 100, estimado pelo jogo.' : ` Entrosamento: ${num(eu.entrosamento)}.`}</p>
      </section>
      <section>
        <h2>Notícias</h2>
        <ul class="noticias">{c.noticias.slice(0, 12).map((n, i) => <li key={i} class={n.tipo}><small>T{n.temporada}, semana {n.semana}</small>{n.texto}</li>)}</ul>
      </section>
      <details><summary>Calendário da temporada</summary><ol class="calendario">{CALENDARIO.map((x, i) => <li key={i} aria-current={i + 1 === c.semana ? 'step' : undefined}>{x.nome}</li>)}</ol></details>
    </>
  );
}

/** Fora do seu time, você só enxerga o que os olheiros conseguem medir. */
function visto(c: Estado, p: Pessoa): { texto: string; centro: number } {
  const g = geral(p), dentro = p.clube === c.meu || c.prospectos.includes(p.id), m = dentro ? 0 : 6 - c.estrutura.olheiros;
  if (!m) return { texto: num(g), centro: g };
  const erro = ((hash(p.id + c.temporada) % 100) / 50 - 1) * m * 0.7;
  return { texto: `${Math.max(1, Math.round(g + erro - m))} a ${Math.min(99, Math.round(g + erro + m))}`, centro: g + erro };
}
const futuro = (p: Pessoa) => { const f = p.potencial - geral(p); return f > 14 ? 'muito a crescer' : f > 6 ? 'ainda cresce' : p.idade >= 30 ? 'fase final' : 'perto do auge'; };
function Barras({ p }: { p: Pessoa }) {
  return <dl>{ATRIB.map(([k, n]) => <div key={k}><dt>{n}</dt><dd><i style={{ width: `${p.atrib[k]}%`, background: 'var(--clube)' }} /><b>{Math.round(p.atrib[k])}</b></dd></div>)}</dl>;
}
function Numeros({ p }: { p: Pessoa }) {
  const h = p.hist.filter((x) => x.mapas), t = h.reduce((s, x) => ({ m: s.m + x.mapas, k: s.k + x.kills, d: s.d + x.mortes, r: s.r + x.somaRating }), { m: 0, k: 0, d: 0, r: 0 }), u = h.at(-1);
  if (!t.m || !u) return <p>Ainda não jogou nesta carreira.</p>;
  return <p>Temporada {u.temporada}: {u.mapas} mapas, {u.kills} abates, {u.mortes} mortes, rating {num(u.somaRating / u.mapas, 2)}. Na carreira: {t.m} mapas, rating {num(t.r / t.m, 2)}.</p>;
}

function Elenco({ c, agir }: { c: Estado; agir: Agir }) {
  const eu = c.clubes[c.meu]!, [aberto, setAberto] = useState<string | null>(null), [trocar, setTrocar] = useState<string | null>(null), [certeza, setCerteza] = useState(false);
  const linha = (id: string, i: number) => {
    const p = c.pessoas[id]!, sel = aberto === id, quer = renovarPor(p), novo = trocar && trocar !== id && (eu.elenco.indexOf(trocar) < 5) !== i < 5;
    return (
      <li key={id}>
        <button aria-expanded={sel} onClick={() => { if (novo) { agir((n) => { const e = n.clubes[n.meu]!.elenco, a = e.indexOf(trocar), b = e.indexOf(id); [e[a], e[b]] = [e[b]!, e[a]!]; n.clubes[n.meu]!.entrosamento = Math.max(20, n.clubes[n.meu]!.entrosamento - 3); }); setTrocar(null); } else { setAberto(sel ? null : id); setCerteza(false); } }}>
          <Retrato id={p.id} cor={eu.cores[0]} /><span class="quem"><b>{p.nick}</b><small>{novo ? 'Toque para trocar' : `${FUNCAO[p.funcao]}, ${p.idade} anos, cansaço ${num(p.cansaco)}, moral ${num(p.moral)}`}</small></span><strong>{num(geral(p))}</strong>
        </button>
        {sel && <div class="ficha">
          <Barras p={p} />
          <p>{dinheiro(p.salario)} por semana, contrato até a temporada {p.contrato}. Evolução: {futuro(p)}.{p.emprestimo ? ` Emprestado pelo ${c.clubes[p.emprestimo.dono]!.nome}.` : ` Vale cerca de ${dinheiro(valorDe(c, p))}.`} Idade estimada.</p>
          <Numeros p={p} />
          <div class="fila">
            {eu.elenco.length > 5 && <button onClick={() => { setTrocar(id); setAberto(null); }}>{i < 5 ? 'Mandar ao banco' : 'Pôr de titular'}</button>}
            {!p.emprestimo && <button onClick={() => agir((n) => { const q = n.pessoas[id]!; return renovar(n, q, quer, 2).texto; })}>Renovar por {dinheiro(quer)}</button>}
            {eu.elenco.length > 5 && <button onClick={() => { if (certeza) { agir((n) => dispensar(n, n.pessoas[id]!)); setAberto(null); } setCerteza(!certeza); }}>{certeza ? 'Confirmar saída' : p.emprestimo ? 'Devolver' : `Dispensar (${dinheiro(p.salario * 4)})`}</button>}
          </div>
        </div>}
      </li>
    );
  };
  return (
    <>
      <section><h2>Titulares</h2>{c.serie?.partida && <p class="nota">O mapa em andamento segue com quem começou.</p>}{trocar && <p class="nota">Escolha com quem trocar {c.pessoas[trocar]!.nick}. <button class="leve" onClick={() => setTrocar(null)}>Cancelar</button></p>}<ul class="elenco duas">{eu.elenco.slice(0, 5).map(linha)}</ul></section>
      <section><h2>Banco ({Math.max(0, eu.elenco.length - 5)} de {MAX_ELENCO - 5})</h2>{eu.elenco.length > 5 ? <ul class="elenco duas">{eu.elenco.slice(5).map((id, i) => linha(id, i + 5))}</ul> : <p class="nota">Sem reservas. Contrate no mercado ou suba alguém da base.</p>}</section>
      <section><h2>Base</h2><p class="nota">Jovens inventados pelo jogo. A turma muda a cada temporada.</p>
        {c.prospectos.length ? <ul class="elenco duas">{c.prospectos.map((id) => { const p = c.pessoas[id]!; return <li key={id} class="jovem"><Retrato id={p.id} cor={eu.cores[0]} /><span class="quem"><b>{p.nick}</b><small>{FUNCAO[p.funcao]}, {p.idade} anos, {futuro(p)}</small></span><strong>{num(geral(p))}</strong><button disabled={eu.elenco.length >= MAX_ELENCO} onClick={() => agir((n) => promover(n, id))}>Subir</button></li>; })}</ul> : <p class="nota">A primeira turma chega na próxima temporada.</p>}
      </section>
    </>
  );
}
const renovarPor = (p: Pessoa) => Math.round((salarioJusto(p) * (1.02 + Math.max(0, 50 - p.moral) * 0.006)) / 50) * 50;

function Mercado({ c, agir }: { c: Estado; agir: Agir }) {
  const [funcao, setFuncao] = useState<Funcao | ''>(''), [quem, setQuem] = useState<'todos' | 'livres' | 'cabe'>('cabe'), [busca, setBusca] = useState(''), [aberto, setAberto] = useState<string | null>(null), [n, setN] = useState(30);
  const caixa = c.clubes[c.meu]!.caixa, livre = (p: Pessoa) => !p.clube;
  if (aberto && c.pessoas[aberto]) return <Negociacao key={aberto} c={c} p={c.pessoas[aberto]!} agir={agir} voltar={() => { setAberto(null); scrollTo(0, 0); }} />;
  const lista = Object.values(c.pessoas).filter((p) => p.clube !== c.meu && !c.prospectos.includes(p.id) && (!funcao || p.funcao === funcao) && (!busca || p.nick.toLowerCase().includes(busca.toLowerCase())) && (quem === 'todos' || (quem === 'livres' ? livre(p) : pedido(c, p).valor <= caixa && !naoDesce(c, p)))).map((p) => ({ p, v: visto(c, p) })).sort((a, b) => b.v.centro - a.v.centro);
  return (
    <>
      {c.propostas.length > 0 && <section><h2>Propostas pelos seus</h2><ul class="propostas">{c.propostas.map((o) => <li key={o.id}><p><b>{c.clubes[o.de]!.nome}</b> oferece <b>{dinheiro(o.valor)}</b> por <b>{c.pessoas[o.pessoa]!.nick}</b>. O valor justo é {dinheiro(valorDe(c, c.pessoas[o.pessoa]!))}.</p><div class="fila"><button onClick={() => agir((x) => responder(x, o.id, 'aceitar'))}>Vender</button><button onClick={() => agir((x) => responder(x, o.id, 'pedir'))}>Pedir mais</button><button onClick={() => agir((x) => responder(x, o.id, 'recusar'))}>Recusar</button></div></li>)}</ul></section>}
      <section>
        <h2>{janelaAberta(c) ? 'Janela aberta' : `Janela fechada até a ${proximaJanela(c)}`}</h2>
        <div class="filtros">
          <input class="campo" type="search" placeholder="Buscar jogador" aria-label="Buscar jogador" value={busca} onInput={(e) => setBusca(e.currentTarget.value)} />
          <select aria-label="Função" value={funcao} onChange={(e) => setFuncao(e.currentTarget.value as Funcao | '')}><option value="">Todas as funções</option>{(Object.keys(FUNCAO) as Funcao[]).map((f) => <option key={f} value={f}>{FUNCAO[f]}</option>)}</select>
          <select aria-label="Situação" value={quem} onChange={(e) => setQuem(e.currentTarget.value as typeof quem)}><option value="cabe">Ao meu alcance</option><option value="livres">Sem clube</option><option value="todos">Todos</option></select>
        </div>
        <p class="nota">A nota é a faixa que seus olheiros enxergam.</p>
        <ul class="elenco duas">{lista.slice(0, n).map(({ p, v }) => <li key={p.id}><button onClick={() => { setAberto(p.id); scrollTo(0, 0); }}><Retrato id={p.id} cor={p.clube ? c.clubes[p.clube]!.cores[0] : '#6d6459'} /><span class="quem"><b>{p.nick}</b><small>{FUNCAO[p.funcao]}, {p.idade} anos, {p.clube ? c.clubes[p.clube]!.nome : 'sem clube'}</small></span><strong class="faixa-nota">{v.texto}<small>{p.clube ? dinheiro(pedido(c, p).valor) : 'grátis'}</small></strong></button></li>)}</ul>
        {lista.length > n && <button class="largo" onClick={() => setN(n + 30)}>Mostrar mais</button>}
        {!lista.length && <p class="nota">Ninguém com esses filtros.</p>}
      </section>
    </>
  );
}

function Negociacao({ c, p, agir, voltar }: { c: Estado; p: Pessoa; agir: Agir; voltar(): void }) {
  const [tipo, setTipo] = useState<Oferta['tipo']>('compra'), [o, setO] = useState<Oferta>(() => { const q = pedido(c, p); return { ...q, valor: Math.round((q.valor * 0.85) / 1000) * 1000 }; });
  const [resp, setResp] = useState<Resposta | null>(null), [rodada, setRodada] = useState(0);
  const nao = impede(c, p, tipo), meu = p.clube === c.meu, v = visto(c, p), semanal = c.clubes[c.meu]!.patrocinio - folha(c, c.meu) - custoEstrutura(c) - operacao(c.clubes[c.meu]!.patrocinio);
  const mudarTipo = (t: Oferta['tipo']) => { const q = pedido(c, p, t); setTipo(t); setO({ ...q, valor: Math.round((q.valor * 0.85) / 1000) * 1000 }); setResp(null); };
  const propor = (of: Oferta) => agir((n) => {
    const q = n.pessoas[p.id]!, r = negociar(n, q, of, rodada);
    if (r.tipo === 'aceita') contratar(n, q, of);
    if (r.oferta) setO(r.oferta);
    setResp(r); setRodada(rodada + 1);
    return r.texto;
  });
  const passo = (k: 'valor' | 'salario', f: number) => setO({ ...o, [k]: k === 'valor' ? Math.max(0, Math.round((o.valor * f) / 1000) * 1000) : Math.max(50, Math.round((o.salario * f) / 50) * 50) });
  return (
    <section class="negocio">
      <button class="leve" onClick={voltar}>Voltar ao mercado</button>
      <div class="cabeca" style={{ '--cor': p.clube ? c.clubes[p.clube]!.cores[0] : '#6d6459' }}><Retrato id={p.id} cor={p.clube ? c.clubes[p.clube]!.cores[0] : '#6d6459'} /><h1 class="lado">{p.nick}</h1></div>
      <p>{FUNCAO[p.funcao]}, {p.idade} anos (estimada), {p.clube ? c.clubes[p.clube]!.nome : 'sem clube'}. Nota {v.texto}. {c.estrutura.olheiros >= 3 || meu ? `Os olheiros dizem: ${futuro(p)}.` : 'Olheiros de nível 3 avaliam o futuro dele.'}</p>
      <Numeros p={p} />
      {meu ? <p class="recado">Já está no seu elenco.</p> : <>
        {p.clube && <div class="fila"><button class={tipo === 'compra' ? 'ativo' : ''} aria-pressed={tipo === 'compra'} onClick={() => mudarTipo('compra')}>Comprar</button><button class={tipo === 'emprestimo' ? 'ativo' : ''} aria-pressed={tipo === 'emprestimo'} onClick={() => mudarTipo('emprestimo')}>Empréstimo</button></div>}
        {nao && resp?.tipo !== 'recusa' ? <p class="alerta">{nao}</p> : resp?.tipo === 'recusa' ? <p class="alerta">{resp.texto}</p> : <>
          {p.clube && <Passo nome="Para o clube" valor={dinheiro(o.valor)} menos={() => passo('valor', 0.93)} mais={() => passo('valor', 1.07)} />}
          <Passo nome="Salário por semana" valor={dinheiro(o.salario)} menos={() => passo('salario', 0.93)} mais={() => passo('salario', 1.07)} />
          {tipo === 'compra' && <Passo nome="Temporadas" valor={String(o.temporadas)} menos={() => setO({ ...o, temporadas: Math.max(1, o.temporadas - 1) })} mais={() => setO({ ...o, temporadas: Math.min(4, o.temporadas + 1) })} />}
          <p class="nota">Caixa depois: {dinheiro(c.clubes[c.meu]!.caixa - o.valor)}. Saldo por semana depois: {dinheiro(semanal - o.salario)}, sem contar prêmios.</p>
          <button class="principal" onClick={() => propor(o)}>{resp?.tipo === 'contra' ? 'Aceitar ou propor este valor' : 'Fazer proposta'}</button>
        </>}
      </>}
    </section>
  );
}
function Passo({ nome, valor, menos, mais }: { nome: string; valor: string; menos(): void; mais(): void }) {
  return <div class="passo"><span>{nome}</span><button aria-label={`Diminuir: ${nome}`} onClick={menos}>−</button><b>{valor}</b><button aria-label={`Aumentar: ${nome}`} onClick={mais}>+</button></div>;
}

function Tabelas({ c }: { c: Estado }) {
  const minhaLiga = `L${c.clubes[c.meu]!.divisao}`, opcoes = c.eventos.slice().reverse(), [ver, setVer] = useState<string>('ranking');
  const e = c.eventos.find((x) => x.id === ver);
  const linhaDe = (id: string) => { const k = c.clubes[id]!; return <><Escudo id={id} nome={k.nome} cores={k.cores} t={28} /> {k.nome}</>; };
  const melhores = Object.values(c.pessoas).flatMap((p) => p.hist.filter((h) => h.temporada === c.temporada && h.mapas >= 5).map((h) => ({ p, h }))).sort((a, b) => b.h.somaRating / b.h.mapas - a.h.somaRating / a.h.mapas).slice(0, 15);
  return (
    <section class="tabelas">
      <label class="rival">Mostrar<select value={ver} onChange={(x) => setVer(x.currentTarget.value)}><option value="ranking">Ranking mundial</option><option value="jogadores">Melhores jogadores da temporada</option>{opcoes.map((x) => <option key={x.id} value={x.id}>{x.nome}{x.id === minhaLiga ? ' (a sua)' : ''}</option>)}<option value="campeoes">Campeões</option></select></label>
      {ver === 'ranking' && <table><thead><tr><th>Time</th><th>Liga</th><th>Pontos</th></tr></thead><tbody>{ranking(c).map((k, i) => <tr key={k.id} class={k.id === c.meu ? 'eu' : ''}><td><span class="pos">{i + 1}</span>{linhaDe(k.id)}</td><td>{DIVISOES[k.divisao].replace('Liga ', '')}</td><td>{num(k.pontos)}</td></tr>)}</tbody></table>}
      {ver === 'jogadores' && (melhores.length ? <table><thead><tr><th>Jogador</th><th>Mapas</th><th>K/M</th><th>Rating</th></tr></thead><tbody>{melhores.map(({ p, h }) => <tr key={p.id + h.clube} class={p.clube === c.meu ? 'eu' : ''}><td>{p.nick}<small>{c.clubes[h.clube]?.nome}</small></td><td>{h.mapas}</td><td>{num(h.kills / Math.max(1, h.mortes), 2)}</td><td>{num(h.somaRating / h.mapas, 2)}</td></tr>)}</tbody></table> : <p class="nota">Aparece depois de 5 mapas jogados.</p>)}
      {ver === 'campeoes' && (c.campeoes.length ? <ul class="noticias">{c.campeoes.slice(0, 40).map((x, i) => <li key={i}><small>Temporada {x.temporada}</small>{x.nome}: <b>{c.clubes[x.clube]!.nome}</b></li>)}</ul> : <p class="nota">Nenhum torneio terminou ainda.</p>)}
      {e && <>
        {e.jogos.length > 0 && <><h2>{e.fase === 'fim' ? 'Última rodada' : 'Rodada mais recente'}</h2><ul class="jogos">{e.jogos.map((j) => <li key={j.a} class={j.a === c.meu || j.b === c.meu ? 'eu' : ''}><span>{c.clubes[j.a]!.nome}</span><b>{j.placares ? (j.md === 1 ? `${j.placares[0]![0]} a ${j.placares[0]![1]}` : `${j.mapas![0]} a ${j.mapas![1]}`) : 'a jogar'}</b><span>{c.clubes[j.b]!.nome}</span></li>)}</ul></>}
        {e.campeao && <p class="recado">Campeão: {c.clubes[e.campeao]!.nome}</p>}
        {e.tipo !== 'mata' && <><table><thead><tr><th>Time</th><th>V</th><th>D</th><th>Saldo</th></tr></thead><tbody>{classificacao(e).map((l, i) => <tr key={l.id} class={l.id === c.meu ? 'eu' : ''}><td><span class="pos">{i + 1}</span>{linhaDe(l.id)}</td><td>{l.v}</td><td>{l.d}</td><td>{l.saldo > 0 ? `+${l.saldo}` : l.saldo}</td></tr>)}</tbody></table><p class="nota">{e.tipo === 'suico' ? 'Três vitórias classificam, três derrotas eliminam.' : `Onze rodadas. ${[e.id !== 'L0' && 'Os dois primeiros sobem.', e.id !== 'L2' && 'Os dois últimos caem.'].filter(Boolean).join(' ')}`}</p></>}
      </>}
    </section>
  );
}

function Clube({ c, agir, sair }: { c: Estado; agir: Agir; sair(): void }) {
  const eu = c.clubes[c.meu]!, d = c.diretoria, r = c.recordes, saldo = eu.patrocinio - folha(c, c.meu) - custoEstrutura(c) - operacao(eu.patrocinio);
  const E: [keyof Estado['estrutura'], string, string][] = [['treino', 'Centro de treino', 'Os jogadores aprendem mais rápido.'], ['base', 'Base', 'Mais jovens por temporada, e melhores.'], ['olheiros', 'Olheiros', 'A nota no mercado fica mais precisa.']];
  const exportar = async () => { const taticas = await lerTaticas().catch(() => []), a = document.createElement('a'), u = URL.createObjectURL(new Blob([exportarCarreira(c, taticas)], { type: 'application/json' })); a.href = u; a.download = `csmanager-${eu.nome.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-t${c.temporada}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); };
  return (
    <>
      <section><h2>Diretoria</h2><p>Meta: terminar até o {d.metaPosicao}º lugar. Hoje você está em {posicaoDe(c, c.meu)}º.</p><div class="medidor" role="img" aria-label={`Confiança ${num(d.confianca)} de 100`}><i style={{ width: `${d.confianca}%` }} /></div><p class="nota">Confiança: {num(d.confianca)} de 100, {d.confianca < 25 ? 'risco de demissão' : d.confianca < 50 ? 'sob cobrança' : d.confianca < 75 ? 'tranquila' : 'total'}.</p></section>
      {c.convites.length > 0 && <section><h2>Convite</h2><ul class="convites">{c.convites.map((id) => <Convite key={id} c={c} id={id} agir={agir} />)}</ul><button class="largo" onClick={() => agir((n) => { n.convites = []; return 'Convite recusado.'; })}>Ficar no {eu.nome}</button></section>}
      <section><h2>Dinheiro por semana</h2><table><tbody><tr><td>Patrocínio</td><td>{dinheiro(eu.patrocinio)}</td></tr><tr><td>Salários</td><td>{dinheiro(-folha(c, c.meu))}</td></tr><tr><td>Viagens e comissão</td><td>{dinheiro(-operacao(eu.patrocinio))}</td></tr><tr><td>Estrutura</td><td>{dinheiro(-custoEstrutura(c))}</td></tr><tr class="eu"><td>Saldo, sem prêmios</td><td>{dinheiro(saldo)}</td></tr></tbody></table>
        <details><summary>Extrato</summary><ul class="noticias">{c.extrato.slice(0, 30).map((x, i) => <li key={i}><small>Semana {((x.semana - 1) % 26) + 1}</small>{x.texto}: {dinheiro(x.valor)}</li>)}</ul></details></section>
      <section><h2>Estrutura</h2><ul class="estrutura">{E.map(([k, n, t]) => <li key={k}><span class="quem"><b>{n}, nível {c.estrutura[k]}</b><small>{t}</small></span>{c.estrutura[k] < 5 ? <button disabled={eu.caixa < precoMelhoria(c.estrutura[k])} onClick={() => agir((x) => melhorar(x, k))}>{dinheiro(precoMelhoria(c.estrutura[k]))}</button> : <span>Máximo</span>}</li>)}</ul></section>
      <section><h2>Sala de troféus</h2>{c.trofeus.length ? <ul class="noticias">{c.trofeus.map((t, i) => <li key={i} class="titulo"><small>Temporada {t.temporada}, {c.clubes[t.clube]!.nome}</small>{t.nome}</li>)}</ul> : <p class="nota">Vazia por enquanto.</p>}</section>
      <section><h2>Recordes e história</h2><ul class="noticias">
        {r.melhorPosicao < 99 && <li>Melhor posição: {r.melhorPosicao}º</li>}{r.maiorVitoria && <li>Maior vitória: {r.maiorVitoria.placar} no {r.maiorVitoria.rival}</li>}{r.melhorRating && <li>Melhor rating num mapa: {r.melhorRating.nick}, {num(r.melhorRating.rating, 2)}</li>}{r.maiorVenda && <li>Maior venda: {r.maiorVenda.nick}, {dinheiro(r.maiorVenda.valor)}</li>}
        {c.resumoTemporada.map((t) => <li key={t.temporada}><small>Temporada {t.temporada}</small>{t.posicao}º, {t.vitorias} vitórias e {t.derrotas} derrotas, {t.trofeus === 1 ? '1 título' : `${t.trofeus} títulos`}</li>)}</ul></section>
      <section class="fim"><p class="nota">{c.modo === 'vivo' ? 'Mundo vivo' : 'Mundo congelado'}, dados de {c.dadosDe.split('-').reverse().join('/')}. A carreira é guardada sozinha. O arquivo exportado leva também as suas táticas.</p><button class="largo" onClick={() => void exportar()}>Exportar carreira</button><button class="largo" onClick={sair}>Sair para o início</button></section>
    </>
  );
}
