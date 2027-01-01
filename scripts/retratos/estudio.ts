import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { sortear, type Pessoa } from './pessoa';
import { PARECIDOS, vestirFicha } from './parecidos';
import rostos from '../../src/dados/rostos.json';

/** Estúdio de retratos: monta uma pessoa em 3D com as peças do MakeHuman (CC0) e tira a foto. */
interface Peca { t: string; f: string; ix: string; w: string; ref: Record<string, [number, number, number]> }
const D = (await (await fetch('/mh/dados.json')).json()) as { base: { v: string; t: string; f: string }; pecas: Record<string, Peca>; alvos: Record<string, [string, string]> };
const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer, F = (s: string) => new Float32Array(bytes(s)), U = (s: string) => new Uint32Array(bytes(s));
const BASE = F(D.base.v), UVB = F(D.base.t), FACES = U(D.base.f), alvos = new Map<string, [Uint32Array, Float32Array]>();
const alvo = (n: string) => { let a = alvos.get(n); if (!a) { const q = D.alvos[n]; if (!q) throw new Error(`ajuste ${n} não existe`); alvos.set(n, a = [U(q[0]), F(q[1])]); } return a; };

const LADO = 512, tela = document.createElement('canvas'); document.body.append(tela);
const gl = new THREE.WebGLRenderer({ canvas: tela, antialias: true, alpha: true, preserveDrawingBuffer: true }); gl.setSize(LADO, LADO, false); gl.setClearColor(0, 0);
gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 0.8; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
const cena = new THREE.Scene(), pm = new THREE.PMREMGenerator(gl); cena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; cena.environmentIntensity = 0.34;
const luz = (cor: number, f: number, x: number, y: number, z: number, sombra = false) => { const l = new THREE.DirectionalLight(cor, f); l.position.set(x, 7 + y, z); l.target.position.set(0, 7, 0.5); if (sombra) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); Object.assign(l.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 20 }); l.shadow.radius = 5; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.02; } cena.add(l, l.target); };
luz(0xfff1e0, 2.5, -4.5, 4, 7, true); luz(0xcfe0ff, 0.4, 6, 0.5, 5); luz(0xffffff, 2.0, 5, 3, -5); luz(0xffe2c4, 1.2, -6, 2, -4);
const cam = new THREE.PerspectiveCamera(12.4, 1, 5, 40); cam.position.set(0, 7.35, 14.6); cam.lookAt(0, 7.17, 0.4);
/** Os olhos ficam sempre na mesma altura da foto. */
const OLHO_Y = 7.32;

const texs = new Map<string, THREE.Texture>(), carregador = new THREE.TextureLoader();
async function tex(n: string, cor = true): Promise<THREE.Texture> { let t = texs.get(n); if (!t) { t = await carregador.loadAsync(`/mh/${n}.png`); t.colorSpace = cor ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; texs.set(n, t); } return t; }
/** Junta vértices por par (posição, uv) uma vez; a forma muda a cada pessoa. */
function malha(faces: Uint32Array, uv: Float32Array) {
  const mapa = new Map<string, number>(), pos: number[] = [], uvs: number[] = [], idx: number[] = [];
  for (let i = 0; i < faces.length; i += 2) { const p = faces[i]!, t = faces[i + 1]!, k = `${p}/${t}`; let n = mapa.get(k); if (n === undefined) { mapa.set(k, n = pos.length); pos.push(p); uvs.push(uv[t * 2]!, uv[t * 2 + 1]!); } idx.push(n); }
  return { pos, uvs, idx };
}
function geometria(m: ReturnType<typeof malha>, v: Float32Array) {
  const nn = new Float32Array(v.length), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < m.idx.length; i += 3) { const [p, q, r] = [m.pos[m.idx[i]!]! * 3, m.pos[m.idx[i + 1]!]! * 3, m.pos[m.idx[i + 2]!]! * 3]; a.fromArray(v, p); b.fromArray(v, q).sub(a); c.fromArray(v, r).sub(a); b.cross(c); for (const k of [p, q, r]) { nn[k]! += b.x; nn[k + 1]! += b.y; nn[k + 2]! += b.z; } }
  const g = new THREE.BufferGeometry(), P = new Float32Array(m.pos.length * 3), N = new Float32Array(m.pos.length * 3);
  m.pos.forEach((p, i) => { a.fromArray(nn, p * 3).normalize(); a.toArray(N, i * 3); for (let k = 0; k < 3; k++) P[i * 3 + k] = v[p * 3 + k]!; });
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(m.uvs, 2)); g.setIndex(m.idx);
  return g;
}
const corpo = malha(FACES, UVB);
/** Posição na cabeça neutra: a barba e o cabelo raspado nascem no mesmo lugar em qualquer rosto. */
const NEUTRA = new Float32Array(corpo.pos.length * 3);
corpo.pos.forEach((p, i) => NEUTRA.set([BASE[p * 3]!, BASE[p * 3 + 1]!, BASE[p * 3 + 2]!], i * 3));

