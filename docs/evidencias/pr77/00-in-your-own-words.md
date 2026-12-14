# PR #77 — Conselheiros (6 retratos únicos), Explorer sem corte com Rankings e Comparador limpo

- Corrige o bug de mapeamento dos retratos em `advisorsModal.ts`, atribuindo um retrato único do Nano Banana 3 a cada um dos 6 Conselheiros (`econ.png`, `territory.png`, `culture.png`, `science.png`, `health.png`, `security.png`) e removendo CSS inline.
- Ajusta o layout do Explorer (`minmax(310px, 350px)`) e larguras de coluna para exibir Pop., PIB/hab, Vínculos, IDEB, Leitos, IDHM, Gini, Part. TSE e Hom./100k sem corte horizontal, adiciona a barra segmentada de Rankings Rápidos (`data-testid="explorer-presets"`), garante que valores `null` sempre fiquem por último na ordenação ascendente/descendente, estiliza `.arranjo-pill` como link discreto (`↳ Arranjo`) e alinha o scatter plot à paleta *Marine & Latão*.
- Simplifica o Comparador Versus com abas conectadas e linhas sem bordas empilhadas.
