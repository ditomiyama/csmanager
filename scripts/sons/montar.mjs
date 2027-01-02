// Tira os sons do CS2 dos arquivos pak01 e grava pacote-cs2/sons/*.wav, fora do git. Uso: node scripts/sons/montar.mjs <pasta com pak01_dir.vpk> [--lista]
// --lista só diz quais pak01_xxx.vpk são necessários. Depois: node scripts/mapas/empacotar.mjs
import { closeSync, mkdirSync, openSync, readFileSync, readSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [pasta, so] = process.argv.slice(2), S = 'pacote-cs2/sons', A = 'weapons/';
// nome no jogo: [arquivo no CS2, segundos, pico]
const SONS = {
  'voz-plantou': ['vo/announcer/cs2_classic/bombpl', 3, 0.9], 'voz-desarmou': ['vo/announcer/cs2_classic/bombdef', 3, 0.9], 'voz-ct': ['vo/announcer/cs2_classic/ctwin', 3, 0.9], 'voz-tr': ['vo/announcer/cs2_classic/terwin', 3, 0.9],
  'arma-glock': [A + 'glock18/glock_01', 0.9, 0.9], 'arma-usp': [A + 'usp/usp_01', 0.8, 0.6], 'arma-p250': [A + 'p250/p250_01', 0.9, 0.9], 'arma-fiveseven': [A + 'fiveseven/fiveseven_01', 0.9, 0.9], 'arma-tec9': [A + 'tec9/tec9_02', 0.9, 0.9], 'arma-deagle': [A + 'deagle/deagle_01', 1.2, 0.95],
  'arma-mac10': [A + 'mac10/mac10_01', 0.8, 0.85], 'arma-mp9': [A + 'mp9/mp9_01', 0.8, 0.85], 'arma-galil': [A + 'galilar/galil_01', 1, 0.95], 'arma-famas': [A + 'famas/famas_01', 1, 0.95], 'arma-ak47': [A + 'ak47/ak47_01', 1.1, 0.95], 'arma-m4a4': [A + 'm4a1/m4a1_01', 1.1, 0.95], 'arma-m4a1s': [A + 'm4a1/m4a1_silencer_01', 0.9, 0.65],
  'arma-ssg08': [A + 'ssg08/ssg08_01', 1.2, 0.95], 'arma-awp': [A + 'awp/awp_01', 1.8, 0.98],
  he: [A + 'hegrenade/hegrenade_detonate_02', 2, 0.95], flash: [A + 'flashbang/flashbang_explode1', 1.2, 0.9], smoke: [A + 'smokegrenade/smoke_emit', 2, 0.6], fogo: [A + 'molotov/molotov_detonate_1', 2, 0.8],
  bipe: [A + 'c4/c4_beep2', 0.5, 0.6], desarmou: [A + 'c4/c4_disarmfinish', 1.2, 0.7], explodiu: [A + 'c4/c4_explode1', 3, 0.98], cabeca: ['player/headshot_noarmor_01', 0.8, 0.8], morte: ['player/death1', 0.9, 0.7],
};
const b = readFileSync(`${pasta}/pak01_dir.vpk`), indice = new Map(); let p = 28;
const texto = () => { const i = b.indexOf(0, p), r = b.toString('latin1', p, i); p = i + 1; return r; };
for (let e; (e = texto());) for (let d; (d = texto());) for (let n; (n = texto());) { const pre = b.readUInt16LE(p + 4); indice.set(`${d}/${n}.${e}`, { pak: String(b.readUInt16LE(p + 6)).padStart(3, '0'), em: b.readUInt32LE(p + 8), tam: b.readUInt32LE(p + 12), pre: b.subarray(p + 18, p + 18 + pre) }); p += 18 + pre; }
const itens = Object.entries(SONS).map(([nome, [arq, seg, pico]]) => { const x = indice.get(`sounds/${arq}.vsnd_c`); if (!x) throw new Error(`O CS2 não tem mais ${arq}`); return { nome, arq, seg, pico, ...x }; });
if (so === '--lista') { console.log([...new Set(itens.map((x) => `game/csgo/pak01_${x.pak}.vpk`))].join('\n')); process.exit(); }

rmSync(S, { recursive: true, force: true }); mkdirSync(S, { recursive: true });
const nav = await chromium.launch({ channel: 'chrome' }), pg = await nav.newPage(); let soma = 0;
for (const x of itens) {
  const d = Buffer.alloc(x.tam), h = openSync(`${pasta}/pak01_${x.pak}.vpk`); readSync(h, d, 0, x.tam, x.em); closeSync(h);
  // O áudio vem depois do cabeçalho; a parte DATA começa com taxa, formato (0 PCM16, 1 PCM8, 2 MP3) e canais.
  const a = Buffer.concat([x.pre, d]), ini = 8 + a.readUInt32LE(8); let q = 0;
  for (let i = 0; i < a.readUInt32LE(12); i++) { const o = ini + i * 12; if (a.toString('latin1', o, o + 4) === 'DATA' && a.readUInt32LE(o + 8)) q = o + 4 + a.readUInt32LE(o + 4); }
  // O AK-47 vem no formato novo, com cabeçalho comprimido: nele é PCM16, 44100 Hz e dois canais (conferido pelo total de amostras).
  const cab = a.subarray(0, a.readUInt32LE(0)), novo = !q && cab.includes('PCM16') && cab.includes(Buffer.from('44ac0000', 'hex'));
  const taxa = novo ? 44100 : a.readUInt16LE(q), formato = novo ? 0 : a[q + 2], canais = novo ? 2 : a[q + 3];
  if ((!q && !novo) || formato > 2 || !taxa || !canais) throw new Error(`${x.arq}: formato ${formato} desconhecido`);
  const pcm = await pg.evaluate(async ({ dados, taxa, formato, canais, seg, pico }) => {
    const R = 32000, u = Uint8Array.from(atob(dados), (c) => c.charCodeAt(0)); let buf;
    if (formato === 2) buf = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(u.buffer);
    else { const t = formato ? 1 : 2, n = Math.floor(u.length / t / canais), v = new DataView(u.buffer); buf = new AudioBuffer({ length: n, numberOfChannels: canais, sampleRate: taxa }); for (let c = 0; c < canais; c++) { const o = buf.getChannelData(c); for (let i = 0; i < n; i++) { const k = (i * canais + c) * t; o[i] = formato ? (v.getUint8(k) - 128) / 128 : v.getInt16(k, true) / 32768; } } }
    const n = Math.ceil(Math.min(seg, buf.duration) * R), oc = new OfflineAudioContext(1, n, R), s = oc.createBufferSource(); s.buffer = buf; s.connect(oc.destination); s.start();
    const o = (await oc.startRendering()).getChannelData(0), m = o.reduce((z, y) => Math.max(z, Math.abs(y)), 0), cauda = seg < buf.duration ? n * 0.4 : n * 0.03, r = new Uint8Array(n * 2), w = new DataView(r.buffer);
    for (let i = 0; i < n; i++) w.setInt16(i * 2, Math.round(o[i] / (m || 1) * pico * Math.min(1, (n - i) / cauda) * 32767), true);
    let z = ''; for (let i = 0; i < r.length; i += 8192) z += String.fromCharCode(...r.subarray(i, i + 8192)); return { d: btoa(z), m };
  }, { dados: a.subarray(a.readUInt32LE(0)).toString('base64'), taxa, formato, canais, seg: x.seg, pico: x.pico });
  const som = Buffer.from(pcm.d, 'base64'), c = Buffer.alloc(44);
  c.write('RIFF', 0); c.writeUInt32LE(36 + som.length, 4); c.write('WAVEfmt ', 8); c.writeUInt32LE(16, 16); c.writeUInt16LE(1, 20); c.writeUInt16LE(1, 22); c.writeUInt32LE(32000, 24); c.writeUInt32LE(64000, 28); c.writeUInt16LE(2, 32); c.writeUInt16LE(16, 34); c.write('data', 36); c.writeUInt32LE(som.length, 40);
  writeFileSync(`${S}/${x.nome}.wav`, Buffer.concat([c, som])); soma += som.length;
  console.log(`${x.nome}: ${(som.length / 64000).toFixed(2)} s, pico original ${pcm.m.toFixed(2)}, ${['PCM16', 'PCM8', 'MP3'][formato]} ${taxa} Hz, ${canais} canal(is)`);
}
await nav.close(); console.log(`${itens.length} sons, ${(soma / 1e6).toFixed(1)} MB`);
