# PR 45 — Cara de Jogo: Minha Cidade, Selos de Cidade & Desafio do Dia

## Entendimento do problema
Após corrigir dados, lentes e ergonomia mobile nos PRs 40–44, o produto precisa reforçar a dimensão de retenção e descoberta lúdica ("Cara de Jogo"):
1. **Minha Cidade**: permitir fixar qualquer município no `localStorage` (`civbr_home_city`) direto do City View e oferecer acesso rápido no topo para voltar à sua cidade a qualquer momento.
2. **Selos de Cidade**: destacar características objetivas do município no City View por meio de selos determinísticos baseados nos indicadores oficiais (ex.: Polo Econômico, Referência em Educação, Alta Alfabetização, Conectividade Alta, Baixa Desigualdade, Crescimento Acelerado).
3. **Desafio do Dia**: oferecer um duelo rápido e determinístico por data (`YYYY-MM-DD`) entre dois municípios em um indicador oficial (ex.: PIB per capita, Alfabetização, IDEB, Segurança), com feedback imediato e botão para explorar a cidade vencedora.

## Critério de aceite
- Testes unitários determinísticos em `web/src/pr45_game_feel.test.ts` e E2E em `web/e2e/app.spec.ts`.
- Bundle JS mantido dentro do orçamento (`< 180.000 B`) e todos os gates (`make check`, `make web-build`, `make verify`, `make e2e`, CI) verdes.
