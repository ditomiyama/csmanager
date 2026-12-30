import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MapaJson } from '../motor/mapa';
import { lado, type EstadoPartida, type RoundPreparado } from '../motor/partida';
import type { FimDoWorker, Quadro } from '../motor/quadro';
import { ARMAS, type ArmaId, type Evento, type Ordem } from '../motor/tipos';
import type { Pedido, Resposta } from '../motor/worker';
import { cameraInicial, carregarFundo, desenharQuadro, escalaBase, prender, seguirAcao, type Camera } from '../render/cena';
import { CURTO } from './armas';
import { Arma, Granadas } from './Icones';
import { Retrato } from './Retrato';
import type { Preferencias } from '../dados/save';

interface Props {
  p: EstadoPartida; prep: RoundPreparado; mapa: MapaJson; imagem: string; prefs: Preferencias;
  mudarPrefs(p: Preferencias): void; terminou(f: FimDoWorker, ev: Evento[]): void;
}
const ORDENS: Record<'TR' | 'CT', [Ordem, string][]> = {
  TR: [['executa', 'Executa agora'], ['rotaciona', 'Rotaciona'], ['segura', 'Segura o pós-plant'], ['salva', 'Recua e salva']],
  CT: [['rotaciona', 'Rotaciona'], ['executa', 'Entra no retake'], ['segura', 'Fica no bomb'], ['salva', 'Recua e salva']],
};
const relogio = (s: number) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;

