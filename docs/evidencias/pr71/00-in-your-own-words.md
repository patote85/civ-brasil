# PR 71 — Integração de Assets Nano Banana 3 (Conselheiros & Maravilhas) (In Your Own Words)

- **Assets**: recorte dos 5 retratos dos Conselheiros do Civ (`web/public/assets/advisors/*.png`) e dos 5 sprites isométricos das Maravilhas (`web/public/assets/wonders/*.png`) gerados com Nano Banana 3 na paleta `#0a1019` / `#d4a226`.
- **UI (`web/src/advisors/advisorsModal.ts`)**: exibe o retrato correspondente (`36×44px`) ao lado de cada Conselheiro.
- **Mapa (`web/src/renderer.ts`)**: pré-carrega os sprites das Maravilhas e os desenha no Canvas 2D quando prontos (mantendo fallback geométrico imediato).
- **Testes (`web/src/pr71_assets.test.ts`)**: valida a presença dos 10 assets e a renderização dos avatares nos Conselheiros.
