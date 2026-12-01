# PR 20 — Comparador "Versus" (Cidade × Cidade / UF × UF) & Ranking no City View

## Problema
Hoje o usuário consegue inspecionar uma cidade no City View ou listar municípios no Explorer, mas não tem:
1. **Contexto de posição relativa no City View:** saber se sua cidade é `#14 de 645 em SP` ou `#38 de 5.570 no Brasil` em população e PIB per capita.
2. **Comparação direta lado a lado ("Versus"):** responder imediatamente a perguntas como *"Santos vs Praia Grande"* ou *"São Paulo vs Minas Gerais"* com barras proporcionais, vencedor por eixo e link compartilhável (`?comparar=...`).

## Solução
1. **Cálculo determinístico de ranking (`computeCityRanks` em `web/src/compare/compare.ts`):**
   - A partir de `explorer_br.json` (ou `sp/explorer.json`), calcula a posição do município na UF e no Brasil por população e por PIB per capita (`rankPopUf`, `totalUf`, `rankPopBr`, `totalBr`, `rankPibPcUf`).
   - Exibe o selo de ranking no `renderCityView` e `renderBrMunView` + botão **"Comparar com…"** que abre o comparador já pré-carregado com aquela cidade no Lado A.
2. **Comparador "Versus" (`web/src/compare/compareModal.ts`):**
   - Alterna entre modo **Municípios (5.570)** e **Estados (27 UFs)**.
   - Busca instantânea sem acento para selecionar Lado A e Lado B, com botão de inverter (`⇄`).
   - Tabela/barras proporcionais em 9 eixos (População, PIB Total, PIB per capita, Vínculos RAIS, IDEB, Leitos CNES, IDHM, Gini [menor = melhor], Homicídios/100k [menor = melhor]) destacando o vencedor de cada métrica e o placar geral.
   - Persistência em URL (`?comparar=cdA,cdB` ou `?comparar=UF1,UF2`) em `urlState.ts` e restauração automática no `bootstrap()`.
   - Botão **`Comparar`** na topbar (`.top-actions`).

## Critérios de aceite
- Testes Vitest em `web/src/pr20_versus_ranking.test.ts` validando `computeCityRanks`, `compareMunicipalities`, `compareUfs`, serialização/parse de `?comparar=` em `urlState.ts` e renderização do modal.
- E2E em `web/e2e/app.spec.ts` abrindo City View (ex.: Santos), vendo o selo de ranking, clicando em "Comparar com…", selecionando Praia Grande, verificando o placar e restaurando `/?comparar=3548500,3541000`.
- `make check`, `make web-build`, `make verify` e `make e2e` passando.
