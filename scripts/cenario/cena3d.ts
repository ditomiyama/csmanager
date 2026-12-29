// Monta o cenário 3D de um mapa a partir do JSON e renderiza com sol e céu acumulados (sombra suave de verdade).
// Só roda no computador de quem desenvolve: o jogo recebe a imagem pronta.
import * as T from 'three';
import { contorno, ehChao, type MapaJson, type Ponto, type Ret } from '../../src/motor/mapa';
import { projecao, CAMERA } from '../../src/render/projecao';
import { texturaChao, texturaTapete, texturaPiso } from './texturas';

declare global { var pronto: string | undefined }
const q = new URLSearchParams(location.search), nome = q.get('mapa')!, PX = Number(q.get('px')), PASSES = Number(q.get('passes'));
const j = (await import(`../../mapas/${nome}.json`)).default as MapaJson;
const vis = j.visual ?? { semente: 1, pisos: {}, marcos: [] };

let s = vis.semente * 7919 + 17;
const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const entre = (a: number, b: number) => a + rnd() * (b - a);
const um = <X,>(v: readonly X[]) => v[Math.floor(rnd() * v.length)]!;

// ---------- material com sujeira ----------
const RUIDO = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return n3(p)*.5+n3(p*2.1)*.27+n3(p*4.3)*.15+n3(p*9.1)*.08;}`;
function material(sujo = 0.35, extra: T.MeshLambertMaterialParameters = {}): T.MeshLambertMaterial {
  const m = new T.MeshLambertMaterial({ ...extra });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 mm = vec4(position,1.);
        #ifdef USE_INSTANCING
        mm = instanceMatrix*mm;
        #endif
        vM=(modelMatrix*mm).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vM;${RUIDO}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float su=fb(vM*vec3(.7,1.3,.7)); float fi=n3(vM*vec3(7.,2.2,7.));
        diffuseColor.rgb*=mix(1.,.55+su*.95,${sujo.toFixed(2)})*(.94+fi*.12);
        diffuseColor.rgb*=mix(1.,smoothstep(-.4,1.1,vM.y+su*.6)*.35+.65,${sujo > 0 ? '1.' : '0.'});`);
  };
  return m;
}
const cena = new T.Scene();
interface Peca { m: T.Matrix4; c: T.Color }
const lotes: Record<string, Peca[]> = {};
const GEO: Record<string, T.BufferGeometry> = {
  caixa: new T.BoxGeometry(1, 1, 1), laje: new T.BoxGeometry(1, 1, 1), piramide: new T.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4), cil: new T.CylinderGeometry(0.5, 0.5, 1, 14), cone: new T.ConeGeometry(0.5, 1, 12),
  bola: new T.SphereGeometry(0.5, 20, 12), pedra: new T.IcosahedronGeometry(0.5, 0), domo: new T.SphereGeometry(0.5, 28, 12, 0, 7, 0, Math.PI / 2), folha: folhaGeo(), tufo: new T.IcosahedronGeometry(0.5, 1),
};
/** Folha de palmeira: fita dobrada que cai na ponta. */
function folhaGeo(): T.BufferGeometry {
  const v: number[] = [], ix: number[] = [], n = 6;
  for (let i = 0; i <= n; i++) { const t = i / n, w = 0.095 * Math.sin(Math.PI * Math.min(0.97, t * 0.85 + 0.12)), y = 0.32 * t - 0.75 * t * t; v.push(t, y - w * 0.5, -w, t, y, 0, t, y - w * 0.5, w); }
  for (let i = 0; i < n; i++) { const a = i * 3; for (const k of [0, 1]) ix.push(a + k, a + k + 1, a + k + 3, a + k + 1, a + k + 4, a + k + 3); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const e3 = new T.Euler(), q4 = new T.Quaternion(), p3 = new T.Vector3(), s3 = new T.Vector3();
/** Peça com centro (x, z) no chão e base em y. */
function por(g: string, x: number, y: number, z: number, l: number, h: number, p: number, cor: string, giro = 0, incX = 0, incZ = 0): void {
  e3.set(incX, giro, incZ, 'YXZ');
  const m = new T.Matrix4().compose(p3.set(x, y + (g === 'domo' || g === 'folha' ? 0 : h / 2), z), q4.setFromEuler(e3), s3.set(l, g === 'domo' ? h * 2 : h, p));
  const c = new T.Color(cor); if (g !== 'laje') c.offsetHSL(entre(-0.008, 0.008), entre(-0.03, 0.03), entre(-0.025, 0.025));
  (lotes[g] ??= []).push({ m, c });
}
const cx = (x: number, y: number, z: number, l: number, h: number, p: number, cor: string, giro = 0) => por('caixa', x, y, z, l, h, p, cor, giro);
function placa(tex: T.Texture, x: number, y: number, z: number, l: number, p: number, giro = 0, transp = false): void {
  const m = new T.Mesh(new T.PlaneGeometry(l, p), material(0.18, { map: tex, transparent: transp, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.rotation.set(-Math.PI / 2, 0, giro); m.position.set(x, y, z); m.receiveShadow = true; cena.add(m);
}

// ---------- paleta ----------
const REBOCO = ['#e6bf9c', '#dcae88', '#ecd6b8', '#d9a47c', '#efdfc6', '#e2b795'], BASE = ['#c9b48f', '#d3bf9c', '#bfa67d'];
const MADEIRA = ['#8d6a45', '#9c7a52', '#7a5a3a', '#ab8a60'], PANO = ['#a8483c', '#46708c', '#c29a52', '#5a8571', '#a4604a', '#7b5f7e', '#ddd3bd'];
const TELHADO = '#e0c39b';
const VERDE = ['#5d7a42', '#4d6b38', '#76894a', '#69814a'];

// ---------- grade: onde se anda, onde há prédio, onde é deserto ----------
const F = 14, GL = j.largura + F * 2, GA = j.altura + F * 2, id = (x: number, y: number) => (y + F) * GL + x + F;
const anda = new Uint8Array(GL * GA);
for (let y = 0; y < j.altura; y++) for (let x = 0; x < j.largura; x++) if (ehChao(j, x, y)) anda[id(x, y)] = 1;
const longe = new Uint8Array(GL * GA).fill(99);
{ const f: number[] = []; anda.forEach((v, i) => { if (v) { longe[i] = 0; f.push(i); } });
  for (let k = 0; k < f.length; k++) { const i = f[k]!, x = i % GL, y = Math.floor(i / GL);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const n = (y + dy) * GL + x + dx; if (x + dx < 0 || y + dy < 0 || x + dx >= GL || y + dy >= GA || longe[n]! <= longe[i]! + 1) continue; longe[n] = longe[i]! + 1; f.push(n); } } }
const dentroMapa = (x: number, y: number) => x > 2 && y > 2 && x < j.largura - 2 && y < j.altura - 2;
const LIMITE = 11, usado = new Uint8Array(GL * GA), reservas = vis.marcos.filter((m) => m.tipo !== 'tunel').map((m) => m.r).filter(Boolean) as Ret[];
const vago = (x: number, y: number) => x >= -F && y >= -F && x < j.largura + F && y < j.altura + F && longe[id(x, y)]! > 1 && !usado[id(x, y)] && (longe[id(x, y)]! <= LIMITE || (dentroMapa(x, y) && longe[id(x, y)]! <= 12)) && !reservas.some((r) => x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3]);

function parede(x0: number, z0: number, x1: number, z1: number, h: number, cor: string, vaos: number, y = 0): void {
  const hor = Math.abs(x1 - x0) > Math.abs(z1 - z0), c = Math.abs(hor ? x1 - x0 : z1 - z0), E = 0.42;
  const trecho = (a: number, b: number, y0: number, alt: number) => { if (b - a < 0.05 || alt <= 0) return; const m = (a + b) / 2; if (hor) cx(Math.min(x0, x1) + m, y + y0, z0, b - a, alt, E, cor); else cx(x0, y + y0, Math.min(z0, z1) + m, E, alt, b - a, cor); };
  let a = 0;
  for (let k = 0; k < vaos && c > 3.4; k++) {
    const l = entre(0.9, 1.4), p = c * ((k + 0.5) / vaos) + entre(-0.4, 0.4) - l / 2;
    if (p < a + 0.4 || p + l > c - 0.4) continue;
    trecho(a, p, 0, h); trecho(p, p + l, 0, h * 0.34); trecho(p, p + l, h * 0.8, h * 0.2);
    // Folha da janela.
    const mc = Math.min(hor ? x0 : z0, hor ? x1 : z1) + p + l / 2; const cr = um(['#3e6f86', '#7a4a2a', '#5c7a55', '#8a6a44']);
    if (hor) cx(mc, y + h * 0.34, z0, l * 0.92, h * 0.46, 0.1, cr); else cx(x0, y + h * 0.34, mc, 0.1, h * 0.46, l * 0.92, cr);
    a = p + l;
  }
  trecho(a, c, 0, h);
  // Topo claro, gasto: é o que desenha a planta vista de cima.
  const tc = '#fbf6ea';
  if (hor) cx((x0 + x1) / 2, y + h, z0, c + E, 0.1, E + 0.12, tc); else cx(x0, y + h, (z0 + z1) / 2, E + 0.12, 0.1, c + E, tc);
}
const caixote = (x: number, y: number, z: number, t: number, g = entre(-0.3, 0.3)) => {
  const c = um(MADEIRA); cx(x, y, z, t, t, t, c, g);
  for (const k of [-0.46, 0.46]) { const co = Math.cos(g), si = Math.sin(g); cx(x + co * k * t, y + t, z - si * k * t, t * 0.12, 0.05, t, '#5f3c20', g); cx(x + si * k * t, y + t, z + co * k * t, t, 0.05, t * 0.12, '#5f3c20', g); }
};
const vaso = (x: number, y: number, z: number, t = 1) => { por('cil', x, y, z, 0.5 * t, 0.5 * t, 0.5 * t, um(['#a5532f', '#b96a3d', '#cfc3ab'])); for (let k = 0; k < 7; k++) por('folha', x, y + 0.5 * t, z, entre(0.6, 1) * t, 0.7 * t, 0.9 * t, um(VERDE), entre(0, 6.3)); };
const arbusto = (x: number, y: number, z: number, t: number) => { for (let k = 0; k < 5; k++) por('tufo', x + entre(-0.4, 0.4) * t, y, z + entre(-0.4, 0.4) * t, entre(0.5, 0.9) * t, entre(0.4, 0.8) * t, entre(0.5, 0.9) * t, um(VERDE), entre(0, 6)); };
function palmeira(x: number, z: number, t: number, y = 0): void {
  const dir = entre(0, 6.3), inc = entre(0.05, 0.3); let px = x, pz = z, py = y;
  const n = 7, h = (5.2 * t) / n;
  for (let k = 0; k < n; k++) { por('cil', px, py, pz, (0.42 - k * 0.025) * t, h * 1.08, (0.42 - k * 0.025) * t, k % 2 ? '#8a6b45' : '#765a39', 0); px += Math.cos(dir) * inc * h * (k / n) * 1.6; pz += Math.sin(dir) * inc * h * (k / n) * 1.6; py += h; }
  const nf = 21;
  for (let k = 0; k < nf; k++) por('folha', px, py - 0.1, pz, entre(2.1, 2.9) * t, 2.1 * t * (k % 3 ? (k % 3 === 1 ? 1.35 : 0.9) : 0.5), 2.9 * t, um(VERDE), (k / nf) * 6.283 + entre(-0.15, 0.15));
  por('bola', px, py - 0.25, pz, 0.7 * t, 0.5 * t, 0.7 * t, '#6b4a22');
}
const tapete = (x: number, y: number, z: number, l: number, p: number, g = 0) => placa(texturaTapete(rnd), x, y, z, l, p, g);
function toldo(x: number, z: number, l: number, dir: number, h: number): void {
  const c = um(PANO), n = Math.max(3, Math.round(l / 0.5)), w = l / n, P = 1.25;
  for (let k = 0; k < n; k++) { const o = -l / 2 + w * (k + 0.5), cor = k % 2 ? '#efe6d2' : c;
    if (dir === 0 || dir === 1) por('caixa', x + o, h, z + (dir ? 1 : -1) * P / 2, w * 1.01, 0.07, P, cor, 0, dir ? 0.32 : -0.32); else por('caixa', x + (dir === 3 ? 1 : -1) * P / 2, h, z + o, P, 0.07, w * 1.01, cor, 0, 0, dir === 3 ? -0.32 : 0.32); }
}
function carro(x: number, z: number, g: number, cor: string): void {
  const co = Math.cos(g), si = Math.sin(g), em = (a: number, b: number): [number, number] => [x + co * a + si * b, z - si * a + co * b];
  for (const a of [-1.15, 1.15]) for (const b of [-0.72, 0.72]) { const [u, v] = em(a, b); por('cil', u, 0, v, 0.62, 0.62, 0.62, '#1c1c1e'); }
  const c = (a: number, b: number, y: number, l: number, h: number, p: number, k: string) => { const [u, v] = em(a, b); cx(u, y, v, l, h, p, k, g); };
  c(0, 0, 0.32, 3.7, 0.55, 1.62, cor); c(-0.2, 0, 0.87, 2.1, 0.5, 1.42, '#22303a'); c(-0.2, 0, 1.32, 1.7, 0.08, 1.4, cor); c(1.84, 0, 0.42, 0.08, 0.22, 1.3, '#e9e4d0'); c(1.2, 0, 0.88, 0.9, 0.03, 1.3, cor);
}
function movel(x: number, y: number, z: number, g: number): void {
  const t = rnd();
  if (t < 0.22) { cx(x, y, z, 1.5, 0.45, 2.1, '#e8e2d4', g); cx(x, y + 0.45, z, 1.5, 0.12, 1.5, um(PANO), g); cx(x + Math.sin(g) * -0.85, y + 0.45, z - Math.cos(g) * 0.85, 1.1, 0.16, 0.4, '#f7f3ea', g); }
  else if (t < 0.42) { cx(x, y + 0.72, z, 1.7, 0.09, 1, um(MADEIRA), g); for (const [a, b] of [[-0.7, -0.4], [0.7, -0.4], [-0.7, 0.4], [0.7, 0.4]] as const) cx(x + a, y, z + b, 0.1, 0.72, 0.1, '#5f3c20'); cx(x + 0.2, y + 0.81, z, 0.35, 0.18, 0.25, um(PANO), g); por('cil', x - 0.4, y + 0.81, z + 0.1, 0.18, 0.2, 0.18, '#c96a2f'); }
  else if (t < 0.6) { const c = um(PANO); cx(x, y, z, 2, 0.45, 0.9, c, g); cx(x - Math.sin(g) * 0.4, y + 0.45, z - Math.cos(g) * 0.4, 2, 0.45, 0.2, c, g); }
  else if (t < 0.8) { caixote(x, y, z, entre(0.8, 1.1)); if (rnd() < 0.6) caixote(x + entre(0.9, 1.1), y, z + entre(-0.3, 0.3), entre(0.6, 0.9)); if (rnd() < 0.4) caixote(x + 0.1, y + 0.95, z, 0.65); }
  else { for (let k = 0; k < 4; k++) por('cil', x + entre(-0.6, 0.6), y, z + entre(-0.6, 0.6), entre(0.4, 0.6), entre(0.4, 0.8), entre(0.4, 0.6), um(['#d8c79c', '#b89a63', '#a5532f', '#5f7d86'])); }
}

// ---------- prédios ----------
function comodo(x: number, z: number, l: number, p: number): void {
  const h = entre(2.7, 3.5), cor = um(REBOCO), X1 = x + l, Z1 = z + p, i = 0.21;
  cx(x + l / 2, 0, z + p / 2, l, 0.12, p, um(BASE));
  placa(texturaPiso(rnd, l, p), x + l / 2, 0.14, z + p / 2, l - 0.4, p - 0.4);
  const v = (c: number) => Math.floor(c / 3.2);
  parede(x, z + i, X1, z + i, h, cor, v(l)); parede(x, Z1 - i, X1, Z1 - i, h, cor, v(l)); parede(x + i, z, x + i, Z1, h, cor, v(p)); parede(X1 - i, z, X1 - i, Z1, h, cor, v(p));
  const div = (a: number, b: number, c: number, d: number): void => { // cômodos internos
    if (Math.max(c, d) > 5.6 && Math.min(c, d) > 2.6) {
      if (c >= d) { const k = c * entre(0.38, 0.62), porta = entre(0.6, d - 1.6); parede(a + k, b + 0.3, a + k, b + porta, h * 0.94, cor, 0); parede(a + k, b + porta + 1.1, a + k, b + d - 0.3, h * 0.94, cor, 0); div(a, b, k, d); div(a + k, b, c - k, d); }
      else { const k = d * entre(0.38, 0.62), porta = entre(0.6, c - 1.6); parede(a + 0.3, b + k, a + porta, b + k, h * 0.94, cor, 0); parede(a + porta + 1.1, b + k, a + c - 0.3, b + k, h * 0.94, cor, 0); div(a, b, c, k); div(a, b + k, c, d - k); }
      return;
    }
    if (rnd() < 0.72 && c > 2 && d > 2) tapete(a + c / 2, 0.17, b + d / 2, Math.min(c - 1.1, entre(1.8, 3.4)), Math.min(d - 1.1, entre(1.5, 2.6)));
    const n = Math.max(1, Math.round((c * d) / 7));
    for (let k = 0; k < n; k++) { const m = 1.15, lado = Math.floor(rnd() * 4); if (c < 2.6 || d < 2.6) { if (k) break; vaso(a + c / 2, 0.14, b + d / 2, 0.9); break; }
      const u = lado === 0 ? a + m : lado === 1 ? a + c - m : entre(a + m, a + c - m), w = lado === 2 ? b + m : lado === 3 ? b + d - m : entre(b + m, b + d - m); if (rnd() < 0.2) vaso(u, 0.14, w, 1); else movel(u, 0.14, w, lado < 2 ? Math.PI / 2 : 0); }
  };
  div(x + 0.2, z + 0.2, l - 0.4, p - 0.4);
}
function terraco(x: number, z: number, l: number, p: number): void {
  const h = entre(2.9, 4.3), cor = um(REBOCO), mx = x + l / 2, mz = z + p / 2, i = 0.2;
  cx(mx, 0, mz, l, h, p, cor); cx(mx, h, mz, l - 0.5, 0.05, p - 0.5, um(['#c9a27c', '#b98f6b', '#cfae86', '#a9866a', '#d3b892']));
  for (const [a, b, c, d] of [[mx, z + i, l, 0.4], [mx, z + p - i, l, 0.4], [x + i, mz, 0.4, p], [x + l - i, mz, 0.4, p]] as const) cx(a, h, b, c, 0.55, d, '#f8f2e4');
  const n = Math.max(1, Math.round((l * p) / 12));
  for (let k = 0; k < n; k++) {
    const u = entre(x + 1, x + l - 1), w = entre(z + 1, z + p - 1), t = rnd();
    if (l < 3 || p < 3) { if (rnd() < 0.5) vaso(mx, h, mz, 0.8); break; }
    if (t < 0.18) { por('cil', u, h, w, 1.1, 1.2, 1.1, um(['#3f6d8c', '#d9d2c0', '#2e2e33'])); }
    else if (t < 0.36) { cx(u, h, w, 1, 0.6, 0.7, '#cfd2d2', um([0, 1.57])); por('cil', u, h + 0.6, w, 0.5, 0.05, 0.5, '#54585c'); }
    else if (t < 0.6) tapete(u, h + 0.08, w, Math.min(l - 1.4, 2.6), Math.min(p - 1.4, 1.8), entre(-0.2, 0.2));
    else if (t < 0.8) movel(u, h + 0.05, w, um([0, 1.57]));
    else vaso(u, h, w, entre(0.9, 1.3));
  }
  if (l > 5 && p > 4.5 && rnd() < 0.6) { cx(x + l - 1.6, h, z + 1.5, 2.2, 1.9, 2, cor); cx(x + l - 1.6, h + 1.9, z + 1.5, 2.4, 0.12, 2.2, '#f8f2e4'); }
  if (l > 4 && p > 4 && rnd() < 0.45) { const c = um(PANO), n2 = 6; for (let k = 0; k < n2; k++) por('caixa', x + 1 + k * 0.45, h + 1.9, z + p - 1.7, 0.45, 0.06, 2.2, k % 2 ? '#efe6d2' : c, 0, 0.12); for (const a of [1, 3.3]) for (const b of [0.8, 2.6]) cx(x + a, h, z + p - b, 0.09, 1.9, 0.09, '#6b4a2a'); }
}
function jardim(x: number, z: number, l: number, p: number): void {
  const cor = um(REBOCO);
  cx(x + l / 2, 0, z + p / 2, l, 0.1, p, '#8f7a4e');
  for (const [a, b, c, d] of [[x + l / 2, z + 0.2, l, 0.4], [x + l / 2, z + p - 0.2, l, 0.4], [x + 0.2, z + p / 2, 0.4, p], [x + l - 0.2, z + p / 2, 0.4, p]] as const) { cx(a, 0, b, c, 1.5, d, cor); cx(a, 1.5, b, c + 0.06, 0.1, d + 0.1, '#fbf6ea'); }
  const n = Math.round((l * p) / 4);
  for (let k = 0; k < n; k++) arbusto(entre(x + 0.9, x + l - 0.9), 0.1, entre(z + 0.9, z + p - 0.9), entre(0.8, 1.5));
  palmeira(x + l / 2, z + p / 2, Math.min(0.85, 0.4 + Math.min(l, p) * 0.07));
}
function ruina(x: number, z: number, l: number, p: number): void {
  const cor = um(BASE); cx(x + l / 2, 0, z + p / 2, l, 0.12, p, '#a58f69');
  const muro = (a: number, b: number, hor: boolean, c: number) => { for (let k = 0; k < c; k += 0.8) { const h = Math.max(0, entre(-0.6, 3)); if (h > 0.25) cx(a + (hor ? k + 0.4 : 0), 0, b + (hor ? 0 : k + 0.4), hor ? 0.8 : 0.4, h, hor ? 0.4 : 0.8, cor); } };
  muro(x, z, true, l); muro(x, z + p, true, l); muro(x, z, false, p); muro(x + l, z, false, p);
  for (let k = 0; k < 14; k++) por('pedra', entre(x, x + l), 0, entre(z, z + p), entre(0.3, 1), entre(0.2, 0.6), entre(0.3, 1), cor, entre(0, 6));
}

const predios: Ret[] = [];
for (let y = -F; y < j.altura + F; y++) for (let x = -F; x < j.largura + F; x++) {
  if (!vago(x, y)) continue;
  let melhor: Ret = [x, y, 1, 1], nota = 0; const mL = 7 + Math.floor(rnd() * 5), mA = 6 + Math.floor(rnd() * 4);
  let lim = mL;
  for (let a = 1; a <= mA; a++) { let l = 0; while (l < lim && vago(x + l, y + a - 1)) l++; if (!l) break; lim = l; const n = l * a * (Math.min(l, a) / Math.max(l, a) > 0.4 ? 1 : 0.55); if (n > nota) { nota = n; melhor = [x, y, l, a]; } }
  for (let b = melhor[1]; b < melhor[1] + melhor[3]; b++) for (let a = melhor[0]; a < melhor[0] + melhor[2]; a++) usado[id(a, b)] = 1;
  predios.push(melhor);
}
for (const [x, z, l, p] of predios) {
  const men = Math.min(l, p); let perto = 99;
  for (let b = z; b < z + p; b++) for (let a = x; a < x + l; a++) perto = Math.min(perto, longe[id(a, b)]!);
  if (perto > 2 && (rnd() < (perto > 6 ? 0.68 : 0.3) || men < 3)) { if (men >= 4 && rnd() < 0.4) ruina(x, z, l, p); else if (men >= 2 && rnd() < 0.6) palmeira(x + l / 2, z + p / 2, entre(0.8, 1.2)); continue; }
  const t = rnd();
  // Sobras estreitas das diagonais: laje lisa, todas na mesma altura, para virar um telhado só.
  if (men < 2.5) { if (perto > 4) continue; por('laje', x + l / 2, 0, z + p / 2, l + 0.02, 2.98, p + 0.02, TELHADO); if (rnd() < 0.3) vaso(x + l / 2, 3, z + p / 2, 0.9); else if (men > 1.5 && rnd() < 0.6) { if (rnd() < 0.5) tapete(x + l / 2, 3.06, z + p / 2, Math.min(l - 0.3, 2.2), Math.min(p - 0.3, 1.5)); else por('cil', x + l / 2, 3, z + p / 2, 0.9, 0.9, 0.9, um(['#3f6d8c', '#d9d2c0', '#a5532f'])); } } else if (t < 0.6) comodo(x, z, l, p); else if (t < 0.88 || l * p > 60) terraco(x, z, l, p); else jardim(x, z, l, p);
}

// ---------- marcos ----------
for (const m of vis.marcos) {
  const [x, z, l, p] = m.r, mx = x + l / 2, mz = z + p / 2;
  if (m.tipo === 'ventos') {
    // Torre de vento: base larga, fuste com aletas e cata-vento de pano no alto.
    const T1 = '#d9a47c', T2 = '#c98c66', claro = '#f6e6cf';
    por('cil', mx, 0, mz, l * 1.16, 1.3, p * 1.16, T2); por('cil', mx, 1.3, mz, l * 1.18, 0.12, p * 1.18, claro);
    cx(mx, 1.3, mz, l * 0.58, 5.2, p * 0.58, T1);
    for (const g of [0, Math.PI / 2]) for (const k of [-1.6, -0.8, 0, 0.8, 1.6]) for (const lado of [-1, 1]) { const o = (l * 0.29 + 0.1) * lado; cx(mx + (g ? o : k), 3.4, mz + (g ? k : o), g ? 0.22 : 0.3, 3, g ? 0.3 : 0.22, claro); }
    cx(mx, 6.5, mz, l * 0.68, 0.35, p * 0.68, claro);
    cx(mx, 6.85, mz, l * 0.5, 0.5, p * 0.5, T2);
    for (let k = 0; k < 8; k++) { const g = (k / 8) * 6.283; por('caixa', mx + Math.cos(g) * 1.75, 7.6, mz + Math.sin(g) * 1.75, 3.1, 0.09, 1.05, k % 2 ? '#2f8f8a' : '#f3ead6', -g, 0.35); }
    por('cil', mx, 7.2, mz, 0.9, 0.7, 0.9, '#8d5a3a');
    for (let k = 0; k < 10; k++) { const g = (k / 10) * 6.283 + 0.2; vaso(mx + Math.cos(g) * l * 0.47, 1.42, mz + Math.sin(g) * p * 0.47, 0.8); }
  } else if (m.tipo === 'palacio') {
    // Ala nobre: paredes com ameias, telhado de quatro águas azul e pátio na frente.
    cx(mx, 0, mz, l, 4, p, '#d9a47c'); cx(mx, 4, mz, l + 0.3, 0.2, p + 0.3, '#f6e6cf');
    for (let k = 0.5; k < l; k += 1) for (const w of [z + 0.1, z + p - 0.1]) cx(x + k, 4.2, w, 0.55, 0.5, 0.35, '#f6e6cf');
    for (let k = 0.5; k < p; k += 1) for (const u of [x + 0.1, x + l - 0.1]) cx(u, 4.2, z + k, 0.35, 0.5, 0.55, '#f6e6cf');
    cx(mx, 4.2, mz, l * 0.7, 0.8, p * 0.66, '#dcae88'); por('piramide', mx, 5, mz, l * 0.8, 2.1, p * 0.78, '#2f7f8f'); por('bola', mx, 6.9, mz, 0.5, 0.5, 0.5, '#e8c46a');
    for (const u of [x + 1, x + l - 1]) for (const w of [z + 1, z + p - 1]) vaso(u, 4.2, w, 0.8);
  } else if (m.tipo === 'tunel') {
    // Tábuas atravessadas por cima, com vãos: dá para ver que é um túnel e ainda seguir quem passa.
    for (let k = 0.3; k < p; k += 1.15) cx(mx, 2.7, z + k, l + 0.9, 0.12, 0.34, um(MADEIRA), entre(-0.06, 0.06));
  } else if (m.tipo === 'aqueduto') {
    // Aqueduto em arcos cruzando o deserto, com trechos caídos.
    for (let k = 0; k < l; k += 4) { if (rnd() < 0.12) { for (let i = 0; i < 6; i++) por('pedra', x + k + entre(0, 4), 0, mz + entre(-1.5, 1.5), entre(0.6, 1.6), entre(0.4, 1), entre(0.6, 1.4), '#b98f6b', entre(0, 6)); continue; }
      cx(x + k, 0, mz, 1.1, 3.6, p * 0.8, '#c69a74'); cx(x + k + 2, 2.9, mz, 4, 1, p * 0.8, '#d3a981'); cx(x + k + 2, 3.9, mz - p * 0.36, 4, 0.45, 0.35, '#ecd3b2'); cx(x + k + 2, 3.9, mz + p * 0.36, 4, 0.45, 0.35, '#ecd3b2'); cx(x + k + 2, 3.9, mz, 4, 0.08, p * 0.5, '#3f8f93'); }
  } else if (m.tipo === 'ruina') ruina(x, z, l, p);
}

// ---------- coberturas do jogo ----------
for (const c of j.coberturas) {
  const [x, z, l, p] = c.r, mx = x + l / 2, mz = z + p / 2;
  if (c.tipo === 'poco') { por('cil', mx, 0, mz, l, 1.1, p, '#b98f6b'); por('cil', mx, 1.1, mz, l * 1.04, 0.14, p * 1.04, '#f0dcc0'); por('cil', mx, 1.2, mz, l * 0.7, 0.06, p * 0.7, '#1f6f78'); for (const k of [-1, 1]) cx(mx + k * l * 0.44, 1, mz, 0.18, 2, 0.18, '#6b4a2a'); cx(mx, 2.9, mz, l, 0.16, 0.2, '#6b4a2a'); por('caixa', mx, 3, mz - 0.55, l * 1.05, 0.08, 1.2, '#2f8f8a', 0, -0.4); por('caixa', mx, 3, mz + 0.55, l * 1.05, 0.08, 1.2, '#2a7f7b', 0, 0.4); continue; }
  if (c.tipo === 'carroca') { cx(mx, 0.7, mz, l, 0.2, p * 0.8, '#8d6a45'); for (const k of [-1, 1]) { cx(mx, 0.9, mz + k * p * 0.38, l, 0.5, 0.12, '#7a5a3a'); for (const u of [-0.3, 0.3]) por('cil', mx + u * l, 0, mz + k * p * 0.47, 1.2, 0.14, 1.2, '#5f4026', 0, Math.PI / 2); } for (let k = 0; k < 5; k++) por('bola', mx + entre(-0.35, 0.35) * l, 0.9, mz + entre(-0.25, 0.25) * p, 1, 0.9, 0.9, um(PANO)); por('caixa', mx, 1.9, mz, l * 0.7, 0.4, p * 0.7, '#d8c08d'); continue; }
  if (c.tipo === 'tear') { for (const [u, w] of [[0.08, 0.06], [0.92, 0.06], [0.08, 0.94], [0.92, 0.94]] as const) cx(x + l * u, 0, z + p * w, 0.2, 2.4, 0.2, '#6b4a2a'); cx(mx, 2.3, z + 0.15, l, 0.16, 0.2, '#7a5a3a'); cx(mx, 2.3, z + p - 0.15, l, 0.16, 0.2, '#7a5a3a'); placa(texturaTapete(rnd), mx, 2.2, mz, l * 0.86, p * 0.86); cx(mx, 0, mz, l * 0.8, 1.9, p * 0.8, '#8a4f3c'); continue; }
  if (c.tipo === 'tina') { const t = Math.min(l, p), nx = Math.max(1, Math.round(l / t)), nz = Math.max(1, Math.round(p / t)), cor = ['#2c6fa8', '#b5403a', '#d49a2a', '#6a3f86', '#2f8f7a']; for (let v = 0; v < nz; v++) for (let u = 0; u < nx; u++) { const a = x + (l / nx) * (u + 0.5), w = z + (p / nz) * (v + 0.5); por('cil', a, 0, w, t * 0.96, 0.85, t * 0.96, '#a8764f'); por('cil', a, 0.85, w, t * 0.98, 0.08, t * 0.98, '#ecd3b2'); por('cil', a, 0.9, w, t * 0.76, 0.06, t * 0.76, um(cor)); } continue; }
  if (c.tipo === 'coluna') { cx(mx, 0, mz, 1, 0.35, 1, '#f6e6cf'); por('cil', mx, 0.35, mz, 0.74, 2.7, 0.74, '#e6c9a6'); cx(mx, 3.05, mz, 1, 0.3, 1, '#2f7f8f'); continue; }
  if (c.tipo === 'forno') { cx(mx, 0, mz, l, 0.9, p, '#b98f6b'); por('domo', mx, 0.9, mz, l * 0.92, 1.1, p * 0.92, '#c9764c'); cx(mx, 0.9, z + p - 0.3, 0.9, 0.7, 0.5, '#2a1a12'); por('cil', mx, 2.4, mz - 0.5, 0.5, 1, 0.5, '#8d5a3a'); continue; }
  if (c.alta) {
    if (l * p >= 6 && Math.max(l, p) >= 3 && rnd() < 0.35) { cx(x + l / 2, 0, z + p / 2, l * 0.97, 2.3, p * 0.97, '#2f6d73'); for (let k = 0.25; k < l; k += 0.5) cx(x + k, 2.3, z + p / 2, 0.12, 0.06, p * 0.97, '#3b8389'); }
    else { for (let b = 0; b < p; b++) for (let a = 0; a < l; a++) { caixote(x + a + 0.5, 0, z + b + 0.5, 0.97, 0); caixote(x + a + 0.5, 0.97, z + b + 0.5, 0.95, entre(-0.06, 0.06)); if (rnd() < 0.3) caixote(x + a + 0.5, 1.92, z + b + 0.5, 0.75); } }
  } else if (Math.min(l, p) === 1) { for (let y = 0; y < 3; y++) for (let k = 0.3; k < Math.max(l, p); k += 0.55) { const o = k + (y % 2 ? 0.2 : 0); por('bola', x + (l >= p ? o : l / 2), y * 0.28, z + (l >= p ? p / 2 : o), l >= p ? 0.72 : 0.55, 0.36, l >= p ? 0.55 : 0.72, um(['#b9a272', '#a8915f', '#c4ae80'])); } }
  else for (let b = 0; b < p; b++) for (let a = 0; a < l; a++) caixote(x + a + 0.5, 0, z + b + 0.5, 0.97, 0);
}

// ---------- paredes que seguem o contorno exato das ruas ----------
const seg = (px: number, pz: number, a: Ponto, b: Ponto) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t); };
const distPol = (p: Ponto[], x: number, z: number) => {
  let d = 1e9, dentro = false;
  for (let a = 0, b = p.length - 1; a < p.length; b = a++) { const [x1, z1] = p[a]!, [x2, z2] = p[b]!; d = Math.min(d, seg(x, z, p[a]!, p[b]!)); if (z1 > z !== z2 > z && x < ((x2 - x1) * (z - z1)) / (z2 - z1) + x1) dentro = !dentro; }
  return dentro ? -d : d;
};
const ruas = j.areas.map(contorno) as Ponto[][];
/** Distância até a rua: negativa em cima dela, positiva dentro do prédio. */
const daRua = (x: number, z: number) => Math.max(Math.min(...ruas.map((p) => distPol(p, x, z))), ...(j.blocos ?? []).map((b) => -distPol(b, x, z)));
const MP = 0.25, MB = 4, mw = (j.largura + MB * 2) / MP + 1, mh = (j.altura + MB * 2) / MP + 1, campo = new Float32Array(mw * mh);
for (let b = 0; b < mh; b++) for (let a = 0; a < mw; a++) campo[b * mw + a] = daRua(a * MP - MB, b * MP - MB);
/** Muro entre as distâncias f0 e f1, da altura y0 à y1. Cada quadradinho é recortado na linha exata. */
function muro(f0: number, f1: number, y0: number, y1: number, topo: string, lado: string): void {
  const v: number[] = [], n: number[] = [], c: number[] = [], ct = new T.Color(topo), cl = new T.Color(lado);
  const tri = (p: number[][], no: number[], k: T.Color) => { for (const q of p) { v.push(...q); n.push(...no); c.push(k.r, k.g, k.b); } };
  type V = [number, number, number, boolean];
  const corta = (p: V[], sinal: number, nivel: number): V[] => {
    const r: V[] = [], g = (q: V) => sinal * (q[2] - nivel);
    p.forEach((a, m) => { const b = p[(m + 1) % p.length]!, ga = g(a), gb = g(b); if (ga >= 0) r.push(gb >= 0 ? a : [a[0], a[1], a[2], false]); if (ga >= 0 !== gb >= 0) { const t = ga / (ga - gb); r.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, nivel, ga >= 0 ? true : a[3] && false]); } });
    return r;
  };
  for (let b = 0; b < mh - 1; b++) for (let a = 0; a < mw - 1; a++) {
    const F4 = [campo[b * mw + a]!, campo[b * mw + a + 1]!, campo[(b + 1) * mw + a + 1]!, campo[(b + 1) * mw + a]!];
    if (Math.max(...F4) < f0 || Math.min(...F4) > f1) continue;
    const x = a * MP - MB, z = b * MP - MB;
    const p = corta(corta([[x, z, F4[0]!, false], [x + MP, z, F4[1]!, false], [x + MP, z + MP, F4[2]!, false], [x, z + MP, F4[3]!, false]], 1, f0), -1, f1);
    if (p.length < 3) continue;
    for (let m = 1; m < p.length - 1; m++) tri([p[0]!, p[m + 1]!, p[m]!].map((q) => [q[0], y1, q[1]]), [0, 1, 0], ct);
    p.forEach((q, m) => {
      const w = p[(m + 1) % p.length]!, nv = [f0, f1].find((h) => Math.abs(q[2] - h) < 1e-5 && Math.abs(w[2] - h) < 1e-5);
      if (nv === undefined) return;
      const dx = w[0] - q[0], dz = w[1] - q[1], l = Math.hypot(dx, dz); if (l < 1e-6) return;
      const no = [dz / l, 0, -dx / l];
      tri([[q[0], y0, q[1]], [q[0], y1, q[1]], [w[0], y1, w[1]], [q[0], y0, q[1]], [w[0], y1, w[1]], [w[0], y0, w[1]]], no, cl);
    });
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  const m = new T.Mesh(g, material(0.3, { vertexColors: true, side: T.DoubleSide })); m.castShadow = m.receiveShadow = true; cena.add(m);
}
muro(0.06, 0.34, 0, 0.7, '#b08a66', '#a57c58');
muro(0.1, 2.05, 0, 3, TELHADO, '#dcae86');
muro(0.1, 0.42, 3, 3.26, '#f8efdc', '#eedcbf');

