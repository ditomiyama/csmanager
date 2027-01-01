import { useEffect, useLayoutEffect, useMemo, useState } from 'preact/hooks';
import { registerSW } from 'virtual:pwa-register';
import { lerPartida, type Espaco } from '../dados/save';
import type { EstadoPartida } from '../motor/partida';
import { atualizacao } from './atualizacao';
import { Jogo, criarPartida } from './Jogo';
import { PacoteCS2 } from './PacoteCS2';
import { carregarMapas, imagemDe, mapaDaVez, mapaDe, mapasParaJogar } from './mapas';
import { Times } from './Times';
import { Carreira } from './Carreira';
import { MinhasTaticas } from './MinhasTaticas';
import { Espacos } from './Espacos';
import { NovaCarreira } from './NovaCarreira';
import './carreira.css';
import type { Carreira as EstadoCarreira } from '../carreira/tipos';
import { carregarAtual } from '../dados/carregar';
import { nomearAtual } from '../dados/reais';
import type { Atual } from '../dados/formato';

interface EventoInstalar extends Event {
  prompt(): Promise<void>;
}

const ehIphone = /iPhone|iPad|iPod/.test(navigator.userAgent);
const jaInstalado = () =>
  matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

let aplicarAtualizacao: (recarregar?: boolean) => Promise<void> = async () => {};

export function App() {
  const [aviso, setAviso] = useState(false);
  const [offlinePronto, setOfflinePronto] = useState(false);
  const [conectado, setConectado] = useState(navigator.onLine);
  const [instalar, setInstalar] = useState<EventoInstalar | null>(null);

  const [partida, setPartida] = useState<EstadoPartida | null>(null);
  const [salva, setSalva] = useState<EstadoPartida | null>(null);
  const [carreira, setCarreira] = useState<{ e: Espaco; c: EstadoCarreira; jogar: boolean } | null>(null);
  const [nova, setNova] = useState<Espaco | null>(null);
  const [escolhendo, setEscolhendo] = useState(false);
  const [taticas, setTaticas] = useState(false);
  const [doDia, setDoDia] = useState<Atual | null>(null);
  const [mapas, setMapas] = useState<number | null>(null);
  useEffect(() => { void carregarMapas().then(() => setMapas(0)); }, []);
  const dados = useMemo(() => doDia && mapas !== null ? nomearAtual(doDia) : null, [doDia, mapas]);
  const [semDados, setSemDados] = useState(false);
  useEffect(() => { void carregarAtual().then((d) => { setDoDia(d); setSemDados(!d); }); }, [conectado]);

  useEffect(() => { if (!partida && mapas !== null) void lerPartida().then(setSalva); }, [partida, mapas]);
  useEffect(() => {
    aplicarAtualizacao = registerSW({ onNeedRefresh: () => atualizacao.novaVersao() });
    navigator.serviceWorker?.ready.then(() => setOfflinePronto(true));
    const parar = atualizacao.ouvir(setAviso);
    const rede = () => setConectado(navigator.onLine);
    const antes = (e: Event) => {
      e.preventDefault();
      setInstalar(e as EventoInstalar);
    };
    addEventListener('online', rede);
    addEventListener('offline', rede);
    addEventListener('beforeinstallprompt', antes);
    return () => {
      parar();
      removeEventListener('online', rede);
      removeEventListener('offline', rede);
      removeEventListener('beforeinstallprompt', antes);
    };
  }, []);

  // Toda tela abre do começo, mesmo que a anterior estivesse rolada.
  useLayoutEffect(() => scrollTo(0, 0), [!!partida, !!carreira, !!nova, escolhendo, taticas]);

  // O mapa precisa estar na mão antes de abrir qualquer jogo.
  if (mapas === null) return <main class="inicio" aria-busy="true" />;
  if (partida) return <Jogo inicial={partida} sair={() => { setEscolhendo(false); setPartida(null); }} />;
  if (carreira) return <Carreira inicial={carreira.c} espaco={carreira.e} dados={dados} jogarJa={carreira.jogar} sair={() => { setCarreira(null); scrollTo(0, 0); }} />;
  if (nova && dados) return <NovaCarreira dados={dados} voltar={() => setNova(null)} comecar={(c, jogar) => { setCarreira({ e: nova, c, jogar }); setNova(null); scrollTo(0, 0); }} />;
  if (escolhendo && dados) return <Times dados={dados} apaga={salva !== null} voltar={() => setEscolhendo(false)} jogar={(meu, rival, mapa) => setPartida(criarPartida(meu, rival, mapa))} />;
  if (taticas) return <MinhasTaticas voltar={() => { setTaticas(false); scrollTo(0, 0); }} />;
  return (
    <main class="inicio">
      {aviso && (
        <div class="aviso" role="status">
          <span>Nova versão disponível</span>
          <button class="principal" onClick={() => aplicarAtualizacao(true)}>Atualizar</button>
        </div>
      )}
      <header class="capa">
        <img src={imagemDe(mapaDaVez())} alt="" />
        <small>{mapaDe(mapaDaVez()).nome}</small>
        <h1>CS Manager</h1>
        <p class="lema">Você não atira. Você decide o round.</p>
      </header>
      <Espacos podeCriar={dados !== null} pacote={mapas} abrir={(e, c) => setCarreira({ e, c, jogar: false })} criar={(e) => { setNova(e); scrollTo(0, 0); }} />
      <section class="estado">
        <h2>Partida avulsa</h2>
        {salva && <button class="largo" onClick={() => setPartida(salva)}>Continuar: {salva.placar[0]} a {salva.placar[1]}, round {salva.round}</button>}
        <button class="largo" disabled={!dados} onClick={() => setEscolhendo(true)}>{salva ? 'Nova partida' : 'Escolher time e jogar'}</button>
        <button class="largo" onClick={() => { setTaticas(true); scrollTo(0, 0); }}>Minhas táticas</button>
        {dados && <p class="data">Dados de {dados.data.split('-').reverse().join('/')}</p>}
        {semDados && <p>Não foi possível baixar os times. Conecte à internet na primeira vez.</p>}
        <p>{mapasParaJogar().length > 1 ? 'Na partida avulsa você escolhe o mapa. Na carreira, eles saem do veto.' : `Toda partida é no mapa ${mapasParaJogar()[0]!.nome}.`}</p>
        {instalar && !jaInstalado() && (
          <button class="largo" onClick={() => instalar.prompt().then(() => setInstalar(null))}>
            Instalar no aparelho
          </button>
        )}
        {ehIphone && !jaInstalado() && (
          <p>Para instalar no iPhone: toque em Compartilhar e depois em Adicionar à Tela de Início.</p>
        )}
        <p class="sinal" data-testid="estado-offline">
          {!conectado ? 'Sem internet, usando a cópia do aparelho' : offlinePronto ? 'Pronto para abrir sem internet' : 'Guardando cópia para uso sem internet'}
        </p>
      </section>
      <PacoteCS2 mudou={() => setMapas((n) => (n ?? 0) + 1)} />
      <footer>
        <p>Jogo de fã, sem vínculo com Valve, HLTV, times ou jogadores.</p>
        <p>Versão {__VERSAO__}</p>
      </footer>
    </main>
  );
}
