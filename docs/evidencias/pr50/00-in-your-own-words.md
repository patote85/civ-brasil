# PR 50 — Dados que faltam: Mortalidade Infantil (SIM+SINASC) e Desmatamento (PRODES) por município

## Entendimento do problema
1. A lente `saude_preventiva` (Mortalidade Infantil) atualmente exibe `ano_ref: 2010` (Atlas Brasil). Precisamos atualizar/suportar dados recentes do **SIM+SINASC** (DATASUS / Ministério da Saúde) por município.
2. Ainda falta a lente de **Desmatamento (PRODES / INPE)** por município (`desmatamento_prodes_km2` em km²), distinta de `queimadas` (focos de calor).

## Objetivo
1. Criar loader determinístico `pipeline/sources/inpe_prodes/loader.py` (seguindo `pipeline/sources/_common.py` e `pipeline/sources/inpe_queimadas/loader.py`) para ingerir incremento anual PRODES por município (km²), atualizar `explorer_br.json`, `sp/explorer.json`, `br_res3.json`, `lenses_index.json`, `sources.json` e `data/manifest.json`.
2. Atualizar `datasus_mortalidade` / `lenses_index.json` com metadados/dados SIM+SINASC mais recentes disponíveis por município.
3. Habilitar a lente `desmatamento` nos cartogramas 1:1 das 27 UFs (`cartogramLens.ts`) e no Brasil H3 res 3, mantendo o bundle JS abaixo de `180.000 B`.

## Critério de aceite
- Testes determinísticos offline em `tests/test_pr50_sim_prodes.py` (sem acesso à rede) e `web/src/pr50_prodes.test.ts` + E2E `PR 50` em `web/e2e/app.spec.ts`.
- `make check`, `make web-build`, `make verify`, `make e2e` e CI verdes.