// ---------- portas, janelas e lampiões nas fachadas ----------
for (const [n, pol] of ruas.entries()) pol.forEach((a, m) => {
  const b = pol[(m + 1) % pol.length]!, dx = b[0] - a[0], dz = b[1] - a[1], c = Math.hypot(dx, dz), g = -Math.atan2(dz, dx);
  for (let k = entre(1.2, 2.2); k < c - 1.1; k += entre(1.9, 3.1)) {
    const px = a[0] + (dx / c) * k, pz = a[1] + (dz / c) * k; let nx = -dz / c, nz = dx / c;
    if (daRua(px + nx * 0.6, pz + nz * 0.6) < 0) { nx = -nx; nz = -nz; }
    // Só onde é parede dos dois lados do vão, e nunca entre duas áreas.
    if ([-0.8, 0, 0.8].some((o) => { const u = px + (dx / c) * o + nx * 0.5, w = pz + (dz / c) * o + nz * 0.5; return daRua(u, w) < 0.3; }) || ruas.some((p, q) => q !== n && distPol(p, px, pz) < 0.2)) continue;
    const em = (d: number): [number, number] => [px + nx * d, pz + nz * d], t = rnd(), cor = um(['#2f7f8f', '#7a4a2a', '#4f7a5a', '#a8483c', '#8a6a44']);
    const [u, w] = em(0.09), [u2, w2] = em(0.05);
    if (t < 0.3) { cx(u, 0, w, 1.3, 2.35, 0.1, '#f3e4c8', g); cx(u2, 0, w2, 0.98, 2.1, 0.12, cor, g); cx(u2, 0.95, w2, 0.98, 0.07, 0.16, '#3a2616', g); }
    else if (t < 0.72) { cx(u, 0.95, w, 1.15, 1.25, 0.1, '#f3e4c8', g); cx(u2, 1.08, w2, 0.85, 1, 0.12, '#2a2c30', g); for (const o of [-0.56, 0.56]) cx(u2 + (dx / c) * o, 1.05, w2 + (dz / c) * o, 0.24, 1.05, 0.16, cor, g); }
    else { cx(u2, 2.1, w2, 0.12, 0.12, 0.5, '#3a2616', g); const [l1, l2] = em(-0.22); cx(l1, 1.75, l2, 0.26, 0.4, 0.26, '#ffd98a', g); }
  }
});

