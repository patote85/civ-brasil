# PR 62 — Visualização Cartográfica & Analítica

## Entendimento do problema
1. **Banners ocultos na visão BR:** `RJ` (`16,05M`), `ES`, `SE`, `AL`, `PB` e `RN` colidem com vizinhos no zoom inicial da visão Brasil. Deslocar esses banners para leste sobre o oceano com linha-guia sutil mantém todos legíveis e clicáveis.
2. **Paleta divergente para `crescimento` e `caged_saldo`:** Métricas com valores negativos e positivos usavam paleta sequencial, misturando retração (`< 0`) e expansão (`> 0`). Adicionar paleta `diverging` em `PALETTES` (vermelho/âmbar < 0, neutro perto de 0, ciano/verde > 0) e garantir quebra em `0` quando há mudança de sinal.
3. **Câmera consciente do drawer:** Ao abrir um município, centralizar compensando a largura do `#city-drawer` no desktop (~`170 px` para a direita) e a altura da sheet no mobile (~`120 px` para baixo) para não esconder o hexágono atrás do painel.
4. **Scatter do Explorer:** Adicionar linhas de mediana X/Y (quadrantes) e rótulos de mínimo/máximo nos eixos.

## Critérios de sucesso e invariantes
- `PALETTES.diverging` tem 5 cores distintas em modos `civ` e `atlas`.
- `crescimento` e `caged_saldo` usam `palette: "diverging"`.
- `RJ` não colide com `SP`/`MG` na visão `BR` em `1280×800`.
- `make check`, `make web-build`, `make verify` e CI E2E passam.
