import { fotoReal } from '../dados/reais';
import rostos from '../dados/rostos.json';
/** Foto montada em 3D (scripts/retratos), sem foto de ninguém. A camisa é pintada na hora com a cor do time. */
const POR = 48, COL = 8, L = 224, M = 112, { total, fixos } = rostos, jeito = rostos.jeito as [string, string, number][];
const donos = new Map(fixos.map((id, i) => [id, i])), reserva = 96;
/** Jogador conhecido tem foto só dele; quem surge na carreira pega uma da reserva, sempre a mesma. */
export function numeroDaFoto(id: string): number {
  const n = donos.get(id); if (n !== undefined) return n;
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return total - reserva + ((Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 8) % reserva);
}
/** O que o boneco do mapa tem em comum com a foto. */
export function aparencia(id: string) { const [pele, cabelo, corte] = jeito[numeroDaFoto(id)]!; return { pele, cabelo, corte }; }

const folhas = new Map<string, Promise<HTMLImageElement>>();
function folha(nome: string): Promise<HTMLImageElement> {
  let f = folhas.get(nome);
  if (!f) {
    folhas.set(nome, f = new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { folhas.delete(nome); erro(new Error(`Foto ${nome} não carregou`)); }; i.src = `${import.meta.env.BASE_URL}rostos/${nome}.webp`; }));
  }
  return f;
}
const prontas = new Map<string, string>(), fazendo = new Map<string, Promise<string>>();
export const fotoPronta = (id: string, cor: string) => fotoReal(id) ?? prontas.get(id + cor);
export function foto(id: string, cor: string): Promise<string> {
  const chave = id + cor, ja = fotoPronta(id, cor); if (ja) return Promise.resolve(ja);
  let p = fazendo.get(chave);
  if (!p) {
    fazendo.set(chave, p = (async () => {
      const n = numeroDaFoto(id), f = Math.floor(n / POR), x = n % COL, y = Math.floor((n % POR) / COL), [im, ma] = await Promise.all([folha(String(f)), folha(`${f}m`)]);
      const c = document.createElement('canvas'), t = document.createElement('canvas'); c.width = c.height = t.width = t.height = L;
      const k = t.getContext('2d')!, g = c.getContext('2d')!; k.drawImage(ma, x * M, y * M, M, M, 0, 0, L, L); k.globalCompositeOperation = 'source-in'; k.fillStyle = cor; k.fillRect(0, 0, L, L);
      g.drawImage(im, x * L, y * L, L, L, 0, 0, L, L); g.globalCompositeOperation = 'multiply'; g.drawImage(t, 0, 0);
      // Multiplicar também pinta onde não há foto; recorta de novo pelo contorno.
      g.globalCompositeOperation = 'destination-in'; g.drawImage(im, x * L, y * L, L, L, 0, 0, L, L);
      const u = c.toDataURL('image/webp', 0.9); if (prontas.size > 500) prontas.clear(); prontas.set(chave, u); return u;
    })().finally(() => fazendo.delete(chave)));
  }
  return p;
}
