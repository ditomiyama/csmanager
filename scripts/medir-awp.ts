// AWP no chão com o time sem nenhuma: quantas vezes alguém livre por perto a deixa lá? Uso: MAPA=de_mirage node scripts/rodar.mjs scripts/medir-awp.ts [rounds]
import { lerMapa } from './ler-mapa';
import { Mapa, dist } from '../src/motor/mapa';
import { Round } from '../src/motor/round';
import { entrada } from '../testes/motor/apoio';
const mapa = new Mapa(lerMapa(process.env.MAPA ?? 'miragem')), N = Number(process.argv[2] ?? 400), t = { rounds: N, caiu: 0, pegou: 0, ignorada: 0, ct: 0 };
for (let s = 0; s < N; s++) {
  const r = new Round(mapa, entrada(s)), livre = new Array(10).fill(0); let ruim = false;
  while (!r.fim) {
    r.tick();
    const awp = r.chao.filter((c) => c.item === 'awp');
    for (const b of r.bonecos) {
      const falta = b.vivo && !r.bonecos.some((o) => o.vivo && o.lado === b.lado && (o.c.arma === 'awp' || o.pegar)) && b.alvo < 0 && !b.acao && b.cego === 0 && !b.salvando;
      // 2 s seguidos livre, a menos de 10 m e em linha reta.
      livre[b.i] = falta && r.restante() > 15 && awp.some((q) => dist(b.x, b.y, q.x, q.y) < 10 && mapa.caminhaReto(b.x, b.y, q.x, q.y)) ? livre[b.i] + 1 : 0;
      if (livre[b.i] === 40) ruim = true;
    }
  }
  if (r.bonecos.some((b) => !b.vivo && b.c.funcao === 'awp')) t.caiu++;
  if (r.eventos.some((e) => e.tipo === 'pegou' && e.item === 'awp')) t.pegou++;
  if (ruim) t.ignorada++;
  if (r.fim!.vencedor === 'CT') t.ct++;
}
console.log(process.env.MAPA ?? 'miragem', JSON.stringify(t));