const RUIDO = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float r3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float s3(float a,float b,float x){return smoothstep(0.,1.,(x-a)/(b-a));}
float zonaBarba(vec3 n,float frente){
  float o=(r3(n*13.)-.5)*.09,x=abs(n.x),y=n.y+o,z=n.z;
  float teto=6.6+s3(1.25,.66,z)*.4,lado=s3(.3,.4,x+o)*s3(teto+.07,teto-.1,y),queixo=s3(.42,.34,x)*s3(6.55,6.47,y);
  float bigode=s3(.39,.29,x)*s3(6.735,6.775,y+x*.12)*s3(6.945,6.875,y+x*.2)*(.65+.35*s3(.0,.06,x)),mosca=s3(.1,.05,x)*s3(6.6,6.55,y)*.8;
  float canto=s3(.29,.34,x)*s3(.46,.39,x)*s3(6.86,6.78,y),baixo=6.03+s3(1.,.55,z)*.2;
  float b=max(max(lado,queixo),max(max(bigode,mosca),canto))*s3(.6,.74,z)*s3(baixo,baixo+.2,y);
  return b*mix(1.,s3(.52,.4,x),frente);
}
float zonaCabelo(vec3 n){
  float x=abs(n.x),y=n.y+(r3(n*11.)-.5)*.07,z=n.z,l;
  l=z>.95?7.95+sin(s3(.1,.62,x)*3.14159)*.1-s3(.58,.78,x)*.2:z>.5?7.75-s3(.95,.66,z)*.55:7.2-s3(.4,-.2,z)*.55;
  float orelha=s3(.7,.77,x)*s3(7.68,7.52,y)*s3(.0,.12,z);
  return s3(l-.06,l+.2,y)*(1.-orelha);
}`;
/** A luz entra um pouco na pele: a sombra começa avermelhada e macia. */
const MACIA = THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 wp = vec3(.34,.14,.09); vec3 irradiance = dotNL * directLight.color; vec3 macia = saturate((dot(geometryNormal, directLight.direction) + wp) / (1. + wp)) * directLight.color;').replace('reflectedLight.directDiffuse += irradiance *', 'reflectedLight.directDiffuse += macia *');
if (!MACIA.includes('vec3 wp') || !MACIA.includes('+= macia')) throw new Error('A conta da luz mudou no three.js.');
const usos = { mapaB: { value: null as THREE.Texture | null }, mistura: { value: 0 }, matiz: { value: new THREE.Vector3() }, pelo: { value: new THREE.Color() }, barba: { value: 0 }, soFrente: { value: 0 }, raspa: { value: 0 }, sardas: { value: 0 } };
const pele = new THREE.MeshPhysicalMaterial({ roughness: 0.55, specularIntensity: 0.5, bumpScale: 3, envMapIntensity: 1 });
pele.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, usos);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 neutra; varying vec3 vN0;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvN0 = neutra;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vN0; uniform sampler2D mapaB; uniform float mistura, barba, soFrente, raspa, sardas; uniform vec3 matiz, pelo;${RUIDO}`)
    .replace('#include <lights_physical_pars_fragment>', MACIA)
    .replace('#include <map_fragment>', `vec4 a0 = texture2D(map, vMapUv), b0 = texture2D(mapaB, vMapUv); diffuseColor.rgb *= mix(a0.rgb, b0.rgb, mistura) * matiz;
      float n1 = r3(vN0 * 9.), n2 = h3(floor(vN0 * 95.)), zb = zonaBarba(vN0, soFrente);
      diffuseColor.rgb *= .94 + .12 * r3(vN0 * 4.);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.62,.4,.3), sardas * step(.86, n2) * smoothstep(.5,.2,abs(vN0.x)) * smoothstep(.35,.1,abs(vN0.y-7.02)) * .55);
      diffuseColor.rgb = mix(diffuseColor.rgb, pelo * .8 + diffuseColor.rgb * .3, clamp(zb * barba * (.38 + .22 * n1 + .3 * n2), 0., .8));
      diffuseColor.rgb = mix(diffuseColor.rgb, pelo + diffuseColor.rgb * .14, clamp(zonaCabelo(vN0) * raspa * (.6 + .3 * n2), 0., .9));`);
};
/** Pelo curto em camadas: cada camada mostra só os fios que chegam até ela. */
const CAMADAS = 8;
function fios(k: number, tamanho: { value: number }, zona: string, cor: { value: THREE.Color }, forca: { value: number }) {
  const m = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false }); m.customProgramCacheKey = () => zona;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { K: { value: k / CAMADAS }, tamanho, cor, forca, soFrente: usos.soFrente });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 neutra; varying vec3 vN0; uniform float tamanho, K;')
      .replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal + vec3(0.,${zona === 'cabelo' ? '.15' : '-.55'},0.)) * tamanho * K; vN0 = neutra;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vN0; uniform vec3 cor; uniform float K, forca, soFrente;${RUIDO}`)
      .replace('#include <map_fragment>', `float z = ${zona === 'cabelo' ? 'zonaCabelo(vN0)' : 'zonaBarba(vN0, soFrente)'}; if (z < .03) discard;
        vec3 q = vN0 * vec3(88., ${zona === 'cabelo' ? '60.' : '34.'}, 60.) + (r3(vN0 * 24.) - .5) * 3.; float fio = r3(q), fino = r3(q * 2.1 + 7.);
        float a = z * forca * (.7 + .5 * r3(vN0 * 7.)) - K * .55 + (fio - .5) * 1.1 + (fino - .5) * .5;
        diffuseColor.a = smoothstep(.12, .62, a) * (.85 - .25 * K);
        diffuseColor.rgb = (cor * 1.25 + .006) * (.5 + .8 * K) * (.5 + 1. * fino);`);
  };
  return m;
}
const tamBarba = { value: 0.1 }, tamCabelo = { value: 0.1 }, corPelo = { value: new THREE.Color() }, fBarba = { value: 1 }, fCabelo = { value: 1 };
const matBarba = Array.from({ length: CAMADAS }, (_, k) => fios(k + 1, tamBarba, 'barba', corPelo, fBarba)), matCabelo = Array.from({ length: CAMADAS }, (_, k) => fios(k + 1, tamCabelo, 'cabelo', corPelo, fCabelo));

/** Cabelo em mechas: usa o desenho dos fios da textura e pinta com a cor sorteada. Um material por peça, reaproveitado. */
const prontas = new Map<string, { m: THREE.MeshPhysicalMaterial; c: { value: THREE.Color } }>();
async function mechas(nome: string, cor: string, tipo: 'cabelo' | 'fino' = 'cabelo') {
  const feito = prontas.get(nome); if (feito) { feito.c.value.set(cor); return feito.m; }
  const t = await tex(nome), im = t.image as HTMLImageElement, k2 = document.createElement('canvas'); k2.width = k2.height = 64; const g2 = k2.getContext('2d', { willReadFrequently: true })!; g2.drawImage(im, 0, 0, 64, 64);
  const px = g2.getImageData(0, 0, 64, 64).data; let s0 = 0, n0 = 0.001; for (let i = 0; i < px.length; i += 4) { const a = px[i + 3]! / 255; s0 += ((px[i]! + px[i + 1]! + px[i + 2]!) / 765) ** 2.2 * a; n0 += a; }
  const media = Math.max(0.004, s0 / n0);
  const m = new THREE.MeshPhysicalMaterial(tipo === 'fino' ? { map: t, side: THREE.DoubleSide, transparent: true, depthWrite: false, alphaTest: 0.02, roughness: 1, specularIntensity: 0, envMapIntensity: 0.4 } : { map: t, bumpMap: t, bumpScale: 5, side: THREE.DoubleSide, alphaTest: 0.4, roughness: 0.58, specularIntensity: 0.35, envMapIntensity: 0.7 }), c = { value: new THREE.Color(cor) };
  prontas.set(nome, { m, c }); m.customProgramCacheKey = () => nome;
  m.onBeforeCompile = (s) => { s.uniforms.tinta = c; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 tinta;').replace('#include <map_fragment>', `vec4 a0 = texture2D(map, vMapUv); float l = dot(a0.rgb, vec3(.35,.45,.2)); diffuseColor.a *= a0.a; ${tipo === 'fino' ? 'diffuseColor.rgb = tinta * .7; diffuseColor.a *= .92;' : `diffuseColor.rgb = tinta * (.12 + 1.15 * pow(l / ${media.toFixed(5)}, .8));`}`); };
  return m;
}
/** Veste uma peça na cabeça já deformada. */
const pecas = new Map<string, { m: ReturnType<typeof malha>; ix: Uint32Array; w: Float32Array; ref: Peca['ref'] }>();
function vestir(nome: string, v: Float32Array) {
  let p = pecas.get(nome); if (!p) { const d = D.pecas[nome]!; pecas.set(nome, p = { m: malha(U(d.f), F(d.t)), ix: U(d.ix), w: F(d.w), ref: d.ref }); }
  const e = ['x', 'y', 'z'].map((k, i) => { const r = p.ref[k]; return r ? Math.abs(v[r[0] * 3 + i]! - v[r[1] * 3 + i]!) / r[2] : 1; }), n = p.ix.length / 3, o = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) o[i * 3 + k] = v[p.ix[i * 3]! * 3 + k]! * p.w[i * 6]! + v[p.ix[i * 3 + 1]! * 3 + k]! * p.w[i * 6 + 1]! + v[p.ix[i * 3 + 2]! * 3 + k]! * p.w[i * 6 + 2]! + p.w[i * 6 + 3 + k]! * e[k]!;
  if (o.some((x) => x !== x)) throw new Error(`${nome}: peça mal lida`);
  return geometria(p.m, o);
}
function oculos(tipo: number, v: Float32Array): THREE.Group {
  const g = new THREE.Group(), meio = (ini: number) => { const c = new THREE.Vector3(); for (let i = 0; i < 40; i++) c.add(new THREE.Vector3().fromArray(v, (ini + i) * 3)); return c.divideScalar(40); };
  const olhos = [meio(14600), new THREE.Vector3()]; olhos[1]!.copy(olhos[0]!).setX(-olhos[0]!.x);
  const mat = new THREE.MeshPhysicalMaterial(tipo === 3 ? { color: '#8c8f94', metalness: 1, roughness: 0.25 } : { color: tipo === 1 ? '#121212' : '#2a1a10', roughness: 0.3, clearcoat: 1 }), fio = tipo === 3 ? 0.012 : 0.026, L = 0.25, A = tipo === 2 ? 0.21 : 0.185, z = olhos[0]!.z + 0.42;
  for (const o of olhos) {
    const pts: THREE.Vector3[] = []; for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, n = tipo === 2 ? 2 : 3.4, c = Math.cos(a), s = Math.sin(a); const x = Math.sign(c) * Math.abs(c) ** (2 / n) * L; pts.push(new THREE.Vector3(o.x + x, o.y - 0.03 + Math.sign(s) * Math.abs(s) ** (2 / n) * A, z - Math.abs(o.x + x) ** 2 * 0.22)); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 80, fio, 8, true), mat));
    const s = Math.sign(o.x), x = o.x + s * L, orelha = 0.75;
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(x, o.y + 0.05, z - x * x * 0.22), new THREE.Vector3(s * orelha, o.y + 0.05, 0.9), new THREE.Vector3(s * (orelha + 0.02), o.y, 0.35)]), 24, fio, 6), mat));
  }
  const x = olhos[0]!.x - L; g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(x, olhos[0]!.y + 0.02, z), new THREE.Vector3(0, olhos[0]!.y + 0.06, z + 0.03), new THREE.Vector3(-x, olhos[0]!.y + 0.02, z)]), 12, fio, 6), mat));
  return g;
}
const mCamisa = new THREE.MeshStandardMaterial({ color: '#d9d9d9', normalScale: new THREE.Vector2(1.5, 1.5), normalMap: await tex('camisa_normal', false), roughness: 0.85, side: THREE.DoubleSide });
const mOlho = new THREE.MeshPhysicalMaterial({ map: await tex('brown_eye'), color: '#b5aca6', roughness: 0.18, clearcoat: 0.7, clearcoatRoughness: 0.08, envMapIntensity: 0.5, transparent: true, alphaTest: 0.01 });
const preto = new THREE.MeshBasicMaterial({ color: 0, side: THREE.DoubleSide }), branco = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, toneMapped: false });

async function fotografar(n: number, muda: Partial<Pessoa> = {}) {
  const t0 = performance.now(), q = PARECIDOS[rostos.fixos[n] ?? ''], p: Pessoa = { ...(q ? vestirFicha(sortear(n, q.tom), q) : sortear(n)), ...muda }, v = new Float32Array(BASE), soma = (nome: string, w: number) => { if (Math.abs(w) < 0.004) return; const [ix, d] = alvo(nome); for (let i = 0; i < ix.length; i++) for (let k = 0; k < 3; k++) v[ix[i]! * 3 + k]! += d[i * 3 + k]! * w; };
  soma('caucasian', p.raca[0]); soma('asian', p.raca[1]); soma('african', p.raca[2]); for (const [k, w] of Object.entries(p.ajustes)) soma(k, w);
  const g = new THREE.Group(), por = (geo: THREE.BufferGeometry, m: THREE.Material, sombra = true) => { const q = new THREE.Mesh(geo, m); q.castShadow = sombra; q.receiveShadow = true; g.add(q); return q; };
  const raspado = p.cabelo === 'raspado', cor = new THREE.Color(p.corCabelo);
  pele.map = pele.bumpMap = await tex(`pele_${p.pele[0]}`); usos.mapaB.value = await tex(`pele_${p.pele[1]}`); usos.mistura.value = p.pele[2]; usos.matiz.value.fromArray(p.matiz); usos.pelo.value.copy(cor).multiplyScalar(0.7);
  usos.barba.value = Math.min(1, p.barba * 1.1); usos.soFrente.value = p.barbaTipo === 2 ? 1 : 0; usos.raspa.value = raspado ? 0.55 + p.raspado * 0.45 : 0.75; usos.sardas.value = p.sardas;
  corPelo.value.copy(cor); tamBarba.value = 0.015 + p.barba ** 4 * 0.1; fBarba.value = 0.2 + p.barba * 0.72; tamCabelo.value = 0.015 + p.raspado ** 2 * 0.075; fCabelo.value = 0.62 + p.raspado * 0.45;
  const gc = geometria(corpo, v); gc.setAttribute('neutra', new THREE.BufferAttribute(NEUTRA, 3)); por(gc, pele);
  if (p.barba > 0.5) matBarba.forEach((m, k) => { por(gc, m, false).renderOrder = k + 1; });
  if (raspado) matCabelo.forEach((m, k) => { por(gc, m, false).renderOrder = k + 1; }); else por(vestir(p.cabelo, v), await mechas(p.cabelo, p.corCabelo));
  por(vestir(p.sobrancelha, v), await mechas(p.sobrancelha, p.corCabelo, 'fino'), false); por(vestir('eyelashes01', v), await mechas('eyelashes01', '#0d0a08', 'fino'), false);
  mOlho.map = await tex(`${p.olho}_eye`);
  por(vestir('olhos', v), mOlho, false);
  if (p.oculos) g.add(oculos(p.oculos, v));
  const camisa = por(vestir('camisa', v), mCamisa);
  // Vira a cabeça em volta do pescoço e recentra.
  g.rotation.set(0, p.giro, p.inclina * 0.5); let oy = 0; for (let i = 0; i < 40; i++) oy += v[(14600 + i) * 3 + 1]! / 40; g.position.set(-Math.sin(p.giro) * 0.55, OLHO_Y - oy, 0); cena.add(g);
  gl.render(cena, cam); const foto = tela.toDataURL('image/png');
  // Segunda passada: só o que é camisa fica branco, para o jogo pintar com a cor do time.
  g.traverse((o) => { if (o instanceof THREE.Mesh) { const m = o.material as THREE.MeshStandardMaterial; o.material = o === camisa ? branco : preto; o.visible = o === camisa || !(m.transparent || (m.map && m !== pele)); } });
  gl.shadowMap.autoUpdate = false; gl.render(cena, cam); gl.shadowMap.autoUpdate = true; const mascara = tela.toDataURL('image/png');
  cena.remove(g); g.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  return { foto, mascara, cabelo: p.cabelo, cor: p.corCabelo, tom: p.tom, ms: Math.round(performance.now() - t0) };
}
Object.assign(globalThis, { fotografar, pronto: true });
