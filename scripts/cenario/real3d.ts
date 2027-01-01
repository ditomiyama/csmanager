// Cenário 3D de um mapa do CS2 a partir da geometria de colisão real, visto de cima e sem tetos.
// Lê e grava só em pacote-cs2/ (fora do git). Cores e texturas são nossas: a colisão não traz as do jogo.
import * as T from 'three';
import { anexosDe, dentro, type MapaJson } from '../../src/motor/mapa';

declare global { var pronto: string | undefined }
const q = new URLSearchParams(location.search), id = q.get('mapa')!, PX = Number(q.get('px')), PASSES = Number(q.get('passes')), M = 0.0254;
/** Metros de imagem que cada metro de altura sobe na tela; folga em volta da planta. */
const K = 0.42, FOLGA = { lado: 5, topo: 11, base: 3 };
const marca0=performance.now(),passo=(n:string)=>console.log(`${((performance.now()-marca0)/1000).toFixed(1)}s ${n}`);
const ler = async (u: string) => { const r = await fetch('/pacote-cs2/' + u); if (!r.ok) throw new Error(u); return r; };
const j = await (await ler(`${id}/mapa.json`)).json() as MapaJson, g = await (await ler(`${id}/grade.json`)).json() as { x0: number; y1: number };
const real = j.real!, H0 = real.z.reduce((a, b) => a + b, 0) / real.z.length * M;

let s = 4177;
const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const entre = (a: number, b: number) => a + rnd() * (b - a);

// ---------- malha real, em metros do mapa ----------
const buf = await (await ler(`baixado/${id}/${id}.mesh`)).arrayBuffer(), dv = new DataView(buf), nv0 = dv.getUint32(8, true), nt0 = dv.getUint32(12, true);
// Com andares à parte, a malha entra de novo para cada um, deslocada. Cada cópia só aparece na sua zona da planta.
const AN = anexosDe(j), COP = AN.length + 1, nv = nv0 * COP, nt = nt0 * COP, zona = (x: number, z: number) => AN.findIndex((a) => dentro(a.r, x, z)) + 1;
const V0 = new Float32Array(buf, 16, nv0 * 3), I0 = new Uint32Array(buf, 16 + nv0 * 12, nt0 * 3), V = new Float32Array(nv * 3), IX = new Uint32Array(nt * 3);
for (let c = 0; c < COP; c++) {
  for (let i = 0; i < nv0; i++) { const k = (c * nv0 + i) * 3; V[k] = (V0[i * 3]! - g.x0) * M + (c ? AN[c - 1]!.dx : 0); V[k + 1] = V0[i * 3 + 2]! * M; V[k + 2] = (g.y1 - V0[i * 3 + 1]!) * M + (c ? AN[c - 1]!.dy : 0); }
  for (let i = 0; i < nt0 * 3; i++) IX[c * nt0 * 3 + i] = I0[i]! + c * nv0;
}

passo('malha');
// ---------- campos no tamanho do radar: rua, altura do chão, teto e distância da rua ----------
const N = 1024, { x: RX, y: RY, lado: RL } = real.radar, MP = RL / N, img = new Image();
img.src = `/pacote-cs2/baixado/${id}/${AN.length ? 'junto' : id}.png`; await img.decode();
const c2 = document.createElement('canvas'); c2.width = c2.height = N;
const g2 = c2.getContext('2d', { willReadFrequently: true })!; g2.drawImage(img, 0, 0, N, N);
const alfa = new Float32Array(N * N); { const d = g2.getImageData(0, 0, N, N).data; for (let i = 0; i < N * N; i++) alfa[i] = d[i * 4 + 3]! / 255; }
const px = (x: number, y: number) => Math.floor((y - RY) / MP) * N + Math.floor((x - RX) / MP);
// Só a mancha ligada ao chão de verdade: o radar tem linhas de grade soltas em volta.
const rua = new Uint8Array(N * N), chao = new Float32Array(N * N).fill(NaN), dist = new Float32Array(N * N).fill(1e9), lugar = new Int16Array(N * N).fill(-1), temCelula = new Uint8Array(N * N);
/** Andar de cima (Heaven): plataforma solta, sem paredes nem prédios em volta. `fora` é a altura do resto do mapa, como se ele não existisse. */
const ALTOS = real.mais ?? [], alto = new Uint8Array(N * N), BEIRA = 0.9; let fora: Float32Array = chao;
{ const f: number[] = [];
  real.idx.forEach((i, k) => { const x = i % j.largura, y = Math.floor(i / j.largura); for (let b = 0; b < 1; b += MP * 0.7) for (let a = 0; a < 1; a += MP * 0.7) { const p = px(x + a, y + b); chao[p] = real.z[k]! * M; lugar[p] = real.nome[k]!; } const p = px(x + 0.5, y + 0.5); if (!rua[p]) { rua[p] = 1; f.push(p); } });
  for (let k = 0; k < f.length; k++) for (const d of [1, -1, N, -N]) { const n = f[k]! + d; if (n >= 0 && n < N * N && !rua[n] && alfa[n]! > 0.5) { rua[n] = 1; f.push(n); } }
  // Dentro da rua, quem não é célula de chão (caixa, beirada) herda a altura do vizinho; fora, também, para dar a altura dos prédios.
  for (let i = 0; i < N * N; i++) if (!Number.isNaN(chao[i]!)) temCelula[i] = 1;
  for (let i = 0; i < N * N; i++) if (ALTOS.length) alto[i] = ALTOS.some((a) => dentro(a.r, RX + ((i % N) + 0.5) * MP, RY + (Math.floor(i / N) + 0.5) * MP)) ? 1 : 0;
  const espalha = (c: Float32Array, l?: Int16Array): Float32Array => { let onda = [...c.keys()].filter((i) => !Number.isNaN(c[i]!));
    while (onda.length) { const prox: number[] = []; for (const i of onda) for (const d of [1, -1, N, -N]) { const n = i + d; if (n < 0 || n >= N * N || Math.abs((n % N) - (i % N)) > 1 || !Number.isNaN(c[n]!) || (l && alto[n] !== alto[i])) continue; c[n] = c[i]!; if (l) l[n] = l[i]!; prox.push(n); } onda = prox; } return c; };
  if (ALTOS.length) fora = espalha(chao.map((v, i) => (alto[i] ? NaN : v)));
  espalha(chao, lugar);
  // Distância até a rua, em metros (duas varridas).
  for (let i = 0; i < N * N; i++) if (rua[i]) dist[i] = 0;
  const v = (i: number, o: number, c: number) => { if (o >= 0 && o < N * N && alto[i] === alto[o]) dist[i] = Math.min(dist[i]!, dist[o]! + c * MP); };
  for (let i = 0; i < N * N; i++) { v(i, i - 1, 1); v(i, i - N, 1); v(i, i - N - 1, 1.414); v(i, i - N + 1, 1.414); }
  for (let i = N * N - 1; i >= 0; i--) { v(i, i + 1, 1); v(i, i + N, 1); v(i, i + N + 1, 1.414); v(i, i + N - 1, 1.414); } }
