# civ-brasil

O Brasil em linguagem de **Civilization**, com dados públicos oficiais (IBGE, INEP, CNES/DATASUS, RAIS, ANEEL, ANTAQ, TSE, IPEA, MDS, MapBiomas, INPE PRODES, INMET e ICMBio) reconciliados numa grade hexagonal H3.

Inspirado no [USA Civ](https://karpathy.ai/usaciv/) de Andrej Karpathy. Cobertura completa das **27 UFs e 5.570 municípios** (piloto detalhado de SP em H3 res 5 + visão Brasil em H3 res 3 com drill-down sob demanda por UF e Arranjos Populacionais).

## Arquitetura

- **Pipeline determinístico (`pipeline/`)**: Python 3.13 (`uv`), `h3`, `shapely`, `pyproj`, `openpyxl` e `pyarrow`. Sem banco de dados e sem leitura/transformação de dados por LLMs.
- **Grade espacial**: células H3 resolução 5 por UF (32.173 hexes no Brasil) e resolução 3 para a visão nacional (739 hexes), com interseções municipais em projeção Albers Equal Area.
- **Site estático (`web/`)**: Vite + TypeScript estrito + motor procedural 4X em **Canvas 2D puro** (biomas, costa náutica, fronteiras estaduais, sprites de cidades/recursos e cache offscreen), consumindo apenas JSON estático versionado, sem mapa-base externo e sem chamadas de rede em runtime.
- **Conselheiros e Lentes**: 22 lentes nacionais agrupadas em 6 categorias e 5 Conselheiros determinísticos pré-gerados via regras YAML.

## Comandos principais

- `make setup`: instala dependências Python e web (`uv sync --dev --locked` e `npm --prefix web ci`).
- `make check`: executa `ruff`, `lint-imports`, `eslint`, `mypy --strict`, `tsc --noEmit`, `pytest` e `vitest`.
- `make data-sp`: verifica ou baixa os brutos do IBGE (via `CIVBR_RAW` quando offline) e gera os artefatos de SP.
- `make web-build`: compila o site estático em `web/dist/`.
- `make verify`: valida o build, invariantes espaciais/estatísticos e orçamento de performance (`perf.json`).
- `make e2e`: executa os testes end-to-end Playwright em desktop (`1280×800`) e mobile (`375×812`).

## Fontes, licença e relato de erros

- Todas as fontes oficiais, licenças, URLs e hashes SHA-256 estão documentados no Almanaque dentro do aplicativo e em `data/manifest.json`.
- Licença: **MIT** (ver [LICENSE](LICENSE)).
- Encontrou alguma divergência nos dados? Abra uma issue em `patote85/civ-brasil` informando o código IBGE do município (`cd_mun`), a lente e a fonte oficial de referência.
