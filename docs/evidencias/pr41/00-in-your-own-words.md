# PR 41 — Lentes iguais em todas as UFs

## Entendimento do problema
Hoje `SP` carrega um índice legado próprio (`/data/sp/lentes/index.json`) com 12 lentes onde `Ouro` significa `PIB Municipal` (`R$ mil`) e `Ciência & Educação` usa o ID `ciencia_educacao`, enquanto as outras 26 UFs carregam o índice nacional unificado (`/data/br/lenses_index.json`), onde `Ouro` é `PIB per capita` (`R$/hab`) e os nomes, unidades e IDs são consistentes em todo o país.

## Objetivo
1. Fazer `loadScope("SP")` usar o mesmo `ensureBrLensIndexLoaded()` das demais 26 UFs, preservando os recursos extras exclusivos de SP (`pointsData`, `citiesData`, `explorerData` e `sourcesCatalog`) e mantendo compatibilidade de aliases legados na URL (ex.: `?lente=ciencia_educacao` → `ciencia`, `?lente=desenvolvimento` → `amenidades`).
2. Garantir por testes unitários e E2E que `SP` e `MT` expõem exatamente o mesmo conjunto de lentes, com `Ouro = PIB per capita` (`R$/hab`) em ambas as UFs.
