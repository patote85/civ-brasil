# PR 64 — Rodada Final `@poteto` (Perf, Subtração, Property Tests & Invariantes Exaustivos)

- **Auditoria de performance e subtração de código**: verificação de gargalos O(N²) e remoção de código morto ou redundante sem alterar comportamento.
- **Property tests de todos os bugs corrigidos (PRs 60–63)**:
  - `formatPtBrCompact`: preserva sinal negativo, sufixos `k`/`mi`/`bi` e nunca produz `NaN`/`undefined` para qualquer finito.
  - `escapeHtml`: neutraliza `<`, `>`, `&`, `"` e `'` em entradas arbitrárias.
  - `medianOf`: exata em vetores ímpares, pares e vazia (`0`).
  - `getPaletteColors("diverging", mode)` e `resolveBannerPos`: invariantes cartográficos em `atlas` e `civ`.
  - `parseUrlState` / `serializeUrlState`: round-trip idempotente para histórico `BR ↔ UF ↔ Cidade`.
- **Invariantes exaustivos em dados reais (`5.570` municípios / `27` UFs)**:
  - Todos os municípios em `br_explorer.json` possuem `cd_mun` de 7 dígitos, UF válida entre as 27 UFs, `pop > 0` e coordenadas finitas.
  - Todas as lentes em `lenses_index.json` possuem paleta válida em `PALETTES`.
