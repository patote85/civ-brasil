# PR 48 — Barra superior em 3 grupos, Cabeçalho do City View, Aba Resumo & Doca Mobile

## Entendimento do problema
1. **Barra superior em 3 grupos**: atualmente os 14 botões no topo formam uma única fileira plana. Agrupar semanticamente em 3 grupos (`Explorar`, `Jogar`, `Compartilhar`) no HTML/CSS com separadores visuais claros (sem alterar nenhum `id` ou atalho).
2. **Cabeçalho do City View e aba Resumo**: os botões de ação no cabeçalho espremem o nome/IBGE/ranking; mover `.city-header-actions` para baixo do título/subtítulo e abrir o City View na aba **Resumo** por padrão (com `Tudo` disponível ao lado).
3. **Doca do celular mais baixa & faxina**: reduzir a altura da doca mobile em `<= 720px` (compactando `.lensbar-right` com status + Resetar na mesma linha) e garantir largura mínima `44px` no botão `#btn-help` (`?`).

## Critério de aceite
- Testes unitários em `web/src/pr48_barra_city_view.test.ts` e E2E `PR 48` em `web/e2e/app.spec.ts`.
- Bundle JS mantido abaixo de `180.000 B` e todos os gates (`make check`, `make web-build`, `make verify`, `make e2e`, CI) verdes.
