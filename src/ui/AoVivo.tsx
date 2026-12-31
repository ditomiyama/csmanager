import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MapaJson } from '../motor/mapa';
import { dist } from '../motor/mapa';
import { lado, type EstadoPartida, type RoundPreparado } from '../motor/partida';
import type { FimDoWorker, Quadro } from '../motor/quadro';
import { ARMAS, type ArmaId, type Evento, type Ordem } from '../motor/tipos';
import type { Pedido, Resposta } from '../motor/worker';
import { aproximar, cameraInicial, carregarFundo, desenharQuadro, escalaBase, prender, seguirAcao, type Camera } from '../render/cena';
import { fumacaDe, lembrados, vistoPor, type Lembrado } from '../render/visao';
import { CURTO } from './armas';
import { Arma, Granadas } from './Icones';
import { faixa, lances, type Faixa } from './lances';
import { malhaDe } from './mapas';
import { Retrato } from './Retrato';
import { Guia } from './Guia';
import { trilha } from '../som/som';
import type { Preferencias } from '../dados/save';

/** Tudo que aconteceu num round, para rever. */
export interface Gravacao { quadros: Quadro[]; eventos: Evento[] }
interface Props {
  p: EstadoPartida; prep: RoundPreparado; mapa: MapaJson; imagem: string; prefs: Preferencias;
  mudarPrefs(p: Preferencias): void; terminou?(f: FimDoWorker, g: Gravacao): void;
  /** Com uma gravação, a tela vira replay: linha do tempo no lugar das ordens. */
  gravacao?: Gravacao; fechar?(): void;
}
/** Só as ordens que fazem diferença naquele momento: antes e depois do plante. */
const ORDENS: Record<'TR' | 'CT', { antes: [Ordem, string][]; depois: [Ordem, string][] }> = {
  TR: { antes: [['vaiA', 'Ataca o A'], ['vaiB', 'Ataca o B'], ['segura', 'Segura o pós-plant'], ['salva', 'Recua e salva']], depois: [['segura', 'Segura o pós-plant'], ['salva', 'Recua e salva']] },
  CT: { antes: [['vaiA', 'Reforça o A'], ['vaiB', 'Reforça o B'], ['segura', 'Volta às posições'], ['salva', 'Recua e salva']], depois: [['executa', 'Entra no retake'], ['salva', 'Recua e salva']] },
};
interface Painel { q: Quadro; feed: Extract<Evento, { tipo: 'kill' }>[]; k: number[]; i: number; faixa: Faixa | null; /** TR: bomb em que o time já entrou. CT: há rotação em curso. */ foi: string | null; vistos: number }
const relogio = (s: number) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;