passo('distancias');
const borra = (a: Float32Array, r: number) => { for (let e = 0; e < 2; e++) for (const D of [1, N]) { const o = a.slice(); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, p = D === 1 ? x : y; let t = 0, n = 0; for (let k = -r; k <= r; k++) if (p + k >= 0 && p + k < N) { t += o[i + k * D]!; n++; } a[i] = t / n; } } return a; };
// Teto: o primeiro obstáculo acima da cabeça. O corte fica logo abaixo dele, e a rua aberta mostra as caixas inteiras.
const teto = new Float32Array(N * N).fill(1e9);
for (let t = 0; t < nt; t++) {
  const a = IX[t * 3]! * 3, b = IX[t * 3 + 1]! * 3, c = IX[t * 3 + 2]! * 3, ax = V[a]!, az = V[a + 2]!, bx = V[b]!, bz = V[b + 2]!, cx = V[c]!, cz = V[c + 2]!, det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
  if (Math.abs(det) < 1e-6) continue;
  const X0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - RX) / MP)), X1 = Math.min(N - 1, Math.ceil((Math.max(ax, bx, cx) - RX) / MP)), Y0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - RY) / MP)), Y1 = Math.min(N - 1, Math.ceil((Math.max(az, bz, cz) - RY) / MP));
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    const i = y * N + x; if (!rua[i]) continue;
    const u = RX + (x + 0.5) * MP, w = RY + (y + 0.5) * MP; if (AN.length && zona(u, w) !== Math.floor(t / nt0)) continue; const p = ((bz - cz) * (u - cx) + (cx - bx) * (w - cz)) / det, r = ((cz - az) * (u - cx) + (ax - cx) * (w - cz)) / det;
    if (p < 0 || r < 0 || p + r > 1) continue;
    const h = p * V[a + 1]! + r * V[b + 1]! + (1 - p - r) * V[c + 1]!; if (h > chao[i]! + 2.2 && h < teto[i]!) teto[i] = h;
  }
}
passo('teto');
const corte = new Float32Array(N * N); for (let i = 0; i < N * N; i++) corte[i] = Math.min(teto[i]! - 0.1, chao[i]! + 4.6);
const perto = borra(fora.slice(), 6), longe = borra(fora.slice(), 45), liso = perto.map((v, i) => v + (longe[i]! - v) * Math.min(1, Math.max(0, (dist[i]! - 0.5) / 2.5))), PAREDE = 2.7;
const campo = new Float32Array(N * N * 4); for (let i = 0; i < N * N; i++) { campo[i * 4] = chao[i]!; campo[i * 4 + 1] = corte[i]!; campo[i * 4 + 2] = dist[i]!; campo[i * 4 + 3] = rua[i]!; }
const TC = new T.DataTexture(campo, N, N, T.RGBAFormat, T.FloatType); TC.minFilter = TC.magFilter = T.NearestFilter; TC.needsUpdate = true;

