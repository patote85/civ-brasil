# PR 53 — Poteto Endgame: O(1) Banner Cache, Subtração de Código & Property Tests (PR 52)

## Entendimento do problema
Seguindo o checklist pós-sequência (`@poteto`):
1. **Desempenho:** `formatBannerPrimaryValue` fazia busca linear `O(hex_count)` para cada hub a cada frame de pan. Cachear o índice de hex por `(grid, cd_mun)` em um `WeakMap` reduz o custo por frame de `O(H × N)` para `O(1)`.
2. **Subtração:** compactar `parseExplorerDataset` em `web/src/data.ts` para reduzir o bundle JS mantendo comportamento idêntico.
3. **Property tests & invariantes:** cobrir todas as correções do PR 52 (`anos` sem `,0`, `formatBannerPrimaryValue` 2010 vs 2022 + equivalência O(1) vs O(N), aviso `(base pequena)` para `pop < 5000` incluindo Borá/SP).

## Critério de aceite
- `web/src/pr53_poteto_endgame.test.ts` e `tests/test_pr53_invariants.py` passando.
- `make check`, `make web-build` (`< 180.000 B`), `make verify`, `make e2e` e CI verdes.
