# PR 54 — @poteto Trim & Correções Visuais de Produção

## Entendimento do problema
1. **Orçamento e princípios `@poteto`:** O bundle JS em `main` (`05eec69`) está em 179.994 B (limite 180.000 B; teto autorizado até 200.000 B se necessário, mas priorizando enxugar código redundante, acelerar caminhos quentes e transformar cada bug corrigido em teste de propriedade/invariante).
2. **V1 — Legenda com faixas duplicadas:** Lentes com valores decimais pequenos (`nota` do IDEB, `/100 hab`, `/1k nasc.`) caem em `Math.round(value)` em `formatPtBrCompact`, gerando rótulos repetidos (`5 – 5`, `5 – 5`).
3. **V2 — Selo `.turn-badge` estático:** O selo no topo mantém `TURNO 2022–2026` mesmo quando o slider de turno do mapa está em `2010`.
4. **V3 — Dispersão do Explorer sem legenda:** O scatter usa `#f59e0b` e `#38bdf8` (`< 20 mil hab.` vs `≥ 20 mil hab.`) sem legenda visível, e a tabela pode indicar rolagem horizontal.
5. **V4 — Colisão de banners no zoom >= 2.2 / mobile:** Em `drawHubs`, `if (collides && camera.zoom < 2.2) continue;` desativa a detecção de colisão ao dar zoom em uma cidade (especialmente no mobile), sobrepondo rótulos de municípios vizinhos.

## Critérios de sucesso e invariantes
- **Invariante V1:** Para qualquer lente numérica com intervalo `next > prev`, `buildLegendBuckets` nunca produz `prevLabel === nextLabel` dentro da mesma faixa.
- **Invariante V2:** `.turn-badge` reflete `Turno 2010` quando `activeMapTurn === 2010` e `Turno 2022–2026` caso contrário.
- **Invariante V3:** O Explorer exibe legenda de cores explícita para os pontos do scatter.
- **Invariante V4:** `drawHubs` nunca desenha banners com caixas colidindo em nenhum nível de zoom.
- **Gates:** `make check`, `make web-build`, `make verify`, `make e2e`.
