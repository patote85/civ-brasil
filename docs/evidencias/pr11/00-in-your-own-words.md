# PR 11 — Conselheiros Determinísticos, Cache Offscreen 4X e Orçamento de Performance

## Entendimento do problema

Com as 22 lentes nacionais, Explorer BR (5.570 municípios) e City View dos Arranjos entregues no PR 10, o PR 11 fecha os três pilares finais de experiência e performance antes do release Brasil:

1. **Conselheiros do Civ por regra determinística (`pipeline/civ/conselheiros.yaml` e `pipeline/civ/conselheiros.py`)**:
   - 5 conselheiros: `economia`, `ciencia`, `cultura`, `seguranca`, `territorio`.
   - Regras determinísticas sobre os indicadores oficiais do município (com ordem fixa de prioridade em empates) e templates de frase citando `{municipio}`, `{valor}`, `{media_uf}`, `{fonte}` e `{ano}`.
   - Nenhum LLM em tempo de execução e zero chamadas de rede; os textos são pré-gerados em JSON estático (`web/public/data/br/conselheiros.json` e `web/public/data/sp/conselheiros.json`).
   - Município sem dado para uma regra: o conselheiro **não fala e não inventa** (omissão explícita).
   - Teste que varre 100% dos textos gerados contra uma lista de **termos proibidos** (zero juízo de valor sobre partido, população ou região) e verifica determinismo idêntico entre duas execuções.
   - Painel dos Conselheiros integrado no `City View` (`cityView.ts`) e no `Arranjo View` (`arranjoView.ts`).
2. **Cache offscreen da camada estática 4X (`web/src/renderer.ts`)**:
   - Pré-renderizar os hexágonos de terreno/lente, halo costeiro e fronteiras estaduais em um `HTMLCanvasElement` offscreen indexado por chave de estado `(grid, lensId, mode, filterBucket, lod, width, height, dpr)`.
   - Durante pan/hover/seleção na mesma câmera/zoom ou mesma lente, reutilizar o bitmap offscreen via `drawImage` + apenas desenhar o destaque do hex sob o cursor/selecionado, sprites/banners e minimapa — derrubando o tempo de frame para `< 16 ms` (60 fps).
3. **Orçamento de performance medido e travado no CI (`docs/evidencias/pr11/perf.json`, `pipeline/verify.py`)**:
   - Medir no Playwright (5 repetições, mediana) em `1280×800` e `375×812`: primeiro desenho do mapa, troca de lente e abertura do Explorer; gravar `docs/evidencias/pr11/perf.json`.
   - Travar os limites (mediana + 30% de folga, com explicação de cada número) no `pipeline/verify.py` e no CI.