// ---------- miudezas junto das paredes ----------
const livre = (x: number, y: number) => x >= 0 && y >= 0 && x < j.largura && y < j.altura && anda[id(x, y)] === 1;
const evitar = [...j.spawns.TR, ...j.spawns.CT, ...Object.values(j.defesa).flat().map((d) => d.p), ...j.ataque.A.pos, ...j.ataque.B.pos];
for (let y = 0; y < j.altura; y++) for (let x = 0; x < j.largura; x++) {
  if (!livre(x, y)) continue;
  const n = !livre(x, y - 1), sul = !livre(x, y + 1), o = !livre(x - 1, y), le = !livre(x + 1, y);
  if (n && rnd() < 0.05 && livre(x + 1, y) && !livre(x + 1, y - 1) && !livre(x - 1, y - 1)) toldo(x + 0.5, y, entre(2.2, 3.4), 1, 2.5);
  if (o && rnd() < 0.035 && !livre(x - 1, y - 1) && !livre(x - 1, y + 1)) toldo(x, y + 0.5, entre(2.2, 3), 3, 2.5);
  if (!(n || sul || o || le) || rnd() > 0.1 || evitar.some((e) => Math.hypot(e[0] - x - 0.5, e[1] - y - 0.5) < 2.2)) continue;
  const u = x + (o ? 0.35 : le ? 0.65 : 0.5), w = y + (n ? 0.35 : sul ? 0.65 : 0.5), t = rnd();
  if (t < 0.3) por('cil', u, 0, w, 0.55, 0.8, 0.55, um(['#3a6f8f', '#a8432f', '#5f6a4a', '#c08a2e'])); else if (t < 0.5) caixote(u, 0, w, entre(0.45, 0.6)); else if (t < 0.65) vaso(u, 0, w, 0.75);
  else if (t < 0.8) for (let k = 0; k < 5; k++) por('pedra', u + entre(-0.4, 0.4), 0, w + entre(-0.4, 0.4), entre(0.12, 0.35), entre(0.08, 0.2), entre(0.12, 0.35), '#b8a37c', entre(0, 6));
  else for (let k = 0; k < 3; k++) cx(u + entre(-0.2, 0.2), 0.02 + k * 0.05, w + entre(-0.2, 0.2), entre(0.9, 1.5), 0.05, 0.16, um(MADEIRA), entre(0, 3.1));
}

