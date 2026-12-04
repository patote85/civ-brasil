# PR 52 — Correções da linha do tempo e da doca (04/12)

## Entendimento do problema
1. **Turno 2010 completo no mapa:** com `?turno=2010` na lente `Cidadãos`/`População`, a legenda ainda mostrava `Ano: 2022`, o topo (`#yields-bar`) ainda mostrava `203,08M` e os banners das UFs no mapa BR ainda mostravam a população de 2022 (`44,41M` em SP). Todos devem refletir a população estimada de 2010 e `Ano: 2010`.
2. **Slider só onde muda o mapa:** ocultar `#turn-slider-wrap` na lente `crescimento` (que é taxa 2010–22 e não muda com o slider), mantendo visível apenas em `populacao` e `cidadaos`.
3. **Doca do celular mais limpa:** remover o tempo de render (`"45.9 ms"`) da linha de status e garantir que `Resetar` não fique sozinho em outra linha.
4. **Mortalidade infantil em base pequena (ex.: Borá/SP):** sinalizar quando o município tem baixa população (`pop < 5.000` / `baixa_populacao`) junto à taxa de mortalidade infantil (`base pequena`).
5. **Faxina restante:** trocar `"Explorar SP"` por `"Ver SP (1:1)"` no botão do Brasil e formatar idade mediana inteira sem `",0"` (`"37 anos"`, não `"37,0 anos"`).

## Critério de aceite
- Testes unitários em `web/src/pr52_timeline_dock.test.ts` e E2E `PR 52` em `web/e2e/app.spec.ts`.
- Bundle JS mantido `< 180.000 B` e todos os gates (`make check`, `make web-build`, `make verify`, `make e2e`, CI) verdes.
