# ADR 0003 — Terreno por estatística municipal

A cobertura do solo e o desmatamento do hexágono vêm das tabelas municipais oficiais (MapBiomas e PRODES), repartidas pela fração de área município→hex. Rasters nacionais de 30 m não cabem na memória do sandbox offline e puxariam GDAL ou rasterio.
