# PR 22 — Maravilhas do Brasil & Grandes Rios no Modo Civ 4X

## Problema
Comparado ao `usaciv`, o mapa nacional do `civ-brasil` no modo Civ 4X ainda carece de referências cartográficas vivas (grandes bacias hidrográficas) e marcos emblemáticos (Maravilhas Naturais & Culturais) no território nacional inteiro, já que a camada de pontos existia apenas em SP.

## Solução
1. **Catálogo `web/src/art/brLandmarks.ts`:**
   - **5 Grandes Rios** (`BR_RIVERS`: Amazonas, Negro, Tocantins, São Francisco, Paraná) com polilinhas suaves em coordenadas do mundo `[0..1000] × [0..700]` desenhadas no modo Civ 4X sobre o mapa BR.
   - **10 Maravilhas Naturais & Culturais** (`BR_WONDERS`: Cristo Redentor, Cataratas do Iguaçu, Itaipu Binacional, Teatro Amazonas, Lençóis Maranhenses, Pantanal, Ouro Preto, Pelourinho, Fernando de Noronha, Chapada Diamantina) com posição, categoria (`natural` | `cultural` | `engenharia`), descrição e ícone dourado/ciano no mapa BR.
2. **Renderização e interação (`web/src/renderer.ts` & `web/src/main.ts`):**
   - `drawBrLandmarks` desenha os rios no modo Civ 4X quando `grid.uf === "BR"`, e desenha as Maravilhas quando `showPoints` está ativo (`Recursos: AUTO/ON` via tecla `R` ou botão `#btn-points`, que passa a ficar visível tanto em `BR` quanto em `SP`).
   - Hover sobre uma Maravilha exibe tooltip informativo com nome, tipo e descrição.

## Critérios de aceite
- Testes Vitest em `web/src/pr22_landmarks.test.ts` validando todos os rios, maravilhas (coordenadas dentro de `[0..1000] × [0..700]`) e `pickBrWonderAtScreen`.
- E2E em `web/e2e/app.spec.ts` verificando `#btn-points` visível em `BR` e alternando `Recursos (R)` sem erros de console.
- `make check`, `make web-build`, `make verify` e `make e2e` passando.
