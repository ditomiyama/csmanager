// Lê a malha de navegação (.nav, versões 35 e 36) do CS2. Formato documentado pelo ValveResourceFormat e pelo awpy.
export function lerNav(buf) {
  let p = 0;
  const u8 = () => buf.readUInt8(p++), u32 = () => { const v = buf.readUInt32LE(p); p += 4; return v; }, i32 = () => { const v = buf.readInt32LE(p); p += 4; return v; }, f32 = () => { const v = buf.readFloatLE(p); p += 4; return v; };
  const v3 = () => [f32(), f32(), f32()];
  const kv3 = () => {
    p += (8 - (p % 8)) % 8;
    const m = u32(), v = m & 0xff; if ((m & 0xffffff00) >>> 0 !== 0x4b563300 || v < 2 || v > 5) throw new Error('KV3 desconhecido');
    p += 16; const met = u32(); p += 4 + 16 + 4; const unc = i32(), cmp = i32(), nb = i32(), nl = i32(); if (nb || nl) throw new Error('KV3 com blocos');
    let bloco = 0; if (v >= 4) { p += 4; bloco = i32(); }
    let a = unc, b = cmp, c = 0, d = 0; if (v >= 5) { a = i32(); b = i32(); c = i32(); d = i32(); p += 32; }
    p += (met === 0 ? a + c : b + d) + bloco;
  };
  if (u32() !== 0xfeedface) throw new Error('não é um .nav');
  const versao = u32(); if (versao < 35 || versao > 36) throw new Error(`versão ${versao} não suportada`);
  p += 8; if (versao >= 36) kv3();
  const cantos = Array.from({ length: u32() }, v3);
  const pols = Array.from({ length: u32() }, () => { const n = u8(), q = Array.from({ length: n }, () => cantos[u32()]); p += 4; return q; });
  p += 4;
  for (let n = u32(); n > 0; n--) { while (u8()); p += 48; }
  if (versao >= 36) kv3();
  const ids = () => Array.from({ length: u32() }, u32);
  const areas = Array.from({ length: u32() }, () => {
    const id = u32(), flags = buf.readBigInt64LE(p); p += 8; const casco = u8(), pol = pols[u32()]; p += 4;
    const liga = []; for (const _ of pol) for (let n = u32(); n > 0; n--) { liga.push(u32()); p += 4; }
    p += 5; return { id, flags: Number(flags), casco, pol, liga, sobe: ids(), desce: ids() };
  });
  return { versao, areas, lido: p, total: buf.length };
}
/** Malha de colisão: vértices e triângulos. */
export function lerMalha(buf) {
  if (buf.toString('latin1', 0, 4) !== 'AWMH') throw new Error('não é uma malha');
  const nv = buf.readUInt32LE(8), nt = buf.readUInt32LE(12), ab = buf.buffer.slice(buf.byteOffset + 16, buf.byteOffset + 16 + (nv + nt) * 12);
  return { v: new Float32Array(ab, 0, nv * 3), t: new Uint32Array(ab, nv * 12, nt * 3) };
}
