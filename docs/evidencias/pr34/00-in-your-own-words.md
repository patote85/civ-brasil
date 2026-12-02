# PR 34 — `/in-your-own-words`

## Problema e objetivo do usuário
Um usuário sugeriu incluir o **número de habitantes** (em formato legível e exato para comparação) e a **densidade populacional (hab/km²)** no detalhe das cidades (City View) para facilitar a comparação direta entre municípios.

## Arquitetura e invariantes
1. **Fonte única de verdade (`pipeline/civ/br_export.py`)**:
   - Calcular `area_km2` por município (`cd_mun`) a partir dos arquivos `data/processed/<uf>_municipio_hex.parquet` (soma exata das áreas municipais por UF) e derivar `densidade_hab_km2 = round(pop / area_km2, 1)`.
   - Exportar `area_km2` e `densidade_hab_km2` em `explorer_br.json` e sincronizar automaticamente para `web/public/data/sp/explorer.json` via `sync_sp_explorer_from_br()`.
2. **Detalhe da Cidade (`cityView.ts` e `arranjoView.ts`)**:
   - Exibir **Habitantes (2022)** com o número exato formatado em pt-BR (ex.: `11.451.999 hab.`) no bloco principal de destaque, tanto no Top 80 quanto nos demais 5.490 municípios.
   - Exibir **Densidade Pop.** (`hab/km²`) no bloco principal de destaque de ambos os layouts.
3. **Comparativo (`compare.ts`)**:
   - Incluir **Densidade Populacional (hab/km²)** e **Área Territorial (km²)** em `MUN_SPECS` e exibir o número exato de habitantes no comparativo entre cidades.
4. **Validação**:
   - Invariantes em `tests/test_pr34_pop_density.py` (cobertura 5.570/5.570 com `area_km2 > 0` e `densidade_hab_km2 > 0`, e sincronização SP).
   - Testes unitários em `web/src/pr34_pop_density.test.ts` e E2E Playwright (`PR 34`) em desktop e mobile.
