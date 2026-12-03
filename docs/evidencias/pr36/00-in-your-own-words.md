# PR 36 — `/in-your-own-words`

## Problema e objetivo do usuário
A legenda atual exibe apenas as 5 faixas de cor, fonte e ano, mas não mostra:
1. **Quantos hexágonos/municípios caem em cada faixa** (histograma de distribuição), o que impede o usuário de saber se os dados são concentrados ou equilibrados.
2. **A direção interpretativa do indicador** (`Maior é melhor`, `Menor é melhor`, ou `Descritivo`), deixando o usuário sem saber se azul/amarelo/vermelho indica desempenho positivo ou alerta (ex.: Mortalidade Infantil, Gini, Homicídios e Queimadas são *menor é melhor*).
3. **Contraste das cores quando uma lente está ativa** no modo Civ 4X (`renderer.ts`), reduzindo ruído de textura para a cor da lente falar mais alto.

## Solução
- Adicionar `getLensDirection(lensId)` e `computeBucketCounts(lensData)` em `web/src/data.ts` (ou `web/src/ui.ts`).
- Atualizar `renderLegend` em `web/src/ui.ts` e `web/src/styles.css` para exibir:
  - Badge de direção (`▲ Maior é melhor`, `▼ Menor é melhor`, `● Descritivo`).
  - Mini barra de histograma + contagem (`N`) ao lado de cada faixa clicável da legenda.
- Ajustar `web/src/renderer.ts` para suavizar o padrão de textura de fundo quando uma lente temática está ativa (diferente de `terreno`), preservando nitidez daltônica.
- Testes unitários em `web/src/pr36_legend_v2.test.ts` e E2E `PR 36` em `web/e2e/app.spec.ts`.
