# PR 27 — Onda 3 de Fontes Oficiais: IBGE Censo 2022 (Água Encanada) e ANAC (Aeródromos Públicos)

## Entendimento do problema
Continuando a execução da priorização das fontes oficiais abertas:
5. **IBGE Censo 2022 · SIDRA 6804 (Abastecimento de Água por Rede Geral)**:
   - Nova lente nacional **`agua`** (*Água Tratada · Rede Geral de Distribuição*, `%`, grupo `Infraestrutura`, cobertura 5.570/5.570 municípios, Censo 2022).
6. **ANAC · Dados Abertos (`AerodromosPublicos.json`, nov/2026)**:
   - Integração dos **496 aeródromos públicos cadastrados na ANAC** por município (contagem + indicador de presença aeronáutica), ativando a lente nacional **`porto_aerodromo`** (*Aeródromos & Portos*, `aeródromos`, grupo `Infraestrutura`) no mapa nacional, Explorer, City View e Comparador.

## Restrições e invariantes
- Todo processamento é determinístico (`pipeline/sources/ibge_agua/`, `pipeline/sources/anac/`), com cache em `data/raw/` e registro em `data/manifest.json`.
- Nenhum teste acessa a rede (apenas fixtures sintéticas em `tests/`).
- Exportação para todas as 27 UFs (`*_lenses/*.json`), `br_res3.json`, `lenses_index.json`, `explorer_br.json`, `sources.json`, City View e Comparador.
- Todos os gates (`make check`, `make web-build`, `make verify`, `make e2e`) devem passar antes do merge.
