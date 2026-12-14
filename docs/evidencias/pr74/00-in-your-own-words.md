# PR 74 — Design System, Tokens `:root`, Fontes Locais WOFF2, Tipografia e Motion (In Your Own Words)

- Empacota os subsets WOFF2 self-hosted de `Fraunces` (600, 700) e `Plus Jakarta Sans` (400, 600, 700) em `web/public/fonts/` sem chamadas externas em runtime ou testes.
- Reestrutura `web/src/styles.css` com tokens `:root` (paleta Marine & Latão, acentos por modo `civ`/`atlas`, cores semânticas, escala tipográfica com piso `>= 13px` acima da dobra, `tabular-nums` sem monospace) e consolida os blocos `@media`.
- Converte micro-rótulos de `ALL CAPS` para *sentence case*, estiliza as classes pendentes de `arranjoView.ts`, adiciona transições explícitas (`--ease-out`) e suporte a `@media (prefers-reduced-motion: reduce)`.
