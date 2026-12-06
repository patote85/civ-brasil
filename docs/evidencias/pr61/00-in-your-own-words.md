# PR 61 — Higiene de Arquitetura, Pipeline Idempotente & Remoção de Código Morto

## Entendimento do problema
1. **Código morto e fetches redundantes no frontend:**
   - `renderSearchList` em `web/src/main.ts` tem um bloco morto de ~60 linhas após `if (!query.trim()) return;`.
   - `exportPngDataUrl` em `web/src/renderer.ts` não é mais chamado em nenhum lugar.
   - `ensureSpLoaded` em `web/src/main.ts` baixa `sp/lentes/index.json` (`spLensIndex` nunca é lido) e `sp/sources.json` (sobrescrevendo o catálogo nacional de 128 fontes no Almanaque).
2. **Desempenho e precisão em modais:**
   - `compareModal.ts` recalcula `normalizeSearchText` nos 5.570 municípios a cada tecla digitada. Pré-indexar 1 vez torna a busca O(1) em normalização.
   - `medianOf` em `advisorsModal.ts` pega apenas `s[Math.floor(n/2)]` para pares em vez da média dos dois elementos centrais.
3. **Idempotência de `export_br_pr10_bundle`:**
   - Em `pipeline/civ/br_export.py`, `export_br_pr10_bundle` sobrescreve `lenses_index.json` e `explorer_br.json`, apagando colunas e lentes extras já presentes (Censo 2022 e PRODES) se executado após os loaders. Preservar colunas/lentes extras existentes quando presentes evita regressão silenciosa.

## Critérios de sucesso e invariantes
- Bundle JS reduzido em relação a `182.730 B` sem perda de funcionalidade.
- `medianOf([10, 20, 30, 40]) === 25`.
- `export_br_pr10_bundle` preserva colunas extras de `explorer_br.json` e lentes extras de `lenses_index.json` se já existirem.
- `make check`, `make web-build`, `make verify` e CI E2E passam.
