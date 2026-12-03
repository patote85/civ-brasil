# PR 39 — Comparativo Justo (Per Capita / Taxas) & Cidades Parecidas

## Entendimento do problema
No modal de comparação (`compare.ts` / `compareModal.ts`), cidades médias ou pequenas eram penalizadas no placar de "vitórias" por métricas de porte absoluto (população, área, PIB total, vínculos formais, leitos totais, aeródromos e focos totais), distorcendo a comparação contra metrópoles.

## Objetivo
1. Manter as métricas de porte absoluto visíveis na tabela para contexto informativo, mas contabilizar vitórias (`winsA` / `winsB`) apenas em indicadores proporcionais, per capita ou de qualidade (`isSizeTotal: true` exclui o indicador do placar).
2. Adicionar sugestão rápida de **"Cidades com porte parecido"** (`findSimilarCities`) no modal de comparação para permitir saltar diretamente para pares de população próxima (priorizando a mesma UF).
3. Garantir testes unitários (`pr39_fair_compare.test.ts`) e E2E (`PR 39` em `app.spec.ts`), passando por `make check`, `make web-build`, `make verify` e `make e2e`.
