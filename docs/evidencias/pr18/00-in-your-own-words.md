# PR 18 — Enquadramento Cartográfico, Priorização de Hubs BR, Cache e Polimento

## Problema
Na auditoria de QA em produção (`https://civ-brasil.vercel.app`), identificamos 5 pontos de qualidade e polimento para a Fase 2:
1. **Outliers oceânicos em UFs insulares (`ES` Trindade e Martim Vaz, `PE` Fernando de Noronha):** a câmera inicial e o botão `Resetar` usam `x=500, y=350, zoom=1.0`, deixando a parte continental da UF minúscula ou deslocada no canvas.
2. **Priorização de banners no mapa BR:** a detecção de colisão em `drawHubs` itera `grid.hubs` sem garantir ordenação decrescente por população em `grid.uf === "BR"`, permitindo que cidades menores ocultem capitais como Rio de Janeiro (`16,05M`).
3. **Cache HTTP estático na Vercel:** os JSONs imutáveis em `/data/(.*)` não possuem cabeçalho `Cache-Control` longo em `web/vercel.json`.
4. **Ajuda de Painéis sem `Conselheiros`:** `helpModal.ts` não documenta o painel `Conselheiros (D)`.
5. **Unidade da lente `terreno`:** `br/lenses_index.json` e `pipeline/civ/br_export.py` marcam `unit: "%"` para `terreno` em vez de `unit: "bioma"`.

## Solução
1. Implementar `computeContinentalCamera(grid)` (determinístico: calcula mediana `(medX, medY)` de `grid.cx`/`grid.cy`, filtra hexes com distância euclidiana <= 150 unidades da mediana para excluir ilhas oceânicas extremas, e calcula centro + zoom adequado dentro do mundo `[0..1000] x [0..700]`) e aplicar ao carregar UFs e no `Resetar`.
2. Em `renderer.ts` (`drawHubs`), quando `grid.uf === "BR"`, ordenar os hubs por `pop` decrescente antes do loop de colisão para priorizar metrópoles como RJ/SP/BH.
3. Adicionar `headers` para `/data/(.*)` com `Cache-Control: public, max-age=3600, stale-while-revalidate=86400` em `web/vercel.json`.
4. Adicionar entrada `Conselheiros` (`C` / botão) na seção *Painéis* de `web/src/help/helpModal.ts`.
5. Corrigir `unit: "bioma"` para `terreno` em `pipeline/civ/br_export.py` e `web/public/data/br/lenses_index.json`.

## Critérios de aceite
- Testes Vitest em `web/src/pr18_cartography.test.ts` cobrindo `computeContinentalCamera` (ES/PE com outlier oceânico vs UF sem outlier), priorização de hubs BR, `helpModal.ts` com `Conselheiros` e `br/lenses_index.json` `terreno.unit === "bioma"`.
- `make check`, `make web-build`, `make verify` e `make e2e` passando sem regressões.
