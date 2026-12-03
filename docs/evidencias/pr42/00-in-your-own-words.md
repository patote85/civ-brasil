# PR 42 — Celular de verdade (Bottom Sheet, Doca de Lentes & Alvos 44px)

## Entendimento do problema
Na auditoria de 03/12 em `375×812`, o celular ficou com nota 2/5 porque:
1. A barra superior + barra de lentes ocupam ~330 px de 812 px (~41% da tela), sufocando o mapa.
2. Botões como `"Mais lentes"` (26 px) e o toggle `"▾"` da legenda (20×18 px) ficaram abaixo do alvo ergonômico de `44 px`.
3. O City View no mobile não tem alça nem gesto de arrastar para fechar (*bottom sheet*).

## Objetivo
1. No mobile (`<= 720px`): mover a barra de lentes para uma **doca inferior compacta** (scroll horizontal suave) e compactar o header superior para que o topo ocupe muito menos altura e libere o mapa.
2. Garantir `min-height: 44px` em `.action-btn`, `.lens-btn`, `.lens-more-btn`, `.legend-toggle-btn` e `.city-tab-btn` no mobile.
3. Adicionar alça `.city-sheet-handle` e gesto de arrastar para baixo (`pointer` / `touch`) para fechar o `#city-drawer` quando arrastado `>= 80px`, além de aba `Resumo` opcional em `cityTabs.ts`.
4. Validar com testes unitários (`pr42_mobile_sheet.test.ts`) e E2E mobile `375×812` em `app.spec.ts`.