// ---------- deserto em volta ----------
const fora = (x: number, z: number, r: number) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const X = Math.floor(x + a), Z = Math.floor(z + b); if (X < -F || Z < -F || X >= j.largura + F || Z >= j.altura + F) continue; const i = id(X, Z); if (anda[i] || usado[i]) return false; } return !reservas.some((m) => x > m[0] - r && z > m[1] - r && x < m[0] + m[2] + r && z < m[1] + m[3] + r); };
for (let k = 0; k < 520; k++) {
  const x = entre(-52, j.largura + 52), z = entre(-30, j.altura + 22), t = rnd();
  if (!fora(x, z, 2)) continue;
  if (t < 0.4) palmeira(x, z, entre(0.75, 1.25)); else if (t < 0.55) arbusto(x, 0, z, entre(0.8, 1.6));
  else if (t < 0.92) for (let i = 0; i < 4; i++) por('pedra', x + entre(-1, 1), -0.1, z + entre(-1, 1), entre(0.4, 1.9), entre(0.3, 1.1), entre(0.4, 1.6), um(['#a38c66', '#8f7a58', '#b39c74']), entre(0, 6));
  else if (fora(x, z, 5)) ruina(x - 3, z - 2.5, 6, 5);
}
for (const c of vis.carros ?? []) carro(c.p[0], c.p[1], (c.giro * Math.PI) / 180, c.cor);

