import { useEffect, useState } from 'preact/hooks';
import miragem from '../../mapas/miragem.json';
import { PREFS, guardarPartida, guardarPrefs, lerPrefs, type Preferencias } from '../dados/save';
import { Mapa, type MapaJson } from '../motor/mapa';
import { concluirRound, decidir, ehPistola, novaPartida, prepararRound, rating, type Decisao, type EstadoPartida, type RoundPreparado, type TimePartida } from '../motor/partida';
import { Round } from '../motor/round';
import { resumir, type Resumo } from '../motor/resumo';
import { AoVivo } from './AoVivo';
import { atualizacao } from './atualizacao';
import { Tatica } from './Tatica';

/** O auxiliar comanda o mapa inteiro no mesmo motor da partida ao vivo, sem travar a tela. */
export async function auxiliarJoga(inicial: EstadoPartida, andamento: (p: EstadoPartida) => void): Promise<EstadoPartida> {
  let p = inicial;
  const mapa = new Mapa(MAPAS[p.mapa]!);
  while (p.vencedor === null) {
    const prep = prepararRound(p, decidir(p, 0)), r = new Round(mapa, prep.entrada), res = r.rodar();
    p = concluirRound(p, prep, res, r.bonecos.map((b) => ({ id: b.c.id, vivo: b.vivo, colete: b.colete, granadas: b.granadas, arma: b.c.arma })));
    andamento(p);
    await new Promise((ok) => setTimeout(ok, 0));
  }
  return p;
}
const MAPAS: Record<string, MapaJson> = { miragem: miragem as unknown as MapaJson };

export function criarPartida(meu: TimePartida, rival: TimePartida): EstadoPartida {
  const semente = crypto.getRandomValues(new Int32Array(1))[0]!;
  return novaPartida('miragem', meu, rival, semente, semente % 2 === 0 ? 'TR' : 'CT');
}

interface PropsJogo { inicial: EstadoPartida; sair(p: EstadoPartida): void; /** Onde guardar a cada round. Sem isto, é partida avulsa. */ guardar?(p: EstadoPartida): void; voltarPara?: string }
export function Jogo({ inicial, sair, guardar, voltarPara = 'Voltar ao início' }: PropsJogo) {
  const [p, setP] = useState(inicial);
  const [prefs, setPrefs] = useState<Preferencias>(PREFS);
  const [prep, setPrep] = useState<RoundPreparado | null>(null);
  const [resumo, setResumo] = useState<Resumo | null>(null);

  useEffect(() => { void lerPrefs().then(setPrefs); }, []);
  useEffect(() => { atualizacao.definirPartida(true); return () => atualizacao.definirPartida(false); }, []);
  useEffect(() => { if (guardar) guardar(p); else void guardarPartida(p.vencedor === null ? p : null); }, [p]);
  const mudarPrefs = (n: Preferencias) => { setPrefs(n); void guardarPrefs(n); };

  if (prep && !resumo)
    return <AoVivo key={p.round} p={p} prep={prep} mapa={MAPAS[p.mapa]!} prefs={prefs} mudarPrefs={mudarPrefs}
      terminou={(f, ev) => {
        const nicks = [...prep.entrada.tr, ...prep.entrada.ct].map((c) => c.nick);
        const meu = prep.entrada.tr[0]!.id === p.times[0].jogadores[0]!.id ? 'TR' : 'CT';
        setResumo(resumir(meu, prep, f.resultado, ev, nicks));
        setP(concluirRound(p, prep, f.resultado, f.sobras));
      }} />;

  if (resumo) {
    const ult = p.historico.at(-1)!;
    const seguir = () => { setResumo(null); setPrep(null); };
    return (
      <main class="tela resumo">
        <p class={`selo ${ult.venci ? 'bom' : 'ruim'}`}>{resumo.titulo}</p>
        <p class="grande">{p.placar[0]} <span>a</span> {p.placar[1]}</p>
        <Tira p={p} />
        <dl>
          <dt>Por quê</dt><dd>{resumo.porque}</dd>
          <dt>Quem decidiu</dt><dd>{resumo.destaque}</dd>
          <dt>Auxiliar</dt><dd>{resumo.conselho}</dd>
        </dl>
        {p.vencedor === null && p.round > 1 && (ehPistola(p.round) || p.round > 24 && (p.round - 25) % 3 === 0) && <p class="nota">{p.round > 24 ? 'Prorrogação: ' : ''}Os times trocam de lado ou recomeçam a economia agora.</p>}
        <div class="rodape"><button class="principal" onClick={seguir}>{p.vencedor === null ? 'Próximo round' : 'Ver resultado final'}</button></div>
      </main>
    );
  }
  if (p.vencedor !== null) return <Final p={p} texto={voltarPara} sair={() => sair(p)} />;
  return <Tatica key={p.round} p={p} prefs={prefs} mudarPrefs={mudarPrefs} mudar={setP} sair={() => sair(p)} jogar={(d: Decisao) => setPrep(prepararRound(p, d))} />;
}

function Tira({ p }: { p: EstadoPartida }) {
  return <ol class="tira" aria-label="Rounds jogados">{p.historico.map((h) => <li key={h.n} class={h.venci ? 'v' : 'd'} title={`Round ${h.n}`}>{h.venci ? 'V' : 'D'}</li>)}</ol>;
}
function Final({ p, texto, sair }: { p: EstadoPartida; texto: string; sair(): void }) {
  return (
    <main class="tela resumo">
      <p class={`selo ${p.vencedor === 0 ? 'bom' : 'ruim'}`}>{p.vencedor === 0 ? 'Vitória' : 'Derrota'}</p>
      <p class="grande" data-testid="placar-final">{p.placar[0]} <span>a</span> {p.placar[1]}</p>
      <Tira p={p} />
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
