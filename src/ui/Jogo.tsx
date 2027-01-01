import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import { PREFS, guardarPartida, guardarPrefs, lerPrefs, type Preferencias } from '../dados/save';
import { Mapa } from '../motor/mapa';
import { concluirRound, decidir, ehPistola, novaPartida, prepararRound, rating, type Decisao, type EstadoPartida, type RoundPreparado, type TimePartida } from '../motor/partida';
import { Round } from '../motor/round';
import { resumir, type Resumo } from '../motor/resumo';
import { AoVivo, type Gravacao } from './AoVivo';
import { atualizacao } from './atualizacao';
import { imagemDe, mapaDe } from './mapas';
import { Tatica } from './Tatica';
import { useTaticas } from './taticas';
import { Retrato } from './Retrato';
import { FIM_GUIA, Guia } from './Guia';
import { ligarSom } from '../som/som';

/** O auxiliar comanda o mapa inteiro no mesmo motor da partida ao vivo, sem travar a tela. */
export async function auxiliarJoga(inicial: EstadoPartida, andamento: (p: EstadoPartida) => void): Promise<EstadoPartida> {
  let p = inicial;
  const mapa = new Mapa(mapaDe(p.mapa));
  while (p.vencedor === null) {
    const prep = prepararRound(p, decidir(p, 0)), r = new Round(mapa, prep.entrada), res = r.rodar();
    p = concluirRound(p, prep, res, r.bonecos.map((b) => ({ id: b.c.id, vivo: b.vivo, colete: b.colete, granadas: b.granadas, arma: b.c.arma, kit: b.c.kit })));
    andamento(p);
    await new Promise((ok) => setTimeout(ok, 0));
  }
  return p;
}

export function criarPartida(meu: TimePartida, rival: TimePartida, mapa: string): EstadoPartida {
  const semente = crypto.getRandomValues(new Int32Array(1))[0]!;
  return novaPartida(mapa, meu, rival, semente, semente % 2 === 0 ? 'TR' : 'CT');
}

interface PropsJogo { inicial: EstadoPartida; sair(p: EstadoPartida): void; /** Onde guardar a cada round. Sem isto, é partida avulsa. */ guardar?(p: EstadoPartida): void; voltarPara?: string }
export function Jogo({ inicial, sair, guardar, voltarPara = 'Voltar ao início' }: PropsJogo) {
  const [p, setP] = useState(inicial), minhas = useTaticas();
  const [prefs, setPrefs] = useState<Preferencias>({ ...PREFS, guia: FIM_GUIA });
  const [prep, setPrep] = useState<RoundPreparado | null>(null);
  const [resumo, setResumo] = useState<Resumo | null>(null);
  /** O último round inteiro, com o placar de antes dele. Fica só na memória. */
  const [fita, setFita] = useState<{ p: EstadoPartida; g: Gravacao } | null>(null);
  const [revendo, setRevendo] = useState(false);

  // Esconder o rival vale só para a partida aberta: guardado, parecia que o adversário tinha sumido.
  useEffect(() => { void lerPrefs().then((g) => setPrefs({ ...g, soMeuTime: false })); }, []);
  useEffect(() => ligarSom(prefs.som), [prefs.som]);
  useEffect(() => { atualizacao.definirPartida(true); return () => atualizacao.definirPartida(false); }, []);
  useEffect(() => { if (guardar) guardar(p); else void guardarPartida(p.vencedor === null ? p : null); }, [p]);
  useLayoutEffect(() => scrollTo(0, 0), [prep, resumo, revendo]);
  const mudarPrefs = (n: Preferencias) => { setPrefs(n); void guardarPrefs(n); };

  if (prep && !resumo)
    return <AoVivo key={p.round} p={p} prep={prep} mapa={mapaDe(p.mapa)} imagem={imagemDe(p.mapa)} prefs={prefs} mudarPrefs={mudarPrefs}
      terminou={(f, g) => {
        const nicks = [...prep.entrada.tr, ...prep.entrada.ct].map((c) => c.nick);
        const meu = prep.entrada.tr[0]!.id === p.times[0].jogadores[0]!.id ? 'TR' : 'CT';
        setResumo(resumir(meu, prep, f.resultado, g.eventos, nicks));
        setFita({ p, g });
        setP(concluirRound(p, prep, f.resultado, f.sobras));
      }} />;

  if (revendo && fita && prep)
    return <AoVivo key={`r${fita.p.round}`} p={fita.p} prep={prep} mapa={mapaDe(p.mapa)} imagem={imagemDe(p.mapa)} prefs={prefs} mudarPrefs={mudarPrefs} gravacao={fita.g} fechar={() => setRevendo(false)} />;

  if (resumo && prep) {
    const ult = p.historico.at(-1)!;
    const seguir = () => { setResumo(null); setPrep(null); setFita(null); };
    const m = [...prep.entrada.tr, ...prep.entrada.ct][resumo.melhor]!, tm = p.times.find((t) => t.jogadores.some((j) => j.id === m.id))!;
    return (
      <main class="tela resumo">
        <Cartaz p={p} venci={ult.venci} titulo={resumo.titulo} />
        <Tira p={p} />
        <Guia tela="resumo" prefs={prefs} mudarPrefs={mudarPrefs} />
        <section class="melhor" style={{ '--cor': tm.cor }}><Retrato id={m.id} cor={tm.cor} /><div><small>Quem decidiu</small><b>{m.nick}</b><span>{resumo.destaque.slice(m.nick.length + 2)}</span></div></section>
        <dl class="motivos">
          <div><dt>Por quê</dt><dd>{resumo.porque}</dd></div>
          <div><dt>Auxiliar</dt><dd>{resumo.conselho}</dd></div>
        </dl>
        {p.vencedor === null && p.round > 1 && (ehPistola(p.round) || p.round > 24 && (p.round - 25) % 3 === 0) && <p class="nota">{p.round > 24 ? 'Prorrogação: ' : ''}Os times trocam de lado ou recomeçam a economia agora.</p>}
        <div class="rodape"><button onClick={() => setRevendo(true)}>Rever o round</button><button class="principal" onClick={seguir}>{p.vencedor === null ? 'Próximo round' : 'Ver resultado final'}</button></div>
      </main>
    );
  }
  if (p.vencedor !== null) return <Final p={p} texto={voltarPara} sair={() => sair(p)} />;
  return <Tatica key={p.round} p={p} minhas={minhas} prefs={prefs} mudarPrefs={mudarPrefs} mudar={setP} sair={() => sair(p)} jogar={(d: Decisao) => setPrep(prepararRound(p, d))} />;
}

