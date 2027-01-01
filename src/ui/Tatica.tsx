import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  NOMES, comprar, decidir, lado, lerRival, pausar, sugerirCompra, type Compra, type Decisao, type EstadoPartida,
} from '../motor/partida';
import { baseDe, faltam, serve } from '../motor/desenho';
import { ARMAS, type ArmaId, type Funcao, type MinhaTatica, type Plano, type TaticaCT, type TaticaTR } from '../motor/tipos';
import { Editor } from './Editor';
import { malhaDe, mapaDe } from './mapas';
import { CT, TR, emPalavras, type Taticas } from './taticas';
import type { Preferencias } from '../dados/save';
import { Arma } from './Icones';
import { QuadroTatico } from './QuadroTatico';
import { Retrato } from './Retrato';
import { Guia } from './Guia';

const COMPRAS: [Compra, string][] = [['eco', 'Eco'], ['half', 'Half'], ['force', 'Force'], ['full', 'Full'], ['duplaAwp', 'Dupla AWP']];
const FUNCOES: [Funcao, string][] = [['entry', 'Entra primeiro'], ['suporte', 'Leva a C4'], ['ancora', 'Segura o bomb'], ['awp', 'AWP'], ['lurker', 'Lurk'], ['igl', 'Chama o jogo']];

interface Props { p: EstadoPartida; minhas: Taticas; prefs: Preferencias; mudarPrefs(p: Preferencias): void; mudar(p: EstadoPartida): void; jogar(d: Decisao): void; sair(): void }

