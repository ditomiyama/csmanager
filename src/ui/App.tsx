import { useEffect, useState } from 'preact/hooks';
import { registerSW } from 'virtual:pwa-register';
import { lerPartida, type Espaco } from '../dados/save';
import type { EstadoPartida } from '../motor/partida';
import { atualizacao } from './atualizacao';
import { Jogo, criarPartida } from './Jogo';
import { PacoteCS2 } from './PacoteCS2';
import { carregarMapas, nomesDoPacote } from './mapas';
import { Times } from './Times';
import { Carreira } from './Carreira';
import { Espacos } from './Espacos';
import { NovaCarreira } from './NovaCarreira';
import './carreira.css';
import type { Carreira as EstadoCarreira } from '../carreira/tipos';
import { carregarAtual } from '../dados/carregar';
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
  const [dados, setDados] = useState<Atual | null>(null);
  const [mapas, setMapas] = useState<number | null>(null);
  useEffect(() => { void carregarMapas().then(() => setMapas(0)); }, []);
  const [semDados, setSemDados] = useState(false);
  useEffect(() => { void carregarAtual().then((d) => { setDados(d); setSemDados(!d); }); }, [conectado]);

  useEffect(() => { if (!partida) void lerPartida().then(setSalva); }, [partida]);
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

  // O mapa precisa estar na mão antes de abrir qualquer jogo.
  if (mapas === null) return <main class="inicio" aria-busy="true" />;
  if (partida) return <Jogo inicial={partida} sair={() => { setEscolhendo(false); setPartida(null); }} />;
  if (carreira) return <Carreira inicial={carreira.c} espaco={carreira.e} dados={dados} jogarJa={carreira.jogar} sair={() => { setCarreira(null); scrollTo(0, 0); }} />;
  if (nova && dados) return <NovaCarreira dados={dados} voltar={() => setNova(null)} comecar={(c, jogar) => { setCarreira({ e: nova, c, jogar }); setNova(null); scrollTo(0, 0); }} />;
  if (escolhendo && dados) return <Times dados={dados} apaga={salva !== null} voltar={() => setEscolhendo(false)} jogar={(meu, rival) => setPartida(criarPartida(meu, rival))} />;
  return (
    <main class="inicio">
      {aviso && (
        <div class="aviso" role="status">
          <span>Nova versão disponível</span>
          <button onClick={() => aplicarAtualizacao(true)}>Atualizar</button>
        </div>
      )}
      <header>
        <svg class="planta" viewBox="0 0 390 300" aria-hidden="true">
          <path class="parede" d="M0 70h120v60h70V40h200M0 215h85v-35h75v80h95v-70h135M255 95h70v45h-70z" />
          <path class="rota" d="M40 285C55 160 210 175 222 120S300 70 350 72" />
          <circle class="bomb" cx="350" cy="72" r="17" />
          <text x="350" y="78" text-anchor="middle">A</text>
        </svg>
        <h1>CS Manager</h1>
        <p class="lema">Você não atira. Você decide o round.</p>
      </header>
      <Espacos podeCriar={dados !== null} abrir={(e, c) => setCarreira({ e, c, jogar: false })} criar={(e) => { setNova(e); scrollTo(0, 0); }} />
      <section class="estado">
        <h2>Partida avulsa</h2>
        {salva && <button class="largo" onClick={() => setPartida(salva)}>Continuar: {salva.placar[0]} a {salva.placar[1]}, round {salva.round}</button>}
        <button class="largo" disabled={!dados} onClick={() => setEscolhendo(true)}>{salva ? 'Nova partida' : 'Escolher time e jogar'}</button>
        {dados && <p class="data">Dados de {dados.data.split('-').reverse().join('/')}</p>}
        {semDados && <p>Não foi possível baixar os times. Conecte à internet na primeira vez.</p>}
        <p>Em construção: toda partida é {nomesDoPacote().length ? `na ${nomesDoPacote()[0]}` : 'no Poço dos Ventos'} e ainda não há veto de mapas.</p>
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
