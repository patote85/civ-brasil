# PR 38 — `/in-your-own-words`

## Problema e objetivo do usuário
1. **City View com rolagem única muito longa**: tanto no Top 80 (`cityView.ts`) quanto nos demais 5.490 municípios (`arranjoView.ts`), todas as seções (Economia/Finanças, Educação/Saúde, Infraestrutura, Indicadores Cívicos, Eleições TSE e Conselheiros) ficam empilhadas verticalmente, exigindo muita rolagem para chegar às eleições ou aos conselheiros.
2. **Alvos de toque e ergonomia no celular**: no mobile (`375x812`), botões da barra superior e do City View ficam apertados, e o painel de cidade precisa ser mais confortável de navegar.

## Solução
- Criar utilitário compartilhado `attachCityTabs(container, tabSpecs)` em `web/src/city-view/cityTabs.ts` que organiza o conteúdo do City View em **4 abas** limpas (mantendo o cabeçalho e o bloco principal de destaque `Habitantes` / `Densidade` / `Ouro` sempre visíveis no topo):
  1. **Resumo** (Conselheiros do Civ + Especialização/Infraestrutura principal ou Finanças)
  2. **Economia & Finanças** (Distritos/Cidadãos ou SICONFI/CAGED/STN)
  3. **Social & Infra** (INEP/CNES/DATASUS/ANATEL/Água/Saneamento/TSE cívico/IDHM/Segurança)
  4. **Eleições (TSE)** (Prefeito, Governador e Presidente com turno finalizador e top 3)
- Melhorar ergonomia mobile em `web/src/styles.css` (`@media (max-width: 720px)`):
  - Botões `.action-btn` e abas `.city-tab-btn` com altura mínima confortável para toque (`min-height: 40px` / `44px` no mobile) e barra de abas rolável horizontalmente.
- Manter compatibilidade com testes existentes (ou garantir que `tse-elections-section`, `conselheiros-list`, etc. fiquem acessíveis no DOM / visíveis ao clicar na aba correspondente, e atualizar testes se necessário).
- Testes unitários em `web/src/pr38_city_tabs.test.ts` e E2E `PR 38` em `web/e2e/app.spec.ts`.
