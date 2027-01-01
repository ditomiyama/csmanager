import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { alcanca, bombDasRotas, chegada, copiar, emBranco, MAX_FINTA, MAX_GRANADAS, MAX_PONTOS, MAX_POR_TIPO, MAX_SEG, MIN_SEG_FINTA, noRelogio, serve } from '../motor/desenho';
import type { Bomb, Ponto } from '../motor/mapa';
import { NOMES } from '../motor/partida';
import { ANTES, ordemDe, pertoDe } from '../motor/taticas';
import type { Combatente, Desenho, Granada, Lado, MinhaTatica, TaticaCT, TaticaTR } from '../motor/tipos';
import { aproximar, cameraInicial, carregarFundo, escalaBase, prender, type Camera } from '../render/cena';
import { chaoEm, desenharPrancha, naImagem, naTela, planoDoDesenho } from '../render/quadro-tatico';
import { imagemDe, malhaDe, mapaDe } from './mapas';
import { CT, GRANADAS, TR } from './taticas';

type Pego = { tipo: 'ponto' | 'granada'; k: number };
interface Props { mapa: string; lado: Lado; time: Combatente[]; cor: string; /** A que está sendo mudada. */ tatica?: MinhaTatica; /** Tática pronta que serve de ponto de partida. */ partida: TaticaTR | TaticaCT; nome: string; salvar(t: MinhaTatica): void; fechar(): void }