const chao = new T.Mesh(new T.PlaneGeometry(j.largura + 120, j.altura + 120), material(0, { map: texturaChao(j, 60, 22, rnd) }));
chao.rotation.x = -Math.PI / 2; chao.position.set(j.largura / 2, 0, j.altura / 2); chao.receiveShadow = true; cena.add(chao);

let pecas = 0;
for (const [g, ps] of Object.entries(lotes)) {
  const m = new T.InstancedMesh(GEO[g]!, material(g === 'folha' || g === 'tufo' ? 0.15 : 0.35, { side: g === 'folha' ? T.DoubleSide : T.FrontSide, flatShading: g === 'pedra' || g === 'tufo' }), ps.length);
  ps.forEach((p, i) => { m.setMatrixAt(i, p.m); m.setColorAt(i, p.c); });
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false; cena.add(m); pecas += ps.length;
}

// ---------- câmera e luz acumulada ----------
const pr = projecao(j.largura, j.altura), LW = Math.round(pr.largura * PX), LH = Math.round(pr.altura * PX);
const cv = document.createElement('canvas'), rd = new T.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true });
rd.setSize(LW, LH, false); rd.shadowMap.enabled = true; rd.shadowMap.type = T.PCFShadowMap; rd.outputColorSpace = T.LinearSRGBColorSpace; rd.toneMapping = T.NoToneMapping;
const cam = new T.PerspectiveCamera((2 * Math.atan(pr.altura / 2 / pr.D) * 180) / Math.PI, pr.largura / pr.altura, 20, 400);
cam.position.set(j.largura / 2, pr.D * CAMERA.C, j.altura / 2 + pr.D * CAMERA.S); cam.up.set(0, 0, -1); cam.lookAt(j.largura / 2, 0, j.altura / 2);
const luz = new T.DirectionalLight(); luz.castShadow = true; luz.shadow.mapSize.set(4096, 4096); luz.shadow.bias = -0.0006; luz.shadow.normalBias = 0.05; luz.target.position.set(j.largura / 2, 0, j.altura / 2);
const R = Math.max(j.largura, j.altura) * 1.06; Object.assign(luz.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 260 }); cena.add(luz, luz.target);
const amb = new T.AmbientLight('#ffe9cc', 0.32); cena.add(amb);
const quadro = new T.WebGLRenderTarget(LW, LH, { type: T.HalfFloatType }), soma = new T.WebGLRenderTarget(LW, LH, { type: T.HalfFloatType, depthBuffer: false });
const tela = new T.Scene(), plana = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)); tela.add(quad);
const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const junta = new T.ShaderMaterial({ uniforms: { a: { value: quadro.texture }, k: { value: 1 / PASSES } }, vertexShader: vs, fragmentShader: 'uniform sampler2D a;uniform float k;varying vec2 u;void main(){gl_FragColor=vec4(texture2D(a,u).rgb*k,1.);}', blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, depthTest: false });
rd.setRenderTarget(soma); rd.setClearColor(0, 1); rd.clear(); rd.autoClear = false;
const sol = new T.Vector3(...(vis.sol ?? [-0.62, 1, 0.38])).normalize(), halton = (i: number, b: number) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const nSol = Math.round(PASSES * 0.4), t0 = performance.now();
for (let k = 0; k < PASSES; k++) {
  const a = halton(k + 1, 2), b = halton(k + 1, 3), eSol = k < nSol, d = new T.Vector3();
  if (eSol) { d.copy(sol).add(new T.Vector3(a - 0.5, 0, b - 0.5).multiplyScalar(0.07)).normalize(); luz.color.set('#ffdfb0'); luz.intensity = (4.6 * PASSES) / nSol / 1; }
  else { const h = Math.sqrt(1 - a * 0.92), r = Math.sqrt(1 - h * h), g = b * 6.283; d.set(Math.cos(g) * r, h, Math.sin(g) * r); luz.color.set('#bcd3f2'); luz.intensity = (1.9 * PASSES) / (PASSES - nSol); }
  luz.position.copy(luz.target.position).addScaledVector(d, 120);
  cam.setViewOffset(LW, LH, halton(k + 1, 5) - 0.5, halton(k + 1, 7) - 0.5, LW, LH);
  rd.setRenderTarget(quadro); rd.setClearColor('#9b8560', 1); rd.clear(); rd.render(cena, cam);
  quad.material = junta; rd.setRenderTarget(soma); rd.render(tela, plana);
  await new Promise((r) => setTimeout(r));
}
quad.material = new T.ShaderMaterial({
  uniforms: { a: { value: soma.texture } }, vertexShader: vs, depthTest: false,
  fragmentShader: `uniform sampler2D a;varying vec2 u;
  vec3 ac(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec3 c=texture2D(a,u).rgb*${(vis.exposicao ?? 0.72).toFixed(3)};c=pow(ac(c),vec3(1./2.2));
  float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,.8);c=mix(c,c*c*(3.-2.*c),.12);c*=vec3(1.,.985,.965);
  vec2 q=abs(u-.5)*2.;float v=smoothstep(.8,1.25,length(pow(q,vec2(2.6))));c*=1.-.6*v;gl_FragColor=vec4(c,1.);}`,
});
rd.setRenderTarget(null); rd.render(tela, plana);
console.log(`${pecas} peças, ${predios.length} prédios, ${LW}x${LH}, ${PASSES} passes, ${Math.round((performance.now() - t0) / 1000)} s`);
globalThis.pronto = cv.toDataURL('image/png');
