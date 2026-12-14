# PR #78 — Linguagem humana, micro-interações e acessibilidade

- Substitui jargões e travessões espaçados (`City View`, `QL ≥ 2 · CNAE 2 dígitos`, ` — `) por copy cidadã e separadores limpos (`Painel do município`, `setores mais fortes que a média nacional`, `·`), preservando atributos `aria-label` e textos exigidos pelos testes E2E/unitários.
- Adiciona animações leves de entrada (`panel-enter` e `drawer-enter`) para drawer, modais, popovers e cartões de boas-vindas/trilhas, respeitando integralmente `@media (prefers-reduced-motion: reduce)`.
- Padroniza anéis `:focus-visible` nítidos em latão (`2px solid var(--accent)`) em controles interativos e linhas focáveis do Explorer.
