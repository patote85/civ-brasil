# PR 33 — `/in-your-own-words`

## Problema e objetivo do usuário
Nos mapas estaduais atuais (grade fixa H3 res 5), há duas falhas estruturais de UX e consolidação de dados:
1. Regiões densas (RMSP, Baixada Santista, Grande Recife, etc.) colocam **várias cidades no mesmo hexágono**, exigindo rateio dasimétrico e chips de troca (`hex-mun-switcher`).
2. Municípios extensos aparecem em **dezenas de hexágonos repetidos**, diluindo os números municipais e fazendo o usuário clicar em hexágonos diferentes esperando encontrar outra cidade.

Seguindo o plano recomendado ([plano_1_hex_1_municipio.md](plano_1_hex_1_municipio.md), Opção A — Cartograma Hexagonal 1:1) em ordem:

### Etapa 1 — Gerador Determinístico de Cartograma Hexagonal 1:1 (`pipeline/grid/cartogram.py`)
- Para cada uma das 27 UFs (5.570 municípios), usar as coordenadas reais `(x, y)` já projetadas em `explorer_br.json` (Albers Equal Area) para cada município.
- Construir uma malha hexagonal axial regular `(q, r)` com orientação pointy-top, centrada na mediana espacial da UF, com número de células candidatas suficiente em torno da distribuição real dos municípios.
- Executar atribuição ótima 1:1 município → hexágono (via algoritmo determinístico de atribuição ótima / relaxação espacial + refinamento 2-opt minimizando a distância quadrática normalizada ao centroide real), garantindo:
  - `len(hexes) == mun_count` (ex.: SP = 645, MG = 853, AM = 62, DF = 1, total BR = 5.570).
  - `len(set(cd_mun)) == mun_count` (bijeção perfeita 1:1: zero hexágonos vazios, zero duplicatas, zero municípios divididos).
  - Determinismo bit-a-bit entre execuções.
- Validar invariantes em `tests/test_pr33_cartogram.py`.

### Etapa 2 — Lentes Exatas 1:1 (Sem Rateio Dasimétrico)
- Exportar `web/public/data/br/cartogram/<uf>.json` no formato compatível com `GridData` (`uf`, `mode: "cartogram-1to1"`, `hex_count`, `bbox`, `hexes` com `h3` único `c1:<cd_mun>`, `x`, `y`, `cd_muns: [cd_mun]`, `municipios: [nome]`, `municipio_count: 1`, `verts`), preservando a mesma interface geométrica do renderizador!
- No frontend (`web/src/cartogram/cartogramLoader.ts`), construir o `LensData` de qualquer lente **100% diretamente de `explorer_br.json`** (fonte única de verdade!) para o `cd_mun` de cada hexágono — garantindo conservação exata (`sum(hex_values) == sum(mun_values)` com erro `0.0`) e zero arquivos duplicados de lentes.
- Manter os artefatos legados (`web/public/data/sp_hex.json` e `web/public/data/sp/`) intactos para não quebrar verificadores legados de `pipeline/verify.py`.

### Etapa 3 — Frontend & UX (`web/src/`)
- Ativar o **Cartograma 1:1 (1 Hex = 1 Município)** como grade padrão em todas as 27 UFs (incluindo SP, RJ, MG, PE, AM, ES, DF).
- No clique em qualquer hexágono de uma UF, abrir diretamente o City View do município exclusivo daquele hexágono (zero ambiguidade, zero hexágono repetido).
- Exibir um indicador claro no subtítulo/barra (`1 Hex = 1 Município`) e manter o orçamento do bundle JS abaixo de `150 KB` (usando carregamento dinâmico / lazy-load onde apropriado).
- Validar com testes unitários (`tests/test_pr33_cartogram.py`, `web/src/pr33_cartogram.test.ts`) e atualizar/adicionar E2E em `web/e2e/app.spec.ts`.
