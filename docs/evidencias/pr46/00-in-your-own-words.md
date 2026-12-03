# PR 46 — Lentes Censo 2022 no Mapa & Linha do Tempo de Turnos

## Entendimento do problema
No PR 44 integramos Crescimento 2010–2022, Idade Mediana e Alfabetização (15+) no City View e no Comparar, mas ainda não podíamos pintá-los no mapa hexagonal das 27 UFs e do Brasil, nem explorar a linha do tempo dos Turnos (2010 → 2022 → 2026) no município.

## Objetivo
1. Expor **3 novas lentes** no catálogo nacional (`crescimento`, `alfabetizacao`, `idade_mediana`) para todas as 27 UFs (`cartogramLens.ts`) e para o Brasil H3 res 3 (`br_res3.json`), elevando de 22 para **25 lentes temáticas disponíveis**.
2. Adicionar uma **Linha do Tempo de Turnos (`2010 → 2022 → 2026`)** no City View (derivada deterministicamente da população 2022, taxa de crescimento geométrico 2010→2022 e dados eleitorais/cívicos recentes), com botão para abrir a lente `Crescimento` no mapa.
3. Garantir testes determinísticos (`pr46_turns_lenses.test.ts` e E2E `PR 46` em `app.spec.ts`), mantendo o bundle JS abaixo de `180.000 B`.