// ---------- chão pintado por lugar ----------
/** Ancient: templo de pedra na selva. Cache: indústria de concreto. Os demais mapas são de cidade seca. */
const SELVA = id === 'de_ancient', USINA = id === 'de_cache' || id === 'de_nuke';
/** Altura abaixo da qual o chão do lugar é água, em unidades do jogo. */
const AGUA: [RegExp, number] | null = id === 'de_anubis' ? [/Canal|Rio/, -165] : null;
const PISO: [RegExp, string, number][] = USINA ? [[/Bomb/, '#9c9a92', 0], [/Main|Corredor|Checkers|Armários|Céu|Vigas|Sala/, '#8b8d8a', 2], [/Fora|Pátio|Rua|Base|Highway|Longo|Ônibus|ônibus|Caminhão/, '#77797a', 0], [/./, '#8a8b86', 0]] : SELVA ? [[/Água/, '#5f7a74', 0], [/Bomb/, '#9a9a88', 0], [/Donut|Main|Casinha|Topo/, '#85877a', 0], [/Caverna|Túnel|Cotovelo/, '#74766a', 0], [/Base|Pátio|Ruínas/, '#848670', 0], [/./, '#8c8e7e', 0]] : [[/Palácio|Sacada/, '#8f5a34', 1], [/Apartamento|Casa/, '#8c6142', 1], [/Mercado|Janela|Escadinha/, '#a09a88', 2], [/Bomb/, '#ab987f', 0], [/Van|Beco|Rua/, '#958370', 0], [/Base/, '#a08c74', 0], [/Selva|Conector|Escada|Rato|Escuro/, '#8b7d6c', 0], [/./, '#9f8c76', 0]];
const piso = real.nomes.map((n) => PISO.find(([r]) => r.test(n || 'x'))!);
const cc = document.createElement('canvas'); cc.width = cc.height = N; const gc = cc.getContext('2d')!;
{ const d = gc.createImageData(N, N); for (let i = 0; i < N * N; i++) { const p = piso[lugar[i]!] ?? PISO.at(-1)!, k = new T.Color(AGUA && AGUA[0].test(real.nomes[lugar[i]!] ?? '') && chao[i]! < AGUA[1] * M ? '#4f8783' : p[1]).getHex(T.SRGBColorSpace); d.data.set([k >> 16, (k >> 8) & 255, k & 255, 255 - p[2] * 40], i * 4); } gc.putImageData(d, 0, 0); }
const TP = new T.CanvasTexture(cc); TP.colorSpace = T.SRGBColorSpace; TP.flipY = false; TP.magFilter = TP.minFilter = T.NearestFilter; TP.generateMipmaps = false; TP.premultiplyAlpha = false;
/** Letra do bomb fora do centro quando uma estátua ou pilar a esconderia. */
const LETRA: Record<string, [number, number]> = id === 'de_anubis' ? { A: [77.9, 33.2], B: [21.4, 64.4] } : id === 'de_nuke' ? { A: [94.5, 47], B: [29.2, 96] } : {};
// Marcas dos bombs, em textura à parte e mais fina.
const mb = document.createElement('canvas'); mb.width = mb.height = 4096; const gm = mb.getContext('2d')!;
gm.scale(4096 / RL, 4096 / RL); gm.translate(-RX, -RY);
for (const [n, b] of Object.entries(j.bombs)) {
  const [x, y, l, h] = b.plante, t = 3.6, [mx, my] = LETRA[n] ?? [x + l / 2, y + h / 2];
  gm.strokeStyle = 'rgba(214,82,24,.9)'; gm.lineWidth = 0.32; gm.setLineDash([1.3, 0.55]); gm.strokeRect(x + 0.2, y + 0.2, l - 0.4, h - 0.4); gm.setLineDash([]);
  gm.fillStyle = 'rgba(214,82,24,.9)'; gm.font = `900 ${t * 1.5}px "Arial Narrow", Arial`; gm.textAlign = 'center'; gm.textBaseline = 'middle'; gm.fillText(n, mx, my + 0.3);
}
gm.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 9000; k++) { gm.fillStyle = `rgba(0,0,0,${rnd() * 0.5})`; gm.beginPath(); gm.arc(RX + rnd() * RL, RY + rnd() * RL, rnd() * 0.13, 0, 7); gm.fill(); }
const TM = new T.CanvasTexture(mb); TM.colorSpace = T.SRGBColorSpace; TM.flipY = false;

