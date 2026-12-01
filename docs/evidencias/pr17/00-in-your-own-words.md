# PR 17 — Correções Críticas de QA, Mobile UX & Brasil como Home

## Entendimento do Problema
Na auditoria ao vivo em `https://civ-brasil.vercel.app`, identificamos 6 problemas funcionais e de UX:
1. A tela inicial padrão (`/`) ainda abria no piloto de SP em vez do Brasil (27 UFs).
2. Na visão Brasil (`BR`), a busca (`/`) só pesquisava os nomes das 27 UFs e retornava `"Nenhum município encontrado."` para Manaus, Curitiba, etc.
3. Os popovers `Mais lentes ▾` e `Compartilhar ▾` eram cortados fora da viewport (à direita no desktop e embaixo/esquerda no mobile).
4. No celular (`375×812`), header + lensbar + legenda ocupavam 84% da altura, deixando apenas 16% (`128 px`) para o mapa.
5. O parâmetro `?cidade=` não era salvo nem restaurado fora de SP, e clicar em um município no Explorer BR não abria o City View após navegar para a UF.
6. O botão `Pontos` ficava visível nas 26 UFs sem camada de pontos, e a barra de lentes quebrava em 2 linhas no desktop por usar rótulos longos.

## Objetivo
1. Definir **Brasil (`BR`)** como escopo inicial padrão em `/`, mantendo compatibilidade retroativa com `/?uf=SP` e links antigos com `?cidade=35xxxxx`.
2. Habilitar busca global nos 5.570 municípios em `BR`, persistência de `?cidade=` nas 27 UFs e abertura direta do City View ao clicar no Explorer BR.
3. Clamp dinâmico dos popovers dentro da viewport, rótulos curtos na barra de lentes (1 linha no desktop), ocultação de `#btn-points` fora de SP e layout mobile compacto com legenda colapsável (`> 65%` da tela livre para o mapa).
4. Validar com testes unitários (`web/src/pr17_qa_fixes.test.ts`) e E2E (`web/e2e/app.spec.ts`).