/** Desenhar rotas e granadas no mapa. Tocar põe um ponto, arrastar muda de lugar, dois dedos aproximam. */
export function Editor({ mapa, lado, time, cor, tatica, partida, nome: nome0, salvar, fechar }: Props) {
  const tela = useRef<HTMLCanvasElement>(null), j = mapaDe(mapa), malha = malhaDe(j), fundo = useMemo(() => carregarFundo(j, imagemDe(mapa)), [j]);
  const ordem = useMemo(() => ordemDe(lado, time), []), prontas = lado === 'TR' ? TR : CT;
  const [d, setD] = useState<Desenho>(() => (tatica ? { lado, bomb: tatica.bomb, seg: tatica.seg, c4: tatica.c4, finta: tatica.finta, rotas: tatica.rotas, granadas: tatica.granadas } : copiar(malha, time, lado, partida)));
  const [antes, setAntes] = useState<Desenho[]>([]), [nome, setNome] = useState(tatica?.nome ?? nome0);
  const [vaga, setVaga] = useState(0), [ferr, setFerr] = useState<'rota' | Granada>('rota'), [sel, setSel] = useState<Pego | null>(null);
  const [aviso, setAviso] = useState(''), [saindo, setSaindo] = useState(false), [zoom, setZoom] = useState(1);
  const cam = useRef<Camera>(null as unknown as Camera); cam.current ??= cameraInicial(fundo);
  const nick = (k: number) => time[ordem[k]!]!.nick, rota = d.rotas[vaga]!, mudou = antes.length > 0 || nome !== (tatica?.nome ?? nome0);
  const mudar = (n: Desenho) => { setAntes((a) => [...a.slice(-40), d]); setD(n); setAviso(''); setSaindo(false); };
  const comRota = (r: Ponto[]): Desenho => ({ ...d, rotas: d.rotas.map((x, k) => (k === vaga ? r : x)) });

  const pintar = useRef(() => {});
  pintar.current = () => {
    const cv = tela.current; if (!cv?.clientWidth || !cv.clientHeight) return;
    const dpr = Math.min(2, devicePixelRatio || 1), l = cv.clientWidth, a = cv.clientHeight, w = Math.round(l * dpr), h = Math.round(a * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const g = cv.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    desenharPrancha(g, l, a, fundo, planoDoDesenho(malha, d, time), lado, time, cor, { cam: cam.current, foco: ordem[vaga]!, pontos: rota, ponto: sel?.tipo === 'ponto' ? sel.k : null, granada: sel?.tipo === 'granada' ? sel.k : null });
  };
  useEffect(() => { const id = requestAnimationFrame(() => pintar.current()); return () => cancelAnimationFrame(id); });
  useEffect(() => {
    const p = () => { const cv = tela.current; if (cv?.clientWidth) prender(cam.current, fundo, cv.clientWidth, cv.clientHeight); pintar.current(); };
    fundo.img.addEventListener('load', p); void document.fonts?.ready.then(p);
    const o = new ResizeObserver(p); o.observe(tela.current!);
    return () => { o.disconnect(); fundo.img.removeEventListener('load', p); };
  }, [fundo]);

  // ---------- toque ----------
  const dedos = useRef(new Map<number, { x: number; y: number }>());
  const gesto = useRef<{ x: number; y: number; pego: Pego | null; andou: boolean; de: Desenho } | null>(null);
  const medida = () => { const r = tela.current!.getBoundingClientRect(); return { l: r.width, a: r.height, x: r.left, y: r.top }; };
  const chao = (e: PointerEvent) => { const m = medida(), q = naImagem(fundo, cam.current, m.l, m.a, e.clientX - m.x, e.clientY - m.y); return chaoEm(fundo, malha, q.x, q.y); };
  /** O que está debaixo do dedo: a rota de quem está escolhido ganha das granadas. */
  const achar = (e: PointerEvent): Pego | null => {
    const m = medida(), longe = (p: Ponto) => { const q = naTela(fundo, cam.current, m.l, m.a, p); return Math.hypot(q.x - (e.clientX - m.x), q.y - (e.clientY - m.y)); };
    const l = [...rota.map((p, k) => ({ tipo: 'ponto' as const, k, n: longe(p) })), ...d.granadas.map(([, p], k) => ({ tipo: 'granada' as const, k, n: longe(p) }))].sort((a, b) => a.n - b.n)[0];
    return l && l.n < 22 ? { tipo: l.tipo, k: l.k } : null;
  };
  const mover = (p: Pego, q: Ponto): Desenho => (p.tipo === 'ponto' ? comRota(rota.map((x, k) => (k === p.k ? q : x))) : { ...d, granadas: d.granadas.map((x, k) => (k === p.k ? [x[0], q] : x)) });
  /** O ponto vale? Para onde se olha e onde cai a granada não é preciso chegar a pé. */
  const recusa = (tipo: Pego['tipo'], k: number, q: Ponto) => (tipo === 'ponto' && !(lado === 'CT' && k === 1) && !alcanca(malha, lado, q) ? 'Não dá para chegar ali a pé.' : '');
  const desce = (e: PointerEvent) => {
    tela.current!.setPointerCapture(e.pointerId); dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (dedos.current.size === 1) gesto.current = { x: e.clientX, y: e.clientY, pego: achar(e), andou: false, de: d };
    else { if (gesto.current?.andou && gesto.current.pego) setD(gesto.current.de); gesto.current = null; }
  };
  const anda = (e: PointerEvent) => {
    const ant = dedos.current.get(e.pointerId); if (!ant) return;
    const m = medida(), c = cam.current, g = gesto.current;
    if (g && !g.andou && Math.hypot(e.clientX - g.x, e.clientY - g.y) > 8) { g.andou = true; if (g.pego) setSel(g.pego); }
    if (dedos.current.size === 1 && g?.andou) {
      if (g.pego) { const q = chao(e); if (q.d < 6) setD(mover(g.pego, q.p)); }
      else { const b = escalaBase(fundo, m.l, m.a) * c.z; c.x -= (e.clientX - ant.x) / b; c.y -= (e.clientY - ant.y) / b; prender(c, fundo, m.l, m.a); pintar.current(); }
    } else if (dedos.current.size === 2) {
      const o = [...dedos.current].find(([k]) => k !== e.pointerId)![1], a = Math.hypot(ant.x - o.x, ant.y - o.y), b = Math.hypot(e.clientX - o.x, e.clientY - o.y);
      if (a > 0) { aproximar(c, fundo, b / a, (e.clientX + o.x) / 2 - m.x, (e.clientY + o.y) / 2 - m.y, m.l, m.a); setZoom(c.z); pintar.current(); }
    }
    if (dedos.current.size > 1 || g?.andou) dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const sobe = (e: PointerEvent) => {
    const g = gesto.current; dedos.current.delete(e.pointerId); gesto.current = null; if (!g) return;
    if (g.andou) {
      if (!g.pego) return;
      const q = g.pego.tipo === 'ponto' ? rota[g.pego.k]! : d.granadas[g.pego.k]![1], nao = recusa(g.pego.tipo, g.pego.k, q);
      if (nao) { setD(g.de); setAviso(nao); } else { setAntes((a) => [...a.slice(-40), g.de]); setAviso(''); setSaindo(false); }
      return;
    }
    if (g.pego) { setSel(sel?.tipo === g.pego.tipo && sel.k === g.pego.k ? null : g.pego); setAviso(''); return; }
    const { p, d: longe } = chao(e);
    if (longe > 4) { setAviso('Toque dentro do mapa, onde se anda.'); return; }
    if (ferr !== 'rota') {
      if (d.granadas.length >= MAX_GRANADAS || d.granadas.filter(([x]) => x === ferr).length >= MAX_POR_TIPO[ferr]) { setAviso('O time não consegue levar mais granadas dessas.'); return; }
      mudar({ ...d, granadas: [...d.granadas, [ferr, p]] }); setSel({ tipo: 'granada', k: d.granadas.length }); return;
    }
    const k = lado === 'CT' ? Math.min(rota.length, 1) : rota.length, nao = recusa('ponto', k, p);
    if (nao) { setAviso(nao); return; }
    if (k >= MAX_PONTOS) { setAviso(`A rota já tem ${MAX_PONTOS} pontos. Arraste um deles ou refaça.`); return; }
    mudar(comRota(lado === 'CT' && k === 1 ? [rota[0]!, p] : [...rota, p])); setSel({ tipo: 'ponto', k });
  };
  const cancela = (e: PointerEvent) => { const g = gesto.current; if (g?.andou && g.pego) setD(g.de); dedos.current.delete(e.pointerId); gesto.current = null; };
  const ampliar = (v: number) => {
    const m = medida(), c = cam.current;
    // Do mapa inteiro, aproxima na rota de quem está escolhido.
    if (c.z === 1 && v > 1 && rota.length) { const q = rota.map((p) => fundo.pr.ponto(...p)); c.x = q.reduce((s, p) => s + p.x, 0) / q.length; c.y = q.reduce((s, p) => s + p.y, 0) / q.length; }
    aproximar(cam.current, fundo, v, m.l / 2, m.a / 2, m.l, m.a); setZoom(cam.current.z); pintar.current();
  };
  const roda = (e: WheelEvent) => { e.preventDefault(); const m = medida(); aproximar(cam.current, fundo, e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - m.x, e.clientY - m.y, m.l, m.a); setZoom(cam.current.z); pintar.current(); };

  // ---------- botões ----------
  const apagar = () => { if (!sel) return; mudar(sel.tipo === 'ponto' ? comRota(rota.filter((_, k) => k !== sel.k)) : { ...d, granadas: d.granadas.filter((_, k) => k !== sel.k) }); setSel(null); };
  const desfazer = () => { const a = antes.at(-1); if (a) { setD(a); setAntes(antes.slice(0, -1)); setSel(null); setAviso(''); } };
  const partir = (k: string) => { mudar(k === 'branco' ? emBranco(lado) : copiar(malha, time, lado, k as TaticaTR | TaticaCT)); setSel(null); setVaga(0); setFerr('rota'); };
  const fintas = d.finta ?? [], finge = fintas.includes(vaga), outro: Bomb = d.bomb === 'A' ? 'B' : 'A', minimo = fintas.length ? MIN_SEG_FINTA : 0;
  const fingir = () => {
    const l = finge ? fintas.filter((k) => k !== vaga) : [...fintas, vaga];
    mudar({ ...d, finta: l.length ? l : undefined, seg: l.length ? Math.max(MIN_SEG_FINTA, d.seg) : d.seg }); setFerr('rota'); setSel(null);
    if (!finge) setAviso(`${nick(vaga)} faz barulho no ${outro} ${ANTES} segundos antes da entrada. Leve a rota até lá.`);
  };
  const falta = d.rotas.findIndex((r) => !r.length), ok = falta < 0 && nome.trim().length > 0 && serve(malha, d);
  const atrasado = lado === 'TR' && d.seg > 0 ? d.rotas.map((_, k) => ({ k, t: Math.round(chegada(malha, d, k)) })).filter((x) => x.t > d.seg + 2 - (fintas.includes(x.k) ? ANTES : 0)).sort((a, b) => b.t - a.t)[0] : undefined;
  const perdida = fintas.find((k) => d.rotas[k]!.length && pertoDe(malha, d.rotas[k]!.at(-1)!) === d.bomb);
  const fins = lado === 'TR' && falta < 0 ? bombDasRotas(malha, d) : null;
  const passo = sel?.tipo === 'granada' ? `${GRANADAS.find(([k]) => k === d.granadas[sel.k]?.[0])?.[1] ?? 'Granada'}: arraste para mudar de lugar ou apague.`
    : ferr !== 'rota' ? `Toque onde ${ferr === 'smoke' || ferr === 'flash' || ferr === 'he' ? 'a' : 'o'} ${GRANADAS.find(([k]) => k === ferr)![1]} cai. ${fintas.length ? `No ${outro}, joga quem faz a finta.` : 'Joga quem estiver mais perto.'}`
    : lado === 'CT' ? (rota.length === 0 ? `Toque onde ${nick(vaga)} fica.` : rota.length === 1 ? `Toque para onde ${nick(vaga)} olha.` : `P é o posto de ${nick(vaga)}, V é para onde olha. Arraste para mudar.`)
    : rota.length === 0 ? (d.seg === 0 ? `Toque por onde ${nick(vaga)} passa.` : finge ? `Toque onde ${nick(vaga)} espera para fazer barulho no ${outro}.` : `Toque onde ${nick(vaga)} espera a hora.`) : `Toque para continuar a rota de ${nick(vaga)}, ou arraste os pontos.`;
  const alerta = aviso || (falta >= 0 && falta !== vaga ? `Falta desenhar ${nick(falta)}.` : '') || (fins && fins !== d.bomb ? `O alvo é o ${d.bomb}, mas as rotas terminam mais perto do ${fins}.` : '') || (perdida !== undefined ? `A finta de ${nick(perdida)} precisa terminar perto do ${outro}.` : '') || (atrasado ? `${nick(atrasado.k)} só chega na espera com ${noRelogio(atrasado.t)} no relógio.` : '');
  const seg = (v: number) => mudar({ ...d, seg: Math.max(minimo, Math.min(MAX_SEG, v)) });
  return (
    <main class={`tela editor ${lado}`}>
      <header>
        <input class="campo" aria-label="Nome da tática" maxLength={24} value={nome} onInput={(e) => setNome(e.currentTarget.value)} />
        <select aria-label="Partir de uma tática pronta" value="" onChange={(e) => { if (e.currentTarget.value) partir(e.currentTarget.value); e.currentTarget.value = ''; }}>
          <option value="">Partir de</option><option value="branco">Em branco</option>{prontas.map(([k]) => <option key={k} value={k}>{NOMES[k]}</option>)}
        </select>
      </header>
      <div class="lousa">
        <canvas ref={tela} role="img" aria-label={`Desenho da tática no mapa ${j.nome}`} onPointerDown={desce} onPointerMove={anda} onPointerUp={sobe} onPointerCancel={cancela} onWheel={roda} />
        <div class="lupa"><button aria-label="Aproximar" disabled={zoom >= 4} onClick={() => ampliar(1.5)}>+</button><button aria-label="Afastar" disabled={zoom <= 1} onClick={() => ampliar(1 / 1.5)}>−</button></div>
      </div>
      <div class="ferramentas">
        <p class={`instrucao${alerta ? ' alerta-desenho' : ''}`} role="status">{alerta || passo}</p>
        <div class="vagas" role="group" aria-label="Jogador">
          {d.rotas.map((r, k) => <button key={k} class={k === vaga ? 'ativo' : ''} aria-pressed={k === vaga} onClick={() => { setVaga(k); setFerr('rota'); setSel(null); setAviso(''); }}><b>{nick(k)}</b><small>{!r.length ? 'Falta' : lado === 'TR' ? (d.c4 === k ? 'Leva a C4' : fintas.includes(k) ? 'Finta' : `${r.length} ${r.length === 1 ? 'ponto' : 'pontos'}`) : r.length > 1 ? 'Pronto' : 'Posto'}</small></button>)}
        </div>
        <div class="pincel" role="group" aria-label="O que desenhar">
          <button class={ferr === 'rota' ? 'ativo' : ''} aria-pressed={ferr === 'rota'} onClick={() => { setFerr('rota'); setSel(null); }}>{lado === 'TR' ? 'Rota' : 'Posto'}</button>
          {GRANADAS.map(([k, n]) => { const q = d.granadas.filter(([x]) => x === k).length; return <button key={k} class={ferr === k ? 'ativo' : ''} aria-pressed={ferr === k} onClick={() => { setFerr(k); setSel(null); setAviso(''); }}>{n}{q > 0 && <i>{q}</i>}</button>; })}
        </div>
        <div class="consertar">
          <button disabled={!antes.length} onClick={desfazer}>Desfazer</button>
          {sel ? <button aria-label={sel.tipo === 'ponto' ? 'Apagar ponto' : 'Apagar granada'} onClick={apagar}>Apagar</button> : <button aria-label={`Refazer ${nick(vaga)}`} disabled={!rota.length} onClick={() => { mudar(comRota([])); setFerr('rota'); }}>Refazer</button>}
          {lado === 'TR' && <button disabled={d.c4 === vaga || finge} onClick={() => mudar({ ...d, c4: vaga })}>Dar a C4</button>}
          {lado === 'TR' && <button class={finge ? 'ativo' : ''} aria-pressed={finge} disabled={!finge && (d.c4 === vaga || fintas.length >= MAX_FINTA)} onClick={fingir}>Finta</button>}
        </div>
        {lado === 'TR' && <div class="plano-desenho">
          <div role="group" aria-label="Alvo"><span>Alvo</span>{(['A', 'B'] as Bomb[]).map((b) => <button key={b} class={d.bomb === b ? 'ativo' : ''} aria-label={`Alvo ${b}`} aria-pressed={d.bomb === b} onClick={() => mudar({ ...d, bomb: b })}>{b}</button>)}</div>
          <div role="group" aria-label="Hora da entrada"><button aria-label="Entrar antes" disabled={d.seg <= minimo} onClick={() => seg(d.seg <= 10 ? 0 : Math.ceil(d.seg / 5) * 5 - 5)}>−</button><span>{d.seg === 0 ? 'Entra direto' : <>Entra em <b>{noRelogio(d.seg)}</b></>}</span><button aria-label="Entrar depois" disabled={d.seg >= MAX_SEG} onClick={() => seg(d.seg === 0 ? 10 : Math.floor(d.seg / 5) * 5 + 5)}>+</button></div>
        </div>}
      </div>
      <div class="rodape">
        <button onClick={() => (mudou && !saindo ? setSaindo(true) : fechar())}>{saindo ? 'Descartar?' : 'Cancelar'}</button>
        <button class="principal" disabled={!ok} onClick={() => salvar({ ...d, id: tatica?.id ?? crypto.randomUUID(), nome: nome.trim(), mapa: j.id })}>Salvar tática</button>
      </div>
    </main>
  );
}
