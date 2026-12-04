# PR 47 — Correções da rodada 03/12 tarde

## Entendimento do problema
Após o PR 46, a revisão do produto identificou 5 pontos de precisão e acabamento para garantir que nenhum número tenha recorte ou ano escondido:
1. **Lentes Censo 2022 no Brasil (`br_res3.json`)**: `crescimento`, `alfabetizacao` e `idade_mediana` estavam agregadas por UF (`uf_dom`), gerando apenas ~27 valores distintos nos 739 hexes. Devem ser agregadas por hex (média ponderada por população dos municípios atribuídos a cada hex H3 res 3), produzindo > 500 valores distintos nos 739 hexes.
2. **Linha do Tempo de Turnos (`cityGame.ts`)**: o passo `"2024–2026 · Turno atual"` não pode exibir `idade_mediana` (que é do Censo 2022). Deve exibir dado recente real (ex.: saldo CAGED 12m quando disponível) e manter `idade_mediana` rotulada como Censo 2022.
3. **`todayIsoDate()` em `America/Sao_Paulo`**: `toISOString().slice(0, 10)` usa UTC e vira o dia às 21h de Brasília. Usar `Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" })` para manter a data de Brasília.
4. **Desafio do Dia**: adicionar botão `"Compartilhar resultado"` (copia texto + link para clipboard / feedback visual, sem backend) e garantir que o desafio não abra sobreposto ao cartão de boas-vindas.
5. **Selos e 1ª faixa não-zero da legenda**: exibir o ano da base nos selos (ex.: `"Gini 2010"`, `"Censo 2022"`, `"IDEB 2023"`) e evitar `"0 – X"` na 1ª faixa após `"Zero"` na legenda (`formatBucket` / `buildLegendBuckets`).

## Critério de aceite
- Testes em `tests/test_pr47_round_fixes.py` (> 500 valores distintos nos 739 hexes para as 3 lentes Censo 2022) e `web/src/pr47_round_fixes.test.ts` (data `America/Sao_Paulo`, selos com ano, 1ª faixa após `"Zero"`, botão compartilhar desafio e label honesto na linha do tempo).
- E2E `PR 47` em `web/e2e/app.spec.ts`.
- `make check`, `make web-build` (`< 180.000 B` JS), `make verify`, `make e2e` e CI verdes.
