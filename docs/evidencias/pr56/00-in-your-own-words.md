# PR 56 — Melhorias de Dados & Novas Lentes (D1–D4)

## Entendimento do problema
1. **D1 — Lentes subaproveitadas:** `autonomia_fiscal_pct` (5.568/5.570 municípios) e `caged_saldo_12m` (5.570/5.570) já existem no parquet nacional e no `explorer_br.json`, mas ainda não aparecem como lentes temáticas no seletor do mapa.
2. **D2 — Sinalização de ano-base 2010:** As lentes `amenidades` (IDHM) e `desigualdade` (Gini) referem-se a 2010; o seletor `Mais lentes ▾` deve exibir claramente `(2010)` ao lado delas (como nos selos do City View).
3. **D3 — Transparência para "Sem dado":** Municípios sem IDEB (`80`) ou sem coleta de esgoto (`25`) devem indicar explicitamente `"Sem dado oficial"` no City View em vez de apenas `"—"`.
4. **D4 — Contexto de percentil:** Calcular deterministicamente o percentil do município dentro da UF/BR para a lente ativa.

## Critérios de sucesso e invariantes
- `autonomia_fiscal` e `caged_saldo` funcionam em `BR` (res 3) e nas 27 UFs (`cartogram-1to1`), com `source_id`, `ano_ref` e `unit` válidos.
- `amenidades` e `desigualdade` exibem ano `2010` no seletor de lentes.
- `make check`, `make web-build`, `make verify` e CI passam sem regressões.