export function AoVivo({ p, prep, mapa, imagem, prefs, mudarPrefs, terminou, gravacao, fechar }: Props) {
  const tela = useRef<HTMLCanvasElement>(null);
  const meuLado = lado(p, 0), t0 = meuLado === 'TR' ? 0 : 1;
  const comb = [...prep.entrada.tr, ...prep.entrada.ct], nicks = comb.map((c) => c.nick);
  const corTR = p.times[t0]!.cor, corCT = p.times[t0 === 0 ? 1 : 0]!.cor;
  const [painel, setPainel] = useState<Painel | null>(null);
  const [pausado, setPausado] = useState(false);
  const [ordens, setOrdens] = useState<Ordem[]>([]);
  const [auto, setAuto] = useState(true);
  const [acabou, setAcabou] = useState(false);
  const [segue, setSegue] = useState<number | null>(null);
  const marcos = useMemo(() => (gravacao ? lances(gravacao.eventos, nicks) : []), [gravacao]);
  const ctl = useRef({ vel: prefs.velocidade as number, pausado: false, pular: false, soMeu: prefs.soMeuTime, ir: null as number | null });
  ctl.current.vel = prefs.velocidade; ctl.current.pausado = pausado; ctl.current.soMeu = prefs.soMeuTime;
  const cam = useRef<Camera>(null as unknown as Camera);
  const fundo = useMemo(() => carregarFundo(mapa, imagem), [mapa, imagem]);
  cam.current ??= cameraInicial(fundo);
  cam.current.auto = auto; cam.current.segue = segue;
  const worker = useRef<Worker | null>(null);
  const pedir = (m: Pedido) => worker.current?.postMessage(m);

  useEffect(() => {
    const w = gravacao ? null : new Worker(new URL('../motor/worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    const quadros: Quadro[] = gravacao?.quadros ?? [], eventos: Evento[] = gravacao?.eventos ?? [], malha = malhaDe(mapa);
    let fumaca: Uint8Array = new Uint8Array(0), tickFumaca = -1, visto: Uint8Array | undefined, lembra: Lembrado[] | undefined, tickVisto = -1;
    const bomb = (x: number, y: number) => (dist(x, y, ...mapa.bombs.A.centro) < dist(x, y, ...mapa.bombs.B.centro) ? 'A' : 'B');
    let fim: FimDoWorker | null = null, esperando = false, pos = 0, antes = performance.now(), id = 0, ultimoPainel = 0, vivo = true;
    let tFim = 0, tapado: number[][] = [];
    if (w) w.onmessage = (m: MessageEvent<Resposta>) => {
      esperando = false;
      quadros.push(...m.data.quadros); eventos.push(...m.data.eventos); fim = m.data.fim ?? fim;
    };
    pedir({ tipo: 'iniciar', mapa, entrada: prep.entrada });
    const ouvir = trilha(meuLado);
    const cores = comb.map((_, i) => (i < 5 ? corTR : corCT));
    const meu = meuLado === 'TR' ? [0, 1, 2, 3, 4] : [5, 6, 7, 8, 9];
    const passo = (agora: number) => {
      if (!vivo) return;
      id = requestAnimationFrame(passo);
      const dt = Math.min(0.1, (agora - antes) / 1000), c = ctl.current;
      antes = agora;
      if (c.pular && fim) pos = Math.max(pos, quadros.length - 24);
      // Fica pouco à frente do que se vê, para a ordem do técnico valer logo.
      if (w && !fim && !esperando && (c.pular || quadros.length - pos < 10 + 8 * c.vel)) { esperando = true; w.postMessage({ tipo: 'ate', tick: c.pular ? 1e6 : quadros.length + 16 * c.vel } satisfies Pedido); }
      if (!quadros.length) return;
      if (c.ir !== null) { pos = Math.max(0, Math.min(quadros.length - 1, c.ir)); c.ir = null; ultimoPainel = 0; }
      if (!c.pausado) pos = Math.min(pos + dt * 20 * (c.pular ? 1 : c.vel), quadros.length - 1);
      const i = Math.floor(pos), q0 = quadros[i]!, q1 = quadros[Math.min(i + 1, quadros.length - 1)]!;
      if (i !== tickFumaca) { tickFumaca = i; fumaca = fumacaDe(malha, q0); }
      if (!c.soMeu) { visto = undefined; lembra = undefined; tickVisto = -1; }
      else if (Math.floor(i / 4) !== tickVisto) { tickVisto = Math.floor(i / 4); visto = vistoPor(malha, q0, meu, fumaca); lembra = lembrados(quadros, i, meu); }
      const cv = tela.current;
      if (cv) {
        const dpr = Math.min(2, devicePixelRatio || 1), l = cv.clientWidth, a = cv.clientHeight;
        if (cv.width !== Math.round(l * dpr) || cv.height !== Math.round(a * dpr)) { cv.width = Math.round(l * dpr); cv.height = Math.round(a * dpr); }
        const g = cv.getContext('2d')!;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        seguirAcao(cam.current, q0, eventos, fundo, dt, l, a);
        // Com a visão só do time, o lado do som não entrega onde o rival está.
        const [ox, oy] = fundo.pr.inverso(cam.current.x, cam.current.y);
        ouvir(eventos, q0, c.vel, { x: ox, y: oy }, c.pular, c.soMeu);
        desenharQuadro(g, l, a, fundo, q0, q1, pos - i, eventos, cam.current, { cores, nicks, ids: comb.map((x) => x.id), meu, soMeuTime: c.soMeu, tapado, malha, fumaca, visto, lembrados: lembra });
      }
      if (agora - ultimoPainel > 120) {
        ultimoPainel = agora;
        if (cv) { const o = cv.getBoundingClientRect(); tapado = [...cv.closest('main')!.querySelectorAll('.feed li, .canto, .faixa')].map((e) => { const r = e.getBoundingClientRect(); return [r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top]; }); }
        const k = new Array<number>(10).fill(0);
        for (const e of eventos) if (e.tipo === 'kill' && e.t <= q0.t && e.de >= 0) k[e.de]!++;
        const avisos = eventos.filter((e) => e.tipo === 'fase' && e.t <= q0.t).map((e) => (e.tipo === 'fase' ? e.texto : ''));
        const foi = (meuLado === 'TR' ? avisos.filter((x) => /^(entrada|ordem:vai)/.test(x)).at(-1)?.match(/^entrada:(.)/)?.[1] : avisos.some((x) => /^(rotacao|ordem:vai)/.test(x)) ? 'sim' : null) ?? null;
        setPainel({ k, i, foi, faixa: faixa(eventos, q0, meuLado, nicks, bomb), vistos: meu.reduce((m, n) => m | (q0.b[n]!.v > 0 ? q0.b[n]!.ve : 0), 0), q: q0, feed: eventos.filter((e): e is Extract<Evento, { tipo: 'kill' }> => e.tipo === 'kill' && e.t <= q0.t && e.t > q0.t - 110).slice(-4) });
      }
      if (fim && i >= quadros.length - 1) {
        tFim += dt;
        // Um instante para ler quem venceu.
        if (tFim > (c.pular ? 0.8 : 1.8)) { vivo = false; setAcabou(true); terminou?.(fim, { quadros, eventos }); }
      }
    };
    id = requestAnimationFrame(passo);
    return () => { vivo = false; cancelAnimationFrame(id); w?.terminate(); };
  }, []);

  // Quem a câmera acompanhava caiu: volta a seguir a ação.
  const caiu = segue !== null && painel?.q.b[segue]!.v === 0;
  useEffect(() => { if (caiu) { setSegue(null); setAuto(true); } }, [caiu]);

  // Zoom por pinça, roda do mouse e arrastar.
  const dedos = useRef(new Map<number, { x: number; y: number }>()), toque = useRef<{ x: number; y: number } | null>(null);
  const soltar = () => { if (auto) setAuto(false); if (segue !== null) setSegue(null); };
  const seguir = (i: number) => { if (segue === i) { setSegue(null); setAuto(true); return; } setSegue(i); cam.current.z = Math.max(cam.current.z, 1.9); };
  const aoMover = (e: PointerEvent) => {
    const d = dedos.current, ant = d.get(e.pointerId);
    if (!ant) return;
    const cv = tela.current!, base = escalaBase(fundo, cv.clientWidth, cv.clientHeight), c = cam.current;
    if (toque.current && Math.hypot(e.clientX - toque.current.x, e.clientY - toque.current.y) > 8) toque.current = null;
    if (d.size === 1 && toque.current) return;
    if (d.size === 1) { c.x -= (e.clientX - ant.x) / (base * c.z); c.y -= (e.clientY - ant.y) / (base * c.z); soltar(); }
    else if (d.size === 2) {
      const o = [...d.entries()].find(([k]) => k !== e.pointerId)![1];
      const a = Math.hypot(ant.x - o.x, ant.y - o.y), b = Math.hypot(e.clientX - o.x, e.clientY - o.y);
      // O mapa cresce em volta dos dedos, não do centro da tela.
      const r = cv.getBoundingClientRect();
      if (a > 0) aproximar(c, fundo, b / a, (e.clientX + o.x) / 2 - r.left, (e.clientY + o.y) / 2 - r.top, cv.clientWidth, cv.clientHeight);
      if (segue === null) soltar();
    }
    prender(c, fundo, cv.clientWidth, cv.clientHeight);
    d.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  /** Toque sem arrastar: escolhe quem a câmera acompanha. */
  const aoSoltar = (e: PointerEvent) => {
    dedos.current.delete(e.pointerId);
    const t = toque.current; toque.current = null;
    if (!t || dedos.current.size) return;
    const r = tela.current!.getBoundingClientRect(), perto = (cam.current.gente ?? []).map((g) => ({ i: g.i, d: Math.hypot(g.x - (e.clientX - r.left), g.y - (e.clientY - r.top)) })).sort((a, b) => a.d - b.d)[0];
    if (perto && perto.d < 30) seguir(perto.i);
  };
  const q = painel?.q, plantada = !!q?.c4.plantada, vivos = (tr: boolean) => q?.b.filter((b, i) => b.v > 0 && i < 5 === tr).length ?? 5;
  const time = (tr: boolean): 0 | 1 => (tr ? t0 : t0 === 0 ? 1 : 0);
  const meuTR = meuLado === 'TR';
  const equipe = (tr: boolean) => (
    <section class={`equipe ${tr ? 'TR' : 'CT'}`}>
      <h2>{p.times[time(tr)]!.nome}</h2>
      <ul>
        {comb.map((c, i) => {
          if (i < 5 !== tr) return null;
          const b = q?.b[i], vida = b?.v ?? 100, e = p.estat[c.id], ordem = p.times[time(tr)]!.jogadores.findIndex((x) => x.id === c.id);
          // No modo de visão do time, só se sabe de quem está à vista.
          const oculto = prefs.soMeuTime && tr !== meuTR && vida > 0 && !((painel?.vistos ?? 0) & (1 << i));
          return (
            <li key={c.id} class={`${vida <= 0 ? 'morto' : oculto ? 'oculto' : vida <= 30 ? 'fraco' : ''}${segue === i ? ' foco' : ''}`}>
              <Retrato id={c.id} cor={tr ? corTR : corCT} />
              <b>{c.nick}</b>
              {!oculto && <Arma id={b?.arma ?? c.arma} />}
              <span class="nome-arma">{oculto ? 'Fora de vista' : CURTO[b?.arma ?? c.arma]}</span>
              <span class="kd">{(e?.kills ?? 0) + (painel?.k[i] ?? 0)}/{(e?.mortes ?? 0) + (vida <= 0 ? 1 : 0)}</span>
              <span class="grana">${(prep.compras[time(tr)].dinheiro[ordem] ?? 0).toLocaleString('pt-BR')}</span>
              <Granadas g={vida > 0 && !oculto ? b?.g ?? c.granadas : []} />
              <strong>{vida <= 0 ? 'fora' : oculto ? '?' : vida}</strong>
              <i style={{ width: `${oculto ? 100 : vida}%` }} />
              {vida > 0 && !oculto && <button class="seguir" aria-pressed={segue === i} aria-label={`Câmera em ${c.nick}`} onClick={() => seguir(i)} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
  const pips = (tr: boolean) => <span class="pips" role="img" aria-label={`${vivos(tr)} vivos`}>{[0, 1, 2, 3, 4].map((k) => <i key={k} class={k < vivos(tr) ? 'on' : ''} />)}</span>;
  const irPara = (t: number) => { ctl.current.ir = t; };
  const total = gravacao?.quadros.length ?? 0, agora = painel?.i ?? 0, atual = marcos.filter((m) => m.t <= (q?.t ?? 0) + 1).at(-1);
  return (
    <main class={`aovivo${gravacao ? ' replay' : ''}`}>
      <header class="placar">
        <div class={meuLado}><span class="nome"><em>{p.times[0].nome}</em>{pips(meuTR)}</span><b>{p.placar[0]}</b></div>
        <p><small>{gravacao ? 'Replay' : `Round ${p.round}`}</small><strong class={q?.c4.plantada ? 'c4' : ''} data-testid="relogio">{q?.c4.plantada ? 'C4 ' : ''}{relogio(q?.resta ?? 115)}</strong></p>
        <div class={meuTR ? 'CT' : 'TR'}><b>{p.placar[1]}</b><span class="nome"><em>{p.times[1].nome}</em>{pips(!meuTR)}</span></div>
      </header>
      <div class="palco">
        <canvas ref={tela} aria-label="Partida vista de cima"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); toque.current = dedos.current.size === 1 ? { x: e.clientX, y: e.clientY } : null; }}
          onPointerMove={aoMover} onPointerUp={aoSoltar} onPointerCancel={(e) => dedos.current.delete(e.pointerId)}
          onWheel={(e) => { const r = e.currentTarget.getBoundingClientRect(); aproximar(cam.current, fundo, e.deltaY < 0 ? 1.15 : 0.87, e.clientX - r.left, e.clientY - r.top, r.width, r.height); if (segue === null) soltar(); }} />
        <ol class="feed">
          {painel?.feed.map((k) => (
            <li key={`${k.t}-${k.em}`}><b class={k.de < 5 ? 'TR' : 'CT'}>{k.de >= 0 ? nicks[k.de] : 'C4'}</b> {k.arma in ARMAS ? <Arma id={k.arma as ArmaId} /> : { he: 'HE', molotov: 'fogo' }[k.arma] ?? ''}{k.hs && <svg class="hs" viewBox="0 0 20 20" role="img" aria-label="na cabeça"><circle cx="10" cy="10" r="6" /><path d="M10 1v5M10 14v5M1 10h5M14 10h5" /></svg>} <b class={k.em < 5 ? 'TR' : 'CT'}>{nicks[k.em]}</b></li>
          ))}
        </ol>
        <p class={`faixa ${painel?.faixa?.tom ?? ''}`} role="status">{painel?.faixa?.texto}</p>
        <button class="canto esq" onClick={() => { if (auto && segue === null) { setAuto(false); Object.assign(cam.current, cameraInicial(fundo), { auto: false }); } else { setSegue(null); setAuto(true); } }}>{auto && segue === null ? 'Mapa todo' : 'Seguir a ação'}</button>
        <button class={`canto dir${prefs.soMeuTime ? ' ativo' : ''}`} aria-pressed={prefs.soMeuTime} onClick={() => mudarPrefs({ ...prefs, soMeuTime: !prefs.soMeuTime })}>Só o que vemos</button>
        {!gravacao && <Guia tela="vivo" prefs={prefs} mudarPrefs={mudarPrefs} />}
      </div>
      {equipe(meuTR)}{equipe(!meuTR)}
      {gravacao ? (
        <div class="ordens tempo">
          <div class="linha">
            <input type="range" aria-label="Momento do round" min={0} max={total - 1} value={agora} onInput={(e) => irPara(Number(e.currentTarget.value))} />
            {marcos.map((m) => <i key={`${m.t}${m.texto}`} class={`${m.tipo} ${m.lado}`} style={{ left: `${(m.t / total) * 100}%` }} />)}
          </div>
          <p>{atual?.texto ?? 'Começo do round'}</p>
          <button disabled={!marcos.some((m) => m.t < (q?.t ?? 0) - 45)} onClick={() => irPara((marcos.filter((m) => m.t < (q?.t ?? 0) - 45).at(-1)?.t ?? 0) - 30)}>Lance anterior</button>
          <button disabled={!marcos.some((m) => m.t > (q?.t ?? 0) + 31)} onClick={() => irPara(marcos.find((m) => m.t > (q?.t ?? 0) + 31)!.t - 30)}>Próximo lance</button>
        </div>
      ) : <div class="ordens" aria-label="Ordens rápidas">
        {ORDENS[meuLado][plantada ? 'depois' : 'antes'].map(([o, n]) => (
          <button key={o} class={ordens.includes(o) ? 'ativo' : ''} disabled={acabou || ordens.length >= 2 || ordens.includes(o) || ordens.includes('salva') || (meuTR && o === `vai${painel?.foi}`) || (!meuTR && o === 'segura' && !painel?.foi) || (o === 'salva' && prep.entrada.tudoOuNada?.[meuLado])} onClick={() => { setOrdens([...ordens, o]); pedir({ tipo: 'ordem', lado: meuLado, ordem: o }); }}>{n}</button>
        ))}
        <p>{ordens.length < 2 ? `${2 - ordens.length} ${ordens.length ? 'ordem restante' : 'ordens restantes'}` : 'Ordens usadas neste round'}{prep.entrada.tudoOuNada?.[meuLado] ? '. Round decisivo: sem salvar' : ''}</p>
      </div>}
      <div class="controles">
        <button onClick={() => setPausado(!pausado)}>{pausado ? 'Continuar' : 'Pausar'}</button>
        {([1, 2, 4] as const).map((v) => <button key={v} class={prefs.velocidade === v ? 'ativo' : ''} aria-pressed={prefs.velocidade === v} onClick={() => mudarPrefs({ ...prefs, velocidade: v })}>{v}x</button>)}
        <button class="mudo" aria-pressed={!prefs.som} aria-label={prefs.som ? 'Desligar o som' : 'Ligar o som'} onClick={() => mudarPrefs({ ...prefs, som: !prefs.som })}><svg viewBox="0 0 24 24" aria-hidden="true"><path class="cheio" d="M3 9h4l6-5v16l-6-5H3z" /><path d={prefs.som ? 'M16.5 8.5a5 5 0 0 1 0 7M19 5.5a9 9 0 0 1 0 13' : 'M16.5 9l5 6M21.5 9l-5 6'} /></svg></button>
        {gravacao ? <button onClick={fechar}>Fechar</button> : <button onClick={() => { ctl.current.pular = true; setPausado(false); }}>Pular</button>}
      </div>
    </main>
  );
}