function Cartaz({ p, venci, titulo, final }: { p: EstadoPartida; venci: boolean; titulo: string; final?: boolean }) {
  return (
    <header class={`cartaz ${venci ? 'bom' : 'ruim'}`}>
      <p class={`selo ${venci ? 'bom' : 'ruim'}`}>{titulo}</p>
      <p class="grande" data-testid={final ? 'placar-final' : undefined}>{p.placar[0]} <span>a</span> {p.placar[1]}</p>
      <p class="confronto"><b>{p.times[0].nome}</b><b style={{ textAlign: 'left' }}>{p.times[1].nome}</b></p>
    </header>
  );
}
function Tira({ p }: { p: EstadoPartida }) {
  return <ol class="tira" aria-label="Rounds jogados">{p.historico.map((h) => <li key={h.n} class={`${h.venci ? 'v' : 'd'}${h.n === 13 ? ' troca' : ''}`} title={`Round ${h.n}`}>{h.venci ? 'V' : 'D'}</li>)}</ol>;
}
function Final({ p, texto, sair }: { p: EstadoPartida; texto: string; sair(): void }) {
  const m = p.times.flatMap((t) => t.jogadores.map((j) => ({ t, j, e: p.estat[j.id]!, r: rating(p.estat[j.id]!) }))).sort((a, b) => b.r - a.r)[0]!;
  return (
    <main class="tela resumo">
      <Cartaz p={p} venci={p.vencedor === 0} titulo={p.vencedor === 0 ? 'Vitória' : 'Derrota'} final />
      <Tira p={p} />
      <section><h2>Melhor em campo</h2><div class="melhor" style={{ '--cor': m.t.cor }}><Retrato id={m.j.id} cor={m.t.cor} /><div><b>{m.j.nick}</b><span>{m.t.nome}, {m.e.kills} abates e {m.e.mortes} mortes</span></div><strong>{m.r.toFixed(2).replace('.', ',')}</strong></div></section>
      {p.times.map((t) => (
        <table key={t.id}>
          <caption style={{ color: t.cor }}>{t.nome}</caption>
          <thead><tr><th>Jogador</th><th>K</th><th>M</th><th>ADR</th><th>Rating</th></tr></thead>
          <tbody>{t.jogadores.map((j) => ({ j, e: p.estat[j.id]! })).sort((a, b) => rating(b.e) - rating(a.e)).map(({ j, e }) => (
            <tr key={j.id}><td>{j.nick}</td><td>{e.kills}</td><td>{e.mortes}</td><td>{Math.round(e.dano / e.rounds)}</td><td><b>{rating(e).toFixed(2).replace('.', ',')}</b></td></tr>
          ))}</tbody>
        </table>
      ))}
      <div class="rodape"><button class="principal" onClick={sair}>{texto}</button></div>
    </main>
  );
}
