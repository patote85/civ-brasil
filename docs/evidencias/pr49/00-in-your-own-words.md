# PR 49 — Linha do tempo no mapa (`2010 ↔ 2022`, `?turno=`, PNG por turno)

## Entendimento do problema
No PR 46/47 adicionamos a linha do tempo `2010 → 2022 → 2024–2026` no City View, mas o mapa em si ainda não permitia alternar entre o turno **2010** e o turno **2022** na lente de População.

## Objetivo
1. Adicionar estado compartilhável `?turno=2010|2022` em `urlState.ts` (padrão `2022`, omitido da URL quando padrão).
2. Exibir um slider compacto `2010 ↔ 2022` (`#turn-slider`) no mapa para as lentes `populacao` e `crescimento`.
3. No turno `2010`, recalcular deterministicamente a população estimada de 2010 (`pop / (1 + g/100)^12`) nos cartogramas 1:1 das 27 UFs e no Brasil H3 res 3, atualizando legenda, mapa e título do PNG exportado (`Turno 2010`).

## Critério de aceite
- Testes unitários em `web/src/pr49_map_turns.test.ts` e E2E `PR 49` em `web/e2e/app.spec.ts`.
- Bundle JS mantido abaixo de `180.000 B` e todos os gates (`make check`, `make web-build`, `make verify`, `make e2e`, CI) verdes.