export function Tatica({ p, minhas, prefs, mudarPrefs, mudar, jogar, sair }: Props) {
  const l = lado(p, 0), opcoes = l === 'TR' ? TR : CT;
  const [tatica, setTatica] = useState<TaticaTR | TaticaCT>(() => {
    const u = p.historico.at(-1)?.taticas[0] as TaticaTR | TaticaCT | undefined;
    return u && opcoes.some(([k]) => k === u) ? u : opcoes[0]![0];
  });
  // As desenhadas para este mapa e este lado. A usada no round anterior volta escolhida.
  const j = mapaDe(p.mapa), malha = malhaDe(j), desenhos = (minhas.lista ?? []).filter((t) => t.mapa === j.id && t.lado === l);
  const [propria, setPropria] = useState<string | null>(() => p.historico.at(-1)?.minha ?? null);
  const desenho = desenhos.find((t) => t.id === propria && serve(malha, t));
  const [editando, setEditando] = useState<MinhaTatica | 'nova' | null>(null), [apaga, setApaga] = useState(false);
  const escolher = (k: TaticaTR | TaticaCT) => { setTatica(k); setPropria(null); setApaga(false); };
  const [compra, setCompra] = useState<Compra>(() => sugerirCompra(p, 0));
  const [armas, setArmas] = useState<(ArmaId | null)[]>([null, null, null, null, null]);
  const [funcoes, setFuncoes] = useState<Funcao[]>(() => p.times[0].jogadores.map((j) => j.funcao));
  const [ritmo, setRitmo] = useState<-1 | 0 | 1>(0);
  const [agr, setAgr] = useState(3);
  const [util, setUtil] = useState<0 | 1 | 2>(1);
  const [aba, setAba] = useState<'tatica' | 'compra' | 'ajustes'>('tatica');
  const [resta, setResta] = useState(prefs.tempoTatica);
  const leitura = useMemo(() => lerRival(p, 0), [p]);
  const previa = useMemo(() => comprar(p, 0, { compra, armas }), [p, compra, armas]);
  const [pausou, setPausou] = useState(false);

  const plano: Plano<TaticaTR | TaticaCT> = { tatica: desenho ? baseDe(malha, desenho) : tatica, ritmo, agressividade: agr, utilitario: util, ...(desenho && { desenho }) };
  const nome = desenho?.nome ?? NOMES[tatica]!;
  const decisao = (): Decisao => ({ plano, compra, armas, funcoes });
  useEffect(() => { setResta(prefs.tempoTatica); }, [prefs.tempoTatica]);
  useEffect(() => {
    // Desenhando, o relógio espera.
    if (!prefs.tempoTatica || editando) return;
    if (resta <= 0) { jogar(decisao()); return; }
    const id = setTimeout(() => setResta((r) => (r - 1) as typeof r), 1000);
    return () => clearTimeout(id);
  }, [resta, prefs.tempoTatica, editando]);

  const time = p.times[0].jogadores.map((j, i) => ({ id: j.id, nick: j.nick, atrib: j.atrib, funcao: funcoes[i]!, ...previa.mochilas[i]! }));
  const catalogo = (Object.entries(ARMAS) as [ArmaId, (typeof ARMAS)[ArmaId]][]).filter(([, a]) => !a.lado || a.lado === l);
  const semGranada = desenho ? faltam(desenho, time).filter(Boolean).length : 0;
  if (editando) return <Editor mapa={p.mapa} lado={l} time={time} cor={p.times[0].cor} tatica={editando === 'nova' ? undefined : editando} partida={tatica} nome={`Minha tática ${(minhas.lista?.length ?? 0) + 1}`}
    salvar={(t) => { void minhas.salvar(t); setPropria(t.id); setApaga(false); setEditando(null); scrollTo(0, 0); }} fechar={() => { setEditando(null); scrollTo(0, 0); }} />;
  return (
    <main class={`tela tatica em-${aba}`}>
      <header class="placar-topo">
        <button class="leve" onClick={sair}>Sair</button>
        <b style={{ '--cor': p.times[0].cor }}>{p.times[0].nome}</b>
        <div><strong>{p.placar[0]} : {p.placar[1]}</strong><span>round {p.round}</span></div>
        <b style={{ '--cor': p.times[1].cor }}>{p.times[1].nome}</b>
      </header>
      <div class="mesa">
        <h1 class={`vez lado ${l}`}>{l === 'TR' ? 'Vamos atacar' : 'Vamos defender'}{prefs.tempoTatica > 0 && <em>{resta}</em>}</h1>
        <QuadroTatico mapa={p.mapa} lado={l} time={time} plano={plano} cor={p.times[0].cor} nome={nome} texto={desenho ? `${emPalavras(desenho)}${semGranada ? ` Nesta compra ${semGranada === 1 ? 'falta 1 granada' : `faltam ${semGranada} granadas`}.` : ''}` : opcoes.find(([k]) => k === tatica)![1]} />
      </div>
      <div class="painel">
      <Guia tela={aba === 'compra' ? 'compra' : 'tatica'} prefs={prefs} mudarPrefs={mudarPrefs} />
      {leitura.amostra > 0 && <p class="dica">{leitura.texto}</p>}
      <div class={`passos ${l}`} role="tablist" aria-label="Decisões do round">
        {([['tatica', 'Tática', nome], ['compra', 'Compra', COMPRAS.find(([k]) => k === compra)![1]], ['ajustes', 'Ajustes', `Ritmo ${['lento', 'normal', 'rápido'][ritmo + 1]}`]] as const).map(([k, n, s]) => <button key={k} role="tab" aria-selected={aba === k} onClick={() => setAba(k)}><b>{n}</b><small>{s}</small></button>)}
      </div>
      {aba === 'tatica' && <>
      <div class={`taticas ${l}`} role="group" aria-label="Tática">
        {desenhos.map((t) => <button key={t.id} class={`minha${desenho === t ? ' ativo' : ''}`} aria-pressed={desenho === t} onClick={() => { setPropria(t.id); setApaga(false); if (!serve(malha, t)) setEditando(t); }}>{t.nome}<small>{emPalavras(t)}</small></button>)}
        {opcoes.map(([k, texto]) => <button key={k} class={!desenho && tatica === k ? 'ativo' : ''} aria-pressed={!desenho && tatica === k} onClick={() => escolher(k)}>{NOMES[k]}<small>{texto}</small></button>)}
      </div>
      <div class="fila">
        <button disabled={!minhas.lista} onClick={() => setEditando('nova')}>Desenhar tática</button>
        {desenho && <><button onClick={() => setEditando(desenho)}>Editar</button><button onClick={() => { if (!apaga) { setApaga(true); return; } void minhas.apagar(desenho.id); setPropria(null); setApaga(false); }}>{apaga ? 'Apagar mesmo?' : 'Apagar'}</button></>}
      </div>
      <div class="leitura">
        {leitura.amostra === 0 && <p>{leitura.texto}</p>}
        <button disabled={!p.pausas[0] || pausou} onClick={() => { setPausou(true); mudar(pausar(p)); }}>Pausa tática ({p.pausas[0]})</button>
        {pausou && <p>Time mais calmo. {p.historico.length > 1 ? `Eles usaram ${[...new Set(p.historico.slice(-3).map((h) => NOMES[h.taticas[1]]))].join(', ')} nos últimos rounds.` : 'Ainda não há padrão deles para mostrar.'}</p>}
      </div>
      </>}
      {aba !== 'tatica' && <section>
        {aba === 'ajustes' && <h3>Arma e função de cada um</h3>}
        {aba === 'compra' && <div class="fila">{COMPRAS.map(([k, n]) => <button key={k} class={compra === k ? 'ativo' : ''} aria-pressed={compra === k} onClick={() => setCompra(k)}>{n}</button>)}</div>}
        {previa.drops.map((d) => <p class="nota" key={`${d.para}`}>{p.times[0].jogadores[d.de]!.nick} dropa {ARMAS[d.arma].nome} para {p.times[0].jogadores[d.para]!.nick}.</p>)}
        <ul class="time">
          {p.times[0].jogadores.map((j, i) => {
            const m = previa.mochilas[i]!;
            return (
              <li key={j.id}>
                <Retrato id={j.id} cor={p.times[0].cor} />
                <b>{j.nick}</b>
                <Arma id={m.arma} />
                <span class="itens">{ARMAS[m.arma].nome}{m.capacete ? ', colete e capacete' : m.colete ? ', colete' : ''}{m.kit ? ', kit' : ''}{m.granadas.length ? `, ${m.granadas.length} granada${m.granadas.length > 1 ? 's' : ''}` : ''}</span>
                <span class="din">${previa.dinheiro[i]!.toLocaleString('pt-BR')}</span>
                {aba === 'ajustes' && (
                  <span class="escolhas">
                    <select aria-label={`Arma de ${j.nick}`} value={armas[i] ?? ''} onChange={(e) => setArmas(armas.map((a, k) => (k === i ? ((e.currentTarget.value || null) as ArmaId | null) : a)))}>
                      <option value="">Arma automática</option>
                      {catalogo.map(([k, a]) => <option key={k} value={k}>{a.nome} ${a.preco}</option>)}
                    </select>
                    <select aria-label={`Função de ${j.nick}`} value={funcoes[i]} onChange={(e) => setFuncoes(funcoes.map((f, k) => (k === i ? (e.currentTarget.value as Funcao) : f)))}>
                      {FUNCOES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                    </select>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>}
      {aba === 'ajustes' && (
        <section class="ajustes">
          <div><h3>Ritmo</h3><div class="fila">{([[-1, 'Lento'], [0, 'Normal'], [1, 'Rápido']] as const).map(([k, n]) => <button key={k} class={ritmo === k ? 'ativo' : ''} aria-pressed={ritmo === k} onClick={() => setRitmo(k)}>{n}</button>)}</div></div>
          <div><h3>Utilitário</h3><div class="fila">{([[0, 'Economizar'], [1, 'Normal'], [2, 'Tudo']] as const).map(([k, n]) => <button key={k} class={util === k ? 'ativo' : ''} aria-pressed={util === k} onClick={() => setUtil(k)}>{n}</button>)}</div></div>
          <label><h3>Agressividade: {agr}</h3><input type="range" min={1} max={5} value={agr} onInput={(e) => setAgr(Number(e.currentTarget.value))} /></label>
          <label><h3>Tempo para decidir</h3><select value={prefs.tempoTatica} onChange={(e) => mudarPrefs({ ...prefs, tempoTatica: Number(e.currentTarget.value) as 0 | 15 | 30 })}>
            <option value={0}>Sem limite</option><option value={30}>30 segundos</option><option value={15}>15 segundos</option>
          </select></label>
        </section>
      )}
      </div>
      <div class="rodape">
        <button onClick={() => jogar({ ...decidir(p, 0) })}>Auxiliar decide</button>
        <button class="principal" onClick={() => jogar(decisao())}>Jogar round</button>
      </div>
    </main>
  );
}