export function AoVivo({ p, prep, mapa, imagem, prefs, mudarPrefs, terminou }: Props) {
  const tela = useRef<HTMLCanvasElement>(null);
  const meuLado = lado(p, 0), t0 = meuLado === 'TR' ? 0 : 1;
  const comb = [...prep.entrada.tr, ...prep.entrada.ct], nicks = comb.map((c) => c.nick);
  const corTR = p.times[t0]!.cor, corCT = p.times[t0 === 0 ? 1 : 0]!.cor;
  const [painel, setPainel] = useState<{ q: Quadro; feed: Extract<Evento, { tipo: 'kill' }>[]; k: number[] } | null>(null);
  const [pausado, setPausado] = useState(false);
  const [ordens, setOrdens] = useState<Ordem[]>([]);
  const [auto, setAuto] = useState(true);
  const [acabou, setAcabou] = useState(false);
  const ctl = useRef({ vel: prefs.velocidade as number, pausado: false, pular: false, soMeu: prefs.soMeuTime });
  ctl.current.vel = prefs.velocidade; ctl.current.pausado = pausado; ctl.current.soMeu = prefs.soMeuTime;
  const cam = useRef<Camera>(null as unknown as Camera);
  const fundo = useMemo(() => carregarFundo(mapa, imagem), [mapa, imagem]);
  cam.current ??= cameraInicial(fundo);
  cam.current.auto = auto;
  const worker = useRef<Worker | null>(null);
  const pedir = (m: Pedido) => worker.current?.postMessage(m);

  useEffect(() => {
    const w = new Worker(new URL('../motor/worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    const quadros: Quadro[] = [], eventos: Evento[] = [];
    let fim: FimDoWorker | null = null, esperando = false, pos = 0, antes = performance.now(), id = 0, ultimoPainel = 0, vivo = true;
    let tFim = 0, tapado: number[][] = [];
    w.onmessage = (m: MessageEvent<Resposta>) => {
      esperando = false;
      quadros.push(...m.data.quadros); eventos.push(...m.data.eventos); fim = m.data.fim ?? fim;
    };
    pedir({ tipo: 'iniciar', mapa, entrada: prep.entrada });
    const cores = comb.map((_, i) => (i < 5 ? corTR : corCT));
    const meu = meuLado === 'TR' ? [0, 1, 2, 3, 4] : [5, 6, 7, 8, 9];
    const passo = (agora: number) => {
      if (!vivo) return;
      id = requestAnimationFrame(passo);
      const dt = Math.min(0.1, (agora - antes) / 1000), c = ctl.current;
      antes = agora;
      if (c.pular && fim) pos = Math.max(pos, quadros.length - 24);
      // Fica pouco à frente do que se vê, para a ordem do técnico valer logo.
      if (!fim && !esperando && (c.pular || quadros.length - pos < 10 + 8 * c.vel)) { esperando = true; w.postMessage({ tipo: 'ate', tick: c.pular ? 1e6 : quadros.length + 16 * c.vel } satisfies Pedido); }
      if (!quadros.length) return;
      if (!c.pausado) pos = Math.min(pos + dt * 20 * (c.pular ? 1 : c.vel), quadros.length - 1);
      const i = Math.floor(pos), q0 = quadros[i]!, q1 = quadros[Math.min(i + 1, quadros.length - 1)]!;
      const cv = tela.current;
      if (cv) {
        const dpr = Math.min(2, devicePixelRatio || 1), l = cv.clientWidth, a = cv.clientHeight;
        if (cv.width !== Math.round(l * dpr) || cv.height !== Math.round(a * dpr)) { cv.width = Math.round(l * dpr); cv.height = Math.round(a * dpr); }
        const g = cv.getContext('2d')!;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        seguirAcao(cam.current, q0, eventos, fundo, dt, l, a);
        desenharQuadro(g, l, a, fundo, q0, q1, pos - i, eventos, cam.current, { cores, nicks, ids: comb.map((x) => x.id), meu, soMeuTime: c.soMeu, tapado });
      }
      if (agora - ultimoPainel > 120) {
        ultimoPainel = agora;
        if (cv) { const o = cv.getBoundingClientRect(); tapado = [...cv.closest('main')!.querySelectorAll('.placar, .vivos, .feed li, .equipe, .ordens button, .controles')].map((e) => { const r = e.getBoundingClientRect(); return [r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top]; }); }
        const k = new Array<number>(10).fill(0);
        for (const e of eventos) if (e.tipo === 'kill' && e.t <= q0.t && e.de >= 0) k[e.de]!++;
        setPainel({ k, q: q0, feed: eventos.filter((e): e is Extract<Evento, { tipo: 'kill' }> => e.tipo === 'kill' && e.t <= q0.t && e.t > q0.t - 110).slice(-4) });
      }
      if (fim && i >= quadros.length - 1) {
        tFim += dt;
        if (tFim > 1) { vivo = false; setAcabou(true); terminou(fim, eventos); }
      }
    };
    id = requestAnimationFrame(passo);
    return () => { vivo = false; cancelAnimationFrame(id); w.terminate(); };
  }, []);

  // Zoom por pinça, roda do mouse e arrastar.
  const dedos = useRef(new Map<number, { x: number; y: number }>());
  const aoMover = (e: PointerEvent) => {
    const d = dedos.current, ant = d.get(e.pointerId);
    if (!ant) return;
    const cv = tela.current!, base = escalaBase(fundo, cv.clientWidth, cv.clientHeight), c = cam.current;
    if (d.size === 1) { c.x -= (e.clientX - ant.x) / (base * c.z); c.y -= (e.clientY - ant.y) / (base * c.z); if (auto) setAuto(false); }
    else if (d.size === 2) {
      const o = [...d.entries()].find(([k]) => k !== e.pointerId)![1];
      const a = Math.hypot(ant.x - o.x, ant.y - o.y), b = Math.hypot(e.clientX - o.x, e.clientY - o.y);
      if (a > 0) c.z = Math.max(1, Math.min(4, c.z * (b / a)));
      if (auto) setAuto(false);
    }
    prender(c, fundo, cv.clientWidth, cv.clientHeight);
    d.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const q = painel?.q, vivos = (tr: boolean) => q?.b.filter((b, i) => b.v > 0 && i < 5 === tr).length ?? 5;
  const time = (tr: boolean): 0 | 1 => (tr ? t0 : t0 === 0 ? 1 : 0);
  const equipe = (tr: boolean) => (
    <section class={`equipe ${tr ? 'TR' : 'CT'}`}>
      <h2>{p.times[time(tr)]!.nome}</h2>
      <ul>
        {comb.map((c, i) => {
          if (i < 5 !== tr) return null;
          const b = q?.b[i], vida = b?.v ?? 100, e = p.estat[c.id], ordem = p.times[time(tr)]!.jogadores.findIndex((x) => x.id === c.id);
          return (
            <li key={c.id} class={vida <= 0 ? 'morto' : vida <= 30 ? 'fraco' : ''}>
              <Retrato id={c.id} cor={tr ? corTR : corCT} />
              <b>{c.nick}</b>
              <Arma id={b?.arma ?? c.arma} />
              <span class="nome-arma">{CURTO[b?.arma ?? c.arma]}</span>
              <span class="kd">{(e?.kills ?? 0) + (painel?.k[i] ?? 0)}/{(e?.mortes ?? 0) + (vida <= 0 ? 1 : 0)}</span>
              <span class="grana">${(prep.compras[time(tr)].dinheiro[ordem] ?? 0).toLocaleString('pt-BR')}</span>
              <Granadas g={vida > 0 ? b?.g ?? c.granadas : []} />
              <strong>{vida <= 0 ? 'fora' : vida}</strong>
              <i style={{ width: `${vida}%` }} />
            </li>
          );
        })}
      </ul>
    </section>
  );
  const meuTR = meuLado === 'TR';
  return (
    <main class="aovivo">
      <header class="placar">
        <div class={meuLado}><span>{p.times[0].nome}</span><b>{p.placar[0]}</b></div>
        <p><small>Round {p.round}</small><strong class={q?.c4.plantada ? 'c4' : ''} data-testid="relogio">{q?.c4.plantada ? 'C4 ' : ''}{relogio(q?.resta ?? 115)}</strong></p>
        <div class={meuTR ? 'CT' : 'TR'}><b>{p.placar[1]}</b><span>{p.times[1].nome}</span></div>
        <p class="vivos"><b class={meuLado}>{vivos(meuTR)}</b> contra <b class={meuTR ? 'CT' : 'TR'}>{vivos(!meuTR)}</b></p>
      </header>
      <div class="palco">
        <canvas ref={tela} aria-label="Partida vista de cima"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }}
          onPointerMove={aoMover} onPointerUp={(e) => dedos.current.delete(e.pointerId)} onPointerCancel={(e) => dedos.current.delete(e.pointerId)}
          onWheel={(e) => { cam.current.z = Math.max(1, Math.min(4, cam.current.z * (e.deltaY < 0 ? 1.15 : 0.87))); setAuto(false); }} />
        <ol class="feed">
          {painel?.feed.map((k) => (
            <li key={`${k.t}-${k.em}`}><b class={k.de < 5 ? 'TR' : 'CT'}>{k.de >= 0 ? nicks[k.de] : 'C4'}</b> {k.arma in ARMAS ? <Arma id={k.arma as ArmaId} /> : { he: 'HE', molotov: 'fogo' }[k.arma] ?? ''}{k.hs && <svg class="hs" viewBox="0 0 20 20" role="img" aria-label="na cabeça"><circle cx="10" cy="10" r="6" /><path d="M10 1v5M10 14v5M1 10h5M14 10h5" /></svg>} <b class={k.em < 5 ? 'TR' : 'CT'}>{nicks[k.em]}</b></li>
          ))}
        </ol>
        {!auto && <button class="recentrar" onClick={() => setAuto(true)}>Câmera automática</button>}
      </div>
      <div class="equipes">{equipe(meuTR)}{equipe(!meuTR)}</div>
      <div class="ordens" aria-label="Ordens rápidas">
        {ORDENS[meuLado].map(([o, n]) => (
          <button key={o} class={ordens.includes(o) ? 'ativo' : ''} disabled={acabou || ordens.length >= 2 || ordens.includes(o) || (o === 'salva' && prep.entrada.tudoOuNada?.[meuLado])} onClick={() => { setOrdens([...ordens, o]); pedir({ tipo: 'ordem', lado: meuLado, ordem: o }); }}>{n}</button>
        ))}
        <p>{ordens.length < 2 ? `${2 - ordens.length} ${ordens.length ? 'ordem restante' : 'ordens restantes'}` : 'Ordens usadas neste round'}{prep.entrada.tudoOuNada?.[meuLado] ? '. Round decisivo: sem salvar' : ''}</p>
      </div>
      <div class="controles">
        <button onClick={() => setPausado(!pausado)}>{pausado ? 'Continuar' : 'Pausar'}</button>
        {([1, 2, 4] as const).map((v) => <button key={v} class={prefs.velocidade === v ? 'ativo' : ''} aria-pressed={prefs.velocidade === v} onClick={() => mudarPrefs({ ...prefs, velocidade: v })}>{v}x</button>)}
        <button onClick={() => { ctl.current.pular = true; setPausado(false); }}>Pular</button>
        <button class={prefs.soMeuTime ? 'ativo' : ''} aria-pressed={prefs.soMeuTime} onClick={() => mudarPrefs({ ...prefs, soMeuTime: !prefs.soMeuTime })}>Só o que vemos</button>
      </div>
    </main>
  );
}
