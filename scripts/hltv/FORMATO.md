# Formato de `public/data/hltv.json`

Quem preenche este arquivo é a tarefa diária (ou uma pessoa). O jogo não depende de como os números chegaram.
Só números e nomes: nunca textos, fotos ou logos. Se o site recusar o acesso, não contorne: deixe o arquivo como está.

```json
{
  "versao": 1,
  "atualizadoEm": "2026-12-29",
  "ranking": { "data": "2026-12-20", "fonte": "Ranking Valve visto na HLTV" },
  "fontes": { "carreira": "...", "recente": "..." },
  "escalaRecente": "outra",
  "times": [
    { "nome": "FURIA", "pontos": 1990, "jogadores": [
      { "nick": "KSCERATO", "carreira": 1.13, "recente": 1.21,
        "bruto": { "kd": 1.2, "adr": 80.1, "kast": 74.0, "kpr": 0.75, "dpr": 0.6, "abertura": 1.05, "clutch": 0.12, "awp": 0.01, "mapas": 60 } }
    ] }
  ]
}
```

- `carreira` e `recente`: rating entre 0,4 e 2,0, ou `null` se não foi coletado. Nunca invente: `null` vira estimativa marcada no jogo.
- `escalaRecente`: `"hltv"` se o rating recente usa a mesma fórmula do de carreira; `"outra"` faz o jogo normalizar antes de misturar.
- `bruto` é opcional, e cada campo dele também. `kast` em %, `clutch` é a fração de clutches vencidos, `awp` é kills de AWP por round, `mapas` é a quantidade nos últimos 3 meses.
- Cada time tem exatamente 5 jogadores. O nome tem de ser igual ao que já está no arquivo.
- Depois de editar: `npm run dados` e `npm run validar-dados`. Só publique se passar.
