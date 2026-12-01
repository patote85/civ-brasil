# PR 14 — Menu de Ajuda (`?`), Controles Completos & Topbar Enxuta

## Entendimento do Problema
Comparado ao `usaciv`, o `civ-brasil` hoje não possui um painel de ajuda (`?`) que explique os comandos, gestos e atalhos disponíveis, nem suporta navegação completa por teclado (`WASD`/setas/`+`/`-`), duplo clique para zoom, pinch-to-zoom com dois dedos no touch ou arraste contínuo no minimapa. Além disso, a topbar mantém `Compartilhar` e `PNG` separados e os metadados de `web/index.html` ainda descrevem apenas o piloto de São Paulo.

## Objetivo
1. Criar o modal **Ajuda & Controles** (`web/src/help/helpModal.ts`) acessível pelo botão `?` e pela tecla `?`, estruturado em 3 blocos (*Mover*, *Explorar*, *Painéis*) e rodapé metodológico com link para o repositório.
2. Implementar os controles faltantes em `web/src/main.ts`: pan por `WASD` e setas, zoom por `+`/`-` e duplo clique, pinch-to-zoom multi-touch, arraste no minimapa, atalhos `R` (recursos/pontos) e `A` (Almanaque), e fechamento em cascata via `Esc`.
3. Enxugar a topbar (`web/index.html` + `web/src/styles.css`) agrupando `Compartilhar` + `PNG` no popover `Compartilhar ▾`, renomeando `Fontes` para `Almanaque`, atualizando as meta tags para cobertura nacional e tornando o placeholder da busca dinâmico por escopo.
4. Garantir regressão zero com testes unitários em Vitest (`web/src/pr14_help_controls.test.ts`) e E2E no Playwright (`web/e2e/app.spec.ts`).
