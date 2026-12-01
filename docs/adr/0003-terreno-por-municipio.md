# ADR 0003 — Terreno e Desmatamento por Estatísticas Municipais (MapBiomas e PRODES)

- **Status:** Aceito (PR 9)
- **Contexto:** O plano inicial previa calcular cobertura do solo (MapBiomas) e desmatamento (INPE PRODES) por estatística zonal diretamente sobre rasters GeoTIFF de alta resolução.
- **Decisão:** Utilizar as tabelas oficiais de **estatísticas municipais** do MapBiomas e do PRODES, reconciliando-as para a grade hexagonal H3 pela fração de área (`area_fraction`) de cada município dentro do hexágono.
- **Motivos:**
  1. **Memória e tempo de execução:** Rasters nacionais em 30 m exigiriam dezenas de GB de RAM e tempo inviável no sandbox offline sem rede.
  2. **Determinismo e conservação:** A reconciliação por fração de área em projeção equivalente (Albers Equal Area) garante conservação exata de áreas (`±1%`) e reprodutibilidade bit a bit.
  3. **Zero dependências nativas pesadas:** Evita acoplar `rasterio`/GDAL no pipeline Python.
- **Consequências:** A classe dominante do hex reflete a composição municipal ponderada por área; em futuros aprimoramentos (pós-v1), estatísticas zonais por satélite podem ser plugadas na mesma interface `HexTerrainRecord`.