passo('pintura');
// ---------- material ----------
const RUIDO = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float h2(vec2 p){return h3(vec3(p,p.x*.37+p.y*.71));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return n3(p)*.5+n3(p*2.1)*.27+n3(p*4.3)*.15+n3(p*9.1)*.08;}
uniform sampler2D campo,pinta,marca; varying vec3 vM; varying vec3 vNo; varying float vT; varying float vC;
vec2 uvC(vec3 p){return (p.xz-vec2(${RX.toFixed(4)},${RY.toFixed(4)}))/${RL.toFixed(4)};}`;
// Trechos do material que só a selva usa: copa das árvores, musgo no chão e muro de blocos.
const MATA = `else if(vT>9.5&&vT<10.5&&n.y>.5){float d=k.b,f=fb(vM*vec3(.9,.5,.9)+7.),g=fb(vM*vec3(.22,.1,.22)+2.);
      c=mix(vec3(.66,.68,.58),mix(vec3(.07,.12,.045),vec3(.17,.25,.085),smoothstep(.3,.7,f))*mix(.75,1.25,g),smoothstep(.42,.55,d+f*.25-.12));
      c*=mix(1.,.55,smoothstep(.42,.55,d)*(1.-smoothstep(.6,1.2,d)));c*=mix(1.,.05,smoothstep(1.6,8.5,d));}`;
const MUSGO = 'c=mix(c,vec3(.24,.31,.12)*(.8+.5*fi),.62*smoothstep(.52,.68,fb(vM*vec3(.5,.4,.5)+11.)));';
const MURO = 'else if(vT<.5||vT>8.5){c=pedra(vec3(.50,.51,.44),parede,.62);c=mix(c,vec3(.22,.29,.11),.6*smoothstep(.45,.65,su));}';
const CORTA = `{${AN.length ? `float zo=0.;${AN.map(({ r }, k) => `if(vM.x>=${r[0]}.&&vM.z>=${r[1]}.&&vM.x<${r[0] + r[2]}.&&vM.z<${r[1] + r[3]}.)zo=${k + 1}.;`).join('')}if(vC>-.5&&abs(vC-zo)>.5)discard;` : ''}vec4 k=texture2D(campo,uvC(vM));if(vT<8.5&&(k.a<.5||vM.y>k.g||vM.y<k.r-8.))discard;}`;
const uni = { campo: { value: TC }, pinta: { value: TP }, marca: { value: TM } };
const vert = (v: string) => v.replace('#include <common>', '#include <common>\nattribute float tipo;varying vec3 vM;varying vec3 vNo;varying float vT;attribute float copia;varying float vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=position;vT=tipo;vC=copia;\n#ifndef SOMBRA\nvNo=normal;\n#endif');
// tipo 0: construção; 1 a 8: objeto solto; 10: prédio maciço; 11: enfeite de telhado.
const mat = new T.MeshLambertMaterial({ side: T.DoubleSide });
mat.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, uni); sh.vertexShader = vert(sh.vertexShader);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${RUIDO}
  vec3 pedra(vec3 b,vec2 p,float t){float l=floor(p.y/t);vec2 u=vec2(p.x/(t*1.7)+fract(l*.37+h2(vec2(l,3.))*.6),p.y/t),i=floor(u),f=fract(u);
    float r=min(min(f.x,1.-f.x)*1.7,min(f.y,1.-f.y));return b*(.86+.28*h2(i))*mix(.72,1.,smoothstep(.02,.09,r));}
  vec3 tabua(vec3 b,vec2 p){float l=floor(p.y/.24),f=fract(p.y/.24),o=p.x/2.3+h2(vec2(l,1.))*3.;return b*(.8+.4*h2(vec2(l,floor(o))))*mix(.62,1.,smoothstep(0.,.1,min(f,1.-f)))*(.94+.12*n3(vec3(p.x*3.,p.y*40.,0.)));}
  vec3 azulejo(vec3 b,vec2 p){vec2 i=floor(p/.62),f=fract(p/.62);float x=mod(i.x+i.y,2.);return mix(b*1.1,vec3(.21,.27,.25),x*.62)*(.93+.14*h2(i))*mix(.75,1.,smoothstep(.0,.06,min(min(f.x,1.-f.x),min(f.y,1.-f.y))));}`)
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${CORTA}`)
    .replace('#include <color_fragment>', `
    {vec4 k=texture2D(campo,uvC(vM));vec3 n=abs(vNo);float su=fb(vM*vec3(.55,1.1,.55)),fi=n3(vM*vec3(8.,3.,8.)),alto=vM.y-k.r;vec3 c;
    vec2 parede=vec2(n.x>n.z?vM.z:vM.x,vM.y);
    if(vT>10.5)c=${SELVA ? 'mix(vec3(.08,.15,.05),vec3(.22,.31,.10),fb(vM*2.2))' : '(vT<11.5?vec3(.27,.24,.2):vT<12.5?vec3(.13,.18,.19):vec3(.3,.13,.08))'}*mix(1.,.3,smoothstep(2.,8.,k.b));
    ${SELVA ? MATA : ''}else if(vT>9.5&&n.y>.5){float d=k.b;
      vec3 telha=mix(${USINA ? 'vec3(.25,.26,.25),vec3(.16,.17,.17)' : 'vec3(.30,.215,.145),vec3(.21,.15,.105)'},smoothstep(.3,.75,fb(vM*vec3(.13,.1,.13)+7.)));
      c=mix(${USINA ? 'vec3(.70,.70,.66)' : 'vec3(.80,.66,.47)'},telha,smoothstep(.42,.5,d));c*=mix(1.,.5,smoothstep(.42,.5,d)*(1.-smoothstep(.5,1.05,d)));
      c*=mix(1.,.05,smoothstep(1.2,8.5,d));}
    else if(vT>.5&&vT<8.5){
      vec3 m=vT<4.5?tabua(vT<2.5?vec3(.5,.31,.15):vec3(.58,.4,.22),n.y>.5?vM.xz:parede.yx):vT<5.5?vec3(.12,.21,.25):vT<6.5?vec3(.4,.35,.28):vT<7.5?vec3(.42,.17,.1):vec3(.3,.33,.24);c=m;}
    else if(n.y>.62){vec4 p=texture2D(pinta,uvC(vM));vec3 b=p.rgb;
      c=p.a>.95?pedra(b,vM.xz,.72):p.a>.8?tabua(b,vM.xz):azulejo(b,vM.xz);
      vec4 mk=texture2D(marca,uvC(vM));if(alto<.7)c=mix(c,mk.rgb/max(mk.a,.01),mk.a*.85);
      c*=mix(.8,1.,smoothstep(0.,.45,fb(vM*vec3(.35,.3,.35)+3.)));${SELVA ? MUSGO : ''}}
    ${SELVA ? MURO : ''}    else{float z=floor(fb(floor(vM*vec3(.09,0.,.09))+5.)*9.);vec3 b=${USINA ? 'mod(z,3.)<1.?vec3(.58,.59,.55):mod(z,3.)<2.?vec3(.50,.55,.54):vec3(.55,.38,.30)' : 'mod(z,3.)<1.?vec3(.74,.53,.33):mod(z,3.)<2.?vec3(.78,.63,.45):vec3(.64,.41,.25)'};
      c=b;if(alto<.75&&vT>9.5)c*=vec3(.68,.62,.58);
      float t=fract(vM.y/.36+.0);c*=mix(1.,.9,smoothstep(.62,.7,su)*step(t,.12));}
    if(vT>9.5&&n.y>.5){vec2 e=uvC(vM);e=min(e,1.-e);c*=smoothstep(.003,.05,min(e.x,e.y));}
    c*=(.72+su*.56)*(.95+fi*.1);diffuseColor.rgb=c;}`)
    .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor=vec4(diffuseColor.rgb,1.);');
};
const luzMat = new T.MeshLambertMaterial({ side: T.DoubleSide });
luzMat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, uni); sh.vertexShader = vert(sh.vertexShader); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D campo;varying vec3 vM;varying float vT;varying float vC;vec2 uvC(vec3 p){return (p.xz-vec2(${RX.toFixed(4)},${RY.toFixed(4)}))/${RL.toFixed(4)};}`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${CORTA}`); };
const sombra = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide });
sombra.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, uni); sh.vertexShader = '#define SOMBRA\n' + vert(sh.vertexShader); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${RUIDO}`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${CORTA}`); };
const cena = new T.Scene();
function peca(v: number[] | Float32Array, t: number[] | Float32Array, copia?: number[]): void {
  const b = new T.BufferGeometry(); b.setAttribute('copia', new T.BufferAttribute(new Float32Array(copia ?? Array.from(t, () => -1)), 1)); b.setAttribute('position', new T.BufferAttribute(v instanceof Float32Array ? v : new Float32Array(v), 3)); b.setAttribute('tipo', new T.BufferAttribute(t instanceof Float32Array ? t : new Float32Array(t), 1)); b.computeVertexNormals();
  const m = new T.Mesh(b, mat); m.customDepthMaterial = sombra; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; cena.add(m);
}

// ---------- peças da malha: o que é pequeno e solto vira objeto, o resto é construção ----------
{ const p = new Int32Array(nv).map((_, i) => i), f = (x: number) => { while (p[x] !== x) x = p[x] = p[p[x]!]!; return x; }, mapa = new Map<string, number>();
  for (let i = 0; i < nv; i++) { const k = `${Math.round(V[i * 3]! * 100)},${Math.round(V[i * 3 + 1]! * 100)},${Math.round(V[i * 3 + 2]! * 100)}`, o = mapa.get(k); if (o === undefined) mapa.set(k, i); else p[f(i)] = f(o); }
  for (let t = 0; t < nt; t++) { const a = f(IX[t * 3]!); p[f(IX[t * 3 + 1]!)] = a; p[f(IX[t * 3 + 2]!)] = a; }
  const cx = new Map<number, number[]>(); for (let i = 0; i < nv; i++) { const r = f(i); let b = cx.get(r); if (!b) cx.set(r, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]); for (let e = 0; e < 3; e++) { b[e] = Math.min(b[e]!, V[i * 3 + e]!); b[e + 3] = Math.max(b[e + 3]!, V[i * 3 + e]!); } }
  const tipo = new Map<number, number>(); let obj = 0;
  for (const [r, b] of cx) { const [l, h, a] = [b[3]! - b[0]!, b[4]! - b[1]!, b[5]! - b[2]!] as [number, number, number], m = Math.max(l, a), cubo = l > 0.55 && a > 0.55 && m < 3.7 && h > 0.45 && h < 2.6; if (m > 5.2 || h > 3.4) { tipo.set(r, 0); continue; } obj++; tipo.set(r, cubo ? 1 + Math.floor(rnd() * 4) : 5 + Math.floor(rnd() * 4)); }
  // Fica só o triângulo que encosta na rua e passa por baixo do corte.
  const B = 16, NB = N / B, toca = new Float32Array(NB * NB).fill(-1e9); for (let i = 0; i < N * N; i++) if (rua[i]) { const k = Math.floor(Math.floor(i / N) / B) * NB + Math.floor((i % N) / B); toca[k] = Math.max(toca[k]!, corte[i]!); }
  const v: number[] = [], tt: number[] = [], cp: number[] = [];
  for (let t = 0; t < nt; t++) {
    const [a, b, c] = [IX[t * 3]! * 3, IX[t * 3 + 1]! * 3, IX[t * 3 + 2]! * 3], lim = (e: number, o: number) => [Math.max(0, Math.floor((Math.min(V[a + e]!, V[b + e]!, V[c + e]!) - o) / MP / B)), Math.min(NB - 1, Math.floor((Math.max(V[a + e]!, V[b + e]!, V[c + e]!) - o) / MP / B))] as const, [x0, x1] = lim(0, RX), [y0, y1] = lim(2, RY), h = Math.min(V[a + 1]!, V[b + 1]!, V[c + 1]!);
    let fica = false; for (let y = y0; y <= y1 && !fica; y++) for (let x = x0; x <= x1; x++) if (toca[y * NB + x]! > h) { fica = true; break; }
    if (fica) for (const i of [a, b, c]) { v.push(V[i]!, V[i + 1]!, V[i + 2]!); tt.push(tipo.get(f(i / 3))!); cp.push(Math.floor(t / nt0)); }
  }
  peca(v, tt, cp); console.log(`${tt.length / 3} de ${nt} triângulos, ${cx.size} peças, ${obj} objetos soltos`); }

passo('pecas');
// ---------- prédios maciços em volta da rua, recortados na linha exata do radar ----------
{ const v: number[] = [], t: number[] = [], P = (x: number, h: number, z: number) => { v.push(x, h, z); t.push(10); }, em = (x: number, y: number) => [RX + (x + 0.5) * MP, RY + (y + 0.5) * MP] as const;
  const val = (i: number) => (alto[i] && dist[i]! > BEIRA ? 0 : dist[i]! > 0 ? 1 - (dist[i]! < 0.4 ? alfa[i]! : 0) : 1 - Math.max(0.51, alfa[i]!)), topo = (i: number) => (alto[i] ? chao[i]! + 0.25 : liso[i]! + PAREDE);
  for (let y = 0; y < N - 1; y += 8) for (let x = 0; x < N - 1; x += 8) {
    const L = Math.min(8, N - 1 - x), A = Math.min(8, N - 1 - y); let cheio = true, vazio = true;
    for (let b = 0; b <= A; b++) for (let a = 0; a <= L; a++) if (val((y + b) * N + x + a) >= 0.5) vazio = false; else cheio = false;
    if (vazio) continue;
    const borda = (u: number, k: number, l: number, a: number) => ALTOS.length > 0 && new Set([alto[k * N + u], alto[k * N + u + l], alto[(k + a) * N + u], alto[(k + a) * N + u + l]]).size > 1;
    if (cheio && borda(x, y, L, A)) cheio = false;
    const quad = (x: number, y: number, l: number, a: number) => { const [x0, z0] = em(x, y), [x1, z1] = em(x + l, y + a), i = y * N + x, h = [topo(i), topo(i + l), topo(i + a * N + l), topo(i + a * N)]; P(x0, h[0]!, z0); P(x1, h[2]!, z1); P(x1, h[1]!, z0); P(x0, h[0]!, z0); P(x0, h[3]!, z1); P(x1, h[2]!, z1); };
    if (cheio) { quad(x, y, L, A); continue; }
    for (let b = 0; b < A; b++) for (let a = 0; a < L; a++) {
      const X = x + a, Y = y + b; if (borda(X, Y, 1, 1)) continue;
      const c = [[X, Y], [X + 1, Y], [X + 1, Y + 1], [X, Y + 1]] as const, w = c.map(([u, k]) => val(k * N + u));
      if (w.every((k) => k < 0.5)) continue; if (w.every((k) => k >= 0.5)) { quad(X, Y, 1, 1); continue; }
      const pol: [number, number, number, boolean][] = [];
      c.forEach(([u, k], m) => { const n = (m + 1) % 4, [u2, k2] = c[n]!, d = w[m]! >= 0.5, e = w[n]! >= 0.5, h = topo(k * N + u); if (d) { const [r, z] = em(u, k); pol.push([r, h, z, false]); } if (d !== e) { const f = (0.5 - w[m]!) / (w[n]! - w[m]!), [r, z] = em(u + (u2 - u) * f, k + (k2 - k) * f); pol.push([r, h, z, d]); } });
      for (let m = 1; m < pol.length - 1; m++) for (const p of [pol[0]!, pol[m + 1]!, pol[m]!]) P(p[0], p[1], p[2]);
      pol.forEach((p, m) => { const o = pol[(m + 1) % pol.length]!; if (!p[3]) return; const B = p[1] - PAREDE - 2.5; P(p[0], B, p[2]); P(p[0], p[1], p[2]); P(o[0], o[1], o[2]); P(p[0], B, p[2]); P(o[0], o[1], o[2]); P(o[0], B, o[2]); });
    }
  }
  // Chão contínuo logo abaixo do real, para a malha não deixar buraco onde a passagem de baixo cruza.
  real.idx.forEach((i, k) => { const x = i % j.largura, z = Math.floor(i / j.largura), h = real.z[k]! * M - 0.14; for (const [a, b] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]] as const) { v.push(x + a, h, z + b); t.push(9); } });
  for (let y = 0; y < N - 3; y += 3) for (let x = 0; x < N - 3; x += 3) { const i = y * N + x; if (!rua[i] || temCelula[i]) continue; const [x0, z0] = em(x - 1.5, y - 1.5), [x1, z1] = em(x + 2.5, y + 2.5), h = chao[i]! - 0.2; for (const [a, b] of [[x0, z0], [x1, z1], [x1, z0], [x0, z0], [x0, z1], [x1, z1]] as const) { v.push(a, h, b); t.push(9); } }
  // Caixas d'água, aparelhos e claraboias só em cima dos prédios, longe da beirada: não mudam a planta.
  const caixa = (x: number, h: number, z: number, l: number, a: number, p: number, k: number) => { const b = new T.BoxGeometry(l, a, p).toNonIndexed().getAttribute('position'); for (let i = 0; i < b.count; i++) { v.push(b.getX(i) + x, b.getY(i) + h + a / 2, b.getZ(i) + z); t.push(k); } };
  const postos: number[][] = [];
  /** Moita: esferas achatadas de poucos lados. */
  const moita = (x: number, h: number, z: number) => { for (let k = 0, n = 2 + Math.floor(rnd() * 3); k < n; k++) { const r = entre(0.45, 1.05), b = new T.IcosahedronGeometry(r, 1).toNonIndexed().getAttribute('position'), a = x + entre(-0.7, 0.7), c = z + entre(-0.7, 0.7); for (let i = 0; i < b.count; i++) { v.push(b.getX(i) + a, b.getY(i) * 0.6 + h + 0.1, b.getZ(i) + c); t.push(11); } } };
  for (let k = 0; k < (SELVA ? 4000 : 900); k++) { const i = Math.floor(rnd() * N * N), d = dist[i]!, [x, z] = em(i % N, Math.floor(i / N)); if (alto[i] || d < 1.7 || d > 7 || postos.some((o) => Math.hypot(o[0]! - x, o[1]! - z) < (SELVA ? 1.7 : 2.6))) continue; postos.push([x, z]); const r = rnd(), h = topo(i); if (SELVA) moita(x, h, z); else if (r < 0.45) caixa(x, h, z, entre(0.7, 1.1), entre(0.4, 0.7), entre(0.6, 0.9), 11); else if (r < 0.7) caixa(x, h, z, entre(1, 1.5), 0.18, entre(1, 1.5), 12); else if (r < 0.85) caixa(x, h, z, entre(1.4, 2.2), entre(0.8, 1.2), entre(1.2, 1.8), 11); else caixa(x, h, z, entre(1.2, 1.7), 0.06, entre(0.8, 1.1), 13); }
  peca(v, t); console.log(`${t.length / 3} triângulos de prédio, ${postos.length} enfeites`); }

passo('predios');
// ---------- vista de cima com a altura inclinada, sol e céu acumulados ----------
const larg = j.largura + FOLGA.lado * 2, alt = j.altura + FOLGA.topo + FOLGA.base, LW = Math.round(larg * PX), LH = Math.round(alt * PX), CX = j.largura / 2, CZ = alt / 2 - FOLGA.topo, CH = 60;
const cv = document.createElement('canvas'), rd = new T.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true });
rd.setSize(LW, LH, false); rd.shadowMap.enabled = true; rd.shadowMap.type = T.PCFShadowMap; rd.outputColorSpace = T.LinearSRGBColorSpace; rd.toneMapping = T.NoToneMapping;
const cam = new T.OrthographicCamera(-larg / 2, larg / 2, alt / 2, -alt / 2, 1, 120); cam.position.set(CX, CH, CZ); cam.up.set(0, 0, -1); cam.lookAt(CX, 0, CZ);
const inclina = new T.Matrix4().set(1, 0, 0, 0, 0, 1, K, K * (CH - H0), 0, 0, 1, 0, 0, 0, 0, 1);
const luz = new T.DirectionalLight(); luz.castShadow = true; luz.shadow.mapSize.set(PX > 14 ? 4096 : 2048, PX > 14 ? 4096 : 2048); luz.shadow.bias = -0.0008; luz.shadow.normalBias = 0.04; luz.target.position.set(CX, H0, j.altura / 2);
const R = Math.max(j.largura, j.altura) * 0.78; Object.assign(luz.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 260 }); cena.add(luz, luz.target, new T.AmbientLight(SELVA ? '#e6f0dc' : USINA ? '#eceef0' : '#ffe6c8', 0.42));
const LS = Math.round(LW / (PX > 14 ? 2 : 1)), AS = Math.round(LH / (PX > 14 ? 2 : 1)), quadroL = new T.WebGLRenderTarget(LS, AS, { type: T.HalfFloatType });
const quadro = new T.WebGLRenderTarget(LW, LH, { type: T.HalfFloatType }), soma = new T.WebGLRenderTarget(LS, AS, { type: T.HalfFloatType, depthBuffer: false }), cores = new T.WebGLRenderTarget(LW, LH, { type: T.HalfFloatType, depthBuffer: false });
const tela = new T.Scene(), plana = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)); tela.add(quad);
const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const junta = new T.ShaderMaterial({ uniforms: { a: { value: quadro.texture }, k: { value: 1 / PASSES } }, vertexShader: vs, fragmentShader: 'uniform sampler2D a;uniform float k;varying vec2 u;void main(){gl_FragColor=vec4(texture2D(a,u).rgb*k,1.);}', blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, depthTest: false });
for (const a of [soma, cores]) { rd.setRenderTarget(a); rd.setClearColor(0, 1); rd.clear(); } rd.autoClear = false;
const sol = new T.Vector3(-0.55, 1, 0.42).normalize(), halton = (i: number, b: number) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const olhar = (k: number) => { cam.setViewOffset(LW, LH, halton(k + 1, 5) - 0.5, halton(k + 1, 7) - 0.5, LW, LH); cam.projectionMatrix.multiply(inclina); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); };
// Texturas são a parte cara: calculadas em poucas passadas, separadas da luz.
rd.shadowMap.autoUpdate = false; const CORES = 4;
for (let k = 0; k < CORES; k++) { olhar(k); rd.setRenderTarget(quadro); rd.setClearColor('#120d08', 1); rd.clear(); rd.render(cena, cam); junta.uniforms.k!.value = 1 / CORES; quad.material = junta; rd.setRenderTarget(cores); rd.render(tela, plana); }
rd.shadowMap.autoUpdate = true; junta.uniforms.a!.value = quadroL.texture; quadro.dispose(); cena.overrideMaterial = null; cena.traverse((o) => { if (o instanceof T.Mesh) o.material = luzMat; }); junta.uniforms.k!.value = 1 / PASSES;
const nSol = Math.max(3, Math.round(PASSES * 0.35)), t0 = performance.now();
rd.getContext().readPixels(0, 0, 1, 1, 6408, 5126, new Float32Array(4)); passo('cores');
for (let k = 0; k < PASSES; k++) {
  if (k < 3 || k % 10 === 0) { rd.getContext().readPixels(0, 0, 1, 1, 6408, 5126, new Float32Array(4)); passo(`luz ${k}`); }
  const a = halton(k + 1, 2), b = halton(k + 1, 3), d = new T.Vector3();
  if (k < nSol) { d.copy(sol).add(new T.Vector3(a - 0.5, 0, b - 0.5).multiplyScalar(0.06)).normalize(); luz.color.set(SELVA || USINA ? '#fff0cf' : '#ffdca6'); luz.intensity = (4.4 * PASSES) / nSol; }
  else { const h = Math.sqrt(1 - a * 0.92), r = Math.sqrt(1 - h * h), w = b * 6.283; d.set(Math.cos(w) * r, h, Math.sin(w) * r); luz.color.set('#bcd3f2'); luz.intensity = (2 * PASSES) / (PASSES - nSol); }
  luz.position.copy(luz.target.position).addScaledVector(d, 120);
  olhar(k);
  rd.setRenderTarget(quadroL); rd.setClearColor('#ffffff', 1); rd.clear(); rd.render(cena, cam);
  quad.material = junta; rd.setRenderTarget(soma); rd.render(tela, plana);
  await new Promise((r) => setTimeout(r));
}
quad.material = new T.ShaderMaterial({
  uniforms: { a: { value: soma.texture }, b: { value: cores.texture } }, vertexShader: vs, depthTest: false,
  fragmentShader: `uniform sampler2D a,b;varying vec2 u;
  vec3 ac(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec3 c=texture2D(a,u).rgb*texture2D(b,u).rgb*.66;c=pow(ac(c),vec3(1./2.2));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,.9);
  vec2 q=min(u,1.-u)*vec2(${larg.toFixed(1)},${alt.toFixed(1)});float v=smoothstep(0.,5.,min(q.x,q.y));c=mix(vec3(.082,.071,.059),c,v);gl_FragColor=vec4(c,1.);}`,
});
rd.setRenderTarget(null); rd.render(tela, plana);
rd.getContext().readPixels(0, 0, 1, 1, 6408, 5121, new Uint8Array(4)); console.log(`${LW}x${LH}, ${PASSES} passes, ${Math.round((performance.now() - t0) / 1000)} s`);
globalThis.pronto = JSON.stringify({ png: cv.toDataURL('image/png'), info: { x: -FOLGA.lado, y: -FOLGA.topo, l: larg, a: alt, k: K, h0: H0 } });
