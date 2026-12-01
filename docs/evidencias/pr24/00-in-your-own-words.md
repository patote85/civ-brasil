# PR 24 — Correção de Vazamento de Pontos SP no Mapa BR, Coordenada de Noronha e Clique em Maravilhas

## Problema
Relato do usuário com print (`20261201_153220.jpg`):
1. **Centenas de ícones laranjas/azuis fora do mapa do Brasil (no Oceano Atlântico, Bolívia e Peru):** após visitar SP uma vez (`pointsData` carregado), voltar para o mapa `BR` mantinha `points` non-null em `main.ts` e `renderer.ts` (`if (showPoints && points)`), desenhando os 521 pontos de SP (em coordenadas do mundo SP) por cima do mapa do Brasil inteiro.
2. **Itens que não respondem ao clique:** além dos pontos vazados de SP, as 10 Maravilhas Nacionais (`BR_WONDERS`) no mapa BR tinham apenas tooltip no hover e não respondiam ao clique; e Fernando de Noronha estava em `(822, 190)` (29.5 unidades distante do hex real `#116` em `792.5, 190.0`).

## Solução
1. Em `web/src/renderer.ts`: restringir `drawPoints` estritamente a `grid.uf === "SP"` (`if (showPoints && points && grid.uf === "SP")`), e em `web/src/main.ts` passar `points: activeScope === "SP" ? pointsData : null`.
2. Em `web/src/art/brLandmarks.ts`: posicionar Fernando de Noronha em `(793, 190)` diretamente sobre o hexágono real `#116` de PE em `br_res3.json`.
3. Em `web/src/main.ts`: no clique em `BR`, checar `renderer.pickBrWonderAtScreen(sx, sy, camera)` quando `shouldRenderPoints()` estiver ativo e entrar na UF da Maravilha (`loadScope(wonder.uf, activeLensMeta?.id ?? null)`).

## Critérios de aceite
- Teste unitário em `web/src/pr24_points_scope.test.ts` validando que `shouldDrawSpPoints` retorna `false` fora de `SP` mesmo com `pointsData` carregado e que todas as 10 `BR_WONDERS` estão a <= 15 unidades de um hex real de `br_res3.json`.
- Teste E2E em `web/e2e/app.spec.ts` navegando `SP -> BR` e clicando em uma Maravilha para abrir a UF correspondente.
- `make check`, `make web-build`, `make verify` e `make e2e` passando.
