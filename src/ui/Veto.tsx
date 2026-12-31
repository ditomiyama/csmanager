import { useEffect, useState } from 'preact/hooks';
import type { Carreira } from '../carreira/tipos';
import { agirVeto, auxiliarVeta, dominio, indica, mapasDaSerie, ordem, pronto, restam, vez, type MapaDaSerie, type Passo } from '../carreira/veto';
import { Escudo } from './Escudo';
import { mapaDe, mapasParaJogar, miniaturaDe } from './mapas';

const VEZ: Record<Passo['acao'], string> = { tira: 'Tire um mapa', escolhe: 'Escolha um mapa', lado: 'Escolha o lado' };
const ACAO: Record<Passo['acao'], string> = { tira: 'Tirar', escolhe: 'Jogar em', lado: 'Começar de' };
/** Frase curta de cada mapa da série, igual aqui e na tela da semana. */
export const comoVeio = (m: MapaDaSerie, rival: string) => `${m.meu === null ? 'O que sobrou' : m.meu ? 'Sua escolha' : `Escolha do ${rival}`}, ${m.lado ? `começa de ${m.lado}` : 'lado na faca'}`;

export function Veto({ c, agir, jogar, voltar }: { c: Carreira; agir(f: (c: Carreira) => void): void; jogar(): void; voltar(): void }) {
  const s = c.serie!, v = s.veto!, p = vez(s), eu = c.clubes[c.meu]!, r = c.clubes[s.rival]!, fim = pronto(s);
  const [sel, setSel] = useState<string | null>(null);
  const [fotos, setFotos] = useState<Record<string, string>>({});
  // Uma por vez: sete mapas em tamanho cheio pesariam na memória do celular.
  useEffect(() => { let vivo = true; void (async () => { for (const m of v.mapas) { const u = await miniaturaDe(m); if (!vivo) return; if (u) setFotos((f) => ({ ...f, [m]: u })); } })(); return () => { vivo = false; }; }, []);
  const passos = ordem(s.md, v.mapas.length), nome = (m: string) => mapaDe(m).nome, serie = mapasDaSerie(s), abertos = restam(v);
  const alvo = p?.acao === 'lado' ? (s.md === 1 ? abertos[0]! : v.feitos.at(-1)!.mapa) : null;
  // No fim, a lista vira o roteiro da série.
  const lista = fim ? [...serie.map((m) => m.mapa), ...v.mapas.filter((m) => !serie.some((x) => x.mapa === m))] : v.mapas;
  const fazer = (x: string) => { setSel(null); agir((n) => agirVeto(n, x)); };
  const conselho = p && !fim ? indica(c) : null;
  return (
    <main class="tela veto" style={{ '--clube': eu.cores[0], '--clube2': eu.cores[1], '--rival': r.cores[0], '--rival2': r.cores[1] }}>
      <header class="topo"><button class="leve" onClick={voltar}>Voltar</button><span class="data">{s.md === 1 ? 'Um mapa' : `Melhor de ${s.md}`}</span></header>
      <div class="frente"><Escudo id={eu.id} nome={eu.nome} cores={eu.cores} t={40} /><b>{eu.nome}</b><b>{r.nome}</b><Escudo id={r.id} nome={r.nome} cores={r.cores} t={40} /></div>
      <ol class="ordem" aria-label="Ordem do veto">{passos.map((x, i) => (x.acao === 'lado' ? null : <li key={i} class={`${x.quem === v.eu ? 'meu' : 'dele'} ${x.acao}`} data-feito={i < v.feitos.length || undefined} aria-current={i === v.feitos.length ? 'step' : undefined} aria-label={`${x.quem === v.eu ? eu.nome : r.nome} ${x.acao === 'tira' ? 'tira' : 'escolhe'}`}>{x.acao === 'tira' ? '×' : '✓'}</li>))}</ol>
      <h1 class="lado" aria-live="polite">{fim ? 'Mapas definidos' : p!.acao === 'lado' ? `${nome(alvo!)}: escolha o lado` : VEZ[p!.acao]}</h1>
      <ul class="cartas">
        {lista.map((m) => {
          const f = v.feitos.find((x) => x.acao !== 'lado' && x.mapa === m), k = serie.findIndex((x) => x.mapa === m), a = Math.round(dominio(eu, m)), b = Math.round(dominio(r, m));
          const livre = !fim && p!.acao !== 'lado' && !f, estado = k >= 0 ? `${s.md > 1 ? `Mapa ${k + 1}. ` : ''}${m === alvo ? 'Falta o lado' : comoVeio(serie[k]!, r.nome)}` : f ? `Tirado por ${f.quem === v.eu ? eu.nome : r.nome}` : '';
          return (
            <li key={m} class={f?.acao === 'tira' ? 'fora' : k >= 0 ? 'dentro' : ''}>
              <button disabled={!livre} aria-pressed={sel === m} onClick={() => setSel(m)}>
                {fotos[m] && <img src={fotos[m]} alt="" />}
                <span class="nome"><b>{nome(m)}</b>{estado ? <small>{estado}</small> : m === conselho && <small>Sugestão do auxiliar</small>}</span>
                {f?.acao !== 'tira' && <span class="duelo-mapa" role="img" aria-label={`Domínio: ${eu.nome} ${a}, ${r.nome} ${b}`}><i class="meu" style={{ width: `${a}%` }} /><em>{a}</em><i class="dele" style={{ width: `${b}%` }} /><em>{b}</em></span>}
              </button>
            </li>
          );
        })}
      </ul>
      <p class="nota">As barras mostram o domínio de cada time no mapa, de 0 a 100: em cima o seu, embaixo o do rival. É estimado pelo jogo e sobe com treino e partidas.</p>
      <div class="rodape">
        {fim ? <button class="principal" onClick={jogar}>Jogar em {nome(serie[0]!.mapa)}</button>
          : p!.acao === 'lado' ? <><button class="de-ct" onClick={() => fazer('CT')}>Começar de CT</button><button class="de-tr" onClick={() => fazer('TR')}>Começar de TR</button></>
          : <><button onClick={() => { setSel(null); agir((n) => auxiliarVeta(n, mapasParaJogar().map((x) => x.id))); }}>Auxiliar decide</button><button class="principal" disabled={!sel} onClick={() => fazer(sel!)}>{sel ? `${ACAO[p!.acao]} ${nome(sel)}` : 'Toque num mapa'}</button></>}
      </div>
    </main>
  );
}
