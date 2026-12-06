# PR 68 — Termômetro Cívico 5 Dimensões & Linguagem Cidadã no City View (In Your Own Words)

- **Termômetro Cívico (`web/src/city-view/civicRadar.ts`)**: calcula um score normalizado `0–100` em 5 eixos (**Economia**, **Educação**, **Saúde**, **Saneamento**, **Segurança**) para qualquer um dos **5.570 municípios**, exibido com barras visuais logo no `Resumo` tanto em `cityView.ts` (SP Top 80) quanto em `arranjoView.ts` (demais 5.490 municípios).
- **Linguagem Cidadã**: tradução de `Distritos Especializados (QL ≥ 2 · CNAE 2 dígitos)` para `Vocações Econômicas da Cidade` mantendo a informação técnica acessível.
- **Testes (`web/src/pr68_civic_radar.test.ts`)**: validam cálculo determinístico do Termômetro Cívico e renderização em ambos os City Views.
