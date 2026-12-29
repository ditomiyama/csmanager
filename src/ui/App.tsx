import { useEffect, useState } from 'preact/hooks';
import { registerSW } from 'virtual:pwa-register';
import { lerPartida } from '../dados/save';
import type { EstadoPartida } from '../motor/partida';
import { atualizacao } from './atualizacao';
import { Jogo, criarPartida } from './Jogo';
import { Times } from './Times';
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
  const [escolhendo, setEscolhendo] = useState(false);
  const [dados, setDados] = useState<Atual | null>(null);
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

  if (partida) return <Jogo inicial={partida} sair={() => { setEscolhendo(false); setPartida(null); }} />;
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
      <section class="estado">
        {salva && <button class="principal" onClick={() => setPartida(salva)}>Continuar: {salva.placar[0]} a {salva.placar[1]}, round {salva.round}</button>}
        <button class={salva ? 'largo' : 'principal'} disabled={!dados} onClick={() => setEscolhendo(true)}>{salva ? 'Nova partida' : 'Escolher time e jogar'}</button>
        {dados && <p class="data">Dados de {dados.data.split('-').reverse().join('/')}</p>}
        {semDados && <p>Não foi possível baixar os times. Conecte à internet na primeira vez.</p>}
        <p>Em construção: por enquanto há partidas avulsas no mapa Poço dos Ventos. A carreira ainda não existe.</p>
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
      <footer>
        <p>Jogo de fã, sem vínculo com Valve, HLTV, times ou jogadores.</p>
        <p>Versão {__VERSAO__}</p>
      </footer>
    </main>
  );
}
