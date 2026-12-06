# PR 63 — Usabilidade, Histórico de Navegação e Acessibilidade (In Your Own Words)

- **Histórico real do navegador (`pushState` / `popstate`)**: transições discretas de escopo (`BR ↔ UF`) e seleção/fechamento de cidade gravam uma entrada no histórico via `history.pushState` (enquanto pan/zoom/lente contínuos continuam usando `replaceState`). O evento `popstate` restaura o estado da URL (`parseUrlState`) sem recarregar a página.
- **Navegação por teclado na busca (`#search-input` / `#search-results`)**: `ArrowDown`, `ArrowUp` e `Enter` navegam e selecionam itens diretamente na lista de resultados, com destaque visual `.active`.
- **Restauração de foco em modais**: ao abrir um modal/overlay, salvamos `document.activeElement`; ao fechar, restauramos o foco para o elemento de origem.
- **Mobile limpo (`<= 720px`)**: ocultamos `<kbd>` (atalhos de teclado) em telas touch estreitas via `web/src/styles.css`.
