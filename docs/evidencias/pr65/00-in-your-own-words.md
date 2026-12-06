# PR 65 — Correção Geográfica: Espírito Santo, Vitória, DF e Fernando de Noronha (In Your Own Words)

- **Causa-raiz**: O Arquipélago de Trindade e Martim Vaz (`-20,55°, -29,35°`, `pop = 0`, `PIB = null`) integra o polígono de Vitória (`3205309`) e puxava o mapa do Brasil, a âncora do hub `ES`, a malha `es_grid.json` e o centroide de Vitória em `cartogram/es.json` 1.200 km para o meio do Atlântico. Além disso, o `DF` caía no fallback `(500, 350)` em `br_res3.json` e Fernando de Noronha comprimía o interior de `PE` em `pe_grid.json`.
- **Correções**:
  1. Filtrar células oceânicas desabitadas (`lon > -34.0°` com `pop == 0`) antes da projeção de `br_res3.json`, `es_grid.json` e dos centroides de `cartogram.py` (devolvendo Vitória para junto de Vila Velha/Serra/Cariacica e expandindo o ES para 100% do canvas).
  2. Calcular a âncora `(x, y)` dos 27 hubs estaduais em `br_res3.json` por centroide ponderado por população (ancorando `ES` na Grande Vitória continental e `DF` em Brasília).
  3. Valorizar `PE` em `pe_grid.json` aproximando Fernando de Noronha (`2605459`) em inset discreto próximo à costa, mantendo sua posição real no mapa do Brasil (`br_res3.json`).
  4. Adicionar testes de invariantes geográficos para as 27 UFs, capitais e contiguidade de `ES` e `PE`.
